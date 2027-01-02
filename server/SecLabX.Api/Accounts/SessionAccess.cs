using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;

namespace SecLabX.Api.Accounts;

internal sealed record Member(Guid UserId, string DisplayName, bool CanAdmin);

// 仅返回仍有效的本站会话及当前资格。撤权后即使重新加入，也不得恢复旧会话。
internal interface ISessionDirectory
{
    Task<Member?> FindActiveMemberAsync(string sessionId, CancellationToken cancellationToken);
}

// 正式数据适配器接入前一律拒绝，测试替身只在测试程序集注册。
internal sealed class UnavailableDirectory : ISessionDirectory
{
    public Task<Member?> FindActiveMemberAsync(string sessionId, CancellationToken cancellationToken)
        => Task.FromResult<Member?>(null);
}

internal sealed class IdentityOptions
{
    public int LookupTimeoutSeconds { get; set; } = 3;
}

internal sealed record SiteAccess(bool RequireAdmin) : IAuthorizationRequirement;

internal sealed class SessionAccess(ISessionDirectory directory, IOptions<IdentityOptions> options)
    : AuthorizationHandler<SiteAccess>
{
    // 请求作用域内只使用本次校验结果，不从身份提供方的角色或浏览器参数推导本站权限。
    private Member? current;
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
        if (timeout.IsCancellationRequested || member is null || requirement.RequireAdmin && !member.CanAdmin)
            return;

        current = member;
        context.Succeed(requirement);
    }
}
