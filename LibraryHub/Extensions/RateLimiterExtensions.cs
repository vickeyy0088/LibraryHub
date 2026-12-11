

namespace LibraryHub.Extensions
{
    public static class RateLimiterExtensions
    {
        public static IServiceCollection AddCustomRateLimiting(this IServiceCollection services)
        {
            return services.AddRateLimiter(options =>
            {
                // Login throttling lives in LoginAttemptTracker (failed attempts only); no per-request policy here.
                options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            });
        }
    }
}
