import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { label, tone } from '../../core/utils/format';

@Component({
  selector: 'app-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="badge" [class]="cls()">{{ text() }}</span>`,
})
export class Badge {
  readonly value = input<string | null | undefined>('');
  readonly text = computed(() => label(this.value()));
  readonly cls = computed(() => 'badge ' + tone(this.value()));
}
