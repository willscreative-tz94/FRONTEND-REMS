export type Role = 'owner' | 'admin' | 'broker' | 'agent' | 'customer' | 'platform';

export interface Paginated<T> {
  data: T[];
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  from: number | null;
  to: number | null;
}

export interface Brand {
  display_name: string;
  tagline?: string | null;
  logo_url: string | null;
  light_primary_hex: string;
  light_accent_hex: string;
  dark_primary_hex: string;
  dark_accent_hex: string;
  reply_to_email?: string | null;
}

export interface OrganizationSummary {
  id: number;
  name: string;
  slug: string;
  status: string;
  role: Role;
  logo_url: string | null;
  unread_notifications: number;
}

export interface CurrentOrganization {
  id: number;
  name: string;
  slug: string;
  email: string | null;
  phone: string | null;
  city: string | null;
  country: string;
  currency: string;
  timezone: string;
  status: string;
  verified: boolean;
  default_commission_rate: string;
  role: Role;
  brand: Brand;
  address?: string | null;
  license_number?: string | null;
}

export interface User {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  platform_role: 'owner' | 'support' | null;
  role: Role | null;
  is_admin: boolean;
  agent_id: number | null;
  agent_type: 'agent' | 'broker' | null;
  customer_id: number | null;
}

/** Returned instead of a session when an emailed one-time code is needed (sign-in or new-account verification). */
export interface OtpChallenge {
  otp_required: true;
  challenge: string;
  purpose: 'login' | 'verify_email';
  /** Masked, e.g. ja••@example.com */
  email: string;
  expires_in: number;
  resend_in: number;
  length: number;
}

export interface SessionResponse {
  token: string;
  user: User;
  organizations: OrganizationSummary[];
  default_organization: string | null;
}

export interface UserLite {
  id: number;
  name: string;
  email?: string;
  phone?: string | null;
  avatar_url?: string | null;
}

export interface Media {
  id: number;
  type: 'image' | 'video' | 'virtual_tour' | 'floor_plan';
  src: string | null;
  url: string | null;
  caption: string | null;
  is_cover: boolean;
  sort_order: number;
}

export interface Agent {
  id: number;
  user_id: number;
  user?: UserLite & { is_active?: boolean };
  broker_id: number | null;
  broker?: Agent | null;
  type: 'agent' | 'broker';
  license_number: string | null;
  license_expiry: string | null;
  specialization: string | null;
  bio: string | null;
  languages: string[] | null;
  service_areas: string[] | null;
  commission_rate: string;
  broker_split: string;
  verification_status: 'pending' | 'verified' | 'rejected' | 'suspended';
  rating: string;
  active_listings_count?: number;
  closed_deals_count?: number;
  upcoming_viewings_count?: number;
  commission_earned?: string | null;
  team_members?: Agent[];
  listings?: Property[];
  documents?: DocumentFile[];
  performance?: Record<string, number>;
}

export interface Customer {
  id: number;
  user_id: number | null;
  assigned_agent_id: number | null;
  assigned_agent?: Agent | null;
  name: string;
  email: string | null;
  phone: string | null;
  national_id: string | null;
  type: string;
  status: string;
  source: string | null;
  budget_min: string | null;
  budget_max: string | null;
  preferred_type: string | null;
  preferred_locations: string | null;
  preferred_bedrooms: number | null;
  kyc_status: string;
  notes: string | null;
  last_contacted_at: string | null;
  created_at: string;
  viewings_count?: number;
  sales_count?: number;
  viewings?: Viewing[];
  sales?: Sale[];
  payments?: Payment[];
  contracts?: Contract[];
  documents?: DocumentFile[];
}

export interface Property {
  id: number;
  reference: string;
  title: string;
  slug: string;
  description: string | null;
  property_type: string;
  listing_type: 'sale' | 'rent';
  status: string;
  price: string;
  currency: string;
  price_period: 'once' | 'month' | 'year';
  bedrooms: number | null;
  bathrooms: number | null;
  parking: number | null;
  area_sqm: string | null;
  plot_size_sqm: string | null;
  year_built: number | null;
  furnished: boolean;
  address: string | null;
  neighborhood: string | null;
  city: string | null;
  region: string | null;
  country: string;
  latitude: number | null;
  longitude: number | null;
  features: string[] | null;
  amenities: string[] | null;
  is_featured: boolean;
  verification_status: string;
  rejection_reason: string | null;
  views_count: number;
  agent_id: number | null;
  owner_customer_id: number | null;
  agent?: Agent | null;
  owner?: Customer | null;
  cover?: Media | null;
  media?: Media[];
  documents?: DocumentFile[];
  sales?: Sale[];
  is_favorite?: boolean;
  viewings_count?: number;
  favorites_count?: number;
  distance_km?: number;
  created_at: string;
}

