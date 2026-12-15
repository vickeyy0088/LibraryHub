import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { switchMap, tap } from 'rxjs';
import { errorMessage } from '../../core/auth/api-error';
import { Book, Loan, Member } from '../../core/models/library.models';
import { AdminApi } from '../admin/admin-api';
import { consoleBase } from './base-link';

@Component({
  selector: 'app-member-detail',
  imports: [RouterLink, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }
    @if (loading()) {
      <div class="skeleton-row" role="status" aria-label="Loading"></div>
    }
    @if (member(); as m) {
      <header class="page-head">
        <div>
          <h1>{{ m.fullName || m.membershipNumber }}</h1>
          <p class="muted">{{ m.membershipNumber }}</p>
        </div>
        <span class="badge" [class.warn]="!m.isActive">{{ m.isActive ? 'Active' : 'Inactive' }}</span>
      </header>

      <section class="panel">
        <h2>Membership</h2>
        <dl class="kv">
          <dt>Name</dt>
          <dd>{{ m.fullName || '—' }}</dd>
          <dt>Email</dt>
          <dd>{{ m.email || '—' }}</dd>
          <dt>Member since</dt>
          <dd>{{ m.membershipDate | date: 'mediumDate' }}</dd>
          <dt>Open loans</dt>
          <dd>{{ openLoans() }}</dd>
        </dl>
      </section>

      <section class="panel">
        <h2>Loans</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Book</th>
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
                    <a [routerLink]="[base, 'books', l.bookId]">{{ bookTitle(l.bookId) }}</a>
                  </td>
                  <td class="muted">{{ l.loanDate | date: 'mediumDate' }}</td>
                  <td class="muted">{{ l.dueDate | date: 'mediumDate' }}</td>
                  <td class="muted">{{ l.returnDate ? (l.returnDate | date: 'mediumDate') : '—' }}</td>
                  <td>
                    <span class="badge" [class.warn]="isLate(l)">{{ isLate(l) ? 'Overdue' : l.status }}</span>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="muted">This member has no loans.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>
    }
  `,
})
export class MemberDetail {
  private readonly api = inject(AdminApi);
  private readonly route = inject(ActivatedRoute);

  protected readonly base = consoleBase(this.route);
  protected readonly member = signal<Member | null>(null);
  protected readonly loans = signal<Loan[]>([]);
  private readonly books = signal<Book[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.route.paramMap
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap((p) => this.api.getOne<Member>(`members/${p.get('id')}`)),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe({
        next: (m) => {
          this.member.set(m);
          this.loading.set(false);
          this.api.list<Loan>('loans', 1, 100).subscribe({
            next: (r) => this.loans.set(r.data.filter((l) => l.memberId === m.id)),
            error: () => undefined,
          });
          this.api.list<Book>('books', 1, 100).subscribe({
            next: (r) => this.books.set(r.data),
            error: () => undefined,
          });
        },
        error: (e: unknown) => {
          this.loading.set(false);
          this.error.set(errorMessage(e));
        },
      });
  }

  protected openLoans(): number {
    return this.loans().filter((l) => !l.returnDate).length;
  }

  protected bookTitle(id: number): string {
    return this.books().find((b) => b.id === id)?.title ?? `Book #${id}`;
  }

  protected isLate(l: Loan): boolean {
    return !l.returnDate && new Date(l.dueDate).getTime() < Date.now();
  }
}
