using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using SecLabX.Api.Accounts;
using SecLabX.Api.Catalog;
using SecLabX.Tests.PostgreSql;
using Xunit;

namespace SecLabX.Tests;

public sealed class PublicationTests(PostgreSqlFixture postgres) : IClassFixture<PostgreSqlFixture>
{
    private const string Publish = "/api/admin/challenges";
    private const string Antiforgery = "/api/admin/antiforgery";
    private static CancellationToken Ct => TestContext.Current.CancellationToken;
    private static string Detail(Guid id) => $"/api/challenges/{id}";

    private static PublishRequest Screening() => new(
        Guid.NewGuid(), "消失的时间戳", "从展览记录中还原缺失的时间。", "取证分析", "时间序列", "简单", 100,
        "光影展的放映室每隔 15 分钟播放一次短片。当天没有停映或加场。\n初光 10:00、折射 10:15、浮影 缺失、暮色 10:45。",
        "补全第三场的开始时间，使用 24 小时制，格式为 HH:MM。", "10:30", false);

    private static PublishRequest Tapes() => new(
        Guid.NewGuid(), "失序的磁带", "按录制时间重排散落的磁带。", "取证分析", "时间序列", "中等", 200,
        "同一天录下的三盘磁带在搬运中打乱了顺序。每盘磁带上都标有开始录制的时间。\nA 14:05、B 09:15、C 11:40。",
        "按从早到晚排列磁带编号，中间不加分隔符。", "BCA", true);

    private CatalogDbContext OpenCatalog() => new(new DbContextOptionsBuilder<CatalogDbContext>()
        .UseNpgsql(postgres.ConnectionString, CatalogDbContext.Configure).Options);

    private async Task<(Guid User, Guid Session)> BootstrapAsync(bool admin)
    {
        await using var db = postgres.OpenDb();
        var store = new AccountStore(db, TimeProvider.System, Options.Create(new IdentityOptions()));
        var identity = new VerifiedIdentity("test", Guid.NewGuid().ToString(), admin ? "出题人" : "学员");
        var id = await store.ResolveAsync(identity, Ct);
        await db.Users.Where(u => u.Id == id).ExecuteUpdateAsync(set =>
            set.SetProperty(u => u.IsMember, true).SetProperty(u => u.IsAdmin, admin), Ct);
        return (id, Assert.IsType<Guid>(await store.OpenSessionAsync(identity, Ct)));
    }

    private SessionTests.TestHost Host(Guid? session = null) =>
        new(session.HasValue, connection: postgres.ConnectionString, sessionId: session?.ToString() ?? "");

    private static HttpClient Client(SessionTests.TestHost host) =>
        host.CreateClient(new() { BaseAddress = new Uri("https://localhost"), AllowAutoRedirect = false });

    private static async Task AuthorizeWriteAsync(HttpClient client)
    {
        var response = await client.GetFromJsonAsync<JsonElement>(Antiforgery, Ct);
        var token = response.GetProperty("requestToken").GetString();
        Assert.False(string.IsNullOrEmpty(token));
        client.DefaultRequestHeaders.Add("X-CSRF-TOKEN", token);
    }

