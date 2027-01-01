import { useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Check, ArrowLeft, Sparkles, ShieldCheck, Clock, ChevronRight, AlertCircle } from "lucide-react";
import { useApi } from "../../lib/use-api";
import type { RoutineDetailResponse } from "../../lib/api-types";
import { apiClient } from "../../lib/api-client";
import { HomeButton } from "../components/BottomNav";

type RoutineStep = RoutineDetailResponse["steps"][number];

const STEP_PURPOSE_NAMES: Record<string, string> = {
  antioxidant_aging: "Chống oxy hóa và hỗ trợ lão hóa",
  avoidance: "Tránh kích ứng và ma sát",
  barrier_repair: "Phục hồi hàng rào da",
  behavior: "Điều chỉnh thói quen chăm sóc da",
  brightening_antioxidant: "Chống oxy hóa và hỗ trợ sáng da",
  brightening_support: "Hỗ trợ đều màu da",
  brightening_treatment: "Điều trị thâm và tăng sắc tố",
  cleanse: "Làm sạch và chuẩn bị da",
  cleanser: "Làm sạch và chuẩn bị da",
  compress: "Chườm làm dịu vùng da kích ứng",
  cooling: "Làm mát và giảm sưng",
  doctor_only: "Chỉ định bác sĩ",
  exfoliate: "Tẩy tế bào chết",
  exfoliate_aha_pha: "Tẩy tế bào chết AHA/PHA",
  exfoliate_aha_pha_bha: "Tẩy tế bào chết AHA/PHA/BHA",
  exfoliate_bha: "Tẩy tế bào chết BHA",
  eye_brightening: "Làm sáng vùng mắt",
  eye_decongest: "Giảm bọng mắt",
  eye_hydrate: "Cấp ẩm vùng mắt",
  eye_moisturize: "Dưỡng ẩm vùng mắt",
  eye_retinoid: "Retinoid cho vùng mắt",
  eye_retinoid_support: "Hỗ trợ retinoid vùng mắt",
  flare_care: "Chăm sóc khi da bùng đỏ",
  treat: "Điều trị vấn đề da",
  serum: "Điều trị vấn đề da",
  moisturize: "Dưỡng ẩm và phục hồi",
  moisturizer: "Dưỡng ẩm và phục hồi",
  occlusive: "Khóa ẩm và bảo vệ da",
  oil_control: "Kiểm soát dầu",
  oil_pore_support: "Hỗ trợ kiểm soát dầu và lỗ chân lông",
  photoprotection: "Bảo vệ da khỏi ánh sáng",
  post_shave_soothing: "Làm dịu sau cạo",
  pre_shave: "Chuẩn bị trước khi cạo",
  protect: "Bảo vệ da",
  sunscreen: "Bảo vệ da trước tia UV",
  tone: "Cân bằng da",
  toner: "Cân bằng da",
  support: "Hỗ trợ hàng rào da",
  maintenance: "Duy trì ổn định",
  alternate_treatment: "Điều trị xen kẽ",
  treat_acne: "Điều trị mụn",
  redness_treatment: "Làm dịu và giảm đỏ da",
  rehydrate: "Bù ẩm cho da",
  retinoid: "Retinoid tái tạo da",
  retinoid_aging: "Retinoid hỗ trợ lão hóa",
  retinoid_or_alternate: "Retinoid hoặc hoạt chất thay thế",
  shaving_technique: "Kỹ thuật cạo giảm kích ứng",
  hydrate: "Cấp ẩm cho da",
  seal: "Khóa ẩm",
  soothing: "Làm dịu và phục hồi da",
  spot_treatment: "Chấm điều trị vùng tổn thương",
  texture_support: "Hỗ trợ cải thiện kết cấu da",
};

