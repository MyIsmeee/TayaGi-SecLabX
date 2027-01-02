using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using SecLabX.Api.Accounts;
using SecLabX.Tests.PostgreSql;
using Xunit;

namespace SecLabX.Tests;

public sealed class SessionPersistenceTests(PostgreSqlFixture database) : IClassFixture<PostgreSqlFixture>
{
    [PostgreSqlFact]
    public async Task ExistingHttpClientLosesAdminThenMembershipAndCannotReuseOldSession()
    {
        var ct = TestContext.Current.CancellationToken;
        await using var db = database.OpenDb();
        var store = new AccountStore(db, TimeProvider.System, Options.Create(new IdentityOptions()));
        var issuer = new VerifiedIdentity("test", "issuer", "签发人");
        var subject = new VerifiedIdentity("test", "receiver", "学员");
        var issuerId = await store.ResolveAsync(issuer, ct);
        var target = await store.ResolveAsync(subject, ct);
        var initial = await db.Users.FindAsync([issuerId], ct);
        Assert.NotNull(initial);
        initial.IsMember = initial.IsAdmin = true;
        await db.SaveChangesAsync(ct);
        var issuerSession = (await store.OpenSessionAsync(issuer, ct))!.Value;

        async Task Join()
        {
            var invitation = await store.IssueAsync(issuerSession, target, ct);
            Assert.Equal(Admission.Joined, await store.RedeemAsync(subject, invitation!.Value, ct));
        }

        await Join();
        Assert.True(await store.SetAdminAsync(issuerSession, target, true, ct));
        var session = (await store.OpenSessionAsync(subject, ct))!.Value;
        await using var host = new SessionTests.TestHost(true, connection: database.ConnectionString,
            sessionId: session.ToString());
        using var scope = host.Services.CreateScope();
        Assert.IsType<AccountStore>(scope.ServiceProvider.GetRequiredService<ISessionDirectory>());
        using var client = host.CreateClient(new() { AllowAutoRedirect = false });

        const string admin = "/api/admin/session";
        const string account = "/api/account/session";
        Assert.Equal(new AdminSession(target, subject.DisplayName), await client.GetFromJsonAsync<AdminSession>(admin, ct));
        Assert.True(await store.SetAdminAsync(issuerSession, target, false, ct));
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(admin, ct)).StatusCode);
        Assert.Equal(new AccountSession(target, subject.DisplayName, false),
            await client.GetFromJsonAsync<AccountSession>(account, ct));

        Assert.True(await store.RevokeMemberAsync(issuerSession, target, ct));
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(account, ct)).StatusCode);
        await Join();
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(account, ct)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await client.GetAsync(admin, ct)).StatusCode);
    }
}
