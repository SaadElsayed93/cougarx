export type GroupRole = "admin" | "member";

export type FieldType =
  | "text"
  | "password"
  | "email"
  | "date"
  | "number"
  | "textarea"
  | "select"
  | "url"
  | "checkbox";

export interface CategoryFieldDefinition {
  id: string;
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[]; // for 'select' type
  include_in_copy: boolean; // whether included in "Copy for Delivery"
  order: number;
}

export type VerificationTier =
  | "owner"
  | "verified"
  | "pro"
  | "partner"
  | "vip"
  | "staff"
  | null;

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  is_owner?: boolean;
  is_verified?: boolean;
  can_manage_verification?: boolean;
  verification_tier?: VerificationTier;
  verified_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Group {
  id: string;
  name: string;
  description: string | null;
  avatar_url: string | null;
  is_personal: boolean;
  owner_id: string;
  invite_code: string | null;
  invite_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface GroupMember {
  id: string;
  group_id: string;
  user_id: string;
  role: GroupRole;
  can_view_sales?: boolean;
  joined_at: string;
  profile?: Profile;
}

export interface Category {
  id: string;
  group_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  color: string | null;
  fields_schema: CategoryFieldDefinition[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AccountStatus {
  id: string;
  group_id: string;
  name_ar: string;
  name_en: string;
  color: string;
  sort_order: number;
  is_default: boolean;
  created_at: string;
}

export interface AccountImage {
  id: string;
  account_id: string;
  group_id: string;
  storage_path: string;
  url: string;
  caption: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Account {
  id: string;
  group_id: string;
  category_id: string;
  status_id: string | null;
  title: string;
  field_values: Record<string, string | number | boolean | null>;
  notes: string | null;
  // Optional business/sales fields
  purchase_price: number | null;
  selling_price: number | null;
  currency: string;
  sold_at: string | null;
  buyer_info: string | null;
  sale_platform: string | null;
  // Ownership & Soft Delete (Trash)
  created_by: string;
  updated_by: string | null;
  deleted_at: string | null;
  deleted_by: string | null;
  created_at: string;
  updated_at: string;
  // Joined relations (optional)
  category?: Category;
  status?: AccountStatus | null;
  images?: AccountImage[];
  creator?: Profile;
}

export interface ActivityLog {
  id: string;
  group_id: string;
  actor_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_title: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  actor?: Profile | null;
}
