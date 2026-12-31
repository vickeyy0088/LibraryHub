using System.Net;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Caching.Distributed;
using Microsoft.Extensions.DependencyInjection;

namespace IntegrationTests;

public sealed class SingleAppHostingTests : IDisposable
{
    private readonly DirectoryInfo _webRoot = Directory.CreateTempSubdirectory("libraryhub-web-");
    private readonly CustomWebApplicationFactory _factory = new();
    private readonly WebApplicationFactory<Program> _app;

    public SingleAppHostingTests()
    {
        File.WriteAllText(Path.Combine(_webRoot.FullName, "index.html"), "angular-app");
        _app = _factory.WithWebHostBuilder(builder => builder.UseWebRoot(_webRoot.FullName));
    }

    [Theory]
    [InlineData("/")]
    [InlineData("/admin/books")]
    public async Task PageRoutes_ServeTheWebApp(string url)
    {
        var body = await _app.CreateClient().GetStringAsync(url, TestContext.Current.CancellationToken);

        body.Should().Be("angular-app");
    }

    [Fact]
    public async Task UnknownApiRoute_IsNotFound_NotTheWebApp()
    {
        var response = await _app.CreateClient().GetAsync("/api/nope", TestContext.Current.CancellationToken);

        response.StatusCode.Should().Be(HttpStatusCode.NotFound);
    }

    [Fact]
    public void WithoutRedis_CachesInMemory()
    {
        var cache = _app.Services.GetRequiredService<IDistributedCache>();

        cache.Should().BeOfType<MemoryDistributedCache>();
    }

    public void Dispose()
    {
        _app.Dispose();
        _factory.Dispose();
        _webRoot.Delete(recursive: true);
    }
}
