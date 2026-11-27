import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Paginated, Property } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { onImgError } from '../../core/utils/format';
import { Badge } from '../../shared/components/badge';
import { Icon } from '../../shared/components/icon';
import { Pager } from '../../shared/components/pager';
import { PropertyCard } from '../../shared/components/property-card';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

export const PROPERTY_TYPES = ['house', 'apartment', 'villa', 'townhouse', 'land', 'commercial', 'office', 'warehouse'];
export const PROPERTY_STATUSES = ['draft', 'available', 'under_offer', 'sold', 'rented', 'off_market'];

@Component({
  selector: 'app-property-list',
  imports: [FormsModule, RouterLink, Icon, Badge, Pager, PropertyCard, ...FORMAT_PIPES],
  template: `
    <div class="page">
      <div class="page-head">
        <div><h1 class="page-title">{{ auth.isCustomer() ? 'Find a property' : 'Properties' }}</h1>
          <p class="page-lede">{{ page()?.total ?? 0 }} listings · filter by type, price, area and status</p></div>
        <div class="flex gap-2">
          <a routerLink="/map" class="btn btn-ghost"><app-icon name="map" size="h-4 w-4" /> Map</a>
          @if (auth.isStaff()) {<a routerLink="/properties/new" class="btn btn-primary"><app-icon name="plus" size="h-4 w-4" /> New listing</a>}
        </div>
      </div>

      <form (ngSubmit)="load(1)" class="card mb-5 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-6">
        <div class="relative lg:col-span-2"><app-icon name="search" size="h-4 w-4" class="absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input class="input pl-9" [(ngModel)]="f.q" name="q" placeholder="Title, reference, area, city" /></div>
        <select class="input" [(ngModel)]="f.listing_type" name="lt" (change)="load(1)"><option value="">Sale & rent</option><option value="sale">For sale</option><option value="rent">For rent</option></select>
        <select class="input capitalize" [(ngModel)]="f.property_type" name="pt" (change)="load(1)"><option value="">All types</option>@for (t of types; track t) {<option [value]="t">{{ t }}</option>}</select>
        <select class="input" [(ngModel)]="f.city" name="city" (change)="load(1)"><option value="">All cities</option>@for (c of cities(); track c) {<option [value]="c">{{ c }}</option>}</select>
        <select class="input" [(ngModel)]="f.sort" name="sort" (change)="load(1)"><option value="newest">Newest</option><option value="price_asc">Price ↑</option><option value="price_desc">Price ↓</option><option value="popular">Most viewed</option></select>
        <input class="input" type="number" [(ngModel)]="f.min_price" name="min" placeholder="Min price" />
        <input class="input" type="number" [(ngModel)]="f.max_price" name="max" placeholder="Max price" />
        <select class="input" [(ngModel)]="f.bedrooms" name="bd" (change)="load(1)"><option value="">Any beds</option>@for (b of [1,2,3,4,5]; track b) {<option [value]="b">{{ b }}+ beds</option>}</select>
        @if (auth.isStaff()) {
          <select class="input capitalize" [(ngModel)]="f.status" name="st" (change)="load(1)"><option value="">Any status</option>@for (s of statuses; track s) {<option [value]="s">{{ s | label }}</option>}</select>
          <label class="flex items-center gap-2 text-sm font-semibold text-slate-600 dark:text-slate-300"><input type="checkbox" [(ngModel)]="f.mine" name="mine" (change)="load(1)" class="h-4 w-4 accent-brand-600" /> My listings</label>
        }
        <div class="flex gap-2 lg:col-start-6 lg:justify-end">
          <button class="btn btn-primary flex-1 lg:flex-none"><app-icon name="filter" size="h-4 w-4" /> Apply</button>
          @if (auth.isStaff()) {
            <button type="button" class="btn btn-ghost" (click)="view.set(view() === 'grid' ? 'table' : 'grid')" [title]="view() === 'grid' ? 'Table view' : 'Grid view'"><app-icon [name]="view() === 'grid' ? 'list' : 'dashboard'" size="h-4 w-4" /></button>
          }
        </div>
      </form>

      @if (view() === 'grid') {
        <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3" [class.opacity-60]="loading()">
          @for (p of page()?.data ?? []; track p.id) {<app-property-card [property]="p" (favorite)="toggleFavorite($event)" />}
          @empty {<p class="empty sm:col-span-2 xl:col-span-3">{{ loading() ? 'Loading…' : 'No properties match these filters.' }}</p>}
        </div>
      } @else {
        <div class="card overflow-x-auto">
          <table class="table">
            <thead><tr><th>Property</th><th>Type</th><th>Price</th><th>Status</th><th>Verification</th><th>Agent</th><th class="text-right">Views</th></tr></thead>
            <tbody>
              @for (p of page()?.data ?? []; track p.id) {
                <tr class="cursor-pointer" [routerLink]="['/properties', p.id]">
                  <td><div class="flex items-center gap-3"><img [src]="p.cover?.src || ''" (error)="onImgError($event)" class="h-10 w-14 rounded-lg object-cover" alt="" />
                    <div class="min-w-0"><p class="max-w-xs truncate font-bold text-slate-900 dark:text-slate-100">{{ p.title }}</p><p class="text-xs text-slate-500">{{ p.reference }} · {{ p.city }}</p></div></div></td>
                  <td class="capitalize">{{ p.property_type }} · {{ p.listing_type }}</td>
                  <td class="font-bold whitespace-nowrap tabular-nums">{{ p.price | money: p.currency : true }}{{ p.price_period | period }}</td>
                  <td><app-badge [value]="p.status" /></td>
                  <td><app-badge [value]="p.verification_status" /></td>
                  <td>{{ p.agent?.user?.name ?? '—' }}</td>
                  <td class="text-right tabular-nums">{{ p.views_count }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
      <app-pager [page]="page()?.current_page ?? 1" [last]="page()?.last_page ?? 1" [total]="page()?.total ?? 0" noun="properties" (go)="load($event)" />
    </div>
  `,
})
export class PropertyList implements OnInit {
  private readonly api = inject(ApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);
  protected readonly page = signal<Paginated<Property> | null>(null);
  protected readonly cities = signal<string[]>([]);
  protected readonly loading = signal(false);
  protected readonly view = signal<'grid' | 'table'>('grid');
  protected readonly types = PROPERTY_TYPES;
  protected readonly statuses = PROPERTY_STATUSES;
  protected readonly onImgError = onImgError;
  f: Record<string, string | number | boolean> = { q: '', listing_type: '', property_type: '', city: '', sort: 'newest', min_price: '', max_price: '', bedrooms: '', status: '', mine: false };

