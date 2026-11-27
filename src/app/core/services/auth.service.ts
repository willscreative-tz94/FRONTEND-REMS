import { HttpErrorResponse, HttpHeaders, HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CurrentOrganization, OrganizationSummary, OtpChallenge, SessionResponse, User } from '../models';
import { TenantService } from './tenant.service';

const TOKEN_KEY = 'rems_token';

interface MeResponse {
  data: User;
  organizations: OrganizationSummary[];
  organization: CurrentOrganization | null;
}

export interface RegisterPayload {
  name: string;
  email: string;
  phone?: string;
  password: string;
  password_confirmation: string;
  organization: string;
  type?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tenant = inject(TenantService);

  private readonly userSignal = signal<User | null>(null);
  readonly currentUser = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.userSignal() !== null);

  /** Role in the current agency. */
  readonly role = computed(() => this.userSignal()?.role ?? null);
  readonly isAdmin = computed(() => !!this.userSignal()?.is_admin);
  readonly isCustomer = computed(() => this.role() === 'customer');
  readonly isStaff = computed(() => ['owner', 'admin', 'broker', 'agent'].includes(this.role() ?? ''));
  readonly isBrokerOrAdmin = computed(() => ['owner', 'admin', 'broker'].includes(this.role() ?? ''));
  readonly isPlatformOwner = computed(() => this.userSignal()?.platform_role === 'owner');

  get token(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  }

  /** Password step. Returns a challenge when the emailed one-time code is required (the default), else signs in. */
  async login(email: string, password: string): Promise<OtpChallenge | null> {
    return this.sessionOrChallenge(this.http.post<SessionResponse | OtpChallenge>(`${environment.apiUrl}/auth/login`, { email, password }));
  }

  /** Creates the account; returns a challenge to confirm the email before the first session. */
  async register(payload: RegisterPayload): Promise<OtpChallenge | null> {
    return this.sessionOrChallenge(this.http.post<SessionResponse | OtpChallenge>(`${environment.apiUrl}/auth/register`, payload));
  }

  /** Code step: completes the sign-in. */
  async verifyOtp(challenge: string, code: string): Promise<void> {
    this.applySession(await firstValueFrom(this.http.post<SessionResponse>(`${environment.apiUrl}/auth/otp/verify`, { challenge, code })));
  }

  resendOtp(challenge: string): Promise<OtpChallenge> {
    return firstValueFrom(this.http.post<OtpChallenge>(`${environment.apiUrl}/auth/otp/resend`, { challenge }));
  }

  private async sessionOrChallenge(request: Observable<SessionResponse | OtpChallenge>): Promise<OtpChallenge | null> {
    const res = await firstValueFrom(request);
    if ('otp_required' in res && res.otp_required) return res;
    this.applySession(res as SessionResponse);
    return null;
  }

  private applySession(res: SessionResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    this.userSignal.set(res.user);
    this.tenant.resolveAfterLogin(res.organizations, res.default_organization);
  }

  /** After sign-in: load the user inside their agency and say where to go. */
  async enterOrganization(): Promise<string> {
    await this.restoreSession();
    if (!this.tenant.current() && this.tenant.chooseDefault()) {
      await this.restoreSession();
    }
    if (this.tenant.current()) return '/dashboard';
    if (this.isPlatformOwner()) return '/console';
    return '/no-agency';
  }

  async restoreSession(): Promise<void> {
    if (!this.token) return;
    try {
      this.applyMe(await this.fetchMe());
    } catch (err) {
      const code = err instanceof HttpErrorResponse ? err.error?.code : undefined;
      if (code === 'not_a_member' || code === 'organization_not_found' || code === 'organization_suspended') {
        this.tenant.clear();
        try {
          this.applyMe(await this.fetchMe(true));
          return;
        } catch {
          /* fall through to sign-out */
        }
      }
      this.forget();
    }
  }

  setUser(user: User): void {
    this.userSignal.set(user);
  }

  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.http.post(`${environment.apiUrl}/auth/logout`, {}));
    } catch {
      /* token already invalid */
    } finally {
      this.forget();
      this.tenant.setOrganizations([]);
      this.tenant.setCurrent(null);
      void this.router.navigateByUrl('/login');
    }
  }

  private forget(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
    this.userSignal.set(null);
  }

  private fetchMe(withoutTenant = false): Promise<MeResponse> {
    const headers = withoutTenant ? new HttpHeaders({ 'X-Organization': '' }) : undefined;
    return firstValueFrom(this.http.get<MeResponse>(`${environment.apiUrl}/auth/me`, { headers }));
  }

  private applyMe(res: MeResponse): void {
    this.userSignal.set(res.data);
    this.tenant.setOrganizations(res.organizations);
    this.tenant.setCurrent(res.organization);
  }
}
