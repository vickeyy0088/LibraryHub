using LibraryHub.DTOs.BorrowRequest;
using LibraryHub.DTOs.Pagination;
using LibraryHub.Shared;

namespace LibraryHub.Interfaces;

public interface IBorrowRequestRepository
{
    Task<ApiResponse<PaginationResponseDto<BorrowRequestResponseDto>>> GetAllAsync(string? userId, bool isStaff, PaginationParams page);
    Task<ApiResponse<BorrowRequestResponseDto?>> CreateAsync(string? userId, int bookId);
    Task<ApiResponse<bool>> ApproveAsync(int id, string? staffUserId, DateTime? dueDate = null);
    Task<ApiResponse<bool>> RejectAsync(int id, string? staffUserId, string? reason = null);
}
