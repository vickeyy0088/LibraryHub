using LibraryHub.Helpers;

namespace LibraryHub.Tests.UnitTests;

/// <summary>Cache stand-in for unit tests: always a miss, so the factory (the database read) runs.</summary>
public sealed class PassThroughCacheHelper : ICacheHelper
{
    public Task<T?> GetOrSetAsync<T>(
        string key,
        Func<CancellationToken, Task<T?>> factory,
        TimeSpan? absoluteExpiration = null,
        TimeSpan? slidingExpiration = null,
        CancellationToken ct = default) => factory(ct);

    public Task RemoveAsync(string key, CancellationToken ct = default) => Task.CompletedTask;
}
