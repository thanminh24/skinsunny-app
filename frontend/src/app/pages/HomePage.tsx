import { Link, useNavigate } from "react-router";
import { useState, useEffect } from "react";
import { Flame, ChevronRight, Camera, CheckCircle2, Circle, ClipboardList, Sparkles, MessageCircle } from "lucide-react";
import { BottomNav } from "../components/BottomNav";
import { useApi } from "../../lib/use-api";
import { apiClient } from "../../lib/api-client";
import type { DashboardResponse, RoutineDetailResponse, CaptureResponse, CaptureWithAnalysisResponse } from "../../lib/api-types";

const DISEASE_NAMES_VI: Record<string, string> = {
  "Face Redness": "Đỏ da",
  "Razor Bumps": "Mụn dao cạo",
  "Dark Circles On Face": "Quầng thâm",
  "Acne": "Mụn trứng cá",
  "Blackheads": "Mụn đầu đen",
  "Whiteheads": "Mụn đầu trắng",
  "Eczema": "Chàm",
  "Rosacea": "Đỏ mặt mãn tính",
  "Hyperpigmentation": "Sắc tố da",
  "Dark Spots": "Đốm nâu",
  "Wrinkles": "Nếp nhăn",
  "Dry Skin": "Da khô",
  "Oily Skin": "Da dầu",
  "Pores": "Lỗ chân lông",
};

function buildSkinSummary(analysis: { overall_score: number; acne_score: number; diseases?: Array<{ name: string; severity: string; pct: number }> } | null | undefined): string {
  if (!analysis) return "";
  const score = analysis.overall_score;
  const acne = analysis.acne_score;

  const diseases = (analysis.diseases ?? []).filter(d => d.pct >= 10);
  const issueText = diseases.length > 0
    ? diseases.map(d => DISEASE_NAMES_VI[d.name] ?? d.name).join(", ")
    : "da khỏe, không có vấn đề";

  const acneText = acne >= 80 ? "sạch mụn" : acne >= 60 ? "ít mụn" : acne >= 40 ? "mụn vừa" : "mụn nhiều";

  return `Điểm da: ${score}/100. Vấn đề da: ${issueText}. Mức độ mụn: ${acneText}.`;
}

const STEP_CATEGORY_NAMES: Record<string, string> = {
  cleanse: "Làm sạch",
  cleanser: "Làm sạch",
  treat: "Serum trị liệu",
  serum: "Serum trị liệu",
  moisturize: "Kem dưỡng ẩm",
  moisturizer: "Kem dưỡng ẩm",
  protect: "Kem chống nắng",
  sunscreen: "Kem chống nắng",
  tone: "Toner",
  toner: "Toner",
  eye_cream: "Kem mắt",
  mask: "Mặt nạ",
  exfoliate: "Tẩy tế bào",
  essence: "Nước dưỡng",
  oil: "Dầu dưỡng",
};

const ROUTINE_PERIOD_LABELS: Record<string, string> = {
  morning: "sáng",
  noon: "trưa",
  afternoon: "chiều",
  evening: "tối",
  daily: "hàng ngày",
};

function getRoutinePeriodLabel(routineType: string | undefined): string {
  return ROUTINE_PERIOD_LABELS[routineType ?? "daily"] ?? "hàng ngày";
}

function getRoutineTypeLabel(routineType: string | undefined): string {
  if (routineType === "morning") return "Buổi sáng";
  if (routineType === "evening") return "Buổi tối";
  if (routineType === "noon") return "Buổi trưa";
  if (routineType === "afternoon") return "Buổi chiều";
  return "Hàng ngày";
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "buổi sáng";
  if (h < 18) return "buổi chiều";
  return "buổi tối";
}

