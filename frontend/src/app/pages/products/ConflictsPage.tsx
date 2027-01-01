import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, AlertTriangle, Info, XCircle, Clock, CheckCircle, ShieldCheck, ScanLine, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "../../../lib/api-client";
import { getApiErrorMessage } from "../../../lib/api-error";
import type { ConflictResponse } from "../../../lib/api-types";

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

const DANGER_BOX: React.CSSProperties = {
  background: "rgba(255,240,240,0.85)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  border: "1px solid rgba(239,68,68,0.25)",
  boxShadow: "0 4px 24px rgba(239,68,68,0.06)",
};

const WARNING_BOX: React.CSSProperties = {
  background: "rgba(255,250,235,0.85)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  border: "1px solid rgba(234,179,8,0.25)",
  boxShadow: "0 4px 24px rgba(234,179,8,0.06)",
};

const INFO_BOX: React.CSSProperties = {
  background: "rgba(255,245,248,0.85)",
  backdropFilter: "blur(12px)",
  WebkitBackdropFilter: "blur(12px)",
  border: "1px solid rgba(255,148,148,0.25)",
  boxShadow: "0 4px 24px rgba(255,148,148,0.06)",
};

/* ─── Type label helpers ──────────────────────────────────── */
function typeLabel(type: string) {
  if (type === "duplicate") return "Trùng hoạt chất";
  if (type === "conflict") return "Xung đột thành phần";
  if (type === "same_product") return "Trong cùng một sản phẩm";
  if (type === "separation") return "Khuyến nghị tách thời gian";
  return "Cảnh báo";
}

function severityLabel(severity: string) {
  if (severity === "danger") return "Nguy hiểm";
  if (severity === "warning") return "Cảnh báo";
  return "Thông tin";
}

/* ─── Map backend conflict rows to the card view model ────────
   Backend severity vocabulary (high/medium/low) and conflict_type
   (e.g. over_exfoliation) are normalized to the page's display buckets. */
function mapApiSeverity(severity: string | null): "danger" | "warning" | "info" {
  const v = (severity ?? "").toLowerCase();
  if (["high", "danger", "severe", "critical"].includes(v)) return "danger";
  if (["medium", "moderate", "warning"].includes(v)) return "warning";
  return "info";
}

function mapApiType(conflictType: string | null): string {
  const v = (conflictType ?? "").toLowerCase();
  if (v === "same_product") return v;
  if (v.includes("duplicate")) return "duplicate";
  if (v.includes("separation") || v.includes("timing") || v.includes("exfoliation")) return "separation";
  return "conflict";
}

function mapApiConflict(c: ConflictResponse) {
  // Deduplicate the products involved (a product may contain both ingredients).
  const involved = [...(c.products_a ?? []), ...(c.products_b ?? [])];
  const products = Array.from(new Map(involved.map((p) => [p.id, p])).values());
  return {
    ingredients: [c.ingredient_a?.name, c.ingredient_b?.name].filter(Boolean) as string[],
    severity: mapApiSeverity(c.severity),
    type: mapApiType(c.conflict_type),
    message: c.reason ?? c.alternative_tip ?? "Hai thành phần này có thể xung đột khi dùng cùng lúc.",
    products,
  };
}

