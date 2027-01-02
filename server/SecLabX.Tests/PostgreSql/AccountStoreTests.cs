using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Options;
using Npgsql;
using SecLabX.Api.Accounts;
using SecLabX.Api.Accounts.Persistence;
using Xunit;

namespace SecLabX.Tests.PostgreSql;

public sealed class AccountStoreTests(PostgreSqlFixture postgres) : IClassFixture<PostgreSqlFixture>
{
    private static CancellationToken Ct => TestContext.Current.CancellationToken;
    private readonly TestClock clock = new();
    private readonly VerifiedIdentity learner = new("test", $"Learner-{Guid.NewGuid():N}", "同名学员");

    private sealed class TestClock : TimeProvider
    {
        public DateTimeOffset Now { get; set; } = new(2027, 1, 1, 0, 0, 0, TimeSpan.Zero);
        public override DateTimeOffset GetUtcNow() => Now;
    }

    private AccountStore Store(AccountDbContext db) => new(db, clock, Options.Create(new IdentityOptions()));

    private async Task<Guid> SeedAdminAsync()
    {
        await using var db = postgres.OpenDb();
        var user = new SiteUser
        {
            Id = Guid.NewGuid(), Provider = "test", Subject = Guid.NewGuid().ToString(),
            DisplayName = "测试管理员", IsMember = true, IsAdmin = true
        };
        var session = new SiteSession
        {
            Id = Guid.NewGuid(), UserId = user.Id, CreatedAt = clock.Now, ExpiresAt = clock.Now.AddDays(30)
        };
        db.Users.Add(user);
        db.Sessions.Add(session);
        await db.SaveChangesAsync(Ct);
        return session.Id;
    }

    [PostgreSqlFact]
    public async Task MigrationIsRepeatableAndMatchesCurrentModel()
    {
        await using var db = postgres.OpenDb();
        var applied = (await db.Database.GetAppliedMigrationsAsync(Ct)).ToArray();
        Assert.NotEmpty(applied);
        Assert.False(db.Database.HasPendingModelChanges());
        Assert.Empty(await db.Database.GetPendingMigrationsAsync(Ct));
        var user = await Store(db).ResolveAsync(learner, Ct);
        await db.Database.MigrateAsync(Ct);
        Assert.Equal(applied, await db.Database.GetAppliedMigrationsAsync(Ct));
        Assert.True(await db.Users.AnyAsync(u => u.Id == user, Ct));
    }

    [PostgreSqlFact]
    public async Task DatabaseEnforcesUniqueIdentityAndConsistentAccess()
    {
        await using var db = postgres.OpenDb();
        var user = await Store(db).ResolveAsync(learner, Ct);
        async Task RejectAsync(object entity, string expectedState)
        {
            await using var invalid = postgres.OpenDb();
            invalid.Add(entity);
            var error = await Assert.ThrowsAsync<DbUpdateException>(() => invalid.SaveChangesAsync(Ct));
            Assert.Equal(expectedState, Assert.IsType<PostgresException>(error.InnerException).SqlState);
        }

        await RejectAsync(new SiteUser
        {
            Provider = learner.Provider, Subject = learner.Subject, DisplayName = "另一名称"
        }, PostgresErrorCodes.UniqueViolation);
        await RejectAsync(new SiteUser
        {
            Provider = learner.Provider, Subject = Guid.NewGuid().ToString(), DisplayName = "未加入", IsAdmin = true
        }, PostgresErrorCodes.CheckViolation);
        await RejectAsync(new Invitation
        {
            UserId = user, IssuedAt = clock.Now, ExpiresAt = clock.Now.AddDays(1),
            RedeemedAt = clock.Now, RevokedAt = clock.Now
        }, PostgresErrorCodes.CheckViolation);
        await RejectAsync(new SiteSession
        {
            UserId = Guid.NewGuid(), CreatedAt = clock.Now, ExpiresAt = clock.Now.AddHours(1)
        }, PostgresErrorCodes.ForeignKeyViolation);
    }

