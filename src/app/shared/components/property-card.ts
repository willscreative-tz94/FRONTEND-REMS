import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Property } from '../../core/models';
import { onImgError } from '../../core/utils/format';
import { FORMAT_PIPES } from '../pipes/format.pipes';
import { Badge } from './badge';
import { Icon } from './icon';

@Component({
  selector: 'app-property-card',
  imports: [RouterLink, DecimalPipe, Icon, Badge, ...FORMAT_PIPES],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article class="group card flex h-full flex-col overflow-hidden transition hover:-translate-y-1 hover:shadow-xl hover:shadow-brand-900/10">
      <a [routerLink]="link() ?? ['/properties', p().id]" class="relative block aspect-[16/10] overflow-hidden bg-brand-900">
        <img [src]="p().cover?.src || ''" (error)="onImgError($event)" [alt]="p().title" loading="lazy" class="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
        <div class="absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-black/60 to-transparent"></div>
        <div class="absolute top-3 left-3 flex gap-1.5">
          <span class="badge bg-white/95 text-brand-800 shadow-sm">For {{ p().listing_type }}</span>
          @if (p().is_featured) {<span class="badge bg-accent-500 text-white shadow-sm">Featured</span>}
        </div>
        @if (p().status !== 'available') {<span class="absolute top-3 right-3"><app-badge [value]="p().status" /></span>}
        <p class="absolute bottom-3 left-3 text-lg font-extrabold text-white drop-shadow">{{ p().price | money: p().currency }}<span class="text-xs font-semibold opacity-80">{{ p().price_period | period }}</span></p>
      </a>
      <div class="flex flex-1 flex-col gap-2 p-4">
        <div class="flex items-start justify-between gap-2">
          <a [routerLink]="link() ?? ['/properties', p().id]" class="line-clamp-2 font-bold text-slate-900 hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-300">{{ p().title }}</a>
          @if (showFavorite()) {
            <button type="button" (click)="favorite.emit(p())" class="shrink-0 rounded-full p-1.5 transition hover:bg-accent-300/30" [class]="p().is_favorite ? 'text-accent-500' : 'text-slate-400'" [attr.aria-label]="p().is_favorite ? 'Remove from saved' : 'Save'">
              <svg class="h-5 w-5" viewBox="0 0 24 24" [attr.fill]="p().is_favorite ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.75"><path stroke-linecap="round" stroke-linejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z"/></svg>
            </button>
          }
        </div>
        <p class="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400"><app-icon name="pin" size="h-3.5 w-3.5" />{{ p().neighborhood }}{{ p().neighborhood && p().city ? ', ' : '' }}{{ p().city }}</p>
        <div class="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-300">
          @if (p().bedrooms) {<span class="flex items-center gap-1"><app-icon name="bed" size="h-4 w-4" />{{ p().bedrooms }} bd</span>}
          @if (p().bathrooms) {<span class="flex items-center gap-1"><app-icon name="bath" size="h-4 w-4" />{{ p().bathrooms }} ba</span>}
          @if (p().area_sqm) {<span class="flex items-center gap-1"><app-icon name="area" size="h-4 w-4" />{{ +p().area_sqm! | number: '1.0-0' }} m²</span>}
          <span class="ml-auto capitalize text-slate-400">{{ p().property_type }}</span>
        </div>
      </div>
    </article>
  `,
})
export class PropertyCard {
  readonly p = input.required<Property>({ alias: 'property' });
  readonly link = input<unknown[] | null>(null);
  readonly showFavorite = input(true);
  readonly favorite = output<Property>();
  protected readonly onImgError = onImgError;
}
