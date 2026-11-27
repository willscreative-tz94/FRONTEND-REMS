import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Customer, Paginated } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { TenantService } from '../../core/services/tenant.service';
import { Avatar } from '../../shared/components/avatar';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { Pager } from '../../shared/components/pager';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';
import { CustomerForm } from './customer-form';

@Component({
  selector: 'app-customer-list',
  imports: [FormsModule, Avatar, Badge, Icon, Pager, CustomerForm, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head">
        <div><h1 class="page-title">Customers</h1><p class="page-lede">Buyers, tenants, investors, sellers and landlords.</p></div>
        <button type="button" class="btn btn-primary" (click)="showForm.set(true)"><app-icon name="plus" size="h-4 w-4" /> New customer</button>
      </div>
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <input class="input max-w-xs" placeholder="Search name, email, phone" [(ngModel)]="q" (keyup.enter)="load(1)" />
        @for (s of statuses; track s) {<button type="button" class="chip capitalize" [class.chip-active]="status === s" (click)="status = status === s ? '' : s; load(1)">{{ s }}</button>}
        <select class="input w-auto" [(ngModel)]="type" (change)="load(1)"><option value="">All types</option>@for (t of ['buyer','tenant','investor','seller','landlord']; track t) {<option [value]="t">{{ t }}</option>}</select>
      </div>
      <div class="card overflow-x-auto">
        <table class="table">
          <thead><tr><th>Customer</th><th>Type</th><th>Status</th><th>Budget</th><th>Looking for</th><th>Agent</th><th class="text-center">Viewings</th><th class="text-center">Deals</th></tr></thead>
          <tbody>
            @for (c of page()?.data ?? []; track c.id) {
              <tr class="cursor-pointer" (click)="router.navigate(['/customers', c.id])">
                <td><div class="flex items-center gap-3"><app-avatar [name]="c.name" size="h-8 w-8" /><div><p class="font-bold text-slate-900 dark:text-slate-100">{{ c.name }}</p><p class="text-xs text-slate-500">{{ c.phone }} · {{ c.email }}</p></div></div></td>
                <td class="capitalize">{{ c.type }}</td>
                <td><app-badge [value]="c.status" /></td>
                <td class="whitespace-nowrap tabular-nums">{{ c.budget_min | money: cur() : true }} – {{ c.budget_max | money: cur() : true }}</td>
                <td class="max-w-48 truncate text-xs">{{ c.preferred_type }} · {{ c.preferred_locations }}</td>
                <td>{{ c.assigned_agent?.user?.name ?? '—' }}</td>
                <td class="text-center">{{ c.viewings_count }}</td>
                <td class="text-center">{{ c.sales_count }}</td>
              </tr>
            } @empty {<tr><td colspan="8" class="py-10 text-center text-slate-500">No customers found.</td></tr>}
          </tbody>
        </table>
      </div>
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="customers" (go)="load($event)" />
    </div>
    @if (showForm()) {<app-customer-form (closed)="showForm.set(false)" (saved)="showForm.set(false); router.navigate(['/customers', $event.id])" />}
  `,
})
export class CustomerList implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly router = inject(Router);
  protected readonly cur = inject(TenantService).currency;
  protected readonly page = signal<Paginated<Customer> | null>(null);
  protected readonly showForm = signal(false);
  protected readonly statuses = ['lead', 'active', 'negotiating', 'closed', 'lost'];
  q = '';
  status = '';
  type = '';

  async ngOnInit(): Promise<void> {
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.page.set(await this.api.get<Paginated<Customer>>('customers', { page, q: this.q, status: this.status, type: this.type }));
  }
}
