using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;
using Npgsql.EntityFrameworkCore.PostgreSQL.Infrastructure;

namespace SecLabX.Api.Accounts.Persistence;

internal sealed class AccountDbContext(DbContextOptions<AccountDbContext> options) : DbContext(options)
{
    private const string Schema = "accounts";

    public DbSet<SiteUser> Users => Set<SiteUser>();
    public DbSet<Invitation> Invitations => Set<Invitation>();
    public DbSet<SiteSession> Sessions => Set<SiteSession>();

    public static void Configure(NpgsqlDbContextOptionsBuilder options) =>
        options.SetPostgresVersion(19, 0).MigrationsHistoryTable("__EFMigrationsHistory", Schema);

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.HasDefaultSchema(Schema);
        modelBuilder.Entity<SiteUser>(user =>
        {
            user.ToTable("users", table =>
            {
                table.HasCheckConstraint("ck_admin_member", "NOT is_admin OR is_member");
                table.HasCheckConstraint("ck_user_identity",
                    "btrim(provider) <> '' AND btrim(subject) <> '' AND btrim(display_name) <> ''");
            });
            user.Property(u => u.Id).HasColumnName("id");
            // 签发方和稳定标识按精确值匹配，与部署环境的默认排序规则无关。
            user.Property(u => u.Provider).HasColumnName("provider").HasMaxLength(512).UseCollation("C");
            user.Property(u => u.Subject).HasColumnName("subject").HasMaxLength(255).UseCollation("C");
            user.Property(u => u.DisplayName).HasColumnName("display_name");
            user.Property(u => u.IsMember).HasColumnName("is_member");
            user.Property(u => u.IsAdmin).HasColumnName("is_admin");
            user.HasIndex(u => new { u.Provider, u.Subject }).IsUnique();
        });

        modelBuilder.Entity<Invitation>(invite =>
        {
            invite.ToTable("invitations", table =>
            {
                table.HasCheckConstraint("ck_invitation_period", "expires_at > issued_at");
                table.HasCheckConstraint("ck_invitation_redemption",
                    "redeemed_at IS NULL OR (revoked_at IS NULL AND redeemed_at >= issued_at AND redeemed_at < expires_at)");
            });
            invite.Property(i => i.Id).HasColumnName("id");
            invite.Property(i => i.UserId).HasColumnName("user_id");
            invite.Property(i => i.IssuedAt).HasColumnName("issued_at");
            invite.Property(i => i.ExpiresAt).HasColumnName("expires_at");
            invite.Property(i => i.RedeemedAt).HasColumnName("redeemed_at");
            invite.Property(i => i.RevokedAt).HasColumnName("revoked_at");
            invite.HasOne<SiteUser>().WithMany().HasForeignKey(i => i.UserId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<SiteSession>(session =>
        {
            session.ToTable("sessions", table =>
                table.HasCheckConstraint("ck_session_period", "expires_at > created_at"));
            session.Property(s => s.Id).HasColumnName("id");
            session.Property(s => s.UserId).HasColumnName("user_id");
            session.Property(s => s.CreatedAt).HasColumnName("created_at");
            session.Property(s => s.ExpiresAt).HasColumnName("expires_at");
            session.Property(s => s.RevokedAt).HasColumnName("revoked_at");
            session.HasOne<SiteUser>().WithMany().HasForeignKey(s => s.UserId).OnDelete(DeleteBehavior.Restrict);
        });
    }
}

// 生成迁移和 SQL 脚本不读取站点运行配置，也不连接数据库。
internal sealed class AccountDesignFactory : IDesignTimeDbContextFactory<AccountDbContext>
{
    public AccountDbContext CreateDbContext(string[] args) =>
        new(new DbContextOptionsBuilder<AccountDbContext>().UseNpgsql(AccountDbContext.Configure).Options);
}
