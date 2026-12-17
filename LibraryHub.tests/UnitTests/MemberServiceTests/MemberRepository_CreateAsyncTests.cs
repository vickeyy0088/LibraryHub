using FluentAssertions;
using LibraryHub.Data;
using LibraryHub.DTOs.Member;
using LibraryHub.Models;
using LibraryHub.Services;
using LibraryHub.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;

namespace LibraryHub.Tests.UnitTests.MemberServiceTests;

public class MemberRepository_CreateAsyncTests
{
    private readonly ApplicationDbContext _dbContext;
    private readonly MemberRepository _repository;

    public MemberRepository_CreateAsyncTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        _dbContext = new ApplicationDbContext(options);
        _repository = new MemberRepository(_dbContext, new Mock<ILogger<MemberRepository>>().Object);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_WhenUserDoesNotExist()
    {
        // Arrange
        var request = new MemberCreateDto { ApplicationUserId = "missing" };

        // Act
        var result = await _repository.CreateAsync(request);

        // Assert
        result.Success.Should().BeFalse();
        result.Message.Should().Be(ApiMessage.Members.InvalidApplicationUserId);
    }

    [Fact]
    public async Task CreateAsync_ShouldSucceed_WhenUserExists()
    {
        // Arrange
        await _dbContext.Users.AddAsync(new ApplicationUser { Id = "user-1", Email = "reader@test.com", FullName = "Test Reader" });
        await _dbContext.SaveChangesAsync();
        var request = new MemberCreateDto { ApplicationUserId = "user-1", IsActive = true };

        // Act
        var result = await _repository.CreateAsync(request);

        // Assert
        result.Success.Should().BeTrue();
        result.Message.Should().Be(ApiMessage.Members.Created);
        result.Data!.ApplicationUserId.Should().Be("user-1");
        result.Data.MembershipNumber.Should().StartWith("MEM-");
        (await _dbContext.Members.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task GetAvailableUsersAsync_And_CreateAsync_ShouldRejectAdminAndLibrarianUsers()
    {
        // Arrange
        await _dbContext.Users.AddRangeAsync(
            new ApplicationUser { Id = "admin", Email = "admin@test.com", FullName = "Admin" },
            new ApplicationUser { Id = "reader", Email = "r@test.com", FullName = "Reader" });
        await _dbContext.Roles.AddAsync(new Microsoft.AspNetCore.Identity.IdentityRole { Id = "r1", Name = "Admin" });
        await _dbContext.UserRoles.AddAsync(new Microsoft.AspNetCore.Identity.IdentityUserRole<string> { UserId = "admin", RoleId = "r1" });
        await _dbContext.SaveChangesAsync();

        // Act
        var available = await _repository.GetAvailableUsersAsync(new LibraryHub.DTOs.Pagination.PaginationParams { PageSize = 50 });
        var created = await _repository.CreateAsync(new MemberCreateDto { ApplicationUserId = "admin" });

        // Assert
        available.Data!.Data.Select(u => u.Id).Should().Equal("reader");
        created.Success.Should().BeFalse();
        created.Message.Should().Be(ApiMessage.Members.StaffCannotBeMember);
    }

    [Fact]
    public async Task CreateAsync_ShouldRestoreMember_WhenUserWasDeletedBefore()
    {
        // Arrange
        await _dbContext.Users.AddAsync(new ApplicationUser { Id = "u1", Email = "a@test.com", FullName = "Ann" });
        await _dbContext.SaveChangesAsync();
        var first = await _repository.CreateAsync(new MemberCreateDto { ApplicationUserId = "u1" });
        await _repository.DeleteAsync(first.Data!.Id);

        // Act
        var available = await _repository.GetAvailableUsersAsync(new LibraryHub.DTOs.Pagination.PaginationParams { PageSize = 50 });
        var again = await _repository.CreateAsync(new MemberCreateDto { ApplicationUserId = "u1" });

        // Assert
        available.Data!.Data.Select(u => u.Id).Should().Equal("u1");
        again.Success.Should().BeTrue();
        again.Data!.Id.Should().Be(first.Data.Id);
        (await _dbContext.Members.CountAsync()).Should().Be(1);
    }

    [Fact]
    public async Task GetAvailableUsersAsync_ShouldExcludeUsersWhoAreAlreadyMembers()
    {
        // Arrange
        await _dbContext.Users.AddRangeAsync(
            new ApplicationUser { Id = "u1", Email = "a@test.com", FullName = "Ann" },
            new ApplicationUser { Id = "u2", Email = "b@test.com", FullName = "Bob" });
        await _dbContext.SaveChangesAsync();
        await _repository.CreateAsync(new MemberCreateDto { ApplicationUserId = "u1" });

        // Act
        var result = await _repository.GetAvailableUsersAsync(new LibraryHub.DTOs.Pagination.PaginationParams { PageSize = 50 });

        // Assert
        result.Success.Should().BeTrue();
        result.Data!.Data.Select(u => u.Id).Should().Equal("u2");
    }
}
