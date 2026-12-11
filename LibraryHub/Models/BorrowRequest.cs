namespace LibraryHub.Models;

public class BorrowRequest // A member's ask to borrow a book; a librarian approves or rejects it
{
    public const string Pending = "Pending";
    public const string Approved = "Approved";
    public const string Rejected = "Rejected";

    public int Id { get; set; }
    public int BookId { get; set; }
    public Book Book { get; set; } = null!;
    public int MemberId { get; set; }
    public Member Member { get; set; } = null!;
    public string Status { get; set; } = Pending;
    public DateTime RequestedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ProcessedAt { get; set; }
    public string? ProcessedByUserId { get; set; }
    public string? RejectionReason { get; set; }
    public int? LoanId { get; set; }
    public Loan? Loan { get; set; }
}
