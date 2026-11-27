import { Injectable, signal } from '@angular/core';

const DESKTOP = '(min-width: 1024px)';

@Injectable({ providedIn: 'root' })
export class SidenavService {
  readonly open = signal(window.matchMedia(DESKTOP).matches);

  toggle(): void {
    this.open.update((o) => !o);
  }

  closeOnMobile(): void {
    if (!window.matchMedia(DESKTOP).matches) this.open.set(false);
  }
}
