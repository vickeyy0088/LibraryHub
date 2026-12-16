import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { BorrowRequest, Loan } from '../../core/models/library.models';
import { AdminApi, Pager } from '../admin/admin-api';
import { PagerBar } from '../admin/pager-bar';

@Component({
  selector: 'app-member-loans',
  imports: [PagerBar, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>My loans</h1>
        <p class="muted">Books you have borrowed and when they are due back.</p>
      </div>
    </header>

    @if (requests().length > 0) {
      <section class="panel">
        <h2>My requests</h2>
        <ul class="plain requests">
          @for (r of requests(); track r.id) {
            <li>
              <span class="title">{{ r.bookTitle }}</span>
              <span class="status">
                <span class="badge" [class.warn]="r.status === 'Pending'" [class.ok]="r.status === 'Approved'" [class.danger]="r.status === 'Rejected'">{{ r.status }}</span>
              </span>
              <small class="req-note muted">{{ r.rejectionReason ? 'Reason: ' + r.rejectionReason : '' }}</small>
              <small class="when muted">{{ r.requestedAt | date: 'medium' }}</small>
            </li>
          }
        </ul>
      </section>
    }

    <section class="panel">
      <h2>Borrowed books</h2>
      @if (pager.error(); as e) {
        <p class="alert error" role="alert">{{ e }}</p>
      }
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
            @for (l of pager.items(); track l.id) {
              <tr>
                <td>{{ l.bookTitle }}</td>
                <td class="muted">{{ l.loanDate | date: 'mediumDate' }}</td>
                <td class="muted">{{ l.dueDate | date: 'mediumDate' }}</td>
                <td class="muted">{{ l.returnDate ? (l.returnDate | date: 'mediumDate') : '—' }}</td>
                <td>
                  <span class="badge" [class.danger]="isLate(l)" [class.ok]="l.status === 'Returned'" [class.info]="!isLate(l) && l.status !== 'Returned'">{{ isLate(l) ? 'Overdue' : l.status }}</span>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="state-cell">
                  @if (pager.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">You have no loans yet.</span> }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager-bar [pager]="pager" />
    </section>
  `,
})
export class MemberLoans {
  private readonly api = inject(AdminApi);
  protected readonly pager = new Pager<Loan>(this.api, 'loans');
  protected readonly requests = signal<BorrowRequest[]>([]);

  constructor() {
    this.pager.load();
    this.api
      .list<BorrowRequest>('borrowrequests', 1, 10)
      .subscribe({ next: (r) => this.requests.set(r.data), error: () => undefined });
  }

  protected isLate(l: Loan): boolean {
    return !l.returnDate && new Date(l.dueDate).getTime() < Date.now();
  }
}
