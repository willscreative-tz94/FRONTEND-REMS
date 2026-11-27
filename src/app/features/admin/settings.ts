import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Brand, CurrentOrganization } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { TenantService } from '../../core/services/tenant.service';
import { ToastService } from '../../core/services/toast.service';
import { applyBrandTheme } from '../../core/utils/brand-theme.util';
import { apiError } from '../../core/utils/format';
import { Icon } from '../../shared/components/icon';

/** Agency profile and white-label brand (logo + colours), applied live. */
@Component({
  selector: 'app-settings',
  imports: [FormsModule, Icon],
  template: `
    <div class="page max-w-5xl">
      <div class="page-head"><div><h1 class="page-title">Agency & brand</h1><p class="page-lede">Your agency's details and the colours your team and customers see.</p></div></div>
      <div class="grid gap-6 lg:grid-cols-2">
        <form class="card space-y-4 p-6" (ngSubmit)="saveOrg()">
          <h2 class="card-title">Agency profile</h2>
          <div><label class="label">Name</label><input class="input" name="n" [(ngModel)]="org.name" /></div>
          <div class="grid grid-cols-2 gap-3"><div><label class="label">Email</label><input class="input" name="e" [(ngModel)]="org.email" /></div><div><label class="label">Phone</label><input class="input" name="p" [(ngModel)]="org.phone" /></div></div>
          <div><label class="label">Address</label><input class="input" name="a" [(ngModel)]="org.address" /></div>
          <div class="grid grid-cols-2 gap-3"><div><label class="label">City</label><input class="input" name="c" [(ngModel)]="org.city" /></div><div><label class="label">Country</label><input class="input" name="co" [(ngModel)]="org.country" /></div></div>
          <div class="grid grid-cols-3 gap-3">
            <div><label class="label">Currency</label><select class="input" name="cu" [(ngModel)]="org.currency">@for (c of ['TZS','USD','KES','UGX','RWF','EUR']; track c) {<option>{{ c }}</option>}</select></div>
            <div><label class="label">Commission %</label><input class="input" type="number" step="0.25" name="cr" [(ngModel)]="org.default_commission_rate" /></div>
            <div><label class="label">Licence</label><input class="input" name="l" [(ngModel)]="org.license_number" /></div>
          </div>
          <div><label class="label">Timezone</label><input class="input" name="tz" [(ngModel)]="org.timezone" /></div>
          <div class="flex justify-end"><button class="btn btn-primary">Save profile</button></div>
        </form>

        <form class="card space-y-4 p-6" (ngSubmit)="saveBrand()">
          <h2 class="card-title">Brand</h2>
          <div class="flex items-center gap-4">
            <span class="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-700"><img [src]="preview() || brand.logo_url || '/willsrems-logo.png'" alt="" class="h-full w-full object-contain p-1" /></span>
            <label class="btn btn-ghost cursor-pointer"><app-icon name="upload" size="h-4 w-4" /> Upload logo<input type="file" accept="image/*" class="hidden" (change)="pickLogo($event)" /></label>
          </div>
          <div><label class="label">Display name</label><input class="input" name="dn" [(ngModel)]="brand.display_name" /></div>
          <div><label class="label">Tagline</label><input class="input" name="tg" [(ngModel)]="brand.tagline" /></div>
          <div class="grid grid-cols-2 gap-3">
            @for (c of colors; track c[0]) {
              <div><label class="label">{{ c[1] }}</label><div class="flex items-center gap-2"><input type="color" class="h-10 w-12 cursor-pointer rounded-lg border border-slate-200" [name]="c[0]" [(ngModel)]="$any(brand)[c[0]]" (ngModelChange)="livePreview()" /><input class="input font-mono" [name]="c[0] + 't'" [(ngModel)]="$any(brand)[c[0]]" /></div></div>
            }
          </div>
          <div><label class="label">Reply-to email</label><input class="input" name="re" [(ngModel)]="brand.reply_to_email" /></div>
          <div class="rounded-2xl bg-linear-to-r from-brand-950 via-brand-800 to-brand-600 p-4 text-sm font-bold text-white">Preview · <span class="rounded-full bg-accent-500 px-2 py-0.5">accent</span></div>
          <div class="flex justify-end"><button class="btn btn-primary">Save brand</button></div>
        </form>
      </div>
    </div>
  `,
})
export class Settings implements OnInit {
  private readonly api = inject(ApiService);
  private readonly toast = inject(ToastService);
  private readonly tenant = inject(TenantService);
  protected readonly preview = signal<string | null>(null);
  protected readonly colors = [['light_primary_hex', 'Primary'], ['light_accent_hex', 'Accent'], ['dark_primary_hex', 'Primary (dark mode)'], ['dark_accent_hex', 'Accent (dark mode)']];
  org: Partial<CurrentOrganization> = {};
  brand: Brand = { display_name: '', logo_url: null, light_primary_hex: '#1e69d2', light_accent_hex: '#e56c5d', dark_primary_hex: '#5f96e3', dark_accent_hex: '#ef9a8f' };
  private logo: File | null = null;

  async ngOnInit(): Promise<void> {
    const [o, b] = await Promise.all([this.api.get<{ data: CurrentOrganization }>('organization'), this.api.get<{ data: Brand }>('organization/brand')]);
    this.org = { ...o.data };
    this.brand = b.data;
  }

  livePreview(): void {
    applyBrandTheme(this.brand);
  }

  pickLogo(e: Event): void {
    this.logo = (e.target as HTMLInputElement).files?.[0] ?? null;
    if (this.logo) this.preview.set(URL.createObjectURL(this.logo));
  }

  async saveOrg(): Promise<void> {
    try {
      await this.api.put('organization', this.org);
      await this.tenant.refreshCurrent();
      this.toast.success('Agency profile saved.');
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }

  async saveBrand(): Promise<void> {
    const fd = new FormData();
    for (const k of ['display_name', 'tagline', 'light_primary_hex', 'light_accent_hex', 'dark_primary_hex', 'dark_accent_hex', 'reply_to_email'] as const) {
      const v = this.brand[k];
      if (v) fd.append(k, v);
    }
    if (this.logo) fd.append('logo', this.logo);
    try {
      this.brand = (await this.api.post<{ data: Brand }>('organization/brand', fd)).data;
      await this.tenant.refreshCurrent();
      this.toast.success('Brand saved.');
    } catch (e) {
      this.toast.error(apiError(e));
    }
  }
}