    [PostgreSqlFact]
    public async Task ConcurrentResolutionAndRedemptionHaveOnlyOneWinner()
    {
        await using var first = postgres.OpenDb();
        await using var second = postgres.OpenDb();
        var a = Store(first);
        var b = Store(second);
        var users = await Task.WhenAll(a.ResolveAsync(learner, Ct), b.ResolveAsync(learner, Ct));
        Assert.Equal(users[0], users[1]);
        var admin = await SeedAdminAsync();
        var invite = Assert.IsType<Guid>(await a.IssueAsync(admin, users[0], Ct));
        var results = await Task.WhenAll(a.RedeemAsync(learner, invite, Ct), b.RedeemAsync(learner, invite, Ct));
        Assert.Single(results, r => r == Admission.Joined);
        Assert.Single(results, r => r == Admission.AlreadyMember);
        Assert.Equal(clock.Now, (await first.Invitations.SingleAsync(i => i.Id == invite, Ct)).RedeemedAt);
        Assert.False(await a.CancelAsync(admin, invite, Ct));
        var spare = Assert.IsType<Guid>(await a.IssueAsync(admin, users[0], Ct));
        Assert.Equal(Admission.AlreadyMember, await b.RedeemAsync(learner, spare, Ct));
        Assert.Null((await first.Invitations.SingleAsync(i => i.Id == spare, Ct)).RedeemedAt);
    }

    [PostgreSqlFact]
    public async Task InvitationExpiringWhileWaitingForTheUserLockCannotBeRedeemed()
    {
        await using var owner = postgres.OpenDb();
        await using var waiter = postgres.OpenDb();
        var admin = await SeedAdminAsync();
        var user = await Store(owner).ResolveAsync(learner, Ct);
        var invitation = Assert.IsType<Guid>(await Store(owner).IssueAsync(admin, user, Ct));
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(Ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(10));
        var token = timeout.Token;
        await waiter.Database.OpenConnectionAsync(token);
        var pid = ((NpgsqlConnection)waiter.Database.GetDbConnection()).ProcessID;
        await using var transaction = await owner.Database.BeginTransactionAsync(token);
        await owner.Database.ExecuteSqlAsync($"SELECT id FROM accounts.users WHERE id = {user} FOR UPDATE", token);
        var redeem = Store(waiter).RedeemAsync(learner, invitation, token);
        // 只在 PostgreSQL 确认请求已排队后推进时钟，避免依赖线程调度或固定延时。
        while (!await owner.Database.SqlQuery<bool>($"""
            SELECT pg_backend_pid() = ANY(pg_blocking_pids({pid})) AS "Value"
            """).SingleAsync(token))
        {
            Assert.False(redeem.IsCompleted);
            await Task.Delay(10, token);
        }
        clock.Now = clock.Now.AddDays(7);
        await transaction.CommitAsync(token);
        Assert.Equal(Admission.Denied, await redeem);
        Assert.Null((await owner.Invitations.SingleAsync(i => i.Id == invitation, Ct)).RedeemedAt);
    }

    [PostgreSqlFact]
    public async Task OnlyBoundIdentityCanJoinBeforeExpiryWithAnActiveInvitation()
    {
        await using var db = postgres.OpenDb();
        var store = Store(db);
        var admin = await SeedAdminAsync();
        var user = await store.ResolveAsync(learner, Ct);
        Assert.Null(await store.OpenSessionAsync(learner, Ct));
        Assert.False(await store.SetAdminAsync(admin, user, true, Ct));
        var invite = Assert.IsType<Guid>(await store.IssueAsync(admin, user, Ct));
        foreach (var other in new[] { learner with { Provider = "other" }, learner with { Subject = learner.Subject.ToLowerInvariant() } })
        {
            Assert.NotEqual(user, await store.ResolveAsync(other, Ct));
            Assert.Equal(Admission.Denied, await store.RedeemAsync(other, invite, Ct));
        }
        Assert.True(await store.CancelAsync(admin, invite, Ct));
        Assert.Equal(Admission.Denied, await store.RedeemAsync(learner, invite, Ct));
        var expires = Assert.IsType<Guid>(await store.IssueAsync(admin, user, Ct));
        var later = learner with { DisplayName = "新显示名" };
        Assert.Equal(user, await store.ResolveAsync(later, Ct));
        clock.Now = clock.Now.AddDays(7);
        Assert.Equal(Admission.Denied, await store.RedeemAsync(later, expires, Ct));
        var row = await db.Invitations.SingleAsync(i => i.Id == expires, Ct);
        Assert.Equal(clock.Now, row.ExpiresAt);
        Assert.Null(row.RedeemedAt);
        Assert.Null(await store.OpenSessionAsync(later, Ct));
    }

