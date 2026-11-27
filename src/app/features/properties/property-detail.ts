import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Customer, MapPoint, Property } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { apiError, onImgError } from '../../core/utils/format';
import { Avatar } from '../../shared/components/avatar';
import { Badge } from '../../shared/components/badge';
import { Gallery } from '../../shared/components/gallery';
import { Icon } from '../../shared/components/icon';
import { MapComponent } from '../../shared/components/map';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

type Modal = 'viewing' | 'offer' | 'message' | 'media' | 'document' | null;

@Component({
  selector: 'app-property-detail',
  imports: [FormsModule, RouterLink, Icon, Badge, Avatar, Gallery, MapComponent, ...FORMAT_PIPES],
  templateUrl: './property-detail.html',
})
export class PropertyDetail implements OnInit {
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  protected readonly auth = inject(AuthService);
  readonly id = input.required<string>();

  protected readonly p = signal<Property | null>(null);
  protected readonly modal = signal<Modal>(null);
  protected readonly busy = signal(false);
  protected readonly customers = signal<Customer[]>([]);
  protected readonly busySlots = signal<{ start: string; end: string }[]>([]);
  protected readonly onImgError = onImgError;

  protected readonly canManage = computed(() => {
    const p = this.p();
    const u = this.auth.currentUser();
    if (!p || !u) return false;
    return this.auth.isAdmin() || this.auth.role() === 'broker' || (this.auth.role() === 'agent' && p.agent_id === u.agent_id);
  });
  protected readonly open = computed(() => ['available', 'under_offer'].includes(this.p()?.status ?? ''));
  protected readonly point = computed<MapPoint | null>(() => {
    const p = this.p();
    return p?.latitude && p.longitude ? ({ ...p, cover: p.media?.[0]?.src ?? null, latitude: p.latitude, longitude: p.longitude } as MapPoint) : null;
  });
  protected readonly specs = computed(() => {
    const p = this.p();
    if (!p) return [];
    return [
      ['bed', 'Bedrooms', p.bedrooms],
      ['bath', 'Bathrooms', p.bathrooms],
      ['area', 'Floor area', p.area_sqm ? `${Math.round(+p.area_sqm)} m²` : null],
      ['map', 'Plot size', p.plot_size_sqm ? `${Math.round(+p.plot_size_sqm)} m²` : null],
      ['car', 'Parking', p.parking],
      ['calendar', 'Year built', p.year_built],
      ['home', 'Furnished', p.furnished ? 'Yes' : 'No'],
      ['eye', 'Views', p.views_count],
    ].filter((s) => s[2] !== null && s[2] !== undefined) as [string, string, string | number][];
  });

  viewing = { date: '', time: '10:00', type: 'in_person', customer_id: '', customer_notes: '' };
  offer = { offer_amount: 0, deposit_amount: 0, payment_plan: 'full', notes: '', customer_id: '' };
  message = '';
  mediaUrl = '';
  mediaType = 'video';
  mediaCaption = '';
  doc = { category: 'title_deed', name: '' };
  private docFile: File | null = null;

  async ngOnInit(): Promise<void> {
    await this.load();
  }

  async load(): Promise<void> {
    try {
      this.p.set((await this.api.get<{ data: Property }>(`properties/${this.id()}`)).data);
    } catch (e) {
      this.toast.error(apiError(e, 'Property not found.'));
      void this.router.navigateByUrl('/properties');
    }
  }

  async openModal(m: Modal): Promise<void> {
    const p = this.p()!;
    if ((m === 'viewing' || m === 'offer') && this.auth.isStaff() && !this.customers().length) {
      this.customers.set((await this.api.get<{ data: Customer[] }>('customers', { all: 1 })).data);
    }
    if (m === 'viewing') {
      const d = new Date(Date.now() + 86400000);
      this.viewing.date = d.toISOString().slice(0, 10);
      await this.loadSlots();
    }
    if (m === 'offer') {
      this.offer.offer_amount = Math.round(+p.price);
      this.offer.deposit_amount = Math.round(+p.price * (p.listing_type === 'rent' ? 2 : 0.1));
      this.offer.payment_plan = p.listing_type === 'rent' ? 'monthly_rent' : 'full';
    }
    if (m === 'message') this.message = `Hello, I'm interested in ${p.title} (${p.reference}).`;
    this.modal.set(m);
  }

  async loadSlots(): Promise<void> {
    if (!this.viewing.date) return;
    this.busySlots.set((await this.api.get<{ data: { busy: { start: string; end: string }[] } }>(`properties/${this.id()}/availability`, { date: this.viewing.date })).data.busy);
  }

