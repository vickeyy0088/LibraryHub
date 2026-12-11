using LibraryHub.Data;
using LibraryHub.Models;
using Microsoft.EntityFrameworkCore;

namespace LibraryHub.Services;

/// <summary>Makes sure a Member-role user has the Member row that borrowing and the profile page depend on.</summary>
public static class MemberProvisioning
{
    public static async Task EnsureMemberAsync(ApplicationDbContext context, string? userId, ILogger logger)
    {
        if (string.IsNullOrWhiteSpace(userId))
            return;

        if (await context.Members.IgnoreQueryFilters().AnyAsync(m => m.ApplicationUserId == userId))
            return;

        context.Members.Add(new Member
        {
            ApplicationUserId = userId,
            MembershipNumber = $"MEM-{Guid.NewGuid().ToString("N")[..12].ToUpperInvariant()}",
            MembershipDate = DateTime.UtcNow,
            IsActive = true
        });
        await context.SaveChangesAsync();

        logger.LogInformation("Member profile created for {UserId}", userId);
    }

    /// <summary>Same, but only when the user actually holds the Member role (staff accounts get no profile).</summary>
    public static async Task EnsureMemberForMemberRoleAsync(ApplicationDbContext context, string? userId, ILogger logger)
    {
        if (string.IsNullOrWhiteSpace(userId))
            return;

        var isMember = await context.UserRoles
            .Where(ur => ur.UserId == userId)
            .Join(context.Roles, ur => ur.RoleId, r => r.Id, (_, r) => r.Name)
            .AnyAsync(name => name == "Member");

        if (isMember)
            await EnsureMemberAsync(context, userId, logger);
    }
}
