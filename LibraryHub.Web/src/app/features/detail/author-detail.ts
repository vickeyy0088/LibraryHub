import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { switchMap, tap } from 'rxjs';
import { errorMessage } from '../../core/auth/api-error';
import { Author, Book } from '../../core/models/library.models';
import { AdminApi } from '../admin/admin-api';
import { consoleBase } from './base-link';

@Component({
  selector: 'app-author-detail',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }
    @if (loading()) {
      <div class="skeleton-row" role="status" aria-label="Loading"></div>
    }
    @if (author(); as a) {
      <header class="page-head">
        <div>
          <h1>{{ a.firstName }} {{ a.lastName }}</h1>
          <p class="muted">{{ books().length }} {{ books().length === 1 ? 'book' : 'books' }} in the catalogue</p>
        </div>
      </header>

      <section class="panel">
        <h2>Biography</h2>
        <p>{{ a.biography || 'No biography has been added yet.' }}</p>
      </section>

      <section class="panel">
        <h2>Books</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Title</th>
                <th>ISBN</th>
                <th>Category</th>
                <th>Copies</th>
              </tr>
            </thead>
            <tbody>
              @for (b of books(); track b.id) {
                <tr>
                  <td>
                    <a [routerLink]="[base, 'books', b.id]">{{ b.title }}</a>
                  </td>
                  <td class="muted">{{ b.isbn }}</td>
                  <td>{{ b.categoryName }}</td>
                  <td>
                    <span class="badge" [class.warn]="b.availableCopies === 0">
                      {{ b.availableCopies }} / {{ b.totalCopies }}
                    </span>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4" class="muted">No books by this author yet.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }
  `,
})
export class AuthorDetail {
  private readonly api = inject(AdminApi);
  private readonly route = inject(ActivatedRoute);

  protected readonly base = consoleBase(this.route);
  protected readonly author = signal<Author | null>(null);
  protected readonly books = signal<Book[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.route.paramMap
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap((p) => this.api.getOne<Author>(`authors/${p.get('id')}`)),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe({
        next: (a) => {
          this.author.set(a);
          this.loading.set(false);
          this.api.list<Book>('books', 1, 100, a.lastName).subscribe({
            next: (r) => this.books.set(r.data.filter((b) => b.authorId === a.id)),
            error: () => undefined,
          });
        },
        error: (e: unknown) => {
          this.loading.set(false);
          this.error.set(errorMessage(e));
        },
      });
  }
}
