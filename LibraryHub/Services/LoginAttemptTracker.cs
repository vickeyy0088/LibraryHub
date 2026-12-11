using System.Collections.Concurrent;

namespace LibraryHub.Services;

public interface ILoginAttemptTracker
{
    /// <summary>True when the client has used up its failed attempts; <paramref name="retryAfter"/> is the wait left.</summary>
    bool IsBlocked(string clientKey, out TimeSpan retryAfter);
    void RecordFailure(string clientKey);
    void Reset(string clientKey);
}

/// <summary>
/// Counts failed logins per client. After <see cref="MaxFailures"/> failures the client is blocked until
/// the window that began with its first failure ends. Successful logins clear the count.
/// </summary>
public class LoginAttemptTracker(TimeProvider timeProvider) : ILoginAttemptTracker
{
    public const int MaxFailures = 5;
    public static readonly TimeSpan Window = TimeSpan.FromMinutes(15);

    private readonly ConcurrentDictionary<string, (int Failures, DateTimeOffset WindowStart)> _attempts = new();

    public bool IsBlocked(string clientKey, out TimeSpan retryAfter)
    {
        retryAfter = TimeSpan.Zero;

        if (!_attempts.TryGetValue(clientKey, out var entry))
            return false;

        var windowEnd = entry.WindowStart + Window;
        var now = timeProvider.GetUtcNow();

        if (now >= windowEnd)
        {
            _attempts.TryRemove(clientKey, out _);
            return false;
        }

        if (entry.Failures < MaxFailures)
            return false;

        retryAfter = windowEnd - now;
        return true;
    }

    public void RecordFailure(string clientKey)
    {
        var now = timeProvider.GetUtcNow();

        _attempts.AddOrUpdate(
            clientKey,
            _ => (1, now),
            (_, current) => now >= current.WindowStart + Window
                ? (1, now)
                : (current.Failures + 1, current.WindowStart));
    }

    public void Reset(string clientKey) => _attempts.TryRemove(clientKey, out _);
}
