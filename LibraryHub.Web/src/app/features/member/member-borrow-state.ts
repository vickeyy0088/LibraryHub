import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';
import { BorrowRequest, Loan } from '../../core/models/library.models';
import { ToastService } from '../../shared/toast';
import { AdminApi } from '../admin/admin-api';

const POLL_MS = 30_000;

export type BookStatus = 'pending' | 'loaned' | null;

/** The signed-in member's borrow requests and loans, kept fresh so every page agrees on what is requested. */
@Injectable({ providedIn: 'root' })
export class MemberBorrowState {
  private readonly api = inject(AdminApi);
  private readonly toast = inject(ToastService);

  readonly requests = signal<BorrowRequest[]>([]);
  readonly loans = signal<Loan[]>([]);
  /** Bumps whenever a librarian decides on one of this member's requests. */
  readonly decisions = signal(0);

  readonly pendingRequests = computed(() => this.requests().filter((r) => r.status === 'Pending'));
  readonly pendingCount = computed(() => this.pendingRequests().length);
  private readonly pendingBookIds = computed(() => new Set(this.pendingRequests().map((r) => r.bookId)));
  private readonly loanedBookIds = computed(
    () => new Set(this.loans().filter((l) => !l.returnDate).map((l) => l.bookId)),
  );

  private knownPending = new Map<number, string>();
  private firstLoad = true;

  statusOf(bookId: number): BookStatus {
    if (this.loanedBookIds().has(bookId)) return 'loaned';
    if (this.pendingBookIds().has(bookId)) return 'pending';
    return null;
  }

  /** Forget the previous user's data (the service outlives a sign-out). */
  reset(): void {
    this.requests.set([]);
    this.loans.set([]);
    this.knownPending = new Map();
    this.firstLoad = true;
  }

  poll(destroyRef: DestroyRef): void {
    timer(0, POLL_MS).pipe(takeUntilDestroyed(destroyRef)).subscribe(() => this.refresh());
  }

  refresh(): void {
    this.api.list<BorrowRequest>('borrowrequests', 1, 50).subscribe({
      next: (r) => this.applyRequests(r.data),
      error: () => undefined,
    });
    this.api.list<Loan>('loans', 1, 100).subscribe({
      next: (r) => this.loans.set(r.data),
      error: () => undefined,
    });
  }

  private applyRequests(data: BorrowRequest[]): void {
    let decided = false;

    if (!this.firstLoad) {
      for (const r of data) {
        if (r.status === 'Pending' || !this.knownPending.has(r.id)) continue;
        decided = true;
        if (r.status === 'Approved') this.toast.success(`Your request for "${r.bookTitle}" was approved. It is now on loan.`);
        else this.toast.info(`Your request for "${r.bookTitle}" was rejected${r.rejectionReason ? ': ' + r.rejectionReason : '.'}`);
      }
    }

    this.knownPending = new Map(data.filter((r) => r.status === 'Pending').map((r) => [r.id, r.bookTitle]));
    this.firstLoad = false;
    this.requests.set(data);
    if (decided) this.decisions.update((n) => n + 1);
  }
}
