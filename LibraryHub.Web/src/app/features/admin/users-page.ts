import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { errorMessage } from '../../core/auth/api-error';
import { AuthService } from '../../core/auth/auth.service';
import { roleLabel } from '../../core/auth/membership.service';
import { ManagedUser, Member } from '../../core/models/library.models';
import { ConfirmService } from '../../shared/confirm';
import { ToastService } from '../../shared/toast';
import { AdminApi, Pager } from './admin-api';
import { PagerBar } from './pager-bar';

const ROLES = ['Admin', 'Librarian', 'Member'] as const;

@Component({
  selector: 'app-users-page',
  imports: [PagerBar],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>Users &amp; roles</h1>
        <p class="muted">See every account and control who can do what.</p>
      </div>
    </header>
    @if (error(); as e) {
      <p class="alert error" role="alert">{{ e }}</p>
    }

    <section class="panel">
      <input
        class="search"
        type="search"
        placeholder="Search users, press Enter…"
        aria-label="Search users"
        (keyup.enter)="pager.find(q.value)"
        #q
      />
      @if (pager.error(); as e) {
        <p class="alert error">{{ e }}</p>
      }
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('fullName')" (click)="pager.sortBy('fullName')" (keydown.enter)="pager.sortBy('fullName')">Name</th>
              <th class="sortable" tabindex="0" scope="col" [attr.aria-sort]="pager.ariaSort('email')" (click)="pager.sortBy('email')" (keydown.enter)="pager.sortBy('email')">Email</th>
              <th>Roles</th>
              <th class="actions-col">Toggle role</th>
            </tr>
          </thead>
          <tbody>
            @for (u of pager.items(); track u.id) {
              <tr>
                <td>{{ u.fullName }}</td>
                <td class="muted">{{ u.email }}</td>
                <td>
                  @for (r of u.roles; track r) {
                    <span class="badge">{{ label(u.id, r) }}</span>
                  } @empty {
                    <span class="muted">none</span>
                  }
                </td>
                <td class="actions-col">
                  @for (r of roles; track r) {
                    <button
                      type="button"
                      class="chip"
                      [class.on]="u.roles.includes(r)"
                      [disabled]="isLocked(u, r) || busy() === u.id + r"
                      (click)="toggle(u, r)"
                      [attr.aria-pressed]="u.roles.includes(r)"
                    >
                      {{ r }}
                    </button>
                  }
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="4" class="state-cell">@if (pager.loading()) { <span class="skeleton-row" aria-label="Loading"></span> } @else { <span class="empty-state">No users found.</span> }</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager-bar [pager]="pager" />
    </section>
  `,
})
export class UsersPage {
  private readonly api = inject(AdminApi);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly dialog = inject(ConfirmService);
  protected readonly pager = new Pager<ManagedUser>(this.api, 'users');
  protected readonly roles = ROLES;
  private readonly memberIds = signal<ReadonlySet<string> | null>(null);
  protected readonly busy = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    this.pager.load();
    this.api.list<Member>('members', 1, 100).subscribe({
      next: (r) => this.memberIds.set(new Set(r.data.map((m) => m.applicationUserId))),
      error: () => undefined,
    });
  }

  protected label(userId: string, role: string): string {
    return roleLabel(role, this.memberIds()?.has(userId) ?? null);
  }

  // Only the library administrator is sent other admins, so their Admin chip is the one that can be switched off
  protected isLocked(user: ManagedUser, role: string): boolean {
    if (!user.roles.includes('Admin')) return false;
    return role !== 'Admin' || user.email === this.auth.user()?.email;
  }

  protected toggle(user: ManagedUser, role: string): void {
    const has = user.roles.includes(role);
    if (has) {
      this.dialog.ask(`Remove ${role} from ${user.fullName}?`, () => this.applyRole(user, role, true), {
        confirmLabel: 'Remove',
      });
      return;
    }
    this.applyRole(user, role, false);
  }

  private applyRole(user: ManagedUser, role: string, has: boolean): void {
    this.busy.set(user.id + role);
    this.error.set(null);
    const request = has
      ? this.api.remove(`users/${user.id}/roles`, role)
      : this.api.post(`users/${user.id}/roles`, { role });
    request.subscribe({
      next: () => {
        this.busy.set(null);
        this.toast.success(`${role} ${has ? 'removed from' : 'assigned to'} ${user.fullName}.`);
        this.pager.load();
    this.api.list<Member>('members', 1, 100).subscribe({
      next: (r) => this.memberIds.set(new Set(r.data.map((m) => m.applicationUserId))),
      error: () => undefined,
    });
      },
      error: (e: unknown) => {
        this.busy.set(null);
        this.error.set(errorMessage(e));
      },
    });
  }
}
