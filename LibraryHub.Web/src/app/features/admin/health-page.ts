import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { HEALTH_LABEL, HealthService } from '../../shared/health';

@Component({
  selector: 'app-health-page',
  imports: [DatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <header class="page-head">
      <div>
        <h1>System health</h1>
        <p class="muted">Live status of the API and its database connection.</p>
      </div>
      <button type="button" class="primary" [disabled]="health.busy()" (click)="health.check()">
        {{ health.busy() ? 'Checking…' : 'Check now' }}
      </button>
    </header>

    <section class="panel" aria-live="polite">
      <div class="status-row">
        <span class="lamp" [class]="'lamp ' + health.state()" aria-hidden="true"></span>
        <div>
          <h2>{{ label[health.state()] }}</h2>
          <p class="muted">{{ health.message() }}</p>
        </div>
      </div>
      <dl class="kv">
        <dt>Endpoint</dt>
        <dd>GET /api/system/health</dd>
        <dt>Last checked</dt>
        <dd>{{ health.checkedAt() ? (health.checkedAt() | date: 'mediumTime') : '—' }}</dd>
        <dt>Response time</dt>
        <dd>{{ health.latencyMs() === null ? '—' : health.latencyMs() + ' ms' }}</dd>
      </dl>
      <p class="muted"><small>The status refreshes automatically every 30 seconds.</small></p>
    </section>
  `,
  styles: `
    .status-row {
      display: flex;
      align-items: center;
      gap: 16px;
      margin-bottom: 12px;
    }

    h2,
    p {
      margin: 0;
    }

    .lamp {
      flex: none;
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: var(--muted);
    }

    .lamp.healthy {
      background: #3ecf72;
      box-shadow: 0 0 0 6px rgba(62, 207, 114, 0.18);
    }

    .lamp.unhealthy {
      background: #f5b041;
      box-shadow: 0 0 0 6px rgba(245, 176, 65, 0.18);
    }

    .lamp.unreachable {
      background: #ff5c58;
      box-shadow: 0 0 0 6px rgba(255, 92, 88, 0.18);
    }
  `,
})
export class HealthPage {
  protected readonly health = inject(HealthService);
  protected readonly label = HEALTH_LABEL;

  constructor() {
    this.health.check();
  }
}
