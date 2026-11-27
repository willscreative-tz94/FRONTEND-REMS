export const environment = {
  production: false,
  /** `ng serve` proxies /api and /storage to Laravel on 127.0.0.1:8000 (proxy.conf.json). */
  apiUrl: '/api',
  tenantBaseDomain: '',
  /**
   * Fallback only — the backend's GET /api/app-config (TENANCY_MODE) decides at runtime.
   * 'multitenant' = REMS marketplace; 'enterprise' = one agency's own system.
   */
  tenancyMode: 'multitenant' as 'multitenant' | 'enterprise',
  /** Agency slug pinned in enterprise mode (fallback when the backend is unreachable). */
  enterpriseOrganization: '' as string,
};
