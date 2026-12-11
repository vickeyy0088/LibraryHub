import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { BorrowRequestsState } from '../borrow/borrow-requests';
import { MemberBorrowState } from '../member/member-borrow-state';
import { HealthDot } from '../../shared/health';
import { BackButton } from '../../shared/back-button';

@Component({
  selector: 'app-admin-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, BackButton, HealthDot],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="admin">
      <aside class="admin-side">
        <a class="brand" routerLink="/" aria-label="LibraryHub home">
          <span class="brand-mark" aria-hidden="true">L</span>
          <span>Library<span class="brand-hub">Hub</span></span>
        </a>
        <nav aria-label="Admin">
          @for (item of nav; track item.path) {
            <a
              [routerLink]="item.path"
              routerLinkActive="active"
              [routerLinkActiveOptions]="{ exact: item.path === base }"
              >{{ item.label }}
              @if (item.badge && requests.pendingCount() > 0) {
                <span class="badge warn" aria-label="pending requests">{{ requests.pendingCount() }}</span>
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
          }
          <button type="button" class="ghost sm" (click)="auth.logout()">Sign out</button>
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
  protected readonly auth = inject(AuthService);
  protected readonly requests = inject(BorrowRequestsState);
  private readonly memberState = inject(MemberBorrowState);

  constructor() {
    this.auth.loadCurrentUser().subscribe({ error: () => undefined });
    const destroyRef = inject(DestroyRef);
    if (this.base === '/librarian') this.requests.poll(destroyRef);
    if (this.isMember) {
      this.memberState.reset();
      this.memberState.poll(destroyRef);
    }
  }

  protected readonly isMember = inject(ActivatedRoute).snapshot.data['base'] === '/member';
  protected readonly base = inject(ActivatedRoute).snapshot.data['base'] as string;

  protected readonly nav: { path: string; label: string; badge?: boolean }[] =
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
          { path: `${this.base}/members`, label: 'Members' },
          ...(this.base === '/librarian'
            ? [{ path: `${this.base}/requests`, label: 'Borrow requests', badge: true }]
            : []),
          { path: `${this.base}/loans`, label: 'Loans' },
          ...(this.base === '/admin'
            ? [{ path: `${this.base}/users`, label: 'Users & roles' }]
            : []),
          { path: `${this.base}/reports`, label: 'Reports' },
        ];
}
