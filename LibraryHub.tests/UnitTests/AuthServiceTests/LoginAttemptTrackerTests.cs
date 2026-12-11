using FluentAssertions;
using LibraryHub.Services;

namespace LibraryHub.Tests.UnitTests.AuthServiceTests;

public class LoginAttemptTrackerTests
{
    private sealed class ManualTimeProvider(DateTimeOffset start) : TimeProvider
    {
        private DateTimeOffset _now = start;
        public override DateTimeOffset GetUtcNow() => _now;
        public void Advance(TimeSpan by) => _now += by;
    }

    private readonly ManualTimeProvider _time = new(new DateTimeOffset(2026, 1, 1, 0, 0, 0, TimeSpan.Zero));
    private readonly LoginAttemptTracker _tracker;

    public LoginAttemptTrackerTests() => _tracker = new LoginAttemptTracker(_time);

    private void Fail(string key, int times)
    {
        for (var i = 0; i < times; i++) _tracker.RecordFailure(key);
    }

    [Fact]
    public void IsBlocked_ShouldBeFalse_AfterFourFailures()
    {
        Fail("ip", 4);

        _tracker.IsBlocked("ip", out _).Should().BeFalse();
    }

    [Fact]
    public void IsBlocked_ShouldBeTrue_AfterFiveFailures_WithRetryAfter()
    {
        Fail("ip", 5);

        _tracker.IsBlocked("ip", out var retryAfter).Should().BeTrue();
        retryAfter.Should().BeCloseTo(TimeSpan.FromMinutes(15), TimeSpan.FromSeconds(1));
    }

    [Fact]
    public void IsBlocked_ShouldBeFalse_AfterWindowExpires()
    {
        Fail("ip", 5);
        _time.Advance(TimeSpan.FromMinutes(15));

        _tracker.IsBlocked("ip", out _).Should().BeFalse();
    }

    [Fact]
    public void Reset_ShouldClearFailures()
    {
        Fail("ip", 4);
        _tracker.Reset("ip");
        _tracker.RecordFailure("ip");

        _tracker.IsBlocked("ip", out _).Should().BeFalse();
    }

    [Fact]
    public void IsBlocked_ShouldTrackClientsIndependently()
    {
        Fail("ip-1", 5);

        _tracker.IsBlocked("ip-2", out _).Should().BeFalse();
    }
}
