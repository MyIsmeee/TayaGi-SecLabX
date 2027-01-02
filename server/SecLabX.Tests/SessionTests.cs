using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SecLabX.Api.Accounts;
using Xunit;

namespace SecLabX.Tests;

public sealed class SessionTests
{
    private const string Account = "/api/account/session";
    private const string Admin = "/api/admin/session";

    [Theory]
    [InlineData(Account)]
    [InlineData(Admin)]
    public async Task AnonymousRequestsNeverRedirect(string path)
    {
        await using var host = new TestHost();
        using var client = host.CreateClient(new() { AllowAutoRedirect = false });
        using var response = await client.GetAsync(path, TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        Assert.Null(response.Headers.Location);
        Assert.True(response.Headers.CacheControl?.NoStore);
    }

    [Fact]
    public async Task UnmatchedApiPathRemainsNotFound()
    {
        await using var host = new TestHost();
        using var client = host.CreateClient();
        using var response = await client.GetAsync("/api/missing", TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task CookieIsHostBoundAndUnavailableDirectoryDeniesAccess()
    {
        await using var host = new TestHost(identified: true);
        using var client = host.CreateClient(new() { AllowAutoRedirect = false });
        var cookie = host.Services.GetRequiredService<IOptionsMonitor<CookieAuthenticationOptions>>()
            .Get(CookieAuthenticationDefaults.AuthenticationScheme).Cookie;
        Assert.StartsWith("__Host-", cookie.Name);
        Assert.Equal("/", cookie.Path);
        Assert.Null(cookie.Domain);
        Assert.True(cookie.HttpOnly);
        Assert.Equal(CookieSecurePolicy.Always, cookie.SecurePolicy);
        await AssertForbidden(client, Account);
        await AssertForbidden(client, Admin);
    }

    [Fact]
    public async Task RechecksRoleAndMembershipOnEveryRequest()
    {
        var member = new Member(Guid.NewGuid(), "测试成员", true);
        var directory = new TestDirectory { Active = member };
        await using var host = new TestHost(identified: true, directory);
        using var client = host.CreateClient(new() { AllowAutoRedirect = false });
        var token = TestContext.Current.CancellationToken;

        var admin = await client.GetFromJsonAsync<AdminSession>(Admin, token);
        Assert.Equal(new AdminSession(member.UserId, member.DisplayName), admin);
        using var response = await client.GetAsync(Account, token);
        Assert.True(response.Headers.CacheControl?.NoStore);
        Assert.Equal(new AccountSession(member.UserId, member.DisplayName, true),
            await response.Content.ReadFromJsonAsync<AccountSession>(token));

        directory.Active = member with { CanAdmin = false };
        await AssertForbidden(client, Admin);
        Assert.Equal(new AccountSession(member.UserId, member.DisplayName, false),
            await client.GetFromJsonAsync<AccountSession>(Account, token));

        directory.Active = null;
        await AssertForbidden(client, Account);
        await AssertForbidden(client, Admin);
        Assert.Equal(6, directory.Reads);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("61")]
    [InlineData("invalid-value")]
    public async Task RejectsInvalidTimeoutAtStartup(string value)
    {
        // 直接等待宿主启动，避免 WebApplicationFactory 在启动失败后访问已释放的服务。
        var builder = Host.CreateEmptyApplicationBuilder(new HostApplicationBuilderSettings());
        builder.Configuration["Identity:LookupTimeoutSeconds"] = value;
        builder.Services.AddAccounts(builder.Configuration);
        using var host = builder.Build();
        var exception = await Assert.ThrowsAsync<OptionsValidationException>(
            () => host.StartAsync(TestContext.Current.CancellationToken));
        Assert.Equal("Identity:LookupTimeoutSeconds 必须为 1 至 60 的整数。", exception.Message);
    }

    private static async Task AssertForbidden(HttpClient client, string path)
    {
        using var response = await client.GetAsync(path, TestContext.Current.CancellationToken);
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
    }

    internal sealed class TestHost(bool identified = false, ISessionDirectory? directory = null,
        string? connection = null, string sessionId = "test-session")
        : WebApplicationFactory<Program>
    {
        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            if (connection is not null) builder.UseSetting("Database:ConnectionString", connection);
            builder.ConfigureLogging(logging => logging.ClearProviders());
            builder.ConfigureTestServices(services =>
            {
                services.AddDataProtection().UseEphemeralDataProtectionProvider();
                if (directory != null)
                    services.AddSingleton(directory);
                if (identified)
                {
                    services.AddSingleton(new TestIdentity(sessionId));
                    services.AddAuthentication("Test")
                        .AddScheme<AuthenticationSchemeOptions, TestAuthentication>("Test", _ => { });
                }
            });
        }
    }

    private sealed class TestDirectory : ISessionDirectory
    {
        public Member? Active { get; set; }
        public int Reads { get; private set; }

        public Task<Member?> FindActiveMemberAsync(string sessionId, CancellationToken cancellationToken)
        {
            Reads++;
            Assert.Equal("test-session", sessionId);
            return Task.FromResult(Active);
        }
    }

    private sealed record TestIdentity(string SessionId);

    private sealed class TestAuthentication(IOptionsMonitor<AuthenticationSchemeOptions> options,
        ILoggerFactory logger, UrlEncoder encoder, TestIdentity subject) : AuthenticationHandler<AuthenticationSchemeOptions>(options, logger, encoder)
    {
        protected override Task<AuthenticateResult> HandleAuthenticateAsync()
        {
            var identity = new ClaimsIdentity([new Claim("sid", subject.SessionId),
                new Claim(ClaimTypes.Role, "Admin")], Scheme.Name);
            var ticket = new AuthenticationTicket(new ClaimsPrincipal(identity), Scheme.Name);
            return Task.FromResult(AuthenticateResult.Success(ticket));
        }
    }
}
