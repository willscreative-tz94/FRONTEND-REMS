import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Contract, Paginated } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { Badge } from '../../shared/components/badge';
import { Pager } from '../../shared/components/pager';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

@Component({
  selector: 'app-contract-list',
  imports: [FormsModule, DatePipe, Badge, Pager, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head"><div><h1 class="page-title">Contracts</h1><p class="page-lede">Sale & lease agreements, mandates and offer letters — e-signed and archived as PDF. Generate new ones from a deal.</p></div></div>
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <input class="input max-w-xs" placeholder="Number or title" [(ngModel)]="q" (keyup.enter)="load(1)" />
        @for (s of ['', 'draft', 'sent', 'signed', 'active', 'expired', 'terminated']; track s) {<button type="button" class="chip capitalize" [class.chip-active]="status === s" (click)="status = s; load(1)">{{ s || 'All' }}</button>}
      </div>
      <div class="card overflow-x-auto">
        <table class="table">
          <thead><tr><th>Number</th><th>Title</th><th>Type</th>@if (!auth.isCustomer()) {<th>Customer</th>}<th>Value</th><th>Status</th><th>Signed</th></tr></thead>
          <tbody>
            @for (c of page()?.data ?? []; track c.id) {
              <tr class="cursor-pointer" (click)="router.navigate(['/contracts', c.id])">
                <td class="font-bold">{{ c.number }}</td><td class="max-w-72 truncate">{{ c.title }}</td><td class="capitalize">{{ c.type | label }}</td>
                @if (!auth.isCustomer()) {<td>{{ c.customer?.name }}</td>}
                <td class="font-semibold whitespace-nowrap tabular-nums">{{ c.value | money: c.currency : true }}</td>
                <td><app-badge [value]="c.status" /></td>
                <td class="text-xs">{{ c.customer_signed_at ? (c.customer_signed_at | date: 'd MMM y') : '—' }}</td>
              </tr>
            } @empty {<tr><td colspan="7" class="py-10 text-center text-slate-500">No contracts.</td></tr>}
          </tbody>
        </table>
      </div>
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="contracts" (go)="load($event)" />
    </div>
  `,
})
export class ContractList implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly page = signal<Paginated<Contract> | null>(null);
  q = '';
  status = '';

  async ngOnInit(): Promise<void> {
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.page.set(await this.api.get<Paginated<Contract>>('contracts', { page, q: this.q, status: this.status }));
  }
}
