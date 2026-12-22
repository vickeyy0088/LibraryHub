import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IdleLogoutService } from './core/auth/idle-logout.service';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { ConfirmDialog } from './shared/confirm';
import { autoDismissAlerts } from './shared/auto-dismiss';
import { Toasts } from './shared/toast';

const AUTH_PATHS = new Set(['/login', '/register', '/forbidden']);

@Component({
  imports: [RouterOutlet, RouterLink, Toasts, ConfirmDialog],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('LibraryHub.Web');
  private readonly idle = inject(IdleLogoutService);

  /** Login, register and access-denied share one persistent brand panel so it never redraws between them. */
  protected readonly authLayout = signal(false);

  constructor() {
    autoDismissAlerts();
    inject(Router)
      .events.pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((e) => this.authLayout.set(AUTH_PATHS.has(e.urlAfterRedirects.split(/[?#]/)[0])));
  }
}
