export interface UserResponse {
  id: string;
  full_name: string;
  display_name: string | null;
  avatar_url: string | null;
  email: string;
  phone: string | null;
  age: number | null;
  gender: string | null;
  skin_type: string | null;
  skin_concerns: string[];
  is_active: boolean;
  is_email_verified: boolean;
  is_admin: boolean;
  onboarding_completed: boolean;
  plan_type: string;
  plan_started_at: string | null;
  plan_expires_at: string | null;
  plan_days_remaining: number;
  must_choose_subscription: boolean;
  subscription_notice: string | null;
  skin_sensitivity: string | null;
  skincare_experience: string | null;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: UserResponse;
  onboarding_required: boolean;
}

export interface RegisterResponse {
  message: string;
  user_id: string;
  otp_preview: string | null;
  access_token: string | null;
  token_type: string;
  user: UserResponse | null;
  onboarding_required: boolean | null;
}

export interface AnalysisResponse {
  id: string;
  capture_id: string;
  user_id: string;
  overall_score: number;
  hydration_score: number;
  brightness_score: number;
  texture_score: number;
  pores_score: number;
  acne_score: number;
  dark_spots_score: number;
  wrinkle_score: number;
  detected_zones: Array<{ zone: string; score: number; issue: string; confidence: number }>;
  diseases: Array<{ name: string; severity: string; pct: number }>;
  ai_summary: string;
  ai_recommendations: string[];
  heatmap_url: string | null;
  zone_breakdown: Record<string, unknown>;
  analyzed_at: string;
  model_version: string;
  confidence_score: number;
  dryness: number;
  oiliness: number;
  redness: number;
}

export interface CaptureResponse {
  id: string;
  user_id: string;
  image_url: string;
  thumbnail_url: string | null;
  captured_at: string;
  capture_type: string;
  lighting_score: number;
  focus_score: number;
  angle_score: number;
  is_analyzed: boolean;
  notes: string | null;
  created_at: string;
  quality_rejected: boolean;
  quality_reason: string | null;
}

export interface CaptureWithAnalysisResponse {
  capture: CaptureResponse;
  analysis: AnalysisResponse | null;
}

export interface DashboardResponse {
  user: UserResponse;
  unread_notifications: number;
  today_capture: CaptureResponse | null;
  latest_analysis: AnalysisResponse | null;
  streak_days: number;
  badge: string;
  routine_today: {
    progress_pct: number;
    next_step: string | null;
    routine_name: string | null;
  };
  ai_tip_of_day: string;
  quick_actions: Array<Record<string, unknown>>;
}

