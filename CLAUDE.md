# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

LibraryHub is a library management system: ASP.NET Core (.NET 10) API, Angular 22 web app, PostgreSQL, Redis, .NET Aspire. `README.md` has the endpoint reference, the role permission table and the Azure deployment steps.

## Commands

Run from the repo root unless noted.

```powershell
# Run everything (needs Docker): Postgres, Redis, migrations, API, Angular on :4200
dotnet run --project LibraryHub_Aspire/LibraryHub_Aspire.csproj

# Local JWT key, needed once. appsettings.json deliberately has no key or connection string
dotnet user-secrets --project LibraryHub/LibraryHub.csproj set "Jwt:Key" "<32+ characters>"

dotnet build

# All backend tests. `dotnet test` fails on the .NET 10+ SDK for this xunit.v3 project
dotnet run --project LibraryHub.tests/LibraryHub.Tests.csproj
# One class, or methods by wildcard
dotnet run --project LibraryHub.tests/LibraryHub.Tests.csproj -- -class "IntegrationTests.SingleAppHostingTests"
dotnet run --project LibraryHub.tests/LibraryHub.Tests.csproj -- -method "*ChangePassword*"

# In LibraryHub.Web
npm test -- --watch=false
npx ng test --watch=false --include="**/books-page.spec.ts"
npm run build
npx prettier --check src   # no linter is configured
```

If the API or Aspire is running, builds fail because DLLs are locked. Stop it, or build elsewhere with `-p:OutDir=<temp folder>/`.

EF migrations use `--project` and `--startup-project LibraryHub/LibraryHub.csproj`. The startup code runs at design time, so `ConnectionStrings__libraryhub` must be set.

## Architecture

**Request flow.** Controller → repository or service → `ApplicationDbContext`. The classes in `LibraryHub/Services` are the business layer, even though most are named `*Repository`. Register new ones in `Extensions/ServiceCollectionExtensions.cs`.

**Response contract.** Everything returns `ApiResponse<T>` with a message from `Shared/ApiMessage.cs`, and lists use `PaginationResponseDto<T>`. Business failures are **HTTP 200 with `success: false`**. The Angular `unwrap` helper treats that, or `data: null`, as an error. Unhandled exceptions are mapped to status codes in `Shared/GlobalExceptionHandler.cs`.

**Data rules.**
- Soft delete: `SaveChanges` turns deletes of `ISoftDelete` entities into updates, and global query filters hide them.
- `BorrowRequest.Status` and `MembershipRequest.Status` are concurrency tokens. `Book` has none, so two loans can take the last copy (known bug).
- A member holds at most 5 books, checked only for borrow requests and approvals, not for loans created by staff.
- A "Member" role user can borrow only after staff create a `Member` record, usually by approving a membership request. The UI calls these TMember and PMember.
- Only a Librarian approves borrow requests, not an Admin.

**Caching.** `ICacheHelper` wraps `IDistributedCache` and falls back to the database on errors. It is Redis when `ConnectionStrings:cache` is set, otherwise in memory. Only by-id keys are removed on edits; list keys and loan changes wait for expiry.

**Auth.** Identity plus JWT access tokens and rotating refresh tokens stored in the database. Changing a password revokes all of them. `LoginAttemptTracker` blocks by client IP, in memory.

**Database setup.** `Migration_Services` applies migrations and seeds roles and the admin user. The API never migrates on startup. The admin email is in `Shared/LibraryAdministrator.cs`.

**Web app.** All three role areas (`/member`, `/librarian`, `/admin`) use the same `AdminShell` layout, which builds the sidebar by role. Admin and librarian pages share the `sharedStaffPages` routes, and `AdminApi` is the HTTP helper used across all areas.

**Hosting.** Locally, `proxy.conf.js` forwards `/api` to the API. In production it is a single app: the Angular build is copied into `LibraryHub/wwwroot` (git-ignored) before publishing, and unknown non-API routes fall back to `index.html`. The target is Azure App Service on Windows with Neon PostgreSQL, without Docker or Linux.

**Tests.** `CustomWebApplicationFactory` swaps PostgreSQL for EF InMemory and JWT for `TestAuthHandler`, so database constraints and concurrency are not covered. Give it configuration with `UseSetting`, because `Program.cs` reads settings before the host is built. Unit tests use `PassThroughCacheHelper` in place of the cache.