function StreakModal({ onClose, streakDays, captures }: { onClose: () => void; streakDays: number; captures: CaptureResponse[] }) {
  const capturedDates = new Set(
    captures.map((c) => {
      const d = new Date(c.captured_at);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    }),
  );

  const today = new Date();
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() - (6 - i));
    return d;
  });
  const labels = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" onClick={onClose} style={{ background: "rgba(0,0,0,0.50)" }}>
      <div className="w-full max-w-[560px] rounded-t-3xl md:rounded-3xl overflow-hidden" style={{ background: "#FFF4F2" }} onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-center pt-3 pb-1">
          <div className="w-10 h-1 rounded-full" style={{ background: "#F1D1D3" }} />
        </div>
        <div className="px-5 pt-3 pb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full" style={{ background: "#FF9494" }}>
              <Flame className="w-4 h-4" style={{ color: "#000" }} />
              <span className="text-sm font-bold" style={{ color: "#000" }}>Daily Streak</span>
            </div>
            <div className="px-3 py-1.5 rounded-full" style={{ background: "#FFFFFF", border: "1px solid #F1D1D3" }}>
              <span className="font-bold text-sm" style={{ color: "#000" }}>{streakDays} ngày</span>
            </div>
          </div>

          <div className="rounded-2xl p-4" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
            <p className="text-xs font-semibold mb-3" style={{ color: "rgba(0,0,0,0.45)" }}>7 ngày gần nhất</p>
            <div className="grid grid-cols-7 gap-1">
              {last7.map((d) => {
                const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
                const active = capturedDates.has(key);
                return (
                  <div key={key} className="flex flex-col items-center gap-1.5">
                    <span className="text-xs" style={{ color: "rgba(0,0,0,0.40)" }}>{labels[d.getDay()]}</span>
                    <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: active ? "#FF9494" : "#F1D1D3" }}>
                      <Flame className="w-4 h-4" style={{ color: active ? "#FFFFFF" : "rgba(0,0,0,0.25)" }} />
                    </div>
                    <span className="text-xs" style={{ color: "rgba(0,0,0,0.35)" }}>{d.getDate()}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const [showStreak, setShowStreak] = useState(false);
  const [completingStep, setCompletingStep] = useState<string | null>(null);
  const { data: dashboard } = useApi<DashboardResponse>("/dashboard/home");
  const { data: routineDetail, refetch: refetchRoutine } = useApi<RoutineDetailResponse>("/routines/active");
  const { data: captures } = useApi<CaptureResponse[]>("/captures");
  const analyzedCaptures = (captures ?? []).filter((c) => c.is_analyzed && !c.quality_rejected);
  const latestCapture = analyzedCaptures[0];
  const firstCapture = analyzedCaptures[analyzedCaptures.length - 1];
  const canCompare = analyzedCaptures.length >= 2;
  const { data: latestScan } = useApi<CaptureWithAnalysisResponse>(canCompare ? `/captures/${latestCapture.id}/analysis` : null);
  const { data: firstScan } = useApi<CaptureWithAnalysisResponse>(canCompare ? `/captures/${firstCapture.id}/analysis` : null);

  const streakDays = dashboard?.streak_days ?? 0;
  const userName = dashboard?.user?.display_name ?? dashboard?.user?.full_name ?? "bạn";
  const initials = (dashboard?.user?.full_name ?? "SK")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  const analysis = dashboard?.latest_analysis;
  const routineSteps = routineDetail?.steps ?? [];
  const routinePeriodLabel = getRoutinePeriodLabel(routineDetail?.routine?.routine_type);
  const isSkinComparisonEnabled = true;

  const [latestChatPreview, setLatestChatPreview] = useState<{
    question: string;
    answer: string;
  } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("skinsunny_latest_chat_preview");
      if (!raw) return;
      const parsed = JSON.parse(raw) as { question?: string; answer?: string };
      if (parsed.question || parsed.answer) {
        setLatestChatPreview({
          question: parsed.question ?? "Câu hỏi gần nhất",
          answer: parsed.answer ?? "AI đã phản hồi trong cuộc trò chuyện gần nhất.",
        });
      }
    } catch {
      setLatestChatPreview(null);
    }
  }, []);

  const handleToggleRoutineStep = async (stepId: string, isDone: boolean) => {
    if (isDone || completingStep || !routineDetail?.routine?.id) return;
    setCompletingStep(stepId);
    try {
      await apiClient.post(`/routines/${routineDetail.routine.id}/steps/${stepId}/complete`, {});
      refetchRoutine();
    } finally {
      setCompletingStep(null);
    }
  };

  const skinScore = analysis?.overall_score ?? 0;
  const scoreGrade = analysis
    ? skinScore >= 90 ? "Rất tốt"
      : skinScore >= 80 ? "Tốt"
      : skinScore >= 70 ? "Khá"
      : skinScore >= 60 ? "Trung bình"
      : "Cần cải thiện"
    : "Chưa có dữ liệu";

  const completedSteps = routineSteps.filter((step) => step.is_completed_today).length;
  const routineProgress = routineSteps.length > 0 ? Math.round((completedSteps / routineSteps.length) * 100) : 0;

  const metricCards = [
    { label: "Mụn", value: analysis?.acne_score, hint: "Acne score" },
    { label: "Độ ẩm", value: analysis?.hydration_score, hint: "Hydration" },
    { label: "Kết cấu", value: analysis?.texture_score, hint: "Texture" },
    { label: "Độ sáng", value: analysis?.brightness_score, hint: "Brightness" },
  ];


  return (
    <div className="min-h-screen overflow-x-hidden" style={{ background: "#FFF4F2" }}>

      {/* ── BACKGROUND DECORATION ── */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute -top-32 left-1/2 h-[520px] w-[720px] -translate-x-1/2 rounded-full blur-3xl"
          style={{ background: "rgba(255,148,148,0.18)" }}
        />
        <div
          className="absolute top-80 -right-40 h-[420px] w-[420px] rounded-full blur-3xl"
          style={{ background: "rgba(241,209,211,0.45)" }}
        />
        <div
          className="absolute bottom-24 -left-44 h-[360px] w-[360px] rounded-full blur-3xl"
          style={{ background: "rgba(255,255,255,0.72)" }}
        />
      </div>

      <main className="relative z-10 px-4 pb-28 pt-5 md:px-8 md:pb-12 lg:pl-28">
        <div className="mx-auto max-w-[1320px]">

          {/* ── PRO BANNER ── */}
          {dashboard?.user?.plan_type !== "pro" && dashboard?.user?.plan_type !== "admin" && (
            <div className="hidden md:block">
            <button
              onClick={() => navigate("/subscription")}
              className="mb-4 w-full overflow-hidden rounded-2xl border px-4 py-3.5 text-left transition-all hover:-translate-y-0.5 md:mb-6 md:rounded-[1.75rem] md:px-7 md:py-4"
              style={{
                background: "linear-gradient(100deg, #FF9494 0%, #F1D1D3 58%, #FFFFFF 118%)",
                borderColor: "rgba(0,0,0,0.06)",
                boxShadow: "0 18px 52px rgba(255,148,148,0.24)",
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-black uppercase tracking-[0.18em]" style={{ color: "rgba(0,0,0,0.46)" }}>
                    SkinSunny Pro
                  </p>
                  <span className="mt-0.5 block truncate text-base font-black tracking-[-0.02em] md:text-2xl" style={{ color: "#000000" }}>
                    {dashboard?.user?.plan_days_remaining > 0
                      ? `Trial còn ${dashboard.user.plan_days_remaining} ngày`
                      : "Nâng cấp SkinSunny Pro"}
                  </span>
                </div>
                <span
                  className="flex-shrink-0 inline-flex items-center justify-center rounded-full px-3 py-2 text-xs font-black md:px-5 md:py-3 md:text-sm"
                  style={{
                    background: "rgba(255,255,255,0.82)",
                    color: "#C0666A",
                    border: "1px solid rgba(255,255,255,0.72)",
                    boxShadow: "0 10px 28px rgba(192,102,106,0.14)",
                    whiteSpace: "nowrap",
                  }}
                >
                  <span className="md:hidden">Mở tính năng</span>
                  <span className="hidden md:inline">Mở toàn bộ tính năng phân tích, routine và nhật ký</span>
                </span>
              </div>
            </button>
            </div>
          )}

          {/* ══════════════════════════════════════════════════
              HERO — full-width, stacked mobile → 2-col lg+
          ══════════════════════════════════════════════════ */}
          <section
            className="relative mb-4 overflow-hidden rounded-2xl border p-4 shadow-[0_24px_80px_rgba(52,20,24,0.10)] md:mb-6 md:rounded-[2.5rem] md:p-7 lg:p-8"
            style={{
              background: "linear-gradient(135deg, rgba(255,255,255,0.94) 0%, rgba(255,244,242,0.94) 54%, rgba(241,209,211,0.72) 100%)",
              borderColor: "rgba(0,0,0,0.06)",
            }}
          >
            {/* Decorative glow inside hero */}
            <div
              className="absolute right-[-80px] top-[-80px] h-[220px] w-[220px] rounded-full blur-3xl md:right-[-120px] md:top-[-120px] md:h-[300px] md:w-[300px]"
              style={{ background: "rgba(255,148,148,0.28)" }}
              aria-hidden="true"
            />

            {/* Inner grid: flex-col on mobile → 2-col at lg+ */}
            <div className="relative flex min-w-0 flex-col gap-5 overflow-hidden lg:grid lg:grid-cols-[minmax(0,0.9fr)_minmax(420px,1.1fr)] lg:items-center lg:gap-7">

              {/* ── LEFT: Greeting + CTA ── */}
              <div className="min-w-0">

                {/* User meta bar */}
                <div className="mb-4 flex flex-nowrap items-center justify-center gap-3 md:mb-6 md:flex-wrap md:justify-start md:gap-2">
                  <button
                    onClick={() => navigate("/settings")}
                    className="flex h-11 w-11 items-center justify-center rounded-full border-2 transition-transform hover:scale-105 md:h-12 md:w-12"
                    style={{ background: "#F1D1D3", borderColor: "#FF9494" }}
                    aria-label="Mở cài đặt tài khoản"
                  >
                    <span className="text-sm font-black" style={{ color: "#000000" }}>{initials || "SK"}</span>
                  </button>

                  <button
                    onClick={() => navigate("/subscription")}
                    className="inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-sm font-bold transition-transform hover:-translate-y-0.5"
                    style={{ background: "#FF9494", color: "#000000", boxShadow: "0 10px 26px rgba(255,148,148,0.30)" }}
                  >
                    {dashboard?.user?.plan_type === "pro" || dashboard?.user?.plan_type === "admin" ? "Pro" : "Trial"}
                  </button>

                  <button
                    onClick={() => setShowStreak(true)}
                    className="flex min-h-[44px] items-center gap-2 rounded-full px-4 py-2 transition-transform hover:-translate-y-0.5"
                    style={{ background: "rgba(255,255,255,0.72)", border: "1px solid rgba(0,0,0,0.08)" }}
                  >
                    <Flame className="h-4 w-4" style={{ color: "#FF9494" }} />
                    <span className="text-sm font-black" style={{ color: "#000000" }}>{streakDays} ngày</span>
                  </button>
                </div>

                <div className="hidden md:block">
                <p className="mb-1.5 text-sm md:text-base" style={{ color: "rgba(0,0,0,0.58)" }}>
                  Chào {getGreeting()}, {userName}
                </p>
                <h1
                  className="whitespace-normal text-3xl font-black leading-[1.05] tracking-[-0.05em] md:text-5xl lg:text-6xl"
                  style={{ color: "#000000" }}
                >
                  Hôm nay da bạn thế nào?
                </h1>
                <p className="mt-3 text-sm leading-6 md:mt-5 md:max-w-xl md:text-base" style={{ color: "rgba(0,0,0,0.62)" }}>
                  Theo dõi điểm da, hoàn thành routine và cập nhật ảnh phân tích mới trong một dashboard rõ ràng.
                </p>
                </div>

                {/* CTA buttons — desktop only */}
                <div className="hidden md:flex md:mt-7 md:gap-3">
                  <Link to="/capture" className="block w-full sm:w-auto">
                    <button
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-black transition-transform hover:-translate-y-0.5 sm:w-auto md:h-14 md:px-7 md:text-base"
                      style={{ background: "#FF9494", color: "#000000", boxShadow: "0 14px 34px rgba(255,148,148,0.34)" }}
                    >
                      Chụp ảnh da hôm nay
                      <Camera className="h-4 w-4 md:h-5 md:w-5" strokeWidth={2.2} />
                    </button>
                  </Link>
                  <Link to="/routine" className="block w-full sm:w-auto">
                    <button
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-bold transition-transform hover:-translate-y-0.5 sm:w-auto md:h-14 md:px-7 md:text-base"
                      style={{ background: "#FFFFFF", color: "#000000", border: "1px solid rgba(0,0,0,0.10)" }}
                    >
                      Xem lộ trình
                      <ChevronRight className="h-4 w-4 md:h-5 md:w-5" />
                    </button>
                  </Link>
                </div>
              </div>

              {/* ── RIGHT: Skin Score Card ── */}
              <div
                className="w-full min-w-0 overflow-hidden rounded-2xl border p-4 shadow-[0_22px_70px_rgba(52,20,24,0.12)] md:rounded-[2rem] md:p-6"
                style={{ background: "rgba(255,255,255,0.78)", borderColor: "rgba(0,0,0,0.06)", backdropFilter: "blur(18px)" }}
              >
                {/* Score card header */}
                <div className="mb-4 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: "rgba(0,0,0,0.42)" }}>
                      Điểm da hôm nay
                    </p>
                    <p className="mt-0.5 whitespace-nowrap text-[10px] md:text-sm" style={{ color: "rgba(0,0,0,0.52)" }}>
                      Tổng hợp từ lần phân tích gần nhất
                    </p>
                  </div>
                  {/* Badge: nowrap + w-fit to prevent wrapping */}
                  <span
                    className="w-fit flex-shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-black"
                    style={{ background: skinScore >= 80 ? "#FF9494" : "#F1D1D3", color: "#000000" }}
                  >
                    {scoreGrade}
                  </span>
                </div>

                {/* ── MOBILE ONLY: Large circle + horizontal metric row + CTA buttons ── */}
                <div className="md:hidden">
                  {/* Large centered score circle */}
                  <div
                    className="relative mx-auto flex h-40 w-40 flex-shrink-0 items-center justify-center rounded-full"
                    style={{
                      background: "conic-gradient(#FF9494 0deg, #FF9494 " + (skinScore * 3.6) + "deg, #F1D1D3 " + (skinScore * 3.6) + "deg, #F1D1D3 360deg)",
                    }}
                  >
                    <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full" style={{ background: "#FFFFFF" }}>
                      <span className="text-4xl font-black tracking-[-0.08em]" style={{ color: "#000000" }}>{skinScore}</span>
                      <span className="text-sm font-bold" style={{ color: "rgba(0,0,0,0.42)" }}>/100</span>
                    </div>
                  </div>

                  {/* 4 metrics in a single horizontal row — flex-row justify-between, each column stacked */}
                  <div className="mt-4 flex flex-row justify-between gap-1">
                    {metricCards.map(({ label, value }) => {
                      const currentValue = value ?? 0;
                      return (
                        <div key={label} className="flex flex-1 flex-col items-center gap-1.5">
                          {/* Metric name — small, light */}
                          <p className="text-center text-[10px] font-medium" style={{ color: "rgba(0,0,0,0.50)" }}>
                            {label}
                          </p>
                          {/* Tiny horizontal progress bar */}
                          <div className="h-1 w-full overflow-hidden rounded-full" style={{ background: "#F1D1D3" }}>
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${Math.min(Math.max(currentValue, 0), 100)}%`,
                                background: "linear-gradient(90deg, #FF9494, #F1D1D3)",
                              }}
                            />
                          </div>
                          {/* Score value — bold, black */}
                          <p className="text-xs font-black" style={{ color: "#000000" }}>
                            {value ?? "—"}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  {/* Mobile CTA buttons — directly below the metrics section */}
                  <div className="mt-4 flex flex-col gap-2.5">
                    <Link to="/capture" className="block w-full">
                      <button
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-full px-4 text-xs font-black transition-transform hover:-translate-y-0.5"
                        style={{ background: "#FF9494", color: "#000000", boxShadow: "0 14px 34px rgba(255,148,148,0.34)" }}
                      >
                        <span className="whitespace-nowrap">Chụp ảnh da hôm nay</span>
                        <Camera className="h-4 w-4 flex-shrink-0" strokeWidth={2.2} />
                      </button>
                    </Link>
                    <Link to="/routine" className="block w-full">
                      <button
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-sm font-bold transition-transform hover:-translate-y-0.5"
                        style={{ background: "#FFFFFF", color: "#000000", border: "1px solid rgba(0,0,0,0.10)" }}
                      >
                        Xem lộ trình
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </Link>
                  </div>
                </div>

                {/* ── DESKTOP ONLY: Side-by-side circle + vertical metrics ── */}
                <div className="hidden md:grid md:grid-cols-[200px_1fr] md:items-center md:gap-5">

                  {/* Score circle — centered on mobile via mx-auto */}
                  <div
                    className="relative mx-auto flex h-40 w-40 flex-shrink-0 items-center justify-center rounded-full md:h-48 md:w-48"
                    style={{
                      background: "conic-gradient(#FF9494 0deg, #FF9494 " + (skinScore * 3.6) + "deg, #F1D1D3 " + (skinScore * 3.6) + "deg, #F1D1D3 360deg)",
                    }}
                  >
                    <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full md:h-36 md:w-36" style={{ background: "#FFFFFF" }}>
                      <span className="text-4xl font-black tracking-[-0.08em] md:text-5xl" style={{ color: "#000000" }}>{skinScore}</span>
                      <span className="text-sm font-bold" style={{ color: "rgba(0,0,0,0.42)" }}>/100</span>
                    </div>
                  </div>

                  {/* Metrics: 2-col grid on mobile → vertical stack on md+ */}
                  <div className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-3 md:block md:space-y-3">
                    {metricCards.map(({ label, value, hint }) => {
                      const currentValue = value ?? 0;
                      return (
                        <div key={label}>
                          <div className="mb-1.5 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold" style={{ color: "#000000" }}>{label}</p>
                              <p className="text-[10px]" style={{ color: "rgba(0,0,0,0.38)" }}>{hint}</p>
                            </div>
                            <span className="flex-shrink-0 text-sm font-black" style={{ color: "#000000" }}>{value ?? "—"}</span>
                          </div>
                          <div className="h-2 overflow-hidden rounded-full md:h-2.5" style={{ background: "#FFF4F2" }}>
                            <div
                              className="h-full rounded-full transition-all"
                              style={{
                                width: `${Math.min(Math.max(currentValue, 0), 100)}%`,
                                background: "linear-gradient(90deg, #FF9494, #F1D1D3)",
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* AI skin summary — desktop only */}
                {analysis && (
                  <p
                    className="hidden md:block md:mt-5 md:rounded-2xl md:p-4 md:text-sm md:leading-6"
                    style={{ background: "#FFF4F2", color: "rgba(0,0,0,0.62)" }}
                  >
                    {buildSkinSummary(analysis)}
                  </p>
                )}
              </div>
            </div>
          </section>

          {/* ══════════════════════════════════════════════════
              BENTO GRID — flex-col mobile → 12-col grid md+
              Row 1 (md): Routine [8] + AI Chat [4]
              Row 2 (md): Progress [7] + Survey [5]
          ══════════════════════════════════════════════════ */}
          <div className="flex flex-col gap-4 md:grid md:grid-cols-12 md:auto-rows-fr md:gap-6">

            {/* ╔══════════════════════╗
                ║  ROUTINE CARD  [8]   ║
                ╚══════════════════════╝ */}
            <section
              className="col-span-12 flex flex-col overflow-hidden rounded-2xl border shadow-[0_20px_64px_rgba(52,20,24,0.10)] md:col-span-8 md:rounded-[2rem]"
              style={{
                background: "linear-gradient(145deg, #FFFFFF 0%, #FFF4F2 52%, #FFE2E2 100%)",
                borderColor: "rgba(255,148,148,0.22)",
              }}
            >
              {/* Header */}
              <div
                className="flex items-center justify-between gap-3 p-4 md:p-6"
                style={{ background: "linear-gradient(90deg, #FF9494 0%, #F1D1D3 100%)" }}
              >
                <div className="min-w-0">
                  <p className="text-xs font-black uppercase tracking-[0.18em]" style={{ color: "rgba(23,17,18,0.55)" }}>
                    Lộ trình hôm nay
                  </p>
                  <h2 className="mt-0.5 truncate text-lg font-black tracking-[-0.03em] md:text-2xl" style={{ color: "#171112" }}>
                    {getRoutineTypeLabel(routineDetail?.routine?.routine_type)} · {routineSteps.length} bước
                  </h2>
                  {routineSteps.length > 0 && (
                    <p className="mt-0.5 text-xs font-medium md:text-sm" style={{ color: "rgba(23,17,18,0.64)" }}>
                      Đã hoàn thành {completedSteps}/{routineSteps.length} bước · {routineProgress}%
                    </p>
                  )}
                </div>
                <Link to="/routine" className="flex-shrink-0">
                  <button
                    className="inline-flex min-h-[44px] items-center rounded-full px-4 py-2.5 text-sm font-black transition-transform hover:-translate-y-0.5 md:px-5"
                    style={{
                      background: "rgba(255,255,255,0.86)",
                      color: "#A94F55",
                      border: "1px solid rgba(255,255,255,0.76)",
                      boxShadow: "0 10px 24px rgba(192,102,106,0.16)",
                    }}
                  >
                    Xem ngay
                  </button>
                </Link>
              </div>

              {/* Body */}
              <div className="flex flex-1 flex-col p-4 md:p-6">
                {/* Progress bar */}
                {routineSteps.length > 0 && (
                  <div className="mb-4 h-2.5 overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,0.72)", border: "1px solid rgba(255,148,148,0.16)" }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${routineProgress}%`, background: "linear-gradient(90deg, #FF9494 0%, #C0666A 100%)" }}
                    />
                  </div>
                )}

                {/* Empty state */}
                {routineSteps.length === 0 && (
                  <div className="flex flex-1 items-center justify-center rounded-2xl p-6 text-center" style={{ background: "rgba(255,255,255,0.66)", border: "1px solid rgba(255,148,148,0.20)", backdropFilter: "blur(12px)" }}>
                    <div>
                      <p className="text-base font-black" style={{ color: "#171112" }}>
                        Chưa có lộ trình. Hãy tạo routine chăm sóc da.
                      </p>
                      <Link to="/routine">
                        <button className="mt-4 inline-flex min-h-[44px] items-center rounded-full px-5 py-2.5 text-sm font-bold" style={{ background: "#FF9494", color: "#171112", boxShadow: "0 10px 22px rgba(255,148,148,0.24)" }}>
                          Tạo routine
                        </button>
                      </Link>
                    </div>
                  </div>
                )}

                {/* Steps list — max-h scroll prevents page stretch on mobile */}
                {routineSteps.length > 0 && (
                  <div className="max-h-[280px] overflow-y-auto pr-1">
                    <div className="grid gap-2.5 md:grid-cols-2 md:gap-3">
                      {routineSteps.map((step) => {
                        const done = step.is_completed_today;
                        const isLoading = completingStep === step.id;
                        return (
                          <button
                            key={step.id}
                            type="button"
                            onClick={() => handleToggleRoutineStep(step.id, done)}
                            disabled={done || isLoading}
                            className="flex w-full items-center gap-2 rounded-2xl border p-3 text-left transition-all hover:-translate-y-0.5 disabled:cursor-default disabled:hover:translate-y-0 md:gap-3 md:rounded-3xl md:p-4"
                            style={{
                              background: done ? "rgba(255,244,242,0.72)" : "rgba(255,255,255,0.78)",
                              borderColor: done ? "rgba(255,148,148,0.28)" : "rgba(192,102,106,0.14)",
                              boxShadow: "0 4px 12px rgba(52,20,24,0.04)",
                            }}
                          >
                            {/* Icon — min 44×44 touch target */}
                            <span className="flex min-h-[44px] min-w-[44px] flex-shrink-0 items-center justify-center">
                              {done ? (
                                <CheckCircle2 className="h-6 w-6" style={{ color: "#C0666A" }} />
                              ) : (
                                <Circle className="h-6 w-6" style={{ color: isLoading ? "#C0666A" : "#FF9494" }} />
                              )}
                            </span>
                            <div className="min-w-0 flex-1">
                              <p
                                className="truncate text-sm font-black md:text-base"
                                style={{ color: done ? "rgba(23,17,18,0.42)" : "#171112", textDecoration: done ? "line-through" : "none" }}
                              >
                                {step.step_name}
                              </p>
                              <p className="mt-0.5 text-xs font-medium" style={{ color: "rgba(23,17,18,0.56)" }}>
                                {(STEP_CATEGORY_NAMES[step.step_category] ?? step.step_category) || "Bước chăm sóc"} · {routinePeriodLabel}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* ╔═══════════════════════╗
                ║  AI CHAT CARD  [4]    ║
                ╚═══════════════════════╝ */}
            <Link to="/chat" className="col-span-12 flex flex-col md:col-span-4">
              <section
                className="flex flex-1 flex-col overflow-hidden rounded-2xl border shadow-[0_20px_64px_rgba(52,20,24,0.10)] transition-transform hover:-translate-y-1 md:rounded-[2rem]"
                style={{
                  background: "linear-gradient(145deg, #FFFFFF 0%, #FFF4F2 50%, #F1D1D3 120%)",
                  borderColor: "rgba(255,148,148,0.22)",
                }}
              >
                {/* Header — always visible */}
                <div
                  className="flex items-center justify-between gap-3 p-4 md:p-6"
                  style={{ background: "linear-gradient(90deg, #FF9494 0%, #F1D1D3 100%)" }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {/* Icon badge — visible on mobile only */}
                    <div
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl md:hidden"
                      style={{ background: "rgba(255,255,255,0.36)" }}
                    >
                      <MessageCircle className="h-5 w-5" style={{ color: "#171112" }} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black uppercase tracking-[0.18em]" style={{ color: "rgba(23,17,18,0.55)" }}>
                        Trợ lý AI
                      </p>
                      <h2 className="text-base font-black tracking-[-0.03em] md:mt-1 md:text-xl" style={{ color: "#171112" }}>
                        SkinSunny
                      </h2>
                    </div>
                  </div>
                  <span
                    className="flex-shrink-0 inline-flex min-h-[36px] items-center rounded-full px-3 py-1.5 text-xs font-black md:px-4"
                    style={{
                      background: "rgba(255,255,255,0.86)",
                      color: "#A94F55",
                      border: "1px solid rgba(255,255,255,0.76)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Mở AI →
                  </span>
                </div>

                {/* Mobile: compact 2-col chat preview */}
                <div className="flex gap-2.5 p-4 md:hidden">
                  <div className="flex-1 rounded-xl p-3" style={{ background: "rgba(255,255,255,0.62)", border: "1px solid rgba(255,148,148,0.24)" }}>
                    <p className="text-[10px] font-black uppercase tracking-wide" style={{ color: "#A94F55" }}>
                      {latestChatPreview ? "Hỏi gần nhất" : "Gợi ý"}
                    </p>
                    <p className="mt-1 line-clamp-3 text-xs font-medium leading-4" style={{ color: "#171112" }}>
                      {latestChatPreview?.question ?? "Da đang nhạy cảm thì nên điều chỉnh routine như thế nào?"}
                    </p>
                  </div>
                  <div className="flex-1 rounded-xl p-3" style={{ background: "rgba(255,255,255,0.76)", border: "1px solid rgba(255,148,148,0.18)" }}>
                    <p className="text-[10px] font-black uppercase tracking-wide" style={{ color: "rgba(23,17,18,0.48)" }}>AI trả lời</p>
                    <p className="mt-1 line-clamp-3 text-xs font-medium leading-4" style={{ color: "rgba(23,17,18,0.66)" }}>
                      {latestChatPreview?.answer ?? "Hãy giảm hoạt chất mạnh, ưu tiên làm sạch dịu nhẹ, cấp ẩm và phục hồi hàng rào da."}
                    </p>
                  </div>
                </div>

                {/* Desktop: full chat bubble layout */}
                <div className="hidden flex-1 flex-col justify-center gap-3 p-6 md:flex">
                  <div className="rounded-2xl p-4" style={{ background: "rgba(255,255,255,0.62)", border: "1px solid rgba(255,148,148,0.24)", backdropFilter: "blur(12px)" }}>
                    <p className="text-xs font-black uppercase tracking-[0.14em]" style={{ color: "#A94F55" }}>
                      {latestChatPreview ? "Hỏi gần nhất" : "Gợi ý bắt đầu"}
                    </p>
                    <p className="mt-2 text-sm font-black leading-6" style={{ color: "#171112" }}>
                      {latestChatPreview?.question ?? "Da đang nhạy cảm thì nên điều chỉnh routine như thế nào?"}
                    </p>
                  </div>

                  <div className="rounded-2xl p-4" style={{ background: "rgba(255,255,255,0.76)", border: "1px solid rgba(255,148,148,0.18)", boxShadow: "0 10px 28px rgba(52,20,24,0.04)" }}>
                    <p className="text-xs font-black uppercase tracking-[0.14em]" style={{ color: "rgba(23,17,18,0.48)" }}>
                      AI trả lời
                    </p>
                    <p className="mt-2 line-clamp-4 text-sm font-medium leading-6" style={{ color: "rgba(23,17,18,0.66)" }}>
                      {latestChatPreview?.answer ?? "Hãy giảm các hoạt chất mạnh, ưu tiên làm sạch dịu nhẹ, cấp ẩm và phục hồi hàng rào da trước khi thêm treatment mới."}
                    </p>
                  </div>

                  <div
                    className="inline-flex min-h-[44px] w-fit items-center rounded-full px-5 py-3 text-sm font-black"
                    style={{ background: "#FF9494", color: "#171112", boxShadow: "0 10px 24px rgba(255,148,148,0.26)" }}
                  >
                    Mở trợ lý AI →
                  </div>
                </div>
              </section>
            </Link>

            {/* ╔══════════════════════════╗
                ║  PROGRESS CARD  [7]      ║
                ╚══════════════════════════╝ */}
            <section
              onClick={() => navigate("/history")}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  navigate("/history");
                }
              }}
              role="button"
              tabIndex={0}
              className="col-span-12 flex flex-col overflow-hidden rounded-2xl border shadow-[0_20px_64px_rgba(52,20,24,0.10)] md:col-span-7 md:rounded-[2rem]"
              style={{
                background: "linear-gradient(145deg, #FFFFFF 0%, #FFF4F2 48%, #FFE6E6 100%)",
                borderColor: "rgba(255,148,148,0.22)",
                cursor: "pointer",
              }}
            >
              {/* Header */}
              <div
                className="flex items-center justify-between gap-3 p-4 md:p-6"
                style={{ background: "linear-gradient(90deg, #FF9494 0%, #F1D1D3 100%)" }}
              >
                <div>
                  <p className="text-xs font-black uppercase tracking-[0.18em]" style={{ color: "rgba(23,17,18,0.55)" }}>
                    Tiến trình
                  </p>
                  <h2 className="mt-0.5 text-lg font-black tracking-[-0.03em] md:mt-1 md:text-2xl" style={{ color: "#171112" }}>
                    So sánh làn da
                  </h2>
                </div>
                <Link to="/history" state={{ tab: "weekly" }} className="flex-shrink-0">
                  <button
                    className="inline-flex min-h-[44px] items-center rounded-full px-4 py-2.5 text-sm font-black transition-transform hover:-translate-y-0.5 md:px-5"
                    style={{
                      background: "rgba(255,255,255,0.86)",
                      color: "#A94F55",
                      border: "1px solid rgba(255,255,255,0.76)",
                      boxShadow: "0 10px 24px rgba(192,102,106,0.16)",
                    }}
                  >
                    Xem chi tiết
                  </button>
                </Link>
              </div>

              {/* Body */}
              <div className="flex flex-1 flex-col p-4 md:p-6">
                {isSkinComparisonEnabled && (() => {
                  return canCompare ? (
                  <div className="flex flex-1 flex-col gap-3 md:gap-4">
                    {/* Before / After images — aspect-[4/3] on mobile for less squish */}
                    <div className="grid grid-cols-2 gap-2 md:gap-3">
                      {([firstCapture, latestCapture] as const).map((cap, i) => (
                        <div key={cap.id}>
                          <div
                            className="aspect-[4/3] overflow-hidden rounded-2xl md:aspect-square md:rounded-3xl"
                            style={{ background: "#F1D1D3", border: "1px solid rgba(255,148,148,0.20)" }}
                          >
                            {(cap.thumbnail_url || cap.image_url) ? (
                              <img src={cap.thumbnail_url || cap.image_url} alt="" className="h-full w-full object-cover" />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-3xl">📷</div>
                            )}
                          </div>
                          <p className="mt-1.5 text-center text-xs font-medium" style={{ color: "rgba(23,17,18,0.56)" }}>
                            {i === 0 ? "Ngày đầu" : "Hôm nay"} · {new Date(cap.captured_at).toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit" })}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Stats comparison — clean 2×2 grid with pill rows */}
                    <div
                      className="rounded-2xl p-3 md:rounded-3xl md:p-4"
                      style={{ background: "rgba(255,255,255,0.62)", border: "1px solid rgba(255,148,148,0.18)", backdropFilter: "blur(12px)" }}
                    >
                      <div className="grid grid-cols-2 gap-2">
                        {[
                          { label: "Mụn", first: firstScan?.analysis?.acne_score, latest: latestScan?.analysis?.acne_score },
                          { label: "Độ ẩm", first: firstScan?.analysis?.hydration_score, latest: latestScan?.analysis?.hydration_score },
                          { label: "Kết cấu", first: firstScan?.analysis?.texture_score, latest: latestScan?.analysis?.texture_score },
                          { label: "Độ sáng", first: firstScan?.analysis?.brightness_score, latest: latestScan?.analysis?.brightness_score },
                        ].map(({ label, first, latest }) => {
                          const delta = first != null && latest != null ? latest - first : null;
                          return (
                            <div
                              key={label}
                              className="flex items-center justify-between gap-1 rounded-xl px-2.5 py-2"
                              style={{ background: "rgba(255,255,255,0.82)", border: "1px solid rgba(255,148,148,0.12)" }}
                            >
                              <span className="text-xs font-bold" style={{ color: "rgba(23,17,18,0.64)" }}>{label}</span>
                              <div className="flex items-center gap-1">
                                <span className="text-[11px]" style={{ color: "rgba(23,17,18,0.40)" }}>{first ?? "—"}</span>
                                <span className="text-[10px]" style={{ color: "rgba(23,17,18,0.28)" }}>→</span>
                                <span className="text-[11px] font-black" style={{ color: "#171112" }}>{latest ?? "—"}</span>
                                {delta != null && (
                                  <span
                                    className="rounded-full px-1.5 py-0.5 text-[10px] font-bold"
                                    style={{
                                      background: delta >= 0 ? "rgba(34,197,94,0.14)" : "rgba(239,68,68,0.12)",
                                      color: delta >= 0 ? "#147A3B" : "#B42318",
                                    }}
                                  >
                                    {delta >= 0 ? `+${delta}` : delta}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    className="flex flex-1 items-center justify-center rounded-2xl p-5 text-center"
                    style={{ background: "rgba(255,255,255,0.62)", border: "1px solid rgba(255,148,148,0.22)", backdropFilter: "blur(12px)" }}
                  >
                    <div>
                      <p className="text-sm font-medium leading-6" style={{ color: "rgba(23,17,18,0.64)" }}>
                        Chưa có đủ ảnh đã phân tích để so sánh. Hãy chụp ảnh da và phân tích thêm nhé!
                      </p>
                      <Link to="/capture">
                        <button
                          className="mt-4 inline-flex min-h-[44px] items-center rounded-full px-5 py-2.5 text-sm font-bold"
                          style={{ background: "#FF9494", color: "#171112", boxShadow: "0 10px 22px rgba(255,148,148,0.24)" }}
                        >
                          Chụp ảnh ngay
                        </button>
                      </Link>
                    </div>
                  </div>
                );
                })()}
              </div>
            </section>

            {/* ╔══════════════════════╗
                ║  SURVEY CARD  [5]    ║
                ╚══════════════════════╝ */}
            <Link to="/survey" className="col-span-12 flex flex-col md:col-span-5">
              <section
                className="flex flex-1 flex-col overflow-hidden rounded-2xl border shadow-[0_20px_64px_rgba(52,20,24,0.10)] transition-transform hover:-translate-y-1 md:rounded-[2rem]"
                style={{
                  background: "linear-gradient(145deg, #FFFFFF 0%, #FFF4F2 46%, #FFD1D1 100%)",
                  borderColor: "rgba(255,148,148,0.24)",
                }}
              >
                {/* Header */}
                <div
                  className="flex items-center justify-between gap-3 p-4 md:p-6"
                  style={{ background: "linear-gradient(90deg, #FF9494 0%, #F1D1D3 100%)" }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {/* Icon badge — visible on mobile only */}
                    <div
                      className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl md:hidden"
                      style={{ background: "rgba(255,255,255,0.36)" }}
                    >
                      <ClipboardList className="h-5 w-5" style={{ color: "#171112" }} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-black uppercase tracking-[0.18em]" style={{ color: "rgba(23,17,18,0.55)" }}>
                        Khảo sát da
                      </p>
                      <h2 className="text-base font-black tracking-[-0.03em] md:mt-1 md:text-xl" style={{ color: "#171112" }}>
                        Cập nhật tuần này
                      </h2>
                    </div>
                  </div>
                  <span
                    className="flex-shrink-0 inline-flex min-h-[36px] items-center rounded-full px-3 py-1.5 text-xs font-black md:px-4"
                    style={{
                      background: "rgba(255,255,255,0.86)",
                      color: "#A94F55",
                      border: "1px solid rgba(255,255,255,0.76)",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Làm ngay →
                  </span>
                </div>

                {/* Body: compact on mobile, full on desktop */}
                <div className="flex flex-1 flex-col justify-center p-4 md:p-6">
                  <div
                    className="rounded-2xl p-3 md:rounded-3xl md:p-5"
                    style={{ background: "rgba(255,255,255,0.62)", border: "1px solid rgba(255,148,148,0.24)", backdropFilter: "blur(12px)" }}
                  >
                    <p className="text-sm font-black leading-snug md:text-lg md:leading-6" style={{ color: "#171112" }}>
                      AI cần thêm thông tin để tối ưu lộ trình cho bạn.
                    </p>
                    <p className="mt-1.5 text-xs font-medium leading-5 md:mt-2 md:text-sm md:leading-6" style={{ color: "rgba(23,17,18,0.64)" }}>
                      Trả lời vài câu hỏi ngắn để routine tuần này phù hợp hơn với tình trạng da hiện tại.
                    </p>
                    <div
                      className="mt-3 inline-flex min-h-[44px] items-center rounded-full px-5 py-2.5 text-sm font-black md:mt-5 md:py-3"
                      style={{ background: "#FF9494", color: "#171112", boxShadow: "0 10px 24px rgba(255,148,148,0.28)" }}
                    >
                      Làm khảo sát ngay →
                    </div>
                  </div>
                </div>
              </section>
            </Link>

          </div>{/* end bento grid */}
        </div>
      </main>

      <BottomNav />
      {showStreak && (
        <StreakModal
          onClose={() => setShowStreak(false)}
          streakDays={streakDays}
          captures={(captures ?? []).slice(0, 10)}
        />
      )}
    </div>
  );
}