    [PostgreSqlFact]
    public async Task PublicationRequiresCurrentAdminAndAntiforgery()
    {
        await using var catalog = OpenCatalog();
        await catalog.Database.MigrateAsync(Ct);
        var request = Screening();
        var admin = await BootstrapAsync(true);
        var learner = await BootstrapAsync(false);
        await using var guestHost = Host();
        await using var learnerHost = Host(learner.Session);
        await using var adminHost = Host(admin.Session);
        using var guest = Client(guestHost);
        using var student = Client(learnerHost);
        using var publisher = Client(adminHost);
        Assert.Equal(HttpStatusCode.Unauthorized, (await guest.GetAsync(Detail(request.Id), Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await student.GetAsync(Detail(request.Id), Ct)).StatusCode);
        foreach (var (client, expected) in new[] { (guest, HttpStatusCode.Unauthorized), (student, HttpStatusCode.Forbidden) })
        {
            Assert.Equal(expected, (await client.GetAsync(Antiforgery, Ct)).StatusCode);
            Assert.Equal(expected, (await client.GetAsync(Publish, Ct)).StatusCode);
            Assert.Equal(expected, (await client.PostAsJsonAsync(Publish, request, Ct)).StatusCode);
        }
        Assert.Equal(HttpStatusCode.Forbidden, (await publisher.PostAsJsonAsync(Publish, request, Ct)).StatusCode);
        await AuthorizeWriteAsync(publisher);
        await using var db = postgres.OpenDb();
        var store = new AccountStore(db, TimeProvider.System, Options.Create(new IdentityOptions()));
        var operatorSession = (await BootstrapAsync(true)).Session;
        Assert.True(await store.SetAdminAsync(operatorSession, admin.User, false, Ct));
        Assert.Equal(HttpStatusCode.Forbidden, (await publisher.PostAsJsonAsync(Publish, request, Ct)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await student.GetAsync(Detail(request.Id), Ct)).StatusCode);
    }

    [PostgreSqlFact]
    public async Task RevokingAdminWhilePublicationWaitsRollsBackBothWrites()
    {
        await using var catalog = OpenCatalog();
        await catalog.Database.MigrateAsync(Ct);
        var author = await BootstrapAsync(true);
        var operatorSession = (await BootstrapAsync(true)).Session;
        await using var host = Host(author.Session);
        using var publisher = Client(host);
        await AuthorizeWriteAsync(publisher);
        var sample = Screening();
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(Ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(15));
        var token = timeout.Token;
        await using var blocker = await catalog.Database.BeginTransactionAsync(token);
        await catalog.Database.ExecuteSqlRawAsync("LOCK TABLE catalog.challenges IN SHARE MODE", token);
        var publishing = publisher.PostAsJsonAsync(Publish, sample, token);

        // 等待 PostgreSQL 确认已通过请求鉴权的 INSERT 正被当前事务阻塞。
        while (!await catalog.Database.SqlQueryRaw<bool>("""
            SELECT EXISTS (
                SELECT 1 FROM pg_locks
                WHERE relation = 'catalog.challenges'::regclass
                  AND mode = 'RowExclusiveLock' AND NOT granted
                  AND pg_backend_pid() = ANY(pg_blocking_pids(pid))
            ) AS "Value"
            """).SingleAsync(token))
        {
            Assert.False(publishing.IsCompleted);
            await Task.Delay(10, token);
        }
        await using var db = postgres.OpenDb();
        var store = new AccountStore(db, TimeProvider.System, Options.Create(new IdentityOptions()));
        Assert.True(await store.SetAdminAsync(operatorSession, author.User, false, token));
        await blocker.CommitAsync(token);

        using var response = await publishing;
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
        Assert.False(await catalog.Challenges.AnyAsync(c => c.Id == sample.Id, token));
        Assert.False(await catalog.Versions.AnyAsync(v => v.ChallengeId == sample.Id, token));
    }

    [PostgreSqlFact]
    public async Task TwoOrdinaryChallengesRoundTripWithoutExposingGradingRules()
    {
        await using var catalog = OpenCatalog();
        await catalog.Database.MigrateAsync(Ct);
        var applied = (await catalog.Database.GetAppliedMigrationsAsync(Ct)).ToArray();
        Assert.NotEmpty(applied);
        Assert.False(catalog.Database.HasPendingModelChanges());
        var author = await BootstrapAsync(true);
        await using var admin = Host(author.Session);
        await using var learner = Host((await BootstrapAsync(false)).Session);
        using var publisher = Client(admin);
        using var student = Client(learner);
        await AuthorizeWriteAsync(publisher);
        var samples = new[] { Screening(), Tapes() };
        foreach (var sample in samples)
        {
            using var response = await publisher.PostAsJsonAsync(Publish, sample, Ct);
            Assert.Equal(HttpStatusCode.Created, response.StatusCode);
            Assert.Equal(Detail(sample.Id), response.Headers.Location?.OriginalString);
            var result = await response.Content.ReadFromJsonAsync<JsonElement>(Ct);
            VerifyPublicFields(result, sample);
            var created = result.Deserialize<PublishedSummary>(JsonSerializerOptions.Web);
            Assert.NotNull(created);
            Assert.Equal(sample.Id, created.Id);
            Assert.NotEqual(Guid.Empty, created.VersionId);
            var version = await catalog.Versions.SingleAsync(v => v.Id == created.VersionId, Ct);
            Assert.Equal(author.User, version.OperatorId);
            Assert.Equal(created.PublishedAt, version.PublishedAt);
            Assert.Equal(sample.Answer, version.Answer);
            Assert.Equal(sample.IgnoreCase, version.IgnoreCase);
        }

        await catalog.Database.MigrateAsync(Ct);
        Assert.Equal(applied, await catalog.Database.GetAppliedMigrationsAsync(Ct));
        var list = await publisher.GetFromJsonAsync<JsonElement[]>(Publish, Ct);
        Assert.NotNull(list);
        foreach (var sample in samples)
        {
            var item = Assert.Single(list, row => row.GetProperty("id").GetGuid() == sample.Id);
            VerifyPublicFields(item, sample);
            var detail = await student.GetFromJsonAsync<JsonElement>(Detail(sample.Id), Ct);
            VerifyPublicFields(detail, sample);
            var result = detail.Deserialize<PublishedDetail>(JsonSerializerOptions.Web);
            Assert.NotNull(result);
            Assert.Equal(item.GetProperty("versionId").GetGuid(), result.VersionId);
            Assert.Equal(sample.Id, result.Id);
            Assert.Equal(sample.Title, result.Title);
            Assert.Equal(sample.Category, result.Category);
            Assert.Equal(sample.Difficulty, result.Difficulty);
            Assert.Equal(sample.Points, result.Points);
            Assert.Equal(sample.Summary, result.Summary);
            Assert.Equal(sample.Topic, result.Topic);
            Assert.Equal(sample.Body, result.Body);
            Assert.Contains(sample.Instructions, result.Instructions);
            if (sample.IgnoreCase) Assert.Contains("大小写", result.Instructions);
            else Assert.Equal(sample.Instructions, result.Instructions);
        }
    }

    private static void VerifyPublicFields(JsonElement item, PublishRequest request)
    {
        var json = item.GetRawText();
        // 时间题的答案可能恰巧出现在发布时间中。
        foreach (var field in item.EnumerateObject())
            if (field.Name != "publishedAt" && field.Value.ValueKind == JsonValueKind.String)
                Assert.DoesNotContain(request.Answer, field.Value.GetString()!, StringComparison.Ordinal);
        Assert.DoesNotContain("answer", json, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("ignoreCase", json, StringComparison.OrdinalIgnoreCase);
    }

    [PostgreSqlFact]
    public async Task ConcurrentDuplicateIdCreatesOnlyOneVersion()
    {
        await using var catalog = OpenCatalog();
        await catalog.Database.MigrateAsync(Ct);
        await using var admin = Host((await BootstrapAsync(true)).Session);
        using var publisher = Client(admin);
        await AuthorizeWriteAsync(publisher);
        var sample = Screening();
        var results = await Task.WhenAll(
            publisher.PostAsJsonAsync(Publish, sample, Ct),
            publisher.PostAsJsonAsync(Publish, sample with { Title = "同编号的另一题" }, Ct));
        var created = Assert.Single(results, r => r.StatusCode == HttpStatusCode.Created);
        Assert.Single(results, r => r.StatusCode == HttpStatusCode.Conflict);
        var winner = await created.Content.ReadFromJsonAsync<PublishedSummary>(Ct);
        var list = await publisher.GetFromJsonAsync<PublishedSummary[]>(Publish, Ct);
        Assert.NotNull(winner);
        Assert.NotNull(list);
        var saved = Assert.Single(list, item => item.Id == sample.Id);
        Assert.Equal(winner, saved);
        var version = await catalog.Versions.SingleAsync(v => v.ChallengeId == sample.Id, Ct);
        Assert.Equal(winner.VersionId, version.Id);
        catalog.Entry(version).Property(v => v.Title).CurrentValue = "覆盖版本";
        await Assert.ThrowsAsync<InvalidOperationException>(() => catalog.SaveChangesAsync(Ct));
    }

    [PostgreSqlFact]
    public async Task InvalidSubmissionsLeaveNoPublishedVersion()
    {
        await using var catalog = OpenCatalog();
        await catalog.Database.MigrateAsync(Ct);
        await using var admin = Host((await BootstrapAsync(true)).Session);
        using var publisher = Client(admin);
        await AuthorizeWriteAsync(publisher);
        var sample = Screening();
        foreach (var invalid in new[]
        {
            sample with { Id = Guid.Empty }, sample with { Difficulty = "未知" },
            sample with { Points = 0 }, sample with { Points = 10001 }, sample with { Title = " " },
            sample with { Title = new string('字', 81) }, sample with { Summary = new string('字', 181) },
            sample with { Category = new string('字', 33) }, sample with { Topic = new string('字', 33) },
            sample with { Body = new string('字', 12001) }, sample with { Instructions = new string('字', 501) },
            sample with { Answer = new string('x', 257) }
        })
        {
            using var response = await publisher.PostAsJsonAsync(Publish, invalid, Ct);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            var problem = await response.Content.ReadFromJsonAsync<JsonElement>(Ct);
            Assert.NotEmpty(problem.GetProperty("errors").EnumerateObject());
            Assert.DoesNotContain(invalid.Answer, problem.GetRawText());
        }
        Assert.Equal(HttpStatusCode.NotFound, (await publisher.GetAsync(Detail(sample.Id), Ct)).StatusCode);
        Assert.False(await catalog.Challenges.AnyAsync(c => c.Id == sample.Id, Ct));
    }
}
