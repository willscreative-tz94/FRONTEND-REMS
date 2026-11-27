import { AfterViewInit, Component, ElementRef, NgZone, OnDestroy, effect, inject, input, output, viewChild } from '@angular/core';
import * as L from 'leaflet';
import { MapPoint } from '../../core/models';
import { money } from '../../core/utils/format';

const TANZANIA: L.LatLngExpression = [-6.37, 34.89];

/**
 * OpenStreetMap via Leaflet (no API key). Two modes:
 *  - points: price pins with popups (map search, property location)
 *  - picker: click/drag a single pin to choose coordinates (property form)
 */
@Component({
  selector: 'app-map',
  template: `<div #host class="h-full w-full overflow-hidden rounded-2xl" [style.min-height]="minHeight()"></div>`,
})
export class MapComponent implements AfterViewInit, OnDestroy {
  readonly points = input<MapPoint[]>([]);
  readonly picker = input(false);
  readonly lat = input<number | null>(null);
  readonly lng = input<number | null>(null);
  readonly zoom = input(12);
  readonly minHeight = input('320px');
  readonly fit = input(true);

  readonly picked = output<{ lat: number; lng: number }>();
  readonly selected = output<number>();
  readonly moved = output<{ north: number; south: number; east: number; west: number }>();

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private readonly zone = inject(NgZone);
  private map: L.Map | null = null;
  private layer = L.layerGroup();
  private pickerMarker: L.Marker | null = null;

  constructor() {
    effect(() => {
      const pts = this.points();
      if (this.map) this.drawPoints(pts);
    });
    effect(() => {
      const lat = this.lat();
      const lng = this.lng();
      if (this.map && this.picker() && lat != null && lng != null) this.placePicker(lat, lng, false);
    });
  }

  ngAfterViewInit(): void {
    const start: L.LatLngExpression = this.lat() != null && this.lng() != null ? [this.lat()!, this.lng()!] : TANZANIA;
    this.map = L.map(this.host().nativeElement, { scrollWheelZoom: true, attributionControl: true }).setView(start, this.lat() != null ? this.zoom() : 6);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(this.map);
    this.layer.addTo(this.map);

    if (this.picker()) {
      if (this.lat() != null && this.lng() != null) this.placePicker(this.lat()!, this.lng()!, false);
      this.map.on('click', (e: L.LeafletMouseEvent) => this.placePicker(e.latlng.lat, e.latlng.lng, true));
    } else {
      this.drawPoints(this.points());
    }

    this.map.on('moveend', () => {
      const b = this.map!.getBounds();
      this.zone.run(() => this.moved.emit({ north: b.getNorth(), south: b.getSouth(), east: b.getEast(), west: b.getWest() }));
    });
    setTimeout(() => this.map?.invalidateSize(), 150);
  }

  ngOnDestroy(): void {
    this.map?.remove();
  }

  /** Centre on the user's location (browser geolocation). */
  locate(): void {
    this.map?.locate({ setView: true, maxZoom: 14 });
  }

  flyTo(lat: number, lng: number, zoom = 15): void {
    this.map?.flyTo([lat, lng], zoom);
  }

  private drawPoints(points: MapPoint[]): void {
    this.layer.clearLayers();
    if (!points.length) return;
    const bounds: L.LatLngExpression[] = [];
    for (const p of points) {
      const cls = p.status === 'sold' || p.status === 'rented' ? 'rems-pin rems-pin--sold' : p.listing_type === 'rent' ? 'rems-pin rems-pin--rent' : 'rems-pin';
      const icon = L.divIcon({ className: '', html: `<span class="${cls}">${money(p.price, '', true).trim()}</span>`, iconSize: [0, 0] });
      const marker = L.marker([p.latitude, p.longitude], { icon, title: p.title });
      const img = p.cover ? `<img src="${p.cover}" style="width:220px;height:120px;object-fit:cover;border-radius:10px;margin-bottom:6px" onerror="this.remove()"/>` : '';
      marker.bindPopup(
        `${img}<div style="font-weight:800;font-size:13px;line-height:1.3">${escapeHtml(p.title)}</div>
         <div style="font-size:12px;opacity:.75">${escapeHtml([p.neighborhood, p.city].filter(Boolean).join(', '))}</div>
         <div style="font-weight:800;margin-top:4px">${money(p.price, p.currency)}${p.price_period === 'month' ? ' / month' : ''}</div>
         <a href="/properties/${p.id}" data-id="${p.id}" style="display:inline-block;margin-top:6px;font-weight:700">View property →</a>`,
      );
      marker.on('popupopen', (e) => {
        const a = (e.popup.getElement() as HTMLElement | undefined)?.querySelector('a[data-id]');
        a?.addEventListener('click', (ev) => {
          ev.preventDefault();
          this.zone.run(() => this.selected.emit(p.id));
        });
      });
      marker.addTo(this.layer);
      bounds.push([p.latitude, p.longitude]);
    }
    if (this.fit() && this.map) {
      bounds.length === 1 ? this.map.setView(bounds[0], this.zoom()) : this.map.fitBounds(L.latLngBounds(bounds), { padding: [40, 40], maxZoom: 14 });
    }
  }

  private placePicker(lat: number, lng: number, emit: boolean): void {
    const icon = L.divIcon({ className: '', html: '<span class="rems-pin">📍 Here</span>', iconSize: [0, 0] });
    if (!this.pickerMarker) {
      this.pickerMarker = L.marker([lat, lng], { draggable: true, icon }).addTo(this.map!);
      this.pickerMarker.on('dragend', () => {
        const ll = this.pickerMarker!.getLatLng();
        this.zone.run(() => this.picked.emit({ lat: round(ll.lat), lng: round(ll.lng) }));
      });
      if (!emit) this.map!.setView([lat, lng], 14);
    } else {
      this.pickerMarker.setLatLng([lat, lng]);
    }
    if (emit) this.zone.run(() => this.picked.emit({ lat: round(lat), lng: round(lng) }));
  }
}

function round(n: number): number {
  return Math.round(n * 1e7) / 1e7;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}
