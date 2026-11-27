import { CurrentOrganization, Role, User } from '../../core/models';
import { EnterpriseOrganization, POWERED_BY } from '../../core/config/app-config';

/**
 * Who is opening REMS decides which story the splash tells:
 *   marketplace — visitor on the multi-agency REMS marketplace
 *   storefront  — visitor on one agency's own (enterprise) REMS
 *   staff       — owner / admin / broker / agent entering their agency workspace
 *   customer    — buyer or tenant returning to their home search
 *   platform    — REMS platform owner heading to the console
 */
export type SplashKind = 'marketplace' | 'storefront' | 'staff' | 'customer' | 'platform';

export interface SplashStep {
  key: string;
  title: string;
  text: string;
  icon: string;
}

export interface SplashVariant {
  kind: SplashKind;
  brandName: string;
  brandSub: string;
  logo: string;
  /** Shown when the brand is an agency, so the platform credit stays visible. */
  poweredBy: boolean;
  poweredByLabel: string;
  eyebrow: string;
  title: string;
  lede: string;
  stepsLabel: string;
  steps: SplashStep[];
  preparing: string;
  cta: string;
  destination: string;
}

export interface SplashContext {
  user: User | null;
  role: Role | null;
  isPlatformOwner: boolean;
  organization: CurrentOrganization | null;
  enterprise: EnterpriseOrganization | null;
  platformName: string;
  poweredBy?: string;
  /** Super-admin overrides for the marketplace visitor story (Platform Console › Splash screen). */
  headline?: string | null;
  lede?: string | null;
}

const MANAGER_ROLES: Role[] = ['owner', 'admin', 'broker'];

function greeting(name: string | undefined): string {
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const first = name?.trim().split(/\s+/)[0];
  return first ? `${part}, ${first}` : part;
}

function place(city: string | null | undefined): string {
  return city ? ` in ${city}` : '';
}

export function splashVariant(ctx: SplashContext): SplashVariant {
  const studio = ctx.poweredBy || POWERED_BY;
  return { poweredByLabel: `Powered by ${studio}`, ...variantFor(ctx, studio) };
}

