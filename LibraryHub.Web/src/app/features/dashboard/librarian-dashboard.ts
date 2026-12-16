import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Loan, PopularBook } from '../../core/models/library.models';
import { AdminApi } from '../admin/admin-api';
import { BorrowRequests } from '../borrow/borrow-requests';

interface Stat {
  label: string;
  path: string;
  value: number | null;
}

@Component({
  selector: 'app-librarian-dashboard',
  imports: [RouterLink, BorrowRequests],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head hero">
      <div>
        <h1>Librarian desk</h1>
        <p class="muted">Today's loans, returns and catalogue in one place.</p>
      </div>
      <a class="primary" routerLink="/librarian/loans">Issue a loan</a>
    </header>

    <div class="stat-grid">
      @for (s of stats(); track s.label) {
        <a class="stat" [routerLink]="'/librarian/' + s.path">
          <span class="muted">{{ s.label }}</span>
          <strong [class.skeleton-num]="s.value === null">{{ s.value ?? '' }}</strong>
        </a>
      }
    </div>

    <app-borrow-requests [compact]="true" />

    <div class="two-col">
      <section class="panel">
        <h2>Overdue loans</h2>
        @if (overdue().length === 0) {
          <div class="empty-block"><span class="empty-state ok">No overdue loans. Everything is on time.</span></div>
        } @else {
          <ul class="plain">
            @for (l of overdue().slice(0, 6); track l.id) {
              <li>Loan #{{ l.id }} · book #{{ l.bookId }} · member #{{ l.memberId }}</li>
            }
          </ul>
          <a routerLink="/librarian/loans">Handle returns</a>
        }
      </section>

      <section class="panel">
        <h2>Popular books</h2>
        @if (popular().length === 0) {
          <p class="muted">No borrowing data yet.</p>
        } @else {
          <ul class="bar-chart">
            @for (b of popular(); track b.bookId) {
              <li>
                <span class="bar-label" [title]="b.title">{{ b.title }}</span>
                <span class="bar-track" aria-hidden="true"><span class="bar-fill" [style.width.%]="barWidth(b.borrowCount)"></span></span>
                <span class="bar-value">{{ b.borrowCount }}×</span>
              </li>
            }
          </ul>
        }
      </section>
    </div>

    <section class="panel">
      <h2>Quick actions</h2>
      <div class="form-actions">
        <a class="primary" routerLink="/librarian/books">Add a book</a>
        <a class="ghost" routerLink="/librarian/authors">Add an author</a>
        <a class="ghost" routerLink="/librarian/categories">Add a category</a>
        <a class="ghost" routerLink="/librarian/members">Add a member</a>
      </div>
    </section>
  `,
})
export class LibrarianDashboard {
  private readonly api = inject(AdminApi);

  protected readonly stats = signal<Stat[]>([
    { label: 'Books', path: 'books', value: null },
    { label: 'Authors', path: 'authors', value: null },
    { label: 'Categories', path: 'categories', value: null },
    { label: 'Members', path: 'members', value: null },
    { label: 'Loans', path: 'loans', value: null },
  ]);
  protected readonly overdue = signal<Loan[]>([]);
  protected readonly popular = signal<PopularBook[]>([]);
  private readonly maxBorrow = computed(() => Math.max(1, ...this.popular().map((b) => b.borrowCount)));

  protected barWidth(count: number): number {
    return Math.max(4, Math.round((count / this.maxBorrow()) * 100));
  }

  constructor() {
    this.stats().forEach((stat, index) =>
      this.api.list(stat.path, 1, 1).subscribe({
        next: (r) =>
          this.stats.update((all) => all.map((s, i) => (i === index ? { ...s, value: r.totalCount } : s))),
        error: () => undefined,
      }),
    );
    this.api.getList<Loan>('loans/overdue').subscribe({ next: (r) => this.overdue.set(r), error: () => undefined });
    this.api
      .list<PopularBook>('reports/popular-books', 1, 5)
      .subscribe({ next: (r) => this.popular.set(r.data.filter((b) => b.borrowCount > 0)), error: () => undefined });
  }
}
