using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Dal.Migrations
{
    /// <inheritdoc />
    public partial class RenameDescriptionToNameAndAddDescription : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.RenameColumn(
                name: "description",
                table: "poses",
                newName: "name");

            migrationBuilder.RenameColumn(
                name: "description",
                table: "moves",
                newName: "name");

            // Hand-corrected. EF scaffolded this pair as AlterColumn(description -> 500) +
            // AddColumn(name), which keeps the existing text where it is: every saved position
            // would have ended up with its name sitting in the new description column and an
            // empty name. The column that exists holds what the SPA calls the name, so it is
            // renamed, and the description is the one being added.
            migrationBuilder.RenameColumn(
                name: "description",
                table: "positions",
                newName: "name");

            migrationBuilder.AddColumn<string>(
                name: "description",
                table: "positions",
                type: "character varying(500)",
                maxLength: 500,
                nullable: false,
                defaultValue: "");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // The mirror of Up: the added column goes, the renamed one comes back. Anything typed
            // into a description is lost on the way down, which is what dropping a column means.
            migrationBuilder.DropColumn(
                name: "description",
                table: "positions");

            migrationBuilder.RenameColumn(
                name: "name",
                table: "positions",
                newName: "description");

            migrationBuilder.RenameColumn(
                name: "name",
                table: "poses",
                newName: "description");

            migrationBuilder.RenameColumn(
                name: "name",
                table: "moves",
                newName: "description");
        }
    }
}
