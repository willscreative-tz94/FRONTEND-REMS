import { Injectable, computed, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Brand } from '../models';

/**
 * multitenant — the REMS marketplace: many agencies, a public directory and an agency switcher.
 * enterprise  — one agency runs REMS as its own white-labelled system; everything is pinned to it.
 */
export type TenancyMode = 'multitenant' | 'enterprise';

export interface EnterpriseOrganization {
  name: string;
  slug: string;
  city: string | null;
  country: string;
  verified: boolean;
  brand: Brand;
}

/** Opening screen, edited by super admins in the Platform Console. Null URLs = bundled defaults. */
export interface SplashConfig {
  video_url: string | null;
  video_type: string | null;
  poster_url: string | null;
  video_enabled: boolean;
  /** Darkening over the video, 0–90 (%). */
  overlay: number;
  /** Marketplace visitors' headline / intro (optional overrides). */
  headline: string | null;
  lede: string | null;
  version: string | null;
}

export const DEFAULT_SPLASH: SplashConfig = {
  video_url: null,
  video_type: null,
  poster_url: null,
  video_enabled: true,
  overlay: 55,
  headline: null,
  lede: null,
  version: null,
};

export const DEFAULT_SPLASH_VIDEO = '/media/splash-loop.webm';
export const DEFAULT_SPLASH_POSTER = '/media/splash-loop-poster.jpg';

export interface AppConfig {
  mode: TenancyMode;
  base_domain: string;
  platform: { name: string; tagline: string; powered_by?: string };
  organization: EnterpriseOrganization | null;
  splash?: SplashConfig;
}

const CACHE_KEY = 'rems_app_config';

/** Studio credited on every "Powered by" line. */
export const POWERED_BY = 'willscreativedesign';

function fallback(): AppConfig {
  const slug = environment.enterpriseOrganization;
  return {
    mode: environment.tenancyMode === 'enterprise' && slug ? 'enterprise' : 'multitenant',
    base_domain: environment.tenantBaseDomain,
    platform: { name: 'willsrems', tagline: 'Real Estate Management System', powered_by: POWERED_BY },
    organization: null,
  };
}

function readCache(): AppConfig | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? (JSON.parse(raw) as AppConfig) : null;
  } catch {
    return null;
  }
}

let loaded: AppConfig = readCache() ?? fallback();

/** Synchronous view of the config for code that runs outside DI (tenant-identity, brand theme). */
export function appConfig(): AppConfig {
  return loaded;
}

/** The agency every request is pinned to in enterprise mode. */
export function enterpriseSlug(): string | null {
  if (loaded.mode !== 'enterprise') return null;
  return loaded.organization?.slug ?? environment.enterpriseOrganization ?? null;
}

/**
 * Before Angular boots: ask the backend how this install runs, so switching
 * between marketplace and enterprise needs only TENANCY_MODE on the server —
 * no rebuild. Falls back to the last known config, then to the environment.
 */
export async function loadAppConfig(apiUrl: string): Promise<AppConfig> {
  try {
    const response = await fetch(`${apiUrl}/app-config`, { signal: AbortSignal.timeout(1500), headers: { Accept: 'application/json' } });
    if (response.ok) {
      loaded = { ...fallback(), ...((await response.json()) as Partial<AppConfig>) };
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(loaded));
      } catch {
        /* private mode */
      }
    }
  } catch {
    /* offline or slow backend: keep cached/fallback */
  }
  return loaded;
}

@Injectable({ providedIn: 'root' })
export class AppConfigService {
  private readonly config = signal<AppConfig>(loaded);

  readonly mode = computed(() => this.config().mode);
  readonly isEnterprise = computed(() => this.config().mode === 'enterprise');
  readonly isMultitenant = computed(() => this.config().mode === 'multitenant');
  readonly platform = computed(() => this.config().platform);
  readonly poweredBy = computed(() => `Powered by ${this.config().platform.powered_by || POWERED_BY}`);
  /** The pinned agency in enterprise mode, else null. */
  readonly organization = computed(() => (this.isEnterprise() ? this.config().organization : null));

  /** Name shown on public pages: the agency's in enterprise mode, REMS otherwise. */
  readonly publicName = computed(() => this.organization()?.brand.display_name || this.organization()?.name || this.platform().name);
  readonly publicTagline = computed(() => this.organization()?.brand.tagline || this.platform().tagline);
  readonly publicLogo = computed(() => this.organization()?.brand.logo_url || '/willsrems-logo.png');
  readonly splash = computed<SplashConfig>(() => ({ ...DEFAULT_SPLASH, ...(this.config().splash ?? {}) }));

  /** After a super admin edits the splash, so this tab and the next boot see it. */
  setSplash(splash: SplashConfig): void {
    loaded = { ...loaded, splash };
    this.config.set(loaded);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(loaded));
    } catch {
      /* private mode */
    }
  }
}
