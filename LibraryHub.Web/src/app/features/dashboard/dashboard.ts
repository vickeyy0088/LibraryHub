import { Component, inject } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';

@Component({
  selector: 'app-dashboard',
  template: `
    <main class="auth-page">
      <section class="card">
        @if (auth.user(); as user) {
          <h1>Hello, {{ user.fullName }}</h1>
          <p class="muted">{{ user.email }}</p>
          <p>
            @for (role of user.roles; track role) {
              <span class="badge">{{ role }}</span>
            }
          </p>
        }
        <button type="button" class="primary" (click)="auth.logout()">Sign out</button>
      </section>
    </main>
  `,
})
export class Dashboard {
  protected readonly auth = inject(AuthService);

  constructor() {
    this.auth.loadCurrentUser().subscribe({ error: () => undefined });
  }
}
