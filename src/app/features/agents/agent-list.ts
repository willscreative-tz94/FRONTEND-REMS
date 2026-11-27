import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Agent, Paginated } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Avatar } from '../../shared/components/avatar';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { Pager } from '../../shared/components/pager';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

@Component({
  selector: 'app-agent-list',
  imports: [FormsModule, RouterLink, Avatar, Badge, Icon, Pager, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head">
        <div><h1 class="page-title">Agents & brokers</h1><p class="page-lede">{{ auth.isCustomer() ? 'Verified agents ready to help you.' : 'Teams, licences, verification and performance.' }}</p></div>
        @if (auth.isBrokerOrAdmin()) {<button type="button" class="btn btn-primary" (click)="openNew()"><app-icon name="plus" size="h-4 w-4" /> Add {{ auth.role() === 'broker' ? 'team agent' : 'agent' }}</button>}
      </div>

      <div class="mb-5 flex flex-wrap items-center gap-2">
        <input class="input max-w-xs" placeholder="Search name or email" [(ngModel)]="q" (keyup.enter)="load(1)" />
        @for (t of [['', 'All'], ['broker', 'Brokers'], ['agent', 'Agents']]; track t[0]) {<button type="button" class="chip" [class.chip-active]="type === t[0]" (click)="type = t[0]; load(1)">{{ t[1] }}</button>}
        @if (auth.isAdmin()) {@for (s of ['pending', 'verified']; track s) {<button type="button" class="chip capitalize" [class.chip-active]="status === s" (click)="status = status === s ? '' : s; load(1)">{{ s }}</button>}}
      </div>

      <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        @for (a of page()?.data ?? []; track a.id) {
          <a [routerLink]="['/agents', a.id]" class="card group p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
            <div class="flex items-start gap-4">
              <app-avatar [name]="a.user?.name" [src]="a.user?.avatar_url" size="h-14 w-14" text="text-base" />
              <div class="min-w-0 flex-1">
                <p class="truncate font-extrabold text-slate-900 group-hover:text-brand-700 dark:text-white">{{ a.user?.name }}</p>
                <p class="truncate text-xs text-slate-500">{{ a.specialization || 'Property agent' }}</p>
                <div class="mt-2 flex flex-wrap gap-1.5"><app-badge [value]="a.type" />@if (auth.isStaff()) {<app-badge [value]="a.verification_status" />}</div>
              </div>
              @if (+a.rating > 0) {<span class="flex items-center gap-0.5 text-sm font-extrabold text-amber-500"><app-icon name="star" size="h-4 w-4" />{{ a.rating }}</span>}
            </div>
            <div class="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-center dark:border-slate-800">
              <div><p class="text-lg font-extrabold">{{ a.active_listings_count ?? 0 }}</p><p class="text-[10px] font-bold text-slate-400 uppercase">Listings</p></div>
              <div><p class="text-lg font-extrabold">{{ a.closed_deals_count ?? 0 }}</p><p class="text-[10px] font-bold text-slate-400 uppercase">Closed</p></div>
              <div><p class="text-lg font-extrabold">{{ a.upcoming_viewings_count ?? 0 }}</p><p class="text-[10px] font-bold text-slate-400 uppercase">Viewings</p></div>
            </div>
            @if (a.broker) {<p class="mt-3 text-xs text-slate-500">Team of {{ a.broker.user?.name }}</p>}
          </a>
        } @empty {<p class="empty sm:col-span-2 xl:col-span-3">No agents found.</p>}
      </div>
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="agents" (go)="load($event)" />
    </div>

    @if (showNew()) {
      <div class="modal-backdrop" (click)="showNew.set(false)">
        <form class="modal space-y-4" (click)="$event.stopPropagation()" (ngSubmit)="create()">
          <h2 class="text-lg font-extrabold">Add agent</h2>
          <div class="grid gap-3 sm:grid-cols-2">
            <div class="sm:col-span-2"><label class="label">Full name</label><input class="input" name="n" [(ngModel)]="n.name" required /></div>
            <div><label class="label">Email</label><input class="input" type="email" name="e" [(ngModel)]="n.email" required /></div>
            <div><label class="label">Phone</label><input class="input" name="p" [(ngModel)]="n.phone" /></div>
            @if (auth.isAdmin()) {
              <div><label class="label">Type</label><select class="input" name="t" [(ngModel)]="n.type"><option value="agent">Agent</option><option value="broker">Broker</option></select></div>
              <div><label class="label">Broker / team</label><select class="input" name="b" [(ngModel)]="n.broker_id"><option [ngValue]="null">— None —</option>@for (b of brokers(); track b.id) {<option [ngValue]="b.id">{{ b.user?.name }}</option>}</select></div>
              <div><label class="label">Commission %</label><input class="input" type="number" step="0.25" name="c" [(ngModel)]="n.commission_rate" /></div>
            }
            <div><label class="label">Licence no.</label><input class="input" name="l" [(ngModel)]="n.license_number" /></div>
            <div><label class="label">Specialisation</label><input class="input" name="s" [(ngModel)]="n.specialization" /></div>
            <div class="sm:col-span-2"><label class="label">Temporary password</label><input class="input" name="pw" [(ngModel)]="n.password" minlength="8" required /></div>
          </div>
          <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" (click)="showNew.set(false)">Cancel</button><button class="btn btn-primary" [disabled]="busy()">Add agent</button></div>
        </form>
      </div>
    }
  `,
})
export class AgentList implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly tenant = inject(TenantService);
  protected readonly auth = inject(AuthService);
  protected readonly page = signal<Paginated<Agent> | null>(null);
  protected readonly brokers = signal<Agent[]>([]);
  protected readonly showNew = signal(false);
  protected readonly busy = signal(false);
  q = '';
  type = '';
  status = '';
  n = { name: '', email: '', phone: '', type: 'agent', broker_id: null as number | null, commission_rate: 3, license_number: '', specialization: '', password: 'Welcome123!' };

  async ngOnInit(): Promise<void> {
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.page.set(await this.api.get<Paginated<Agent>>('agents', { page, q: this.q, type: this.type, verification_status: this.status, per_page: 12 }));
  }

  async openNew(): Promise<void> {
    this.n.commission_rate = Number(this.tenant.current()?.default_commission_rate ?? 3);
    if (this.auth.isAdmin()) this.brokers.set((await this.api.get<{ data: Agent[] }>('agents', { all: 1, type: 'broker' })).data);
    this.showNew.set(true);
  }

  async create(): Promise<void> {
    this.busy.set(true);
    try {
      await this.api.post('agents', this.n);
      this.toast.success('Agent added. Share the temporary password with them.');
      this.showNew.set(false);
      await this.load(1);
    } catch (e) {
      this.toast.error(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