const STEP_DISPLAY_NAMES: Record<string, string> = {
  cleanse: "Làm sạch",
  cleanser: "Làm sạch",
  "gentle cleanser": "Làm sạch dịu nhẹ",
  "makeup remover / first cleanse": "Tẩy trang / làm sạch lần một",
  "second cleanse": "Làm sạch lần hai",
  "doctor only": "Chỉ định bác sĩ",
  doctor_only: "Chỉ định bác sĩ",
  "treatment serum": "Serum điều trị",
  serum: "Serum điều trị",
  moisturizer: "Dưỡng ẩm",
  moisturize: "Dưỡng ẩm",
  sunscreen: "Chống nắng",
  protect: "Bảo vệ da",
  hydrate: "Cấp ẩm",
  seal: "Khóa ẩm",
  retinoid: "Retinoid",
  "redness treatment": "Điều trị đỏ da",
  redness_treatment: "Điều trị đỏ da",
};

const ROUTINE_PERIOD_LABELS: Record<string, string> = {
  morning: "s\u00e1ng",
  noon: "tr\u01b0a",
  afternoon: "chi\u1ec1u",
  evening: "t\u1ed1i",
  daily: "h\u00e0ng ng\u00e0y",
};

function routineTitle(type: string | undefined): string {
  if (type === "morning") return "Bu\u1ed5i s\u00e1ng";
  if (type === "evening") return "Bu\u1ed5i t\u1ed1i";
  if (type === "noon") return "Bu\u1ed5i tr\u01b0a";
  if (type === "afternoon") return "Bu\u1ed5i chi\u1ec1u";
  return "H\u00e0ng ng\u00e0y";
}

function routinePeriod(type: string | undefined): string {
  return ROUTINE_PERIOD_LABELS[type ?? "daily"] ?? "h\u00e0ng ng\u00e0y";
}

function stepPurpose(step: RoutineStep): string {
  const category = step.step_category ?? "";
  return STEP_PURPOSE_NAMES[category] ?? (category.replaceAll("_", " ") || "Chăm sóc da theo tình trạng hiện tại");
}

function displayStepName(step: RoutineStep): string {
  const rawName = (step.step_name ?? "").trim();
  const normalizedName = rawName.toLowerCase();
  const normalizedCategory = (step.step_category ?? "").toLowerCase();
  return STEP_DISPLAY_NAMES[normalizedName] ?? STEP_DISPLAY_NAMES[normalizedCategory] ?? rawName;
}

function cleanExecutionText(step: RoutineStep): string {
  const raw = (step.description ?? "").trim();
  if (!raw) return `Thực hiện bước này để ${stepPurpose(step).toLowerCase()}.`;
  return raw
    .replace(/^Cách dùng:\s*/i, "")
    .replace(/^Cách thực hiện:\s*/i, "")
    .trim();
}

function splitLegacyTips(tips: string | null | undefined): {
  frequency?: string;
  caution?: string;
  product?: string;
} {
  if (!tips) return {};
  const normalized = tips.replace(/\s+/g, " ").trim();
  const labels = [
    { key: "Tần suất:", field: "frequency" as const },
    { key: "Dạng dùng:", field: "product" as const },
    { key: "Hoạt chất/nồng độ:", field: "product" as const },
    { key: "Tránh kết hợp:", field: "caution" as const },
    { key: "Kỳ vọng:", field: "caution" as const },
  ];
  const positions = labels
    .map((label) => ({ ...label, index: normalized.indexOf(label.key) }))
    .filter((item) => item.index >= 0)
    .sort((a, b) => a.index - b.index);

  if (!positions.length) return { caution: normalized };

  const result: { frequency?: string; caution?: string; product?: string } = {};
  for (let index = 0; index < positions.length; index += 1) {
    const current = positions[index];
    const start = current.index + current.key.length;
    const end = index + 1 < positions.length ? positions[index + 1].index : normalized.length;
    const value = normalized.slice(start, end).trim().replace(/\.$/, "");
    if (!value) continue;
    result[current.field] = result[current.field] ? `${result[current.field]} ${value}` : value;
  }
  return result;
}

function frequencyText(step: RoutineStep): string | null {
  return step.frequency_note ?? splitLegacyTips(step.tips).frequency ?? null;
}

function productFormText(step: RoutineStep): string | null {
  return step.product_note ?? splitLegacyTips(step.tips).product ?? null;
}

