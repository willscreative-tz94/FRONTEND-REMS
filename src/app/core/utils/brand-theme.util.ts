import { Brand } from '../models';
import { initialTenantSlug } from './tenant-identity';

const STYLE_TAG_ID = 'brand-theme-override';

/** One brand + accent scale derived from two hex values via color-mix(). */
function scaleFor(primaryHex: string, accentHex: string): string {
  return `
  --color-brand-500: ${primaryHex};
  --color-brand-50:  color-mix(in srgb, var(--color-brand-500) 6%,  white);
  --color-brand-100: color-mix(in srgb, var(--color-brand-500) 14%, white);
  --color-brand-200: color-mix(in srgb, var(--color-brand-500) 30%, white);
  --color-brand-300: color-mix(in srgb, var(--color-brand-500) 50%, white);
  --color-brand-400: color-mix(in srgb, var(--color-brand-500) 75%, white);
  --color-brand-600: color-mix(in srgb, var(--color-brand-500) 82%, black);
  --color-brand-700: color-mix(in srgb, var(--color-brand-500) 62%, black);
  --color-brand-800: color-mix(in srgb, var(--color-brand-500) 45%, black);
  --color-brand-900: color-mix(in srgb, var(--color-brand-500) 32%, black);
  --color-brand-950: color-mix(in srgb, var(--color-brand-500) 24%, black);
  --color-accent-500: ${accentHex};
  --color-accent-300: color-mix(in srgb, var(--color-accent-500) 45%, white);
  --color-accent-400: color-mix(in srgb, var(--color-accent-500) 75%, white);
  --color-accent-600: color-mix(in srgb, var(--color-accent-500) 82%, black);
  --color-accent-700: color-mix(in srgb, var(--color-accent-500) 62%, black);`;
}

/** The light scale stays on :root; dark mode keeps it too, so the navy shell stays consistent with the agency's hue. */
export function applyBrandTheme(brand: Pick<Brand, 'light_primary_hex' | 'light_accent_hex' | 'dark_primary_hex' | 'dark_accent_hex'>): void {
  const css = `:root {${scaleFor(brand.light_primary_hex, brand.light_accent_hex)}\n}`;
  let tag = document.getElementById(STYLE_TAG_ID) as HTMLStyleElement | null;
  if (!tag) {
    tag = document.createElement('style');
    tag.id = STYLE_TAG_ID;
    document.head.appendChild(tag);
  }
  tag.textContent = css;
}

/** Before Angular boots: paint the remembered agency's brand so there's no colour flash. */
export async function loadBrandThemeBeforeBootstrap(apiUrl: string): Promise<void> {
  const slug = initialTenantSlug();
  if (!slug) return;
  try {
    const response = await fetch(`${apiUrl}/brand-settings`, {
      signal: AbortSignal.timeout(1500),
      headers: { Accept: 'application/json', 'X-Organization': slug },
    });
    if (response.ok) applyBrandTheme((await response.json()) as Brand);
  } catch {
    /* offline or slow backend: keep the defaults */
  }
}
