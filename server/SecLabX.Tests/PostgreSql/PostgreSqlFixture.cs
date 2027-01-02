using System.Runtime.CompilerServices;
using System.Security.Cryptography;
using Microsoft.EntityFrameworkCore;
using Npgsql;
using SecLabX.Api.Accounts.Persistence;
using Testcontainers.PostgreSql;
using Xunit;

namespace SecLabX.Tests.PostgreSql;

internal sealed class PostgreSqlFactAttribute : FactAttribute
{
    public PostgreSqlFactAttribute([CallerFilePath] string? sourceFilePath = null,
        [CallerLineNumber] int sourceLineNumber = -1) : base(sourceFilePath, sourceLineNumber)
    {
        if (!PostgreSqlFixture.Enabled)
            Skip = "设置 SECLABX_POSTGRES_TESTS=1 后运行 PostgreSQL 19 集成测试。";
    }
}

public sealed class PostgreSqlFixture : IAsyncLifetime
{
    // Docker 官方 postgres:19.0 多架构镜像。
    private const string Image =
        "postgres@sha256:a3b48114862b375a73475637947e96ac529f8833eb805f85e9b3c7257e5f03e8";
    private PostgreSqlContainer? container;
    internal static bool Enabled => Environment.GetEnvironmentVariable("SECLABX_POSTGRES_TESTS") == "1";
    internal string ConnectionString { get; private set; } = "";

    public async ValueTask InitializeAsync()
    {
        if (!Enabled) return;
        var ct = TestContext.Current.CancellationToken;
        var local = Environment.GetEnvironmentVariable("SECLABX_TEST_POSTGRES");
        NpgsqlConnectionStringBuilder settings;
        if (local is null)
        {
            container = new PostgreSqlBuilder(Image)
                .WithPassword(Convert.ToHexString(RandomNumberGenerator.GetBytes(24)))
                .Build();
            await container.StartAsync(ct);
            settings = new NpgsqlConnectionStringBuilder(container.GetConnectionString());
        }
        else
        {
            settings = new NpgsqlConnectionStringBuilder(local);
            if (settings.Host != "127.0.0.1" || settings.Port == 5432 ||
                settings.Database != "postgres" || string.IsNullOrWhiteSpace(settings.Username))
                throw new InvalidOperationException("仅支持非默认端口的本机临时 PostgreSQL 实例。");
        }

        // 每个测试类在全新数据库内迁移，随专用容器或临时集群一起释放。
        settings.Pooling = false;
        var database = $"seclabx_test_{Guid.NewGuid():N}";
        await using (var connection = new NpgsqlConnection(settings.ConnectionString))
        {
            await connection.OpenAsync(ct);
            Assert.Equal(19, connection.PostgreSqlVersion.Major);
            await using var create = new NpgsqlCommand($"CREATE DATABASE {database}", connection);
            await create.ExecuteNonQueryAsync(ct);
        }
        settings.Database = database;
        ConnectionString = settings.ConnectionString;
        await using var db = OpenDb();
        await db.Database.MigrateAsync(ct);
    }

    internal AccountDbContext OpenDb() => new(new DbContextOptionsBuilder<AccountDbContext>()
        .UseNpgsql(ConnectionString, AccountDbContext.Configure).Options);

    public async ValueTask DisposeAsync()
    {
        if (container is not null) await container.DisposeAsync();
    }
}
