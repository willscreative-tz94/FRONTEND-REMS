import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Agent, Customer, Property } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError } from '../../core/utils/format';
import { Icon } from '../../shared/components/icon';
import { MapComponent } from '../../shared/components/map';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';
import { PROPERTY_STATUSES, PROPERTY_TYPES } from './property-list';

const FEATURE_SUGGESTIONS = ['Borehole', 'Standby generator', 'Solar water heating', 'Swimming pool', 'Garden', 'Staff quarters', 'CCTV & electric fence', 'Air conditioning', 'Fitted kitchen', 'Ocean view', 'Gym', 'Lift', '24h security', 'Title deed ready', 'Balcony', 'Servant quarter'];
const AMENITY_SUGGESTIONS = ['School nearby', 'Hospital nearby', 'Shopping mall', 'Beach access', 'Public transport', 'Restaurants', 'Bank', 'Place of worship'];

@Component({
  selector: 'app-property-form',
  imports: [FormsModule, RouterLink, Icon, MapComponent, ...FORMAT_PIPES],
  template: `
    <div class="page max-w-5xl">
      <a [routerLink]="id() ? ['/properties', id()] : '/properties'" class="mb-4 inline-flex items-center gap-1 text-sm font-bold text-brand-700 dark:text-brand-300"><app-icon name="arrowLeft" size="h-4 w-4" /> Back</a>
      <h1 class="page-title mb-6">{{ id() ? 'Edit listing' : 'New listing' }}</h1>

      <form (ngSubmit)="save()" class="space-y-6">
        <section class="card p-6">
          <h2 class="card-title mb-4">Basics</h2>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="sm:col-span-2"><label class="label">Title</label><input class="input" name="title" [(ngModel)]="f.title" required placeholder="e.g. Modern 4-bedroom villa in Masaki" /></div>
            <div><label class="label">Listing</label>
              <div class="flex gap-2">@for (t of ['sale','rent']; track t) {<button type="button" class="chip flex-1 py-2.5 capitalize" [class.chip-active]="f.listing_type === t" (click)="f.listing_type = t; f.price_period = t === 'rent' ? 'month' : 'once'">For {{ t }}</button>}</div></div>
            <div><label class="label">Property type</label><select class="input capitalize" name="pt" [(ngModel)]="f.property_type">@for (t of types; track t) {<option [value]="t">{{ t }}</option>}</select></div>
            <div><label class="label">Price ({{ f.currency }})</label><input class="input" type="number" min="0" name="price" [(ngModel)]="f.price" required /></div>
            <div class="grid grid-cols-2 gap-2">
              <div><label class="label">Currency</label><select class="input" name="cur" [(ngModel)]="f.currency">@for (c of ['TZS','USD','KES','UGX','EUR']; track c) {<option>{{ c }}</option>}</select></div>
              <div><label class="label">Per</label><select class="input" name="per" [(ngModel)]="f.price_period"><option value="once">—</option><option value="month">Month</option><option value="year">Year</option></select></div>
            </div>
            <div><label class="label">Status</label><select class="input" name="st" [(ngModel)]="f.status">@for (s of statuses; track s) {<option [value]="s">{{ s | label }}</option>}</select></div>
            @if (auth.isBrokerOrAdmin()) {
              <div><label class="label">Listing agent</label><select class="input" name="ag" [(ngModel)]="f.agent_id"><option [ngValue]="null">— Me —</option>@for (a of agents(); track a.id) {<option [ngValue]="a.id">{{ a.user?.name }} ({{ a.type }})</option>}</select></div>
            }
            <div><label class="label">Owner / vendor</label><select class="input" name="ow" [(ngModel)]="f.owner_customer_id"><option [ngValue]="null">— Not set —</option>@for (c of owners(); track c.id) {<option [ngValue]="c.id">{{ c.name }} ({{ c.type }})</option>}</select></div>
            <div class="sm:col-span-2"><label class="label">Description</label><textarea class="input" rows="6" name="desc" [(ngModel)]="f.description"></textarea></div>
          </div>
        </section>

        <section class="card p-6">
          <h2 class="card-title mb-4">Specifications</h2>
          <div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div><label class="label">Bedrooms</label><input class="input" type="number" min="0" name="bd" [(ngModel)]="f.bedrooms" /></div>
            <div><label class="label">Bathrooms</label><input class="input" type="number" min="0" name="ba" [(ngModel)]="f.bathrooms" /></div>
            <div><label class="label">Parking</label><input class="input" type="number" min="0" name="pk" [(ngModel)]="f.parking" /></div>
            <div><label class="label">Year built</label><input class="input" type="number" name="yb" [(ngModel)]="f.year_built" /></div>
            <div><label class="label">Floor area m²</label><input class="input" type="number" min="0" name="ar" [(ngModel)]="f.area_sqm" /></div>
            <div><label class="label">Plot size m²</label><input class="input" type="number" min="0" name="pl" [(ngModel)]="f.plot_size_sqm" /></div>
            <label class="flex items-end gap-2 pb-3 text-sm font-semibold"><input type="checkbox" name="fu" [(ngModel)]="f.furnished" class="h-4 w-4 accent-brand-600" /> Furnished</label>
            @if (auth.isAdmin()) {<label class="flex items-end gap-2 pb-3 text-sm font-semibold"><input type="checkbox" name="ft" [(ngModel)]="f.is_featured" class="h-4 w-4 accent-brand-600" /> Featured</label>}
          </div>
          <label class="label mt-5">Features</label>
          <div class="flex flex-wrap gap-2">@for (x of featureOptions; track x) {<button type="button" class="chip" [class.chip-active]="f.features.includes(x)" (click)="toggle(f.features, x)">{{ x }}</button>}</div>
          <label class="label mt-5">Nearby amenities</label>
          <div class="flex flex-wrap gap-2">@for (x of amenityOptions; track x) {<button type="button" class="chip" [class.chip-active]="f.amenities.includes(x)" (click)="toggle(f.amenities, x)">{{ x }}</button>}</div>
        </section>

        <section class="card p-6">
          <h2 class="card-title mb-1">Location</h2><p class="mb-4 text-sm text-slate-500">Click the map (or drag the pin) to set the exact location.</p>
          <div class="grid gap-4 sm:grid-cols-2">
            <div class="sm:col-span-2"><label class="label">Address</label><input class="input" name="ad" [(ngModel)]="f.address" placeholder="Plot / street" /></div>
            <div><label class="label">Neighbourhood</label><input class="input" name="nb" [(ngModel)]="f.neighborhood" /></div>
            <div><label class="label">City</label><input class="input" name="ci" [(ngModel)]="f.city" /></div>
            <div><label class="label">Region</label><input class="input" name="rg" [(ngModel)]="f.region" /></div>
            <div><label class="label">Country</label><input class="input" name="co" [(ngModel)]="f.country" /></div>
          </div>
          <div class="mt-4 h-80"><app-map [picker]="true" [lat]="f.latitude" [lng]="f.longitude" (picked)="f.latitude = $event.lat; f.longitude = $event.lng" minHeight="20rem" /></div>
          <p class="mt-2 text-xs text-slate-500">Lat {{ f.latitude ?? '—' }} · Lng {{ f.longitude ?? '—' }}</p>
        </section>

        @if (error()) {<p class="rounded-xl bg-red-50 p-3 text-sm font-semibold text-red-700 dark:bg-red-500/10 dark:text-red-300">{{ error() }}</p>}
        <div class="flex justify-end gap-2">
          <a [routerLink]="id() ? ['/properties', id()] : '/properties'" class="btn btn-ghost">Cancel</a>
          <button class="btn btn-primary px-8" [disabled]="busy()">{{ busy() ? 'Saving…' : id() ? 'Save changes' : 'Create listing' }}</button>
        </div>
        @if (!id()) {<p class="text-right text-xs text-slate-500">You can add photos, videos and documents on the next screen.</p>}
      </form>
    </div>
  `,
})
export class PropertyForm implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly tenant = inject(TenantService);
  protected readonly auth = inject(AuthService);
  readonly id = input<string>();
  protected readonly agents = signal<Agent[]>([]);
  protected readonly owners = signal<Customer[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly types = PROPERTY_TYPES;
  protected readonly statuses = PROPERTY_STATUSES;
  protected readonly featureOptions = FEATURE_SUGGESTIONS;
  protected readonly amenityOptions = AMENITY_SUGGESTIONS;

  f = {
    title: '', description: '', property_type: 'house', listing_type: 'sale', status: 'draft', price: null as number | null,
    currency: 'TZS', price_period: 'once', bedrooms: null as number | null, bathrooms: null as number | null, parking: null as number | null,
    area_sqm: null as number | null, plot_size_sqm: null as number | null, year_built: null as number | null, furnished: false, is_featured: false,
    address: '', neighborhood: '', city: '', region: '', country: 'Tanzania', latitude: null as number | null, longitude: null as number | null,
    features: [] as string[], amenities: [] as string[], agent_id: null as number | null, owner_customer_id: null as number | null,
  };

  async ngOnInit(): Promise<void> {
    this.f.currency = this.tenant.currency();
    if (this.auth.isBrokerOrAdmin()) void this.api.get<{ data: Agent[] }>('agents', { all: 1 }).then((r) => this.agents.set(r.data));
    void this.api.get<{ data: Customer[] }>('customers', { all: 1 }).then((r) => this.owners.set(r.data.filter((c) => ['seller', 'landlord', 'investor'].includes(c.type))));
    if (this.id()) {
      const p = (await this.api.get<{ data: Property }>(`properties/${this.id()}`)).data;
      for (const k of Object.keys(this.f) as (keyof typeof this.f)[]) {
        const v = (p as unknown as Record<string, unknown>)[k];
        if (v !== undefined) (this.f as Record<string, unknown>)[k] = v ?? (Array.isArray(this.f[k]) ? [] : null);
      }
      this.f.price = Number(p.price);
    }
  }

  toggle(list: string[], value: string): void {
    const i = list.indexOf(value);
    i >= 0 ? list.splice(i, 1) : list.push(value);
  }

  async save(): Promise<void> {
    this.busy.set(true);
    this.error.set('');
    try {
      const body = Object.fromEntries(Object.entries(this.f).map(([k, v]) => [k, v === '' ? null : v]));
      const res = this.id()
        ? await this.api.put<{ data: Property }>(`properties/${this.id()}`, body)
        : await this.api.post<{ data: Property }>('properties', body);
      this.toast.success(this.id() ? 'Listing updated.' : 'Listing created — now add photos.');
      void this.router.navigate(['/properties', res.data.id]);
    } catch (e) {
      this.error.set(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
