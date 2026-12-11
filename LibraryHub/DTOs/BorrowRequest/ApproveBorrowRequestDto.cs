namespace LibraryHub.DTOs.BorrowRequest;

public class ApproveBorrowRequestDto
{
    /// <summary>Optional. Defaults to 14 days from approval.</summary>
    public DateTime? DueDate { get; set; }
}
