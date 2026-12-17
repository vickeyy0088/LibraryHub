using LibraryHub.Data;
using LibraryHub.DTOs.Member;
using LibraryHub.DTOs.MembershipRequest;
using LibraryHub.DTOs.Pagination;
using LibraryHub.Extensions;
using LibraryHub.Interfaces;
using LibraryHub.Models;
using LibraryHub.Shared;
using Microsoft.EntityFrameworkCore;

namespace LibraryHub.Services;

public class MembershipRequestRepository(
    ApplicationDbContext context,
    IMemberRepository members,
    ILogger<MembershipRequestRepository> logger) : IMembershipRequestRepository
{
    public async Task<ApiResponse<PaginationResponseDto<MembershipRequestResponseDto>>> GetAllAsync(
        string? userId, bool isStaff, PaginationParams page)
    {
        if (string.IsNullOrWhiteSpace(userId))
            return ApiResponse<PaginationResponseDto<MembershipRequestResponseDto>>.Fail(ApiMessage.Loans.UserIdMissing);

        if (page.PageNumber < 1 || page.PageSize < 1)
            return ApiResponse<PaginationResponseDto<MembershipRequestResponseDto>>
                .Fail(ApiMessage.Common.InvalidPaginationParameters);

        var query = context.MembershipRequests.AsNoTracking().WhereSearch(page.Search, r => r.Status);

        if (!isStaff)
            query = query.Where(r => r.ApplicationUserId == userId);

        var requests = await query
            .OrderBy(r => r.Status == MembershipRequest.Pending ? 0 : 1)
            .ThenByDescending(r => r.RequestedAt)
            .Select(r => new MembershipRequestResponseDto
            {
                Id = r.Id,
                ApplicationUserId = r.ApplicationUserId,
                FullName = r.ApplicationUser.FullName,
                Email = r.ApplicationUser.Email,
                Status = r.Status,
                RequestedAt = r.RequestedAt,
                ProcessedAt = r.ProcessedAt,
                RejectionReason = r.RejectionReason
            })
            .ToPaginatedResponseAsync(page.PageNumber, page.PageSize);

        return ApiResponse<PaginationResponseDto<MembershipRequestResponseDto>>
            .Ok(ApiMessage.MembershipRequests.GetAll, requests);
    }

    public async Task<ApiResponse<MembershipRequestResponseDto?>> CreateAsync(string? userId)
    {
        if (string.IsNullOrWhiteSpace(userId))
            return ApiResponse<MembershipRequestResponseDto?>.Fail(ApiMessage.Loans.UserIdMissing);

        var user = await context.Users
            .Where(u => u.Id == userId)
            .Select(u => new { u.FullName, u.Email })
            .FirstOrDefaultAsync();
        if (user == null)
            return ApiResponse<MembershipRequestResponseDto?>.Fail(ApiMessage.Users.NotFound);

        var isStaff = await context.UserRoles
            .Where(ur => ur.UserId == userId)
            .Join(context.Roles, ur => ur.RoleId, r => r.Id, (_, r) => r.Name)
            .AnyAsync(name => name == "Admin" || name == "Librarian");
        if (isStaff)
            return ApiResponse<MembershipRequestResponseDto?>.Fail(ApiMessage.MembershipRequests.NotAMemberRole);

        if (await context.Members.AnyAsync(m => m.ApplicationUserId == userId))
            return ApiResponse<MembershipRequestResponseDto?>.Fail(ApiMessage.MembershipRequests.AlreadyMember);

        if (await context.MembershipRequests.AnyAsync(r =>
                r.ApplicationUserId == userId && r.Status == MembershipRequest.Pending))
            return ApiResponse<MembershipRequestResponseDto?>.Fail(ApiMessage.MembershipRequests.AlreadyRequested);

        var request = new MembershipRequest { ApplicationUserId = userId, RequestedAt = DateTime.UtcNow };
        context.MembershipRequests.Add(request);
        await context.SaveChangesAsync();

        logger.LogInformation("Membership request {RequestId} created for {UserId}", request.Id, userId);

        return ApiResponse<MembershipRequestResponseDto?>.Ok(ApiMessage.MembershipRequests.Created,
            new MembershipRequestResponseDto
            {
                Id = request.Id,
                ApplicationUserId = userId,
                FullName = user.FullName,
                Email = user.Email,
                Status = request.Status,
                RequestedAt = request.RequestedAt
            });
    }

    public async Task<ApiResponse<bool>> ApproveAsync(int id, string? staffUserId)
    {
        var request = await context.MembershipRequests.FirstOrDefaultAsync(r => r.Id == id);
        if (request == null)
            return ApiResponse<bool>.Fail(ApiMessage.MembershipRequests.NotFound);

        if (request.Status != MembershipRequest.Pending)
            return ApiResponse<bool>.Fail(ApiMessage.MembershipRequests.AlreadyProcessed);

        // Creating the member also marks this user's pending request as approved
        var created = await members.CreateAsync(
            new MemberCreateDto { ApplicationUserId = request.ApplicationUserId }, staffUserId);

        if (!created.Success)
            return ApiResponse<bool>.Fail(created.Message);

        logger.LogInformation("Membership request {RequestId} approved by {StaffId}", id, staffUserId);
        return ApiResponse<bool>.Ok(ApiMessage.MembershipRequests.Approved, true);
    }

    public async Task<ApiResponse<bool>> RejectAsync(int id, string? staffUserId, string? reason)
    {
        reason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
        if (reason is { Length: > 300 })
            return ApiResponse<bool>.Fail(ApiMessage.MembershipRequests.ReasonTooLong);

        var request = await context.MembershipRequests.FirstOrDefaultAsync(r => r.Id == id);
        if (request == null)
            return ApiResponse<bool>.Fail(ApiMessage.MembershipRequests.NotFound);

        if (request.Status != MembershipRequest.Pending)
            return ApiResponse<bool>.Fail(ApiMessage.MembershipRequests.AlreadyProcessed);

        request.Status = MembershipRequest.Rejected;
        request.RejectionReason = reason;
        request.ProcessedAt = DateTime.UtcNow;
        request.ProcessedByUserId = staffUserId;

        try
        {
            await context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiResponse<bool>.Fail(ApiMessage.MembershipRequests.AlreadyProcessed);
        }

        logger.LogInformation("Membership request {RequestId} rejected by {StaffId}", id, staffUserId);
        return ApiResponse<bool>.Ok(ApiMessage.MembershipRequests.Rejected, true);
    }
}
