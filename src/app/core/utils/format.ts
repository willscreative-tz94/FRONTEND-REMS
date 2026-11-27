/** Shared display helpers used across pages. */

export function money(value: string | number | null | undefined, currency = 'TZS', compact = false): string {
  const n = Number(value ?? 0);
  if (compact) {
    const abs = Math.abs(n);
    if (abs >= 1e9) return `${currency} ${(n / 1e9).toFixed(abs >= 1e10 ? 0 : 1)}B`;
    if (abs >= 1e6) return `${currency} ${(n / 1e6).toFixed(abs >= 1e7 ? 0 : 1)}M`;
    if (abs >= 1e3) return `${currency} ${(n / 1e3).toFixed(0)}K`;
  }
  return `${currency} ${n.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function pricePeriod(period: string | null | undefined): string {
  return period === 'month' ? ' / month' : period === 'year' ? ' / year' : '';
}

export function label(value: string | null | undefined): string {
  return (value ?? '').replace(/_/g, ' ');
}

export function initials(name: string | null | undefined): string {
  return (name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
}

export function relativeTime(iso: string | null | undefined): string {
  if (!iso) return '';
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  const abs = Math.abs(diff);
  const fmt = (n: number, u: string) => `${Math.round(n)} ${u}${Math.round(n) === 1 ? '' : 's'}`;
  const text = abs < 60 ? 'just now' : abs < 3600 ? fmt(abs / 60, 'min') : abs < 86400 ? fmt(abs / 3600, 'hour') : abs < 2592000 ? fmt(abs / 86400, 'day') : new Date(iso).toLocaleDateString();
  if (abs < 60 || abs >= 2592000) return text;
  return diff >= 0 ? `${text} ago` : `in ${text}`;
}

const TONES: Record<string, string> = {
  // listing
  available: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  under_offer: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  sold: 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300',
  rented: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  draft: 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300',
  off_market: 'bg-slate-100 text-slate-500 dark:bg-slate-500/15 dark:text-slate-400',
  // verification
  verified: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  pending: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  unverified: 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300',
  rejected: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  suspended: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  // viewings
  requested: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  confirmed: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  completed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  cancelled: 'bg-slate-100 text-slate-500 dark:bg-slate-500/15 dark:text-slate-400',
  no_show: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  // deals
  offer: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  negotiating: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300',
  accepted: 'bg-teal-100 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  contract: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
  // payments / commissions / contracts
  processing: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  failed: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  refunded: 'bg-slate-200 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300',
  approved: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  paid: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  sent: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  signed: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  active: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  expired: 'bg-slate-200 text-slate-600 dark:bg-slate-500/20 dark:text-slate-300',
  terminated: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  // customers
  lead: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  closed: 'bg-slate-200 text-slate-700 dark:bg-slate-500/20 dark:text-slate-300',
  lost: 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  open: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  // roles
  owner: 'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200',
  admin: 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200',
  broker: 'bg-accent-300/40 text-accent-700 dark:bg-accent-500/20 dark:text-accent-300',
  agent: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  customer: 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300',
  sale: 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200',
  rent: 'bg-accent-300/40 text-accent-700 dark:bg-accent-500/20 dark:text-accent-300',
  rental: 'bg-accent-300/40 text-accent-700 dark:bg-accent-500/20 dark:text-accent-300',
};

export function tone(status: string | null | undefined): string {
  return TONES[status ?? ''] ?? 'bg-slate-100 text-slate-600 dark:bg-slate-500/15 dark:text-slate-300';
}

export function apiError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  const e = err as { error?: { message?: string; errors?: Record<string, string[]> } };
  const first = e?.error?.errors ? Object.values(e.error.errors)[0]?.[0] : null;
  return first || e?.error?.message || fallback;
}

/** Brand-tinted placeholder for missing/broken listing photos. */
export const PLACEHOLDER_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e3a77"/><stop offset="1" stop-color="#061933"/></linearGradient></defs><rect width="400" height="260" fill="url(#g)"/><path d="M150 150l50-42 50 42M162 140v42h76v-42" fill="none" stroke="#9ebeea" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  );

export function onImgError(event: Event): void {
  const img = event.target as HTMLImageElement;
  if (img.src !== PLACEHOLDER_IMG) img.src = PLACEHOLDER_IMG;
}