function variantFor(ctx: SplashContext, studio: string): Omit<SplashVariant, 'poweredByLabel'> {
  const rems = { brandName: ctx.platformName || 'willsrems', brandSub: `Real Estate Management · ${studio}`, logo: '/willsrems-logo.png', poweredBy: false };
  const org = ctx.organization;
  const agencyBrand = org
    ? { brandName: org.brand?.display_name || org.name, brandSub: org.brand?.tagline || 'Real estate agency', logo: org.brand?.logo_url || '/willsrems-logo.png', poweredBy: true }
    : null;

  // ── Signed in ─────────────────────────────────────────────────────────
  if (ctx.user) {
    if (ctx.isPlatformOwner && (!org || org.role === 'platform')) {
      return {
        kind: 'platform',
        ...rems,
        brandSub: 'Platform console',
        eyebrow: greeting(ctx.user.name),
        title: `Every agency on ${ctx.platformName || 'willsrems'}, in one view.`,
        lede: 'Onboard agencies, keep their brands and verification in order, and watch listings and deals across the whole platform.',
        stepsLabel: 'What the platform console covers',
        steps: [
          { key: 'onboard', title: 'Onboard', text: 'Create agencies with their own slug, workspace and owner account.', icon: 'building' },
          { key: 'brand', title: 'Brand', text: 'Each agency gets its own logo, colours and public storefront.', icon: 'sparkles' },
          { key: 'verify', title: 'Verify', text: 'Licences and agents are checked before listings go public.', icon: 'shield' },
          { key: 'oversee', title: 'Oversee', text: 'Suspend, reactivate and track activity across every tenant.', icon: 'chart' },
        ],
        preparing: 'Loading the platform console…',
        cta: 'Open console',
        destination: '/console',
      };
    }

    if (ctx.role === 'customer') {
      const name = agencyBrand?.brandName ?? 'your agency';
      return {
        kind: 'customer',
        ...(agencyBrand ?? rems),
        eyebrow: greeting(ctx.user.name),
        title: 'Your home search, right where you left it.',
        lede: `Saved homes, booked viewings, offers and payments with ${name} — all in one place.`,
        stepsLabel: 'Your home journey',
        steps: [
          { key: 'save', title: 'Shortlist', text: 'Keep the homes you love in favourites and compare them side by side.', icon: 'heart' },
          { key: 'view', title: 'View', text: 'Book a visit online and get the agent’s confirmation instantly.', icon: 'calendar' },
          { key: 'offer', title: 'Offer', text: 'Make an offer, chat with your agent and e-sign the contract.', icon: 'handshake' },
          { key: 'keys', title: 'Move in', text: 'Pay deposits and rent by mobile money or card, with receipts.', icon: 'key' },
        ],
        preparing: 'Fetching your saved homes…',
        cta: 'Continue my search',
        destination: '/dashboard',
      };
    }

    const manager = MANAGER_ROLES.includes(ctx.role as Role);
    const workspace = agencyBrand?.brandName ?? 'Your';
    return {
      kind: 'staff',
      ...(agencyBrand ?? rems),
      eyebrow: greeting(ctx.user.name),
      title: agencyBrand ? `${workspace} workspace is ready.` : 'Your workspace is ready.',
      lede: manager
        ? 'Listings, your team, the sales pipeline and commissions — everything your agency runs on, up to date.'
        : 'Your listings, today’s viewings, open deals and the commission you’ve earned — ready when you are.',
      stepsLabel: manager ? 'Running your agency' : 'Your day as an agent',
      steps: manager
        ? [
            { key: 'listings', title: 'Listings', text: 'Approve, verify and feature properties before they go live.', icon: 'building' },
            { key: 'team', title: 'Team', text: 'Agents and brokers, their licences, leads and performance.', icon: 'users' },
            { key: 'pipeline', title: 'Pipeline', text: 'Offers, contracts and payments moving towards closing.', icon: 'handshake' },
            { key: 'reports', title: 'Reports', text: 'Revenue, commissions and leaderboards, exportable to CSV.', icon: 'chart' },
          ]
        : [
            { key: 'listings', title: 'List', text: 'Publish properties with photos, video and an exact map pin.', icon: 'building' },
            { key: 'viewings', title: 'Show', text: 'Confirm viewings, avoid clashes and log client feedback.', icon: 'calendar' },
            { key: 'deals', title: 'Close', text: 'Turn offers into signed contracts and tracked payments.', icon: 'contract' },
            { key: 'earn', title: 'Earn', text: 'Commission calculated on closing, split and paid out.', icon: 'coins' },
          ],
      preparing: agencyBrand ? `Opening ${workspace}…` : 'Preparing your workspace…',
      cta: 'Open my workspace',
      destination: '/dashboard',
    };
  }

  // ── Visitors ──────────────────────────────────────────────────────────
  const ent = ctx.enterprise;
  if (ent) {
    const name = ent.brand?.display_name || ent.name;
    return {
      kind: 'storefront',
      brandName: name,
      brandSub: ent.brand?.tagline || 'Real estate agency',
      logo: ent.brand?.logo_url || '/willsrems-logo.png',
      poweredBy: true,
      eyebrow: `Welcome to ${name}`,
      title: 'Find a place you’ll love to call home.',
      lede: `Verified homes and plots for sale and rent${place(ent.city)} — book a viewing, make an offer and pay online with ${name}.`,
      stepsLabel: `How buying or renting with ${name} works`,
      steps: [
        { key: 'search', title: 'Search', text: `Browse verified listings${place(ent.city)} by area, price and map.`, icon: 'search' },
        { key: 'visit', title: 'Visit', text: 'Pick a time that suits you; an agent confirms your viewing.', icon: 'calendar' },
        { key: 'offer', title: 'Offer', text: 'Make an offer, agree terms and e-sign the contract online.', icon: 'handshake' },
        { key: 'move', title: 'Move in', text: 'Pay securely by mobile money or card and collect your keys.', icon: 'key' },
      ],
      preparing: 'Loading the latest listings…',
      cta: 'Browse homes',
      destination: `/explore/${ent.slug}`,
    };
  }

  return {
    kind: 'marketplace',
    ...rems,
    eyebrow: 'One platform for every agency',
    title: ctx.headline || 'From first listing to signed keys, in one place.',
    lede: ctx.lede || 'Listings, agents, buyers, viewings, offers, contracts, payments and commissions — each agency in its own secure, branded workspace.',
    stepsLabel: `How ${ctx.platformName || 'willsrems'} works`,
    steps: [
      { key: 'list', title: 'List', text: 'Agents publish verified listings with photos, video and an exact map pin.', icon: 'home' },
      { key: 'discover', title: 'Discover', text: 'Buyers and tenants search by area, price and map, save favourites and chat with agents.', icon: 'search' },
      { key: 'visit', title: 'Visit', text: 'Viewings are booked online, confirmed by the agent and followed up with feedback.', icon: 'calendar' },
      { key: 'close', title: 'Close', text: 'Offers, e-signed contracts, online payments and agent commissions — tracked to the last shilling.', icon: 'badge' },
    ],
    preparing: 'Preparing the marketplace…',
    cta: 'Get started',
    destination: '/welcome',
  };
}
