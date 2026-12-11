using LibraryHub.Data;
using LibraryHub.DTOs.BorrowRequest;
using LibraryHub.DTOs.Pagination;
using LibraryHub.Extensions;
using LibraryHub.Interfaces;
using LibraryHub.Models;
using LibraryHub.Shared;
using Microsoft.EntityFrameworkCore;

namespace LibraryHub.Services;

public class BorrowRequestRepository(
    ApplicationDbContext context,
    ILogger<BorrowRequestRepository> logger) : IBorrowRequestRepository
{
    private const int LoanPeriodDays = 14;
    private const int MaxDueDays = 60;
    public const int MaxActiveBooks = 5;

    public async Task<ApiResponse<PaginationResponseDto<BorrowRequestResponseDto>>> GetAllAsync(
        string? userId, bool isStaff, PaginationParams page)
    {
        if (string.IsNullOrWhiteSpace(userId))
            return ApiResponse<PaginationResponseDto<BorrowRequestResponseDto>>.Fail(ApiMessage.Loans.UserIdMissing);

        if (page.PageNumber < 1 || page.PageSize < 1)
            return ApiResponse<PaginationResponseDto<BorrowRequestResponseDto>>
                .Fail(ApiMessage.Common.InvalidPaginationParameters);

        var query = context.BorrowRequests.AsNoTracking().WhereSearch(page.Search, r => r.Status);

        if (!isStaff)
            query = query.Where(r => r.Member.ApplicationUserId == userId);

        var requests = await query
            .OrderBy(r => r.Status == BorrowRequest.Pending ? 0 : 1)
            .ThenByDescending(r => r.RequestedAt)
            .Select(r => new BorrowRequestResponseDto
            {
                Id = r.Id,
                BookId = r.BookId,
                BookTitle = r.Book.Title,
                MemberId = r.MemberId,
                MemberName = r.Member.ApplicationUser.FullName,
                MembershipNumber = r.Member.MembershipNumber,
                Status = r.Status,
                RequestedAt = r.RequestedAt,
                ProcessedAt = r.ProcessedAt,
                RejectionReason = r.RejectionReason
            })
            .ToPaginatedResponseAsync(page.PageNumber, page.PageSize);

        return ApiResponse<PaginationResponseDto<BorrowRequestResponseDto>>
            .Ok(ApiMessage.BorrowRequests.GetAll, requests);
    }

    public async Task<ApiResponse<BorrowRequestResponseDto?>> CreateAsync(string? userId, int bookId)
    {
        if (string.IsNullOrWhiteSpace(userId))
            return ApiResponse<BorrowRequestResponseDto?>.Fail(ApiMessage.Loans.UserIdMissing);

        await MemberProvisioning.EnsureMemberForMemberRoleAsync(context, userId, logger);

        var member = await context.Members
            .Include(m => m.ApplicationUser)
            .FirstOrDefaultAsync(m => m.ApplicationUserId == userId && m.IsActive);

        if (member == null)
        {
            logger.LogWarning("Borrow request failed: no active member for UserId={UserId}", userId);
            return ApiResponse<BorrowRequestResponseDto?>.Fail(ApiMessage.Loans.MemberProfileNotFound);
        }

        var book = await context.Books.FirstOrDefaultAsync(b => b.Id == bookId);
        if (book == null)
            return ApiResponse<BorrowRequestResponseDto?>.Fail(ApiMessage.Books.NotFound);

        if (book.AvailableCopies <= 0)
            return ApiResponse<BorrowRequestResponseDto?>.Fail(ApiMessage.Loans.CopiesError);

        var alreadyBorrowed = await context.Loans
            .AnyAsync(l => l.MemberId == member.Id && l.BookId == bookId && l.ReturnDate == null);
        if (alreadyBorrowed)
            return ApiResponse<BorrowRequestResponseDto?>.Fail(ApiMessage.Loans.AlreadyBorrowed);

        var held = await context.Loans.CountAsync(l => l.MemberId == member.Id && l.ReturnDate == null)
            + await context.BorrowRequests.CountAsync(r => r.MemberId == member.Id && r.Status == BorrowRequest.Pending);
        if (held >= MaxActiveBooks)
            return ApiResponse<BorrowRequestResponseDto?>.Fail(ApiMessage.BorrowRequests.LimitReached);

        var alreadyRequested = await context.BorrowRequests
            .AnyAsync(r => r.MemberId == member.Id && r.BookId == bookId && r.Status == BorrowRequest.Pending);
        if (alreadyRequested)
            return ApiResponse<BorrowRequestResponseDto?>.Fail(ApiMessage.BorrowRequests.AlreadyRequested);

        var request = new BorrowRequest { BookId = book.Id, MemberId = member.Id, RequestedAt = DateTime.UtcNow };
        context.BorrowRequests.Add(request);
        await context.SaveChangesAsync();

        logger.LogInformation("Borrow request {RequestId} created for BookId={BookId}, MemberId={MemberId}",
            request.Id, book.Id, member.Id);

        return ApiResponse<BorrowRequestResponseDto?>.Ok(ApiMessage.BorrowRequests.Created, new BorrowRequestResponseDto
        {
            Id = request.Id,
            BookId = book.Id,
            BookTitle = book.Title,
            MemberId = member.Id,
            MemberName = member.ApplicationUser.FullName,
            MembershipNumber = member.MembershipNumber,
            Status = request.Status,
            RequestedAt = request.RequestedAt
        });
    }

    public async Task<ApiResponse<bool>> ApproveAsync(int id, string? staffUserId, DateTime? dueDate = null)
    {
        var now = DateTime.UtcNow;
        var due = dueDate?.ToUniversalTime() ?? now.AddDays(LoanPeriodDays);

        if (due <= now || due > now.AddDays(MaxDueDays))
            return ApiResponse<bool>.Fail(ApiMessage.BorrowRequests.InvalidDueDate);

        var request = await context.BorrowRequests
            .Include(r => r.Book)
            .Include(r => r.Member)
            .FirstOrDefaultAsync(r => r.Id == id);

        if (request == null)
            return ApiResponse<bool>.Fail(ApiMessage.BorrowRequests.NotFound);

        if (request.Status != BorrowRequest.Pending)
            return ApiResponse<bool>.Fail(ApiMessage.BorrowRequests.AlreadyProcessed);

        if (request.Book.AvailableCopies <= 0)
            return ApiResponse<bool>.Fail(ApiMessage.Loans.CopiesError);

        if (!request.Member.IsActive)
            return ApiResponse<bool>.Fail(ApiMessage.Loans.CreateFailed);

        var onLoan = await context.Loans.CountAsync(l => l.MemberId == request.MemberId && l.ReturnDate == null);
        if (onLoan >= MaxActiveBooks)
            return ApiResponse<bool>.Fail(ApiMessage.BorrowRequests.MemberLimitReached);

        // Loan, stock and request status are saved in one SaveChanges, so they succeed or fail together
        var loan = new Loan
        {
            BookId = request.BookId,
            MemberId = request.MemberId,
            LoanDate = now,
            DueDate = due,
            Status = "Issued",
            CreatedAt = now
        };

        request.Book.AvailableCopies--;
        request.Loan = loan;
        request.Status = BorrowRequest.Approved;
        request.ProcessedAt = now;
        request.ProcessedByUserId = staffUserId;
        context.Loans.Add(loan);

        try
        {
            await context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            logger.LogWarning("Borrow request {RequestId} was processed by someone else first", id);
            return ApiResponse<bool>.Fail(ApiMessage.BorrowRequests.AlreadyProcessed);
        }

        logger.LogInformation("Borrow request {RequestId} approved, LoanId={LoanId}", id, loan.Id);
        return ApiResponse<bool>.Ok(ApiMessage.BorrowRequests.Approved, true);
    }

    public async Task<ApiResponse<bool>> RejectAsync(int id, string? staffUserId, string? reason = null)
    {
        reason = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
        if (reason is { Length: > 300 })
            return ApiResponse<bool>.Fail(ApiMessage.BorrowRequests.ReasonTooLong);

        var request = await context.BorrowRequests.FirstOrDefaultAsync(r => r.Id == id);
        if (request == null)
            return ApiResponse<bool>.Fail(ApiMessage.BorrowRequests.NotFound);

        if (request.Status != BorrowRequest.Pending)
            return ApiResponse<bool>.Fail(ApiMessage.BorrowRequests.AlreadyProcessed);

        request.Status = BorrowRequest.Rejected;
        request.RejectionReason = reason;
        request.ProcessedAt = DateTime.UtcNow;
        request.ProcessedByUserId = staffUserId;

        try
        {
            await context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException)
        {
            return ApiResponse<bool>.Fail(ApiMessage.BorrowRequests.AlreadyProcessed);
        }

        logger.LogInformation("Borrow request {RequestId} rejected", id);
        return ApiResponse<bool>.Ok(ApiMessage.BorrowRequests.Rejected, true);
    }
}
