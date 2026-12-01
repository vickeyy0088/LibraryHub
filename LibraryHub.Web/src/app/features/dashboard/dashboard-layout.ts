import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-dashboard-layout',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dash">
      <header class="dash-nav">
        <a class="brand" routerLink="/" aria-label="LibraryHub home">
          <span class="brand-mark" aria-hidden="true">L</span>
          <span>Library<span class="brand-hub">Hub</span></span>
        </a>
        <div class="dash-user">
          @if (auth.user(); as user) {
            <div class="who">
              <strong>{{ user.fullName }}</strong>
              <small>{{ user.email }}</small>
            </div>
          }
          <button type="button" class="ghost" (click)="auth.logout()">Sign out</button>
        </div>
      </header>

      <main class="dash-main">
        <h1>{{ title() }}</h1>
        @if (auth.user(); as user) {
          <p class="muted">
            @for (role of user.roles; track role) {
              <span class="badge">{{ role }}</span>
            }
          </p>
        }
        <section class="dash-panel">
          <ng-content />
        </section>
      </main>
    </div>
  `,
})
export class DashboardLayout {
  protected readonly auth = inject(AuthService);

  constructor() {
    this.auth.loadCurrentUser().subscribe({ error: () => undefined });
  }

  readonly title = input.required<string>();
}
