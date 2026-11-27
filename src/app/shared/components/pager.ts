import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Icon } from './icon';

@Component({
  selector: 'app-pager',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (last() > 1 || total() > 0) {
    <div class="flex flex-wrap items-center justify-between gap-3 px-1 py-3 text-sm text-slate-500 dark:text-slate-400">
      <span>{{ total() }} {{ noun() }}</span>
      @if (last() > 1) {
        <div class="flex items-center gap-2">
          <button type="button" class="btn btn-ghost btn-sm" [disabled]="page() <= 1" (click)="go.emit(page() - 1)"><app-icon name="chevronLeft" size="h-4 w-4" /></button>
          <span class="font-semibold">{{ page() }} / {{ last() }}</span>
          <button type="button" class="btn btn-ghost btn-sm" [disabled]="page() >= last()" (click)="go.emit(page() + 1)"><app-icon name="chevronRight" size="h-4 w-4" /></button>
        </div>
      }
    </div>
  }`,
})
export class Pager {
  readonly page = input(1);
  readonly last = input(1);
  readonly total = input(0);
  readonly noun = input('results');
  readonly go = output<number>();
}
