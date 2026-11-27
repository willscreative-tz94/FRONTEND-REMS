import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Customer } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { Avatar } from '../../shared/components/avatar';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';
import { CustomerForm } from './customer-form';

@Component({
  selector: 'app-customer-detail',
  imports: [RouterLink, DatePipe, Avatar, Badge, Icon, CustomerForm, ...FORMAT_PIPES],
  template: `
    @if (c(); as c) {
      <div class="page">
        <a routerLink="/customers" class="mb-4 inline-flex items-center gap-1 text-sm font-bold text-brand-700 dark:text-brand-300"><app-icon name="arrowLeft" size="h-4 w-4" /> Customers</a>
        <div class="card flex flex-wrap items-center gap-5 p-6">
          <app-avatar [name]="c.name" size="h-16 w-16" text="text-lg" />
          <div class="min-w-0 flex-1">
            <h1 class="text-2xl font-black text-slate-900 dark:text-white">{{ c.name }}</h1>
            <p class="text-sm text-slate-500">{{ c.email }} · {{ c.phone }} @if (c.user_id) {· <span class="font-semibold text-emerald-600">portal account</span>}</p>
            <div class="mt-2 flex flex-wrap gap-1.5"><app-badge [value]="c.status" /><span class="badge bg-slate-100 capitalize text-slate-600 dark:bg-white/5 dark:text-slate-300">{{ c.type }}</span><span class="badge bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300">KYC {{ c.kyc_status }}</span></div>
          </div>
          <div class="flex gap-2">
            <button type="button" class="btn btn-ghost" (click)="message()"><app-icon name="chat" size="h-4 w-4" /> Message</button>
            <button type="button" class="btn btn-primary" (click)="editing.set(true)"><app-icon name="edit" size="h-4 w-4" /> Edit</button>
          </div>
        </div>

        <div class="mt-5 grid gap-5 lg:grid-cols-3">
          <section class="card space-y-3 p-5 text-sm">
            <h2 class="card-title">Requirements</h2>
            <p><span class="text-slate-400">Budget:</span> <strong>{{ c.budget_min | money: 'TZS' : true }} – {{ c.budget_max | money: 'TZS' : true }}</strong></p>
            <p><span class="text-slate-400">Type:</span> {{ c.preferred_type || '—' }} · {{ c.preferred_bedrooms ?? '—' }} bedrooms</p>
            <p><span class="text-slate-400">Areas:</span> {{ c.preferred_locations || '—' }}</p>
            <p><span class="text-slate-400">Source:</span> {{ c.source || '—' }}</p>
            <p><span class="text-slate-400">Agent:</span> {{ c.assigned_agent?.user?.name || 'Unassigned' }}</p>
            <p><span class="text-slate-400">National ID:</span> {{ c.national_id || '—' }}</p>
            <p><span class="text-slate-400">Last contact:</span> {{ c.last_contacted_at | ago }}</p>
            @if (c.notes) {<p class="rounded-xl bg-amber-50 p-3 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">{{ c.notes }}</p>}
            <a routerLink="/properties" [queryParams]="{ max_price: c.budget_max, property_type: c.preferred_type || '' }" class="btn btn-ghost btn-sm w-full">Find matching properties</a>
          </section>

          <div class="space-y-5 lg:col-span-2">
            <section class="card">
              <header class="card-head"><h2 class="card-title">Deals</h2></header>
              <ul class="divide-y divide-slate-100 dark:divide-slate-800">
                @for (s of c.sales ?? []; track s.id) {
                  <li><a [routerLink]="['/sales', s.id]" class="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-white/5">
                    <span class="min-w-0 flex-1"><span class="block truncate text-sm font-bold">{{ s.property?.title }}</span><span class="text-xs text-slate-500">{{ s.reference }} · {{ s.offer_date | date }}</span></span>
                    <span class="text-sm font-bold tabular-nums">{{ (s.agreed_price ?? s.offer_amount) | money: s.currency : true }}</span><app-badge [value]="s.status" /></a></li>
                } @empty {<li class="px-5 py-6 text-sm text-slate-500">No deals yet.</li>}
              </ul>
            </section>
            <section class="card">
              <header class="card-head"><h2 class="card-title">Viewings</h2></header>
              <ul class="divide-y divide-slate-100 dark:divide-slate-800">
                @for (v of c.viewings ?? []; track v.id) {
                  <li class="flex items-center gap-3 px-5 py-3"><span class="min-w-0 flex-1"><span class="block truncate text-sm font-bold">{{ v.property?.title }}</span><span class="text-xs text-slate-500">{{ v.scheduled_at | date: 'EEE d MMM y, HH:mm' }}@if (v.feedback) { · “{{ v.feedback }}”}</span></span>
                    @if (v.interest_level) {<span class="text-xs font-bold text-amber-500">★ {{ v.interest_level }}/5</span>}<app-badge [value]="v.status" /></li>
                } @empty {<li class="px-5 py-6 text-sm text-slate-500">No viewings yet.</li>}
              </ul>
            </section>
            <section class="card">
              <header class="card-head"><h2 class="card-title">Payments, contracts & documents</h2></header>
              <ul class="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                @for (p of c.payments ?? []; track p.id) {<li class="flex items-center gap-3 px-5 py-2.5"><app-icon name="card" size="h-4 w-4" class="text-slate-400" /><span class="flex-1">{{ p.reference }} · {{ p.purpose | label }}</span><strong>{{ p.amount | money: p.currency }}</strong><app-badge [value]="p.status" /></li>}
                @for (k of c.contracts ?? []; track k.id) {<li><a [routerLink]="['/contracts', k.id]" class="flex items-center gap-3 px-5 py-2.5 hover:bg-slate-50 dark:hover:bg-white/5"><app-icon name="contract" size="h-4 w-4" class="text-slate-400" /><span class="flex-1">{{ k.number }} · {{ k.title }}</span><app-badge [value]="k.status" /></a></li>}
                @for (d of c.documents ?? []; track d.id) {<li class="flex items-center gap-3 px-5 py-2.5"><app-icon name="folder" size="h-4 w-4" class="text-slate-400" /><span class="flex-1">{{ d.name }}</span><app-badge [value]="d.verification_status" /></li>}
              </ul>
            </section>
          </div>
        </div>
      </div>
      @if (editing()) {<app-customer-form [customer]="c" (closed)="editing.set(false)" (saved)="editing.set(false); load()" />}
    }
  `,
})
export class CustomerDetail implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  readonly id = input.required<string>();
  protected readonly c = signal<Customer | null>(null);
  protected readonly editing = signal(false);

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.c.set((await this.api.get<{ data: Customer }>(`customers/${this.id()}`)).data);
  }

  async message(): Promise<void> {
    const body = prompt(`Message to ${this.c()!.name}:`);
    if (!body) return;
    const res = await this.api.post<{ data: { id: number } }>('conversations', { customer_id: this.c()!.id, body });
    this.toast.success('Message sent.');
    void this.router.navigate(['/messages', res.data.id]);
  }
}
