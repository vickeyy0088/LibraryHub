import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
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
              >{{ item.label }}</a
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
        <app-back-button [fallback]="base" />
        <router-outlet />
      </main>
    </div>
  `,
})
export class AdminShell {
  protected readonly auth = inject(AuthService);

  constructor() {
    this.auth.loadCurrentUser().subscribe({ error: () => undefined });
  }

  protected readonly isMember = inject(ActivatedRoute).snapshot.data['base'] === '/member';
  protected readonly base = inject(ActivatedRoute).snapshot.data['base'] as string;

  protected readonly nav =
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
          { path: `${this.base}/loans`, label: 'Loans' },
          ...(this.base === '/admin'
            ? [{ path: `${this.base}/users`, label: 'Users & roles' }]
            : []),
          { path: `${this.base}/reports`, label: 'Reports' },
        ];
}
