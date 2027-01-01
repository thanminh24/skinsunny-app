import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router";
import { ArrowLeft, Sparkles, Info, Zap, Shield, AlertTriangle, ChevronDown, ChevronUp } from "lucide-react";
import { findIngredient } from "../../data/ingredients";

/* ─── Shared style tokens ─────────────────────────────────── */
const GLASS_CARD: React.CSSProperties = {
  background: "rgba(255,255,255,0.70)",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
  border: "1px solid rgba(255,255,255,0.80)",
  boxShadow: "0 10px 40px rgba(52,20,24,0.06)",
};

const STICKY_HEADER: React.CSSProperties = {
  background: "rgba(255,255,255,0.85)",
  backdropFilter: "blur(18px)",
  WebkitBackdropFilter: "blur(18px)",
  borderColor: "rgba(255,200,200,0.18)",
};

/* ─── Risk palette ────────────────────────────────────────── */
function riskPalette(risk: string | undefined) {
  if (risk === "low") return { bg: "rgba(34,197,94,0.12)", color: "#15803d", label: "Rủi ro thấp" };
  if (risk === "medium") return { bg: "rgba(234,179,8,0.12)", color: "#a16207", label: "Rủi ro trung bình" };
  if (risk === "high") return { bg: "rgba(239,68,68,0.12)", color: "#dc2626", label: "Rủi ro cao" };
  return { bg: "rgba(0,0,0,0.06)", color: "rgba(0,0,0,0.50)", label: "Chưa phân loại" };
}

/* ─── Function-tag badge palette ─────────────────────────── */
function fnTagStyle(fn: string): React.CSSProperties {
  const map: Record<string, React.CSSProperties> = {
    moisturizer: { background: "rgba(99,179,237,0.15)", color: "#1d4ed8" },
    humectant: { background: "rgba(99,179,237,0.15)", color: "#1d4ed8" },
    antioxidant: { background: "rgba(251,146,60,0.15)", color: "#c2410c" },
    exfoliant: { background: "rgba(167,139,250,0.15)", color: "#7c3aed" },
    active: { background: "rgba(255,148,148,0.15)", color: "#be123c" },
    preservative: { background: "rgba(0,0,0,0.07)", color: "rgba(0,0,0,0.55)" },
    emollient: { background: "rgba(250,204,21,0.15)", color: "#a16207" },
    surfactant: { background: "rgba(52,211,153,0.15)", color: "#065f46" },
  };
  const lower = fn.toLowerCase();
  for (const key of Object.keys(map)) {
    if (lower.includes(key)) return map[key];
  }
  return { background: "rgba(255,148,148,0.12)", color: "#9f1239" };
}

