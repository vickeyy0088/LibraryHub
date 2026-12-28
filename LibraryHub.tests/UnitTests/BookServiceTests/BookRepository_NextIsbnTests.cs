using FluentAssertions;
using LibraryHub.Data;
using LibraryHub.DTOs.Book;
using LibraryHub.Models;
using LibraryHub.Services;
using LibraryHub.Shared;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.Logging;
using Moq;
using Npgsql;

namespace LibraryHub.Tests.UnitTests.BookServiceTests;

public class BookRepository_NextIsbnTests
{
    private readonly string _database = Guid.NewGuid().ToString();

    [Fact]
    public async Task GetNextIsbnAsync_ShouldStartTheSequence_WhenNoNumericIsbnExists()
    {
        await using var db = await SeedAsync("ISBN-ABC", "978100002003");

        var result = await Repository(db).GetNextIsbnAsync();

        result.Data.Should().Be("9781000000001");
    }

    [Fact]
    public async Task GetNextIsbnAsync_ShouldAddOneToTheHighest_IncludingDeletedBooks()
    {
        await using var db = await SeedAsync("9781000000090", "9781000000007", "999-not-numeric");
        var highest = new Book { Title = "Gone", ISBN = "9781000000095", AuthorId = 1, CategoryId = 1, IsDeleted = true };
        db.Books.Add(highest);
        await db.SaveChangesAsync(TestContext.Current.CancellationToken);

        var result = await Repository(db).GetNextIsbnAsync();

        result.Data.Should().Be("9781000000096");
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_WhenADeletedBookHasTheIsbn()
    {
        await using var db = await SeedAsync();
        db.Books.Add(new Book { Title = "Gone", ISBN = "9781000000001", AuthorId = 1, CategoryId = 1, IsDeleted = true });
        await db.SaveChangesAsync(TestContext.Current.CancellationToken);

        var result = await Repository(db).CreateAsync(Request("9781000000001"));

        result.Message.Should().Be(ApiMessage.Books.ISBNExists);
    }

    [Fact]
    public async Task CreateAsync_ShouldFail_WhenAnotherSaveTakesTheIsbnFirst()
    {
        await using (await SeedAsync()) { }
        await using var db = Context(new DuplicateIsbnOnSave());

        var result = await Repository(db).CreateAsync(Request("9781000000001"));

        result.Message.Should().Be(ApiMessage.Books.ISBNExists);
    }

    private static BookCreateDto Request(string isbn) =>
        new() { Title = "Book", ISBN = isbn, Price = 10, TotalCopies = 1, AuthorId = 1, CategoryId = 1 };

    private static BookRepository Repository(ApplicationDbContext db) =>
        new(db, new Mock<ILogger<BookRepository>>().Object, new PassThroughCacheHelper());

    private ApplicationDbContext Context(params IInterceptor[] interceptors) =>
        new(new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(_database)
            .AddInterceptors(interceptors)
            .Options);

    private async Task<ApplicationDbContext> SeedAsync(params string[] isbns)
    {
        var db = Context();
        db.Authors.Add(new Author { Id = 1, FirstName = "Leo", LastName = "Tolstoy" });
        db.Categories.Add(new Category { Id = 1, Name = "Fiction" });
        db.Books.AddRange(isbns.Select(isbn => new Book { Title = isbn, ISBN = isbn, AuthorId = 1, CategoryId = 1 }));
        await db.SaveChangesAsync(TestContext.Current.CancellationToken);
        return db;
    }

    private sealed class DuplicateIsbnOnSave : SaveChangesInterceptor
    {
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData, InterceptionResult<int> result, CancellationToken cancellationToken = default) =>
            throw new DbUpdateException("duplicate", new PostgresException(
                "duplicate key", "ERROR", "ERROR", PostgresErrorCodes.UniqueViolation,
                constraintName: "IX_Books_ISBN"));
    }
}
