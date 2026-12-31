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

// 4. Register Redis Distributed Cache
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
app.UseCors("Externals");

// Keep Serilog request logging.
// This writes request events to Serilog's sinks.
// app.UseSerilogRequestLogging();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapDefaultEndpoints();

app.Run();

public partial class Program { }

