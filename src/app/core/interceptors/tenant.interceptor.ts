import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { TenantService } from '../services/tenant.service';

/** Adds X-Organization to every API call and turns tenancy refusals into navigation. */
export const tenantInterceptor: HttpInterceptorFn = (req, next) => {
  const tenant = inject(TenantService);
  const router = inject(Router);
  const slug = tenant.slug();
  const toApi = req.url.startsWith(environment.apiUrl);
  const request = toApi && slug && !req.headers.has('X-Organization') ? req.clone({ setHeaders: { 'X-Organization': slug } }) : req;

  return next(request).pipe(
    catchError((err: unknown) => {
      if (toApi && err instanceof HttpErrorResponse) {
        const code = err.error?.code;
        if (code === 'organization_required' || code === 'organization_not_found' || code === 'not_a_member') {
          tenant.clear();
          void router.navigateByUrl('/dashboard');
        } else if (code === 'organization_suspended') {
          void router.navigate(['/no-agency'], { queryParams: { reason: 'suspended' } });
        } else if (err.status === 401 && !req.url.endsWith('/auth/login')) {
          try {
            localStorage.removeItem('rems_token');
          } catch {
            /* ignore */
          }
          void router.navigateByUrl('/login');
        }
      }
      return throwError(() => err);
    }),
  );
};
