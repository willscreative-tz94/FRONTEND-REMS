import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastService } from './core/services/toast.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    <div class="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4">
      @for (t of toast.toasts(); track t.id) {
        <button type="button" (click)="toast.dismiss(t.id)"
          class="pointer-events-auto flex max-w-md items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-xl"
          [class]="t.kind === 'error' ? 'bg-red-600' : t.kind === 'success' ? 'bg-emerald-600' : 'bg-brand-800'">
          {{ t.text }}
        </button>
      }
    </div>
  `,
})
export class App {
  protected readonly toast = inject(ToastService);
}
