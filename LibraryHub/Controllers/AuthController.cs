using LibraryHub.DTOs.Auth;
using LibraryHub.Interfaces;
using LibraryHub.Services;
using LibraryHub.Shared;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace LibraryHub.Controllers;

[Route("api/[controller]")]
[ApiController]
public class AuthController(IAuthService service, ILoginAttemptTracker loginAttempts) : ControllerBase
{
    private readonly IAuthService _service = service;
    private readonly ILoginAttemptTracker _loginAttempts = loginAttempts;

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequestDto request)
    {
        return Ok(await _service.RegisterAsync(request));
    }

    // Only failed attempts count: after 5 wrong email/password tries the client waits 15 minutes
    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequestDto request)
    {
        var clientKey = HttpContext.Connection.RemoteIpAddress?.ToString() ?? "anonymous";

        if (_loginAttempts.IsBlocked(clientKey, out var retryAfter))
        {
            Response.Headers.RetryAfter = ((int)Math.Ceiling(retryAfter.TotalSeconds)).ToString();
            var minutes = (int)Math.Ceiling(retryAfter.TotalMinutes);
            return StatusCode(StatusCodes.Status429TooManyRequests,
                ApiResponse<object?>.Fail(
                    $"Too many failed login attempts. Please try again in {minutes} minute{(minutes == 1 ? "" : "s")}."));
        }

        var result = await _service.LoginAsync(request);

        if (result.Success)
            _loginAttempts.Reset(clientKey);
        else
            _loginAttempts.RecordFailure(clientKey);

        return Ok(result);
    }

    [HttpPost("refresh")]
    public async Task<IActionResult> Refresh([FromBody] RefreshTokenRequestDto request)
    {
        var result = await _service.RefreshTokensAsync(request.RefreshToken);
        return Ok(result);
    }


    [HttpPost("logout")]
    public async Task<IActionResult> Logout([FromBody] LogoutRequestDto request)
    {
        var result = await _service.LogoutAsync(request.RefreshToken);
        return Ok(result);
    }

    [Authorize]
    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordRequestDto request)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (string.IsNullOrEmpty(userId))
        {
            return Unauthorized(
                ApiResponse<bool>.Fail(ApiMessage.Common.Unauthorized));
        }

        var result = await _service.ChangePasswordAsync(userId, request);
        return Ok(result);
    }

    [HttpPut("me")]
    [Authorize]
    public async Task<IActionResult> UpdateProfile([FromBody] UpdateProfileRequestDto request)
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (string.IsNullOrEmpty(userId))
        {
            return Unauthorized(
                ApiResponse<object>.Fail(ApiMessage.Common.Unauthorized));
        }

        return Ok(await _service.UpdateProfileAsync(userId, request));
    }

    [HttpGet("me")]
    [Authorize]
    public async Task<IActionResult> GetCurrentUser()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (string.IsNullOrEmpty(userId))
        {
            return Unauthorized(
                ApiResponse<object>.Fail(ApiMessage.Common.Unauthorized));
        }

        var result = await _service.GetCurrentUserAsync(userId);
        return Ok(result);
    }
}

