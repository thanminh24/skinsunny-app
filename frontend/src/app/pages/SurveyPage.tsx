import { useState, useRef, useCallback, useEffect } from "react";
import { Link } from "react-router";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { apiClient } from "../../lib/api-client";
import { getApiErrorMessage } from "../../lib/api-error";
import type { SurveyResponse } from "../../lib/api-types";
import { toast } from "sonner";
import logoImage from "figma:asset/780248e0cae17c661babfbbb5b0b8968d10bd3c4.png";

// ─── Types ────────────────────────────────────────────────────────────────────

interface SurveyQuestion {
  id: string;
  question: string;
  type: "rating" | "choice" | "text";
  options?: string[];
}

type ActiveTab = "survey" | "ux";
type FeedbackCategory = "Báo lỗi" | "Vấn đề thanh toán" | "Góp ý tính năng" | "Khác";

interface FeedbackImage {
  file: File;
  preview: string;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SURVEY_QUESTIONS: SurveyQuestion[] = [
  { id: "satisfaction",    question: "Bạn cảm thấy hài lòng với tình trạng da hiện tại như thế nào?", type: "rating" },
  { id: "routine_follow",  question: "Bạn đã tuân thủ liệu trình chăm sóc da được bao nhiêu?",        type: "rating" },
  { id: "skin_concern",    question: "Vấn đề da nào bạn đang gặp phải nhiều nhất?",                    type: "choice", options: ["Mụn", "Thâm nám", "Khô ráp", "Dầu nhờn", "Lỗ chân lông to", "Nếp nhăn"] },
  { id: "improvement",     question: "Da bạn có cải thiện so với tuần trước không?",                   type: "choice", options: ["Cải thiện rõ rệt", "Cải thiện nhẹ", "Không thay đổi", "Tệ hơn"] },
  { id: "product_reaction",question: "Có sản phẩm nào gây kích ứng hoặc khó chịu không?",             type: "choice", options: ["Không có", "Có, nhưng nhẹ", "Có, khá nghiêm trọng"] },
  { id: "note",            question: "Ghi chú thêm về tình trạng da tuần này:",                        type: "text" },
];

const UX_QUESTIONS: SurveyQuestion[] = [
  { id: "analysis_ease",       question: "Quá trình chụp ảnh và phân tích da diễn ra như thế nào với bạn?",       type: "choice", options: ["Rất mượt mà, dễ sử dụng", "Bình thường, có chút độ trễ", "Khó căn góc chụp / Lỗi", "Quá phức tạp"] },
  { id: "result_understanding", question: "Bạn hiểu kết quả phân tích da được hiển thị không?",                   type: "choice", options: ["Hiểu rất rõ, trực quan", "Hiểu một phần, cần giải thích thêm", "Nhiều thuật ngữ khó hiểu", "Hoàn toàn không hiểu"] },
  { id: "routine_usefulness",  question: "Lộ trình chăm sóc da do AI đề xuất có thực tế với bạn không?",          type: "choice", options: ["Rất thực tế, áp dụng ngay", "Khá hữu ích để tham khảo", "Gợi ý chưa phù hợp", "Rườm rà, khó áp dụng"] },
  { id: "routine_completion",  question: "Tuần qua, bạn đã thực hiện routine chăm sóc da như thế nào?",           type: "choice", options: ["Hoàn thành 100% Sáng/Tối", "Làm theo hầu hết các bước", "Chỉ áp dụng vài bước cơ bản", "Không làm theo"] },
  { id: "satisfaction_score",  question: "Bạn đánh giá mức độ hài lòng tổng thể với SkinSunny như thế nào?",     type: "rating" },
  { id: "return_intention",    question: "Bạn có muốn tiếp tục sử dụng SkinSunny trong tháng tới không?",        type: "choice", options: ["Chắc chắn có", "Có thể", "Chưa quyết định", "Chắc chắn không"] },
];

const RATING_LABELS: Record<number, string> = { 1: "Kém", 2: "Không tốt", 3: "Bình thường", 4: "Tốt", 5: "Tuyệt vời" };

const FEEDBACK_CATEGORIES: FeedbackCategory[] = ["Báo lỗi", "Vấn đề thanh toán", "Góp ý tính năng", "Khác"];

const MAX_FEEDBACK_LENGTH = 500;
const MAX_IMAGES = 3;
const PAGE_GRADIENT = "linear-gradient(90deg, #FFF4F2 0%, #FFFFFF 50%, #FFB3B3 100%)";

// ─── Styles ───────────────────────────────────────────────────────────────────

const ANIMATION_STYLE = `
  @keyframes questionIn {
    0%   { opacity: 0; transform: translateY(18px) scale(0.985); filter: blur(6px); }
    100% { opacity: 1; transform: translateY(0)    scale(1);     filter: blur(0);   }
  }
  .question-enter { animation: questionIn 360ms cubic-bezier(0.16, 1, 0.3, 1) both; }

  @keyframes fadeUp {
    0%   { opacity: 0; transform: translateY(12px); }
    100% { opacity: 1; transform: translateY(0);    }
  }
  .fade-up { animation: fadeUp 300ms cubic-bezier(0.16, 1, 0.3, 1) both; }

  .page-bg {
    background-size: 200% 100%;
    transition: background-position 0.6s cubic-bezier(0.4, 0, 0.2, 1);
  }
  .page-bg.bg-survey { background-position: 0% 50%; }
  .page-bg.bg-ux     { background-position: 100% 50%; }

  @keyframes tabFadeIn {
    0%   { opacity: 0; transform: translateY(10px); }
    100% { opacity: 1; transform: translateY(0);    }
  }
  .tab-content-enter { animation: tabFadeIn 320ms cubic-bezier(0.16, 1, 0.3, 1) both; }

  @keyframes modalIn {
    0%   { opacity: 0; transform: translateY(28px) scale(0.97); }
    100% { opacity: 1; transform: translateY(0)    scale(1);    }
  }
  .modal-enter { animation: modalIn 280ms cubic-bezier(0.16, 1, 0.3, 1) both; }

  @media (prefers-reduced-motion: reduce) {
    .question-enter, .fade-up, .tab-content-enter, .modal-enter { animation: none; }
    .page-bg { transition: none; }
  }
`;

// ─── Shared style tokens ───────────────────────────────────────────────────────

const CARD_STYLE = {
  background: "rgba(255,255,255,0.86)",
  border: "1px solid rgba(0,0,0,0.06)",
  boxShadow: "0 22px 70px rgba(52,20,24,0.09)",
  backdropFilter: "blur(16px)",
} as const;

const ASIDE_STYLE = {
  background: "rgba(255,255,255,0.78)",
  border: "1px solid rgba(0,0,0,0.06)",
  boxShadow: "0 16px 46px rgba(52,20,24,0.07)",
  backdropFilter: "blur(18px)",
} as const;

const GRID_CLASS =
  "grid grid-cols-1 items-start gap-5 md:gap-7 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[300px_minmax(0,880px)]";

// ─── Shared helpers ────────────────────────────────────────────────────────────

const autoResize = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
  const el = e.currentTarget;
  el.style.height = "auto";
  el.style.height = `${el.scrollHeight}px`;
};

