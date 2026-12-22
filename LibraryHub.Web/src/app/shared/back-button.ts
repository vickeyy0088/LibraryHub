import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, HostBinding, inject, input } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-back-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" class="back" (click)="goBack()" aria-label="Go back">
      <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
        <path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      Back
    </button>
  `,
  styles: `
    :host {
      display: inline-block;
    }

    :host(.floating) {
      position: absolute;
      top: 20px;
      left: 20px;
      z-index: 5;
    }

    .back {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 16px 8px 12px;
      font: inherit;
      font-weight: 600;
      color: var(--text);
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 999px;
      box-shadow: var(--shadow);
      cursor: pointer;
      transition: transform 0.12s, background 0.12s, color 0.12s;
    }

    .back:hover {
      color: #fff;
      background: var(--primary);
      border-color: var(--primary);
      transform: translateX(-2px);
    }

    .back:focus-visible {
      outline: 3px solid var(--primary-2);
      outline-offset: 2px;
    }
  `,
})
export class BackButton {
  private readonly location = inject(Location);
  private readonly router = inject(Router);

  /** Where to go when there is no history to go back to (e.g. a page opened in a new tab). */
  readonly fallback = input('/');
  readonly floating = input(false);

  @HostBinding('class.floating') protected get isFloating(): boolean {
    return this.floating();
  }

  protected goBack(): void {
    if (window.history.length > 1) {
      this.location.back();
    } else {
      void this.router.navigateByUrl(this.fallback());
    }
  }
}