    [PostgreSqlFact]
    public async Task RevocationInvalidatesAllSessionsAndInvitationsWhileRejoiningKeepsTheUser()
    {
        await using var db = postgres.OpenDb();
        var store = Store(db);
        var admin = await SeedAdminAsync();
        var user = await store.ResolveAsync(learner, Ct);
        var used = Assert.IsType<Guid>(await store.IssueAsync(admin, user, Ct));
        var pending = Assert.IsType<Guid>(await store.IssueAsync(admin, user, Ct));
        Assert.Equal(Admission.Joined, await store.RedeemAsync(learner, used, Ct));
        var first = Assert.IsType<Guid>(await store.OpenSessionAsync(learner, Ct));
        var second = Assert.IsType<Guid>(await store.OpenSessionAsync(learner, Ct));
        Assert.True(await store.SetAdminAsync(admin, user, true, Ct));
        Assert.Equal(new Member(user, learner.DisplayName, true), await store.FindActiveMemberAsync(first.ToString(), Ct));
        Assert.True(await store.SetAdminAsync(admin, user, false, Ct));
        Assert.Null(await store.IssueAsync(first, user, Ct));
        Assert.Equal(new Member(user, learner.DisplayName, false), await store.FindActiveMemberAsync(first.ToString(), Ct));
        Assert.True(await store.SetAdminAsync(admin, user, true, Ct));
        await using var concurrent = postgres.OpenDb();
        var opening = Store(concurrent).OpenSessionAsync(learner, Ct);
        var revoking = store.RevokeMemberAsync(admin, user, Ct);
        await Task.WhenAll(opening, revoking);
        Assert.True(await revoking);
        Assert.Null(await store.OpenSessionAsync(learner, Ct));
        Assert.Null(await store.FindActiveMemberAsync(first.ToString(), Ct));
        Assert.Null(await store.FindActiveMemberAsync(second.ToString(), Ct));
        Assert.Equal(Admission.Denied, await store.RedeemAsync(learner, pending, Ct));
        Assert.Equal(Admission.Denied, await store.RedeemAsync(learner, used, Ct));
        var fresh = Assert.IsType<Guid>(await store.IssueAsync(admin, user, Ct));
        Assert.Equal(Admission.Joined, await store.RedeemAsync(learner, fresh, Ct));
        if (await opening is Guid racedSession)
            Assert.Null(await store.FindActiveMemberAsync(racedSession.ToString(), Ct));
        Assert.Null(await store.FindActiveMemberAsync(first.ToString(), Ct));
        Assert.Null(await store.FindActiveMemberAsync(second.ToString(), Ct));
        var current = Assert.IsType<Guid>(await store.OpenSessionAsync(learner, Ct));
        Assert.Equal(new Member(user, learner.DisplayName, false), await store.FindActiveMemberAsync(current.ToString(), Ct));
    }

    [PostgreSqlFact]
    public async Task LogoutAndExpiryAlsoDenyManagementChanges()
    {
        await using var db = postgres.OpenDb();
        var store = Store(db);
        var admin = await SeedAdminAsync();
        var user = await store.ResolveAsync(learner, Ct);
        Assert.True(await store.LogoutAsync(admin, Ct));
        Assert.Null(await store.FindActiveMemberAsync(admin.ToString(), Ct));
        Assert.Null(await store.IssueAsync(admin, user, Ct));
        var expiring = await SeedAdminAsync();
        clock.Now = clock.Now.AddDays(30);
        Assert.Null(await store.FindActiveMemberAsync(expiring.ToString(), Ct));
        Assert.Null(await store.IssueAsync(expiring, user, Ct));
    }

    [PostgreSqlFact]
    public async Task FailedCommitLeavesBothInvitationAndMembershipUnchanged()
    {
        await using var db = postgres.OpenDb();
        var store = Store(db);
        var admin = await SeedAdminAsync();
        var user = await store.ResolveAsync(learner, Ct);
        var invite = Assert.IsType<Guid>(await store.IssueAsync(admin, user, Ct));
        await using (var failing = new AccountDbContext(new DbContextOptionsBuilder<AccountDbContext>()
            .UseNpgsql(postgres.ConnectionString, AccountDbContext.Configure)
            .AddInterceptors(new RejectCommit()).Options))
        {
            await Assert.ThrowsAsync<CommitFailure>(() => Store(failing).RedeemAsync(learner, invite, Ct));
        }
        Assert.False((await db.Users.SingleAsync(u => u.Id == user, Ct)).IsMember);
        Assert.Null((await db.Invitations.SingleAsync(i => i.Id == invite, Ct)).RedeemedAt);
        Assert.Equal(Admission.Joined, await store.RedeemAsync(learner, invite, Ct));
    }

    private sealed class CommitFailure : Exception;
    private sealed class RejectCommit : DbTransactionInterceptor
    {
        public override ValueTask<InterceptionResult> TransactionCommittingAsync(DbTransaction transaction,
            TransactionEventData eventData, InterceptionResult result, CancellationToken cancellationToken = default)
            => throw new CommitFailure();
    }
}
