using LibraryHub.DTOs.MembershipRequest;
using LibraryHub.DTOs.Pagination;
using LibraryHub.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace LibraryHub.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class MembershipRequestsController(IMembershipRequestRepository repository) : ControllerBase
{
    // Staff see every request (search=Pending to filter); members see their own
    [HttpGet]
    [Authorize(Roles = "Admin,Librarian,Member")]
    public async Task<IActionResult> GetAll([FromQuery] PaginationParams query)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var isStaff = User.IsInRole("Admin") || User.IsInRole("Librarian");
        return Ok(await repository.GetAllAsync(userId, isStaff, query));
    }

    // A registered user asks to become a member; the user is resolved from the token
    [HttpPost]
    [Authorize(Roles = "Member")]
    public async Task<IActionResult> Create()
        => Ok(await repository.CreateAsync(User.FindFirstValue(ClaimTypes.NameIdentifier)));

    [HttpPut("{id:int}/approve")]
    [Authorize(Roles = "Admin,Librarian")]
    public async Task<IActionResult> Approve(int id)
        => Ok(await repository.ApproveAsync(id, User.FindFirstValue(ClaimTypes.NameIdentifier)));

    [HttpPut("{id:int}/reject")]
    [Authorize(Roles = "Admin,Librarian")]
    public async Task<IActionResult> Reject(int id, [FromBody] RejectMembershipRequestDto? body)
        => Ok(await repository.RejectAsync(id, User.FindFirstValue(ClaimTypes.NameIdentifier), body?.Reason));
}
