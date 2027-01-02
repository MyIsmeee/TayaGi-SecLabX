namespace SecLabX.Api.Accounts.Persistence;

internal sealed class SiteUser
{
    public Guid Id { get; set; }
    public required string Provider { get; set; }
    public required string Subject { get; set; }
    public required string DisplayName { get; set; }
    public bool IsMember { get; set; }
    public bool IsAdmin { get; set; }
}

internal sealed class Invitation
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public DateTimeOffset IssuedAt { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RedeemedAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
}

internal sealed class SiteSession
{
    public Guid Id { get; set; }
    public Guid UserId { get; set; }
    public DateTimeOffset CreatedAt { get; set; }
    public DateTimeOffset ExpiresAt { get; set; }
    public DateTimeOffset? RevokedAt { get; set; }
}
