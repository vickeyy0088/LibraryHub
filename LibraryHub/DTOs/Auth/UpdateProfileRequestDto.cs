using System.ComponentModel.DataAnnotations;

namespace LibraryHub.DTOs.Auth;

public class UpdateProfileRequestDto
{
    [Required]
    [StringLength(100, MinimumLength = 2)]
    public string FullName { get; set; } = string.Empty;
}
