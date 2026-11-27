import { Component, OnInit, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MapPoint } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { onImgError } from '../../core/utils/format';
import { Icon } from '../../shared/components/icon';
import { MapComponent } from '../../shared/components/map';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';
import { PROPERTY_TYPES } from './property-list';

/** Location/map integration: every listing with a pin, filterable, with a synced side list. */
@Component({
  selector: 'app-property-map',
  imports: [FormsModule, Icon, MapComponent, ...FORMAT_PIPES],
  template: `
    <div class="flex h-[calc(100vh-4rem)] flex-col lg:flex-row">
      <aside class="order-2 flex max-h-[45vh] flex-col border-slate-200 bg-white lg:order-1 lg:max-h-none lg:w-96 lg:border-r dark:border-slate-800 dark:bg-brand-900">
        <div class="space-y-2 border-b border-slate-100 p-4 dark:border-slate-800">
          <h1 class="text-lg font-extrabold text-brand-900 dark:text-white">Map search</h1>
          <div class="grid grid-cols-2 gap-2">
            <select class="input" [(ngModel)]="listingType" (change)="load()"><option value="">Sale & rent</option><option value="sale">For sale</option><option value="rent">For rent</option></select>
            <select class="input capitalize" [(ngModel)]="propertyType" (change)="load()"><option value="">All types</option>@for (t of types; track t) {<option [value]="t">{{ t }}</option>}</select>
          </div>
          <div class="flex items-center justify-between text-xs text-slate-500"><span>{{ visible().length }} of {{ points().length }} in view</span>
            <button type="button" class="font-bold text-brand-700 dark:text-brand-300" (click)="map().locate()"><app-icon name="pin" size="h-3.5 w-3.5" /> Near me</button></div>
        </div>
        <ul class="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800">
          @for (p of visible(); track p.id) {
            <li><button type="button" (click)="map().flyTo(p.latitude, p.longitude)" (dblclick)="open(p.id)" class="flex w-full gap-3 p-3 text-left hover:bg-slate-50 dark:hover:bg-white/5">
              <img [src]="p.cover || ''" (error)="onImgError($event)" alt="" class="h-16 w-20 shrink-0 rounded-lg object-cover" />
              <span class="min-w-0"><span class="block truncate text-sm font-bold">{{ p.title }}</span>
                <span class="block text-xs text-slate-500">{{ p.neighborhood }}, {{ p.city }}</span>
                <span class="block text-sm font-extrabold text-brand-700 dark:text-brand-300">{{ p.price | money: p.currency : true }}{{ p.price_period | period }}</span></span>
            </button></li>
          }
        </ul>
      </aside>
      <div class="relative order-1 min-h-[55vh] flex-1 p-0 lg:order-2">
        <app-map #m [points]="points()" (selected)="open($event)" (moved)="bounds.set($event)" minHeight="100%" class="block h-full" />
        <div class="pointer-events-none absolute top-3 right-3 z-[400] flex gap-2 text-[11px] font-bold">
          <span class="rounded-full bg-brand-600 px-2.5 py-1 text-white shadow">For sale</span><span class="rounded-full bg-accent-500 px-2.5 py-1 text-white shadow">For rent</span><span class="rounded-full bg-slate-500 px-2.5 py-1 text-white shadow">Sold / let</span>
        </div>
      </div>
    </div>
  `,
})
export class PropertyMap implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  protected readonly map = viewChild.required<MapComponent>('m');
  protected readonly points = signal<MapPoint[]>([]);
  protected readonly bounds = signal<{ north: number; south: number; east: number; west: number } | null>(null);
  protected readonly types = PROPERTY_TYPES;
  protected readonly onImgError = onImgError;
  listingType = '';
  propertyType = '';

  protected visible(): MapPoint[] {
    const b = this.bounds();
    if (!b) return this.points();
    return this.points().filter((p) => p.latitude <= b.north && p.latitude >= b.south && p.longitude <= b.east && p.longitude >= b.west);
  }

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    this.points.set((await this.api.get<{ data: MapPoint[] }>('properties/map', { listing_type: this.listingType, property_type: this.propertyType })).data);
  }

  open(id: number): void {
    void this.router.navigate(['/properties', id]);
  }
}
