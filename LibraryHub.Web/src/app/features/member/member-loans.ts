import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Book, Loan } from '../../core/models/library.models';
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

    <section class="panel">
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
                <td>{{ bookTitle(l.bookId) }}</td>
                <td class="muted">{{ l.loanDate | date: 'mediumDate' }}</td>
                <td class="muted">{{ l.dueDate | date: 'mediumDate' }}</td>
                <td class="muted">{{ l.returnDate ? (l.returnDate | date: 'mediumDate') : '—' }}</td>
                <td>
                  <span class="badge" [class.warn]="isLate(l)">{{ isLate(l) ? 'Overdue' : l.status }}</span>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="muted">
                  {{ pager.loading() ? 'Loading…' : 'You have no loans yet.' }}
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
  private readonly books = signal<Book[]>([]);

  constructor() {
    this.pager.load();
    this.api.list<Book>('books', 1, 100).subscribe({ next: (r) => this.books.set(r.data), error: () => undefined });
  }

  protected bookTitle(id: number): string {
    return this.books().find((b) => b.id === id)?.title ?? `Book #${id}`;
  }

  protected isLate(l: Loan): boolean {
    return !l.returnDate && new Date(l.dueDate).getTime() < Date.now();
  }
}
