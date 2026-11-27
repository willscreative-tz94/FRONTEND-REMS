import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Brand, Paginated, Property } from '../../core/models';

export interface PublicAgency {
  name: string;
  slug: string;
  city: string | null;
  country: string;
  verified: boolean;
  brand: Brand;
  listings: number;
}

/** Unauthenticated listing API; the agency is named explicitly (not the signed-in tenant). */
@Injectable({ providedIn: 'root' })
export class PublicApi {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  agencies(): Promise<{ data: PublicAgency[] }> {
    return firstValueFrom(this.http.get<{ data: PublicAgency[] }>(`${this.base}/public/organizations`));
  }

  properties(agency: string, params: Record<string, string | number> = {}): Promise<Paginated<Property>> {
    return firstValueFrom(this.http.get<Paginated<Property>>(`${this.base}/public/properties`, { headers: this.h(agency), params }));
  }

  property(agency: string, slug: string): Promise<{ data: Property }> {
    return firstValueFrom(this.http.get<{ data: Property }>(`${this.base}/public/properties/${encodeURIComponent(slug)}`, { headers: this.h(agency) }));
  }

  brand(agency: string): Promise<Brand> {
    return firstValueFrom(this.http.get<Brand>(`${this.base}/public/brand`, { headers: this.h(agency) }));
  }

  enquire(agency: string, propertyId: number, body: { name: string; email: string; phone?: string; message: string }): Promise<{ message: string }> {
    return firstValueFrom(this.http.post<{ message: string }>(`${this.base}/public/properties/${propertyId}/enquiry`, body, { headers: this.h(agency) }));
  }

  private h(agency: string): HttpHeaders {
    return new HttpHeaders({ 'X-Organization': agency });
  }
}
