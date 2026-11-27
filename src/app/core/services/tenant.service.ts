import { Injectable, computed, inject, signal } from '@angular/core';
import { CurrentOrganization, OrganizationSummary } from '../models';
import { applyBrandTheme } from '../utils/brand-theme.util';
import { TENANT_STORAGE_KEY, initialTenantSlug, pinnedTenantSlug } from '../utils/tenant-identity';
import { ApiService } from './api.service';

/**
 * Which agency (tenant) this tab works in. Every API call carries its slug as
 * X-Organization (tenantInterceptor); the backend checks membership and scopes
 * every query to it.
 */
@Injectable({ providedIn: 'root' })
export class TenantService {
  private readonly api = inject(ApiService);

  private readonly slugSignal = signal<string | null>(initialTenantSlug());
  private readonly organizationsSignal = signal<OrganizationSummary[]>([]);
  private readonly currentSignal = signal<CurrentOrganization | null>(null);

  readonly slug = this.slugSignal.asReadonly();
  readonly organizations = this.organizationsSignal.asReadonly();
  readonly current = this.currentSignal.asReadonly();
  /** Enterprise install or agency subdomain: no switching away from this agency. */
  readonly pinned = pinnedTenantSlug() !== null;

  /** Agencies the user can switch to — none when pinned. */
  readonly switchable = computed(() => (this.pinned ? [] : this.organizationsSignal()));
  readonly otherOrganizations = computed(() => this.switchable().filter((o) => o.slug !== this.slugSignal()));
  readonly otherUnread = computed(() => this.otherOrganizations().reduce((s, o) => s + o.unread_notifications, 0));
  readonly currency = computed(() => this.currentSignal()?.currency ?? 'TZS');

  setOrganizations(list: OrganizationSummary[]): void {
    this.organizationsSignal.set(list);
  }

  setCurrent(org: CurrentOrganization | null): void {
    this.currentSignal.set(org);
    if (org) {
      this.persist(org.slug);
      applyBrandTheme(org.brand);
    }
  }

  /** After sign-in: keep the pinned agency if a member, else the default, else the first active one. */
  resolveAfterLogin(list: OrganizationSummary[], defaultSlug: string | null): string | null {
    this.setOrganizations(list);
    const member = (s: string | null) => !!s && list.some((o) => o.slug === s);
    const pinned = this.slugSignal();
    if (this.pinned) {
      this.persist(pinnedTenantSlug());
      return this.slugSignal();
    }
    const chosen = member(pinned) ? pinned : member(defaultSlug) ? defaultSlug : this.firstAvailable(list);
    this.persist(chosen);
    return chosen;
  }

  chooseDefault(): string | null {
    if (this.pinned) return null;
    const chosen = this.firstAvailable(this.organizationsSignal());
    this.persist(chosen);
    return chosen;
  }

  async refreshCurrent(): Promise<void> {
    const res = await this.api.get<{ data: CurrentOrganization }>('organization');
    this.setCurrent(res.data);
  }

  /** Switch agency: record it server-side, then reload so nothing from the old tenant lingers. */
  async switchTo(slug: string, path = '/dashboard'): Promise<void> {
    await this.api.post(`organizations/${encodeURIComponent(slug)}/switch`);
    this.persist(slug);
    window.location.assign(path);
  }

  clear(): void {
    this.persist(null);
    this.organizationsSignal.set([]);
    this.currentSignal.set(null);
  }

  private firstAvailable(list: OrganizationSummary[]): string | null {
    const open = list.filter((o) => o.status !== 'suspended');
    return (open.find((o) => o.role !== 'platform') ?? open[0])?.slug ?? null;
  }

  private persist(slug: string | null): void {
    if (this.pinned && slug !== pinnedTenantSlug()) return;
    this.slugSignal.set(slug);
    try {
      slug ? localStorage.setItem(TENANT_STORAGE_KEY, slug) : localStorage.removeItem(TENANT_STORAGE_KEY);
    } catch {
      /* private mode: in-memory slug still works */
    }
  }
}