/* ─── SVG circular score gauge ────────────────────────────── */
function ScoreGauge({
  label,
  value,
  max = 10,
  lowIsBetter = false,
}: {
  label: string;
  value: number | null | undefined;
  max?: number;
  lowIsBetter?: boolean;
}) {
  const pct = value != null ? Math.min(100, (value / max) * 100) : 0;
  const safeVal = value ?? 0;
  const color = lowIsBetter
    ? safeVal <= max * 0.3 ? "#22c55e" : safeVal <= max * 0.6 ? "#f59e0b" : "#ef4444"
    : safeVal >= max * 0.7 ? "#22c55e" : safeVal >= max * 0.4 ? "#f59e0b" : "#ef4444";

  const r = 36;
  const circumference = 2 * Math.PI * r;
  const strokeDash = (pct / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div className="relative w-[88px] h-[88px]">
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full"
          style={{ transform: "rotate(-90deg)" }}
        >
          {/* Track ring */}
          <circle
            cx="50" cy="50" r={r}
            fill="none"
            stroke={color}
            strokeWidth="9"
            strokeOpacity="0.15"
          />
          {/* Progress arc */}
          {value != null && (
            <circle
              cx="50" cy="50" r={r}
              fill="none"
              stroke={color}
              strokeWidth="9"
              strokeLinecap="round"
              strokeDasharray={`${strokeDash} ${circumference}`}
              strokeDashoffset="0"
              style={{ transition: "stroke-dasharray 0.7s ease" }}
            />
          )}
        </svg>
        {/* Centered value label */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span
            className="text-lg font-black leading-none"
            style={{ color: value != null ? color : "rgba(0,0,0,0.30)" }}
          >
            {value ?? "—"}
          </span>
          <span className="text-[10px] font-semibold" style={{ color: "rgba(0,0,0,0.35)" }}>
            /{max}
          </span>
        </div>
      </div>
      <span
        className="text-xs font-semibold text-center leading-tight"
        style={{ color: "rgba(0,0,0,0.55)" }}
      >
        {label}
      </span>
    </div>
  );
}

/* ─── Ingredient list row ─────────────────────────────────── */
function IngredientRow({ ing, idx, isActive }: { ing: any; idx: number; isActive: boolean }) {
  return (
    <div
      className="flex items-center justify-between py-2 px-3 rounded-xl transition-colors hover:bg-[#FFF4F2]"
      style={{ background: isActive ? "rgba(255,148,148,0.08)" : "transparent" }}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-xs w-6 text-right flex-shrink-0" style={{ color: "rgba(0,0,0,0.35)" }}>
          {idx + 1}.
        </span>
        <span
          className="text-sm truncate"
          style={{
            fontWeight: isActive ? 600 : 400,
            color: isActive ? "#FF9494" : "rgba(0,0,0,0.70)",
          }}
        >
          {ing.name}
        </span>
      </div>
      <div className="flex items-center gap-1.5 flex-shrink-0 ml-2">
        {isActive && (
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
            style={{ background: "rgba(255,148,148,0.15)", color: "#be123c" }}
          >
            Hoạt chất
          </span>
        )}
        {/* Flag ingredients with no lookup data */}
        {!ing.data && (
          <span
            className="text-[10px] px-2 py-0.5 rounded-full font-semibold"
            style={{ background: "rgba(0,0,0,0.06)", color: "rgba(0,0,0,0.45)" }}
          >
            Chưa có dữ liệu
          </span>
        )}
      </div>
    </div>
  );
}

/* ─── Main page ───────────────────────────────────────────── */
export function IngredientDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState<any>(null);
  const [analyzedIngredients, setAnalyzedIngredients] = useState<any[]>([]);
  const [showAllIngredients, setShowAllIngredients] = useState(false);
  const [showScrollTop, setShowScrollTop] = useState(false);

  useEffect(() => {
    const products = JSON.parse(localStorage.getItem("scannedProducts") || "[]");
    const found = products.find((p: any) => p.id === id);
    if (found) {
      setProduct(found);
      const ingredientList = found.ingredients.split(",").map((i: string) => i.trim());
      const analyzed = ingredientList.map((name: string) => {
        const data = findIngredient(name);
        return { name, data, isActive: data?.category === "active" };
      });
      setAnalyzedIngredients(analyzed);
    }
  }, [id]);

  /* Scroll-to-top FAB visibility (mobile only) */
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 300);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!product) {
    return (
      <div
        className="min-h-dvh flex items-center justify-center"
        style={{ background: "linear-gradient(160deg, #ffb8b8 0%, #ffd4d4 30%, #FFF4F2 100%)" }}
      >
        <div
          className="w-10 h-10 rounded-full border-4 animate-spin"
          style={{ borderColor: "#FF9494", borderTopColor: "transparent" }}
        />
      </div>
    );
  }

  const activeIngredients = analyzedIngredients.filter((i) => i.isActive);
  const displayedIngredients = showAllIngredients
    ? analyzedIngredients
    : analyzedIngredients.slice(0, 10);

  /* 1-indexed positions of active ingredients hidden beyond the first-10 fold */
  const hiddenActivePositions = analyzedIngredients
    .slice(10)
    .map((ing: any, i: number) => ({ ...ing, pos: i + 11 }))
    .filter((ing: any) => ing.isActive)
    .map((ing: any) => ing.pos as number);

  /* Risk buckets — only rendered when count > 0 */
  const riskBuckets = [
    {
      label: "Rủi ro thấp",
      count: activeIngredients.filter((i: any) => i.data?.sensitivityRisk === "low").length,
      color: "#15803d",
      bg: "rgba(34,197,94,0.10)",
      icon: <Shield className="w-4 h-4" style={{ color: "#15803d" }} />,
    },
    {
      label: "Rủi ro TB",
      count: activeIngredients.filter((i: any) => i.data?.sensitivityRisk === "medium").length,
      color: "#a16207",
      bg: "rgba(234,179,8,0.10)",
      icon: <AlertTriangle className="w-4 h-4" style={{ color: "#a16207" }} />,
    },
    {
      label: "Rủi ro cao",
      count: activeIngredients.filter((i: any) => i.data?.sensitivityRisk === "high").length,
      color: "#dc2626",
      bg: "rgba(239,68,68,0.10)",
      icon: <Zap className="w-4 h-4" style={{ color: "#dc2626" }} />,
    },
  ].filter((b) => b.count > 0);

  /* Full ingredient list — rendered in both columns, visibility toggled per breakpoint */
  const fullIngredientList = (
    <div
      className="rounded-[24px] sm:rounded-[32px] p-4 sm:p-6 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(255,148,148,0.12)] transition-all duration-300"
      style={GLASS_CARD}
    >
      <p className="font-black mb-4 flex items-center gap-2" style={{ color: "#000" }}>
        Danh sách đầy đủ
        <span
          className="text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ background: "rgba(255,148,148,0.12)", color: "#be123c" }}
        >
          {analyzedIngredients.length}
        </span>
      </p>
      <div className="space-y-0.5">
        {displayedIngredients.map((ing: any, idx: number) => (
          <IngredientRow key={idx} ing={ing} idx={idx} isActive={ing.isActive} />
        ))}
      </div>
      {analyzedIngredients.length > 10 && (
        <div className="mt-3">
          <button
            onClick={() => setShowAllIngredients((v: boolean) => !v)}
            className="w-full py-2.5 rounded-2xl font-semibold text-sm flex items-center justify-center gap-1.5 transition-all active:scale-[0.98]"
            style={{ background: "rgba(255,148,148,0.10)", color: "#FF9494" }}
          >
            {showAllIngredients
              ? <><ChevronUp className="w-4 h-4" />Thu gọn</>
              : <><ChevronDown className="w-4 h-4" />Xem thêm {analyzedIngredients.length - 10} thành phần</>}
          </button>
          {/* Inline hint: active ingredients hidden beyond the fold */}
          {!showAllIngredients && hiddenActivePositions.length > 0 && (
            <p className="text-[11px] text-center mt-1.5" style={{ color: "rgba(0,0,0,0.45)" }}>
              bao gồm {hiddenActivePositions.length} hoạt chất ở vị trí {hiddenActivePositions.join(", ")}
            </p>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div
      className="min-h-dvh"
      style={{
        background: "linear-gradient(160deg, #ffb8b8 0%, #ffd4d4 30%, #FFF4F2 100%)",
        paddingBottom: "calc(6rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      {/* ── Sticky header ── */}
      <div
        className="sticky top-0 z-20 px-6 py-4 flex items-center justify-between border-b"
        style={STICKY_HEADER}
      >
        <button
          onClick={() => navigate("/products/library")}
          aria-label="Quay lại"
          className="w-10 h-10 rounded-2xl flex items-center justify-center bg-white border border-black/10 hover:opacity-70 transition-all active:scale-95"
        >
          <ArrowLeft className="w-4 h-4" style={{ color: "#171112" }} />
        </button>
        <div className="text-center min-w-0 max-w-[60%]">
          <h1 className="font-black text-base truncate" style={{ color: "#000" }}>{product.name}</h1>
          <p className="text-xs" style={{ color: "rgba(0,0,0,0.45)" }}>
            Đã phân tích {analyzedIngredients.length} thành phần
          </p>
        </div>
        <div className="w-10" />
      </div>

      {/* ── Page content ── */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-6">

        {/* Two-column grid: single col mobile → 4fr/7fr desktop */}
        <div className="grid grid-cols-1 lg:grid-cols-[4fr_7fr] gap-4 lg:gap-6 items-start">

          {/* ═══════════ LEFT COLUMN (sticky on desktop) ═══════════ */}
          <div className="flex flex-col gap-4 lg:sticky lg:top-[100px]">

            {/* Hero card — badges only; product name already in sticky header */}
            <div
              className="rounded-[24px] sm:rounded-[32px] p-4 sm:p-6 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(255,148,148,0.12)] transition-all duration-300"
              style={GLASS_CARD}
            >
              <div className="flex flex-wrap gap-2">
                {product.brand && (
                  <span
                    className="text-xs px-3 py-1.5 rounded-full font-semibold"
                    style={{ background: "rgba(255,148,148,0.12)", color: "#be123c" }}
                  >
                    {product.brand}
                  </span>
                )}
                <span
                  className="text-xs px-3 py-1.5 rounded-full font-semibold"
                  style={{ background: "rgba(0,0,0,0.06)", color: "rgba(0,0,0,0.55)" }}
                >
                  {analyzedIngredients.length} thành phần
                </span>
                {activeIngredients.length > 0 && (
                  <span
                    className="text-xs px-3 py-1.5 rounded-full font-semibold flex items-center gap-1"
                    style={{ background: "rgba(255,148,148,0.12)", color: "#9f1239" }}
                  >
                    <Sparkles className="w-3 h-3" />
                    {activeIngredients.length} hoạt chất
                  </span>
                )}
              </div>
            </div>

            {/* Risk summary — only non-zero buckets, flexible layout */}
            {riskBuckets.length > 0 && (
              <div className="flex gap-3">
                {riskBuckets.map((stat) => (
                  <div
                    key={stat.label}
                    className="flex-1 rounded-2xl p-3 flex flex-col items-center text-center hover:-translate-y-1 transition-all duration-300"
                    style={{ background: stat.bg }}
                  >
                    {stat.icon}
                    <p className="font-black text-xl mt-1" style={{ color: stat.color }}>{stat.count}</p>
                    <p className="text-[10px] mt-0.5 leading-tight" style={{ color: "rgba(0,0,0,0.50)" }}>
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Full ingredient list — desktop left column only */}
            <div className="hidden lg:block">{fullIngredientList}</div>
          </div>

          {/* ═══════════ RIGHT COLUMN ═══════════ */}
          <div className="flex flex-col gap-4">

            {/* Active ingredients — detailed analysis cards */}
            {activeIngredients.length > 0 ? (
              <div
                className="rounded-[24px] sm:rounded-[32px] p-4 sm:p-6 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(255,148,148,0.12)] transition-all duration-300"
                style={GLASS_CARD}
              >
                <p className="font-black mb-4 flex items-center gap-2" style={{ color: "#000" }}>
                  <Sparkles className="w-5 h-5" style={{ color: "#FF9494" }} />
                  Hoạt chất ({activeIngredients.length})
                </p>
                <div className="space-y-4">
                  {activeIngredients.map((ing: any, idx: number) => {
                    const risk = riskPalette(ing.data?.sensitivityRisk);
                    return (
                      <div
                        key={idx}
                        className="rounded-2xl p-3.5 sm:p-4"
                        style={{ background: "rgba(255,148,148,0.06)" }}
                      >
                        {/* Name + risk badge */}
                        <div className="flex items-start justify-between gap-2 mb-3">
                          <div className="flex-1 min-w-0">
                            <p className="font-black text-sm" style={{ color: "#000" }}>
                              {ing.data?.name || ing.name}
                            </p>
                            {ing.data?.activeGroup && (
                              <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>
                                {ing.data.activeGroup}
                              </p>
                            )}
                          </div>
                          <span
                            className="text-[10px] px-2.5 py-1 rounded-full font-bold flex-shrink-0"
                            style={{ background: risk.bg, color: risk.color }}
                          >
                            {risk.label}
                          </span>
                        </div>

                        {/* Description */}
                        {ing.data?.description && (
                          <p className="text-xs leading-relaxed mb-3" style={{ color: "rgba(0,0,0,0.60)" }}>
                            {ing.data.description}
                          </p>
                        )}

                        {/* SVG score gauges — displayed side by side */}
                        {(ing.data?.ewgScore != null || ing.data?.comedogenicRating != null) && (
                          <div className="flex gap-4 justify-around py-2 mb-3">
                            {ing.data?.ewgScore != null && (
                              <ScoreGauge label="EWG Score" value={ing.data.ewgScore} max={10} lowIsBetter />
                            )}
                            {ing.data?.comedogenicRating != null && (
                              <ScoreGauge label="Comedogenic" value={ing.data.comedogenicRating} max={5} lowIsBetter />
                            )}
                          </div>
                        )}

                        {/* Function tags */}
                        {ing.data?.function && ing.data.function.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {ing.data.function.map((fn: string, i: number) => (
                              <span
                                key={i}
                                className="text-[10px] px-2.5 py-1 rounded-full font-semibold"
                                style={fnTagStyle(fn)}
                              >
                                {fn}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Empty state when no active ingredients found */
              <div
                className="rounded-[24px] sm:rounded-[32px] p-8 flex flex-col items-center text-center"
                style={GLASS_CARD}
              >
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center mb-4"
                  style={{ background: "rgba(255,148,148,0.10)" }}
                >
                  <Sparkles className="w-7 h-7" style={{ color: "#FF9494" }} />
                </div>
                <p className="font-black text-base mb-1" style={{ color: "#000" }}>
                  Không có hoạt chất nổi bật
                </p>
                <p className="text-sm" style={{ color: "rgba(0,0,0,0.45)" }}>
                  Không tìm thấy hoạt chất nào trong danh sách thành phần này.
                </p>
              </div>
            )}

            {/* Full ingredient list — mobile / tablet only (below active ingredients) */}
            <div className="lg:hidden">{fullIngredientList}</div>
          </div>
        </div>

        {/* ── Info note — full width below grid ── */}
        <div
          className="mt-4 rounded-2xl p-4 flex gap-3"
          style={{ background: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,148,148,0.15)" }}
        >
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: "#FF9494" }} />
          <p className="text-xs leading-relaxed" style={{ color: "rgba(0,0,0,0.55)" }}>
            Thành phần được liệt kê theo nồng độ giảm dần. Hoạt chất được đánh dấu và phân tích xung đột tiềm ẩn.
          </p>
        </div>
      </div>

      {/* ── Mobile scroll-to-top FAB (hidden on desktop where left col is sticky) ── */}
      {showScrollTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Lên đầu trang"
          className="lg:hidden fixed bottom-24 right-4 z-30 w-11 h-11 rounded-2xl flex items-center justify-center transition-all active:scale-95 hover:opacity-90"
          style={{
            background: "rgba(255,255,255,0.90)",
            backdropFilter: "blur(12px)",
            WebkitBackdropFilter: "blur(12px)",
            border: "1px solid rgba(255,148,148,0.20)",
            boxShadow: "0 8px 24px rgba(52,20,24,0.10)",
          }}
        >
          <ChevronUp className="w-5 h-5" style={{ color: "#FF9494" }} />
        </button>
      )}
    </div>
  );
}
