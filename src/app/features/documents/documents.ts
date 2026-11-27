import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DocumentFile, Paginated } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { Pager } from '../../shared/components/pager';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

const CATEGORIES = ['title_deed', 'id_document', 'tax_certificate', 'sale_agreement', 'lease_agreement', 'valuation_report', 'survey_plan', 'building_permit', 'receipt', 'agent_license', 'other'];

@Component({
  selector: 'app-documents',
  imports: [FormsModule, DatePipe, Badge, Icon, Pager, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head">
        <div><h1 class="page-title">Documents</h1><p class="page-lede">{{ auth.isCustomer() ? 'Upload your ID and supporting documents for verification.' : 'Title deeds, IDs, permits, licences and receipts — stored privately and verified by admins.' }}</p></div>
        <button type="button" class="btn btn-primary" (click)="show.set(true)"><app-icon name="upload" size="h-4 w-4" /> Upload</button>
      </div>
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <input class="input max-w-xs" placeholder="Search name" [(ngModel)]="q" (keyup.enter)="load(1)" />
        <select class="input w-auto" [(ngModel)]="category" (change)="load(1)"><option value="">All categories</option>@for (c of categories; track c) {<option [value]="c">{{ c | label }}</option>}</select>
        @for (s of ['', 'pending', 'verified', 'rejected']; track s) {<button type="button" class="chip capitalize" [class.chip-active]="status === s" (click)="status = s; load(1)">{{ s || 'All' }}</button>}
      </div>
      <div class="card overflow-x-auto">
        <table class="table">
          <thead><tr><th>Document</th><th>Category</th><th>Belongs to</th><th>Uploaded</th><th>Status</th><th></th></tr></thead>
          <tbody>
            @for (d of page()?.data ?? []; track d.id) {
              <tr>
                <td><div class="flex items-center gap-3"><span class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300"><app-icon name="folder" size="h-4 w-4" /></span>
                  <div><p class="font-bold text-slate-900 dark:text-slate-100">{{ d.name }}</p><p class="text-[11px] text-slate-500">{{ size(d.size) }}</p></div></div></td>
                <td class="capitalize">{{ d.category | label }}</td>
                <td class="text-xs">{{ owner(d) }}</td>
                <td class="text-xs">{{ d.uploader?.name }}<br />{{ d.created_at | date: 'd MMM y' }}</td>
                <td><app-badge [value]="d.verification_status" />@if (d.rejection_reason) {<p class="mt-1 max-w-48 text-[11px] text-red-600">{{ d.rejection_reason }}</p>}</td>
                <td class="text-right whitespace-nowrap">
                  <button type="button" class="btn btn-ghost btn-sm" (click)="download(d)"><app-icon name="download" size="h-4 w-4" /></button>
                  @if (auth.isAdmin() || d.uploader?.id === auth.currentUser()?.id) {<button type="button" class="btn btn-ghost btn-sm text-red-600" (click)="remove(d)"><app-icon name="trash" size="h-4 w-4" /></button>}
                </td>
              </tr>
            } @empty {<tr><td colspan="6" class="py-10 text-center text-slate-500">No documents.</td></tr>}
          </tbody>
        </table>
      </div>
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="documents" (go)="load($event)" />
    </div>

    @if (show()) {
      <div class="modal-backdrop" (click)="show.set(false)">
        <form class="modal space-y-4" (click)="$event.stopPropagation()" (ngSubmit)="upload()">
          <h2 class="text-lg font-extrabold">Upload document</h2>
          <div><label class="label">Category</label><select class="input" name="c" [(ngModel)]="f.category">@for (c of categories; track c) {<option [value]="c">{{ c | label }}</option>}</select></div>
          <div><label class="label">Name</label><input class="input" name="n" [(ngModel)]="f.name" placeholder="Optional" /></div>
          <div><label class="label">Expires</label><input class="input" type="date" name="x" [(ngModel)]="f.expires_at" /></div>
          <label class="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 p-6 text-sm text-slate-500 hover:border-brand-400 dark:border-slate-700">
            <app-icon name="upload" size="h-7 w-7" />{{ file?.name || 'Choose a PDF, image or Word file (max 20 MB)' }}
            <input type="file" class="hidden" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx" (change)="file = $any($event.target).files[0]" /></label>
          <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" (click)="show.set(false)">Cancel</button><button class="btn btn-primary" [disabled]="!file || busy()">Upload</button></div>
        </form>
      </div>
    }
  `,
})
export class Documents implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly page = signal<Paginated<DocumentFile> | null>(null);
  protected readonly show = signal(false);
  protected readonly busy = signal(false);
  protected readonly categories = CATEGORIES;
  q = '';
  category = '';
  status = '';
  file: File | null = null;
  f = { category: 'id_document', name: '', expires_at: '' };

  async ngOnInit(): Promise<void> {
    if (this.auth.isStaff()) this.f.category = 'title_deed';
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.page.set(await this.api.get<Paginated<DocumentFile>>('documents', { page, q: this.q, category: this.category, verification_status: this.status }));
  }

  owner(d: DocumentFile): string {
    const type = (d.documentable_type ?? '').split('\\').pop();
    const o = d.documentable;
    return o ? `${type}: ${o.name ?? o.title ?? o.reference ?? '#' + o.id}` : '—';
  }

  size(bytes: number | null): string {
    if (!bytes) return '';
    return bytes > 1048576 ? (bytes / 1048576).toFixed(1) + ' MB' : Math.round(bytes / 1024) + ' KB';
  }

  async upload(): Promise<void> {
    if (!this.file) return;
    const fd = new FormData();
    fd.append('file', this.file);
    fd.append('category', this.f.category);
    if (this.f.name) fd.append('name', this.f.name);
    if (this.f.expires_at) fd.append('expires_at', this.f.expires_at);
    this.busy.set(true);
    try {
      await this.api.post('documents', fd);
      this.toast.success('Uploaded — awaiting verification.');
      this.show.set(false);
      this.file = null;
      await this.load(1);
    } catch (e) {
      this.toast.error(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }

  async download(d: DocumentFile): Promise<void> {
    await this.api.download(`documents/${d.id}/download`, d.name);
  }

  async remove(d: DocumentFile): Promise<void> {
    if (!confirm(`Delete ${d.name}?`)) return;
    try {
      await this.api.delete(`documents/${d.id}`);
      await this.load(this.page()?.current_page ?? 1);
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }
}
