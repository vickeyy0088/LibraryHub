import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, Injectable, inject, signal } from '@angular/core';
import { API_URL } from '../core/api.config';
import { ApiResponse } from '../core/models/auth.models';

export type HealthState = 'checking' | 'healthy' | 'unhealthy' | 'unreachable';

@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly http = inject(HttpClient);

  readonly state = signal<HealthState>('checking');
  readonly message = signal('Checking…');
  readonly checkedAt = signal<Date | null>(null);
  readonly latencyMs = signal<number | null>(null);
  readonly busy = signal(false);

  check(): void {
    if (this.busy()) return;
    this.busy.set(true);
    const started = performance.now();
    this.http.get<ApiResponse<string>>(`${API_URL}/system/health`).subscribe({
      next: (r) => {
        this.state.set(r.success ? 'healthy' : 'unhealthy');
        this.message.set(r.message);
        this.done(started);
      },
      error: () => {
        this.state.set('unreachable');
        this.message.set('The API did not respond.');
        this.done(started);
      },
    });
  }

  private done(started: number): void {
    this.latencyMs.set(Math.round(performance.now() - started));
    this.checkedAt.set(new Date());
    this.busy.set(false);
  }
}

export const HEALTH_LABEL: Record<HealthState, string> = {
  checking: 'Checking',
  healthy: 'Operational',
  unhealthy: 'Database unreachable',
  unreachable: 'API offline',
};

/** Small status dot for the console sidebar; polls every 30 seconds while mounted. */
@Component({
  selector: 'app-health-dot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="dot" [class]="'dot ' + health.state()" aria-hidden="true"></span>
    <span>System: {{ label[health.state()] }}</span>
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-size: 0.8rem;
      color: var(--muted);
    }

    .dot {
      width: 9px;
      height: 9px;
      border-radius: 50%;
      background: var(--muted);
    }

    .dot.healthy {
      background: #3ecf72;
      box-shadow: 0 0 0 3px rgba(62, 207, 114, 0.2);
    }

    .dot.unhealthy {
      background: #f5b041;
    }

    .dot.unreachable {
      background: #ff5c58;
    }
  `,
})
export class HealthDot {
  protected readonly health = inject(HealthService);
  protected readonly label = HEALTH_LABEL;

  constructor() {
    this.health.check();
    const timer = setInterval(() => this.health.check(), 30_000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
  }
}
