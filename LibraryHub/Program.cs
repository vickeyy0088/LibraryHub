using LibraryHub.Extensions;
//using LibraryHub.Middleware;
using LibraryHub.Shared;
using ServiceDefaults;

var builder = WebApplication.CreateBuilder(args);

// OpenTelemetry 
builder.AddServiceDefaults();

//builder.Services.AddSerilog();

// 2. Register global exception handler
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

// 3. Register application services (DB, Identity, DI, JWT)
builder.Services.AddLibraryHubServices(builder.Configuration);

// 4. Distributed cache: Redis when configured, otherwise memory (single-instance hosting)
if (string.IsNullOrWhiteSpace(builder.Configuration.GetConnectionString("cache")))
    builder.Services.AddDistributedMemoryCache();
else
    builder.AddRedisDistributedCache("cache");

// 5. Register CORS
builder.Services.AddLibraryHubCors(builder.Configuration);

// Register Rate Limiting via Extension Method
builder.Services.AddCustomRateLimiting();

var app = builder.Build();

///  --------------------------------------------

app.UseExceptionHandler(_ => { });
//if (app.Environment.IsDevelopment())
//{
//    app.MapOpenApi();
//}
//app.UseMiddleware<AppLogging>();
app.UseHttpsRedirection();
// The published app serves the built Angular site from wwwroot
app.UseDefaultFiles();
app.UseStaticFiles();
app.UseCors("Externals");

// Keep Serilog request logging.
// This writes request events to Serilog's sinks.
// app.UseSerilogRequestLogging();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapDefaultEndpoints();
app.MapFallback("/api/{**path}", () => Results.NotFound());
app.MapFallbackToFile("index.html"); // Angular handles page routes

app.Run();

public partial class Program { }

