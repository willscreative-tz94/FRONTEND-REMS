import { inject } from '@angular/core';
import { ActivatedRouteSnapshot, CanActivateFn, Router } from '@angular/router';
import { enterpriseSlug } from '../config/app-config';
import { Role } from '../models';
import { AuthService } from '../services/auth.service';
import { TenantService } from '../services/tenant.service';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? true : inject(Router).parseUrl('/login');
};

export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.isAuthenticated() ? inject(Router).parseUrl('/dashboard') : true;
};

/** The shell only opens inside an agency. */
export const tenantGuard: CanActivateFn = async () => {
  const tenant = inject(TenantService);
  if (tenant.current()) return true;
  const url = await inject(AuthService).enterOrganization();
  return tenant.current() ? true : inject(Router).parseUrl(url);
};

/** data: { roles: ['owner','admin'] } */
export const roleGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const roles = (route.data['roles'] ?? []) as Role[];
  const role = inject(AuthService).role();
  return role && roles.includes(role) ? true : inject(Router).parseUrl('/dashboard');
};

export const platformGuard: CanActivateFn = () => {
  return inject(AuthService).isPlatformOwner() ? true : inject(Router).parseUrl('/dashboard');
};

/**
 * Enterprise install: the agency's own storefront replaces the REMS marketplace
 * page, and other agencies' storefronts are not reachable.
 */
export const storefrontGuard: CanActivateFn = (route: ActivatedRouteSnapshot) => {
  const slug = enterpriseSlug();
  if (!slug) return true;
  const asked = route.paramMap.get('agency');
  if (asked === slug) return true;
  const rest = route.paramMap.get('slug');
  return inject(Router).createUrlTree(rest ? ['/explore', slug, rest] : ['/explore', slug]);
};
