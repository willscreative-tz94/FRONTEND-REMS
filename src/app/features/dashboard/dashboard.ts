import { DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Agent, Customer, Property, Sale, Viewing } from '../../core/models';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { TenantService } from '../../core/services/tenant.service';
import { label, money } from '../../core/utils/format';
import { Avatar } from '../../shared/components/avatar';
import { Badge } from '../../shared/components/badge';
import { ChartComponent, brandPalette } from '../../shared/components/chart';
import { Icon } from '../../shared/components/icon';
import { PropertyCard } from '../../shared/components/property-card';
import { FORMAT_PIPES } from '../../shared/pipes/format.pipes';

interface StaffData {
  kpis: Record<string, number>;
  charts: {
    months: string[];
    sales_value: number[];
    deals: number[];
    revenue: number[];
    listings_by_type: { label: string; value: number }[];
    listings_by_status: { label: string; value: number }[];
    pipeline: { label: string; value: number }[];
  };
  upcoming_viewings: Viewing[];
  recent_deals: Sale[];
  top_agents: (Agent & { closed: number; volume: string | null })[];
  recent_listings: Property[];
}

interface CustomerData {
  customer: Customer | null;
  kpis: Record<string, number>;
  upcoming_viewings: Viewing[];
  deals: Sale[];
  recommended: Property[];
  assigned_agent: Agent | null;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, Icon, Badge, Avatar, ChartComponent, PropertyCard, ...FORMAT_PIPES],
  templateUrl: './dashboard.html',
})
export class Dashboard implements OnInit {
  private readonly api = inject(ApiService);
  protected readonly auth = inject(AuthService);
  protected readonly tenant = inject(TenantService);

  protected readonly staff = signal<StaffData | null>(null);
  protected readonly customer = signal<CustomerData | null>(null);
  protected readonly loading = signal(true);
  protected readonly cur = this.tenant.currency;

  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  });

  protected readonly cards = computed(() => {
    const k = this.staff()?.kpis;
    if (!k) return [];
    const c = this.cur();
    return [
      { label: 'Active listings', value: k['active_listings'], sub: `${k['listings_this_month']} new this month`, icon: 'building', link: '/properties', tone: 'bg-brand-600' },
      { label: 'Customers', value: k['customers'], sub: `${k['new_leads']} new leads`, icon: 'users', link: '/customers', tone: 'bg-sky-500' },
      { label: 'Upcoming viewings', value: k['upcoming_viewings'], sub: `${k['viewing_requests']} awaiting confirmation`, icon: 'calendar', link: '/viewings', tone: 'bg-amber-500' },
      { label: 'Open deals', value: k['open_deals'], sub: `${money(k['pipeline_value'], c, true)} in pipeline`, icon: 'handshake', link: '/sales', tone: 'bg-accent-500' },
      { label: 'Collected this month', value: money(k['revenue_this_month'], c, true), sub: `${money(k['sales_this_month'], c, true)} closed`, icon: 'card', link: '/payments', tone: 'bg-emerald-500' },
      { label: 'Commission due', value: money(k['commission_pending'], c, true), sub: 'pending & approved', icon: 'coins', link: '/commissions', tone: 'bg-violet-500' },
    ];
  });

  protected readonly alerts = computed(() => {
    const k = this.staff()?.kpis;
    if (!k) return [];
    return [
      k['pending_verification'] && this.auth.isAdmin() ? { text: `${k['pending_verification']} listing(s) awaiting verification`, link: '/admin/verifications' } : null,
      k['viewing_requests'] ? { text: `${k['viewing_requests']} viewing request(s) to confirm`, link: '/viewings' } : null,
      k['unread_messages'] ? { text: `${k['unread_messages']} conversation(s) with unread messages`, link: '/messages' } : null,
      k['contracts_awaiting'] ? { text: `${k['contracts_awaiting']} contract(s) awaiting customer signature`, link: '/contracts' } : null,
    ].filter((a): a is { text: string; link: string } => !!a);
  });

  protected readonly salesDatasets = computed(() => {
    const ch = this.staff()?.charts;
    if (!ch) return [];
    const [brand, accent] = brandPalette();
    return [
      { type: 'bar' as const, label: 'Closed deal value', data: ch.sales_value, backgroundColor: brand, borderRadius: 6, order: 2 },
      { type: 'line' as const, label: 'Payments collected', data: ch.revenue, borderColor: accent, backgroundColor: accent, tension: 0.35, pointRadius: 3, order: 1 },
    ];
  });

  protected doughnut(items: { label: string; value: number }[] | undefined) {
    return [{ data: (items ?? []).map((i) => i.value), backgroundColor: brandPalette(), borderWidth: 0 }];
  }

  protected barSet(items: { label: string; value: number }[] | undefined, name: string) {
    return [{ label: name, data: (items ?? []).map((i) => i.value), backgroundColor: brandPalette()[0], borderRadius: 6 }];
  }

  protected labels(items: { label: string; value: number }[] | undefined): string[] {
    return (items ?? []).map((i) => label(i.label));
  }

  async ngOnInit(): Promise<void> {
    try {
      const res = await this.api.get<{ data: StaffData | CustomerData }>('dashboard');
      this.auth.isCustomer() ? this.customer.set(res.data as CustomerData) : this.staff.set(res.data as StaffData);
    } finally {
      this.loading.set(false);
    }
  }

  async toggleFavorite(p: Property): Promise<void> {
    const res = await this.api.post<{ is_favorite: boolean }>(`properties/${p.id}/favorite`);
    p.is_favorite = res.is_favorite;
    this.customer.update((c) => (c ? { ...c, recommended: [...c.recommended] } : c));
  }
}