export interface MapPoint {
  id: number;
  title: string;
  reference: string;
  price: string;
  currency: string;
  price_period: string;
  listing_type: 'sale' | 'rent';
  property_type: string;
  status: string;
  bedrooms: number | null;
  bathrooms: number | null;
  city: string | null;
  neighborhood: string | null;
  latitude: number;
  longitude: number;
  cover: string | null;
}

export interface Viewing {
  id: number;
  property_id: number;
  customer_id: number;
  agent_id: number | null;
  scheduled_at: string;
  duration_minutes: number;
  type: 'in_person' | 'virtual';
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  customer_notes: string | null;
  agent_notes: string | null;
  feedback: string | null;
  interest_level: number | null;
  property?: Property;
  customer?: Customer;
  agent?: Agent | null;
}

export interface Sale {
  id: number;
  reference: string;
  property_id: number;
  customer_id: number;
  agent_id: number | null;
  type: 'sale' | 'rental';
  offer_amount: string;
  agreed_price: string | null;
  deposit_amount: string | null;
  currency: string;
  status: string;
  payment_plan: string;
  offer_date: string | null;
  accepted_at: string | null;
  closed_at: string | null;
  notes: string | null;
  amount_paid: number;
  balance: number;
  property?: Property;
  customer?: Customer;
  agent?: Agent | null;
  payments?: Payment[];
  contracts?: Contract[];
  commissions?: Commission[];
  next_statuses?: string[];
  created_at: string;
}

export interface Payment {
  id: number;
  sale_id: number | null;
  customer_id: number | null;
  reference: string;
  amount: string;
  currency: string;
  method: string;
  purpose: string;
  status: string;
  provider: string | null;
  provider_reference: string | null;
  payer_phone: string | null;
  paid_at: string | null;
  sale?: Sale;
  customer?: Customer;
  created_at: string;
}

export interface Contract {
  id: number;
  number: string;
  sale_id: number | null;
  property_id: number;
  customer_id: number;
  agent_id: number | null;
  type: string;
  title: string;
  body: string;
  status: string;
  value: string | null;
  currency: string;
  start_date: string | null;
  end_date: string | null;
  customer_signature: string | null;
  customer_signed_at: string | null;
  agency_signature: string | null;
  agency_signed_at: string | null;
  sent_at: string | null;
  property?: Property;
  customer?: Customer;
  agent?: Agent | null;
  sale?: Sale | null;
  created_at: string;
}

export interface DocumentFile {
  id: number;
  name: string;
  category: string;
  mime: string | null;
  size: number | null;
  verification_status: 'pending' | 'verified' | 'rejected';
  rejection_reason: string | null;
  documentable_type: string | null;
  documentable_id: number | null;
  documentable?: { id: number; name?: string; title?: string; reference?: string } | null;
  uploader?: UserLite | null;
  verifier?: UserLite | null;
  expires_at: string | null;
  created_at: string;
}

export interface Message {
  id: number;
  conversation_id: number;
  sender_id: number | null;
  sender?: UserLite | null;
  body: string;
  read_at: string | null;
  created_at: string;
}

export interface Conversation {
  id: number;
  property_id: number | null;
  customer_id: number;
  agent_id: number | null;
  subject: string;
  status: 'open' | 'closed';
  last_message_at: string | null;
  property?: Property | null;
  customer?: Customer;
  agent?: Agent | null;
  latest_message?: Message | null;
  messages?: Message[];
  unread_count?: number;
}

export interface Commission {
  id: number;
  sale_id: number;
  agent_id: number;
  role: string;
  rate: string;
  base_amount: string;
  amount: string;
  currency: string;
  status: 'pending' | 'approved' | 'paid' | 'cancelled';
  approved_at: string | null;
  paid_at: string | null;
  payment_reference: string | null;
  notes: string | null;
  sale?: Sale;
  agent?: Agent;
  approver?: UserLite | null;
  created_at: string;
}

export interface AppNotification {
  id: number;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export interface Member {
  id: number;
  organization_id: number;
  user_id: number;
  role: Role;
  is_active: boolean;
  joined_at: string | null;
  user: UserLite & { last_login_at?: string | null; is_active?: boolean };
}

export interface AuditEntry {
  id: number;
  action: string;
  description: string;
  subject_type: string | null;
  subject_id: number | null;
  user?: UserLite | null;
  ip_address: string | null;
  created_at: string;
}
