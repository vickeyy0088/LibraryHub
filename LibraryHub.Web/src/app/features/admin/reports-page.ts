import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MemberActivity, PopularBook } from '../../core/models/library.models';
import { AdminApi, Pager } from './admin-api';
import { PagerBar } from './pager-bar';

@Component({
  selector: 'app-reports-page',
  imports: [PagerBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Reports</h1>
        <p class="muted">What members are borrowing and who is late.</p>
      </div>
    </header>

    <section class="panel">
      <h2>Popular books</h2>
      @if (popular.error(); as e) {
        <p class="alert error">{{ e }}</p>
      }
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Title</th><th>ISBN</th><th>Copies</th><th>Times borrowed</th></tr>
          </thead>
          <tbody>
            @for (b of popular.items(); track b.bookId) {
              <tr>
                <td>{{ b.title }}</td>
                <td class="muted">{{ b.isbn }}</td>
                <td>{{ b.totalCopies }}</td>
                <td><strong>{{ b.borrowCount }}</strong></td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="state-cell">@if (popular.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">No data yet.</span> }</td></tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager-bar [pager]="popular" />
    </section>

    <section class="panel">
      <h2>Member activity</h2>
      @if (activity.error(); as e) {
        <p class="alert error">{{ e }}</p>
      }
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Membership #</th><th>Loans</th><th>Overdue</th></tr>
          </thead>
          <tbody>
            @for (m of activity.items(); track m.memberId) {
              <tr>
                <td>{{ m.membershipNumber }}</td>
                <td>{{ m.loanCount }}</td>
                <td><span class="badge" [class.warn]="m.overdueCount > 0">{{ m.overdueCount }}</span></td>
              </tr>
            } @empty {
              <tr><td colspan="3" class="state-cell">@if (activity.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">No data yet.</span> }</td></tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager-bar [pager]="activity" />
    </section>
  `,
})
export class ReportsPage {
  private readonly api = inject(AdminApi);
  protected readonly popular = new Pager<PopularBook>(this.api, 'reports/popular-books', 5);
  protected readonly activity = new Pager<MemberActivity>(this.api, 'reports/member-activity', 5);

  constructor() {
    this.popular.load();
    this.activity.load();
  }
}