// ─── Module-level sub-components ──────────────────────────────────────────────

const BgBlobs = () => (
  <>
    <div className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full" style={{ background: "rgba(255,148,148,0.18)", filter: "blur(54px)" }} aria-hidden="true" />
    <div className="pointer-events-none absolute -left-24 top-[38%] h-72 w-72 rounded-full"  style={{ background: "rgba(241,209,211,0.45)", filter: "blur(56px)" }} aria-hidden="true" />
  </>
);

const STATIC_HEADER_BG = "rgba(255,255,255,0.85)";

interface StickyTopProps { activeTab: ActiveTab; onTabChange: (tab: ActiveTab) => void; }

const StickyTop = ({ activeTab, onTabChange }: StickyTopProps) => (
  <div className="sticky top-0 z-20">
    <div className="border-b" style={{ background: STATIC_HEADER_BG, borderColor: "rgba(0,0,0,0.06)", backdropFilter: "blur(18px)" }}>
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link to="/home">
          <button aria-label="Về trang chủ" className="flex h-10 w-10 items-center justify-center rounded-full text-lg font-bold transition-opacity hover:opacity-70 active:scale-95" style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)", color: "#000000" }}>
            ←
          </button>
        </Link>
        <img src={logoImage} alt="SkinSunny" className="h-9 drop-shadow-sm md:h-10" />
        <div className="w-10" aria-hidden="true" />
      </div>
    </div>

    <div className="border-b" style={{ background: STATIC_HEADER_BG, borderColor: "rgba(0,0,0,0.05)", backdropFilter: "blur(18px)" }}>
      <div className="mx-auto flex max-w-5xl justify-center px-4 py-3 sm:px-6">
        <div className="flex rounded-full p-1" role="tablist" aria-label="Chuyển mục khảo sát" style={{ background: "#ffc9c9" }}>
          {([
            { key: "survey" as ActiveTab, label: "Khảo sát da mặt" },
            { key: "ux"     as ActiveTab, label: "Trải nghiệm người dùng" },
          ]).map(({ key, label }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={isActive}
                onClick={() => onTabChange(key)}
                className="rounded-full px-5 py-2 text-sm font-semibold transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-95"
                style={isActive
                  ? { background: "#FFFFFF", color: "#FF9494", boxShadow: "0 2px 10px rgba(52,20,24,0.12)" }
                  : { background: "transparent", color: "rgba(0,0,0,0.50)" }}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  </div>
);

const ProgressSidebar = ({ steps, currentStep, answers }: { steps: SurveyQuestion[]; currentStep: number; answers: Record<string, unknown> }) => (
  <div className="rounded-[30px] p-5 md:p-6" style={ASIDE_STYLE}>
    <p className="mb-4 text-xs font-bold uppercase tracking-[0.16em]" style={{ color: "#FF9494" }}>Tiến độ</p>
    <ol className="space-y-3">
      {steps.map((q, i) => {
        const done = answers[q.id] !== undefined;
        const active = i === currentStep;
        return (
          <li key={q.id} className="flex items-start gap-3">
            <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full text-xs font-bold transition-all"
              style={{ background: done ? "#FF9494" : active ? "#FFF4F2" : "#ffc9c9", color: done ? "#fff" : active ? "#FF9494" : "rgba(0,0,0,0.40)", border: active ? "2px solid #FF9494" : "none" }}>
              {done ? "✓" : i + 1}
            </span>
            <span className="pt-0.5 text-xs leading-relaxed" style={{ color: active ? "#000" : done ? "rgba(0,0,0,0.60)" : "rgba(0,0,0,0.35)", fontWeight: active ? 600 : 400 }}>
              {q.question.length > 48 ? q.question.slice(0, 48) + "…" : q.question}
            </span>
          </li>
        );
      })}
    </ol>
  </div>
);

// Shared answer-area — used by both Tab 1 and Tab 2 wizards
const QuestionAnswerArea = ({ question, answers, onAnswer }: { question: SurveyQuestion; answers: Record<string, unknown>; onAnswer: (a: unknown) => void }) => (
  <div className="flex-1 overflow-y-auto pb-1" style={{ minHeight: 0, maxHeight: "calc(100vh - 420px)" }}>

    {question.type === "rating" && (
      <div className="flex gap-2 sm:gap-3" role="group" aria-label="Đánh giá từ 1 đến 5">
        {([1, 2, 3, 4, 5] as const).map((rating) => {
          const sel = answers[question.id] === rating;
          return (
            <button key={rating} onClick={() => onAnswer(rating)} aria-pressed={sel} aria-label={`${rating} — ${RATING_LABELS[rating]}`}
              className="flex flex-1 min-w-0 flex-col items-center gap-1.5 rounded-2xl py-3 transition-all duration-200 hover:-translate-y-0.5 active:scale-95"
              style={{ background: sel ? "#FFF4F2" : "#FFFFFF", border: sel ? "2px solid #FF9494" : "1px solid rgba(0,0,0,0.08)", boxShadow: sel ? "0 10px 24px rgba(255,148,148,0.22)" : "0 4px 12px rgba(52,20,24,0.04)" }}>
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full text-base font-bold transition-all duration-200 sm:h-11 sm:w-11 sm:text-lg"
                style={{ background: sel ? "#FF9494" : "#FFF4F2", color: sel ? "#ffffff" : "#000000", border: sel ? "none" : "1px solid #ffc9c9" }}>
                {rating}
              </div>
              <span className="w-full truncate px-0.5 text-center text-[9px] font-semibold leading-tight sm:text-[10px]" style={{ color: sel ? "#FF9494" : "rgba(0,0,0,0.50)" }}>
                {RATING_LABELS[rating]}
              </span>
            </button>
          );
        })}
      </div>
    )}

    {question.type === "choice" && question.options && (
      <div className="space-y-2.5 md:space-y-3">
        {question.options.map((option) => {
          const sel = answers[question.id] === option;
          return (
            <button key={option} onClick={() => onAnswer(option)} aria-pressed={sel}
              className="relative w-full rounded-2xl p-4 text-left font-semibold transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] md:p-5"
              style={{ border: sel ? "2px solid #FF9494" : "1px solid rgba(0,0,0,0.08)", background: sel ? "#FFF4F2" : "#FFFFFF", color: sel ? "#000000" : "rgba(0,0,0,0.78)", boxShadow: sel ? "0 10px 24px rgba(255,148,148,0.20)" : "0 4px 14px rgba(52,20,24,0.04)" }}>
              <span className="block pr-10 text-sm md:text-base">{option}</span>
              <span className="absolute right-4 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold transition-colors"
                style={{ background: sel ? "#FF9494" : "#FFF4F2", border: sel ? "none" : "1px solid #ffc9c9", color: sel ? "#ffffff" : "transparent" }}
                aria-hidden="true">
                {sel ? "✓" : ""}
              </span>
            </button>
          );
        })}
      </div>
    )}

    {question.type === "text" && (
      <textarea
        value={(answers[question.id] as string) || ""}
        onChange={(e) => onAnswer(e.target.value)}
        onInput={autoResize}
        placeholder="Nhập ghi chú của bạn (không bắt buộc)..."
        rows={4}
        className="w-full resize-none rounded-3xl p-5 text-base transition-colors md:p-6 md:text-lg"
        style={{ minHeight: "120px", background: "#FFFFFF", border: "1.5px solid rgba(0,0,0,0.10)", outline: "none", color: "#000000", boxShadow: "0 8px 24px rgba(52,20,24,0.05)" }}
        onFocus={(e) => (e.target.style.borderColor = "#FF9494")}
        onBlur={(e) => (e.target.style.borderColor = "rgba(0,0,0,0.10)")}
      />
    )}
  </div>
);

// Shared progress bar block
const WizardProgress = ({ step, total, progress }: { step: number; total: number; progress: number }) => (
  <div className="mb-5 md:mb-8">
    <div className="mb-4 flex items-center justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] md:text-sm" style={{ color: "#FF9494" }}>
          Bước {step + 1} / {total}
        </p>
        <p className="mt-1.5 text-sm md:text-base" style={{ color: "rgba(0,0,0,0.52)" }}>
          Còn {total - step - 1} câu hỏi
        </p>
      </div>
      <span className="rounded-full px-4 py-2 text-sm font-bold" style={{ color: "#000000", background: "#FFF4F2", border: "1px solid #ffc9c9" }}>
        {Math.round(progress)}%
      </span>
    </div>
    <div style={{ height: "10px", background: "#ffc9c9", borderRadius: "9999px", overflow: "hidden" }}>
      <div style={{ height: "100%", background: "linear-gradient(90deg, #FF9494 0%, #ffc9c9 100%)", borderRadius: "9999px", width: `${progress}%`, transition: "width 500ms ease-out" }} />
    </div>
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────

export function SurveyPage() {
  // ── Shared
  const [activeTab, setActiveTab] = useState<ActiveTab>("survey");

  // ── Tab 1: Skin Survey
  const [skinStep, setSkinStep]         = useState(0);
  const [skinAnswers, setSkinAnswers]   = useState<Record<string, unknown>>({});
  const [skinSubmitted, setSkinSubmitted] = useState(false);
  const [skinSubmitting, setSkinSubmitting] = useState(false);
  const [aiAnalysis, setAiAnalysis]     = useState("");

  // ── Tab 2: UX Survey
  const [uxStep, setUxStep]             = useState(0);
  const [uxAnswers, setUxAnswers]       = useState<Record<string, unknown>>({});
  const [uxSubmitted, setUxSubmitted]   = useState(false);
  const [uxSubmitting, setUxSubmitting] = useState(false);

  // ── Feedback FAB & Modal
  const [fabOpen, setFabOpen]           = useState(false);
  const [fbCategory, setFbCategory]     = useState<FeedbackCategory | "">("");
  const [fbText, setFbText]             = useState("");
  const [fbImages, setFbImages]         = useState<FeedbackImage[]>([]);
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dropdownRef  = useRef<HTMLDivElement>(null);

  // ── Tab 1 handlers ────────────────────────────────────────────────────────
  const skinQ        = SURVEY_QUESTIONS[skinStep];
  const skinProgress = ((skinStep + 1) / SURVEY_QUESTIONS.length) * 100;

  const handleSkinAnswer = (answer: unknown) =>
    setSkinAnswers((prev: Record<string, unknown>) => ({ ...prev, [skinQ.id]: answer }));

  const handleSkinNext = () => {
    if (skinStep < SURVEY_QUESTIONS.length - 1) setSkinStep((s: number) => s + 1);
    else handleSkinSubmit();
  };
  const handleSkinBack = () => { if (skinStep > 0) setSkinStep((s: number) => s - 1); };

  const handleSkinSubmit = async () => {
    setSkinSubmitting(true);
    try {
      const { data } = await apiClient.post<SurveyResponse>("/surveys", { answers: skinAnswers });
      setAiAnalysis(data.ai_tip ?? "");
      setSkinSubmitted(true);
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Lỗi gửi khảo sát"));
    } finally {
      setSkinSubmitting(false);
    }
  };

  // ── Tab 2 handlers ────────────────────────────────────────────────────────
  const uxQ        = UX_QUESTIONS[uxStep];
  const uxProgress = ((uxStep + 1) / UX_QUESTIONS.length) * 100;

  const handleUxAnswer = (answer: unknown) =>
    setUxAnswers((prev: Record<string, unknown>) => ({ ...prev, [uxQ.id]: answer }));

  const handleUxNext = () => {
    if (uxStep < UX_QUESTIONS.length - 1) setUxStep((s: number) => s + 1);
    else handleUxSubmit();
  };
  const handleUxBack = () => { if (uxStep > 0) setUxStep((s: number) => s - 1); };

  const handleUxSubmit = async () => {
    setUxSubmitting(true);
    try {
      await apiClient.post("/surveys", { answers: uxAnswers });
      setUxSubmitted(true);
      toast.success("Đánh giá của bạn đã được ghi nhận!");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Chưa gửi được đánh giá. Vui lòng thử lại."));
    } finally {
      setUxSubmitting(false);
    }
  };

  // ── Feedback handlers ─────────────────────────────────────────────────────
  const handleImageUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files ?? []);
      const remaining = MAX_IMAGES - fbImages.length;
      files.slice(0, remaining).forEach((file) => {
        const reader = new FileReader();
        reader.onload = (ev) =>
          setFbImages((prev: FeedbackImage[]) => [...prev, { file, preview: ev.target?.result as string }]);
        reader.readAsDataURL(file);
      });
      if (fileInputRef.current) fileInputRef.current.value = "";
    },
    [fbImages.length],
  );

  const removeImage = (index: number) =>
    setFbImages((prev: FeedbackImage[]) => prev.filter((_: FeedbackImage, i: number) => i !== index));

  // Click-outside closes dropdown
  useEffect(() => {
    if (!isDropdownOpen) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node))
        setIsDropdownOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isDropdownOpen]);

  // Escape closes modal
  useEffect(() => {
    if (!fabOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") setFabOpen(false); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [fabOpen]);

  // Lock body scroll when modal open
  useEffect(() => {
    document.body.style.overflow = fabOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [fabOpen]);

  const handleFeedbackSubmit = async () => {
    if (!fbCategory || !fbText.trim() || fbSubmitting) return;
    setFbSubmitting(true);
    const form = new FormData();
    form.append("category", fbCategory);
    form.append("message", fbText.trim());
    fbImages.forEach((image) => form.append("images", image.file));
    try {
      await apiClient.post("/feedback", form);
      setFabOpen(false);
      setFbCategory("");
      setFbText("");
      setFbImages([]);
      toast.success("Góp ý của bạn đã được gửi!");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Chưa gửi được góp ý. Vui lòng thử lại."));
    } finally {
      setFbSubmitting(false);
    }
  };

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div
      className={`page-bg relative min-h-screen overflow-hidden overflow-x-hidden ${activeTab === "survey" ? "bg-survey" : "bg-ux"}`}
      style={{ backgroundImage: PAGE_GRADIENT, paddingBottom: "calc(5rem + env(safe-area-inset-bottom, 0px))" }}
    >
      <style>{ANIMATION_STYLE}</style>
      <BgBlobs />
      <StickyTop activeTab={activeTab} onTabChange={setActiveTab} />

      <main className="relative mx-auto max-w-5xl px-4 py-4 sm:px-6 md:py-7">

        {/* ══════════ TAB 1: KHẢO SÁT DA MẶT ══════════ */}
        {activeTab === "survey" && (
          <div key="survey" className="tab-content-enter">
            {skinSubmitted ? (
              /* ── Success ── */
              <div className={`${GRID_CLASS} fade-up`}>
                <Card className="rounded-[32px] p-6 text-center md:p-8"
                  style={{ background: "rgba(255,255,255,0.88)", border: "1px solid rgba(0,0,0,0.06)", boxShadow: "0 20px 60px rgba(52,20,24,0.08)", backdropFilter: "blur(16px)" }}>
                  <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full text-3xl font-bold"
                    style={{ background: "#FFF4F2", border: "2px solid #FF9494", color: "#FF9494" }} aria-hidden="true">✓</div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em]" style={{ color: "#FF9494" }}>Đã gửi khảo sát</p>
                  <h2 className="mb-3 text-2xl font-bold md:text-3xl" style={{ color: "#000000", letterSpacing: "-0.02em" }}>Hoàn thành khảo sát!</h2>
                  <p className="mx-auto max-w-md text-sm leading-relaxed md:text-base" style={{ color: "rgba(0,0,0,0.60)" }}>
                    AI đang phân tích câu trả lời của bạn để cập nhật gợi ý chăm sóc da phù hợp hơn.
                  </p>
                </Card>

                <div className="space-y-6">
                  {aiAnalysis && (
                    <Card className="rounded-[28px] p-5 md:p-7"
                      style={{ background: "rgba(255,255,255,0.92)", border: "1px solid rgba(0,0,0,0.06)", boxShadow: "0 16px 44px rgba(52,20,24,0.07)", backdropFilter: "blur(16px)" }}>
                      <div className="mb-4 flex items-start gap-4">
                        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl text-sm font-bold"
                          style={{ background: "#FFF4F2", border: "1px solid #ffc9c9", color: "#FF9494" }} aria-hidden="true">AI</div>
                        <div>
                          <h3 className="mb-1 text-lg font-bold md:text-xl" style={{ color: "#000000" }}>Phân tích AI</h3>
                          <p className="text-sm" style={{ color: "rgba(0,0,0,0.55)" }}>Dựa trên câu trả lời của bạn</p>
                        </div>
                      </div>
                      <div className="rounded-2xl p-5 md:p-6" style={{ background: "#FFF4F2", border: "1px solid rgba(0,0,0,0.06)" }}>
                        <p className="text-sm leading-relaxed md:text-base" style={{ color: "#000000" }}>{aiAnalysis}</p>
                      </div>
                    </Card>
                  )}

                  <Card className="rounded-[28px] p-5 md:p-7"
                    style={{ background: "rgba(255,255,255,0.92)", border: "1px solid rgba(0,0,0,0.06)", boxShadow: "0 16px 44px rgba(52,20,24,0.07)", backdropFilter: "blur(16px)" }}>
                    <h3 className="mb-5 font-bold" style={{ color: "#000000" }}>Tóm tắt khảo sát</h3>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {[
                        { label: "Mức độ hài lòng", value: `${skinAnswers.satisfaction ?? 0}/5 — ${RATING_LABELS[(skinAnswers.satisfaction as number) ?? 0] ?? ""}` },
                        { label: "Tuân thủ liệu trình", value: `${skinAnswers.routine_follow ?? 0}/5 — ${RATING_LABELS[(skinAnswers.routine_follow as number) ?? 0] ?? ""}` },
                        { label: "Vấn đề chính", value: (skinAnswers.skin_concern as string) || "N/A" },
                        { label: "Cải thiện", value: (skinAnswers.improvement as string) || "N/A" },
                      ].map((item) => (
                        <div key={item.label} className="rounded-2xl p-4" style={{ background: "#FFF4F2", border: "1px solid rgba(0,0,0,0.05)" }}>
                          <p className="mb-1.5 text-xs font-medium" style={{ color: "rgba(0,0,0,0.50)" }}>{item.label}</p>
                          <p className="text-sm font-bold md:text-base" style={{ color: "#000000" }}>{item.value}</p>
                        </div>
                      ))}
                    </div>
                  </Card>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Link to="/product-analysis">
                      <Button className="h-14 w-full rounded-2xl text-base font-bold" style={{ background: "#FF9494", color: "#000000", boxShadow: "0 10px 24px rgba(255,148,148,0.26)" }}>
                        Xem phân tích chi tiết
                      </Button>
                    </Link>
                    <Link to="/home">
                      <Button variant="outline" className="h-14 w-full rounded-2xl text-base font-semibold" style={{ background: "#FFFFFF", borderColor: "rgba(0,0,0,0.10)" }}>
                        Về trang chủ
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              /* ── Wizard ── */
              <div className={GRID_CLASS}>
                <aside className="hidden lg:sticky lg:top-[130px] lg:block space-y-5">
                  {skinStep === 0 ? (
                    <div className="rounded-[30px] p-5 md:p-6" style={ASIDE_STYLE}>
                      <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em]" style={{ color: "#FF9494" }}>Khảo sát tuần này</p>
                      <h2 className="mb-4 text-2xl font-bold leading-tight md:text-3xl" style={{ color: "#000000", letterSpacing: "-0.025em" }}>Cập nhật tình trạng da của bạn</h2>
                      <p className="text-sm leading-relaxed md:text-base" style={{ color: "rgba(0,0,0,0.58)" }}>
                        Mỗi câu trả lời giúp AI hiểu rõ hơn về da, routine và phản ứng sản phẩm của bạn.
                      </p>
                    </div>
                  ) : (
                    <ProgressSidebar steps={SURVEY_QUESTIONS} currentStep={skinStep} answers={skinAnswers} />
                  )}
                </aside>

                <div>
                  <div className="lg:hidden">
                    <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em]" style={{ color: "#FF9494" }}>Khảo sát tuần này</p>
                    <h2 className="mb-5 text-2xl font-bold md:text-3xl" style={{ color: "#000000", letterSpacing: "-0.02em" }}>Cập nhật tình trạng da của bạn</h2>
                  </div>

                  <section key={skinQ.id} className="question-enter flex min-h-[420px] flex-col rounded-[34px] p-5 sm:p-6 md:min-h-[440px] md:p-8" style={CARD_STYLE}>
                    <WizardProgress step={skinStep} total={SURVEY_QUESTIONS.length} progress={skinProgress} />
                    <h3 className="mb-5 text-xl font-bold leading-snug md:mb-7 md:text-2xl xl:text-[28px]" style={{ color: "#000000", letterSpacing: "-0.02em" }}>
                      {skinQ.question}
                    </h3>
                    <QuestionAnswerArea question={skinQ} answers={skinAnswers} onAnswer={handleSkinAnswer} />
                    <div className="mt-7 flex flex-col gap-4 sm:flex-row-reverse md:mt-9">
                      <Button onClick={handleSkinNext}
                        disabled={(!skinAnswers[skinQ.id] && skinQ.type !== "text") || skinSubmitting}
                        className="h-14 flex-1 rounded-2xl text-base font-bold transition-transform active:scale-[0.98] disabled:opacity-50"
                        style={{ background: "#FF9494", color: "#000000", boxShadow: "0 10px 24px rgba(255,148,148,0.28)" }}>
                        {skinSubmitting ? "Đang gửi..." : skinStep === SURVEY_QUESTIONS.length - 1 ? "Hoàn thành" : "Tiếp theo"}
                      </Button>
                      {skinStep > 0 && (
                        <Button onClick={handleSkinBack} variant="outline"
                          className="h-14 flex-1 rounded-2xl text-base font-semibold transition-transform active:scale-[0.98]"
                          style={{ background: "transparent", borderColor: "rgba(0,0,0,0.14)", color: "rgba(0,0,0,0.70)" }}>
                          Quay lại
                        </Button>
                      )}
                    </div>
                  </section>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════ TAB 2: TRẢI NGHIỆM NGƯỜI DÙNG ══════════ */}
        {activeTab === "ux" && (
          <div key="ux" className="tab-content-enter">
            {uxSubmitted ? (
              /* ── UX Success ── */
              <div className="fade-up flex min-h-[440px] flex-col items-center justify-center rounded-[34px] p-8 text-center" style={CARD_STYLE}>
                <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full text-3xl font-bold"
                  style={{ background: "#FFF4F2", border: "2px solid #FF9494", color: "#FF9494" }} aria-hidden="true">✓</div>
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em]" style={{ color: "#FF9494" }}>Đánh giá hoàn thành</p>
                <h2 className="mb-3 text-2xl font-bold md:text-3xl" style={{ color: "#000000", letterSpacing: "-0.02em" }}>
                  Cảm ơn bạn đã đánh giá trải nghiệm!
                </h2>
                <p className="mx-auto mb-8 max-w-sm text-sm leading-relaxed md:text-base" style={{ color: "rgba(0,0,0,0.60)" }}>
                  Phản hồi của bạn giúp chúng tôi không ngừng cải thiện SkinSunny để mang lại trải nghiệm tốt hơn.
                </p>
                <div className="flex gap-4">
                  <Button onClick={() => { setUxSubmitted(false); setUxStep(0); setUxAnswers({}); }} variant="outline"
                    className="h-12 rounded-2xl px-6 text-sm font-semibold" style={{ borderColor: "rgba(0,0,0,0.12)" }}>
                    Làm lại khảo sát
                  </Button>
                  <Link to="/home">
                    <Button className="h-12 rounded-2xl px-6 text-sm font-bold" style={{ background: "#FF9494", color: "#000000" }}>
                      Về trang chủ
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              /* ── UX Wizard ── */
              <div className={GRID_CLASS}>
                <aside className="hidden lg:sticky lg:top-[130px] lg:block space-y-5">
                  {uxStep === 0 ? (
                    <div className="rounded-[30px] p-5 md:p-6" style={ASIDE_STYLE}>
                      <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.16em]" style={{ color: "#FF9494" }}>Đánh giá ứng dụng</p>
                      <h2 className="mb-4 text-2xl font-bold leading-tight md:text-3xl" style={{ color: "#000000", letterSpacing: "-0.025em" }}>Chia sẻ trải nghiệm của bạn</h2>
                      <p className="text-sm leading-relaxed md:text-base" style={{ color: "rgba(0,0,0,0.58)" }}>
                        6 câu hỏi ngắn giúp chúng tôi hiểu bạn đang dùng SkinSunny như thế nào và cải thiện tốt hơn.
                      </p>
                    </div>
                  ) : (
                    <ProgressSidebar steps={UX_QUESTIONS} currentStep={uxStep} answers={uxAnswers} />
                  )}
                </aside>

                <div>
                  <div className="lg:hidden">
                    <p className="mb-1 text-xs font-bold uppercase tracking-[0.16em]" style={{ color: "#FF9494" }}>Đánh giá ứng dụng</p>
                    <h2 className="mb-5 text-2xl font-bold md:text-3xl" style={{ color: "#000000", letterSpacing: "-0.02em" }}>Chia sẻ trải nghiệm của bạn</h2>
                  </div>

                  <section key={uxQ.id} className="question-enter flex min-h-[420px] flex-col rounded-[34px] p-5 sm:p-6 md:min-h-[440px] md:p-8" style={CARD_STYLE}>
                    <WizardProgress step={uxStep} total={UX_QUESTIONS.length} progress={uxProgress} />
                    <h3 className="mb-5 text-xl font-bold leading-snug md:mb-7 md:text-2xl xl:text-[28px]" style={{ color: "#000000", letterSpacing: "-0.02em" }}>
                      {uxQ.question}
                    </h3>
                    <QuestionAnswerArea question={uxQ} answers={uxAnswers} onAnswer={handleUxAnswer} />
                    <div className="mt-7 flex flex-col gap-4 sm:flex-row-reverse md:mt-9">
                      <Button onClick={handleUxNext}
                        disabled={(!uxAnswers[uxQ.id] && uxQ.type !== "text") || uxSubmitting}
                        className="h-14 flex-1 rounded-2xl text-base font-bold transition-transform active:scale-[0.98] disabled:opacity-50"
                        style={{ background: "#FF9494", color: "#000000", boxShadow: "0 10px 24px rgba(255,148,148,0.28)" }}>
                        {uxSubmitting ? "Đang gửi..." : uxStep === UX_QUESTIONS.length - 1 ? "Hoàn thành" : "Tiếp theo"}
                      </Button>
                      {uxStep > 0 && (
                        <Button onClick={handleUxBack} variant="outline"
                          className="h-14 flex-1 rounded-2xl text-base font-semibold transition-transform active:scale-[0.98]"
                          style={{ background: "transparent", borderColor: "rgba(0,0,0,0.14)", color: "rgba(0,0,0,0.70)" }}>
                          Quay lại
                        </Button>
                      )}
                    </div>
                  </section>
                </div>
              </div>
            )}
          </div>
        )}

      </main>

      {/* ══════════ FAB — chỉ hiện ở Tab 2, ẩn sau khi submit ══════════ */}
      {activeTab === "ux" && !uxSubmitted && (
        <button
          onClick={() => setFabOpen(true)}
          aria-label="Mở form góp ý"
          style={{
            position: "fixed", bottom: "24px", right: "24px", zIndex: 90,
            background: "#1A1A1A", color: "#FFFFFF",
            borderRadius: "999px", padding: "14px 22px",
            fontSize: "14px", fontWeight: 700, letterSpacing: "-0.01em",
            boxShadow: "0 8px 28px rgba(0,0,0,0.32)",
            border: "none", cursor: "pointer",
            transition: "transform 0.15s ease, box-shadow 0.15s ease",
          }}
          onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.boxShadow = "0 14px 36px rgba(0,0,0,0.42)"; }}
          onMouseLeave={(e) => { e.currentTarget.style.transform = "translateY(0)"; e.currentTarget.style.boxShadow = "0 8px 28px rgba(0,0,0,0.32)"; }}
        >
          Góp ý
        </button>
      )}

      {/* ══════════ FEEDBACK MODAL ══════════ */}
      {fabOpen && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center"
          style={{ background: "rgba(0,0,0,0.42)", backdropFilter: "blur(4px)" }}
          onClick={() => setFabOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Báo lỗi & Góp ý"
        >
          <div
            className="modal-enter w-full overflow-y-auto rounded-t-[32px] sm:max-w-lg sm:rounded-[32px]"
            style={{ background: "#FFFFFF", boxShadow: "0 32px 80px rgba(0,0,0,0.28)", maxHeight: "90vh" }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between p-6 pb-0">
              <div>
                <p className="mb-0.5 text-xs font-bold uppercase tracking-[0.16em]" style={{ color: "#FF9494" }}>Báo lỗi & Góp ý</p>
                <h2 className="text-xl font-bold" style={{ color: "#000000", letterSpacing: "-0.02em" }}>Bạn muốn nói gì?</h2>
              </div>
              <button
                onClick={() => setFabOpen(false)}
                aria-label="Đóng"
                className="flex h-9 w-9 items-center justify-center rounded-full transition-opacity hover:opacity-70 active:scale-90"
                style={{ background: "#FFF4F2", border: "1px solid rgba(0,0,0,0.08)", color: "#000000", fontSize: "16px", fontWeight: 700, cursor: "pointer" }}
              >
                ✕
              </button>
            </div>

            <div className="space-y-5 p-6">
              {/* Category dropdown */}
              <div>
                <label id="modal-cat-label" className="mb-2 block text-sm font-bold" style={{ color: "#000000" }}>
                  Phân loại <span style={{ color: "#FF9494" }}>*</span>
                </label>
                <div ref={dropdownRef} className="relative">
                  <button
                    type="button"
                    role="combobox"
                    aria-haspopup="listbox"
                    aria-expanded={isDropdownOpen}
                    aria-labelledby="modal-cat-label"
                    onClick={() => setIsDropdownOpen((o: boolean) => !o)}
                    className="flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left text-sm font-semibold"
                    style={{
                      background: "#FFFFFF",
                      border: isDropdownOpen ? "1.5px solid #FF9494" : "1.5px solid rgba(0,0,0,0.10)",
                      color: fbCategory ? "#000000" : "rgba(0,0,0,0.40)",
                      outline: "none", cursor: "pointer",
                      boxShadow: "0 4px 12px rgba(52,20,24,0.04)",
                    }}
                  >
                    <span>{fbCategory || "Chọn loại góp ý..."}</span>
                    <span aria-hidden="true" className="ml-3 text-xs" style={{ color: "#FF9494", display: "inline-block", transform: isDropdownOpen ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }}>
                      ▼
                    </span>
                  </button>

                  {isDropdownOpen && (
                    <ul
                      role="listbox"
                      aria-labelledby="modal-cat-label"
                      className="fade-up absolute left-0 right-0 top-[calc(100%+6px)] z-10 overflow-hidden rounded-2xl"
                      style={{ background: "#FFFFFF", border: "1.5px solid rgba(0,0,0,0.10)", boxShadow: "0 16px 40px rgba(52,20,24,0.14)" }}
                    >
                      {FEEDBACK_CATEGORIES.map((cat) => {
                        const sel = fbCategory === cat;
                        return (
                          <li key={cat} role="option" aria-selected={sel}>
                            <button
                              type="button"
                              onClick={() => { setFbCategory(cat); setIsDropdownOpen(false); }}
                              className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold"
                              style={{ background: sel ? "#FFF4F2" : "#FFFFFF", color: sel ? "#FF9494" : "#000000" }}
                              onMouseEnter={(e) => { if (!sel) e.currentTarget.style.background = "#FFF4F2"; }}
                              onMouseLeave={(e) => { if (!sel) e.currentTarget.style.background = "#FFFFFF"; }}
                            >
                              <span>{cat}</span>
                              {sel && <span aria-hidden="true">✓</span>}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </div>

              {/* Textarea */}
              <div>
                <label htmlFor="modal-fb-text" className="mb-2 block text-sm font-bold" style={{ color: "#000000" }}>
                  Mô tả chi tiết <span style={{ color: "#FF9494" }}>*</span>
                </label>
                <div className="relative">
                  <textarea
                    id="modal-fb-text"
                    value={fbText}
                    onChange={(e) => setFbText(e.target.value.slice(0, MAX_FEEDBACK_LENGTH))}
                    onInput={autoResize}
                    placeholder="Mô tả chi tiết vấn đề hoặc góp ý của bạn..."
                    rows={4}
                    aria-required="true"
                    aria-describedby="modal-fb-counter"
                    className="w-full resize-none rounded-2xl p-4 text-sm transition-colors"
                    style={{ minHeight: "110px", background: "#FFFFFF", border: "1.5px solid rgba(0,0,0,0.10)", outline: "none", color: "#000000", boxShadow: "0 4px 14px rgba(52,20,24,0.05)", paddingBottom: "2.2rem" }}
                    onFocus={(e) => (e.target.style.borderColor = "#FF9494")}
                    onBlur={(e) => (e.target.style.borderColor = "rgba(0,0,0,0.10)")}
                  />
                  <span id="modal-fb-counter" className="absolute bottom-3 right-3 text-xs" aria-live="polite"
                    style={{ color: fbText.length >= MAX_FEEDBACK_LENGTH ? "#FF9494" : "rgba(0,0,0,0.38)" }}>
                    {fbText.length}/{MAX_FEEDBACK_LENGTH}
                  </span>
                </div>
              </div>

              {/* Image uploader */}
              <div>
                <p className="mb-2 text-sm font-bold" style={{ color: "#000000" }}>
                  Đính kèm ảnh <span className="font-normal" style={{ color: "rgba(0,0,0,0.45)" }}>(không bắt buộc)</span>
                </p>
                <input ref={fileInputRef} type="file" multiple accept="image/*" className="sr-only" aria-label="Tải ảnh lên" onChange={handleImageUpload} />
                {fbImages.length < MAX_IMAGES && (
                  <button type="button" onClick={() => fileInputRef.current?.click()}
                    className="w-full rounded-2xl py-6 text-center transition-opacity hover:opacity-80 active:scale-[0.99]"
                    style={{ border: "2px dashed #ffc9c9", background: "#FFF4F2" }}>
                    <p className="text-sm font-bold" style={{ color: "#FF9494" }}>Nhấn để tải ảnh lên</p>
                    <p className="mt-1 text-xs" style={{ color: "rgba(0,0,0,0.45)" }}>Tối đa {MAX_IMAGES} ảnh</p>
                  </button>
                )}
                {fbImages.length > 0 && (
                  <div className="mt-3 grid grid-cols-3 gap-3">
                    {fbImages.map((img: FeedbackImage, i: number) => (
                      <div key={i} className="relative overflow-hidden rounded-xl" style={{ aspectRatio: "1 / 1" }}>
                        <img src={img.preview} alt={`Ảnh đính kèm ${i + 1}`} className="h-full w-full object-cover" />
                        <button type="button" onClick={() => removeImage(i)} aria-label={`Xóa ảnh ${i + 1}`}
                          className="absolute right-1.5 top-1.5 flex items-center justify-center rounded-full transition-opacity hover:opacity-80 active:scale-90"
                          style={{ background: "rgba(255,255,255,0.95)", color: "#FF9494", boxShadow: "0 2px 8px rgba(0,0,0,0.14)", width: "32px", height: "32px", minWidth: "32px", minHeight: "32px", cursor: "pointer" }}>
                          <svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                            <path d="M1 1L13 13M13 1L1 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Submit */}
              <Button type="button" onClick={handleFeedbackSubmit}
                disabled={!fbCategory || !fbText.trim() || fbSubmitting}
                aria-busy={fbSubmitting}
                className="h-14 w-full rounded-2xl text-base font-bold transition-all active:scale-[0.98] disabled:opacity-50"
                style={{ background: fbCategory && fbText.trim() ? "#FF9494" : "#ffc9c9", color: "#000000", boxShadow: fbCategory && fbText.trim() ? "0 10px 24px rgba(255,148,148,0.28)" : "none" }}>
                {fbSubmitting ? "Đang gửi..." : "Gửi góp ý"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
