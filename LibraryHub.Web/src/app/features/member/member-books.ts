import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Book } from '../../core/models/library.models';
import { AdminApi, Pager } from '../admin/admin-api';
import { PagerBar } from '../admin/pager-bar';

@Component({
  selector: 'app-member-books',
  imports: [PagerBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Browse books</h1>
        <p class="muted">Find something to read. Ask a librarian at the desk to borrow a copy.</p>
      </div>
    </header>

    <input
      class="search"
      type="search"
      placeholder="Search by title or ISBN, press Enter…"
      aria-label="Search books"
      (keyup.enter)="pager.find(q.value)"
      #q
    />

    @if (pager.error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }

    <div class="book-grid">
      @for (b of pager.items(); track b.id) {
        <article class="book-card">
          <h3>
            <a [routerLink]="[b.id]">{{ b.title }}</a>
          </h3>
          <p class="muted">{{ b.authorName }}</p>
          <p>
            <span class="badge">{{ b.categoryName }}</span>
          </p>
          <p class="avail" [class.out]="b.availableCopies === 0">
            {{ b.availableCopies > 0 ? b.availableCopies + ' of ' + b.totalCopies + ' available' : 'All copies on loan' }}
          </p>
          <small class="muted">ISBN {{ b.isbn }}</small>
        </article>
      } @empty {
        <p class="muted">{{ pager.loading() ? 'Loading…' : 'No books found.' }}</p>
      }
    </div>

    <app-pager-bar [pager]="pager" />
  `,
})
export class MemberBooks {
  protected readonly pager = new Pager<Book>(inject(AdminApi), 'books', 12);

  constructor() {
    this.pager.load();
  }
}