  async toggleFavorite(): Promise<void> {
    const res = await this.api.post<{ is_favorite: boolean }>(`properties/${this.id()}/favorite`);
    this.p.update((p) => (p ? { ...p, is_favorite: res.is_favorite } : p));
    this.toast.success(res.is_favorite ? 'Saved to your homes' : 'Removed from saved');
  }

  async bookViewing(): Promise<void> {
    await this.run(async () => {
      await this.api.post('viewings', {
        property_id: this.p()!.id,
        scheduled_at: `${this.viewing.date} ${this.viewing.time}:00`,
        type: this.viewing.type,
        customer_notes: this.viewing.customer_notes,
        customer_id: this.viewing.customer_id || undefined,
      });
      this.toast.success(this.auth.isCustomer() ? 'Viewing requested — the agent will confirm shortly.' : 'Viewing booked.');
    });
  }

  async makeOffer(): Promise<void> {
    await this.run(async () => {
      const res = await this.api.post<{ data: { id: number } }>('sales', { property_id: this.p()!.id, ...this.offer, customer_id: this.offer.customer_id || undefined });
      this.toast.success('Offer submitted.');
      void this.router.navigate(['/sales', res.data.id]);
    });
  }

  async sendMessage(): Promise<void> {
    await this.run(async () => {
      const res = await this.api.post<{ data: { id: number } }>('conversations', { property_id: this.p()!.id, body: this.message });
      void this.router.navigate(['/messages', res.data.id]);
    });
  }

  async uploadMedia(event: Event): Promise<void> {
    const files = Array.from((event.target as HTMLInputElement).files ?? []);
    if (!files.length) return;
    const fd = new FormData();
    files.forEach((f) => fd.append('files[]', f));
    if (this.mediaCaption) fd.append('caption', this.mediaCaption);
    await this.run(async () => {
      const res = await this.api.post<{ data: unknown[]; skipped?: string[] }>(`properties/${this.id()}/media`, fd);
      this.toast.success(`${res.data.length} file(s) uploaded`);
      if (res.skipped?.length) this.toast.error(`Too large (max 8 MB), not uploaded: ${res.skipped.join(', ')}`);
      await this.load();
    }, false);
    (event.target as HTMLInputElement).value = '';
  }

  async addMediaUrl(): Promise<void> {
    await this.run(async () => {
      await this.api.post(`properties/${this.id()}/media`, { url: this.mediaUrl, type: this.mediaType, caption: this.mediaCaption });
      this.mediaUrl = '';
      await this.load();
    }, false);
  }

  async setCover(mediaId: number): Promise<void> {
    await this.api.patch(`properties/${this.id()}/media/${mediaId}`, { is_cover: true });
    await this.load();
  }

  async deleteMedia(mediaId: number): Promise<void> {
    if (!confirm('Remove this media item?')) return;
    await this.api.delete(`properties/${this.id()}/media/${mediaId}`);
    await this.load();
  }

  pickDoc(event: Event): void {
    this.docFile = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  async uploadDocument(): Promise<void> {
    if (!this.docFile) return;
    const fd = new FormData();
    fd.append('file', this.docFile);
    fd.append('category', this.doc.category);
    fd.append('owner_type', 'property');
    fd.append('owner_id', String(this.p()!.id));
    if (this.doc.name) fd.append('name', this.doc.name);
    await this.run(async () => {
      await this.api.post('documents', fd);
      this.toast.success('Document uploaded for verification.');
      await this.load();
    });
  }

  async downloadDoc(id: number, name: string): Promise<void> {
    await this.api.download(`documents/${id}/download`, name);
  }

  async submitVerification(): Promise<void> {
    await this.api.post(`properties/${this.id()}/submit-verification`);
    this.toast.success('Sent to admins for verification.');
    await this.load();
  }

  async setStatus(status: string): Promise<void> {
    await this.api.put(`properties/${this.id()}`, { status });
    await this.load();
  }

  async archive(): Promise<void> {
    if (!confirm('Archive this listing? It will disappear from search.')) return;
    await this.api.delete(`properties/${this.id()}`);
    this.toast.success('Listing archived.');
    void this.router.navigateByUrl('/properties');
  }

  slotTaken(time: string): boolean {
    return this.busySlots().some((s) => time >= s.start && time < s.end);
  }

  readonly times = Array.from({ length: 20 }, (_, i) => `${String(8 + Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

  private async run(fn: () => Promise<void>, close = true): Promise<void> {
    this.busy.set(true);
    try {
      await fn();
      if (close) this.modal.set(null);
    } catch (e) {
      this.toast.error(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
