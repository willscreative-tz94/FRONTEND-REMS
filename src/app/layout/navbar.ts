import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AppNotification } from '../core/models';
import { AuthService } from '../core/services/auth.service';
import { NotificationService } from '../core/services/notification.service';
import { TenantService } from '../core/services/tenant.service';
import { ThemeService } from '../core/services/theme.service';
import { Icon } from '../shared/components/icon';
import { FORMAT_PIPES } from '../shared/pipes/format.pipes';
import { SidenavService } from './sidenav.service';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, Icon, ...FORMAT_PIPES],
  template: `
    <header class="relative z-20 flex h-16 items-center gap-2 bg-linear-to-r from-brand-950 via-brand-800 to-brand-700 px-3 text-white shadow-lg shadow-brand-950/20 sm:gap-3 sm:px-6">
      <button type="button" (click)="sidenav.toggle()" aria-label="Toggle navigation" class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-white/80 hover:bg-white/10 hover:text-white">
        <app-icon name="menu" />
      </button>

      <!-- Agency switcher -->
      <div class="relative min-w-0">
        <button type="button" (click)="toggle('org')" class="flex min-w-0 items-center gap-2 rounded-xl px-2.5 py-1.5 text-left hover:bg-white/10">
          <span class="hidden h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white sm:flex">
            <img [src]="tenant.current()?.brand?.logo_url || '/willsrems-logo.png'" alt="" class="h-full w-full object-contain p-0.5" />
          </span>
          <span class="min-w-0">
            <span class="block truncate text-sm font-extrabold">{{ tenant.current()?.name }}</span>
            <span class="block text-[10px] font-bold tracking-widest text-white/60 uppercase">{{ tenant.current()?.role === 'platform' ? 'Platform access' : tenant.current()?.role }}</span>
          </span>
          @if (tenant.switchable().length > 1) {
            <app-icon name="chevronDown" size="h-4 w-4" />
            @if (tenant.otherUnread()) {<span class="h-2 w-2 rounded-full bg-accent-400"></span>}
          }
        </button>
        @if (open() === 'org' && tenant.switchable().length > 1) {
          <div class="absolute top-12 left-0 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-2xl dark:border-slate-700 dark:bg-brand-900 dark:text-slate-100">
            <p class="px-4 pt-3 pb-1 text-[10px] font-extrabold tracking-widest text-slate-400 uppercase">Switch agency</p>
            @for (o of tenant.switchable(); track o.slug) {
              <button type="button" (click)="switchTo(o.slug)" [disabled]="o.slug === tenant.slug()"
                class="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50 disabled:bg-brand-50 dark:hover:bg-white/5 dark:disabled:bg-white/5">
                <span class="flex h-8 w-8 items-center justify-center overflow-hidden rounded-lg bg-slate-100"><img [src]="o.logo_url || '/willsrems-logo.png'" alt="" class="h-full w-full object-contain" /></span>
                <span class="min-w-0 flex-1"><span class="block truncate font-bold">{{ o.name }}</span><span class="text-xs text-slate-500 capitalize">{{ o.role }}</span></span>
                @if (o.unread_notifications) {<span class="rounded-full bg-accent-500 px-1.5 text-[10px] font-bold text-white">{{ o.unread_notifications }}</span>}
                @if (o.slug === tenant.slug()) {<app-icon name="check" size="h-4 w-4" />}
              </button>
            }
          </div>
        }
      </div>

      <span class="flex-1"></span>

      @if (auth.isStaff()) {
        <a routerLink="/properties/new" class="hidden items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 text-xs font-bold ring-1 ring-white/20 hover:bg-white/20 md:inline-flex">
          <app-icon name="plus" size="h-4 w-4" /> New listing
        </a>
      }

      <button type="button" (click)="theme.toggle()" [title]="theme.theme() === 'dark' ? 'Light mode' : 'Dark mode'" class="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
        <app-icon [name]="theme.theme() === 'dark' ? 'sun' : 'moon'" />
      </button>

      <!-- Notifications -->
      <div class="relative">
        <button type="button" (click)="toggle('bell')" aria-label="Notifications" class="relative flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
          <app-icon name="bell" />
          @if (notifications.unread()) {
            <span class="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-extrabold ring-2 ring-brand-800">{{ notifications.unread() > 99 ? '99+' : notifications.unread() }}</span>
          }
        </button>
        @if (open() === 'bell') {
          <div class="absolute top-12 right-0 w-[min(92vw,24rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-2xl dark:border-slate-700 dark:bg-brand-900 dark:text-slate-100">
            <div class="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <p class="font-extrabold">Notifications</p>
              @if (notifications.unread()) {<button type="button" class="text-xs font-bold text-brand-600 hover:underline dark:text-brand-300" (click)="notifications.markAllRead()">Mark all read</button>}
            </div>
            <div class="max-h-96 overflow-y-auto">
              @for (n of notifications.latest(); track n.id) {
                <button type="button" (click)="openNotification(n)" class="flex w-full gap-3 border-b border-slate-50 px-4 py-3 text-left hover:bg-slate-50 dark:border-slate-800/60 dark:hover:bg-white/5">
                  <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" [class]="n.read_at ? 'bg-transparent' : 'bg-accent-500'"></span>
                  <span class="min-w-0 flex-1">
                    <span class="block text-sm font-bold" [class.opacity-70]="n.read_at">{{ n.title }}</span>
                    @if (n.body) {<span class="line-clamp-2 block text-xs text-slate-500 dark:text-slate-400">{{ n.body }}</span>}
                    <span class="mt-0.5 block text-[11px] text-slate-400">{{ n.created_at | ago }}</span>
                  </span>
                </button>
              } @empty {
                <p class="px-4 py-8 text-center text-sm text-slate-500">You're all caught up.</p>
              }
            </div>
            <a routerLink="/notifications" (click)="open.set(null)" class="block bg-slate-50 py-2.5 text-center text-xs font-bold text-brand-700 hover:bg-slate-100 dark:bg-white/5 dark:text-brand-300">View all</a>
          </div>
        }
      </div>

      <!-- Account menu -->
      <div class="relative">
        <button type="button" (click)="toggle('user')" aria-label="Account menu" [attr.aria-expanded]="open() === 'user'" class="flex items-center gap-2 rounded-full py-1 pr-1 pl-1 hover:bg-white/10 sm:pr-2">
          @if (auth.currentUser()?.avatar_url) {
            <img [src]="auth.currentUser()?.avatar_url" class="h-8 w-8 rounded-full object-cover" alt="" />
          } @else {
            <span class="flex h-8 w-8 items-center justify-center rounded-full bg-maroon-600 text-xs font-bold">{{ initials() }}</span>
          }
          <span class="hidden text-sm font-bold lg:inline">{{ firstName() }}</span>
          <app-icon name="chevronDown" size="hidden h-4 w-4 sm:block" />
        </button>
        @if (open() === 'user') {
          <div class="absolute top-12 right-0 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white text-slate-800 shadow-2xl dark:border-slate-700 dark:bg-brand-900 dark:text-slate-100">
            <div class="border-b border-slate-100 px-4 py-3 dark:border-slate-800">
              <p class="truncate text-sm font-extrabold">{{ auth.currentUser()?.name }}</p>
              <p class="truncate text-xs text-slate-500 dark:text-slate-400">{{ auth.currentUser()?.email }}</p>
            </div>
            <a routerLink="/profile" (click)="open.set(null)" class="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-white/5"><app-icon name="user" size="h-4 w-4" /> My profile</a>
            @if (auth.isPlatformOwner()) {
              <a routerLink="/console" (click)="open.set(null)" class="flex items-center gap-3 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-white/5"><app-icon name="console" size="h-4 w-4" /> Platform console</a>
            }
            <button type="button" (click)="signOut()" class="flex w-full items-center gap-3 border-t border-slate-100 px-4 py-2.5 text-left text-sm font-bold text-red-600 hover:bg-red-50 dark:border-slate-800 dark:text-red-400 dark:hover:bg-red-500/10"><app-icon name="logout" size="h-4 w-4" /> Sign out</button>
          </div>
        }
      </div>
    </header>
    @if (open()) {<div class="fixed inset-0 z-10" (click)="open.set(null)"></div>}
  `,
})
export class Navbar {
  protected readonly auth = inject(AuthService);
  protected readonly tenant = inject(TenantService);
  protected readonly theme = inject(ThemeService);
  protected readonly sidenav = inject(SidenavService);
  protected readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly open = signal<'org' | 'bell' | 'user' | null>(null);
  protected readonly firstName = computed(() => this.auth.currentUser()?.name.split(' ')[0] ?? '');
  protected readonly initials = computed(() => (this.auth.currentUser()?.name ?? '?').split(' ').slice(0, 2).map((p) => p[0]).join('').toUpperCase());

  signOut(): void {
    this.open.set(null);
    void this.auth.logout();
  }

  toggle(menu: 'org' | 'bell' | 'user'): void {
    this.open.update((o) => (o === menu ? null : menu));
    if (menu === 'bell' && this.open() === 'bell') void this.notifications.refresh();
  }

  async switchTo(slug: string): Promise<void> {
    if (slug !== this.tenant.slug()) await this.tenant.switchTo(slug);
  }

  async openNotification(n: AppNotification): Promise<void> {
    this.open.set(null);
    await this.notifications.markRead(n);
    if (n.link) void this.router.navigateByUrl(n.link);
  }

  @HostListener('document:keydown.escape')
  close(): void {
    this.open.set(null);
  }
}
