export type RoomStatus =
  | "LOBBY_OPEN"
  | "YIELD_MATCHED"
  | "PAYMENT_HOLD"
  | "MYSTERY_LOCKED"
  | "UNVEILED_T45"
  | "CHECKED_IN"
  | "CANCELLED_DINECASH";

export type BudgetTierInr = 199 | 299 | 399;

export type DietaryPref = "VEG" | "NON_VEG";

export type VibeTag =
  | "Chill Aesthetic Cafe"
  | "Boardgame & Coffee Spot"
  | "Rooftop Hangout";

export type PaymentStatus = "PENDING" | "PAID" | "REFUNDED";

export interface SupabaseHealthCheck {
  status: "connected" | "unconfigured" | "error";
  latency_ms?: number;
  detail?: string;
}

export interface McpConfigHealth {
  transport: string;
  dineout_configured: boolean;
  scenes_configured: boolean;
  replay_fallback_enabled: boolean;
}

export interface LlmConfigHealth {
  model: string;
  configured: boolean;
}

export interface HealthResponse {
  status: "ok" | "degraded";
  service: string;
  environment: string;
  timestamp: string;
  checks: {
    supabase_db: SupabaseHealthCheck;
    mcp_config: McpConfigHealth;
    llm_config: LlmConfigHealth;
  };
}

export interface StudentProfile {
  id: string;
  email: string;
  display_name: string;
  college_domain: string;
  campus_id: string;
  is_verified: boolean;
  monthly_rerolls_remaining: number;
  dinecash_balance_inr: number;
}

export interface SquadMember {
  id: string;
  room_id: string;
  user_id: string;
  display_name?: string;
  dietary_pref: DietaryPref;
  vibe_vote: VibeTag | null;
  payment_status: PaymentStatus;
  paid_amount_inr: number;
  paid_at: string | null;
  is_online?: boolean;
}

export interface BlurredZone {
  anchor_lat: number;
  anchor_lng: number;
  radius_meters: number;
}

export interface MysteryClues {
  mystery_token: string;
  is_revealed: boolean;
  reveal_at: string;
  clues: string[];
  cuisine_tags?: string[];
  estimated_retail_value_inr?: number;
  blurred_zone: BlurredZone;
}

export interface RevealedVenue {
  venue_id: string;
  name: string;
  rating: number;
  address: string;
  locality: string;
  lat: number;
  lng: number;
  distance_km: number;
}

export interface ScenesEvent {
  event_id: string;
  title: string;
  category: string;
  venue_name: string;
  address: string;
  lat: number;
  lng: number;
  distance_from_cafe_km?: number | null;
  start_time_display: string;
  price_inr?: number | null;
  booking_url?: string | null;
}

export interface McpTraceLog {
  trace_id: string;
  step_index: number;
  mcp_server: "swiggy-dineout" | "swiggy-scenes";
  tool_name: string;
  latency_ms: number;
  is_cached_replay: boolean;
  request_payload: Record<string, unknown>;
  response_payload: Record<string, unknown>;
  created_at: string;
}

export interface RedactionDiffSummary {
  mystery_token: string | null;
  is_revealed: boolean;
  sealed_fields: string[];
  exposed_student_clues: string[];
  blurred_radius_meters: number | null;
}

export interface McpTraceBundle {
  room_code: string;
  total_calls: number;
  total_latency_ms: number;
  live_calls_count: number;
  replay_calls_count: number;
  steps: McpTraceLog[];
  redaction_diff: RedactionDiffSummary | null;
}

export interface SquadRoom {
  id: string;
  room_code: string;
  host_id: string;
  campus_id: string;
  campus_lat: number;
  campus_lng: number;
  squad_size: number;
  budget_tier_inr: BudgetTierInr;
  vibe_tag: VibeTag;
  slot_time: string;
  hold_expires_at: string | null;
  status: RoomStatus;
  created_at: string;
}

export interface PresenceUser {
  user_id: string;
  display_name: string;
  online_at?: string;
}

export interface DietarySplit {
  veg_count: number;
  non_veg_count: number;
}

export interface SquadMemberView extends SquadMember {
  display_name: string;
  is_online: boolean;
}

export interface SquadRoomView extends SquadRoom {
  members: SquadMemberView[];
  veg_count: number;
  non_veg_count: number;
  leading_vibe: VibeTag;
}

export interface BudgetTierOption {
  tier: BudgetTierInr;
  title: string;
  subtitle: string;
}

export interface AfternoonSlotOption {
  time24: string;
  label: string;
  iso: string;
}

export interface SquadMemberOut {
  id: string;
  room_id: string;
  user_id: string;
  display_name: string;
  dietary_pref: DietaryPref;
  vibe_vote: string | null;
  payment_status: PaymentStatus;
  paid_amount_inr: number;
  paid_at: string | null;
}

export interface RevealedPass {
  mystery_token: string;
  venue: RevealedVenue;
  veg_count: number;
  non_veg_count: number;
  veg_combo_items: string[];
  non_veg_combo_items: string[];
  estimated_retail_value_inr: number;
  paid_per_head_inr: number;
  qr_signature?: string | null;
  qr_payload?: string | null;
  paired_scenes_event?: ScenesEvent | null;
}

export interface SquadStateOut {
  room_id: string;
  room_code: string;
  host_id: string;
  status: RoomStatus;
  campus_id: string;
  squad_size: number;
  budget_tier_inr: BudgetTierInr;
  vibe_tag: VibeTag;
  leading_vibe: string;
  slot_time: string;
  hold_expires_at: string | null;
  veg_count: number;
  non_veg_count: number;
  members: SquadMemberOut[];
  mystery_match: MysteryClues | null;
  revealed_pass: RevealedPass | null;
  server_time: string;
}

export interface LockPassResponse {
  room_code: string;
  status: RoomStatus;
  paid_count: number;
  total_members: number;
  hold_expires_at: string | null;
  member_payment_status: PaymentStatus;
  paid_amount_inr: number;
}

export interface ReRollResponse {
  room_code: string;
  tokens_remaining: number;
  mystery_match: MysteryClues;
}

export interface CancelDineCashResponse {
  room_code: string;
  status: RoomStatus;
  credited_dinecash_inr: number;
  new_dinecash_balance_inr: number;
}

export interface RevealStatusResponse {
  room_code: string;
  status: RoomStatus;
  is_revealed: boolean;
  reveal_at: string;
  slot_time: string;
  server_time: string;
  seconds_remaining: number;
  revealed_pass: RevealedPass | null;
}

export interface CheckInVerifyResponse {
  room_code: string;
  status: RoomStatus;
  valid: boolean;
  pax_count: number;
  veg_count: number;
  non_veg_count: number;
  budget_tier_inr: number;
  message: string;
}
