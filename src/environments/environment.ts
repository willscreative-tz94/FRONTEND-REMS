export const environment = {
  production: true,
  apiUrl: '/api',
  /** Set to e.g. 'rems.app' to resolve agencies from the subdomain. */
  tenantBaseDomain: '',
  /**
   * Fallback only — the backend's GET /api/app-config (TENANCY_MODE) decides at runtime.
   * 'multitenant' = REMS marketplace; 'enterprise' = one agency's own system.
   */
  tenancyMode: 'multitenant' as 'multitenant' | 'enterprise',
  /** Agency slug pinned in enterprise mode (fallback when the backend is unreachable). */
  enterpriseOrganization: '' as string,
};
