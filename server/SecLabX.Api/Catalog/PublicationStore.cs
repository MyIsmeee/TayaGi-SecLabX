using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using SecLabX.Api.Accounts;

namespace SecLabX.Api.Catalog;

[JsonUnmappedMemberHandling(JsonUnmappedMemberHandling.Disallow)]
internal sealed record PublishRequest(
    Guid Id, string Title, string Summary, string Category, string Topic, string Difficulty,
    int Points, string Body, string Instructions, string Answer, bool IgnoreCase)
{
    public override string ToString() => $"PublishRequest {{ Id = {Id} }}";
}

internal sealed record PublishedSummary(Guid Id, Guid VersionId, string Title, string Category,
    string Difficulty, int Points, DateTimeOffset PublishedAt);

internal sealed record PublishedDetail(Guid Id, Guid VersionId, string Title, string Category,
    string Difficulty, int Points, DateTimeOffset PublishedAt, string Summary, string Topic,
    string Body, string Instructions);

internal sealed record PublicationResult(PublishedSummary? Item, bool Denied = false);

internal sealed class PublicationStore(CatalogDbContext db, TimeProvider clock, SessionAccess access)
{
    private const string CaseNotice = "\n答案不区分大小写，首尾空白和全半角仍须一致。";

    public static Dictionary<string, string[]> Validate(PublishRequest request)
    {
        var errors = new Dictionary<string, string[]>();
        void Check(string key, string label, string? text, int max)
        {
            if (string.IsNullOrWhiteSpace(text) || text.Contains('\0') || text.Length > max)
                errors[key] = [$"{label}不能为空、包含空字符或超过 {max} 字。"];
        }

        if (request.Id == Guid.Empty) errors["id"] = ["请提供有效的题目 ID。"];
        Check("title", "题名", request.Title, 80);
        Check("summary", "简介", request.Summary, 180);
        Check("category", "方向", request.Category, 32);
        Check("topic", "专题", request.Topic, 32);
        Check("body", "题面", request.Body, 12000);
        Check("instructions", "作答要求", request.Instructions, 500);
        Check("answer", "答案", request.Answer, 256);
        if (request.Difficulty is not ("简单" or "中等" or "困难" or "极难"))
            errors["difficulty"] = ["难度须为简单、中等、困难或极难。"];
        if (request.Points is < 1 or > 10000) errors["points"] = ["分值须在 1 到 10000 之间。"];
        return errors;
    }

    public async Task<PublicationResult> PublishAsync(PublishRequest request, CancellationToken ct)
    {
        // 同一个稳定 ID 的并发发布由主键裁决，冲突不产生新版本。
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var inserted = await db.Database.ExecuteSqlAsync($"""
            INSERT INTO catalog.challenges (id) VALUES ({request.Id}) ON CONFLICT (id) DO NOTHING
            """, ct);
        if (inserted == 0) return new(null);

        // 与 PostgreSQL 的微秒精度一致，首次响应和后续读取返回同一时刻。
        var now = clock.GetUtcNow();
        var version = new ChallengeVersion
        {
            Id = Guid.NewGuid(),
            ChallengeId = request.Id,
            Number = 1,
            OperatorId = access.Current.UserId,
            PublishedAt = now.AddTicks(-(now.Ticks % TimeSpan.TicksPerMicrosecond)),
            Title = request.Title,
            Summary = request.Summary,
            Category = request.Category,
            Topic = request.Topic,
            Difficulty = request.Difficulty,
            Points = request.Points,
            Body = request.Body,
            Instructions = request.Instructions,
            Answer = request.Answer,
            IgnoreCase = request.IgnoreCase
        };
        db.Versions.Add(version);
        await db.SaveChangesAsync(ct);
        if (!await access.ConfirmAdminWriteAsync(tx.GetDbTransaction(), ct)) return new(null, Denied: true);
        await tx.CommitAsync(ct);
        return new(new PublishedSummary(version.ChallengeId, version.Id, version.Title, version.Category,
            version.Difficulty, version.Points, version.PublishedAt));
    }

    private IQueryable<ChallengeVersion> Latest => db.Versions.Where(v => !db.Versions.Any(newer =>
        newer.ChallengeId == v.ChallengeId && newer.Number > v.Number));

    public Task<PublishedSummary[]> ListAsync(CancellationToken ct) =>
        Latest.OrderByDescending(v => v.PublishedAt).ThenBy(v => v.ChallengeId).Take(50)
            .Select(v => new PublishedSummary(v.ChallengeId, v.Id, v.Title, v.Category,
                v.Difficulty, v.Points, v.PublishedAt)).ToArrayAsync(ct);

    public Task<PublishedDetail?> GetAsync(Guid id, CancellationToken ct) =>
        Latest.Where(v => v.ChallengeId == id)
            .Select(v => new PublishedDetail(v.ChallengeId, v.Id, v.Title, v.Category, v.Difficulty,
                v.Points, v.PublishedAt, v.Summary, v.Topic, v.Body,
                v.IgnoreCase ? v.Instructions + CaseNotice : v.Instructions))
            .SingleOrDefaultAsync(ct);
}
