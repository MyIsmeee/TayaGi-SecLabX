using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace SecLabX.Api.Catalog.Migrations;

/// <inheritdoc />
public partial class _20270102120824_InitialCatalog : Migration
{
    /// <inheritdoc />
    protected override void Up(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.EnsureSchema(
            name: "catalog");

        migrationBuilder.CreateTable(
            name: "challenges",
            schema: "catalog",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_challenges", x => x.id);
            });

        migrationBuilder.CreateTable(
            name: "versions",
            schema: "catalog",
            columns: table => new
            {
                id = table.Column<Guid>(type: "uuid", nullable: false),
                challenge_id = table.Column<Guid>(type: "uuid", nullable: false),
                number = table.Column<int>(type: "integer", nullable: false),
                operator_id = table.Column<Guid>(type: "uuid", nullable: false),
                published_at = table.Column<DateTimeOffset>(type: "timestamp with time zone", nullable: false),
                title = table.Column<string>(type: "character varying(80)", maxLength: 80, nullable: false),
                summary = table.Column<string>(type: "character varying(180)", maxLength: 180, nullable: false),
                category = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                topic = table.Column<string>(type: "character varying(32)", maxLength: 32, nullable: false),
                difficulty = table.Column<string>(type: "text", nullable: false),
                points = table.Column<int>(type: "integer", nullable: false),
                body = table.Column<string>(type: "character varying(12000)", maxLength: 12000, nullable: false),
                instructions = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                answer = table.Column<string>(type: "character varying(256)", maxLength: 256, nullable: false),
                ignore_case = table.Column<bool>(type: "boolean", nullable: false)
            },
            constraints: table =>
            {
                table.PrimaryKey("PK_versions", x => x.id);
                table.CheckConstraint("ck_version_content", "btrim(title) <> '' AND btrim(summary) <> '' AND btrim(category) <> '' AND btrim(topic) <> '' AND btrim(body) <> '' AND btrim(instructions) <> '' AND btrim(answer) <> ''");
                table.CheckConstraint("ck_version_difficulty", "difficulty IN ('简单', '中等', '困难', '极难')");
                table.CheckConstraint("ck_version_number", "number > 0");
                table.CheckConstraint("ck_version_points", "points BETWEEN 1 AND 10000");
                table.ForeignKey(
                    name: "FK_versions_challenges_challenge_id",
                    column: x => x.challenge_id,
                    principalSchema: "catalog",
                    principalTable: "challenges",
                    principalColumn: "id",
                    onDelete: ReferentialAction.Restrict);
            });

        migrationBuilder.CreateIndex(
            name: "IX_versions_challenge_id_number",
            schema: "catalog",
            table: "versions",
            columns: new[] { "challenge_id", "number" },
            unique: true);

        migrationBuilder.CreateIndex(
            name: "IX_versions_published_at_challenge_id",
            schema: "catalog",
            table: "versions",
            columns: new[] { "published_at", "challenge_id" },
            descending: new[] { true, false });
    }

    /// <inheritdoc />
    protected override void Down(MigrationBuilder migrationBuilder)
    {
        migrationBuilder.DropTable(
            name: "versions",
            schema: "catalog");

        migrationBuilder.DropTable(
            name: "challenges",
            schema: "catalog");
    }
}
