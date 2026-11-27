import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Brand } from '../../core/models';
import { AppConfigService } from '../../core/config/app-config';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';
import { ThemeService } from '../../core/services/theme.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { SplashSettingsPanel } from './splash-settings';

interface Org {
  id: number;
  name: string;
  slug: string;
  city: string | null;
  status: string;
  verified_at: string | null;
  created_at: string;
  memberships_count: number;
  listings_count: number;
  deals_count: number;
  owner?: { name: string; email: string } | null;
  brand: Brand;
}

/** Platform Console: every agency on REMS — onboard, verify, suspend, open. */
@Component({
  selector: 'app-console',
  imports: [FormsModule, RouterLink, DatePipe, Badge, Icon, SplashSettingsPanel],
  template: `
    <div class="min-h-screen bg-slate-50 dark:bg-brand-950">
      <header class="bg-linear-to-r from-brand-950 via-brand-800 to-brand-700 text-white">
        <div class="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-8">
          <img src="/willsrems-logo.png" class="h-9 w-9 rounded-xl" alt="" />
          <div class="leading-tight"><p class="font-extrabold">{{ config.platform().name }} Platform Console</p><p class="text-[10px] font-bold tracking-widest text-white/60 uppercase">Multi-tenant administration</p></div>
          <span class="flex-1"></span>
          <button type="button" class="flex h-9 w-9 items-center justify-center rounded-full hover:bg-white/10" (click)="theme.toggle()"><app-icon [name]="theme.theme() === 'dark' ? 'sun' : 'moon'" /></button>
          @if (tenant.current()) {<a routerLink="/dashboard" class="btn btn-sm bg-white/10 text-white ring-1 ring-white/20 hover:bg-white/20">Back to workspace</a>}
          <button type="button" class="btn btn-sm text-white/80 hover:bg-white/10" (click)="auth.logout()">Sign out</button>
        </div>
      </header>
      <main class="page">
        <nav class="mb-6 inline-flex gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200 dark:bg-white/5 dark:ring-white/10" role="tablist">
          @for (t of tabs; track t.key) {
            <button type="button" role="tab" [attr.aria-selected]="tab() === t.key" (click)="tab.set(t.key)"
              class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition"
              [class]="tab() === t.key ? 'bg-brand-600 text-white shadow' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'">
              <app-icon [name]="t.icon" size="h-4 w-4" /> {{ t.label }}
            </button>
          }
        </nav>
        @if (tab() === 'splash') {
          <app-splash-settings />
        } @else {
        <div class="page-head"><div><h1 class="page-title">Agencies</h1><p class="page-lede">Each agency is an isolated tenant with its own users, data and brand.</p></div>
          <button type="button" class="btn btn-primary" (click)="show.set(true)"><app-icon name="plus" size="h-4 w-4" /> Register agency</button></div>
        @if (totals(); as t) {
          <div class="mb-6 grid gap-4 sm:grid-cols-4">
            <div class="stat"><p class="stat-label">Agencies</p><p class="stat-value">{{ t['organizations'] }}</p></div>
            <div class="stat"><p class="stat-label">Active</p><p class="stat-value">{{ t['active'] }}</p></div>
            <div class="stat"><p class="stat-label">Users</p><p class="stat-value">{{ t['users'] }}</p></div>
            <div class="stat"><p class="stat-label">Listings</p><p class="stat-value">{{ t['listings'] }}</p></div>
          </div>
        }
        <div class="card overflow-x-auto">
          <table class="table">
            <thead><tr><th>Agency</th><th>Owner</th><th class="text-right">Members</th><th class="text-right">Listings</th><th class="text-right">Deals</th><th>Status</th><th>Since</th><th></th></tr></thead>
            <tbody>
              @for (o of orgs(); track o.id) {
                <tr>
                  <td><div class="flex items-center gap-3"><span class="h-8 w-8 rounded-lg" [style.background]="o.brand.light_primary_hex"></span><div><p class="font-bold">{{ o.name }} @if (o.verified_at) {<span class="text-emerald-500">✓</span>}</p><p class="text-xs text-slate-500">{{ o.slug }} · {{ o.city }}</p></div></div></td>
                  <td class="text-xs">{{ o.owner?.name }}<br /><span class="text-slate-500">{{ o.owner?.email }}</span></td>
                  <td class="text-right">{{ o.memberships_count }}</td><td class="text-right">{{ o.listings_count }}</td><td class="text-right">{{ o.deals_count }}</td>
                  <td><app-badge [value]="o.status" /></td><td class="text-xs">{{ o.created_at | date: 'MMM y' }}</td>
                  <td class="text-right whitespace-nowrap">
                    <button type="button" class="btn btn-ghost btn-sm" (click)="open(o.slug)">Open</button>
                    @if (!o.verified_at) {<button type="button" class="btn btn-ghost btn-sm" (click)="update(o, { verified: true })">Verify</button>}
                    <button type="button" class="btn btn-ghost btn-sm" [class.text-red-600]="o.status === 'active'" (click)="update(o, { status: o.status === 'active' ? 'suspended' : 'active' })">{{ o.status === 'active' ? 'Suspend' : 'Activate' }}</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        }
      </main>
    </div>
    @if (show()) {
      <div class="modal-backdrop" (click)="show.set(false)">
        <form class="modal space-y-3" (click)="$event.stopPropagation()" (ngSubmit)="create()">
          <h2 class="text-lg font-extrabold">Register a new agency</h2>
          <p class="-mt-1 text-xs text-slate-500">Creates an isolated tenant workspace with its own brand, and its owner account.</p>
          <p class="pt-1 text-[10px] font-extrabold tracking-widest text-slate-400 uppercase">Agency</p>
          <div class="grid grid-cols-2 gap-3">
            <div class="col-span-2"><label class="label">Agency name</label><input class="input" name="n" [(ngModel)]="f.name" required /></div>
            <div><label class="label">Slug</label><input class="input" name="s" [(ngModel)]="f.slug" placeholder="auto from name" /></div>
            <div><label class="label">Agency email</label><input class="input" type="email" name="ae" [(ngModel)]="f.email" /></div>
            <div><label class="label">Phone</label><input class="input" name="ph" [(ngModel)]="f.phone" placeholder="+255…" /></div>
            <div><label class="label">City</label><input class="input" name="c" [(ngModel)]="f.city" /></div>
            <div><label class="label">Country</label><input class="input" name="co" [(ngModel)]="f.country" /></div>
            <div><label class="label">Currency</label><input class="input uppercase" name="cu" [(ngModel)]="f.currency" maxlength="3" /></div>
          </div>
          <p class="pt-1 text-[10px] font-extrabold tracking-widest text-slate-400 uppercase">Owner account</p>
          <div class="grid grid-cols-2 gap-3">
            <div><label class="label">Owner name</label><input class="input" name="on" [(ngModel)]="f.owner_name" required /></div>
            <div><label class="label">Owner email</label><input class="input" type="email" name="oe" [(ngModel)]="f.owner_email" required /></div>
            <div class="col-span-2"><label class="label">Owner password</label><input class="input" type="password" name="op" [(ngModel)]="f.owner_password" minlength="8" placeholder="Leave blank for Password123!" autocomplete="new-password" /></div>
          </div>
          <p class="pt-1 text-[10px] font-extrabold tracking-widest text-slate-400 uppercase">Brand</p>
          <div class="grid grid-cols-2 gap-3">
            <div><label class="label">Primary colour</label><input type="color" class="h-10 w-full rounded-lg" name="pc" [(ngModel)]="f.primary_hex" /></div>
            <div><label class="label">Accent colour</label><input type="color" class="h-10 w-full rounded-lg" name="ac" [(ngModel)]="f.accent_hex" /></div>
          </div>
          <p class="text-xs text-slate-500">If the owner email already has an account, it's reused and simply made owner of the new agency.</p>
          <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" (click)="show.set(false)">Cancel</button><button class="btn btn-primary">Create agency</button></div>
        </form>
      </div>
    }
  `,
})
export class Console implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly tenant = inject(TenantService);
  protected readonly theme = inject(ThemeService);
  protected readonly config = inject(AppConfigService);
  protected readonly orgs = signal<Org[]>([]);
  protected readonly totals = signal<Record<string, number> | null>(null);
  protected readonly show = signal(false);
  protected readonly tab = signal<'agencies' | 'splash'>('agencies');
  protected readonly tabs = [
    { key: 'agencies' as const, label: 'Agencies', icon: 'building' },
    { key: 'splash' as const, label: 'Splash screen', icon: 'video' },
  ];
  f = this.blank();

  private blank() {
    return { name: '', slug: '', email: '', phone: '', city: '', country: 'Tanzania', currency: 'TZS', owner_name: '', owner_email: '', owner_password: '', primary_hex: '#1e69d2', accent_hex: '#e56c5d' };
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    const res = await this.api.get<{ data: Org[]; totals: Record<string, number> }>('platform/organizations');
    this.orgs.set(res.data);
    this.totals.set(res.totals);
  }

  async update(o: Org, body: Record<string, unknown>): Promise<void> {
    try {
      await this.api.patch(`platform/organizations/${o.id}`, body);
      await this.load();
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }

  async create(): Promise<void> {
    try {
      await this.api.post('platform/organizations', { ...this.f, slug: this.f.slug || undefined, currency: this.f.currency.toUpperCase() });
      this.toast.success(`${this.f.name} registered.`);
      this.f = this.blank();
      this.show.set(false);
      await this.load();
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }

  async open(slug: string): Promise<void> {
    await this.tenant.switchTo(slug);
  }
}
