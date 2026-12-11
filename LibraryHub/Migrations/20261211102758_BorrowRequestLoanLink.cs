using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace LibraryHub.Migrations
{
    /// <inheritdoc />
    public partial class BorrowRequestLoanLink : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateIndex(
                name: "IX_BorrowRequests_LoanId",
                table: "BorrowRequests",
                column: "LoanId");

            migrationBuilder.AddForeignKey(
                name: "FK_BorrowRequests_Loans_LoanId",
                table: "BorrowRequests",
                column: "LoanId",
                principalTable: "Loans",
                principalColumn: "Id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_BorrowRequests_Loans_LoanId",
                table: "BorrowRequests");

            migrationBuilder.DropIndex(
                name: "IX_BorrowRequests_LoanId",
                table: "BorrowRequests");
        }
    }
}