function collectRoutineNotes(steps: RoutineStep[]): string[] {
  const seen = new Set<string>();
  const notes: string[] = [];
  for (const step of steps) {
    const legacy = splitLegacyTips(step.tips);
    const values = [step.caution_note, step.product_note, legacy.caution, legacy.product]
      .map((value) => (value ?? "").trim())
      .filter(Boolean);
    for (const value of values) {
      if (!seen.has(value)) {
        seen.add(value);
        notes.push(value);
      }
    }
  }
  return notes;
}

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl p-4" style={{ background: "#FFF4F2", border: "1px solid rgba(0,0,0,0.04)" }}>
      <p className="mb-1.5 text-xs font-black uppercase tracking-[0.14em]" style={{ color: "#FF8D8D" }}>
        {label}
      </p>
      <div className="text-sm leading-relaxed break-words" style={{ color: "rgba(0,0,0,0.72)" }}>
        {children}
      </div>
    </div>
  );
}

export function RoutinePage() {
  const navigate = useNavigate();
  const { data: routineDetail, loading, error, refetch: refetchDetail } = useApi<RoutineDetailResponse>("/routines/active");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [completingSteps, setCompletingSteps] = useState<Set<string>>(new Set());
  const [applying, setApplying] = useState(false);

  useEffect(() => {
    if (routineDetail?.routine.id) setSelectedId(routineDetail.routine.id);
  }, [routineDetail?.routine.id]);

  const routine = routineDetail?.routine;
  const steps = useMemo(
    () =>
      [...(routineDetail?.steps ?? [])].sort((a, b) => {
        if (a.step_order !== b.step_order) return a.step_order - b.step_order;
        return a.step_name.localeCompare(b.step_name);
      }),
    [routineDetail?.steps],
  );
  const notes = useMemo(() => collectRoutineNotes(steps), [steps]);
  const progressPct = routineDetail?.progress_pct ?? 0;
  const period = routinePeriod(routine?.routine_type);

  const handleToggleStep = async (stepId: string, isDone: boolean) => {
    if (!selectedId || completingSteps.has(stepId) || isDone) return;
    setCompletingSteps((prev) => new Set(prev).add(stepId));
    try {
      await apiClient.post(`/routines/${selectedId}/steps/${stepId}/complete`, {});
      await refetchDetail();
    } catch {
      toast.error("Không thể hoàn thành bước");
    } finally {
      setCompletingSteps((prev) => {
        const next = new Set(prev);
        next.delete(stepId);
        return next;
      });
    }
  };

  const handleApply = async () => {
    if (!selectedId || applying) return;
    setApplying(true);
    try {
      await apiClient.post(`/routines/${selectedId}/activate`, {});
      toast.success("Đã áp dụng lộ trình");
      await refetchDetail();
      navigate("/home");
    } catch {
      toast.error("Không thể áp dụng routine");
    } finally {
      setApplying(false);
    }
  };

  const completedSteps = routineDetail?.completed_steps_today ?? 0;
  const totalSteps = routineDetail?.total_steps ?? steps.length;
  const hasSteps = steps.length > 0;

  return (
    <div className="min-h-screen relative overflow-hidden" style={{ background: "#FFF4F2" }}>
      <div className="pointer-events-none fixed inset-0 z-0" aria-hidden="true">
        <div
          className="absolute -top-32 left-1/2 h-[520px] w-[720px] -translate-x-1/2 rounded-full blur-3xl"
          style={{ background: "rgba(255,148,148,0.18)" }}
        />
        <div
          className="absolute top-80 -right-40 h-[420px] w-[420px] rounded-full blur-3xl"
          style={{ background: "rgba(241,209,211,0.45)" }}
        />
      </div>

      {/* Top controls */}
      <div className="relative z-20 mx-auto flex max-w-[1240px] items-center justify-between px-4 pt-6 md:px-8">
        <button
          onClick={() => navigate(-1)}
          className="flex h-11 w-11 items-center justify-center rounded-full transition-all active:scale-95"
          style={{
            background: "rgba(255,255,255,0.82)",
            border: "1px solid rgba(0,0,0,0.06)",
            boxShadow: "0 12px 32px rgba(52,20,24,0.08)",
            backdropFilter: "blur(14px)",
            color: "#000000",
          }}
          aria-label="Quay lại"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <HomeButton />
      </div>

      <main className="relative z-10 mx-auto max-w-[1240px] px-4 pb-28 pt-5 md:px-8 md:pb-16">
        {/* Hero */}
        <section
          className="relative overflow-hidden rounded-[2rem] border p-5 shadow-[0_24px_80px_rgba(52,20,24,0.10)] md:rounded-[2.5rem] md:p-8"
          style={{
            background: "linear-gradient(135deg, rgba(255,255,255,0.94) 0%, rgba(255,244,242,0.94) 50%, rgba(241,209,211,0.74) 100%)",
            borderColor: "rgba(0,0,0,0.06)",
          }}
        >
          <div
            className="absolute right-[-120px] top-[-120px] h-[320px] w-[320px] rounded-full blur-3xl"
            style={{ background: "rgba(255,148,148,0.28)" }}
            aria-hidden="true"
          />

          <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-end">
            <div>
              <div className="mb-5 flex flex-wrap items-center gap-2">
                <span
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-black uppercase tracking-[0.14em]"
                  style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.06)", color: "#C0666A" }}
                >
                  <Sparkles className="h-4 w-4" />
                  AI Routine
                </span>
                <span
                  className="rounded-full px-4 py-2 text-sm font-bold"
                  style={{ background: "#FF9494", color: "#000000", boxShadow: "0 10px 26px rgba(255,148,148,0.25)" }}
                >
                  {routineTitle(routine?.routine_type)}
                </span>
              </div>

              <h1 className="max-w-3xl text-4xl font-black leading-[1.05] tracking-[-0.05em] md:text-5xl lg:text-6xl" style={{ color: "#000000" }}>
                Lộ trình skincare của bạn
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 md:text-lg" style={{ color: "rgba(0,0,0,0.62)" }}>
                Được cập nhật từ kết quả chấm da mới nhất. Hoàn thành từng bước để duy trì routine {period} ổn định hơn.
              </p>
            </div>

            <div
              className="rounded-[2rem] border p-5"
              style={{ background: "rgba(255,255,255,0.78)", borderColor: "rgba(0,0,0,0.06)", backdropFilter: "blur(16px)" }}
            >
              <p className="text-xs font-black uppercase tracking-[0.16em]" style={{ color: "rgba(0,0,0,0.42)" }}>
                Tiến độ hôm nay
              </p>
              <div className="mt-3 flex items-end justify-between gap-4">
                <div>
                  <p className="text-4xl font-black tracking-[-0.06em]" style={{ color: "#000000" }}>
                    {completedSteps}/{totalSteps}
                  </p>
                  <p className="mt-1 text-sm" style={{ color: "rgba(0,0,0,0.52)" }}>
                    bước đã hoàn thành
                  </p>
                </div>
                <span
                  className="rounded-full px-3 py-1.5 text-sm font-black"
                  style={{ background: "#FFF4F2", border: "1px solid #F1D1D3", color: "#C0666A" }}
                >
                  {Math.round(progressPct)}%
                </span>
              </div>

              {hasSteps ? (
                <div className="mt-5 h-3 overflow-hidden rounded-full" style={{ background: "#F1D1D3" }}>
                  <div className="h-full rounded-full transition-all duration-500" style={{ width: `${progressPct}%`, background: "#FF9494" }} />
                </div>
              ) : (
                <p className="mt-5 rounded-2xl p-3 text-sm leading-6" style={{ background: "#FFF4F2", color: "rgba(0,0,0,0.58)" }}>
                  Chưa có bước routine để theo dõi.
                </p>
              )}
            </div>
          </div>
        </section>

        {loading ? (
          <div className="mt-5 rounded-[2rem] p-5 text-center" style={{ background: "#FFFFFF", boxShadow: "0 12px 32px rgba(52,20,24,0.07)" }}>
            <span className="text-sm font-medium" style={{ color: "rgba(0,0,0,0.65)" }}>Đang cập nhật routine...</span>
          </div>
        ) : null}

        {error ? (
          <div className="mt-5 rounded-[2rem] p-5" style={{ background: "#FFFFFF", boxShadow: "0 12px 32px rgba(52,20,24,0.07)" }}>
            <p className="text-sm mb-3" style={{ color: "rgba(0,0,0,0.65)" }}>{error}</p>
            <button onClick={refetchDetail} className="w-full py-3 rounded-2xl font-bold text-sm" style={{ background: "#FF9494", color: "#000" }}>
              Tải lại
            </button>
          </div>
        ) : null}

        <section className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[340px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
          {/* Routine summary */}
          <aside className="space-y-5 lg:sticky lg:top-6 lg:self-start">
            <div
              className="rounded-[2rem] border p-5 shadow-[0_18px_60px_rgba(52,20,24,0.08)] md:p-6"
              style={{ background: "#FFFFFF", borderColor: "rgba(0,0,0,0.06)" }}
            >
              <p className="text-xs font-black uppercase tracking-[0.16em]" style={{ color: "#FF8D8D" }}>
                Routine đang áp dụng
              </p>
              <h2 className="mt-2 text-2xl font-black tracking-[-0.03em]" style={{ color: "#000000" }}>
                {routine?.name ?? "Lộ trình skincare"}
              </h2>
              <p className="mt-3 text-sm leading-6" style={{ color: "rgba(0,0,0,0.60)" }}>
                Lộ trình được đồng bộ từ phân tích da và kho tri thức bệnh lý da. Có {steps.length} bước.
              </p>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-3xl p-4" style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}>
                  <Clock className="mb-2 h-5 w-5" style={{ color: "#FF8D8D" }} />
                  <p className="text-xs font-bold" style={{ color: "rgba(0,0,0,0.42)" }}>Thời điểm</p>
                  <p className="mt-1 text-sm font-black" style={{ color: "#000000" }}>{routineTitle(routine?.routine_type)}</p>
                </div>
                <div className="rounded-3xl p-4" style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}>
                  <ShieldCheck className="mb-2 h-5 w-5" style={{ color: "#FF8D8D" }} />
                  <p className="text-xs font-bold" style={{ color: "rgba(0,0,0,0.42)" }}>Số bước</p>
                  <p className="mt-1 text-sm font-black" style={{ color: "#000000" }}>{steps.length} bước</p>
                </div>
              </div>

              <button
                disabled={applying}
                className="mt-5 w-full rounded-2xl py-4 text-base font-black transition-all active:scale-[0.98]"
                style={{
                  background: "linear-gradient(120deg, #FF9494 0%, #F1D1D3 100%)",
                  color: "#000000",
                  opacity: applying ? 0.7 : 1,
                  boxShadow: "0 14px 34px rgba(255,148,148,0.28)",
                }}
                onClick={handleApply}
              >
                {applying ? "Đang áp dụng..." : "Áp dụng lộ trình này"}
              </button>
            </div>

            {notes.length > 0 ? (
              <div
                className="rounded-[2rem] border p-5 shadow-[0_18px_60px_rgba(52,20,24,0.07)]"
                style={{ background: "#FFFFFF", borderColor: "rgba(0,0,0,0.06)" }}
              >
                <div className="mb-4 flex items-center gap-2">
                  <AlertCircle className="h-5 w-5" style={{ color: "#FF8D8D" }} />
                  <p className="font-black" style={{ color: "#000000" }}>Lưu ý quan trọng</p>
                </div>
                <div className="space-y-3">
                  {notes.map((note) => (
                    <div key={note} className="flex items-start gap-3">
                      <span className="mt-2 w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: "#FF9494" }} />
                      <p className="text-sm leading-relaxed break-words" style={{ color: "rgba(0,0,0,0.68)" }}>
                        {note}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </aside>

          {/* Step list */}
          <div className="space-y-4 md:space-y-5">
            <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
              <div>
                <p className="text-xs font-black uppercase tracking-[0.16em]" style={{ color: "rgba(0,0,0,0.40)" }}>
                  Chi tiết các bước
                </p>
                <h2 className="mt-1 text-2xl font-black tracking-[-0.03em]" style={{ color: "#000000" }}>
                  Hoàn thành routine {period}
                </h2>
              </div>
              <p className="text-sm" style={{ color: "rgba(0,0,0,0.52)" }}>
                Chạm vào số thứ tự để đánh dấu hoàn thành.
              </p>
            </div>

            {steps.length === 0 ? (
              <div
                className="rounded-[2rem] border p-8 text-center"
                style={{ background: "#FFFFFF", borderColor: "rgba(0,0,0,0.06)", boxShadow: "0 18px 60px rgba(52,20,24,0.08)" }}
              >
                <p className="text-lg font-black" style={{ color: "#000000" }}>
                  Chưa có bước routine
                </p>
                <p className="mt-2 text-sm" style={{ color: "rgba(0,0,0,0.56)" }}>
                  Hãy áp dụng hoặc tạo routine để bắt đầu theo dõi.
                </p>
              </div>
            ) : null}

            {steps.map((step, index) => {
              const isDone = step.is_completed_today;
              const frequency = frequencyText(step);
              const productForm = productFormText(step);
              return (
                <article
                  key={step.id}
                  className="group overflow-hidden rounded-[2rem] border transition-all hover:-translate-y-0.5"
                  style={{
                    background: "#FFFFFF",
                    boxShadow: isDone ? "0 12px 36px rgba(52,20,24,0.05)" : "0 18px 60px rgba(52,20,24,0.08)",
                    borderColor: isDone ? "#F1D1D3" : "rgba(0,0,0,0.06)",
                  }}
                >
                  <div className="flex flex-col gap-4 p-5 md:flex-row md:items-start md:gap-5 md:p-6">
                    <button
                      type="button"
                      onClick={() => handleToggleStep(step.id, isDone)}
                      className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl text-base font-black transition-all active:scale-95 md:h-16 md:w-16"
                      style={{
                        background: isDone ? "#FF9494" : "#FFF4F2",
                        color: "#000000",
                        border: isDone ? "none" : "1px solid #F1D1D3",
                      }}
                      aria-label={isDone ? "Đã hoàn thành" : "Đánh dấu hoàn thành"}
                    >
                      {isDone ? <Check className="w-6 h-6" /> : String(index + 1).padStart(2, "0")}
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="mb-3 flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-full px-3 py-1 text-xs font-black"
                          style={{
                            background: isDone ? "#FFF4F2" : "#FF9494",
                            color: "#000000",
                          }}
                        >
                          {period}
                        </span>
                        {frequency ? (
                          <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: "#FFF4F2", border: "1px solid #F1D1D3", color: "rgba(0,0,0,0.62)" }}>
                            {frequency}
                          </span>
                        ) : null}
                      </div>

                      <p
                        className="text-xl font-black leading-tight break-words md:text-2xl"
                        style={{
                          color: isDone ? "rgba(0,0,0,0.38)" : "#000000",
                          textDecoration: isDone ? "line-through" : "none",
                        }}
                      >
                        {displayStepName(step)}
                      </p>
                      <p className="mt-2 text-sm leading-6" style={{ color: "rgba(0,0,0,0.54)" }}>
                        {stepPurpose(step)}
                      </p>
                    </div>

                    <div
                      className="hidden h-10 w-10 flex-shrink-0 items-center justify-center rounded-full transition-transform group-hover:translate-x-1 md:flex"
                      style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}
                    >
                      <ChevronRight className="h-4 w-4" style={{ color: "#FF8D8D" }} />
                    </div>
                  </div>

                  <div className="grid gap-3 border-t p-5 md:grid-cols-2 md:p-6" style={{ borderColor: "#FFF4F2", background: "rgba(255,244,242,0.35)" }}>
                    <InfoRow label="Cách thực hiện">{cleanExecutionText(step)}</InfoRow>
                    {productForm ? <InfoRow label="Dạng sản phẩm">{productForm}</InfoRow> : <InfoRow label="Mục đích">{stepPurpose(step)}</InfoRow>}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
