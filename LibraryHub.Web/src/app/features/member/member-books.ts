import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { errorMessage } from '../../core/auth/api-error';
import { Book } from '../../core/models/library.models';
import { ToastService } from '../../shared/toast';
import { AdminApi, Pager } from '../admin/admin-api';
import { PagerBar } from '../admin/pager-bar';
import { MemberBorrowState } from './member-borrow-state';

@Component({
  selector: 'app-member-books',
  imports: [PagerBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Browse books</h1>
        <p class="muted">Find something to read and request it. A librarian approves each request, then it is yours for 14 days.</p>
      </div>
    </header>

    <div class="filter-bar">
      <input
        class="search"
        type="search"
        placeholder="Search by title or ISBN, press Enter…"
        aria-label="Search books"
        (keyup.enter)="pager.find(q.value)"
        #q
      />
      <select aria-label="Filter by category" (change)="category.set($any($event.target).value)">
        <option value="">All categories</option>
        @for (c of categories(); track c) {
          <option [value]="c">{{ c }}</option>
        }
      </select>
      <label class="inline-check">
        <input type="checkbox" (change)="onlyAvailable.set($any($event.target).checked)" />
        Available only
      </label>
    </div>

    @if (pager.error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }

    <div class="book-grid">
      @for (b of visible(); track b.id) {
        <article class="book-card">
          <div class="cover">
            @if (b.availableCopies > 0 && b.availableCopies <= 3) {
              <span class="low-stock">Only {{ b.availableCopies }} left</span>
            }
            <span class="tile" aria-hidden="true">
              {{ b.title.charAt(0).toUpperCase() }}
              <i class="spark s1">✦</i>
              <i class="spark s2">✦</i>
            </span>
          </div>
          <div class="body">
            <h3>
              <a [routerLink]="[b.id]">{{ b.title }}</a>
            </h3>
            <p class="author">{{ b.authorName }}</p>
            <p>
              <span class="pill">{{ b.categoryName }}</span>
            </p>
            <p class="avail" [class.out]="b.availableCopies === 0">
              {{ b.availableCopies > 0 ? b.availableCopies + ' of ' + b.totalCopies + ' available' : 'All copies on loan' }}
            </p>
            <p class="isbn">
              <svg width="18" height="14" viewBox="0 0 18 14" fill="currentColor" aria-hidden="true">
                <rect x="0" width="2" height="14" /><rect x="3" width="1" height="14" /><rect x="5" width="3" height="14" />
                <rect x="9" width="1" height="14" /><rect x="11" width="2" height="14" /><rect x="14" width="1" height="14" /><rect x="16" width="2" height="14" />
              </svg>
              ISBN {{ b.isbn }}
            </p>
            <p class="card-actions">
              <button
                type="button"
                class="primary"
                [disabled]="!canRequest(b)"
                (click)="borrow(b)"
              >
                {{ label(b) }}
              </button>
            </p>
          </div>
        </article>
      } @empty {
        @if (pager.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <p class="empty"><span class="empty-state">No books found.</span></p> }
      }
    </div>

    <app-pager-bar [pager]="pager" />
  `,
})
export class MemberBooks {
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);
  protected readonly state = inject(MemberBorrowState);
  protected readonly pager = new Pager<Book>(this.api, 'books', 12);
  protected readonly borrowing = signal<number | null>(null);
  protected readonly category = signal('');
  protected readonly onlyAvailable = signal(false);

  /** Filters apply to the books on the current page. */
  protected readonly categories = computed(() =>
    [...new Set(this.pager.items().map((b) => b.categoryName))].sort((a, b) => a.localeCompare(b)),
  );
  protected readonly visible = computed(() =>
    this.pager
      .items()
      .filter((b) => !this.category() || b.categoryName === this.category())
      .filter((b) => !this.onlyAvailable() || b.availableCopies > 0),
  );

  constructor() {
    this.pager.load();
  }

  protected canRequest(b: Book): boolean {
    return b.availableCopies > 0 && this.borrowing() !== b.id && this.state.statusOf(b.id) === null;
  }

  protected label(b: Book): string {
    if (this.borrowing() === b.id) return 'Sending…';
    const status = this.state.statusOf(b.id);
    if (status === 'pending') return 'Requested · awaiting approval';
    if (status === 'loaned') return 'On loan to you';
    return b.availableCopies === 0 ? 'Unavailable' : 'Request to borrow';
  }

  protected borrow(book: Book): void {
    this.borrowing.set(book.id);
    this.api
      .post(`borrowrequests/${book.id}`, {})
      .pipe(finalize(() => this.borrowing.set(null)))
      .subscribe({
        next: () => {
          this.toast.success(`Request sent for "${book.title}". A librarian will review it.`);
          this.state.refresh();
        },
        error: (err: unknown) => this.toast.error(errorMessage(err)),
      });
  }
}
