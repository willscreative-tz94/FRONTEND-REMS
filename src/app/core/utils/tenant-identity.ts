import { environment } from '../../../environments/environment';
import { appConfig, enterpriseSlug } from '../config/app-config';

export const TENANT_STORAGE_KEY = 'rems_tenant';

/** Agency slug from the subdomain when tenantBaseDomain is set (acme.rems.app → "acme"). */
export function tenantSlugFromLocation(): string | null {
  const base = appConfig().base_domain || environment.tenantBaseDomain;
  if (!base) return null;
  const host = window.location.hostname.toLowerCase();
  if (!host.endsWith('.' + base)) return null;
  const sub = host.slice(0, -(base.length + 1));
  return sub && !sub.includes('.') ? sub : null;
}

/** The agency this tab cannot leave: the enterprise agency, or the one named by the subdomain. */
export function pinnedTenantSlug(): string | null {
  return enterpriseSlug() ?? tenantSlugFromLocation();
}

export function initialTenantSlug(): string | null {
  const pinned = pinnedTenantSlug();
  if (pinned) return pinned;
  try {
    return localStorage.getItem(TENANT_STORAGE_KEY);
  } catch {
    return null;
  }
}
