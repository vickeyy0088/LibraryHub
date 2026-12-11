using LibraryHub.DTOs.BorrowRequest;
using LibraryHub.DTOs.Pagination;
using LibraryHub.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace LibraryHub.Controllers;

[Route("api/[controller]")]
[ApiController]
[Authorize]
public class BorrowRequestsController(IBorrowRequestRepository repository) : ControllerBase
{
    // Librarians see every request (search=Pending to filter); members see their own
    [HttpGet]
    [Authorize(Roles = "Librarian,Member")]
    public async Task<IActionResult> GetAll([FromQuery] PaginationParams query)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        var isLibrarian = User.IsInRole("Librarian");
        return Ok(await repository.GetAllAsync(userId, isLibrarian, query));
    }

    // Members ask to borrow; the member is resolved from the token
    [HttpPost("{bookId:int}")]
    [Authorize(Roles = "Member")]
    public async Task<IActionResult> Create(int bookId)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
        return Ok(await repository.CreateAsync(userId, bookId));
    }

    // Only librarians decide on requests; admins cannot
    [HttpPut("{id:int}/approve")]
    [Authorize(Roles = "Librarian")]
    public async Task<IActionResult> Approve(int id, [FromBody] ApproveBorrowRequestDto? body)
        => Ok(await repository.ApproveAsync(id, User.FindFirstValue(ClaimTypes.NameIdentifier), body?.DueDate));

    [HttpPut("{id:int}/reject")]
    [Authorize(Roles = "Librarian")]
    public async Task<IActionResult> Reject(int id, [FromBody] RejectBorrowRequestDto? body)
        => Ok(await repository.RejectAsync(id, User.FindFirstValue(ClaimTypes.NameIdentifier), body?.Reason));
}
