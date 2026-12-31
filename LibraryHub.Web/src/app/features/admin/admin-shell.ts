import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { MembershipService, roleLabel } from '../../core/auth/membership.service';
import { MembershipRequestsState } from '../membership/membership-requests';
import { BorrowRequestsState } from '../borrow/borrow-requests';
import { MemberBorrowState } from '../member/member-borrow-state';
import { HealthDot } from '../../shared/health';
import { BackButton } from '../../shared/back-button';
import { ThemeToggle } from '../../shared/theme';

const POLL_MS = 15_000;

const NAV_ICONS: Record<string, string> = {
  Overview: 'M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  Books: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M9 7h6',
  'Browse books': 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19V5M9 7h6',
  Authors: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  Categories: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  Members: 'M16 11a3 3 0 1 0 0-6M8 11a3 3 0 1 0 0-6M2 20a6 6 0 0 1 12 0M14 14a6 6 0 0 1 8 6',
  'Borrow requests': 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9',
  Loans: 'M7 7h10l-3-3M17 17H7l3 3M7 7v4M17 17v-4',
  'My loans': 'M7 7h10l-3-3M17 17H7l3 3M7 7v4M17 17v-4',
  'Users & roles': 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  Reports: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  'My profile': 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  'My account': 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7 7 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2z',
};

@Component({
  selector: 'app-admin-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, BackButton, HealthDot, ThemeToggle],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="admin">
      <aside class="admin-side" [class.open]="menuOpen()">
        <div class="side-top">
          <a class="brand" routerLink="/" aria-label="LibraryHub home">
            <span class="brand-mark" aria-hidden="true">L</span>
            <span>Library<span class="brand-hub">Hub</span></span>
          </a>
          <button
            type="button"
            class="menu-btn"
            [attr.aria-expanded]="menuOpen()"
            aria-controls="admin-nav"
            (click)="menuOpen.set(!menuOpen())"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
            Menu
          </button>
        </div>
        <nav id="admin-nav" aria-label="Admin" (click)="menuOpen.set(false)">
          @for (item of nav; track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: item.path === base }"
              ><span class="nav-label">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path [attr.d]="icon(item.label)" />
                </svg>
                {{ item.label }}
              </span>
              @if (item.badge === 'borrow' && requests.pendingCount() > 0) {
                <span class="badge warn" aria-label="pending requests">{{ requests.pendingCount() }}</span>
              }
              @if (item.badge === 'membership' && membershipRequests.pendingCount() > 0) {
                <span class="badge warn" aria-label="pending membership requests">{{ membershipRequests.pendingCount() }}</span>
              }</a
            >
          }
        </nav>
        @if (!isMember) {
          <a class="health-link" [routerLink]="base + '/health'" aria-label="System health">
            <app-health-dot />
          </a>
        }
        <div class="admin-me">
          @if (auth.user(); as user) {
            <strong>{{ user.fullName }}</strong>
            <small>{{ user.email }}</small>
            @if (isMember) {
              <span class="badge info">{{ memberLabel() }}</span>
            }
          }
          <div class="form-actions">
            <button type="button" class="ghost sm" (click)="auth.logout()">Sign out</button>
            <app-theme-toggle />
          </div>
        </div>
      </aside>
      <main class="admin-main">
        <div class="shell-bar">
          <app-back-button [fallback]="base" />
          <a class="home-btn inline" routerLink="/">
            <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
              <path d="M3 9.5 10 3l7 6.5V17h-4.5v-5h-5v5H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
            </svg>
            Home
          </a>
        </div>
        <router-outlet />
      </main>
    </div>
  `,
})
export class AdminShell {
  protected readonly menuOpen = signal(false);

  protected icon(label: string): string {
    return NAV_ICONS[label] ?? NAV_ICONS['Overview'];
  }

  protected readonly auth = inject(AuthService);
  protected readonly requests = inject(BorrowRequestsState);
  private readonly memberState = inject(MemberBorrowState);
  private readonly membership = inject(MembershipService);
  protected readonly membershipRequests = inject(MembershipRequestsState);
  protected readonly memberLabel = computed(() => roleLabel('Member', this.membership.hasMembership()));

  constructor() {
    this.auth.loadCurrentUser().subscribe({ error: () => undefined });
    const destroyRef = inject(DestroyRef);
    if (this.base === '/librarian') this.requests.poll(destroyRef);
    if (!this.isMember) this.membershipRequests.poll(destroyRef);
    if (this.isMember) {
      this.membership.reset();
      this.membership.refresh();
      timer(POLL_MS, POLL_MS)
        .pipe(takeUntilDestroyed(destroyRef))
        .subscribe(() => this.membership.hasMembership() !== true && this.membership.refresh());
      this.memberState.reset();
      this.memberState.poll(destroyRef);
    }
  }

  protected readonly isMember = inject(ActivatedRoute).snapshot.data['base'] === '/member';
  protected readonly base = inject(ActivatedRoute).snapshot.data['base'] as string;

  protected readonly nav: { path: string; label: string; badge?: 'borrow' | 'membership' }[] =
    this.base === '/member'
      ? [
          { path: this.base, label: 'Overview' },
          { path: `${this.base}/books`, label: 'Browse books' },
          { path: `${this.base}/loans`, label: 'My loans' },
          { path: `${this.base}/profile`, label: 'My profile' },
          { path: `${this.base}/account`, label: 'My account' },
        ]
      : [
          { path: this.base, label: 'Overview' },
          { path: `${this.base}/books`, label: 'Books' },
          { path: `${this.base}/authors`, label: 'Authors' },
          { path: `${this.base}/categories`, label: 'Categories' },
          { path: `${this.base}/members`, label: 'Members', badge: 'membership' as const },
          ...(this.base === '/librarian'
            ? [{ path: `${this.base}/requests`, label: 'Borrow requests', badge: 'borrow' as const }]
            : []),
          { path: `${this.base}/loans`, label: 'Loans' },
          ...(this.base === '/admin'
            ? [{ path: `${this.base}/users`, label: 'Users & roles' }]
            : []),
          { path: `${this.base}/reports`, label: 'Reports' },
          { path: `${this.base}/account`, label: 'My account' },
        ];
}
