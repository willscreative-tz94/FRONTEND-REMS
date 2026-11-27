import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppConfigService } from '../../core/config/app-config';
import { Property } from '../../core/models';
import { Icon } from '../../shared/components/icon';
import { PropertyCard } from '../../shared/components/property-card';
import { PublicAgency, PublicApi } from './public-api';
import { PublicHeader } from './public-header';

const MODULES = [
  ['building', 'Property listing', 'Sale & rental listings with specs, features, verification and featured placement.'],
  ['badge', 'Agents & brokers', 'Licences, teams, verification, ratings and performance per agent.'],
  ['users', 'Buyer CRM', 'Leads, budgets, preferences, KYC and assignment to the right agent.'],
  ['photo', 'Photos & video', 'Galleries, walkthrough videos, virtual tours and floor plans.'],
  ['card', 'Online sales & payments', 'Offers → acceptance → payment by mobile money or card, with receipts.'],
  ['contract', 'Contracts & documents', 'Sale & lease agreements generated, e-signed and archived as PDF.'],
  ['calendar', 'Viewing bookings', 'Customers book visits; agents confirm, avoid clashes and log feedback.'],
  ['chat', 'Customer–agent chat', 'Threads per listing, with read receipts and instant notifications.'],
  ['coins', 'Commissions', 'Auto-calculated on closing, with broker splits, approval and payout.'],
  ['map', 'Map search', 'OpenStreetMap search by area, with exact listing pins.'],
  ['bell', 'Notifications', 'In-app bell and optional email for every step that needs attention.'],
  ['chart', 'Reports & analytics', 'Sales volume, revenue, pipeline, agent leaderboards and CSV exports.'],
] as const;

