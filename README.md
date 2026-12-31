# LibraryHub

LibraryHub is a library management system: an ASP.NET Core (.NET 10) REST API with an Angular web front end, orchestrated by .NET Aspire.

The system supports:

- User registration and login
- JWT authentication
- Role-based authorization
- Authors
- Books
- Categories
- Members
- Membership requests (members apply, staff approve or reject)
- Borrow requests (members request a book, librarians approve or reject)
- Loans and returns
- Role-based dashboards for Admin, Librarian and Member
- Angular web app (`LibraryHub.Web`) with light/dark theme and idle auto-logout
- Popular book reports
- Member activity reports
- PostgreSQL persistence
- Redis distributed caching
- .NET Aspire orchestration
- Entity Framework Core migrations
- Soft delete, login attempt throttling and global exception handling
- Unit/Integration tests

## Technology Stack

- .NET 10
- ASP.NET Core Web API
- Entity Framework Core 10
- PostgreSQL
- Redis
- .NET Aspire
- ASP.NET Core Identity
- JWT Bearer Authentication
- Angular 22 (standalone components, Vitest)
- xUnit
- FluentAssertions
- Moq
- OpenTelemetry
- Docker

## Solution Structure

    LibraryHub/
    ├── LibraryHub/                 # ASP.NET Core Web API
    │   ├── Controllers/
    │   ├── Data/
    │   ├── DTOs/
    │   ├── Extensions/
    │   ├── Filters/
    │   ├── Helpers/
    │   ├── Interfaces/
    │   ├── Models/
    │   ├── Services/
    │   ├── Shared/
    │   ├── Program.cs
    │   └── appsettings.json
    │
    ├── LibraryHub.Web/             # Angular front end
    │   ├── src/app/core/           # auth, guards, interceptor, models
    │   ├── src/app/features/       # admin, auth, borrow, dashboard, detail, home, member, membership
    │   ├── src/app/shared/         # toast, confirm, theme, health helpers
    │   └── proxy.conf.js           # proxies /api to the API
    │
    ├── LibraryHub_Aspire/          # Aspire AppHost
    ├── Migration_Services/         # applies EF migrations and seeds roles/admin
    ├── ServiceDefaults/
    ├── LibraryHub.tests/
    │   ├── UnitTests/
    │   └── IntegrationTests/
    ├── Web-Images/                 # UI screenshots
    └── LibraryHub.slnx

## Web Application

The Angular app lives in `LibraryHub.Web` and talks to the API through the `/api` proxy.

| Area | Route | Role |
|---|---|---|
| Home, Login, Register | `/`, `/login`, `/register` | Public |
| Member portal (books, profile, loans, account) | `/member/*` | Member |
| Librarian console (dashboard, borrow requests, books, authors, categories, members, loans, reports) | `/librarian/*` | Librarian |
| Admin console (dashboard, users and roles, system health, plus the shared staff pages) | `/admin/*` | Admin |

`/dashboard` redirects to the console for the signed-in role. Users are signed out automatically after 20 minutes of inactivity.

Run it on its own (the API must be running; defaults to `https://localhost:7137`):

    cd LibraryHub.Web
    npm install
    npm start

Run the web tests:

    npm test


## Requirements

Install the following tools:

- .NET 10 SDK
- Docker Desktop
- PostgreSQL, if running without Aspire
- Redis, if running without Aspire
- Node.js and npm, for the Angular app
- Visual Studio 2026 or another .NET-compatible IDE

Verify the installed .NET SDK:

    dotnet --version

The project targets:

    net10.0

## Configuration

The API requires:

- PostgreSQL connection string
- JWT key
- JWT issuer
- JWT audience
- JWT token expiration settings
- Allowed CORS origins

Configuration is located in:

    LibraryHub/appsettings.json

Example configuration:

    {
      "ConnectionStrings": {
        "libraryhub": "Host=localhost;Port=5432;Database=LibraryHubDb;Username=postgres;Password=your-password"
      },
      "Jwt": {
        "Key": "replace-this-with-a-long-secret-key",
        "Issuer": "LibraryHub.API",
        "Audience": "LibraryHub.Client",
        "AccessTokenExpirationMinutes": 15,
        "RefreshTokenExpirationDays": 7
      },
      "AllowedHosts": "*",
      "Cors": {
        "AllowedOrigins": [
          "https://localhost:3000"
        ]
      }
    }

