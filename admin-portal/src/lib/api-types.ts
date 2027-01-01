export interface LoginResponse {
  access_token: string;
  token_type: string;
  user: { id: string; email: string; full_name: string; is_admin: boolean };
}

export interface UxAnalytics {
  total_responses: number;
  unique_users: number;
  avg_satisfaction_score: number;
  satisfaction_score_distribution: Record<string, number>;
  return_intention_distribution: Record<string, number>;
  analysis_ease_distribution: Record<string, number>;
  result_understanding_distribution: Record<string, number>;
  routine_usefulness_distribution: Record<string, number>;
  routine_completion_distribution: Record<string, number>;
  weekly_trend: Array<{ week: string; avg: number; count: number }>;
  recent_responses: Array<{
    id: string;
    week_label: string;
    satisfaction_score: number | null;
    return_intention: string | null;
    analysis_ease: string | null;
    created_at: string;
  }>;
}

export interface PaymentRecord {
  full_name: string;
  email: string;
  plan_type: string;
  paid_at: string | null;
  transaction_ref: string | null;
}

export interface StatusReport {
  total_scans: number;
  weekly_scan_trend: Array<{
    week: string;
    count: number;
    avg_overall: number;
    avg_hydration: number;
    avg_acne: number;
    avg_texture: number;
  }>;
  last_month_avg_scores: {
    count: number;
    overall: number;
    hydration: number;
    acne: number;
    texture: number;
  };
  routine_completion_rate: number;
  topic_distribution: Record<string, number>;
  weekly_topic_trend: Array<Record<string, number | string>>;
  growth_stats: {
    total_registered: number;
    paid_users: number;
    free_users: number;
    conversion_rate: number;
    total_visits: number;
  };
}
