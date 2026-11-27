import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Property } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { PropertyCard } from '../../shared/components/property-card';

@Component({
  selector: 'app-favorites',
  imports: [RouterLink, PropertyCard],
  template: `
    <div class="page">
      <div class="page-head"><div><h1 class="page-title">Saved homes</h1><p class="page-lede">Properties you have hearted. We'll notify you when their status changes.</p></div></div>
      <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
        @for (p of items(); track p.id) {<app-property-card [property]="p" (favorite)="remove($event)" />}
        @empty {<div class="empty sm:col-span-2 xl:col-span-3">Nothing saved yet. <a routerLink="/properties" class="font-bold text-brand-700 dark:text-brand-300">Browse properties</a></div>}
      </div>
    </div>
  `,
})
export class Favorites implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly items = signal<Property[]>([]);

  async ngOnInit(): Promise<void> {
    this.items.set((await this.api.get<{ data: Property[] }>('favorites')).data);
  }

  async remove(p: Property): Promise<void> {
    await this.api.post(`properties/${p.id}/favorite`);
    this.items.update((l) => l.filter((x) => x.id !== p.id));
  }
}
