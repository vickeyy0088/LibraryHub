import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { errorMessage } from '../../core/auth/api-error';
import { Book, Loan, Member } from '../../core/models/library.models';
import { ConfirmService } from '../../shared/confirm';
import { ToastService } from '../../shared/toast';
import { AdminApi, Pager } from './admin-api';
import { PagerBar } from './pager-bar';

@Component({
  selector: 'app-loans-page',
  imports: [ReactiveFormsModule, PagerBar, DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Loans</h1>
        <p class="muted">Issue books to members and record returns.</p>
      </div>
      <button type="button" class="primary" (click)="startCreate()">+ Issue loan</button>
    </header>
    @if (error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }

    @if (formOpen()) {
      <form class="panel form-grid" [formGroup]="form" (ngSubmit)="save()" novalidate>
        <h2 class="span-2">Issue a loan</h2>
        <div>
          <label for="bookId">Book</label>
          <select id="bookId" formControlName="bookId">
            <option [ngValue]="0" disabled>Select a book…</option>
            @for (b of books(); track b.id) {
              <option [ngValue]="b.id" [disabled]="b.availableCopies === 0">
                {{ b.title }} ({{ b.availableCopies }} available)
              </option>
            }
          </select>
        </div>
        <div>
          <label for="memberId">Member</label>
          <select id="memberId" formControlName="memberId">
            <option [ngValue]="0" disabled>Select a member…</option>
            @for (m of members(); track m.id) {
              <option [ngValue]="m.id" [disabled]="!m.isActive">
                {{ m.membershipNumber }} · {{ m.fullName || m.email }}
              </option>
            }
          </select>
        </div>
        <div>
          <label for="dueDate">Due date</label>
          <input id="dueDate" type="date" formControlName="dueDate" [min]="today" />
        </div>
        <div class="form-actions span-2">
          <button type="submit" class="primary" [disabled]="saving()">
            {{ saving() ? 'Saving…' : 'Issue loan' }}
          </button>
          <button type="button" class="ghost" (click)="formOpen.set(false)">Cancel</button>
        </div>
      </form>
    }

    <section class="panel">
      <div class="toolbar">
        <div class="tabs" role="tablist">
          <button type="button" role="tab" [class.on]="!overdueOnly()" (click)="setOverdue(false)">All loans</button>
          <button type="button" role="tab" [class.on]="overdueOnly()" (click)="setOverdue(true)">Overdue</button>
        </div>
      </div>
      @if (pager.error(); as e) {
        <p class="alert error">{{ e }}</p>
      }
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('id')" (click)="pager.sortBy('id')" (keydown.enter)="pager.sortBy('id')">ID</th>
              <th>Book</th>
              <th>Member</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('loanDate')" (click)="pager.sortBy('loanDate')" (keydown.enter)="pager.sortBy('loanDate')">Loaned</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('dueDate')" (click)="pager.sortBy('dueDate')" (keydown.enter)="pager.sortBy('dueDate')">Due</th>
              <th>Returned</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('status')" (click)="pager.sortBy('status')" (keydown.enter)="pager.sortBy('status')">Status</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (l of rows(); track l.id) {
              <tr>
                <td>{{ l.id }}</td>
                <td>{{ l.bookTitle || bookTitle(l.bookId) }}</td>
                <td>{{ memberLabel(l.memberId) }}</td>
                <td class="muted">{{ l.loanDate | date: 'mediumDate' }}</td>
                <td class="muted">{{ l.dueDate | date: 'mediumDate' }}</td>
                <td class="muted">{{ l.returnDate ? (l.returnDate | date: 'mediumDate') : '—' }}</td>
                <td><span class="badge" [class.ok]="l.status === 'Returned'" [class.info]="l.status !== 'Returned'">{{ l.status }}</span></td>
                <td class="actions-col">
                  @if (!l.returnDate) {
                    <button type="button" class="link" (click)="markReturned(l)">Mark returned</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="8" class="state-cell">@if (pager.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">No loans found.</span> }</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      @if (!overdueOnly()) {
        <app-pager-bar [pager]="pager" />
      }
    </section>
  `,
})
export class LoansPage {
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(ConfirmService);
  protected readonly pager = new Pager<Loan>(this.api, 'loans');
  protected readonly overdue = signal<Loan[]>([]);
  protected readonly overdueOnly = signal(false);
  protected readonly books = signal<Book[]>([]);
  protected readonly members = signal<Member[]>([]);
  protected readonly formOpen = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly today = new Date().toISOString().slice(0, 10);

  protected readonly form = inject(NonNullableFormBuilder).group({
    bookId: [0, [Validators.min(1)]],
    memberId: [0, [Validators.min(1)]],
    dueDate: ['', [Validators.required]],
  });

  constructor() {
    this.pager.load();
    this.api.list<Book>('books', 1, 100).subscribe({ next: (r) => this.books.set(r.data) });
    this.api.list<Member>('members', 1, 100).subscribe({ next: (r) => this.members.set(r.data) });
  }

  protected rows(): Loan[] {
    return this.overdueOnly() ? this.overdue() : this.pager.items();
  }

  protected bookTitle(id: number): string {
    return this.books().find((b) => b.id === id)?.title ?? `Book #${id}`;
  }

  protected memberLabel(id: number): string {
    const m = this.members().find((x) => x.id === id);
    return m ? `${m.membershipNumber} · ${m.fullName ?? m.email ?? ''}` : `Member #${id}`;
  }

  protected setOverdue(value: boolean): void {
    this.overdueOnly.set(value);
    this.refresh();
  }

  private refresh(): void {
    if (this.overdueOnly()) {
      this.api.getList<Loan>('loans/overdue').subscribe({
        next: (rows) => this.overdue.set(rows),
        error: (e: unknown) => this.error.set(errorMessage(e)),
      });
    } else {
      this.pager.load();
    }
  }

  protected startCreate(): void {
    this.form.reset({ bookId: 0, memberId: 0, dueDate: '' });
    this.formOpen.set(true);
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Choose a book, a member and a due date.');
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.api.create<Loan>('loans', { ...v, dueDate: new Date(v.dueDate).toISOString() }).subscribe({
      next: () => {
        this.saving.set(false);
        this.formOpen.set(false);
        this.toast.success('Loan issued.');
        this.refresh();
        this.api.list<Book>('books', 1, 100).subscribe({ next: (r) => this.books.set(r.data) });
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(errorMessage(e));
      },
    });
  }

  protected markReturned(l: Loan): void {
    this.error.set(null);
    this.api.put(`loans/${l.id}/return`).subscribe({
      next: () => {
        this.toast.success('Book returned.');
        this.refresh();
      },
      error: (e: unknown) => this.error.set(errorMessage(e)),
    });
  }
}
