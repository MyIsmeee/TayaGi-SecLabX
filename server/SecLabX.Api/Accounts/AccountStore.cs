using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SecLabX.Api.Accounts.Persistence;

namespace SecLabX.Api.Accounts;

// 仅由完成上游认证的服务端适配器构造。Provider 为固定签发方或应用标识。
internal sealed record VerifiedIdentity(string Provider, string Subject, string DisplayName);
internal enum Admission { Denied, Joined, AlreadyMember }

internal sealed class AccountStore(
    AccountDbContext db, TimeProvider clock, IOptions<IdentityOptions> options,
    ILogger<AccountStore>? logger = null) : ISessionDirectory
{
    public async Task<Guid> ResolveAsync(VerifiedIdentity identity, CancellationToken ct = default)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(identity.Provider);
        ArgumentException.ThrowIfNullOrWhiteSpace(identity.Subject);
        ArgumentException.ThrowIfNullOrWhiteSpace(identity.DisplayName);

        // 仅展示名跟随上游刷新，身份映射冲突时不得覆盖本站资格与角色。
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO accounts.users (id, provider, subject, display_name, is_member, is_admin)
            VALUES ({Guid.NewGuid()}, {identity.Provider}, {identity.Subject}, {identity.DisplayName}, false, false)
            ON CONFLICT (provider, subject) DO UPDATE SET display_name = EXCLUDED.display_name
            WHERE users.display_name IS DISTINCT FROM EXCLUDED.display_name
            """, ct);
        return await db.Users.Where(u => u.Provider == identity.Provider && u.Subject == identity.Subject)
            .Select(u => u.Id).SingleAsync(ct);
    }

    public async Task<Member?> FindActiveMemberAsync(string sessionId, CancellationToken cancellationToken = default)
    {
        if (!Guid.TryParseExact(sessionId, "D", out var id)) return null;
        var row = await (from s in db.Sessions
                         join u in db.Users on s.UserId equals u.Id
                         where s.Id == id && s.RevokedAt == null && u.IsMember
                         select new { s.CreatedAt, s.ExpiresAt, u.Id, u.DisplayName, u.IsAdmin })
            .SingleOrDefaultAsync(cancellationToken);
        var now = clock.GetUtcNow();
        return row is not null && row.CreatedAt <= now && now < row.ExpiresAt
            ? new Member(row.Id, row.DisplayName, row.IsAdmin) : null;
    }

    public async Task<Guid?> OpenSessionAsync(VerifiedIdentity identity, CancellationToken ct = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var user = await LockIdentityAsync(identity, ct);
        if (user?.IsMember != true) return null;
        var id = Guid.NewGuid();
        var now = clock.GetUtcNow();
        await db.Database.ExecuteSqlAsync($"""
            INSERT INTO accounts.sessions (id, user_id, created_at, expires_at)
            VALUES ({id}, {user.Id}, {now}, {now.AddHours(options.Value.SessionHours)})
            """, ct);
        await transaction.CommitAsync(ct);
        return id;
    }

    public async Task<bool> LogoutAsync(Guid sessionId, CancellationToken ct = default)
    {
        var now = clock.GetUtcNow();
        return await db.Sessions.Where(s => s.Id == sessionId && s.RevokedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(s => s.RevokedAt, now), ct) == 1;
    }

    public async Task<Admission> RedeemAsync(VerifiedIdentity identity, Guid invitationId, CancellationToken ct = default)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var user = await LockIdentityAsync(identity, ct);
        if (user is null) return Admission.Denied;
        if (user.IsMember) return Admission.AlreadyMember;

        // 所有邀请变更先锁定同一个收件人，等待锁的时间也计入有效期。
        var now = clock.GetUtcNow();
        var changed = await db.Invitations.Where(i => i.Id == invitationId && i.UserId == user.Id &&
                i.RedeemedAt == null && i.RevokedAt == null && i.IssuedAt <= now && now < i.ExpiresAt)
            .ExecuteUpdateAsync(set => set.SetProperty(i => i.RedeemedAt, now), ct);
        if (changed != 1) return Admission.Denied;
        await db.Users.Where(u => u.Id == user.Id)
            .ExecuteUpdateAsync(set => set.SetProperty(u => u.IsMember, true).SetProperty(u => u.IsAdmin, false), ct);
        await transaction.CommitAsync(ct);
        return Admission.Joined;
    }

    private Task<SiteUser?> LockIdentityAsync(VerifiedIdentity identity, CancellationToken ct) =>
        db.Users.FromSql($"""
            SELECT * FROM accounts.users
            WHERE provider = {identity.Provider} AND subject = {identity.Subject} FOR UPDATE
            """).AsNoTracking().SingleOrDefaultAsync(ct);

    public async Task<Guid?> IssueAsync(Guid adminSessionId, Guid userId, CancellationToken ct = default)
    {
        var id = Guid.NewGuid();
        var issued = await ManageAsync(adminSessionId, userId, "签发邀请", async now =>
        {
            var expires = now.AddDays(options.Value.InvitationDays);
            await db.Database.ExecuteSqlAsync($"""
                INSERT INTO accounts.invitations (id, user_id, issued_at, expires_at)
                VALUES ({id}, {userId}, {now}, {expires})
                """, ct);
            return true;
        }, ct);
        return issued ? id : null;
    }

    public async Task<bool> CancelAsync(Guid adminSessionId, Guid invitationId, CancellationToken ct = default)
    {
        var userId = await db.Invitations.Where(i => i.Id == invitationId).Select(i => (Guid?)i.UserId)
            .SingleOrDefaultAsync(ct);
        return userId.HasValue && await ManageAsync(adminSessionId, userId.Value, "撤销邀请", async now =>
            await db.Invitations.Where(i => i.Id == invitationId && i.RedeemedAt == null && i.RevokedAt == null)
                .ExecuteUpdateAsync(set => set.SetProperty(i => i.RevokedAt, now), ct) == 1, ct);
    }

    public Task<bool> SetAdminAsync(Guid adminSessionId, Guid userId, bool enabled, CancellationToken ct = default) =>
        ManageAsync(adminSessionId, userId, enabled ? "授予管理角色" : "撤销管理角色", async _ =>
            await db.Users.Where(u => u.Id == userId && u.IsMember)
                .ExecuteUpdateAsync(set => set.SetProperty(u => u.IsAdmin, enabled), ct) == 1, ct);

    public Task<bool> RevokeMemberAsync(Guid adminSessionId, Guid userId, CancellationToken ct = default) =>
        ManageAsync(adminSessionId, userId, "撤销本站资格", async now =>
        {
            var changed = await db.Users.Where(u => u.Id == userId && u.IsMember)
                .ExecuteUpdateAsync(set => set.SetProperty(u => u.IsMember, false).SetProperty(u => u.IsAdmin, false), ct);
            if (changed != 1) return false;
            await db.Sessions.Where(s => s.UserId == userId && s.RevokedAt == null)
                .ExecuteUpdateAsync(set => set.SetProperty(s => s.RevokedAt, now), ct);
            await db.Invitations.Where(i => i.UserId == userId && i.RedeemedAt == null && i.RevokedAt == null)
                .ExecuteUpdateAsync(set => set.SetProperty(i => i.RevokedAt, now), ct);
            return true;
        }, ct);

    private async Task<bool> ManageAsync(Guid sessionId, Guid targetId, string operation,
        Func<DateTimeOffset, Task<bool>> change, CancellationToken ct)
    {
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var actor = await db.Sessions.Where(s => s.Id == sessionId).Select(s => (Guid?)s.UserId).SingleOrDefaultAsync(ct);
        if (actor is not Guid actorId) return false;

        // 管理员互相操作时，按同一顺序锁定操作者和目标，再核验会话，直至事务提交。
        var users = await db.Users.FromSql($"""
            SELECT * FROM accounts.users WHERE id IN ({actorId}, {targetId}) ORDER BY id FOR UPDATE
            """).AsNoTracking().ToListAsync(ct);
        if (!users.Any(u => u.Id == targetId) || !users.Any(u => u.Id == actorId && u.IsMember && u.IsAdmin))
            return false;
        var session = await db.Sessions.FromSql($"""
            SELECT * FROM accounts.sessions WHERE id = {sessionId} FOR UPDATE
            """).AsNoTracking().SingleOrDefaultAsync(ct);
        var now = clock.GetUtcNow();
        if (session is null || session.UserId != actorId || session.RevokedAt != null ||
            now < session.CreatedAt || now >= session.ExpiresAt || !await change(now)) return false;
        await transaction.CommitAsync(ct);
        logger?.LogInformation("本站权限操作 {Operation} 操作者 {ActorId} 目标 {UserId}", operation, actorId, targetId);
        return true;
    }
}