/* ─── Conflict visualizer: A ─✕─ B ───────────────────────── */
function ConflictPair({ ingredients, severity }: { ingredients: string[]; severity: string }) {
  const isDanger = severity === "danger";
  const isWarning = severity === "warning";
  const accentColor = isDanger ? "#ef4444" : isWarning ? "#ca8a04" : "#FF9494";
  const glowColor = isDanger
    ? "rgba(239,68,68,0.55)"
    : isWarning
    ? "rgba(202,138,4,0.55)"
    : "rgba(255,148,148,0.55)";
  const lineColor = isDanger
    ? "rgba(239,68,68,0.50)"
    : isWarning
    ? "rgba(202,138,4,0.50)"
    : "rgba(255,148,148,0.50)";

  const badgeStyle: React.CSSProperties = {
    background: "rgba(255,255,255,0.75)",
    color: "#171112",
    border: "1px solid rgba(0,0,0,0.10)",
  };

  if (ingredients.length < 2) {
    return (
      <div className="flex flex-wrap gap-2 mt-3">
        {ingredients.map((ing, i) => (
          <span key={i} className="text-xs px-3 py-1.5 rounded-full font-semibold" style={badgeStyle}>
            {ing}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2 mt-3">
      {/* First badge + gradient connector + second badge — kept as one wrapping unit */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs px-3 py-1.5 rounded-full font-semibold" style={badgeStyle}>
          {ingredients[0]}
        </span>
        {/* Gradient connector with glow on the icon */}
        <div className="flex items-center gap-0.5 flex-shrink-0">
          <div
            className="w-5 h-0.5 rounded-full"
            style={{ background: `linear-gradient(90deg, rgba(0,0,0,0.06), ${lineColor})` }}
          />
          <XCircle
            className="w-4 h-4 flex-shrink-0"
            style={{ color: accentColor, filter: `drop-shadow(0 0 6px ${glowColor})` }}
          />
          <div
            className="w-5 h-0.5 rounded-full"
            style={{ background: `linear-gradient(270deg, rgba(0,0,0,0.06), ${lineColor})` }}
          />
        </div>
        <span className="text-xs px-3 py-1.5 rounded-full font-semibold" style={badgeStyle}>
          {ingredients[1]}
        </span>
      </div>
      {/* Extra ingredients beyond the pair */}
      {ingredients.slice(2).map((ing, i) => (
        <span key={i} className="text-xs px-3 py-1.5 rounded-full font-semibold" style={badgeStyle}>
          {ing}
        </span>
      ))}
    </div>
  );
}

/* ─── Recommendations per type ────────────────────────────── */
function Recommendations({ type, severity }: { type: string; severity: string }) {
  const textColor = severity === "danger" ? "#7f1d1d" : severity === "warning" ? "#78350f" : "#3d1515";
  /* Severity-tinted background makes the "Solution" visually distinct from the "Problem" card body */
  const tipBg = severity === "danger"
    ? "rgba(254,202,202,0.35)"
    : severity === "warning"
    ? "rgba(253,230,138,0.35)"
    : "rgba(255,148,148,0.10)";
  const tipBorder = severity === "danger"
    ? "1px solid rgba(239,68,68,0.18)"
    : severity === "warning"
    ? "1px solid rgba(234,179,8,0.18)"
    : "1px solid rgba(255,148,148,0.18)";

  const tips: string[] =
    type === "duplicate"
      ? ["Chọn một sản phẩm từ nhóm này", "Bắt đầu với lựa chọn nhẹ dịu nhất", "Tránh dùng nhiều sản phẩm cùng hoạt chất"]
      : type === "same_product"
      ? ["Hai thành phần này nằm trong cùng một sản phẩm", "Thử trên vùng da nhỏ trước khi dùng", "Ngừng dùng nếu da bị rát hoặc đỏ"]
      : type === "conflict"
      ? ["Không dùng các sản phẩm này cùng lúc", "Chọn một hoặc xen kẽ theo ngày", "Tham khảo bác sĩ da liễu nếu không chắc"]
      : ["Dùng một sản phẩm buổi sáng, sản phẩm kia buổi tối", "Đợi ít nhất 30 phút giữa các lần thoa", "Theo dõi da xem có phản ứng gì không"];

  return (
    <div className="mt-3 rounded-2xl p-3" style={{ background: tipBg, border: tipBorder }}>
      <p className="text-xs font-bold mb-2 flex items-center gap-1" style={{ color: textColor }}>
        <ShieldCheck className="w-3.5 h-3.5" /> Khuyến nghị
      </p>
      <ul className="space-y-1">
        {tips.map((tip, i) => (
          <li key={i} className="text-xs flex items-start gap-1.5" style={{ color: textColor }}>
            <span className="mt-0.5 flex-shrink-0">•</span>{tip}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ─── Main page ───────────────────────────────────────────── */
export function ConflictsPage() {
  const navigate = useNavigate();
  const [conflicts, setConflicts] = useState<any[]>([]);
  const [severityFilter, setSeverityFilter] = useState<"all" | "danger" | "warning" | "info">("all");
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchConflicts = useCallback(() => {
    apiClient
      .get<ConflictResponse[]>("/products/conflicts")
      .then((res) => setConflicts(res.data.map(mapApiConflict)))
      .catch(() => setConflicts([]));
  }, []);

  useEffect(() => {
    fetchConflicts();
  }, [fetchConflicts]);

  const handleDeleteProduct = async (id: string, name: string) => {
    if (!window.confirm(`Xóa "${name}" khỏi thư viện sản phẩm của bạn?`)) return;
    setDeletingId(id);
    try {
      await apiClient.delete(`/products/${id}`);
      toast.success(`Đã xóa "${name}"`);
      fetchConflicts();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Không thể xóa sản phẩm"));
    } finally {
      setDeletingId(null);
    }
  };

  const dangerCount = conflicts.filter((c: any) => c.severity === "danger").length;
  const warningCount = conflicts.filter((c: any) => c.severity === "warning").length;
  const infoCount = conflicts.filter(
    (c: any) => c.severity === "separation" || c.severity === "info",
  ).length;

  /* Performance: when the list is very long, drop backdrop-filter on individual cards
     to prevent compounding blur layers from stalling the compositor on low-end devices.
     The sticky header keeps its blur — it's the only surface that needs it. */
  const useReducedBlur = conflicts.length > 8;
  const dynamicDangerBox: React.CSSProperties = useReducedBlur
    ? { ...DANGER_BOX, backdropFilter: "none", WebkitBackdropFilter: "none" }
    : DANGER_BOX;
  const dynamicWarningBox: React.CSSProperties = useReducedBlur
    ? { ...WARNING_BOX, backdropFilter: "none", WebkitBackdropFilter: "none" }
    : WARNING_BOX;
  const dynamicInfoBox: React.CSSProperties = useReducedBlur
    ? { ...INFO_BOX, backdropFilter: "none", WebkitBackdropFilter: "none" }
    : INFO_BOX;

  /* Filtered conflict list */
  const filteredConflicts =
    severityFilter === "all"
      ? conflicts
      : severityFilter === "danger"
      ? conflicts.filter((c: any) => c.severity === "danger")
      : severityFilter === "warning"
      ? conflicts.filter((c: any) => c.severity === "warning")
      : conflicts.filter((c: any) => c.severity === "separation" || c.severity === "info");

  /* Toggle: clicking an active filter chip resets to "all" */
  const toggleFilter = (f: "danger" | "warning" | "info") => {
    setSeverityFilter((prev: "all" | "danger" | "warning" | "info") => (prev === f ? "all" : f));
  };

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
        <div className="text-center">
          <h1 className="font-black text-lg" style={{ color: "#000" }}>Xung đột thành phần</h1>
          <p className="text-xs" style={{ color: "rgba(0,0,0,0.45)" }}>
            {conflicts.length === 0
              ? "Không phát hiện xung đột"
              : `${conflicts.length} xung đột tiềm ẩn`}
          </p>
        </div>
        <div className="w-10" />
      </div>

      <div className="max-w-3xl lg:max-w-5xl mx-auto px-4 sm:px-6 pt-6 space-y-4">

        {/* ── Interactive summary filter chips — full-width on all breakpoints ── */}
        {conflicts.length > 0 && (
          <div className="flex gap-2 flex-wrap items-center">
            {/* "Tất cả" reset chip — only visible when a filter is active */}
            {severityFilter !== "all" && (
              <button
                onClick={() => setSeverityFilter("all")}
                className="px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
                style={{
                  background: "rgba(255,255,255,0.80)",
                  color: "rgba(0,0,0,0.60)",
                  border: "1px solid rgba(0,0,0,0.12)",
                }}
              >
                Tất cả
              </button>
            )}

            {dangerCount > 0 && (
              <button
                onClick={() => toggleFilter("danger")}
                className="px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
                style={{
                  background: severityFilter === "danger" ? "rgba(239,68,68,0.22)" : "rgba(239,68,68,0.12)",
                  color: "#7f1d1d",
                  border: severityFilter === "danger"
                    ? "2px solid rgba(239,68,68,0.55)"
                    : "1px solid rgba(239,68,68,0.20)",
                  boxShadow: severityFilter === "danger" ? "0 0 0 3px rgba(239,68,68,0.08)" : "none",
                }}
              >
                <XCircle className="w-3.5 h-3.5" />
                {dangerCount} nguy hiểm
              </button>
            )}

            {warningCount > 0 && (
              <button
                onClick={() => toggleFilter("warning")}
                className="px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
                style={{
                  background: severityFilter === "warning" ? "rgba(234,179,8,0.22)" : "rgba(234,179,8,0.12)",
                  color: "#78350f",
                  border: severityFilter === "warning"
                    ? "2px solid rgba(234,179,8,0.55)"
                    : "1px solid rgba(234,179,8,0.20)",
                  boxShadow: severityFilter === "warning" ? "0 0 0 3px rgba(234,179,8,0.08)" : "none",
                }}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                {warningCount} cảnh báo
              </button>
            )}

            {infoCount > 0 && (
              <button
                onClick={() => toggleFilter("info")}
                className="px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all active:scale-95"
                style={{
                  background: severityFilter === "info" ? "rgba(255,148,148,0.22)" : "rgba(255,148,148,0.12)",
                  color: "#3d1515",
                  border: severityFilter === "info"
                    ? "2px solid rgba(255,148,148,0.55)"
                    : "1px solid rgba(255,148,148,0.20)",
                  boxShadow: severityFilter === "info" ? "0 0 0 3px rgba(255,148,148,0.08)" : "none",
                }}
              >
                <Clock className="w-3.5 h-3.5" />
                Tách thời gian
              </button>
            )}
          </div>
        )}

        {/* ── Empty state (zero conflicts detected) ── */}
        {conflicts.length === 0 ? (
          <div className="rounded-[32px] p-12 text-center" style={GLASS_CARD}>
            {/* Layered green glow behind the icon */}
            <div
              className="relative flex items-center justify-center mx-auto mb-6"
              style={{ width: 96, height: 96 }}
            >
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background: "rgba(34,197,94,0.12)",
                  transform: "scale(1.6)",
                  filter: "blur(14px)",
                }}
              />
              <div
                className="absolute inset-0 rounded-full"
                style={{ background: "rgba(34,197,94,0.15)", transform: "scale(1.2)" }}
              />
              <div
                className="relative w-20 h-20 rounded-full flex items-center justify-center"
                style={{ background: "rgba(34,197,94,0.12)" }}
              >
                <CheckCircle className="w-10 h-10" style={{ color: "#22c55e" }} />
              </div>
            </div>
            <p className="font-black text-xl mb-2" style={{ color: "#000" }}>Chưa thấy xung đột đã biết</p>
            <p
              className="text-sm leading-relaxed mb-8 max-w-xs mx-auto"
              style={{ color: "rgba(0,0,0,0.55)" }}
            >
              Không có cặp thành phần nào khớp với các quy tắc xung đột mà SkinSunny đang có. Điều này không đảm bảo các sản phẩm hoàn toàn hợp nhau, hãy thử trên vùng da nhỏ trước.
            </p>
            {/* Next-step actions */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                onClick={() => navigate("/products/scan")}
                className="px-6 py-3 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition-all active:scale-95 hover:-translate-y-0.5"
                style={{
                  background: "linear-gradient(135deg, #FF9494 0%, #FF8A8A 100%)",
                  color: "#fff",
                  boxShadow: "0 10px 24px rgba(255,148,148,0.30)",
                }}
              >
                <ScanLine className="w-4 h-4" />
                Quét thêm sản phẩm
              </button>
              <button
                onClick={() => navigate("/products/library")}
                className="px-6 py-3 rounded-full font-bold text-sm transition-all active:scale-95 hover:-translate-y-0.5"
                style={{
                  background: "rgba(255,255,255,0.70)",
                  color: "#171112",
                  border: "1px solid rgba(0,0,0,0.12)",
                  boxShadow: "0 4px 16px rgba(52,20,24,0.06)",
                }}
              >
                Về thư viện sản phẩm
              </button>
            </div>
          </div>
        ) : (
          /* ── Conflict list: 2-col grid on desktop ── */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5">
            {filteredConflicts.length === 0 ? (
              <div
                className="lg:col-span-2 rounded-[24px] p-10 text-center"
                style={GLASS_CARD}
              >
                <p className="font-bold text-sm" style={{ color: "rgba(0,0,0,0.45)" }}>
                  Không có xung đột nào thuộc loại đang lọc.
                </p>
              </div>
            ) : (
              filteredConflicts.map((conflict: any, idx: number) => {
                const isDanger = conflict.severity === "danger";
                const isWarning = conflict.severity === "warning";
                const boxStyle = isDanger ? dynamicDangerBox : isWarning ? dynamicWarningBox : dynamicInfoBox;
                const accentColor = isDanger ? "#ef4444" : isWarning ? "#ca8a04" : "#FF9494";
                const textColor = isDanger ? "#7f1d1d" : isWarning ? "#78350f" : "#3d1515";
                const labelBg = isDanger
                  ? "rgba(239,68,68,0.15)"
                  : isWarning
                  ? "rgba(234,179,8,0.15)"
                  : "rgba(255,148,148,0.15)";

                return (
                  <div
                    key={idx}
                    className="rounded-[24px] p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
                    style={boxStyle}
                  >
                    {/* Header row */}
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        {isDanger
                          ? <XCircle className="w-5 h-5 flex-shrink-0" style={{ color: accentColor }} />
                          : isWarning
                          ? <AlertTriangle className="w-5 h-5 flex-shrink-0" style={{ color: accentColor }} />
                          : <Clock className="w-5 h-5 flex-shrink-0" style={{ color: accentColor }} />}
                        <p className="font-black text-sm" style={{ color: textColor }}>
                          {typeLabel(conflict.type)}
                        </p>
                      </div>
                      <span
                        className="text-[10px] font-black px-2.5 py-1 rounded-full flex-shrink-0"
                        style={{ background: labelBg, color: accentColor }}
                      >
                        {severityLabel(conflict.severity)}
                      </span>
                    </div>

                    {/* Conflict message */}
                    <p className="text-sm leading-relaxed" style={{ color: textColor }}>
                      {conflict.message}
                    </p>

                    {/* Gradient connector ingredient pair */}
                    <ConflictPair
                      ingredients={conflict.ingredients ?? []}
                      severity={conflict.severity}
                    />

                    {/* Severity-tinted recommendations box */}
                    <Recommendations type={conflict.type} severity={conflict.severity} />

                    {/* Products involved in this conflict — each removable */}
                    {conflict.products?.length > 0 && (
                      <div className="mt-3 pt-3" style={{ borderTop: "1px solid rgba(0,0,0,0.06)" }}>
                        <p className="text-xs font-bold mb-2" style={{ color: textColor }}>
                          Sản phẩm liên quan
                        </p>
                        <div className="flex flex-col gap-2">
                          {conflict.products.map((p: { id: string; name: string }) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between gap-2 rounded-xl px-3 py-2"
                              style={{ background: "rgba(255,255,255,0.65)", border: "1px solid rgba(0,0,0,0.06)" }}
                            >
                              <span className="text-xs font-semibold truncate" style={{ color: "#171112" }}>
                                {p.name}
                              </span>
                              <button
                                onClick={() => handleDeleteProduct(p.id, p.name)}
                                disabled={deletingId === p.id}
                                aria-label={`Xóa ${p.name}`}
                                className="flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full flex-shrink-0 transition-all active:scale-95 disabled:opacity-50"
                                style={{ background: "rgba(239,68,68,0.10)", color: "#dc2626" }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                {deletingId === p.id ? "Đang xóa…" : "Xóa"}
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ── Knowledge base card — visually distinct from active alerts ── */}
        <div
          className="rounded-[24px] sm:rounded-[32px] p-5 sm:p-6"
          style={{
            background: "rgba(255,255,255,0.55)",
            border: "1px solid rgba(0,0,0,0.06)",
            boxShadow: "0 4px 20px rgba(52,20,24,0.04)",
          }}
        >
          <div className="mb-4">
            <p className="font-bold flex items-center gap-2" style={{ color: "#000" }}>
              <Info className="w-4 h-4 flex-shrink-0" style={{ color: "#FF9494" }} />
              Xung đột thường gặp
            </p>
            <p className="text-xs mt-0.5 ml-6" style={{ color: "rgba(0,0,0,0.40)" }}>
              Kiến thức chung — không phải cảnh báo riêng cho sản phẩm của bạn
            </p>
          </div>
          <div className="space-y-4">
            {[
              {
                a: "Retinol", b: "Vitamin C",
                desc: "Có thể giảm hiệu quả của nhau. Nên dùng trong các lộ trình riêng biệt.",
                severity: "danger",
              },
              {
                a: "Niacinamide", b: "Vitamin C",
                desc: "Còn tranh cãi — nhìn chung an toàn, nhưng có thể gây đỏ bừng ở một số người nhạy cảm.",
                severity: "warning",
              },
              {
                a: "AHA", b: "BHA (nhiều loại)",
                desc: "Dùng nhiều acid tẩy da cùng lúc có thể gây kích ứng. Chọn một loại mỗi bước.",
                severity: "warning",
              },
            ].map((item, i) => (
              <div key={i} className="flex items-start gap-3">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                  style={{
                    background: item.severity === "danger"
                      ? "rgba(239,68,68,0.10)"
                      : "rgba(234,179,8,0.10)",
                  }}
                >
                  {item.severity === "danger"
                    ? <XCircle className="w-3.5 h-3.5" style={{ color: "#ef4444" }} />
                    : <AlertTriangle className="w-3.5 h-3.5" style={{ color: "#ca8a04" }} />}
                </div>
                <div>
                  <p className="font-bold text-sm" style={{ color: "rgba(0,0,0,0.70)" }}>
                    {item.a} + {item.b}
                  </p>
                  <p className="text-xs mt-0.5 leading-relaxed" style={{ color: "rgba(0,0,0,0.48)" }}>
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
