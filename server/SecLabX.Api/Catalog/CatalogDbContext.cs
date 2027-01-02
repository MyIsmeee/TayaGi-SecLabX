using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Npgsql.EntityFrameworkCore.PostgreSQL.Infrastructure;

namespace SecLabX.Api.Catalog;

internal sealed class Challenge
{
    public Guid Id { get; init; }
}

internal sealed class ChallengeVersion
{
    public Guid Id { get; init; }
    public Guid ChallengeId { get; init; }
    public int Number { get; init; }
    public Guid OperatorId { get; init; }
    public DateTimeOffset PublishedAt { get; init; }
    public required string Title { get; init; }
    public required string Summary { get; init; }
    public required string Category { get; init; }
    public required string Topic { get; init; }
    public required string Difficulty { get; init; }
    public int Points { get; init; }
    public required string Body { get; init; }
    public required string Instructions { get; init; }
    public required string Answer { get; init; }
    public bool IgnoreCase { get; init; }
}

internal sealed class CatalogDbContext(DbContextOptions<CatalogDbContext> options) : DbContext(options)
{
    private const string Schema = "catalog";

    public DbSet<Challenge> Challenges => Set<Challenge>();
    public DbSet<ChallengeVersion> Versions => Set<ChallengeVersion>();

    public static void Configure(NpgsqlDbContextOptionsBuilder options) =>
        options.SetPostgresVersion(19, 0).MigrationsHistoryTable("__EFMigrationsHistory", Schema);

    private void EnsureAppendOnly()
    {
        if (ChangeTracker.Entries<ChallengeVersion>().Any(e => e.State is EntityState.Modified or EntityState.Deleted))
            throw new InvalidOperationException("已发布版本只能追加，不可覆盖或删除。");
    }

    public override int SaveChanges(bool acceptAllChangesOnSuccess)
    {
        EnsureAppendOnly();
        return base.SaveChanges(acceptAllChangesOnSuccess);
    }

    public override Task<int> SaveChangesAsync(bool acceptAllChangesOnSuccess, CancellationToken cancellationToken = default)
    {
        EnsureAppendOnly();
        return base.SaveChangesAsync(acceptAllChangesOnSuccess, cancellationToken);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.Entity<Challenge>(challenge =>
        {
            challenge.ToTable("challenges");
            challenge.Property(c => c.Id).HasColumnName("id").ValueGeneratedNever();
        });

        modelBuilder.Entity<ChallengeVersion>(version =>
        {
            version.ToTable("versions", table =>
            {
                table.HasCheckConstraint("ck_version_number", "number > 0");
                table.HasCheckConstraint("ck_version_points", "points BETWEEN 1 AND 10000");
                table.HasCheckConstraint("ck_version_difficulty", "difficulty IN ('简单', '中等', '困难', '极难')");
                table.HasCheckConstraint("ck_version_content",
                    "btrim(title) <> '' AND btrim(summary) <> '' AND btrim(category) <> '' AND btrim(topic) <> '' " +
                    "AND btrim(body) <> '' AND btrim(instructions) <> '' AND btrim(answer) <> ''");
            });
            version.Property(v => v.Id).HasColumnName("id");
            version.Property(v => v.ChallengeId).HasColumnName("challenge_id");
            version.Property(v => v.Number).HasColumnName("number");
            version.Property(v => v.OperatorId).HasColumnName("operator_id");
            version.Property(v => v.PublishedAt).HasColumnName("published_at");
            version.Property(v => v.Title).HasColumnName("title").HasMaxLength(80);
            version.Property(v => v.Summary).HasColumnName("summary").HasMaxLength(180);
            version.Property(v => v.Category).HasColumnName("category").HasMaxLength(32);
            version.Property(v => v.Topic).HasColumnName("topic").HasMaxLength(32);
            version.Property(v => v.Difficulty).HasColumnName("difficulty");
            version.Property(v => v.Points).HasColumnName("points");
            version.Property(v => v.Body).HasColumnName("body").HasMaxLength(12000);
            version.Property(v => v.Instructions).HasColumnName("instructions").HasMaxLength(500);
            version.Property(v => v.Answer).HasColumnName("answer").HasMaxLength(256);
            version.Property(v => v.IgnoreCase).HasColumnName("ignore_case");
            version.HasOne<Challenge>().WithMany().HasForeignKey(v => v.ChallengeId).OnDelete(DeleteBehavior.Restrict);
            version.HasIndex(v => new { v.ChallengeId, v.Number }).IsUnique();
            version.HasIndex(v => new { v.PublishedAt, v.ChallengeId }).IsDescending(true, false);
        });
    }
}

internal sealed class CatalogDesignFactory : IDesignTimeDbContextFactory<CatalogDbContext>
{
    public CatalogDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<CatalogDbContext>().UseNpgsql(CatalogDbContext.Configure).Options);
}
