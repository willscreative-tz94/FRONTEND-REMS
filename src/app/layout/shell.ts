import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { NotificationService } from '../core/services/notification.service';
import { Navbar } from './navbar';
import { Sidebar } from './sidebar';
import { SidenavService } from './sidenav.service';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, Navbar, Sidebar],
  template: `
    <div class="flex h-screen overflow-hidden bg-slate-50 dark:bg-brand-950">
      <app-sidebar />
      <button type="button" class="fixed inset-0 z-20 bg-slate-950/50 transition lg:hidden"
        [class]="sidenav.open() ? 'opacity-100' : 'pointer-events-none opacity-0'" (click)="sidenav.closeOnMobile()" aria-label="Close navigation" tabindex="-1"></button>
      <div class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <app-navbar />
        <main class="min-h-0 flex-1 overflow-y-auto"><router-outlet /></main>
      </div>
    </div>
  `,
})
export class Shell implements OnInit, OnDestroy {
  protected readonly sidenav = inject(SidenavService);
  private readonly notifications = inject(NotificationService);

  ngOnInit(): void {
    this.notifications.start();
  }

  ngOnDestroy(): void {
    this.notifications.stop();
  }
}