@Component({
  selector: 'app-landing',
  imports: [RouterLink, Icon, PropertyCard, PublicHeader],
  template: `
    <div class="min-h-screen bg-slate-50 dark:bg-brand-950">
      <app-public-header />

      <!-- Hero -->
      <section class="relative overflow-hidden bg-brand-950 text-white">
        <div class="pointer-events-none absolute -top-40 -left-32 h-[28rem] w-[28rem] rounded-full bg-brand-500/40 blur-[90px]"></div>
        <div class="pointer-events-none absolute -right-36 -bottom-36 h-[26rem] w-[26rem] rounded-full bg-accent-500/30 blur-[90px]"></div>
        <div class="relative mx-auto max-w-7xl px-4 pt-16 pb-20 sm:px-8 lg:pt-24">
          <p class="text-xs font-extrabold tracking-[0.22em] text-accent-400 uppercase">Real Estate Management System</p>
          <h1 class="mt-3 max-w-3xl text-4xl font-black tracking-tight text-balance sm:text-5xl">Find your next home — or run your whole agency — on {{ config.platform().name }}.</h1>
          <p class="mt-4 max-w-2xl text-base text-white/70 sm:text-lg">Browse verified listings from trusted agencies, book viewings online, make offers and pay securely. Agencies get listings, CRM, contracts, payments and commissions in their own branded workspace.</p>
          <div class="mt-8 flex flex-wrap gap-3">
            @if (agencies()[0]; as first) {
              <a [routerLink]="['/explore', first.slug]" class="btn bg-white px-6 py-3 text-brand-900 hover:-translate-y-0.5">Browse properties <app-icon name="arrowRight" size="h-4 w-4" /></a>
            }
            <a routerLink="/login" class="btn border border-white/25 bg-white/5 px-6 py-3 text-white hover:bg-white/10">Agency sign in</a>
          </div>
          <div class="mt-12 grid max-w-xl grid-cols-3 gap-4">
            <div><p class="text-3xl font-black">{{ totalListings() }}</p><p class="text-xs text-white/60">live listings</p></div>
            <div><p class="text-3xl font-black">{{ agencies().length }}</p><p class="text-xs text-white/60">agencies</p></div>
            <div><p class="text-3xl font-black">100%</p><p class="text-xs text-white/60">verified agents</p></div>
          </div>
        </div>
      </section>

      <!-- Featured -->
      <section class="mx-auto max-w-7xl px-4 py-14 sm:px-8">
        <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div><h2 class="text-2xl font-extrabold text-brand-900 dark:text-white">Featured properties</h2><p class="text-sm text-slate-500 dark:text-slate-400">Hand-picked by our agencies this week.</p></div>
          @if (agencies()[0]; as first) {<a [routerLink]="['/explore', first.slug]" class="text-sm font-bold text-brand-700 hover:underline dark:text-brand-300">See all →</a>}
        </div>
        <div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          @for (p of featured(); track p.id) {
            <app-property-card [property]="p" [link]="['/explore', p['agency'], p.slug]" [showFavorite]="false" />
          } @empty {
            <p class="empty sm:col-span-2 lg:col-span-3">{{ loading() ? 'Loading listings…' : 'No listings yet — check back soon.' }}</p>
          }
        </div>
      </section>

      <!-- Agencies -->
      <section class="border-y border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-brand-900/40">
        <div class="mx-auto max-w-7xl px-4 sm:px-8">
          <h2 class="text-2xl font-extrabold text-brand-900 dark:text-white">Agencies on {{ config.platform().name }}</h2>
          <p class="text-sm text-slate-500 dark:text-slate-400">Each agency runs in its own isolated, branded workspace.</p>
          <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            @for (a of agencies(); track a.slug) {
              <a [routerLink]="['/explore', a.slug]" class="card flex items-center gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-lg" [style.border-top]="'4px solid ' + a.brand.light_primary_hex">
                <span class="flex h-14 w-14 items-center justify-center overflow-hidden rounded-2xl text-xl font-black text-white" [style.background]="a.brand.light_primary_hex">
                  @if (a.brand.logo_url) {<img [src]="a.brand.logo_url" alt="" class="h-full w-full bg-white object-contain p-1" />} @else { <span>{{ a.name[0] }}</span> }
                </span>
                <span class="min-w-0 flex-1">
                  <span class="flex items-center gap-1.5 font-extrabold text-slate-900 dark:text-white">{{ a.name }} @if (a.verified) {<app-icon name="shield" size="h-4 w-4 text-emerald-500" />}</span>
                  <span class="block text-xs text-slate-500">{{ a.city }}, {{ a.country }} · {{ a.listings }} listings</span>
                  @if (a.brand.tagline) {<span class="mt-1 line-clamp-1 block text-xs text-slate-400">{{ a.brand.tagline }}</span>}
                </span>
              </a>
            }
          </div>
        </div>
      </section>

      <!-- Modules -->
      <section class="mx-auto max-w-7xl px-4 py-14 sm:px-8">
        <h2 class="text-2xl font-extrabold text-brand-900 dark:text-white">Everything an agency needs</h2>
        <p class="text-sm text-slate-500 dark:text-slate-400">Twelve modules, one login, multi-agency by design.</p>
        <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          @for (m of modules; track m[1]) {
            <div class="card p-5">
              <span class="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300"><app-icon [name]="m[0]" /></span>
              <p class="mt-3 font-extrabold text-slate-900 dark:text-white">{{ m[1] }}</p>
              <p class="mt-1 text-sm text-slate-500 dark:text-slate-400">{{ m[2] }}</p>
            </div>
          }
        </div>
      </section>

      <footer class="bg-brand-950 py-8 text-center text-xs text-white/50">{{ config.platform().name }} · Real Estate Management System · {{ config.poweredBy() }}</footer>
    </div>
  `,
})
export class Landing implements OnInit {
  private readonly api = inject(PublicApi);
  protected readonly config = inject(AppConfigService);
  protected readonly modules = MODULES;
  protected readonly agencies = signal<PublicAgency[]>([]);
  protected readonly featured = signal<(Property & { agency?: string })[]>([]);
  protected readonly totalListings = signal(0);
  protected readonly loading = signal(true);

  async ngOnInit(): Promise<void> {
    try {
      const { data } = await this.api.agencies();
      this.agencies.set(data);
      this.totalListings.set(data.reduce((s, a) => s + a.listings, 0));
      const lists = await Promise.all(data.slice(0, 4).map((a) => this.api.properties(a.slug, { featured: 1, per_page: 3 }).then((r) => r.data.map((p) => ({ ...p, agency: a.slug })))));
      let items = lists.flat();
      if (items.length < 3) {
        const more = await Promise.all(data.slice(0, 2).map((a) => this.api.properties(a.slug, { per_page: 6 }).then((r) => r.data.map((p) => ({ ...p, agency: a.slug })))));
        items = [...items, ...more.flat().filter((p) => !items.some((i) => i.id === p.id))];
      }
      this.featured.set(items.slice(0, 6));
    } finally {
      this.loading.set(false);
    }
  }
}
