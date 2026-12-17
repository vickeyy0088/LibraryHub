import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, Injectable, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';
import { errorMessage } from '../../core/auth/api-error';
import { MembershipRequest } from '../../core/models/library.models';
import { ToastService } from '../../shared/toast';
import { AdminApi, Pager } from '../admin/admin-api';
import { PagerBar } from '../admin/pager-bar';

const POLL_MS = 15_000;

/** Tracks how many membership requests wait for staff and announces new ones with a toast. */
@Injectable({ providedIn: 'root' })
export class MembershipRequestsState {
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);
  readonly pendingCount = signal(0);

  private known = new Set<number>();
  private firstLoad = true;

  refresh(): void {
    this.api.list<MembershipRequest>('membershiprequests', 1, 20, 'Pending').subscribe({
      next: (r) => {
        this.pendingCount.set(r.totalCount);
        const fresh = r.data.filter((x) => !this.known.has(x.id));
        if (!this.firstLoad && fresh.length === 1) {
          this.toast.info(`${fresh[0].fullName || fresh[0].email} asked to become a member.`);
        } else if (!this.firstLoad && fresh.length > 1) {
          this.toast.info(`${fresh.length} new membership requests are waiting for you.`);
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

@Component({
  selector: 'app-membership-requests',
  imports: [DatePipe, PagerBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `

    <section class="panel">
      <div class="toolbar">
        <h2>
          Requests
          @if (state.pendingCount() > 0) {
            <span class="badge warn">{{ state.pendingCount() }} pending</span>
          }
        </h2>
        <div class="tabs" role="tablist">
          <button type="button" role="tab" [class.on]="filter() === 'Pending'" (click)="setFilter('Pending')">Pending</button>
          <button type="button" role="tab" [class.on]="filter() === ''" (click)="setFilter('')">All</button>
        </div>
      </div>

      @if (pager.error(); as e) {
        <p class="alert error" role="alert">{{ e }}</p>
      }

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Email</th>
              <th>Requested</th>
              <th>Status</th>
              <th class="actions-col">Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (r of pager.items(); track r.id) {
              <tr>
                <td>{{ r.fullName || '—' }}</td>
                <td class="muted">{{ r.email || '—' }}</td>
                <td class="muted">{{ r.requestedAt | date: 'medium' }}</td>
                <td>
                  <span class="badge" [class.warn]="r.status === 'Pending'" [class.ok]="r.status === 'Approved'" [class.danger]="r.status === 'Rejected'">{{ r.status }}</span>
                  @if (r.rejectionReason) {
                    <small class="muted reason">{{ r.rejectionReason }}</small>
                  }
                </td>
                <td class="actions-col">
                  @if (r.status === 'Pending') {
                    <button type="button" class="approve" [disabled]="busy()" (click)="approve(r)">Approve</button>
                    <button type="button" class="reject" [disabled]="busy()" (click)="startReject(r)">Reject</button>
                  }
                </td>
              </tr>
              @if (rejecting() === r.id) {
                <tr class="action-row">
                  <td colspan="5">
                    <div class="inline-form">
                      <label for="reason-{{ r.id }}">Reason (optional, shown to the user)</label>
                      <input id="reason-{{ r.id }}" type="text" maxlength="300" [value]="reason()" (input)="reason.set($any($event.target).value)" />
                      <button type="button" class="reject solid" [disabled]="busy()" (click)="confirmReject(r)">
                        {{ busy() ? 'Rejecting…' : 'Confirm rejection' }}
                      </button>
                      <button type="button" class="ghost sm" (click)="rejecting.set(null)">Cancel</button>
                    </div>
                  </td>
                </tr>
              }
            } @empty {
              <tr>
                <td colspan="5" class="state-cell">@if (pager.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">No membership requests waiting. You are all caught up.</span> }</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager-bar [pager]="pager" />
    </section>
  `,
})
export class MembershipRequests {
  /** Fires after a request is approved or rejected, so a host page can refresh its own lists. */
  readonly decided = output<void>();

  protected readonly state = inject(MembershipRequestsState);
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);

  protected readonly pager = new Pager<MembershipRequest>(this.api, 'membershiprequests', 10);
  protected readonly filter = signal<'Pending' | ''>('Pending');
  protected readonly rejecting = signal<number | null>(null);
  protected readonly busy = signal(false);
  protected readonly reason = signal('');

  constructor() {
    this.pager.search.set('Pending');
    timer(0, POLL_MS)
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => {
        if (this.rejecting() === null) this.pager.load();
      });
  }

  protected setFilter(value: 'Pending' | ''): void {
    this.filter.set(value);
    this.rejecting.set(null);
    this.pager.find(value);
  }

  protected approve(r: MembershipRequest): void {
    this.decide(r, 'approve', {}, `${r.fullName || r.email} is now a member.`);
  }

  protected startReject(r: MembershipRequest): void {
    this.reason.set('');
    this.rejecting.set(r.id);
  }

  protected confirmReject(r: MembershipRequest): void {
    this.decide(r, 'reject', { reason: this.reason().trim() || null }, 'Request rejected.');
  }

  private decide(r: MembershipRequest, action: 'approve' | 'reject', body: unknown, success: string): void {
    this.busy.set(true);
    this.api.putBody(`membershiprequests/${r.id}/${action}`, body).subscribe({
      next: () => {
        this.busy.set(false);
        this.rejecting.set(null);
        this.toast.success(success);
        this.decided.emit();
        this.pager.load();
        this.state.refresh();
      },
      error: (e: unknown) => {
        this.busy.set(false);
        this.rejecting.set(null);
        this.toast.error(errorMessage(e));
        this.pager.load();
        this.state.refresh();
      },
    });
  }
}
