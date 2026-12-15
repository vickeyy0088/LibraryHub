import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, Injectable, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { timer } from 'rxjs';
import { errorMessage } from '../../core/auth/api-error';
import { BorrowRequest } from '../../core/models/library.models';
import { ToastService } from '../../shared/toast';
import { AdminApi, Pager } from '../admin/admin-api';
import { PagerBar } from '../admin/pager-bar';

const POLL_MS = 15_000;
const DEFAULT_DUE_DAYS = 14;
const MAX_DUE_DAYS = 59;

function isoDay(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Tracks how many borrow requests wait for a librarian and announces new ones with a toast. */
@Injectable({ providedIn: 'root' })
export class BorrowRequestsState {
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);
  readonly pendingCount = signal(0);

  private known = new Set<number>();
  private firstLoad = true;

  refresh(): void {
    this.api.list<BorrowRequest>('borrowrequests', 1, 20, 'Pending').subscribe({
      next: (r) => {
        this.pendingCount.set(r.totalCount);
        const fresh = r.data.filter((x) => !this.known.has(x.id));
        if (!this.firstLoad && fresh.length === 1) {
          this.toast.info(`${fresh[0].memberName} requested "${fresh[0].bookTitle}".`);
        } else if (!this.firstLoad && fresh.length > 1) {
          this.toast.info(`${fresh.length} new borrow requests are waiting for you.`);
        }
        this.known = new Set(r.data.map((x) => x.id));
        this.firstLoad = false;
      },
      error: () => undefined,
    });
  }

  /** Refreshes now and then every 15 seconds until the caller is destroyed. */
  poll(destroyRef: DestroyRef): void {
    this.known = new Set();
    this.firstLoad = true;
    timer(0, POLL_MS).pipe(takeUntilDestroyed(destroyRef)).subscribe(() => this.refresh());
  }
}

type Action = { id: number; mode: 'approve' | 'reject' };

