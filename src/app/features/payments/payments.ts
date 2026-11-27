import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Paginated, Payment } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { Pager } from '../../shared/components/pager';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

type PaymentPage = Paginated<Payment> & { summary: { completed: number; pending: number; count: number } };

@Component({
  selector: 'app-payments',
  imports: [FormsModule, RouterLink, DatePipe, Badge, Icon, Pager, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head"><div><h1 class="page-title">Payments</h1><p class="page-lede">Online (mobile money & card) and recorded payments with PDF receipts.</p></div></div>
      @if (page()?.summary; as sm) {
        <div class="mb-5 grid gap-4 sm:grid-cols-3">
          <div class="stat"><p class="stat-label">Collected</p><p class="stat-value text-emerald-600">{{ sm.completed | money: cur() }}</p><span class="stat-icon bg-emerald-500"><app-icon name="check" /></span></div>
          <div class="stat"><p class="stat-label">Pending</p><p class="stat-value">{{ sm.pending | money: cur() }}</p><span class="stat-icon bg-amber-500"><app-icon name="clock" /></span></div>
          <div class="stat"><p class="stat-label">Transactions</p><p class="stat-value">{{ sm.count }}</p><span class="stat-icon bg-brand-600"><app-icon name="receipt" /></span></div>
        </div>
      }
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <input class="input max-w-xs" placeholder="Reference or customer" [(ngModel)]="q" (keyup.enter)="load(1)" />
        @for (s of ['', 'completed', 'processing', 'pending', 'failed', 'refunded']; track s) {<button type="button" class="chip capitalize" [class.chip-active]="status === s" (click)="status = s; load(1)">{{ s || 'All' }}</button>}
      </div>
      <div class="card overflow-x-auto">
        <table class="table">
          <thead><tr><th>Reference</th>@if (!auth.isCustomer()) {<th>Customer</th>}<th>Deal</th><th>Purpose</th><th>Method</th><th class="text-right">Amount</th><th>Status</th><th>Date</th><th></th></tr></thead>
          <tbody>
            @for (p of page()?.data ?? []; track p.id) {
              <tr>
                <td class="font-semibold">{{ p.reference }}<p class="text-[11px] text-slate-400">{{ p.provider_reference }}</p></td>
                @if (!auth.isCustomer()) {<td>{{ p.customer?.name }}</td>}
                <td>@if (p.sale) {<a [routerLink]="['/sales', p.sale_id]" class="font-semibold text-brand-700 hover:underline dark:text-brand-300">{{ p.sale.reference }}</a><p class="max-w-40 truncate text-[11px] text-slate-500">{{ p.sale.property?.title }}</p>}</td>
                <td class="capitalize">{{ p.purpose | label }}</td>
                <td class="capitalize">{{ p.method | label }}</td>
                <td class="text-right font-bold whitespace-nowrap tabular-nums">{{ p.amount | money: p.currency }}</td>
                <td><app-badge [value]="p.status" /></td>
                <td class="text-xs whitespace-nowrap">{{ (p.paid_at ?? p.created_at) | date: 'd MMM y, HH:mm' }}</td>
                <td class="whitespace-nowrap text-right">
                  @if (p.status === 'completed') {
                    <button type="button" class="btn btn-ghost btn-sm" (click)="receipt(p)" title="Receipt"><app-icon name="download" size="h-4 w-4" /></button>
                    @if (auth.isAdmin()) {<button type="button" class="btn btn-ghost btn-sm" (click)="refund(p)">Refund</button>}
                  }
                </td>
              </tr>
            } @empty {<tr><td colspan="9" class="py-10 text-center text-slate-500">No payments.</td></tr>}
          </tbody>
        </table>
      </div>
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="payments" (go)="load($event)" />
    </div>
  `,
})
export class Payments implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly cur = inject(TenantService).currency;
  protected readonly page = signal<PaymentPage | null>(null);
  q = '';
  status = '';

  async ngOnInit(): Promise<void> {
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.page.set(await this.api.get<PaymentPage>('payments', { page, q: this.q, status: this.status }));
  }

  async receipt(p: Payment): Promise<void> {
    await this.api.download(`payments/${p.id}/receipt`, `receipt-${p.reference}.pdf`);
  }

  async refund(p: Payment): Promise<void> {
    if (!confirm(`Mark ${p.reference} as refunded?`)) return;
    try {
      await this.api.post(`payments/${p.id}/refund`);
      await this.load(this.page()?.current_page ?? 1);
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }
}
