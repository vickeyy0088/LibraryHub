import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injectable,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';

export interface ConfirmOptions {
  title?: string;
  confirmLabel?: string;
  danger?: boolean;
}

interface PendingConfirm extends ConfirmOptions {
  message: string;
  onYes: () => void;
}

@Injectable({ providedIn: 'root' })
export class ConfirmService {
  readonly pending = signal<PendingConfirm | null>(null);

  /** Opens the dialog; `onYes` runs only if the user confirms. */
  ask(message: string, onYes: () => void, options: ConfirmOptions = {}): void {
    this.pending.set({ title: 'Are you sure?', confirmLabel: 'Delete', danger: true, ...options, message, onYes });
  }

  accept(): void {
    const current = this.pending();
    this.pending.set(null);
    current?.onYes();
  }

  cancel(): void {
    this.pending.set(null);
  }
}

@Component({
  selector: 'app-confirm-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (service.pending(); as p) {
      <div class="backdrop" (click)="service.cancel()" (keydown.escape)="service.cancel()">
        <div
          class="dialog"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-message"
          (click)="$event.stopPropagation()"
          (keydown.escape)="service.cancel()"
        >
          <h2 id="confirm-title">{{ p.title }}</h2>
          <p id="confirm-message">{{ p.message }}</p>
          <div class="actions">
            <button type="button" class="ghost" #cancelBtn (click)="service.cancel()">Cancel</button>
            <button type="button" [class]="p.danger ? 'danger-btn' : 'primary'" (click)="service.accept()">
              {{ p.confirmLabel }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .backdrop {
      position: fixed;
      inset: 0;
      z-index: 1100;
      display: grid;
      place-items: center;
      padding: 16px;
      background: rgba(5, 8, 18, 0.55);
      backdrop-filter: blur(4px);
      animation: fade 0.15s ease-out;
    }

    @keyframes fade {
      from {
        opacity: 0;
      }
    }

    .dialog {
      width: 100%;
      max-width: 420px;
      padding: 24px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 14px;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.35);
    }

    h2 {
      margin: 0 0 8px;
      font-size: 1.2rem;
    }

    p {
      margin: 0 0 20px;
      color: var(--muted);
    }

    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 10px;
    }

    .danger-btn {
      padding: 10px 18px;
      font: inherit;
      font-weight: 600;
      color: #fff;
      background: #d64545;
      border: 0;
      border-radius: 10px;
      cursor: pointer;
    }

    .danger-btn:hover {
      background: #e85a5a;
    }
  `,
})
export class ConfirmDialog {
  protected readonly service = inject(ConfirmService);
  private readonly cancelBtn = viewChild<ElementRef<HTMLButtonElement>>('cancelBtn');

  constructor() {
    // Focus the safe option when the dialog opens.
    effect(() => this.cancelBtn()?.nativeElement.focus());
  }
}
