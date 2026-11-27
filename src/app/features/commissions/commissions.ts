import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Commission, Paginated } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { Pager } from '../../shared/components/pager';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

type CommissionPage = Paginated<Commission> & { summary: { pending: number; approved: number; paid: number } };

@Component({
  selector: 'app-commissions',
  imports: [FormsModule, RouterLink, DatePipe, Badge, Icon, Pager, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head"><div><h1 class="page-title">Commissions</h1><p class="page-lede">Calculated automatically when a deal completes · broker overrides split from the agent's share.</p></div></div>
      @if (page()?.summary; as sm) {
        <div class="mb-5 grid gap-4 sm:grid-cols-3">
          <button type="button" class="stat text-left" (click)="status = 'pending'; load(1)"><p class="stat-label">Pending approval</p><p class="stat-value">{{ sm.pending | money: cur() }}</p><span class="stat-icon bg-amber-500"><app-icon name="clock" /></span></button>
          <button type="button" class="stat text-left" (click)="status = 'approved'; load(1)"><p class="stat-label">Approved · to pay</p><p class="stat-value">{{ sm.approved | money: cur() }}</p><span class="stat-icon bg-sky-500"><app-icon name="check" /></span></button>
          <button type="button" class="stat text-left" (click)="status = 'paid'; load(1)"><p class="stat-label">Paid out</p><p class="stat-value text-emerald-600">{{ sm.paid | money: cur() }}</p><span class="stat-icon bg-emerald-500"><app-icon name="coins" /></span></button>
        </div>
      }
      <div class="mb-4 flex flex-wrap gap-2">@for (s of ['', 'pending', 'approved', 'paid', 'cancelled']; track s) {<button type="button" class="chip capitalize" [class.chip-active]="status === s" (click)="status = s; load(1)">{{ s || 'All' }}</button>}</div>
      <div class="card overflow-x-auto">
        <table class="table">
          <thead><tr><th>Deal</th><th>Agent</th><th>Role</th><th class="text-right">Base</th><th class="text-right">Rate</th><th class="text-right">Commission</th><th>Status</th><th></th></tr></thead>
          <tbody>
            @for (c of page()?.data ?? []; track c.id) {
              <tr>
                <td><a [routerLink]="['/sales', c.sale_id]" class="font-bold text-brand-700 hover:underline dark:text-brand-300">{{ c.sale?.reference }}</a><p class="max-w-48 truncate text-xs text-slate-500">{{ c.sale?.property?.title }}</p></td>
                <td>{{ c.agent?.user?.name }}</td>
                <td class="capitalize">{{ c.role | label }}</td>
                <td class="text-right whitespace-nowrap tabular-nums">{{ c.base_amount | money: c.currency : true }}</td>
                <td class="text-right">{{ c.rate }}%</td>
                <td class="text-right font-extrabold whitespace-nowrap tabular-nums">{{ c.amount | money: c.currency }}</td>
                <td><app-badge [value]="c.status" />@if (c.paid_at) {<p class="text-[11px] text-slate-500">{{ c.paid_at | date: 'd MMM y' }} · {{ c.payment_reference }}</p>}</td>
                <td class="text-right whitespace-nowrap">
                  @if (auth.isAdmin() && c.status === 'pending') {<button type="button" class="btn btn-primary btn-sm" (click)="approve(c)">Approve</button>}
                  @if (auth.isAdmin() && c.status === 'approved') {<button type="button" class="btn btn-success btn-sm" (click)="pay(c)">Mark paid</button>}
                </td>
              </tr>
            } @empty {<tr><td colspan="8" class="py-10 text-center text-slate-500">No commissions.</td></tr>}
          </tbody>
        </table>
      </div>
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="commissions" (go)="load($event)" />
    </div>
  `,
})
export class Commissions implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly cur = inject(TenantService).currency;
  protected readonly page = signal<CommissionPage | null>(null);
  status = '';

  async ngOnInit(): Promise<void> {
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.page.set(await this.api.get<CommissionPage>('commissions', { page, status: this.status }));
  }

  async approve(c: Commission): Promise<void> {
    await this.act(() => this.api.post(`commissions/${c.id}/approve`), 'Commission approved.');
  }

  async pay(c: Commission): Promise<void> {
    const ref = prompt('Payment reference (bank / mobile money):', '');
    if (ref === null) return;
    await this.act(() => this.api.post(`commissions/${c.id}/pay`, { payment_reference: ref }), 'Marked as paid.');
  }

  private async act(fn: () => Promise<unknown>, ok: string): Promise<void> {
    try {
      await fn();
      this.toast.success(ok);
      await this.load(this.page()?.current_page ?? 1);
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }
}
