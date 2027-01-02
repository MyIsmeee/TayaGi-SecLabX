using System.Data.Common;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Npgsql;
using SecLabX.Api.Accounts.Persistence;

namespace SecLabX.Api.Accounts;

internal sealed record Member(Guid UserId, string DisplayName, bool CanAdmin);

// 仅返回仍有效的本站会话及当前资格。撤权后即使重新加入，也不得恢复旧会话。
internal interface ISessionDirectory
{
    Task<Member?> FindActiveMemberAsync(string sessionId, CancellationToken cancellationToken);
}

// 没有配置数据库时保留匿名入口，拒绝所有受保护请求。
internal sealed class UnavailableDirectory : ISessionDirectory
{
    public Task<Member?> FindActiveMemberAsync(string sessionId, CancellationToken cancellationToken)
        => Task.FromResult<Member?>(null);
}

internal sealed class IdentityOptions
{
    public int LookupTimeoutSeconds { get; set; } = 3;
    public int InvitationDays { get; set; } = 7;
    public int SessionHours { get; set; } = 12;
}

internal sealed record SiteAccess(bool RequireAdmin) : IAuthorizationRequirement;

internal sealed class SessionAccess(ISessionDirectory directory, IOptions<IdentityOptions> options,
    TimeProvider clock, ILogger<SessionAccess> logger)
    : AuthorizationHandler<SiteAccess>
{
    // 请求作用域内只使用本次校验结果，不从身份提供方的角色或浏览器参数推导本站权限。
    private Member? current;
    private Guid? sessionKey;
    public Member Current => current ?? throw new InvalidOperationException("本站会话未经校验。");

    protected override async Task HandleRequirementAsync(AuthorizationHandlerContext context, SiteAccess requirement)
    {
        if (context.Resource is not HttpContext http || context.User.Identity?.IsAuthenticated != true ||
            context.User.FindFirst("sid")?.Value is not { Length: > 0 } sessionId)
            return;

        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(http.RequestAborted);
        timeout.CancelAfter(TimeSpan.FromSeconds(options.Value.LookupTimeoutSeconds));
        Member? member;
        try
        {
            member = await directory.FindActiveMemberAsync(sessionId, timeout.Token);
        }
        catch (OperationCanceledException) when (timeout.IsCancellationRequested)
        {
            return;
        }
        catch (Exception error) when (error is NpgsqlException or TimeoutException)
        {
            logger.LogWarning("本站会话存储暂时不可用，拒绝本次访问。");
            return;
        }
        if (timeout.IsCancellationRequested || member is null || requirement.RequireAdmin && !member.CanAdmin)
            return;

        current = member;
        sessionKey = Guid.TryParseExact(sessionId, "D", out var key) ? key : null;
        context.Succeed(requirement);
    }

    // 跨模块写入在提交前再次核验。按账号、会话的顺序持有共享行锁直到调用方提交。
    public async Task<bool> ConfirmAdminWriteAsync(DbTransaction transaction, CancellationToken ct)
    {
        if (current is not { CanAdmin: true } actor || sessionKey is not Guid id ||
            transaction.Connection is not { } connection) return false;
        await using var db = new AccountDbContext(new DbContextOptionsBuilder<AccountDbContext>()
            .UseNpgsql(connection, AccountDbContext.Configure).Options);
        await db.Database.UseTransactionAsync(transaction, ct);
        var user = await db.Users.FromSql($"""
            SELECT * FROM accounts.users WHERE id = {actor.UserId} FOR SHARE
            """).AsNoTracking().SingleOrDefaultAsync(ct);
        if (user is not { IsAdmin: true, IsMember: true }) return false;
        var session = await db.Sessions.FromSql($"""
            SELECT * FROM accounts.sessions WHERE id = {id} AND user_id = {actor.UserId} FOR SHARE
            """).AsNoTracking().SingleOrDefaultAsync(ct);
        var now = clock.GetUtcNow();
        return session is { RevokedAt: null } && session.CreatedAt <= now && now < session.ExpiresAt;
    }
}
