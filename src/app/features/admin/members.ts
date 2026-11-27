import { DatePipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Member, Paginated } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Avatar } from '../../shared/components/avatar';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { Pager } from '../../shared/components/pager';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

/** Users & roles in this agency (multi-tenant membership). */
@Component({
  selector: 'app-members',
  imports: [FormsModule, DatePipe, Avatar, Badge, Icon, Pager, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head"><div><h1 class="page-title">Users & roles</h1><p class="page-lede">Owner & admins run the agency · brokers lead teams · agents list and sell · customers use the client portal.</p></div>
        <button type="button" class="btn btn-primary" (click)="show.set(true)"><app-icon name="plus" size="h-4 w-4" /> Add user</button></div>
      <div class="mb-4 flex flex-wrap items-center gap-2">
        <input class="input max-w-xs" placeholder="Search" [(ngModel)]="q" (keyup.enter)="load(1)" />
        @for (r of ['', ...roles]; track r) {<button type="button" class="chip capitalize" [class.chip-active]="role === r" (click)="role = r; load(1)">{{ r || 'All' }}</button>}
      </div>
      <div class="card overflow-x-auto">
        <table class="table">
          <thead><tr><th>User</th><th>Role</th><th>Joined</th><th>Last sign-in</th><th>Status</th><th></th></tr></thead>
          <tbody>
            @for (m of page()?.data ?? []; track m.id) {
              <tr>
                <td><div class="flex items-center gap-3"><app-avatar [name]="m.user.name" [src]="m.user.avatar_url" size="h-8 w-8" /><div><p class="font-bold text-slate-900 dark:text-slate-100">{{ m.user.name }}</p><p class="text-xs text-slate-500">{{ m.user.email }}</p></div></div></td>
                <td>@if (m.role === 'owner' || m.user_id === auth.currentUser()?.id) {<app-badge [value]="m.role" />} @else {
                  <select class="input w-36 py-1.5 capitalize" [ngModel]="m.role" (ngModelChange)="update(m, { role: $event })">@for (r of roles; track r) {<option [value]="r">{{ r }}</option>}</select>}</td>
                <td class="text-xs">{{ m.joined_at | date: 'd MMM y' }}</td>
                <td class="text-xs">{{ m.user.last_login_at | ago }}</td>
                <td><span class="badge" [class]="m.is_active ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-slate-200 text-slate-600'">{{ m.is_active ? 'Active' : 'Deactivated' }}</span></td>
                <td class="text-right">@if (m.role !== 'owner' && m.user_id !== auth.currentUser()?.id) {<button type="button" class="btn btn-ghost btn-sm" (click)="update(m, { is_active: !m.is_active })">{{ m.is_active ? 'Deactivate' : 'Activate' }}</button>}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="members" (go)="load($event)" />
    </div>
    @if (show()) {
      <div class="modal-backdrop" (click)="show.set(false)">
        <form class="modal space-y-3" (click)="$event.stopPropagation()" (ngSubmit)="create()">
          <h2 class="text-lg font-extrabold">Add user to this agency</h2>
          <div><label class="label">Full name</label><input class="input" name="n" [(ngModel)]="f.name" required /></div>
          <div class="grid grid-cols-2 gap-3"><div><label class="label">Email</label><input class="input" type="email" name="e" [(ngModel)]="f.email" required /></div><div><label class="label">Phone</label><input class="input" name="p" [(ngModel)]="f.phone" /></div></div>
          <div><label class="label">Role</label><div class="flex flex-wrap gap-2">@for (r of ['admin','broker','agent','customer']; track r) {<button type="button" class="chip capitalize" [class.chip-active]="f.role === r" (click)="f.role = r">{{ r }}</button>}</div></div>
          <div><label class="label">Temporary password</label><input class="input" name="pw" [(ngModel)]="f.password" minlength="8" required /></div>
          <p class="text-xs text-slate-500">Existing willsrems users keep their password and simply join this agency.</p>
          <div class="flex justify-end gap-2"><button type="button" class="btn btn-ghost" (click)="show.set(false)">Cancel</button><button class="btn btn-primary">Add</button></div>
        </form>
      </div>
    }
  `,
})
export class Members implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly page = signal<Paginated<Member> | null>(null);
  protected readonly show = signal(false);
  protected readonly roles = ['owner', 'admin', 'broker', 'agent', 'customer'];
  q = '';
  role = '';
  f = { name: '', email: '', phone: '', role: 'agent', password: 'Welcome123!' };

  async ngOnInit(): Promise<void> {
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.page.set(await this.api.get<Paginated<Member>>('members', { page, q: this.q, role: this.role }));
  }

  async update(m: Member, body: Record<string, unknown>): Promise<void> {
    try {
      await this.api.patch(`members/${m.id}`, body);
      this.toast.success('Updated.');
      await this.load(this.page()?.current_page ?? 1);
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }

  async create(): Promise<void> {
    try {
      await this.api.post('members', this.f);
      this.toast.success('User added.');
      this.show.set(false);
      await this.load(1);
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }
}
