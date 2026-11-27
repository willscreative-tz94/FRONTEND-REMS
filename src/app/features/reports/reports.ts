import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { TenantService } from '../../core/services/tenant.service';
import { ToastService } from '../../core/services/toast.service';
import { label, money } from '../../core/utils/format';
import { Avatar } from '../../shared/components/avatar';
import { ChartComponent, brandPalette } from '../../shared/components/chart';
import { Icon } from '../../shared/components/icon';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

interface Row {
  label: string;
  value: number;
  avg_price?: number;
}
interface Overview {
  range: { from: string; to: string };
  summary: Record<string, number>;
  sales_by_month: { month: string; sales: number; rentals: number; deals: number; revenue: number }[];
  listings_by_city: Row[];
  listings_by_type: Row[];
  payments_by_method: Row[];
  leads_by_source: Row[];
  agent_performance: { id: number; name: string; avatar_url: string | null; type: string; deals: number; viewings: number; listings: number; volume: number; commission: number }[];
}

@Component({
  selector: 'app-reports',
  imports: [FormsModule, RouterLink, Avatar, ChartComponent, Icon, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head">
        <div><h1 class="page-title">Reports & analytics</h1><p class="page-lede">Sales, revenue, pipeline, listings and agent performance.</p></div>
        <div class="flex flex-wrap items-end gap-2">
          <div class="tabs">@for (p of presets; track p[0]) {<button type="button" class="tab" [class.tab-active]="preset === p[0]" (click)="choose(p[0])">{{ p[1] }}</button>}</div>
          <input type="date" class="input w-auto" [(ngModel)]="from" /><input type="date" class="input w-auto" [(ngModel)]="to" />
          <button type="button" class="btn btn-primary" (click)="load()"><app-icon name="refresh" size="h-4 w-4" /> Run</button>
        </div>
      </div>

      @if (data(); as d) {
        <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" [class.opacity-60]="loading()">
          <div class="relative overflow-hidden rounded-2xl bg-linear-to-br from-brand-600 via-brand-800 to-brand-950 p-5 text-white shadow-lg">
            <p class="text-[11px] font-bold tracking-[0.08em] text-white/70 uppercase">Sales volume</p><p class="mt-2 text-3xl font-extrabold">{{ d.summary['sales_volume'] | money: cur() : true }}</p>
            <p class="text-xs text-white/70">{{ d.summary['deals_closed'] }} deals · {{ d.summary['sales_count'] }} sales, {{ d.summary['rentals_count'] }} rentals</p></div>
          <div class="stat"><p class="stat-label">Revenue collected</p><p class="stat-value">{{ d.summary['revenue_collected'] | money: cur() : true }}</p><p class="text-xs text-slate-500">avg deal {{ d.summary['average_deal'] | money: cur() : true }}</p></div>
          <div class="stat"><p class="stat-label">Commission</p><p class="stat-value">{{ d.summary['commission_total'] | money: cur() : true }}</p><p class="text-xs text-slate-500">earned by agents</p></div>
          <div class="stat"><p class="stat-label">Viewing → deal</p><p class="stat-value">{{ d.summary['viewing_to_deal_rate'] }}%</p><p class="text-xs text-slate-500">{{ d.summary['viewings_completed'] }} viewings · {{ d.summary['avg_days_on_market'] }} days on market</p></div>
          <div class="stat"><p class="stat-label">New listings</p><p class="stat-value">{{ d.summary['new_listings'] }}</p></div>
          <div class="stat"><p class="stat-label">New customers</p><p class="stat-value">{{ d.summary['new_customers'] }}</p></div>
        </div>

        <section class="card mb-6">
          <header class="card-head"><h2 class="card-title">Monthly sales, rentals & collections</h2></header>
          <div class="p-4"><app-chart type="bar" [labels]="months()" [datasets]="monthly()" [money]="true" height="300px" /></div>
        </section>

        <div class="mb-6 grid gap-5 lg:grid-cols-3">
          <section class="card"><header class="card-head"><h2 class="card-title">Listings by city</h2></header>
            <div class="p-4"><app-chart type="bar" [labels]="labels(d.listings_by_city)" [datasets]="bars(d.listings_by_city, 'Listings')" height="240px" [options]="{ indexAxis: 'y' }" /></div></section>
          <section class="card"><header class="card-head"><h2 class="card-title">Payments by method</h2></header>
            <div class="p-4"><app-chart type="doughnut" [labels]="labels(d.payments_by_method)" [datasets]="ring(d.payments_by_method)" height="240px" /></div></section>
          <section class="card"><header class="card-head"><h2 class="card-title">Leads by source</h2></header>
            <div class="p-4"><app-chart type="doughnut" [labels]="labels(d.leads_by_source)" [datasets]="ring(d.leads_by_source)" height="240px" /></div></section>
        </div>

        <section class="card mb-6">
          <header class="card-head"><h2 class="card-title">Agent performance</h2><button type="button" class="btn btn-ghost btn-sm" (click)="exportCsv('agents')"><app-icon name="download" size="h-4 w-4" /> CSV</button></header>
          <div class="overflow-x-auto"><table class="table">
            <thead><tr><th>#</th><th>Agent</th><th class="text-right">Deals</th><th class="text-right">Volume</th><th class="text-right">Commission</th><th class="text-right">Viewings</th><th class="text-right">Active listings</th><th>Share</th></tr></thead>
            <tbody>
              @for (a of d.agent_performance; track a.id; let i = $index) {
                <tr><td class="font-black text-slate-400">{{ i + 1 }}</td>
                  <td><a [routerLink]="['/agents', a.id]" class="flex items-center gap-2 font-bold"><app-avatar [name]="a.name" [src]="a.avatar_url" size="h-7 w-7" text="text-[10px]" />{{ a.name }}<span class="text-xs font-normal text-slate-400 capitalize">{{ a.type }}</span></a></td>
                  <td class="text-right">{{ a.deals }}</td><td class="text-right font-bold tabular-nums">{{ a.volume | money: cur() : true }}</td>
                  <td class="text-right tabular-nums">{{ a.commission | money: cur() : true }}</td><td class="text-right">{{ a.viewings }}</td><td class="text-right">{{ a.listings }}</td>
                  <td class="w-40"><div class="h-2 rounded-full bg-slate-100 dark:bg-slate-800"><div class="h-full rounded-full bg-brand-500" [style.width.%]="share(a.volume)"></div></div></td></tr>
              }
            </tbody>
          </table></div>
        </section>

        <section class="card p-5">
          <h2 class="card-title mb-3">Export data (CSV)</h2>
          <div class="flex flex-wrap gap-2">
            @for (r of exports; track r) {<button type="button" class="btn btn-ghost" (click)="exportCsv(r)"><app-icon name="download" size="h-4 w-4" /> {{ r | label }}</button>}
          </div>
        </section>
      } @else {<p class="empty">Loading report…</p>}
    </div>
  `,
})
export class Reports implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly cur = inject(TenantService).currency;
  protected readonly data = signal<Overview | null>(null);
  protected readonly loading = signal(false);
  protected readonly presets = [['30', '30 days'], ['90', 'Quarter'], ['365', '12 months'], ['ytd', 'This year']];
  protected readonly exports = ['sales', 'payments', 'listings', 'customers', 'viewings', 'commissions', 'agents'];
  preset = '365';
  from = '';
  to = '';

  protected readonly months = computed(() => this.data()?.sales_by_month.map((m) => m.month) ?? []);
  protected readonly monthly = computed(() => {
    const rows = this.data()?.sales_by_month ?? [];
    const [brand, accent, green] = brandPalette();
    return [
      { type: 'bar' as const, label: 'Sales', data: rows.map((r) => r.sales), backgroundColor: brand, borderRadius: 6, stack: 'v', order: 2 },
      { type: 'bar' as const, label: 'Rentals', data: rows.map((r) => r.rentals), backgroundColor: accent, borderRadius: 6, stack: 'v', order: 2 },
      { type: 'line' as const, label: 'Collected', data: rows.map((r) => r.revenue), borderColor: green, backgroundColor: green, tension: 0.35, order: 1 },
    ];
  });

  async ngOnInit(): Promise<void> {
    this.choose('365');
  }

  choose(p: string): void {
    this.preset = p;
    const now = new Date();
    const start = p === 'ytd' ? new Date(now.getFullYear(), 0, 1) : new Date(now.getTime() - Number(p) * 86400000);
    this.from = start.toISOString().slice(0, 10);
    this.to = now.toISOString().slice(0, 10);
    void this.load();
  }

  async load(): Promise<void> {
    this.loading.set(true);
    try {
      this.data.set((await this.api.get<{ data: Overview }>('reports/overview', { from: this.from, to: this.to })).data);
    } finally {
      this.loading.set(false);
    }
  }

  labels(rows: Row[]): string[] {
    return rows.map((r) => label(r.label));
  }

  bars(rows: Row[], name: string) {
    return [{ label: name, data: rows.map((r) => Number(r.value)), backgroundColor: brandPalette()[0], borderRadius: 6 }];
  }

  ring(rows: Row[]) {
    return [{ data: rows.map((r) => Number(r.value)), backgroundColor: brandPalette(), borderWidth: 0 }];
  }

  share(v: number): number {
    const max = Math.max(...(this.data()?.agent_performance.map((a) => a.volume) ?? [0]), 1);
    return Math.round((v / max) * 100);
  }

  async exportCsv(report: string): Promise<void> {
    try {
      await this.api.download(`reports/export/${report}`, `${report}-${this.from}-to-${this.to}.csv`, { from: this.from, to: this.to });
    } catch {
      this.toast.error('Export failed.');
    }
  }

  protected readonly money = money;
}
