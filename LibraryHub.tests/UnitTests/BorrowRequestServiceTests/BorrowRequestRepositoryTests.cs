using FluentAssertions;
using LibraryHub.Data;
using LibraryHub.DTOs.Pagination;
using LibraryHub.Models;
using LibraryHub.Services;
using LibraryHub.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;

namespace LibraryHub.Tests.UnitTests.BorrowRequestServiceTests;

public class BorrowRequestRepositoryTests
{
    private readonly ApplicationDbContext _db;
    private readonly BorrowRequestRepository _repository;

    public BorrowRequestRepositoryTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        _db = new ApplicationDbContext(options);
        _repository = new BorrowRequestRepository(_db, new Mock<ILogger<BorrowRequestRepository>>().Object);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_WhenUserIdIsMissing()
    {
        var result = await _repository.CreateAsync(null, 1);

        result.Success.Should().BeFalse();
        result.Message.Should().Be(ApiMessage.Loans.UserIdMissing);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_WhenUserHasNoActiveMember()
    {
        await SeedAsync(memberActive: false);

        var result = await _repository.CreateAsync("user-1", 1);

        result.Message.Should().Be(ApiMessage.Loans.MemberProfileNotFound);
    }

    [Fact]
    public async Task CreateAsync_ShouldCreatePendingRequest_WithoutTouchingStockOrLoans()
    {
        await SeedAsync();

        var result = await _repository.CreateAsync("user-1", 1);

        result.Success.Should().BeTrue();
        result.Data!.Status.Should().Be(BorrowRequest.Pending);
        (await _db.Books.FindAsync(1))!.AvailableCopies.Should().Be(2);
        (await _db.Loans.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_WhenPendingRequestAlreadyExists()
    {
        await SeedAsync();
        await _repository.CreateAsync("user-1", 1);

        var result = await _repository.CreateAsync("user-1", 1);

        result.Message.Should().Be(ApiMessage.BorrowRequests.AlreadyRequested);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_WhenNoCopiesAvailable()
    {
        await SeedAsync(availableCopies: 0);

        var result = await _repository.CreateAsync("user-1", 1);

        result.Message.Should().Be(ApiMessage.Loans.CopiesError);
    }

    [Fact]
    public async Task ApproveAsync_ShouldIssueLoan_AndMarkRequestApproved()
    {
        await SeedAsync();
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;

        var result = await _repository.ApproveAsync(request.Id, "staff-1");

        result.Success.Should().BeTrue();
        var saved = await _db.BorrowRequests.SingleAsync();
        saved.Status.Should().Be(BorrowRequest.Approved);
        saved.ProcessedByUserId.Should().Be("staff-1");
        saved.LoanId.Should().NotBeNull();
        var loan = await _db.Loans.SingleAsync();
        loan.MemberId.Should().Be(1);
        loan.DueDate.Should().BeCloseTo(DateTime.UtcNow.AddDays(14), TimeSpan.FromMinutes(1));
        (await _db.Books.FindAsync(1))!.AvailableCopies.Should().Be(1);
    }

    [Fact]
    public async Task ApproveAsync_ShouldFail_AndKeepRequestPending_WhenCopiesRanOut()
    {
        await SeedAsync();
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;
        (await _db.Books.FindAsync(1))!.AvailableCopies = 0;
        await _db.SaveChangesAsync();

        var result = await _repository.ApproveAsync(request.Id, "staff-1");

        result.Success.Should().BeFalse();
        (await _db.BorrowRequests.SingleAsync()).Status.Should().Be(BorrowRequest.Pending);
    }

    [Fact]
    public async Task ApproveAsync_ShouldLinkLoanToRequest_InOneSave()
    {
        await SeedAsync();
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;

        await _repository.ApproveAsync(request.Id, "staff-1");

        var saved = await _db.BorrowRequests.SingleAsync();
        var loan = await _db.Loans.SingleAsync();
        saved.LoanId.Should().Be(loan.Id);
    }

    [Fact]
    public async Task ApproveAsync_ShouldNotIssueSecondLoan_WhenAnotherLibrarianApprovedFirst()
    {
        await SeedAsync();
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;

        var first = await _repository.ApproveAsync(request.Id, "staff-1");
        var second = await _repository.ApproveAsync(request.Id, "staff-2");

        first.Success.Should().BeTrue();
        second.Success.Should().BeFalse();
        (await _db.Loans.CountAsync()).Should().Be(1);
        (await _db.Books.FindAsync(1))!.AvailableCopies.Should().Be(1);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_AndNotCreateMember_WhenUserHasNoMembership()
    {
        await _db.Users.AddAsync(new ApplicationUser { Id = "user-9", FullName = "Late", Email = "late@test.com" });
        await _db.Roles.AddAsync(new Microsoft.AspNetCore.Identity.IdentityRole { Id = "role-m", Name = "Member" });
        await _db.UserRoles.AddAsync(new Microsoft.AspNetCore.Identity.IdentityUserRole<string> { UserId = "user-9", RoleId = "role-m" });
        await _db.Authors.AddAsync(new Author { Id = 1, FirstName = "A", LastName = "B" });
        await _db.Categories.AddAsync(new Category { Id = 1, Name = "Fiction" });
        await _db.Books.AddAsync(new Book { Id = 1, Title = "Book", ISBN = "B-1", TotalCopies = 1, AvailableCopies = 1, AuthorId = 1, CategoryId = 1 });
        await _db.SaveChangesAsync();

        var result = await _repository.CreateAsync("user-9", 1);

        result.Success.Should().BeFalse();
        result.Message.Should().Be(ApiMessage.Loans.MemberProfileNotFound);
        (await _db.Members.AnyAsync()).Should().BeFalse();
    }

    [Fact]
    public async Task ApproveAsync_ShouldUseLibrarianChosenDueDate()
    {
        await SeedAsync();
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;
        var due = DateTime.UtcNow.AddDays(30);

        var result = await _repository.ApproveAsync(request.Id, "staff-1", due);

        result.Success.Should().BeTrue();
        (await _db.Loans.SingleAsync()).DueDate.Should().BeCloseTo(due, TimeSpan.FromSeconds(1));
    }

    [Theory]
    [InlineData(-1)]
    [InlineData(0)]
    [InlineData(61)]
    public async Task ApproveAsync_ShouldRejectInvalidDueDate(int daysFromNow)
    {
        await SeedAsync();
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;

        var result = await _repository.ApproveAsync(request.Id, "staff-1", DateTime.UtcNow.AddDays(daysFromNow));

        result.Message.Should().Be(ApiMessage.BorrowRequests.InvalidDueDate);
        (await _db.BorrowRequests.SingleAsync()).Status.Should().Be(BorrowRequest.Pending);
    }

    [Fact]
    public async Task RejectAsync_ShouldStoreTrimmedReason_AndShowItToTheMember()
    {
        await SeedAsync();
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;

        await _repository.RejectAsync(request.Id, "staff-1", "  Reserved for a class  ");

        var mine = await _repository.GetAllAsync("user-1", false, new PaginationParams());
        mine.Data!.Data.Single().RejectionReason.Should().Be("Reserved for a class");
    }

    [Fact]
    public async Task RejectAsync_ShouldFail_WhenReasonIsTooLong()
    {
        await SeedAsync();
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;

        var result = await _repository.RejectAsync(request.Id, "staff-1", new string('x', 301));

        result.Message.Should().Be(ApiMessage.BorrowRequests.ReasonTooLong);
        (await _db.BorrowRequests.SingleAsync()).Status.Should().Be(BorrowRequest.Pending);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_WhenMemberAlreadyHoldsFiveBooks()
    {
        await SeedAsync();
        for (var i = 2; i <= 6; i++)
            await _db.Books.AddAsync(new Book { Id = i, Title = $"Book {i}", ISBN = $"B-{i}", TotalCopies = 2, AvailableCopies = 2, AuthorId = 1, CategoryId = 1 });
        await _db.SaveChangesAsync();
        for (var i = 1; i <= 5; i++)
            (await _repository.CreateAsync("user-1", i)).Success.Should().BeTrue();

        var result = await _repository.CreateAsync("user-1", 6);

        result.Success.Should().BeFalse();
        result.Message.Should().Be(ApiMessage.BorrowRequests.LimitReached);
    }

    [Fact]
    public async Task ApproveAsync_ShouldFail_WhenMemberAlreadyHasFiveBooksOnLoan()
    {
        await SeedAsync();
        for (var i = 2; i <= 6; i++)
            await _db.Books.AddAsync(new Book { Id = i, Title = $"Book {i}", ISBN = $"B-{i}", TotalCopies = 2, AvailableCopies = 2, AuthorId = 1, CategoryId = 1 });
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;
        for (var i = 2; i <= 6; i++)
            await _db.Loans.AddAsync(new Loan { BookId = i, MemberId = 1, DueDate = DateTime.UtcNow.AddDays(5), Status = "Issued" });
        await _db.SaveChangesAsync();

        var result = await _repository.ApproveAsync(request.Id, "staff-1");

        result.Message.Should().Be(ApiMessage.BorrowRequests.MemberLimitReached);
    }

    [Fact]
    public async Task ApproveAsync_ShouldFail_WhenAlreadyProcessed()
    {
        await SeedAsync();
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;
        await _repository.RejectAsync(request.Id, "staff-1");

        var result = await _repository.ApproveAsync(request.Id, "staff-1");

        result.Message.Should().Be(ApiMessage.BorrowRequests.AlreadyProcessed);
        (await _db.Loans.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task RejectAsync_ShouldMarkRejected_AndNotCreateLoan()
    {
        await SeedAsync();
        var request = (await _repository.CreateAsync("user-1", 1)).Data!;

        var result = await _repository.RejectAsync(request.Id, "staff-1");

        result.Success.Should().BeTrue();
        (await _db.BorrowRequests.SingleAsync()).Status.Should().Be(BorrowRequest.Rejected);
        (await _db.Loans.CountAsync()).Should().Be(0);
    }

    [Fact]
    public async Task GetAllAsync_ShouldReturnOnlyOwnRequests_ForMember_AndAllForStaff()
    {
        await SeedAsync();
        await _db.Users.AddAsync(new ApplicationUser { Id = "user-2", FullName = "Other", Email = "o@test.com" });
        await _db.Members.AddAsync(new Member { Id = 2, ApplicationUserId = "user-2", MembershipNumber = "M-2", IsActive = true });
        await _db.SaveChangesAsync();
        await _repository.CreateAsync("user-1", 1);
        await _repository.CreateAsync("user-2", 1);

        var mine = await _repository.GetAllAsync("user-1", false, new PaginationParams());
        var all = await _repository.GetAllAsync("staff-1", true, new PaginationParams());

        mine.Data!.Data.Should().ContainSingle().Which.MembershipNumber.Should().Be("M-1");
        all.Data!.TotalCount.Should().Be(2);
    }

    private async Task SeedAsync(bool memberActive = true, int availableCopies = 2)
    {
        await _db.Users.AddAsync(new ApplicationUser { Id = "user-1", FullName = "Reader", Email = "reader@test.com" });
        await _db.Authors.AddAsync(new Author { Id = 1, FirstName = "Author", LastName = "One" });
        await _db.Categories.AddAsync(new Category { Id = 1, Name = "Fiction" });
        await _db.Books.AddAsync(new Book { Id = 1, Title = "Book", ISBN = "B-1", TotalCopies = 2, AvailableCopies = availableCopies, AuthorId = 1, CategoryId = 1 });
        await _db.Members.AddAsync(new Member { Id = 1, ApplicationUserId = "user-1", MembershipNumber = "M-1", IsActive = memberActive });
        await _db.SaveChangesAsync();
    }
}
