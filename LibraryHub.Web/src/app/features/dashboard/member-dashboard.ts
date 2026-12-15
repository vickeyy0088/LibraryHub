import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Loan } from '../../core/models/library.models';
import { AdminApi } from '../admin/admin-api';
import { MemberBorrowState } from '../member/member-borrow-state';

@Component({
  selector: 'app-member-dashboard',
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head hero">
      <div>
        <h1>Hello, {{ firstName() }}</h1>
        <p class="muted">Here is what you have borrowed and what is due.</p>
      </div>
      <a class="primary" routerLink="/member/books">Browse books</a>
    </header>

    <div class="stat-grid">
      <a class="stat" routerLink="/member/loans">
        <span class="muted">Borrowed now</span>
        <strong [class.skeleton-num]="!loaded()">{{ loaded() ? active().length : '' }}</strong>
      </a>
      <a class="stat" routerLink="/member/loans">
        <span class="muted">Awaiting approval</span>
        <strong>{{ state.pendingCount() }}</strong>
      </a>
      <a class="stat" routerLink="/member/loans">
        <span class="muted">Overdue</span>
        <strong [class.late]="overdue().length > 0" [class.skeleton-num]="!loaded()">{{ loaded() ? overdue().length : '' }}</strong>
      </a>
      <a class="stat" routerLink="/member/loans">
        <span class="muted">Returned</span>
        <strong [class.skeleton-num]="!loaded()">{{ loaded() ? returned() : '' }}</strong>
      </a>
    </div>

    @if (state.pendingRequests().length > 0) {
      <section class="panel">
        <h2>
          Awaiting librarian approval
          <span class="badge warn">{{ state.pendingCount() }}</span>
        </h2>
        <ul class="plain">
          @for (r of state.pendingRequests(); track r.id) {
            <li>
              {{ r.bookTitle }}
              <small class="muted">Requested {{ r.requestedAt | date: 'medium' }}</small>
            </li>
          }
        </ul>
      </section>
    }

    <section class="panel">
      <h2>Due soon</h2>
      @if (active().length === 0) {
        <p class="muted">
          @if (state.pendingCount() > 0) {
            You have {{ state.pendingCount() }} {{ state.pendingCount() === 1 ? 'request' : 'requests' }} awaiting approval. Your books will appear here once a librarian approves.
          } @else {
            You have no books out. Browse the catalogue to find your next read.
          }
        </p>
      } @else {
        <ul class="plain">
          @for (l of active(); track l.id) {
            <li>
              {{ l.bookTitle }}
              <span class="badge" [class.danger]="isLate(l)" [class.warn]="!isLate(l) && isSoon(l)" [class.info]="!isLate(l) && !isSoon(l)">
                {{ isLate(l) ? 'Overdue since' : 'Due' }} {{ l.dueDate | date: 'mediumDate' }}
              </span>
            </li>
          }
        </ul>
      }
    </section>

    <section class="panel">
      <h2>Quick links</h2>
      <div class="form-actions">
        <a class="primary" routerLink="/member/books">Browse books</a>
        <a class="ghost" routerLink="/member/loans">My loans</a>
        <a class="ghost" routerLink="/member/account">My account</a>
      </div>
    </section>
  `,
})
export class MemberDashboard {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);
  protected readonly state = inject(MemberBorrowState);

  private readonly loans = signal<Loan[]>([]);
  protected readonly loaded = signal(false);

  protected readonly firstName = computed(() => this.auth.user()?.fullName?.split(' ')[0] ?? 'there');
  protected readonly active = computed(() =>
    this.loans()
      .filter((l) => !l.returnDate)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
  );
  protected readonly overdue = computed(() => this.active().filter((l) => this.isLate(l)));
  protected readonly returned = computed(() => this.loans().filter((l) => l.returnDate).length);

  constructor() {
    // Reload loans on first view and again whenever a librarian decides on one of this member's requests
    effect(() => {
      this.state.decisions();
      this.api.list<Loan>('loans', 1, 100).subscribe({
        next: (r) => {
          this.loans.set(r.data);
          this.loaded.set(true);
        },
        error: () => this.loaded.set(true),
      });
    });
  }

  protected isSoon(l: Loan): boolean {
    const left = new Date(l.dueDate).getTime() - Date.now();
    return left >= 0 && left <= 3 * 24 * 60 * 60 * 1000;
  }

  protected isLate(l: Loan): boolean {
    return new Date(l.dueDate).getTime() < Date.now();
  }
}
