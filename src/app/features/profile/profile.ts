import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { User } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Avatar } from '../../shared/components/avatar';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';

@Component({
  selector: 'app-profile',
  imports: [FormsModule, Avatar, Badge, Icon],
  template: `
    <div class="page max-w-4xl">
      <h1 class="page-title mb-6">My profile</h1>
      @if (auth.currentUser(); as u) {
        <div class="grid gap-6 lg:grid-cols-[18rem_1fr]">
          <div class="card p-6 text-center">
            <app-avatar [name]="u.name" [src]="preview() || u.avatar_url" size="mx-auto h-24 w-24" text="text-2xl" />
            <label class="btn btn-ghost btn-sm mt-3 cursor-pointer"><app-icon name="photo" size="h-4 w-4" /> Change photo<input type="file" accept="image/*" class="hidden" (change)="pick($event)" /></label>
            <p class="mt-3 font-extrabold">{{ u.name }}</p><p class="text-sm text-slate-500">{{ u.email }}</p>
            <div class="mt-3 flex justify-center gap-1.5"><app-badge [value]="u.role ?? 'platform'" />@if (u.platform_role) {<span class="badge bg-amber-100 text-amber-700">platform {{ u.platform_role }}</span>}</div>
            <div class="mt-5 border-t border-slate-100 pt-4 text-left dark:border-slate-800">
              <p class="mb-2 text-[11px] font-bold tracking-wider text-slate-400 uppercase">My agencies</p>
              @for (o of tenant.organizations(); track o.slug) {<p class="flex justify-between py-1 text-sm"><span class="truncate">{{ o.name }}</span><span class="text-xs text-slate-500 capitalize">{{ o.role }}</span></p>}
            </div>
          </div>
          <div class="space-y-6">
            <form class="card space-y-4 p-6" (ngSubmit)="save()">
              <h2 class="card-title">Details</h2>
              <div class="grid gap-3 sm:grid-cols-2"><div><label class="label">Name</label><input class="input" name="n" [(ngModel)]="f.name" /></div><div><label class="label">Phone</label><input class="input" name="p" [(ngModel)]="f.phone" /></div></div>
              <div class="flex justify-end"><button class="btn btn-primary" [disabled]="busy()">Save</button></div>
            </form>
            <form class="card space-y-4 p-6" (ngSubmit)="changePassword()">
              <h2 class="card-title">Change password</h2>
              <div><label class="label">Current password</label><input class="input" type="password" name="c" [(ngModel)]="pw.current_password" required /></div>
              <div class="grid gap-3 sm:grid-cols-2"><div><label class="label">New password</label><input class="input" type="password" name="n" [(ngModel)]="pw.password" required minlength="8" /></div>
                <div><label class="label">Confirm</label><input class="input" type="password" name="cf" [(ngModel)]="pw.password_confirmation" required /></div></div>
              <div class="flex justify-end"><button class="btn btn-primary" [disabled]="busy()">Update password</button></div>
            </form>
          </div>
        </div>
      }
    </div>
  `,
})
export class Profile {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  protected readonly tenant = inject(TenantService);
  protected readonly busy = signal(false);
  protected readonly preview = signal<string | null>(null);
  f = { name: this.auth.currentUser()?.name ?? '', phone: this.auth.currentUser()?.phone ?? '' };
  pw = { current_password: '', password: '', password_confirmation: '' };
  private avatar: File | null = null;

  pick(e: Event): void {
    this.avatar = (e.target as HTMLInputElement).files?.[0] ?? null;
    if (this.avatar) {
      this.preview.set(URL.createObjectURL(this.avatar));
      void this.save();
    }
  }

  async save(): Promise<void> {
    const fd = new FormData();
    fd.append('name', this.f.name);
    fd.append('phone', this.f.phone ?? '');
    if (this.avatar) fd.append('avatar', this.avatar);
    await this.submit(fd, 'Profile saved.');
    this.avatar = null;
  }

  async changePassword(): Promise<void> {
    const fd = new FormData();
    Object.entries(this.pw).forEach(([k, v]) => fd.append(k, v));
    if (await this.submit(fd, 'Password updated.')) this.pw = { current_password: '', password: '', password_confirmation: '' };
  }

  private async submit(fd: FormData, ok: string): Promise<boolean> {
    this.busy.set(true);
    try {
      const res = await this.api.post<{ data: User }>('auth/profile', fd);
      this.auth.setUser(res.data);
      this.toast.success(ok);
      return true;
    } catch (e) {
      this.toast.error(apiError(e));
      return false;
    } finally {
      this.busy.set(false);
    }
  }
}
