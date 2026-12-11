using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LibraryHub.Migrations
{
    /// <inheritdoc />
    public partial class BorrowRequestRejectionReason : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "RejectionReason",
                table: "BorrowRequests",
                type: "character varying(300)",
                maxLength: 300,
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "RejectionReason",
                table: "BorrowRequests");
        }
    }
}