Do not commit real passwords or JWT secrets to source control.

`appsettings.json` does not contain `Jwt:Key` or a connection string. For local runs, including Aspire, set the key once with User Secrets (see below). On a server, use environment variables.

For free hosting, see "Free Deployment" below.

## Environment Variables

ASP.NET Core converts nested configuration keys into environment variables by replacing `:` with `__`.

### PowerShell

    $env:ConnectionStrings__libraryhub="Host=localhost;Port=5432;Database=LibraryHubDb;Username=postgres;Password=your-password"
    $env:Jwt__Key="replace-this-with-a-long-random-secret"
    $env:Jwt__Issuer="LibraryHub.API"
    $env:Jwt__Audience="LibraryHub.Client"
    $env:Jwt__AccessTokenExpirationMinutes="15"
    $env:Jwt__RefreshTokenExpirationDays="7"
    $env:Cors__AllowedOrigins__0="https://localhost:3000"

### Bash

    export ConnectionStrings__libraryhub="Host=localhost;Port=5432;Database=LibraryHubDb;Username=postgres;Password=your-password"
    export Jwt__Key="replace-this-with-a-long-random-secret"
    export Jwt__Issuer="LibraryHub.API"
    export Jwt__Audience="LibraryHub.Client"
    export Jwt__AccessTokenExpirationMinutes="15"
    export Jwt__RefreshTokenExpirationDays="7"
    export Cors__AllowedOrigins__0="https://localhost:3000"

### User Secrets

The API supports .NET User Secrets.

From the repository root:

    dotnet user-secrets --project LibraryHub/LibraryHub.csproj set "ConnectionStrings:libraryhub" "Host=localhost;Port=5432;Database=LibraryHubDb;Username=postgres;Password=your-password"

    dotnet user-secrets --project LibraryHub/LibraryHub.csproj set "Jwt:Key" "replace-this-with-a-long-random-secret"

    dotnet user-secrets --project LibraryHub/LibraryHub.csproj set "Jwt:Issuer" "LibraryHub.API"

    dotnet user-secrets --project LibraryHub/LibraryHub.csproj set "Jwt:Audience" "LibraryHub.Client"

## Running with .NET Aspire

The recommended way to run LibraryHub is with the Aspire AppHost.

The AppHost starts:

