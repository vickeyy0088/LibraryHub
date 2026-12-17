using LibraryHub.DTOs.MembershipRequest;
using LibraryHub.DTOs.Pagination;
using LibraryHub.Shared;

namespace LibraryHub.Interfaces;

public interface IMembershipRequestRepository
{
    Task<ApiResponse<PaginationResponseDto<MembershipRequestResponseDto>>> GetAllAsync(string? userId, bool isStaff, PaginationParams page);
    Task<ApiResponse<MembershipRequestResponseDto?>> CreateAsync(string? userId);
    Task<ApiResponse<bool>> ApproveAsync(int id, string? staffUserId);
    Task<ApiResponse<bool>> RejectAsync(int id, string? staffUserId, string? reason);
}
