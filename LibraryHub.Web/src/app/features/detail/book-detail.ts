import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, switchMap, tap } from 'rxjs';
import { ToastService } from '../../shared/toast';
import { errorMessage } from '../../core/auth/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { Book, Loan, Member } from '../../core/models/library.models';
import { AdminApi } from '../admin/admin-api';
import { MemberBorrowState } from '../member/member-borrow-state';
import { consoleBase } from './base-link';

@Component({
  selector: 'app-book-detail',
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }
    @if (loading()) {
      <div class="skeleton-row" role="status" aria-label="Loading"></div>
    }
    @if (book(); as b) {
      <header class="page-head">
        <div>
          <h1>{{ b.title }}</h1>
          <p class="muted">
            by
            @if (isStaff) {
              <a [routerLink]="[base, 'authors', b.authorId]">{{ b.authorName }}</a>
            } @else {
              {{ b.authorName }}
            }
          </p>
        </div>
        <span class="badge" [class.warn]="b.availableCopies === 0">
          {{ b.availableCopies > 0 ? b.availableCopies + ' of ' + b.totalCopies + ' available' : 'All copies on loan' }}
        </span>
      </header>

      <section class="panel">
        <h2>Details</h2>
        <dl class="kv">
          <dt>ISBN</dt>
          <dd>{{ b.isbn }}</dd>
          <dt>Category</dt>
          <dd>
            <span class="badge">{{ b.categoryName }}</span>
          </dd>
          <dt>Price</dt>
          <dd>{{ b.price }}</dd>
          <dt>Copies</dt>
          <dd>{{ b.availableCopies }} available / {{ b.totalCopies }} total</dd>
          <dt>Added</dt>
          <dd>{{ b.createdAt | date: 'mediumDate' }}</dd>
        </dl>
      </section>

      @if (isMember) {
        <section class="panel">
          <h2>Borrow</h2>
          <p class="muted">A librarian approves each request, then the loan starts.</p>
          <button
            type="button"
            class="primary"
            [disabled]="!canRequest(b)"
            (click)="borrow(b)"
          >
            {{ label(b) }}
          </button>
        </section>
      }

      @if (isStaff) {
        <section class="panel">
          <h2>Loan history</h2>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Borrowed</th>
                  <th>Due</th>
                  <th>Returned</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                @for (l of loans(); track l.id) {
                  <tr>
                    <td>
                      <a [routerLink]="[base, 'members', l.memberId]">{{ memberLabel(l.memberId) }}</a>
                    </td>
                    <td class="muted">{{ l.loanDate | date: 'mediumDate' }}</td>
                    <td class="muted">{{ l.dueDate | date: 'mediumDate' }}</td>
                    <td class="muted">{{ l.returnDate ? (l.returnDate | date: 'mediumDate') : '—' }}</td>
                    <td>
                      <span class="badge">{{ l.status }}</span>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="5" class="muted">No loans for this book yet.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    }
  `,
})
export class BookDetail {
  private readonly api = inject(AdminApi);
  private readonly route = inject(ActivatedRoute);

  protected readonly base = consoleBase(this.route);
  protected readonly isStaff = inject(AuthService).hasAnyRole('Admin', 'Librarian');
  protected readonly isMember = inject(AuthService).hasAnyRole('Member');
  private readonly toast = inject(ToastService);
  protected readonly borrowing = signal(false);
  protected readonly borrowState = inject(MemberBorrowState);
  protected readonly book = signal<Book | null>(null);
  protected readonly loans = signal<Loan[]>([]);
  protected readonly members = signal<Member[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.route.paramMap
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap((p) => this.api.getOne<Book>(`books/${p.get('id')}`)),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe({
        next: (b) => {
          this.book.set(b);
          this.loading.set(false);
          if (this.isStaff) this.loadLoans(b.id);
        },
        error: (e: unknown) => {
          this.loading.set(false);
          this.error.set(errorMessage(e));
        },
      });
  }

  protected canRequest(b: Book): boolean {
    return b.availableCopies > 0 && !this.borrowing() && this.borrowState.statusOf(b.id) === null;
  }

  protected label(b: Book): string {
    if (this.borrowing()) return 'Sending…';
    const status = this.borrowState.statusOf(b.id);
    if (status === 'pending') return 'Requested · awaiting approval';
    if (status === 'loaned') return 'On loan to you';
    return b.availableCopies === 0 ? 'Unavailable' : 'Request to borrow';
  }

  protected borrow(book: Book): void {
    this.borrowing.set(true);
    this.api
      .post(`borrowrequests/${book.id}`, {})
      .pipe(finalize(() => this.borrowing.set(false)))
      .subscribe({
        next: () => {
          this.toast.success(`Request sent for "${book.title}". A librarian will review it.`);
          this.borrowState.refresh();
        },
        error: (e: unknown) => this.toast.error(errorMessage(e)),
      });
  }

  protected memberLabel(id: number): string {
    return this.members().find((m) => m.id === id)?.membershipNumber ?? `Member #${id}`;
  }

  private loadLoans(bookId: number): void {
    this.api.list<Loan>('loans', 1, 100).subscribe({
      next: (r) => this.loans.set(r.data.filter((l) => l.bookId === bookId)),
      error: () => undefined,
    });
    this.api.list<Member>('members', 1, 100).subscribe({
      next: (r) => this.members.set(r.data),
      error: () => undefined,
    });
  }
}
