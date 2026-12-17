using System.ComponentModel.DataAnnotations;

namespace LibraryHub.DTOs.Member;

public class MemberUpdateDto : MemberRequestDto
{
    [Required]
    [StringLength(30)]
    public string MembershipNumber { get; set; } = string.Empty;
}
