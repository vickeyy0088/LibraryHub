using FluentAssertions;
using LibraryHub.Data;
using LibraryHub.DTOs.Pagination;
using LibraryHub.Models;
using LibraryHub.Services;
using LibraryHub.Shared;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Moq;

namespace LibraryHub.Tests.UnitTests.MemberServiceTests;

public class MembershipRequestRepositoryTests
{
    private readonly ApplicationDbContext _db;
    private readonly MembershipRequestRepository _repository;

    public MembershipRequestRepositoryTests()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>().UseInMemoryDatabase(Guid.NewGuid().ToString()).Options;
        _db = new ApplicationDbContext(options);
        var members = new MemberRepository(_db, new Mock<ILogger<MemberRepository>>().Object);
        _repository = new MembershipRequestRepository(_db, members, new Mock<ILogger<MembershipRequestRepository>>().Object);
    }

    private async Task SeedUserAsync(string id, string? role = null)
    {
        await _db.Users.AddAsync(new ApplicationUser { Id = id, Email = $"{id}@test.com", FullName = id });
        if (role != null)
        {
            await _db.Roles.AddAsync(new IdentityRole { Id = $"role-{id}", Name = role });
            await _db.UserRoles.AddAsync(new IdentityUserRole<string> { UserId = id, RoleId = $"role-{id}" });
        }
        await _db.SaveChangesAsync();
    }

    [Fact]
    public async Task CreateAsync_ShouldCreatePendingRequest()
    {
        await SeedUserAsync("u1", "Member");

        var result = await _repository.CreateAsync("u1");

        result.Success.Should().BeTrue();
        result.Data!.Status.Should().Be(MembershipRequest.Pending);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_WhenAlreadyPending()
    {
        await SeedUserAsync("u1", "Member");
        await _repository.CreateAsync("u1");

        var result = await _repository.CreateAsync("u1");

        result.Success.Should().BeFalse();
        result.Message.Should().Be(ApiMessage.MembershipRequests.AlreadyRequested);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_WhenAlreadyMember()
    {
        await SeedUserAsync("u1", "Member");
        _db.Members.Add(new Member { ApplicationUserId = "u1", MembershipNumber = "MEM-1" });
        await _db.SaveChangesAsync();

        var result = await _repository.CreateAsync("u1");

        result.Message.Should().Be(ApiMessage.MembershipRequests.AlreadyMember);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_ForStaff()
    {
        await SeedUserAsync("admin", "Admin");

        var result = await _repository.CreateAsync("admin");

        result.Message.Should().Be(ApiMessage.MembershipRequests.NotAMemberRole);
    }

    [Fact]
    public async Task ApproveAsync_ShouldCreateMember_AndMarkRequestApproved()
    {
        await SeedUserAsync("u1", "Member");
        var request = (await _repository.CreateAsync("u1")).Data!;

        var result = await _repository.ApproveAsync(request.Id, "staff-1");

        result.Success.Should().BeTrue();
        (await _db.Members.SingleAsync()).ApplicationUserId.Should().Be("u1");
        var saved = await _db.MembershipRequests.SingleAsync();
        saved.Status.Should().Be(MembershipRequest.Approved);
        saved.ProcessedByUserId.Should().Be("staff-1");
    }

    [Fact]
    public async Task ApproveAsync_ShouldFail_WhenAlreadyProcessed()
    {
        await SeedUserAsync("u1", "Member");
        var request = (await _repository.CreateAsync("u1")).Data!;
        await _repository.RejectAsync(request.Id, "staff-1", "no");

        var result = await _repository.ApproveAsync(request.Id, "staff-1");

        result.Message.Should().Be(ApiMessage.MembershipRequests.AlreadyProcessed);
    }

    [Fact]
    public async Task RejectAsync_ShouldStoreReason_AndAllowANewRequestAfterwards()
    {
        await SeedUserAsync("u1", "Member");
        var request = (await _repository.CreateAsync("u1")).Data!;

        var rejected = await _repository.RejectAsync(request.Id, "staff-1", "  Missing ID  ");
        var again = await _repository.CreateAsync("u1");

        rejected.Success.Should().BeTrue();
        (await _db.MembershipRequests.FirstAsync(r => r.Id == request.Id)).RejectionReason.Should().Be("Missing ID");
        again.Success.Should().BeTrue();
    }

    [Fact]
    public async Task GetAllAsync_ShouldShowMembersOnlyTheirOwnRequests()
    {
        await SeedUserAsync("u1", "Member");
        await SeedUserAsync("u2", "Member");
        await _repository.CreateAsync("u1");
        await _repository.CreateAsync("u2");

        var mine = await _repository.GetAllAsync("u1", isStaff: false, new PaginationParams { PageSize = 50 });
        var all = await _repository.GetAllAsync("staff", isStaff: true, new PaginationParams { PageSize = 50 });

        mine.Data!.Data.Should().ContainSingle(r => r.ApplicationUserId == "u1");
        all.Data!.Data.Should().HaveCount(2);
    }

    [Fact]
    public async Task AddingMemberDirectly_ShouldCloseThePendingRequest()
    {
        await SeedUserAsync("u1", "Member");
        await _repository.CreateAsync("u1");
        var members = new MemberRepository(_db, new Mock<ILogger<MemberRepository>>().Object);

        await members.CreateAsync(new LibraryHub.DTOs.Member.MemberCreateDto { ApplicationUserId = "u1" }, "staff-1");

        (await _db.MembershipRequests.SingleAsync()).Status.Should().Be(MembershipRequest.Approved);
    }
}
