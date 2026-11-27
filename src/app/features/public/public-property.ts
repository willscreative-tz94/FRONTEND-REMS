import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Brand, MapPoint, Property } from '../../core/models';
import { applyBrandTheme } from '../../core/utils/brand-theme.util';
import { apiError, onImgError } from '../../core/utils/format';
import { Gallery } from '../../shared/components/gallery';
import { Icon } from '../../shared/components/icon';
import { MapComponent } from '../../shared/components/map';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';
import { PublicApi } from './public-api';
import { PublicHeader } from './public-header';

@Component({
  selector: 'app-public-property',
  imports: [FormsModule, RouterLink, Icon, Gallery, MapComponent, PublicHeader, ...FORMAT_PIPES],
  template: `
    <div class="min-h-screen bg-slate-50 dark:bg-brand-950">
      <app-public-header [name]="brand()?.display_name || 'willsrems'" sub="Listing" [logo]="brand()?.logo_url ?? null" [agency]="agency()" [home]="'/explore/' + agency()" />
      @if (p(); as p) {
        <main class="mx-auto max-w-7xl px-4 py-6 sm:px-8">
          <a [routerLink]="['/explore', agency()]" class="mb-4 inline-flex items-center gap-1 text-sm font-bold text-brand-700 dark:text-brand-300"><app-icon name="arrowLeft" size="h-4 w-4" /> All listings</a>
          <app-gallery [media]="p.media ?? []" />
          <div class="mt-6 grid gap-6 lg:grid-cols-[1fr_22rem]">
            <div class="space-y-6">
              <div>
                <p class="text-xs font-bold tracking-widest text-accent-600 uppercase">For {{ p.listing_type }} · {{ p.property_type }} · {{ p.reference }}</p>
                <h1 class="mt-1 text-3xl font-black text-brand-900 dark:text-white">{{ p.title }}</h1>
                <p class="mt-1 flex items-center gap-1 text-slate-500"><app-icon name="pin" size="h-4 w-4" /> {{ p.address }}, {{ p.city }}</p>
                <p class="mt-3 text-3xl font-black text-brand-700 dark:text-brand-300">{{ p.price | money: p.currency }}<span class="text-base font-semibold text-slate-500">{{ p.price_period | period }}</span></p>
              </div>
              <div class="card grid grid-cols-2 gap-4 p-5 sm:grid-cols-4">
                @for (s of specs(); track s[0]) {<div><p class="text-[11px] font-bold tracking-wider text-slate-400 uppercase">{{ s[0] }}</p><p class="text-lg font-extrabold text-slate-900 dark:text-white">{{ s[1] }}</p></div>}
              </div>
              <div class="card p-5"><h2 class="card-title mb-2">About this property</h2><p class="text-sm leading-relaxed whitespace-pre-line text-slate-600 dark:text-slate-300">{{ p.description }}</p>
                @if (p.features?.length) {<div class="mt-4 flex flex-wrap gap-2">@for (f of p.features; track f) {<span class="badge bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200"><app-icon name="check" size="h-3 w-3" />{{ f }}</span>}</div>}
              </div>
              @if (point(); as pt) {<div class="card h-80 overflow-hidden p-0"><app-map [points]="[pt]" [zoom]="14" minHeight="20rem" /></div>}
            </div>
            <aside class="space-y-4">
              @if (p.agent?.user; as a) {
                <div class="card flex items-center gap-3 p-5">
                  <span class="flex h-12 w-12 items-center justify-center rounded-full bg-brand-600 font-bold text-white">{{ a.name[0] }}</span>
                  <div><p class="font-extrabold text-slate-900 dark:text-white">{{ a.name }}</p><p class="text-xs text-slate-500">Listing agent · {{ a.phone }}</p></div>
                </div>
              }
              <form class="card space-y-3 p-5" (ngSubmit)="send()">
                <h2 class="card-title">Ask about this property</h2>
                @if (sent()) {<p class="rounded-xl bg-emerald-50 p-3 text-sm font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{{ sent() }}</p>}
                @if (err()) {<p class="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-300">{{ err() }}</p>}
                <input class="input" [(ngModel)]="form.name" name="name" placeholder="Your name" required />
                <input class="input" [(ngModel)]="form.email" name="email" type="email" placeholder="Email" required />
                <input class="input" [(ngModel)]="form.phone" name="phone" placeholder="Phone (optional)" />
                <textarea class="input" rows="4" [(ngModel)]="form.message" name="message" required></textarea>
                <button class="btn btn-primary w-full" [disabled]="busy()">Send enquiry</button>
                <p class="text-center text-xs text-slate-500">Want to book a viewing or make an offer? <a routerLink="/register" [queryParams]="{ agency: agency() }" class="font-bold text-brand-700 dark:text-brand-300">Create a free account</a></p>
              </form>
            </aside>
          </div>
        </main>
      } @else {
        <p class="p-10 text-center text-slate-500">{{ err() || 'Loading…' }}</p>
      }
    </div>
  `,
})
export class PublicProperty implements OnInit {
  private readonly api = inject(PublicApi);
  readonly agency = input.required<string>();
  readonly slug = input.required<string>();
  protected readonly brand = signal<Brand | null>(null);
  protected readonly p = signal<Property | null>(null);
  protected readonly busy = signal(false);
  protected readonly sent = signal('');
  protected readonly err = signal('');
  protected readonly onImgError = onImgError;
  form = { name: '', email: '', phone: '', message: '' };

  protected readonly specs = computed(() => {
    const p = this.p();
    if (!p) return [];
    return [
      ['Bedrooms', p.bedrooms ?? '—'],
      ['Bathrooms', p.bathrooms ?? '—'],
      ['Area', p.area_sqm ? `${Math.round(+p.area_sqm)} m²` : '—'],
      ['Parking', p.parking ?? '—'],
    ] as [string, string | number][];
  });
  protected readonly point = computed<MapPoint | null>(() => {
    const p = this.p();
    return p?.latitude && p.longitude ? ({ ...p, cover: p.media?.[0]?.src ?? null, latitude: p.latitude, longitude: p.longitude } as MapPoint) : null;
  });

  async ngOnInit(): Promise<void> {
    try {
      const [b, res] = await Promise.all([this.api.brand(this.agency()), this.api.property(this.agency(), this.slug())]);
      this.brand.set(b);
      applyBrandTheme(b);
      this.p.set(res.data);
      this.form.message = `Hello, I'm interested in ${res.data.title} (${res.data.reference}). Please contact me.`;
    } catch (e) {
      this.err.set(apiError(e, 'This listing is no longer available.'));
    }
  }

  async send(): Promise<void> {
    this.busy.set(true);
    this.err.set('');
    try {
      this.sent.set((await this.api.enquire(this.agency(), this.p()!.id, this.form)).message);
    } catch (e) {
      this.err.set(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
