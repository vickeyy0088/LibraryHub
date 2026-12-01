import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Pager } from './admin-api';

@Component({
  selector: 'app-pager-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pager">
      <span class="muted">
        {{ pager().total() }} total · page {{ pager().page() }} of {{ pager().pageCount() }}
      </span>
      <span class="pager-btns">
        <button type="button" class="ghost sm" (click)="pager().go(-1)" [disabled]="pager().page() <= 1">
          Previous
        </button>
        <button
          type="button"
          class="ghost sm"
          (click)="pager().go(1)"
          [disabled]="pager().page() >= pager().pageCount()"
        >
          Next
        </button>
      </span>
    </div>
  `,
})
export class PagerBar {
  readonly pager = input.required<Pager<unknown>>();
}