@Component({
  selector: 'app-borrow-requests',
  imports: [DatePipe, RouterLink, PagerBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="panel">
      <div class="toolbar">
        <h2>
          Borrow requests
          @if (state.pendingCount() > 0) {
            <span class="badge warn">{{ state.pendingCount() }} pending</span>
          }
        </h2>
        @if (!compact()) {
          <div class="tabs" role="tablist">
            <button type="button" role="tab" [class.on]="filter() === 'Pending'" (click)="setFilter('Pending')">Pending</button>
            <button type="button" role="tab" [class.on]="filter() === ''" (click)="setFilter('')">All</button>
          </div>
        }
      </div>

      @if (pager.error(); as e) {
        <p class="alert error" role="alert">{{ e }}</p>
      }

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Book</th>
              <th>Member</th>
              <th>Requested</th>
              <th>Status</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (r of rows(); track r.id) {
              <tr>
                <td>{{ r.bookTitle }}</td>
                <td>{{ r.membershipNumber }} · {{ r.memberName }}</td>
                <td class="muted">{{ r.requestedAt | date: 'medium' }}</td>
                <td>
                  <span class="badge" [class.warn]="r.status === 'Pending'" [class.ok]="r.status === 'Approved'" [class.danger]="r.status === 'Rejected'">{{ r.status }}</span>
                  @if (r.rejectionReason) {
                    <small class="muted reason">{{ r.rejectionReason }}</small>
                  }
                </td>
                <td class="actions-col">
                  @if (r.status === 'Pending') {
                    <button type="button" class="approve" [disabled]="busy()" (click)="open(r, 'approve')">Approve</button>
                    <button type="button" class="reject" [disabled]="busy()" (click)="open(r, 'reject')">Reject</button>
                  }
                </td>
              </tr>
              @if (acting()?.id === r.id) {
                <tr class="action-row">
                  <td colspan="5">
                    @if (acting()?.mode === 'approve') {
                      <div class="inline-form">
                        <label for="due-{{ r.id }}">Due date</label>
                        <input id="due-{{ r.id }}" type="date" [min]="minDue" [max]="maxDue" [value]="dueDate()" (input)="dueDate.set($any($event.target).value)" />
                        <button type="button" class="approve" [disabled]="busy() || !dueDate()" (click)="confirm(r)">
                          {{ busy() ? 'Approving…' : 'Confirm approval' }}
                        </button>
                        <button type="button" class="ghost sm" (click)="acting.set(null)">Cancel</button>
                      </div>
                    } @else {
                      <div class="inline-form">
                        <label for="reason-{{ r.id }}">Reason (optional, shown to the member)</label>
                        <input id="reason-{{ r.id }}" type="text" maxlength="300" placeholder="e.g. Reserved for a class" [value]="reason()" (input)="reason.set($any($event.target).value)" />
                        <button type="button" class="reject solid" [disabled]="busy()" (click)="confirm(r)">
                          {{ busy() ? 'Rejecting…' : 'Confirm rejection' }}
                        </button>
                        <button type="button" class="ghost sm" (click)="acting.set(null)">Cancel</button>
                      </div>
                    }
                  </td>
                </tr>
              }
            } @empty {
              <tr>
                <td colspan="5" class="state-cell">@if (pager.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">No borrow requests waiting. You are all caught up.</span> }</td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (compact()) {
        @if (pager.total() > rows().length) {
          <p class="more"><a routerLink="/librarian/requests">View all {{ pager.total() }} pending requests</a></p>
        }
      } @else {
        <app-pager-bar [pager]="pager" />
      }
    </section>
  `,
})
export class BorrowRequests {
  /** Dashboard mode: first few pending requests, no tabs, link to the full page. */
  readonly compact = input(false);

  protected readonly state = inject(BorrowRequestsState);
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);

  protected readonly pager = new Pager<BorrowRequest>(this.api, 'borrowrequests', 10);
  protected readonly filter = signal<'Pending' | ''>('Pending');
  protected readonly acting = signal<Action | null>(null);
  protected readonly busy = signal(false);
  protected readonly dueDate = signal(isoDay(DEFAULT_DUE_DAYS));
  protected readonly reason = signal('');
  protected readonly minDue = isoDay(1);
  protected readonly maxDue = isoDay(MAX_DUE_DAYS);

  constructor() {
    this.pager.search.set('Pending');
    timer(0, POLL_MS)
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => {
        if (!this.acting()) this.pager.load();
      });
  }

  protected rows(): BorrowRequest[] {
    return this.compact() ? this.pager.items().slice(0, 5) : this.pager.items();
  }

  protected setFilter(value: 'Pending' | ''): void {
    this.filter.set(value);
    this.acting.set(null);
    this.pager.find(value);
  }

  protected open(r: BorrowRequest, mode: Action['mode']): void {
    this.dueDate.set(isoDay(DEFAULT_DUE_DAYS));
    this.reason.set('');
    this.acting.set({ id: r.id, mode });
  }

  protected confirm(r: BorrowRequest): void {
    const mode = this.acting()?.mode;
    if (!mode) return;

    // End of the chosen day, local time, so "due 20 Dec" means the whole of 20 Dec
    const body =
      mode === 'approve'
        ? { dueDate: new Date(`${this.dueDate()}T23:59:00`).toISOString() }
        : { reason: this.reason().trim() || null };

    this.busy.set(true);
    this.api.putBody(`borrowrequests/${r.id}/${mode === 'approve' ? 'approve' : 'reject'}`, body).subscribe({
      next: () => {
        this.busy.set(false);
        this.acting.set(null);
        this.toast.success(
          mode === 'approve'
            ? `Approved. "${r.bookTitle}" is now on loan to ${r.memberName}.`
            : `Rejected the request for "${r.bookTitle}".`,
        );
        this.pager.load();
        this.state.refresh();
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.acting.set(null);
        this.toast.error(errorMessage(e));
        this.pager.load();
        this.state.refresh();
      },
    });
  }
}

@Component({
  selector: 'app-borrow-requests-page',
  imports: [BorrowRequests],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Borrow requests</h1>
        <p class="muted">Approve a request to issue the loan, or reject it with an optional reason.</p>
      </div>
    </header>
    <app-borrow-requests />
  `,
})
export class BorrowRequestsPage {}
