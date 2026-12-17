import { Component, inject, signal } from '@angular/core';
import { IdleLogoutService } from './core/auth/idle-logout.service';
import { RouterOutlet } from '@angular/router';
import { ConfirmDialog } from './shared/confirm';
import { autoDismissAlerts } from './shared/auto-dismiss';
import { Toasts } from './shared/toast';

@Component({
  imports: [RouterOutlet, Toasts, ConfirmDialog],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('LibraryHub.Web');
  private readonly idle = inject(IdleLogoutService);

  constructor() {
    autoDismissAlerts();
  }
}
