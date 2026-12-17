namespace LibraryHub.Models;

/// <summary>A registered user's ask to become a library member; a librarian or admin approves or rejects it.</summary>
public class MembershipRequest
{
    public const string Pending = "Pending";
    public const string Approved = "Approved";
    public const string Rejected = "Rejected";

    public int Id { get; set; }
    public string ApplicationUserId { get; set; } = string.Empty;
    public ApplicationUser ApplicationUser { get; set; } = null!;
    public string Status { get; set; } = Pending;
    public DateTime RequestedAt { get; set; } = DateTime.UtcNow;
    public DateTime? ProcessedAt { get; set; }
    public string? ProcessedByUserId { get; set; }
    public string? RejectionReason { get; set; }
}
