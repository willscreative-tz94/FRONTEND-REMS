import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Agent } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Avatar } from '../../shared/components/avatar';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { PropertyCard } from '../../shared/components/property-card';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

@Component({
  selector: 'app-agent-detail',
  imports: [FormsModule, RouterLink, DatePipe, Avatar, Badge, Icon, PropertyCard, ...FORMAT_PIPES],
  template: `
    @if (a(); as a) {
      <div class="page">
        <a routerLink="/agents" class="mb-4 inline-flex items-center gap-1 text-sm font-bold text-brand-700 dark:text-brand-300"><app-icon name="arrowLeft" size="h-4 w-4" /> Agents</a>
        <div class="card overflow-hidden">
          <div class="h-28 bg-linear-to-r from-brand-950 via-brand-800 to-brand-600"></div>
          <div class="-mt-12 flex flex-wrap items-end gap-5 px-6 pb-6">
            <app-avatar [name]="a.user?.name" [src]="a.user?.avatar_url" size="h-24 w-24 ring-4 ring-white dark:ring-brand-900" text="text-2xl" />
            <div class="min-w-0 flex-1">
              <h1 class="text-2xl font-black text-slate-900 dark:text-white">{{ a.user?.name }}</h1>
              <p class="text-sm text-slate-500">{{ a.specialization }} · Licence {{ a.license_number || '—' }}@if (a.license_expiry) { (exp. {{ a.license_expiry | date: 'MMM y' }})}</p>
              <div class="mt-2 flex flex-wrap gap-1.5"><app-badge [value]="a.type" /><app-badge [value]="a.verification_status" />
                @if (+a.rating > 0) {<span class="badge bg-amber-50 text-amber-600 dark:bg-amber-500/10"><app-icon name="star" size="h-3 w-3" /> {{ a.rating }}</span>}</div>
            </div>
            <div class="flex gap-2">
              @if (a.user?.phone) {<a [href]="'tel:' + a.user?.phone" class="btn btn-ghost"><app-icon name="phone" size="h-4 w-4" /> Call</a>}
              @if (a.user?.email) {<a [href]="'mailto:' + a.user?.email" class="btn btn-ghost"><app-icon name="mail" size="h-4 w-4" /> Email</a>}
              @if (canEdit()) {<button type="button" class="btn btn-primary" (click)="startEdit()"><app-icon name="edit" size="h-4 w-4" /> Edit</button>}
            </div>
          </div>
        </div>

        @if (a.performance; as perf) {
          <div class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div class="stat"><p class="stat-label">Sales volume</p><p class="stat-value">{{ perf['sales_value'] | money: cur() : true }}</p></div>
            <div class="stat"><p class="stat-label">Commission pending</p><p class="stat-value">{{ perf['commission_pending'] | money: cur() : true }}</p></div>
            <div class="stat"><p class="stat-label">Commission paid</p><p class="stat-value">{{ perf['commission_paid'] | money: cur() : true }}</p></div>
            <div class="stat"><p class="stat-label">Viewings done</p><p class="stat-value">{{ perf['viewings_completed'] }}</p></div>
            <div class="stat"><p class="stat-label">Viewing → deal</p><p class="stat-value">{{ perf['conversion_rate'] }}%</p></div>
          </div>
        }

        <div class="mt-5 grid gap-5 lg:grid-cols-3">
          <section class="card p-5 lg:col-span-2">
            <h2 class="card-title mb-2">About</h2>
            <p class="text-sm leading-relaxed text-slate-600 dark:text-slate-300">{{ a.bio || 'No bio yet.' }}</p>
            <div class="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <p><span class="text-slate-400">Languages:</span> {{ a.languages?.join(', ') || '—' }}</p>
              <p><span class="text-slate-400">Areas:</span> {{ a.service_areas?.join(', ') || '—' }}</p>
              @if (auth.isStaff()) {<p><span class="text-slate-400">Commission:</span> {{ a.commission_rate }}% @if (a.broker_id) {· broker split {{ a.broker_split }}%}</p>}
              @if (a.broker) {<p><span class="text-slate-400">Broker:</span> <a [routerLink]="['/agents', a.broker.id]" class="font-bold text-brand-700 dark:text-brand-300">{{ a.broker.user?.name }}</a></p>}
            </div>
          </section>
          <section class="card p-5">
            @if (a.type === 'broker') {
              <h2 class="card-title mb-3">Team ({{ a.team_members?.length ?? 0 }})</h2>
              <ul class="space-y-2">@for (m of a.team_members ?? []; track m.id) {<li><a [routerLink]="['/agents', m.id]" class="flex items-center gap-2 text-sm font-semibold hover:text-brand-700"><app-avatar [name]="m.user?.name" size="h-7 w-7" text="text-[10px]" />{{ m.user?.name }}</a></li>}</ul>
            } @else if (a.documents) {
              <h2 class="card-title mb-3">Verification documents</h2>
              <ul class="space-y-2 text-sm">@for (d of a.documents; track d.id) {<li class="flex items-center justify-between gap-2"><span class="truncate">{{ d.name }}</span><app-badge [value]="d.verification_status" /></li>} @empty {<li class="text-slate-500">None uploaded.</li>}</ul>
              <a routerLink="/documents" class="mt-3 inline-block text-xs font-bold text-brand-700 dark:text-brand-300">Upload in Documents →</a>
            }
          </section>
        </div>

        <h2 class="mt-8 mb-3 text-lg font-extrabold text-brand-900 dark:text-white">Active listings</h2>
        <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          @for (p of a.listings ?? []; track p.id) {<app-property-card [property]="p" [showFavorite]="false" />} @empty {<p class="empty sm:col-span-2 xl:col-span-3">No active listings.</p>}
        </div>
      </div>

      @if (editing()) {
        <div class="modal-backdrop" (click)="editing.set(false)">
          <form class="modal space-y-3" (click)="$event.stopPropagation()" (ngSubmit)="save()">
            <h2 class="text-lg font-extrabold">Edit agent</h2>
            <div class="grid gap-3 sm:grid-cols-2">
              <div><label class="label">Name</label><input class="input" name="n" [(ngModel)]="e.name" /></div>
              <div><label class="label">Phone</label><input class="input" name="p" [(ngModel)]="e.phone" /></div>
              <div><label class="label">Licence no.</label><input class="input" name="l" [(ngModel)]="e.license_number" /></div>
              <div><label class="label">Licence expiry</label><input class="input" type="date" name="le" [(ngModel)]="e.license_expiry" /></div>
              <div class="sm:col-span-2"><label class="label">Specialisation</label><input class="input" name="s" [(ngModel)]="e.specialization" /></div>
              <div class="sm:col-span-2"><label class="label">Bio</label><textarea class="input" rows="3" name="b" [(ngModel)]="e.bio"></textarea></div>
              @if (auth.isAdmin()) {
                <div><label class="label">Type</label><select class="input" name="t" [(ngModel)]="e.type"><option value="agent">Agent</option><option value="broker">Broker</option></select></div>
                <div><label class="label">Commission %</label><input class="input" type="number" step="0.25" name="c" [(ngModel)]="e.commission_rate" /></div>
                <div><label class="label">Broker split %</label><input class="input" type="number" name="bs" [(ngModel)]="e.broker_split" /></div>
              }
            </div>
            <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" (click)="editing.set(false)">Cancel</button><button class="btn btn-primary">Save</button></div>
          </form>
        </div>
      }
    }
  `,
})
export class AgentDetail implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly cur = inject(TenantService).currency;
  readonly id = input.required<string>();
  protected readonly a = signal<Agent | null>(null);
  protected readonly editing = signal(false);
  protected readonly canEdit = computed(() => this.auth.isAdmin() || this.a()?.user_id === this.auth.currentUser()?.id || (this.auth.role() === 'broker' && this.a()?.broker_id === this.auth.currentUser()?.agent_id));
  e: Record<string, unknown> = {};

  async ngOnInit(): Promise<void> {
    this.a.set((await this.api.get<{ data: Agent }>(`agents/${this.id()}`)).data);
  }

  startEdit(): void {
    const a = this.a()!;
    this.e = { name: a.user?.name, phone: a.user?.phone, license_number: a.license_number, license_expiry: a.license_expiry?.slice(0, 10), specialization: a.specialization, bio: a.bio, type: a.type, commission_rate: a.commission_rate, broker_split: a.broker_split };
    this.editing.set(true);
  }

  async save(): Promise<void> {
    try {
      await this.api.patch(`agents/${this.id()}`, this.e);
      this.editing.set(false);
      this.toast.success('Agent updated.');
      await this.ngOnInit();
    } catch (err) {
      this.toast.error(apiError(err));
    }
  }
}