  async ngOnInit(): Promise<void> {
    const qp = this.route.snapshot.queryParamMap;
    for (const k of Object.keys(this.f)) if (qp.has(k)) this.f[k] = qp.get(k)!;
    void this.api.get<{ data: string[] }>('properties/cities').then((r) => this.cities.set(r.data));
    await this.load(1);
  }

  async load(page: number): Promise<void> {
    this.loading.set(true);
    try {
      const params = { ...this.f, mine: this.f['mine'] ? 1 : '', page, per_page: 12 } as Record<string, string | number>;
      this.page.set(await this.api.get<Paginated<Property>>('properties', params));
      void this.router.navigate([], { queryParams: { ...this.clean() }, replaceUrl: true });
    } finally {
      this.loading.set(false);
    }
  }

  async toggleFavorite(p: Property): Promise<void> {
    p.is_favorite = (await this.api.post<{ is_favorite: boolean }>(`properties/${p.id}/favorite`)).is_favorite;
    this.page.update((pg) => (pg ? { ...pg, data: [...pg.data] } : pg));
  }

  private clean(): Record<string, string | number | boolean> {
    return Object.fromEntries(Object.entries(this.f).filter(([k, v]) => v !== '' && v !== false && !(k === 'sort' && v === 'newest')));
  }
}
