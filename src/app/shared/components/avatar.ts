import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { initials } from '../../core/utils/format';

@Component({
  selector: 'app-avatar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `@if (src()) {
      <img [src]="src()" [alt]="name()" class="rounded-full object-cover" [class]="size()" />
    } @else {
      <span class="flex items-center justify-center rounded-full bg-linear-to-br from-brand-500 to-brand-800 font-bold text-white" [class]="size() + ' ' + text()">{{ letters() }}</span>
    }`,
})
export class Avatar {
  readonly name = input<string | null | undefined>('');
  readonly src = input<string | null | undefined>(null);
  readonly size = input('h-9 w-9');
  readonly text = input('text-xs');
  readonly letters = computed(() => initials(this.name()));
}
