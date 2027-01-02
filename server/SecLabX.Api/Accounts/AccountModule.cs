using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SecLabX.Api.Accounts.Persistence;

namespace SecLabX.Api.Accounts;

internal sealed record AccountSession(Guid UserId, string DisplayName, bool CanAdmin);
internal sealed record AdminSession(Guid OperatorId, string DisplayName);

internal static class AccountModule
{
    public const string CookieName = "__Host-SecLabX";
    internal const string MemberPolicy = "SiteMember";
    internal const string AdminPolicy = "SiteAdmin";

    public static void AddAccounts(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<IdentityOptions>()
            .Configure(options =>
            {
                int Read(string key, int fallback) => configuration[$"Identity:{key}"] is not { } value
                    ? fallback : int.TryParse(value, out var number) ? number : 0;
                options.LookupTimeoutSeconds = Read(nameof(options.LookupTimeoutSeconds), options.LookupTimeoutSeconds);
                options.InvitationDays = Read(nameof(options.InvitationDays), options.InvitationDays);
                options.SessionHours = Read(nameof(options.SessionHours), options.SessionHours);
            })
            .Validate(options => options.LookupTimeoutSeconds is >= 1 and <= 60,
                "Identity:LookupTimeoutSeconds 必须为 1 至 60 的整数。")
            .Validate(options => options.InvitationDays is >= 1 and <= 365,
                "Identity:InvitationDays 必须为 1 至 365 的整数。")
            .Validate(options => options.SessionHours is >= 1 and <= 720,
                "Identity:SessionHours 必须为 1 至 720 的整数。")
            .ValidateOnStart();

        services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
            .AddCookie(options =>
            {
                options.Cookie.Name = CookieName;
                options.Cookie.HttpOnly = true;
                options.Cookie.SecurePolicy = CookieSecurePolicy.Always;
                options.Cookie.SameSite = SameSiteMode.Lax;
                options.Cookie.Path = "/";
                options.SlidingExpiration = false;
                options.Events.OnRedirectToLogin = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status401Unauthorized;
                    return Task.CompletedTask;
                };
                options.Events.OnRedirectToAccessDenied = context =>
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    return Task.CompletedTask;
                };
            });
        services.AddSingleton(TimeProvider.System);
        services.AddOptions<DatabaseOptions>()
            .Configure(options => options.ConnectionString = configuration["Database:ConnectionString"])
            .Validate(options => options.IsValid(), "Database:ConnectionString 必须指定有效的数据库主机和库名。")
            .ValidateOnStart();
        if (configuration["Database:ConnectionString"] is null)
        {
            services.AddSingleton<ISessionDirectory, UnavailableDirectory>();
        }
        else
        {
            services.AddDbContext<AccountDbContext>((sp, db) =>
                db.UseNpgsql(sp.GetRequiredService<IOptions<DatabaseOptions>>().Value.ConnectionString,
                    AccountDbContext.Configure));
            services.AddScoped<AccountStore>();
            services.AddScoped<ISessionDirectory>(sp => sp.GetRequiredService<AccountStore>());
        }
        services.AddScoped<SessionAccess>();
        services.AddScoped<IAuthorizationHandler>(sp => sp.GetRequiredService<SessionAccess>());
        services.AddAuthorization(options =>
        {
            // 未指定本站策略的路由默认拒绝，公开路由必须明确标注。
            options.DefaultPolicy = new AuthorizationPolicyBuilder().RequireAssertion(_ => false).Build();
            options.FallbackPolicy = new AuthorizationPolicyBuilder().RequireAssertion(context =>
                context.Resource is HttpContext http && http.GetEndpoint() is null).Build();
            options.AddPolicy(MemberPolicy, policy => policy.RequireAuthenticatedUser()
                .AddRequirements(new SiteAccess(RequireAdmin: false)));
            options.AddPolicy(AdminPolicy, policy => policy.RequireAuthenticatedUser()
                .AddRequirements(new SiteAccess(RequireAdmin: true)));
        });
    }

    public static void MapAccounts(this IEndpointRouteBuilder endpoints)
    {
        endpoints.MapGet("/api/account/session", (SessionAccess access) =>
        {
            var member = access.Current;
            return new AccountSession(member.UserId, member.DisplayName, member.CanAdmin);
        }).WithName("GetAccountSession")
          .RequireAuthorization(MemberPolicy)
          .Produces(StatusCodes.Status401Unauthorized)
          .Produces(StatusCodes.Status403Forbidden);

        endpoints.MapGet("/api/admin/session", (SessionAccess access, ILogger<SessionAccess> logger) =>
        {
            var member = access.Current;
            logger.LogInformation("本站管理入口访问 {UserId}", member.UserId);
            return new AdminSession(member.UserId, member.DisplayName);
        }).WithName("GetAdminSession")
          .RequireAuthorization(AdminPolicy)
          .Produces(StatusCodes.Status401Unauthorized)
          .Produces(StatusCodes.Status403Forbidden);
    }
}
