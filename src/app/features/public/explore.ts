import { Component, OnInit, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Brand, Paginated, Property } from '../../core/models';
import { applyBrandTheme } from '../../core/utils/brand-theme.util';
import { Pager } from '../../shared/components/pager';
import { PropertyCard } from '../../shared/components/property-card';
import { PublicApi } from './public-api';
import { PublicHeader } from './public-header';

/** Public catalogue of one agency's listings, in that agency's colours. */
@Component({
  selector: 'app-explore',
  imports: [FormsModule, PropertyCard, Pager, PublicHeader],
  template: `
    <div class="min-h-screen bg-slate-50 dark:bg-brand-950">
      <app-public-header [name]="brand()?.display_name || 'willsrems'" [sub]="brand()?.tagline ? 'Listings' : 'Real Estate'" [logo]="brand()?.logo_url ?? null" [agency]="agency()" [home]="'/explore/' + agency()" />
      <section class="bg-linear-to-br from-brand-950 via-brand-800 to-brand-700 px-4 py-10 text-white sm:px-8">
        <div class="mx-auto max-w-7xl">
          <h1 class="text-3xl font-black">{{ brand()?.display_name }}</h1>
          <p class="mt-1 text-white/70">{{ brand()?.tagline || 'Browse available properties.' }}</p>
          <form (ngSubmit)="load(1)" class="mt-6 grid gap-2 rounded-2xl bg-white/10 p-2 ring-1 ring-white/15 backdrop-blur sm:grid-cols-[1fr_auto_auto_auto_auto]">
            <input [(ngModel)]="q" name="q" placeholder="Area, city or keyword" class="rounded-xl border-0 bg-white px-4 py-3 text-sm text-slate-900 outline-none" />
            <select [(ngModel)]="listingType" name="lt" class="rounded-xl border-0 bg-white px-3 py-3 text-sm text-slate-900"><option value="">Buy or rent</option><option value="sale">For sale</option><option value="rent">For rent</option></select>
            <select [(ngModel)]="propertyType" name="pt" class="rounded-xl border-0 bg-white px-3 py-3 text-sm text-slate-900"><option value="">Any type</option>@for (t of types; track t) {<option [value]="t" class="capitalize">{{ t }}</option>}</select>
            <select [(ngModel)]="bedrooms" name="bd" class="rounded-xl border-0 bg-white px-3 py-3 text-sm text-slate-900"><option value="">Beds</option>@for (b of [1,2,3,4,5]; track b) {<option [value]="b">{{ b }}+</option>}</select>
            <button class="btn bg-accent-500 px-6 text-white hover:bg-accent-600">Search</button>
          </form>
        </div>
      </section>
      <main class="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        @if (error()) {<p class="empty">{{ error() }}</p>}
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          @for (p of page()?.data ?? []; track p.id) {
            <app-property-card [property]="p" [link]="['/explore', agency(), p.slug]" [showFavorite]="false" />
          } @empty {
            @if (!loading() && !error()) {<p class="empty sm:col-span-2 lg:col-span-3">No properties match your search.</p>}
          }
        </div>
        <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="properties" (go)="load($event)" />
      </main>
    </div>
  `,
})
export class Explore implements OnInit {
  private readonly api = inject(PublicApi);
  readonly agency = input.required<string>();
  protected readonly brand = signal<Brand | null>(null);
  protected readonly page = signal<Paginated<Property> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly types = ['house', 'apartment', 'villa', 'townhouse', 'land', 'commercial', 'office'];
  q = '';
  listingType = '';
  propertyType = '';
  bedrooms = '';

  async ngOnInit(): Promise<void> {
    try {
      const b = await this.api.brand(this.agency());
      this.brand.set(b);
      applyBrandTheme(b);
    } catch {
      this.error.set('This agency could not be found.');
    }
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.loading.set(true);
    try {
      this.page.set(await this.api.properties(this.agency(), { page, per_page: 12, q: this.q, listing_type: this.listingType, property_type: this.propertyType, bedrooms: this.bedrooms }));
    } catch {
      /* brand error already shown */
    } finally {
      this.loading.set(false);
    }
  }
}
