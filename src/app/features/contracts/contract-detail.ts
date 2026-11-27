import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Contract } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

@Component({
  selector: 'app-contract-detail',
  imports: [FormsModule, RouterLink, DatePipe, Badge, Icon, ...FORMAT_PIPES],
  template: `
    @if (c(); as c) {
      <div class="page max-w-5xl">
        <a routerLink="/contracts" class="mb-4 inline-flex items-center gap-1 text-sm font-bold text-brand-700 dark:text-brand-300"><app-icon name="arrowLeft" size="h-4 w-4" /> Contracts</a>
        <div class="mb-5 flex flex-wrap items-start justify-between gap-4">
          <div><p class="text-xs font-bold tracking-widest text-slate-400 uppercase">{{ c.number }} · {{ c.type | label }}</p>
            <h1 class="page-title">{{ c.title }}</h1>
            <p class="page-lede">{{ c.customer?.name }} · {{ c.property?.title }} @if (c.sale) {· <a [routerLink]="['/sales', c.sale_id]" class="font-bold text-brand-700 dark:text-brand-300">{{ c.sale.reference }}</a>}</p></div>
          <div class="flex flex-wrap items-center gap-2"><app-badge [value]="c.status" />
            <button type="button" class="btn btn-ghost" (click)="pdf()"><app-icon name="download" size="h-4 w-4" /> PDF</button>
            @if (canEdit()) {<button type="button" class="btn btn-ghost" (click)="editing.set(!editing())"><app-icon name="edit" size="h-4 w-4" /> {{ editing() ? 'Preview' : 'Edit' }}</button>}
            @if (auth.isStaff() && c.status === 'draft') {<button type="button" class="btn btn-primary" (click)="send()"><app-icon name="send" size="h-4 w-4" /> Send for signature</button>}
          </div>
        </div>

        <div class="grid gap-5 lg:grid-cols-[1fr_18rem]">
          <article class="card p-6 sm:p-10">
            @if (editing()) {
              <input class="input mb-3 text-lg font-bold" [(ngModel)]="draft.title" />
              <textarea class="input min-h-[60vh] font-mono text-sm leading-relaxed" [(ngModel)]="draft.body"></textarea>
              <div class="mt-3 flex justify-end"><button type="button" class="btn btn-primary" (click)="save()" [disabled]="busy()">Save draft</button></div>
            } @else {
              <div class="mb-6 flex items-center justify-between border-b-4 border-brand-500 pb-4">
                <div class="flex items-center gap-3"><img [src]="tenant.current()?.brand?.logo_url || '/willsrems-logo.png'" class="h-10 w-10 rounded-lg object-contain" alt="" />
                  <p class="text-lg font-black text-brand-700 dark:text-brand-300">{{ tenant.current()?.brand?.display_name }}</p></div>
                <p class="text-right text-xs text-slate-500">{{ c.number }}<br />{{ c.created_at | date: 'd MMMM y' }}</p>
              </div>
              <h2 class="mb-4 text-center text-lg font-extrabold uppercase">{{ c.title }}</h2>
              <div class="font-serif text-[15px] leading-7 whitespace-pre-line text-slate-700 dark:text-slate-200">{{ c.body }}</div>
              <div class="mt-10 grid gap-8 sm:grid-cols-2">
                <div><p class="text-xs font-bold text-slate-400 uppercase">Customer</p>
                  @if (c.customer_signed_at) {<p class="mt-2 font-serif text-2xl text-brand-800 italic dark:text-brand-200">{{ c.customer_signature }}</p><p class="text-xs text-slate-500">Signed {{ c.customer_signed_at | date: 'd MMM y, HH:mm' }}</p>}
                  @else {<div class="mt-8 border-t border-slate-400"></div><p class="text-xs text-slate-500">{{ c.customer?.name }}</p>}</div>
                <div><p class="text-xs font-bold text-slate-400 uppercase">For the agency</p>
                  @if (c.agency_signed_at) {<p class="mt-2 font-serif text-2xl text-brand-800 italic dark:text-brand-200">{{ c.agency_signature }}</p><p class="text-xs text-slate-500">Signed {{ c.agency_signed_at | date: 'd MMM y, HH:mm' }}</p>}
                  @else {<div class="mt-8 border-t border-slate-400"></div><p class="text-xs text-slate-500">Authorised signatory</p>}</div>
              </div>
            }
          </article>

          <aside class="space-y-4">
            <div class="card space-y-2 p-5 text-sm">
              <p><span class="text-slate-400">Value:</span> <strong>{{ c.value | money: c.currency }}</strong></p>
              @if (c.start_date) {<p><span class="text-slate-400">Term:</span> {{ c.start_date | date }} → {{ c.end_date | date }}</p>}
              <p><span class="text-slate-400">Agent:</span> {{ c.agent?.user?.name ?? '—' }}</p>
              <p><span class="text-slate-400">Sent:</span> {{ c.sent_at ? (c.sent_at | date: 'd MMM y') : '—' }}</p>
            </div>
            @if (canSign()) {
              <form class="card space-y-3 p-5" (ngSubmit)="sign()">
                <h2 class="card-title">{{ auth.isCustomer() ? 'Sign this contract' : 'Countersign' }}</h2>
                <p class="text-xs text-slate-500">Type your full legal name. This is a binding electronic signature.</p>
                <input class="input font-serif text-lg italic" name="sig" [(ngModel)]="signature" required />
                <label class="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300"><input type="checkbox" name="ok" [(ngModel)]="accept" class="mt-0.5 accent-brand-600" /> I have read and agree to the terms above.</label>
                <button class="btn btn-success w-full" [disabled]="!accept || !signature || busy()"><app-icon name="pen" size="h-4 w-4" /> Sign</button>
              </form>
            }
            @if (auth.isStaff() && ['signed','active'].includes(c.status)) {
              <button type="button" class="btn btn-ghost w-full text-red-600" (click)="setStatus('terminated')">Terminate</button>
            }
          </aside>
        </div>
      </div>
    }
  `,
})
export class ContractDetail implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly tenant = inject(TenantService);
  readonly id = input.required<string>();
  protected readonly c = signal<Contract | null>(null);
  protected readonly editing = signal(false);
  protected readonly busy = signal(false);
  protected readonly canEdit = computed(() => this.auth.isStaff() && ['draft', 'sent'].includes(this.c()?.status ?? ''));
  protected readonly canSign = computed(() => {
    const c = this.c();
    if (!c) return false;
    if (this.auth.isCustomer()) return c.status === 'sent' && !c.customer_signed_at;
    return this.auth.isBrokerOrAdmin() && ['draft', 'sent'].includes(c.status) && !c.agency_signed_at;
  });
  draft = { title: '', body: '' };
  signature = '';
  accept = false;

  async ngOnInit(): Promise<void> {
    await this.load();
    this.signature = this.auth.currentUser()?.name ?? '';
  }

  async load(): Promise<void> {
    const c = (await this.api.get<{ data: Contract }>(`contracts/${this.id()}`)).data;
    this.c.set(c);
    this.draft = { title: c.title, body: c.body };
  }

  async save(): Promise<void> {
    await this.act(() => this.api.patch(`contracts/${this.id()}`, this.draft), 'Draft saved.');
    this.editing.set(false);
  }

  async send(): Promise<void> {
    await this.act(() => this.api.post(`contracts/${this.id()}/send`), 'Sent to the customer for signature.');
  }

  async sign(): Promise<void> {
    await this.act(() => this.api.post(`contracts/${this.id()}/sign`, { signature: this.signature, accept: true }), 'Signed.');
  }

  async setStatus(status: string): Promise<void> {
    if (confirm(`Mark this contract as ${status}?`)) await this.act(() => this.api.patch(`contracts/${this.id()}`, { status }), 'Updated.');
  }

  async pdf(): Promise<void> {
    await this.api.download(`contracts/${this.id()}/pdf`, `${this.c()!.number}.pdf`);
  }

  private async act(fn: () => Promise<unknown>, ok: string): Promise<void> {
    this.busy.set(true);
    try {
      await fn();
      this.toast.success(ok);
      await this.load();
    } catch (e) {
      this.toast.error(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
