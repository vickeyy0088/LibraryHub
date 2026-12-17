import { ChangeDetectionStrategy, Component, Injectable, inject, signal } from '@angular/core';

import { MESSAGE_LIFETIME_MS } from './auto-dismiss';

export type ToastKind = 'success' | 'error' | 'info';

export interface Toast {
  id: number;
  kind: ToastKind;
  text: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly toasts = signal<Toast[]>([]);
  private nextId = 1;

  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();

  success(text: string): void {
    this.push('success', text);
  }

  error(text: string): void {
    this.push('error', text);
  }

  info(text: string): void {
    this.push('info', text);
  }

  dismiss(id: number): void {
    this.pause(id);
    this.toasts.update((list) => list.filter((t) => t.id !== id));
  }

  /** Keeps a toast on screen while the pointer is over it. */
  pause(id: number): void {
    clearTimeout(this.timers.get(id));
    this.timers.delete(id);
  }

  resume(id: number): void {
    this.pause(id);
    this.timers.set(id, setTimeout(() => this.dismiss(id), MESSAGE_LIFETIME_MS));
  }

  private push(kind: ToastKind, text: string): void {
    const id = this.nextId++;
    this.toasts.update((list) => [...list, { id, kind, text }]);
    this.resume(id);
  }
}

@Component({
  selector: 'app-toasts',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="toast-stack" aria-live="polite">
      @for (t of toast.toasts(); track t.id) {
        <div
          class="toast"
          [class]="'toast ' + t.kind"
          [attr.role]="t.kind === 'error' ? 'alert' : 'status'"
          (mouseenter)="toast.pause(t.id)"
          (mouseleave)="toast.resume(t.id)"
        >
          <span>{{ t.text }}</span>
          <button type="button" aria-label="Dismiss" (click)="toast.dismiss(t.id)">×</button>
        </div>
      }
    </div>
  `,
  styles: `
    .toast-stack {
      position: fixed;
      right: 20px;
      bottom: 20px;
      z-index: 1000;
      display: flex;
      flex-direction: column;
      gap: 10px;
      max-width: min(380px, calc(100vw - 40px));
    }

    .toast {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 14px;
      color: var(--text);
      background: var(--surface);
      border: 1px solid var(--border);
      border-left-width: 4px;
      border-radius: 10px;
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.3);
      backdrop-filter: blur(10px);
      animation: slide-in 0.18s ease-out;
    }

    .toast.success {
      border-left-color: var(--success);
    }

    .toast.error {
      border-left-color: var(--error);
    }

    .toast.info {
      border-left-color: var(--blue);
    }

    button {
      padding: 0 4px;
      font-size: 1.2rem;
      line-height: 1;
      color: var(--muted);
      background: none;
      border: 0;
      cursor: pointer;
    }

    button:hover {
      color: var(--text);
    }

    @keyframes slide-in {
      from {
        opacity: 0;
        transform: translateY(8px);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .toast {
        animation: none;
      }
    }
  `,
})
export class Toasts {
  protected readonly toast = inject(ToastService);
}
