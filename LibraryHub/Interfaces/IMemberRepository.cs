using LibraryHub.DTOs.Member;
using LibraryHub.DTOs.Pagination;
using LibraryHub.Shared;

namespace LibraryHub.Interfaces;

public interface IMemberRepository
{
    Task<ApiResponse<PaginationResponseDto<MemberResponseDto>>> GetAllAsync(PaginationParams query);
    Task<ApiResponse<PaginationResponseDto<AvailableUserDto>>> GetAvailableUsersAsync(PaginationParams query);
    Task<ApiResponse<MemberResponseDto?>> GetByIdAsync(int id);
    Task<ApiResponse<MemberResponseDto?>> GetByUserIdAsync(string applicationUserId);
    Task<ApiResponse<MemberResponseDto>> CreateAsync(MemberCreateDto request, string? staffUserId = null);
    Task<ApiResponse<MemberResponseDto>> UpdateAsync(int id, MemberUpdateDto request);
    Task<ApiResponse<bool>> DeleteAsync(int id);
}
