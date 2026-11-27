import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Paginated, Sale } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { onImgError } from '../../core/utils/format';
import { Badge } from '../../shared/components/badge';
import { Pager } from '../../shared/components/pager';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

export const DEAL_STAGES = ['offer', 'negotiating', 'accepted', 'contract', 'completed'];

@Component({
  selector: 'app-sale-list',
  imports: [FormsModule, DatePipe, Badge, Pager, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head"><div><h1 class="page-title">{{ auth.isCustomer() ? 'My offers & deals' : 'Sales & offers' }}</h1><p class="page-lede">Offer → negotiating → accepted → contract → completed</p></div></div>
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <input class="input max-w-xs" placeholder="Reference, customer, property" [(ngModel)]="q" (keyup.enter)="load(1)" />
        <button type="button" class="chip" [class.chip-active]="!status" (click)="status = ''; load(1)">All</button>
        @for (s of stages; track s) {<button type="button" class="chip capitalize" [class.chip-active]="status === s" (click)="status = s; load(1)">{{ s }}</button>}
        <button type="button" class="chip" [class.chip-active]="status === 'cancelled,rejected'" (click)="status = 'cancelled,rejected'; load(1)">Closed lost</button>
      </div>
      <div class="card overflow-x-auto">
        <table class="table">
          <thead><tr><th>Deal</th><th>Property</th>@if (!auth.isCustomer()) {<th>Customer</th>}<th>Amount</th><th>Paid</th><th>Stage</th><th>Agent</th><th>Date</th></tr></thead>
          <tbody>
            @for (s of page()?.data ?? []; track s.id) {
              <tr class="cursor-pointer" (click)="router.navigate(['/sales', s.id])">
                <td><p class="font-bold text-slate-900 dark:text-slate-100">{{ s.reference }}</p><app-badge [value]="s.type" /></td>
                <td><div class="flex items-center gap-2"><img [src]="s.property?.cover?.src || ''" (error)="onImgError($event)" class="h-9 w-12 rounded-md object-cover" alt="" /><span class="max-w-56 truncate">{{ s.property?.title }}</span></div></td>
                @if (!auth.isCustomer()) {<td>{{ s.customer?.name }}</td>}
                <td class="font-bold whitespace-nowrap tabular-nums">{{ (s.agreed_price ?? s.offer_amount) | money: s.currency : true }}</td>
                <td class="min-w-28">
                  <div class="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"><div class="h-full rounded-full bg-emerald-500" [style.width.%]="pct(s)"></div></div>
                  <p class="mt-0.5 text-[11px] text-slate-500">{{ pct(s) }}%</p></td>
                <td><app-badge [value]="s.status" /></td>
                <td>{{ s.agent?.user?.name ?? '—' }}</td>
                <td class="whitespace-nowrap text-xs">{{ s.offer_date | date }}</td>
              </tr>
            } @empty {<tr><td colspan="8" class="py-10 text-center text-slate-500">No deals yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="deals" (go)="load($event)" />
    </div>
  `,
})
export class SaleList implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly page = signal<Paginated<Sale> | null>(null);
  protected readonly stages = DEAL_STAGES;
  protected readonly onImgError = onImgError;
  q = '';
  status = '';

  async ngOnInit(): Promise<void> {
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.page.set(await this.api.get<Paginated<Sale>>('sales', { page, q: this.q, status: this.status }));
  }

  pct(s: Sale): number {
    const total = Number(s.agreed_price ?? s.offer_amount);
    return total ? Math.min(100, Math.round((s.amount_paid / total) * 100)) : 0;
  }
}
