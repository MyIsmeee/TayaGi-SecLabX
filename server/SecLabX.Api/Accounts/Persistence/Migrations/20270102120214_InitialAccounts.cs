using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SecLabX.Api.Accounts.Persistence.Migrations;

/// <inheritdoc />
public partial class _20270102120214_InitialAccounts : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.EnsureSchema(
            name: "accounts");

        migrationBuilder.CreateTable(
            name: "users",
            schema: "accounts",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                provider = table.Column<string>(type: "character varying(512)", maxLength: 512, nullable: false, collation: "C"),
                subject = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false, collation: "C"),
                display_name = table.Column<string>(type: "text", nullable: false),
                is_member = table.Column<bool>(type: "boolean", nullable: false),
                is_admin = table.Column<bool>(type: "boolean", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_users", x => x.id);
                table.CheckConstraint("ck_admin_member", "NOT is_admin OR is_member");
                table.CheckConstraint("ck_user_identity", "btrim(provider) <> '' AND btrim(subject) <> '' AND btrim(display_name) <> ''");
            });

        migrationBuilder.CreateTable(
            name: "invitations",
            schema: "accounts",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                user_id = table.Column<Guid>(type: "uuid", nullable: false),
                issued_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                redeemed_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true),
                revoked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_invitations", x => x.id);
                table.CheckConstraint("ck_invitation_period", "expires_at > issued_at");
                table.CheckConstraint("ck_invitation_redemption", "redeemed_at IS NULL OR (revoked_at IS NULL AND redeemed_at >= issued_at AND redeemed_at < expires_at)");
                table.ForeignKey(
                    name: "FK_invitations_users_user_id",
                    column: x => x.user_id,
                    principalSchema: "accounts",
                    principalTable: "users",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateTable(
            name: "sessions",
            schema: "accounts",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                user_id = table.Column<Guid>(type: "uuid", nullable: false),
                created_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                expires_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                revoked_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: true)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_sessions", x => x.id);
                table.CheckConstraint("ck_session_period", "expires_at > created_at");
                table.ForeignKey(
                    name: "FK_sessions_users_user_id",
                    column: x => x.user_id,
                    principalSchema: "accounts",
                    principalTable: "users",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "IX_invitations_user_id",
            schema: "accounts",
            table: "invitations",
            column: "user_id");

        migrationBuilder.CreateIndex(
            name: "IX_sessions_user_id",
            schema: "accounts",
            table: "sessions",
            column: "user_id");

        migrationBuilder.CreateIndex(
            name: "IX_users_provider_subject",
            schema: "accounts",
            table: "users",
            columns: new[] { "provider", "subject" },
            unique: true);
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "invitations",
            schema: "accounts");

        migrationBuilder.DropTable(
            name: "sessions",
            schema: "accounts");

        migrationBuilder.DropTable(
            name: "users",
            schema: "accounts");
    }
}
