using System.ComponentModel.DataAnnotations;

namespace LibraryHub.DTOs.BorrowRequest;

public class RejectBorrowRequestDto
{
    [MaxLength(300)]
    public string? Reason { get; set; }
}
