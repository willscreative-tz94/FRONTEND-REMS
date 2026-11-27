import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuditEntry, Paginated } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { Pager } from '../../shared/components/pager';

@Component({
  selector: 'app-audit-log',
  imports: [FormsModule, DatePipe, Pager],
  template: `
    <div class="page">
      <div class="page-head"><div><h1 class="page-title">Audit log</h1><p class="page-lede">Who did what, and when, in this agency.</p></div></div>
      <div class="mb-4 flex flex-wrap gap-2">
        <input class="input max-w-xs" placeholder="Search description" [(ngModel)]="q" (keyup.enter)="load(1)" />
        @for (a of ['', 'property', 'sale', 'payment', 'contract', 'commission', 'verification', 'member']; track a) {<button type="button" class="chip capitalize" [class.chip-active]="action === a" (click)="action = a; load(1)">{{ a || 'All' }}</button>}
      </div>
      <div class="card overflow-x-auto">
        <table class="table">
          <thead><tr><th>When</th><th>Who</th><th>Action</th><th>Description</th><th>IP</th></tr></thead>
          <tbody>
            @for (e of page()?.data ?? []; track e.id) {
              <tr><td class="text-xs whitespace-nowrap">{{ e.created_at | date: 'd MMM y, HH:mm' }}</td><td class="font-semibold">{{ e.user?.name ?? 'System' }}</td>
                <td><code class="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-white/5">{{ e.action }}</code></td><td>{{ e.description }}</td><td class="text-xs text-slate-400">{{ e.ip_address }}</td></tr>
            } @empty {<tr><td colspan="5" class="py-10 text-center text-slate-500">Nothing logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="entries" (go)="load($event)" />
    </div>
  `,
})
export class AuditLog implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly page = signal<Paginated<AuditEntry> | null>(null);
  q = '';
  action = '';

  async ngOnInit(): Promise<void> {
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.page.set(await this.api.get<Paginated<AuditEntry>>('audit-logs', { page, q: this.q, action: this.action, per_page: 25 }));
  }
}
