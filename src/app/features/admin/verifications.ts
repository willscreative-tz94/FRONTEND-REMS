import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { Agent, Customer, DocumentFile, Property } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError, onImgError } from '../../core/utils/format';
import { Avatar } from '../../shared/components/avatar';
import { Icon } from '../../shared/components/icon';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

interface Queue {
  properties: (Property & { documents_count: number })[];
  agents: (Agent & { documents_count: number })[];
  documents: DocumentFile[];
  customers: (Customer & { documents_count: number })[];
  counts: Record<string, number>;
}

/** Admin & verifications: approve or reject listings, agents, documents and customer KYC. */
@Component({
  selector: 'app-verifications',
  imports: [RouterLink, NgTemplateOutlet, DatePipe, Avatar, Icon, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head"><div><h1 class="page-title">Verifications</h1><p class="page-lede">Only verified listings and agents build trust with buyers. Review what's waiting.</p></div></div>
      @if (q(); as q) {
        <div class="tabs mb-5 w-fit">
          @for (t of tabs; track t[0]) {<button type="button" class="tab" [class.tab-active]="tab() === t[0]" (click)="tab.set(t[0])">{{ t[1] }} <span class="ml-1 rounded-full bg-accent-500 px-1.5 text-[10px] font-bold text-white" [class.hidden]="!q.counts[t[0]]">{{ q.counts[t[0]] }}</span></button>}
        </div>

        @switch (tab()) {
          @case ('properties') {
            <div class="space-y-3">
              @for (p of q.properties; track p.id) {
                <div class="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <img [src]="p.cover?.src || ''" (error)="onImgError($event)" class="h-20 w-28 rounded-xl object-cover" alt="" />
                  <div class="min-w-0 flex-1"><a [routerLink]="['/properties', p.id]" class="font-bold hover:text-brand-700">{{ p.title }}</a>
                    <p class="text-xs text-slate-500">{{ p.reference }} · {{ p.city }} · {{ p.price | money: p.currency }} · by {{ p.agent?.user?.name }}</p>
                    <p class="text-xs" [class]="p.documents_count ? 'text-emerald-600' : 'text-amber-600'">{{ p.documents_count }} supporting document(s)</p></div>
                  <ng-container *ngTemplateOutlet="actions; context: { type: 'property', id: p.id }" />
                </div>
              } @empty {<p class="empty">No listings waiting. 🎉</p>}
            </div>
          }
          @case ('agents') {
            <div class="space-y-3">
              @for (a of q.agents; track a.id) {
                <div class="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <app-avatar [name]="a.user?.name" [src]="a.user?.avatar_url" size="h-12 w-12" />
                  <div class="min-w-0 flex-1"><a [routerLink]="['/agents', a.id]" class="font-bold hover:text-brand-700">{{ a.user?.name }}</a>
                    <p class="text-xs text-slate-500">{{ a.type }} · licence {{ a.license_number || 'not provided' }} · exp {{ a.license_expiry ? (a.license_expiry | date: 'MMM y') : '—' }}</p>
                    <p class="text-xs text-slate-500">{{ a.user?.email }} · {{ a.documents_count }} document(s)</p></div>
                  <ng-container *ngTemplateOutlet="actions; context: { type: 'agent', id: a.id }" />
                </div>
              } @empty {<p class="empty">No agents waiting.</p>}
            </div>
          }
          @case ('documents') {
            <div class="space-y-3">
              @for (d of q.documents; track d.id) {
                <div class="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <span class="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"><app-icon name="folder" /></span>
                  <div class="min-w-0 flex-1"><p class="font-bold">{{ d.name }}</p>
                    <p class="text-xs text-slate-500 capitalize">{{ d.category | label }} · {{ d.documentable?.name ?? d.documentable?.title ?? '' }} · uploaded by {{ d.uploader?.name }} {{ d.created_at | ago }}</p></div>
                  <button type="button" class="btn btn-ghost btn-sm" (click)="download(d)"><app-icon name="eye" size="h-4 w-4" /> Open</button>
                  <ng-container *ngTemplateOutlet="actions; context: { type: 'document', id: d.id }" />
                </div>
              } @empty {<p class="empty">No documents waiting.</p>}
            </div>
          }
          @case ('customers') {
            <div class="space-y-3">
              @for (c of q.customers; track c.id) {
                <div class="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center">
                  <app-avatar [name]="c.name" size="h-12 w-12" />
                  <div class="min-w-0 flex-1"><a [routerLink]="['/customers', c.id]" class="font-bold hover:text-brand-700">{{ c.name }}</a>
                    <p class="text-xs text-slate-500">ID {{ c.national_id || '—' }} · {{ c.documents_count }} document(s) · {{ c.email }}</p></div>
                  <ng-container *ngTemplateOutlet="actions; context: { type: 'customer', id: c.id }" />
                </div>
              } @empty {<p class="empty">No KYC checks waiting.</p>}
            </div>
          }
        }
      } @else {<p class="empty">Loading…</p>}
    </div>

    <ng-template #actions let-type="type" let-id="id">
      <div class="flex gap-2">
        <button type="button" class="btn btn-success btn-sm" (click)="decide(type, id, 'approve')"><app-icon name="check" size="h-4 w-4" /> Approve</button>
        <button type="button" class="btn btn-ghost btn-sm text-red-600" (click)="decide(type, id, 'reject')"><app-icon name="x" size="h-4 w-4" /> Reject</button>
      </div>
    </ng-template>
  `,
})
export class Verifications implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly q = signal<Queue | null>(null);
  protected readonly tab = signal('properties');
  protected readonly tabs = [['properties', 'Listings'], ['agents', 'Agents'], ['documents', 'Documents'], ['customers', 'Customer KYC']];
  protected readonly onImgError = onImgError;

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.q.set((await this.api.get<{ data: Queue }>('verifications')).data);
  }

  async decide(type: string, id: number, decision: 'approve' | 'reject'): Promise<void> {
    let reason: string | null = null;
    if (decision === 'reject') {
      reason = prompt('Reason for rejection (sent to the submitter):');
      if (!reason) return;
    }
    try {
      await this.api.post(`verifications/${type}/${id}`, { decision, reason });
      this.toast.success(decision === 'approve' ? 'Approved ✓' : 'Rejected.');
      await this.load();
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }

  async download(d: DocumentFile): Promise<void> {
    await this.api.download(`documents/${d.id}/download`, d.name);
  }
}
