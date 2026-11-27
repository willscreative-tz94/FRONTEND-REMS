import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AppNotification, Paginated } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { NotificationService } from '../../core/services/notification.service';
import { Icon } from '../../shared/components/icon';
import { Pager } from '../../shared/components/pager';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

const ICON_FOR: Record<string, string> = { viewing: 'calendar', sale: 'handshake', payment: 'card', contract: 'contract', message: 'chat', enquiry: 'chat', commission: 'coins', verification: 'shield', customer: 'users', property: 'building' };

@Component({
  selector: 'app-notifications',
  imports: [DatePipe, Icon, Pager, ...FORMAT_PIPES],
  template: `
    <div class="page max-w-3xl">
      <div class="page-head"><div><h1 class="page-title">Notifications</h1><p class="page-lede">Everything that needs your attention in this agency.</p></div>
        <div class="flex gap-2"><button type="button" class="chip" [class.chip-active]="unreadOnly" (click)="unreadOnly = !unreadOnly; load(1)">Unread only</button>
          <button type="button" class="btn btn-ghost btn-sm" (click)="markAll()">Mark all read</button></div></div>
      <div class="card divide-y divide-slate-100 dark:divide-slate-800">
        @for (n of page()?.data ?? []; track n.id) {
          <button type="button" class="flex w-full gap-4 px-5 py-4 text-left hover:bg-slate-50 dark:hover:bg-white/5" (click)="open(n)">
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" [class]="n.read_at ? 'bg-slate-100 text-slate-400 dark:bg-white/5' : 'bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'"><app-icon [name]="icon(n.type)" /></span>
            <span class="min-w-0 flex-1"><span class="block font-bold" [class.text-slate-500]="n.read_at">{{ n.title }}</span>
              @if (n.body) {<span class="block text-sm text-slate-500">{{ n.body }}</span>}
              <span class="text-xs text-slate-400">{{ n.created_at | ago }} · {{ n.created_at | date: 'd MMM y, HH:mm' }}</span></span>
            @if (!n.read_at) {<span class="mt-2 h-2.5 w-2.5 rounded-full bg-accent-500"></span>}
          </button>
        } @empty {<p class="p-10 text-center text-sm text-slate-500">No notifications.</p>}
      </div>
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="notifications" (go)="load($event)" />
    </div>
  `,
})
export class Notifications implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly bell = inject(NotificationService);
  protected readonly page = signal<Paginated<AppNotification> | null>(null);
  unreadOnly = false;

  async ngOnInit(): Promise<void> {
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.page.set(await this.api.get<Paginated<AppNotification>>('notifications', { page, unread: this.unreadOnly ? 1 : '' }));
  }

  icon(type: string): string {
    return ICON_FOR[type.split('.')[0]] ?? 'bell';
  }

  async open(n: AppNotification): Promise<void> {
    await this.bell.markRead(n);
    if (n.link) void this.router.navigateByUrl(n.link);
    else this.page.update((p) => (p ? { ...p, data: [...p.data] } : p));
  }

  async markAll(): Promise<void> {
    await this.bell.markAllRead();
    await this.load(1);
  }
}