export interface RoutineResponse {
  id: string;
  user_id: string;
  name: string;
  routine_type: string;
  skin_type_target: string | null;
  is_ai_generated: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface RoutineDetailResponse {
  routine: RoutineResponse;
  steps: RoutineStepResponse[];
  completed_steps_today: number;
  total_steps: number;
  progress_pct: number;
}

export interface RoutineStepResponse {
  id: string;
  routine_id: string;
  step_order: number;
  step_name: string;
  step_category: string;
  description?: string | null;
  duration_seconds: number;
  icon_name?: string | null;
  tips?: string | null;
  frequency_note?: string | null;
  caution_note?: string | null;
  product_note?: string | null;
  media_url?: string | null;
  is_completed_today: boolean;
}

export interface ChatSessionResponse {
  id: string;
  user_id: string;
  title: string;
  session_type: string;
  last_message_at: string;
  created_at: string;
}

export interface ChatMessageResponse {
  id: string;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  message_type: string;
  attachments: unknown[];
  metadata_json: Record<string, unknown>;
  created_at: string;
}

export interface ChatSessionDetailResponse {
  session: ChatSessionResponse;
  messages: ChatMessageResponse[];
}

export interface ChartPointResponse {
  recorded_at: string;
  overall_score: number;
  hydration_score: number;
  brightness_score: number;
  texture_score: number;
  acne_score: number;
  dark_spots_score: number;
  pores_score: number;
  period_label: string;
  dryness: number;
  oiliness: number;
  redness: number;
}

export interface SubscriptionResponse {
  id: string;
  user_id: string;
  plan_type: string;
  price_vnd: number;
  billing_cycle: string;
  status: string;
  started_at: string;
  expires_at: string;
  days_remaining: number | null;
  auto_renew: boolean;
  payment_method: string;
}

export interface SubscriptionInitiateResponse {
  subscription_id: string;
  order_code: string;
  amount_vnd: number;
  checkout_url: string | null;
  status: string;
}

export interface StorageQuotaResponse {
  used_mb: number;
  quota_mb: number;
  photo_count: number;
  plan_type: string;
}

export interface PreferenceResponse {
  id: string;
  user_id: string;
  language: string;
  theme: string;
  font_size: string;
  push_notifications_enabled: boolean;
  daily_capture_reminder_enabled: boolean;
  daily_capture_reminder_time: string | null;
  morning_routine_reminder_enabled: boolean;
  evening_routine_reminder_enabled: boolean;
  analysis_result_notifications_enabled: boolean;
  promotion_notifications_enabled: boolean;
  allow_ai_training: boolean;
  privacy_settings: Record<string, unknown>;
  last_export_requested_at: string | null;
  photo_storage_enabled: boolean;
  email_notification_settings: Record<string, boolean>;
}

export interface PreferenceUpdateRequest {
  language?: string;
  theme?: string;
  font_size?: string;
  push_notifications_enabled?: boolean;
  daily_capture_reminder_enabled?: boolean;
  daily_capture_reminder_time?: string | null;
  morning_routine_reminder_enabled?: boolean;
  evening_routine_reminder_enabled?: boolean;
  analysis_result_notifications_enabled?: boolean;
  promotion_notifications_enabled?: boolean;
  allow_ai_training?: boolean;
  privacy_settings?: Record<string, unknown>;
  photo_storage_enabled?: boolean;
  email_notification_settings?: Record<string, boolean>;
}

export interface NotificationResponse {
  id: string;
  user_id: string;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  action_url: string | null;
  created_at: string;
}

export interface ProductResponse {
  id: string;
  barcode: string | null;
  name: string;
  brand: string | null;
  category: string | null;
  image_url: string | null;
  safety_score: number | null;
  ewg_score: number | null;
  comedogenic_rating: number | null;
  suitable_for: string[];
  not_suitable_for: string[];
  skin_concerns_help: string[];
  description: string | null;
  is_verified: boolean;
  drug_form: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductIngredientItem {
  ingredient: IngredientResponse;
  concentration_pct: number | null;
  dosage_text: string | null;
  position_in_list: number | null;
  is_key_ingredient: boolean;
}

export interface OCRIngredientItem {
  name: string;
  dosage: string | null;
}

export interface ProductDetailResponse {
  product: ProductResponse;
  ingredients: ProductIngredientItem[];
  is_favorite: boolean;
}

export interface ProductOCRResponse {
  provider: string;
  brand: string | null;
  product_name: string | null;
  drug_form: string | null;
  category: string | null;
  is_dermatology_relevant: boolean;
  inci_text: string | null;
  ingredients: OCRIngredientItem[];
  matched_product_id: string | null;
}

export interface IngredientResponse {
  id: string;
  name: string;
  inci_name: string;
  vietnamese_name: string;
  category: string;
  function_tags: string[];
  safety_level: string;
  ewg_score: number;
  comedogenic_rating: number;
  description: string;
  benefits: string[];
  side_effects: string[];
  suitable_for: string[];
  avoid_if: string[];
}

export interface ConflictProductRef {
  id: string;
  name: string;
}

export interface ConflictResponse {
  ingredient_a: IngredientResponse;
  ingredient_b: IngredientResponse;
  products_a: ConflictProductRef[];
  products_b: ConflictProductRef[];
  conflict_type: string | null;
  severity: string | null;
  reason: string | null;
  alternative_tip: string | null;
  source_reference: string | null;
}

export interface SurveyResponse {
  id: string;
  week_label: string;
  answers: Record<string, unknown>;
  ai_tip: string | null;
  created_at: string;
}

export interface HistoryTimelineEntry {
  capture_id: string;
  captured_at: string;
  thumbnail_url: string | null;
  overall_score: number | null;
  notes: string | null;
  acne_score: number | null;
  oiliness: number | null;
  redness: number | null;
  texture_score: number | null;
}