- PostgreSQL
- pgAdmin
- Redis
- RedisInsight
- Database migration service (also seeds roles and the admin user)
- LibraryHub API
- Angular web app (`libraryhub-web`, http://localhost:4200)

Run the Aspire host:

    dotnet run --project LibraryHub_Aspire/LibraryHub_Aspire.csproj

Or run `LibraryHub_Aspire` from Visual Studio.

Aspire automatically:

1. Starts PostgreSQL.
2. Creates the `libraryhub` database resource.
3. Starts Redis.
4. Runs the migration service.
5. Starts the API after dependencies are ready.
6. Starts the Angular app on port 4200 once the API is up.

The Aspire dashboard URL will be shown in the terminal or Visual Studio output window.

## Running Without Aspire

If you run the API directly, PostgreSQL and Redis must already be running.

    dotnet run --project LibraryHub/LibraryHub.csproj

Make sure the following configuration values are available:

    ConnectionStrings:libraryhub
    ConnectionStrings:cache
    Jwt:Key
    Jwt:Issuer
    Jwt:Audience

The Angular app is then started separately with `npm start` in `LibraryHub.Web`.

## Admin Seed

The migration service creates the `Admin`, `Librarian` and `Member` roles and an initial admin user. The admin password is read from the `AdminSeed:Password` setting (use User Secrets or an environment variable; do not commit it):

    dotnet user-secrets --project Migration_Services/Migration_Services.csproj set "AdminSeed:Password" "your-strong-password"

## Database Migrations

Create a migration:

    dotnet ef migrations add MigrationName --project LibraryHub/LibraryHub.csproj --startup-project LibraryHub/LibraryHub.csproj

Apply migrations:

    dotnet ef database update --project LibraryHub/LibraryHub.csproj --startup-project LibraryHub/LibraryHub.csproj

When running through Aspire, the migration service applies the migrations before the API starts.

## Build the Solution

Restore dependencies:

    dotnet restore

Build the solution:

    dotnet build

Build only the API:

    dotnet build LibraryHub/LibraryHub.csproj

## Run Tests

Run all tests:

    dotnet test

Run integration tests:

    dotnet test LibraryHub.tests/LibraryHub.Tests.csproj --filter "FullyQualifiedName~IntegrationTests"

Run unit tests:

    dotnet test LibraryHub.tests/LibraryHub.Tests.csproj --filter "FullyQualifiedName~UnitTests"

The integration tests use:

- An in-memory Entity Framework database
- A custom authentication handler
- Test authentication roles
- `CustomWebApplicationFactory` and `TestAuthHandler`

## Authentication

LibraryHub uses JWT Bearer authentication.

For protected endpoints, send the access token using:

    Authorization: Bearer YOUR_ACCESS_TOKEN

Example:

    curl -X GET "https://localhost:7000/api/auth/me" -H "Authorization: Bearer YOUR_ACCESS_TOKEN"

The exact port depends on the Aspire or Visual Studio launch profile.

## Roles

The application uses the following roles:

| Role | Description |
|---|---|
| `Member` | Regular library member |
| `Librarian` | Staff user who manages books, authors, categories, loans, and reports |
| `Admin` | Full administrative access, including user and role management |

### General Permissions

| Feature | Member | Librarian | Admin |
|---|---:|---:|---:|
| View authors | Yes | Yes | Yes |
| Create authors | No | Yes | Yes |
| Update authors | No | Yes | Yes |
| Delete authors | No | No | Yes |
| View books | Yes | Yes | Yes |
| Create books | No | Yes | Yes |
| Update books | No | Yes | Yes |
| Delete books | No | No | Yes |
| View categories | Yes | Yes | Yes |
| Create categories | No | Yes | Yes |
| Update categories | No | Yes | Yes |
| Delete categories | No | No | Yes |
| View members | Own profile only | Yes | Yes |
| Create members | No | Yes | Yes |
| Update members | No | Yes | Yes |
| Delete members | No | No | Yes |
| View loans | Own only | All | All |
| Create loans | No | Yes | Yes |
| Return loans | No | Yes | Yes |
| View reports | No | Yes | Yes |
| Manage users | No | No | Yes |
| Request membership | Yes | No | No |
| Approve/reject membership requests | No | Yes | Yes |
| Request to borrow a book | Yes | No | No |
| Approve/reject borrow requests | No | Yes | No |

## API Base URL

Set the base URL according to the URL shown by Visual Studio or Aspire.

### PowerShell

    $BaseUrl = "https://localhost:7000"

### Bash

    export BASE_URL="https://localhost:7000"

Replace the port with the port shown by your environment.

# Authentication Endpoints

## Register

    POST /api/auth/register

Request:

    {
      "fullName": "John Smith",
      "email": "john.smith@example.com",
      "password": "Password@123",
      "role": "Member"
    }

PowerShell:

    $body = @{
        fullName = "John Smith"
        email = "john.smith@example.com"
        password = "Password@123"
        role = "Member"
    } | ConvertTo-Json

    Invoke-RestMethod `
        -Method Post `
        -Uri "$BaseUrl/api/auth/register" `
        -ContentType "application/json" `
        -Body $body

Allowed registration roles are:

    Member

Public registration only creates `Member` accounts. `Librarian` (and additional `Admin`) roles are assigned by an Admin through user management.

## Login

    POST /api/auth/login

Request:

    {
      "email": "john.smith@example.com",
      "password": "Password@123"
    }

PowerShell:

    $body = @{
        email = "john.smith@example.com"
        password = "Password@123"
    } | ConvertTo-Json

    $loginResponse = Invoke-RestMethod `
        -Method Post `
        -Uri "$BaseUrl/api/auth/login" `
        -ContentType "application/json" `
        -Body $body

    $AccessToken = $loginResponse.data.accessToken

Create the authorization header:

    $Headers = @{
        Authorization = "Bearer $AccessToken"
    }

## Get Current User

    GET /api/auth/me

    Invoke-RestMethod `
        -Method Get `
        -Uri "$BaseUrl/api/auth/me" `
        -Headers $Headers

## Refresh Token

    POST /api/auth/refresh

Request:

    {
      "refreshToken": "YOUR_REFRESH_TOKEN"
    }

## Logout

    POST /api/auth/logout

Request:

    {
      "refreshToken": "YOUR_REFRESH_TOKEN"
    }

## Update Profile

Requires authentication.

    PUT /api/auth/me

Request:

    {
      "fullName": "John Smith"
    }

## Change Password

Requires authentication.

    POST /api/auth/change-password

Request:

    {
      "currentPassword": "Password@123",
      "newPassword": "NewPassword@123",
      "confirmNewPassword": "NewPassword@123"
    }

A successful change revokes all of the user's refresh tokens, so every session must sign in again. An access token already issued stays valid until it expires.

# Author Endpoints

## Get Authors

Requires authentication.

    GET /api/authors?pageNumber=1&pageSize=10

Search authors:

    GET /api/authors?pageNumber=1&pageSize=10&search=orwell

## Get Author by ID

    GET /api/authors/{id}

Example:

    GET /api/authors/1

## Create Author

Requires `Librarian` or `Admin`.

    POST /api/authors

Request:

    {
      "firstName": "George",
      "lastName": "Orwell",
      "biography": "English novelist and essayist."
    }

## Update Author

Requires `Librarian` or `Admin`.

    PUT /api/authors/{id}

Request:

    {
      "firstName": "George",
      "lastName": "Orwell",
      "biography": "Updated biography."
    }

## Delete Author

Requires `Admin`.

    DELETE /api/authors/{id}

# Book Endpoints

Book GET endpoints are public. Deleted records use soft delete.

## Get Books

    GET /api/books?pageNumber=1&pageSize=10

Search books:

    GET /api/books?pageNumber=1&pageSize=10&search=clean

## Get Book by ID

    GET /api/books/{id}

## Create Book

Requires `Librarian` or `Admin`.

    POST /api/books

Request:

    {
      "title": "Clean Code",
      "isbn": "9780132350884",
      "price": 35.99,
      "totalCopies": 5,
      "authorId": 1,
      "categoryId": 1,
      "version": 0
    }

The book requires an existing author and category.

## Update Book

Requires `Librarian` or `Admin`.

    PUT /api/books/{id}

Request:

    {
      "title": "Clean Code - Updated",
      "isbn": "9780132350884",
      "price": 39.99,
      "totalCopies": 6,
      "authorId": 1,
      "categoryId": 1,
      "version": 0
    }

The `version` property is used for optimistic concurrency.

## Delete Book

Requires `Admin`.

    DELETE /api/books/{id}

# Category Endpoints

## Get Categories

Requires authentication.

    GET /api/categories?pageNumber=1&pageSize=10

## Get Category by ID

    GET /api/categories/{id}

## Create Category

Requires `Librarian` or `Admin`.

    POST /api/categories

Request:

    {
      "name": "Technology",
      "description": "Technology and software development books."
    }

## Update Category

Requires `Librarian` or `Admin`.

    PUT /api/categories/{id}

Request:

    {
      "name": "Software Development",
      "description": "Software engineering and programming books."
    }

## Delete Category

Requires `Admin`.

    DELETE /api/categories/{id}

# Member Endpoints

## Get Members

Requires `Librarian` or `Admin`.

    GET /api/members?pageNumber=1&pageSize=10

## Get Current Member

Requires authentication.

    GET /api/members/me

## Get Available Users

Requires `Librarian` or `Admin`. Lists application users who are not yet members.

    GET /api/members/available-users

## Get Member by ID

Requires authentication.

    GET /api/members/{id}

## Create Member

Requires `Librarian` or `Admin`.

The referenced application user must already exist.

    POST /api/members

Request:

    {
      "membershipNumber": "MEM-000001",
      "applicationUserId": "USER_ID",
      "membershipDate": "2026-01-01T00:00:00Z",
      "isActive": true
    }

## Update Member

Requires `Librarian` or `Admin`.

    PUT /api/members/{id}

Request:

    {
      "membershipNumber": "MEM-000001",
      "isActive": false
    }

## Delete Member

Requires `Admin`.

    DELETE /api/members/{id}

Members with loan records may not be deletable.

# Loan Endpoints

Loan endpoints require authentication.

## Get Loans

    GET /api/loans?pageNumber=1&pageSize=10

Behavior:

- Admin and Librarian users can view all loans.
- Other authenticated users can view their own loans.

## Create Loan

Requires `Librarian` or `Admin`.

The referenced book and member must exist, and the book must have available copies.

    POST /api/loans

Request:

    {
      "bookId": 1,
      "memberId": 1,
      "dueDate": "2026-12-31T00:00:00Z"
    }

## Return Loan

Requires `Librarian` or `Admin`.

    PUT /api/loans/{id}/return

Example:

    PUT /api/loans/1/return

## Get Overdue Loans

Requires `Librarian` or `Admin`.

    GET /api/loans/overdue

# Borrowing Limits

Current behaviour:

- A member can hold at most **5 books at a time**. Unreturned loans and pending borrow requests both count.
- Returning a book frees a slot. There is **no monthly limit**.
- The limit applies to borrow requests and their approval. Loans created directly by staff (`POST /api/loans`) are not checked against it.
- An approved request is due in 14 days by default. A librarian can set a due date up to 60 days ahead.

Planned (not implemented yet):

- A member can borrow at most **10 books in a month**. A request for an 11th book is refused with a "Sorry, you can't borrow" message.

# Membership Request Endpoints

## Get Membership Requests

Requires authentication (`Member`, `Librarian` or `Admin`).

    GET /api/membershiprequests

## Create Membership Request

Requires `Member`.

    POST /api/membershiprequests

## Approve / Reject

Requires `Librarian` or `Admin`.

    PUT /api/membershiprequests/{id}/approve
    PUT /api/membershiprequests/{id}/reject

Reject request:

    {
      "reason": "Incomplete details."
    }

# Borrow Request Endpoints

## Get Borrow Requests

Requires `Librarian` or `Member`.

    GET /api/borrowrequests

## Request a Book

Requires `Member`.

    POST /api/borrowrequests/{bookId}

## Approve / Reject

Requires `Librarian`.

    PUT /api/borrowrequests/{id}/approve
    PUT /api/borrowrequests/{id}/reject

Approve request (optional due date):

    {
      "dueDate": "2026-12-31T00:00:00Z"
    }

Reject request:

    {
      "reason": "Book unavailable."
    }

# Dashboard Endpoints

    GET /api/admin/dashboard        (Admin)
    GET /api/librarian/dashboard    (Librarian)

# System Endpoint

    GET /api/system/health

Public. Reports whether the API can connect to the database.

# Report Endpoints

Reports require `Librarian` or `Admin`.

## Popular Books Report

    GET /api/reports/popular-books?pageNumber=1&pageSize=10&limit=10

Optional search:

    GET /api/reports/popular-books?pageNumber=1&pageSize=10&limit=10&search=clean

## Member Activity Report

    GET /api/reports/member-activity?pageNumber=1&pageSize=10&limit=10

Optional search:

    GET /api/reports/member-activity?pageNumber=1&pageSize=10&limit=10&search=MEM

# User Administration Endpoints

User-management endpoints require `Admin`.

## Get Users

    GET /api/users?pageNumber=1&pageSize=10

## Assign Role

    POST /api/users/{userId}/roles

Request:

    {
      "role": "Librarian"
    }

Example:

    POST /api/users/USER_ID/roles

## Remove Role

    DELETE /api/users/{userId}/roles/{role}

Example:

    DELETE /api/users/USER_ID/roles/Librarian

# Standard Pagination

Most list endpoints support:

| Parameter | Description | Default |
|---|---|---:|
| `pageNumber` | Page number | `1` |
| `pageSize` | Number of records per page | `5` |
| `search` | Optional search text | Empty |
| `limit` | Report result limit | `10` |

Example:

    GET /api/books?pageNumber=2&pageSize=20&search=programming

# Standard API Response

Successful responses generally use:

    {
      "success": true,
      "message": "Operation completed successfully.",
      "data": {}
    }

Failed responses generally use:

    {
      "success": false,
      "message": "An error occurred.",
      "data": null
    }

# Caching

LibraryHub uses Redis distributed caching through `IDistributedCache`.

The cache helper provides:

- `GetOrSetAsync`
- `RemoveAsync`

Cached entries use expiration settings and are automatically removed by Redis when their expiration time is reached.

Individual cache entries can also be explicitly removed after update or delete operations.

# Login Throttling

Failed logins are throttled per account by `LoginAttemptTracker`. After 5 failed attempts within a 15-minute window, further attempts are rejected until the window ends. A successful login clears the count. Throttled requests return:

    429 Too Many Requests

# Health and Aspire Endpoints

When running through Aspire, the application exposes default Aspire service endpoints through ServiceDefaults.

Use the Aspire dashboard to inspect:

- Application status
- Logs
- Traces
- Metrics
- PostgreSQL status
- Redis status
- RedisInsight

# Common Problems

## PostgreSQL Connection Error

Check that:

- PostgreSQL is running.
- The database exists.
- The username and password are correct.
- The `ConnectionStrings:libraryhub` value is correct.

Example:

    Host=localhost;Port=5432;Database=LibraryHubDb;Username=postgres;Password=your-password

## Redis Connection Error

Check that:

- Redis is running.
- Aspire has started the `cache` resource.
- The API receives the `cache` connection string.
- Docker is running when using Aspire.

## JWT Configuration Error

Make sure these settings exist:

    Jwt:Key
    Jwt:Issuer
    Jwt:Audience

The JWT key should be long and stored securely.

## Unauthorized Response

Check that:

1. You logged in successfully.
2. You copied the correct access token.
3. The request contains the authorization header.

Example:

    Authorization: Bearer YOUR_ACCESS_TOKEN

## Forbidden Response

A `403 Forbidden` response means the user is authenticated but does not have the required role.

Examples:

- Member attempting to create a book
- Librarian attempting to delete a book
- Librarian attempting to manage users
- Admin attempting to approve a borrow request (librarian only)

# Development Workflow

Restore dependencies:

    dotnet restore

Build the solution:

    dotnet build

Run tests:

    dotnet test

Run the Angular app:

    cd LibraryHub.Web && npm start

Run the Aspire application:

    dotnet run --project LibraryHub_Aspire/LibraryHub_Aspire.csproj

Run the API directly:

    dotnet run --project LibraryHub/LibraryHub.csproj

# Free Deployment

One app serves both the website and the API on Azure App Service (Free F1, Windows), with a free Neon PostgreSQL database. Redis is not needed: without `ConnectionStrings:cache` the API caches in memory.

Free limits: 60 CPU minutes and 165 MB of outbound data a day, no custom domain, and no uptime guarantee. Azure asks for a card at sign-up.

## 1. Create the database

Create a project at neon.com and write its connection details in this form:

    Host=<host>;Database=<database>;Username=<user>;Password=<password>;SSL Mode=Require

## 2. Create the tables and the admin user

Run once from your PC in PowerShell, and again after adding a migration:

    $env:ConnectionStrings__libraryhub="<Neon connection string>"
    $env:AdminSeed__Password="<strong password>"
    dotnet run --project Migration_Services/Migration_Services.csproj

An `AdminSeed:Password` saved in user secrets takes priority over the variable.

## 3. Create the web app

In the Azure portal create a Web App: runtime **.NET 10**, operating system **Windows**, plan **Free F1**. Under Settings > Environment variables add:

| Name | Value |
|---|---|
| `ConnectionStrings__libraryhub` | The Neon connection string |
| `Jwt__Key` | A random text of at least 32 characters |

## 4. Publish

Build the website into the API project:

    cd LibraryHub.Web
    npm install
    npm run build
    cd ..
    Remove-Item LibraryHub/wwwroot -Recurse -Force -ErrorAction SilentlyContinue
    Copy-Item LibraryHub.Web/dist/LibraryHub.Web/browser LibraryHub/wwwroot -Recurse

Then in Visual Studio right-click the `LibraryHub` project, choose **Publish > Azure > Azure App Service (Windows)** and pick the web app.

# Security Notes

- Do not commit production database passwords.
- Do not commit production JWT keys.
- Use User Secrets or environment variables for local development.
- Use a secrets manager in production.
- Use HTTPS for deployed environments.
- Use strong PostgreSQL and application-user passwords.
- Restrict CORS origins instead of allowing every origin.
- Rotate JWT signing keys when required.
- Do not expose pgAdmin or RedisInsight publicly in production without authentication and network restrictions.

Thank You....
