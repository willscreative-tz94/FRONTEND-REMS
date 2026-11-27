import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Paginated, Viewing } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError, onImgError } from '../../core/utils/format';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { Pager } from '../../shared/components/pager';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

@Component({
  selector: 'app-viewings',
  imports: [FormsModule, RouterLink, DatePipe, Badge, Icon, Pager, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head">
        <div><h1 class="page-title">Viewings</h1><p class="page-lede">{{ auth.isCustomer() ? 'Your property visits.' : 'Confirm requests, avoid clashes and capture feedback after each visit.' }}</p></div>
        <a routerLink="/properties" class="btn btn-primary"><app-icon name="calendar" size="h-4 w-4" /> Book from a listing</a>
      </div>
      <div class="mb-5 flex flex-wrap gap-2">
        <div class="tabs">
          @for (t of tabs; track t[0]) {<button type="button" class="tab" [class.tab-active]="tab() === t[0]" (click)="tab.set(t[0]); load(1)">{{ t[1] }}</button>}
        </div>
      </div>

      @for (group of grouped(); track group.day) {
        <h2 class="mt-6 mb-2 text-xs font-extrabold tracking-widest text-slate-400 uppercase">{{ group.day }}</h2>
        <div class="space-y-3">
          @for (v of group.items; track v.id) {
            <div class="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
              <div class="flex w-20 shrink-0 flex-col items-center justify-center rounded-xl bg-brand-50 py-2 dark:bg-brand-500/10">
                <span class="text-lg font-black text-brand-800 dark:text-white">{{ v.scheduled_at | date: 'HH:mm' }}</span>
                <span class="text-[10px] font-bold text-brand-600 uppercase dark:text-brand-300">{{ v.duration_minutes }} min</span>
              </div>
              <img [src]="v.property?.cover?.src || ''" (error)="onImgError($event)" class="hidden h-16 w-24 rounded-lg object-cover sm:block" alt="" />
              <div class="min-w-0 flex-1">
                <a [routerLink]="['/properties', v.property_id]" class="block truncate font-bold text-slate-900 hover:text-brand-700 dark:text-white">{{ v.property?.title }}</a>
                <p class="text-xs text-slate-500"><app-icon name="pin" size="h-3 w-3" /> {{ v.property?.address }}, {{ v.property?.city }}</p>
                <p class="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  @if (!auth.isCustomer()) {<strong>{{ v.customer?.name }}</strong> · {{ v.customer?.phone }} · }
                  Agent: {{ v.agent?.user?.name ?? 'Unassigned' }} · {{ v.type | label }}
                </p>
                @if (v.customer_notes) {<p class="mt-1 text-xs text-slate-500 italic">“{{ v.customer_notes }}”</p>}
                @if (v.feedback) {<p class="mt-1 text-xs text-emerald-700 dark:text-emerald-300">Feedback: {{ v.feedback }} @if (v.interest_level) {· interest {{ v.interest_level }}/5}</p>}
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <app-badge [value]="v.status" />
                @if (auth.isStaff()) {
                  @if (v.status === 'requested') {<button type="button" class="btn btn-success btn-sm" (click)="update(v, { status: 'confirmed' })">Confirm</button>}
                  @if (v.status === 'confirmed' || v.status === 'requested') {
                    <button type="button" class="btn btn-ghost btn-sm" (click)="openFeedback(v)">Complete</button>
                    <button type="button" class="btn btn-ghost btn-sm" (click)="update(v, { status: 'no_show' })">No-show</button>
                  }
                }
                @if (v.status === 'requested' || v.status === 'confirmed') {<button type="button" class="btn btn-ghost btn-sm text-red-600" (click)="cancel(v)">Cancel</button>}
                @if (auth.isCustomer() && v.status === 'completed' && !v.feedback) {<button type="button" class="btn btn-ghost btn-sm" (click)="openFeedback(v)">Rate visit</button>}
                @if (v.property?.latitude) {<a [href]="'https://www.google.com/maps/dir/?api=1&destination=' + v.property?.latitude + ',' + v.property?.longitude" target="_blank" rel="noopener" class="btn btn-ghost btn-sm" title="Directions"><app-icon name="map" size="h-4 w-4" /></a>}
              </div>
            </div>
          }
        </div>
      } @empty {<p class="empty">{{ loading() ? 'Loading…' : 'No viewings here.' }}</p>}
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="viewings" (go)="load($event)" />
    </div>

    @if (fb(); as v) {
      <div class="modal-backdrop" (click)="fb.set(null)">
        <form class="modal space-y-4" (click)="$event.stopPropagation()" (ngSubmit)="saveFeedback(v)">
          <h2 class="text-lg font-extrabold">{{ auth.isCustomer() ? 'How was the visit?' : 'Complete viewing' }}</h2>
          <p class="text-sm text-slate-500">{{ v.property?.title }}</p>
          <div><label class="label">Interest level</label>
            <div class="flex gap-1">@for (n of [1,2,3,4,5]; track n) {<button type="button" class="text-2xl" [class]="n <= rating ? 'text-amber-400' : 'text-slate-300'" (click)="rating = n">★</button>}</div></div>
          <div><label class="label">Feedback</label><textarea class="input" rows="3" name="f" [(ngModel)]="feedback"></textarea></div>
          @if (auth.isStaff()) {<div><label class="label">Agent notes (internal)</label><textarea class="input" rows="2" name="an" [(ngModel)]="agentNotes"></textarea></div>}
          <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" (click)="fb.set(null)">Cancel</button><button class="btn btn-primary">Save</button></div>
        </form>
      </div>
    }
  `,
})
export class Viewings implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly page = signal<Paginated<Viewing> | null>(null);
  protected readonly tab = signal('upcoming');
  protected readonly loading = signal(false);
  protected readonly fb = signal<Viewing | null>(null);
  protected readonly onImgError = onImgError;
  protected readonly tabs = [['upcoming', 'Upcoming'], ['requested', 'Requests'], ['completed', 'Completed'], ['all', 'All']];
  rating = 0;
  feedback = '';
  agentNotes = '';

  protected readonly grouped = computed(() => {
    const groups = new Map<string, Viewing[]>();
    for (const v of this.page()?.data ?? []) {
      const day = new Date(v.scheduled_at).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      groups.set(day, [...(groups.get(day) ?? []), v]);
    }
    return [...groups].map(([day, items]) => ({ day, items }));
  });

  async ngOnInit(): Promise<void> {
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.loading.set(true);
    const t = this.tab();
    const params = t === 'upcoming' ? { upcoming: 1 } : t === 'all' ? {} : { status: t === 'completed' ? 'completed,no_show' : t };
    try {
      this.page.set(await this.api.get<Paginated<Viewing>>('viewings', { ...params, page }));
    } finally {
      this.loading.set(false);
    }
  }

  async update(v: Viewing, body: Record<string, unknown>): Promise<void> {
    try {
      await this.api.patch(`viewings/${v.id}`, body);
      this.toast.success('Viewing updated.');
      await this.load(this.page()?.current_page ?? 1);
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }

  async cancel(v: Viewing): Promise<void> {
    if (confirm('Cancel this viewing?')) await this.update(v, { status: 'cancelled' });
  }

  openFeedback(v: Viewing): void {
    this.rating = v.interest_level ?? 0;
    this.feedback = v.feedback ?? '';
    this.agentNotes = v.agent_notes ?? '';
    this.fb.set(v);
  }

  async saveFeedback(v: Viewing): Promise<void> {
    const body: Record<string, unknown> = { feedback: this.feedback, interest_level: this.rating || null };
    if (this.auth.isStaff()) Object.assign(body, { status: 'completed', agent_notes: this.agentNotes });
    this.fb.set(null);
    await this.update(v, body);
  }
}
