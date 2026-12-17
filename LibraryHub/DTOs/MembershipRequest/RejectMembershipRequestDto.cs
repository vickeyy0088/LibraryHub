using System.ComponentModel.DataAnnotations;

namespace LibraryHub.DTOs.MembershipRequest;

public class RejectMembershipRequestDto
{
    [MaxLength(300)]
    public string? Reason { get; set; }
}
