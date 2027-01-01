import { useState } from "react";
import { useParams, useNavigate, Link } from "react-router";
import {
  ArrowLeft, AlertTriangle, Sparkles, Info, Heart,
  ChevronRight, CheckCircle, ShieldCheck, Package, Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { useApi } from "../../../lib/use-api";
import { apiClient } from "../../../lib/api-client";
import { getApiErrorMessage } from "../../../lib/api-error";
import type { ProductDetailResponse, ConflictResponse } from "../../../lib/api-types";

type Tab = "ingredients" | "conflicts" | "alternatives";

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

const CTA_STYLE: React.CSSProperties = {
  background: "linear-gradient(to right, #F8A8B2, #FF9494)",
  color: "#FFFFFF",
  boxShadow: "0 10px 24px rgba(255,148,148,0.30)",
};

function safetyLabel(level: string | null | undefined) {
  if (level === "an_toan") return "An toàn";
  if (level === "can_trong") return "Cần thận trọng";
  if (level === "nguy_co") return "Có nguy cơ";
  return level ?? "—";
}

function safetyStyle(level: string | null | undefined) {
  if (level === "an_toan") return { bg: "rgba(34,197,94,0.12)", color: "#15803d" };
  if (level === "can_trong") return { bg: "rgba(234,179,8,0.12)", color: "#a16207" };
  if (level === "nguy_co") return { bg: "rgba(239,68,68,0.12)", color: "#dc2626" };
  return { bg: "rgba(0,0,0,0.07)", color: "rgba(0,0,0,0.50)" };
}

function scoreBarColor(score: number | null | undefined, lowIsBetter = false) {
  if (score == null) return "#e5e7eb";
  return lowIsBetter
    ? score <= 3 ? "#22c55e" : score <= 6 ? "#f59e0b" : "#ef4444"
    : score >= 7 ? "#22c55e" : score >= 4 ? "#f59e0b" : "#ef4444";
}

function ScoreBar({ label, value, max = 10, lowIsBetter = false }: { label: string; value: number | null | undefined; max?: number; lowIsBetter?: boolean }) {
  const pct = value != null ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="flex items-center gap-3">
      <span className="text-xs font-semibold flex-shrink-0 w-20" style={{ color: "rgba(0,0,0,0.55)" }}>{label}</span>
      <div className="flex-1 h-2 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.08)" }}>
        <div className="h-full rounded-full transition-all duration-700" style={{ width: `${pct}%`, background: scoreBarColor(value, lowIsBetter) }} />
      </div>
      <span className="text-sm font-black flex-shrink-0 w-7 text-right tabular-nums" style={{ color: value != null ? "#000" : "rgba(0,0,0,0.30)" }}>{value ?? "—"}</span>
    </div>
  );
}

function TabBar({ activeTab, setActiveTab, conflictCount }: { activeTab: Tab; setActiveTab: (t: Tab) => void; conflictCount: number }) {
  const tabs: { key: Tab; label: string }[] = [
    { key: "ingredients", label: "Thành phần" },
    { key: "conflicts", label: conflictCount > 0 ? `Xung đột (${conflictCount})` : "Xung đột" },
    { key: "alternatives", label: "Thay thế" },
  ];

  return (
    <div className="flex p-1 rounded-2xl gap-1 mb-4" style={{ background: "rgba(255,148,148,0.10)" }}>
      {tabs.map((tab) => (
        <button
          key={tab.key} onClick={() => setActiveTab(tab.key)}
          className="flex-1 py-2.5 rounded-xl font-bold text-xs sm:text-sm whitespace-nowrap transition-all duration-200 active:scale-95"
          style={activeTab === tab.key ? { background: "#FFFFFF", color: "#FF9494", boxShadow: "0 2px 10px rgba(255,148,148,0.20)" } : { background: "transparent", color: "rgba(0,0,0,0.45)" }}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function ProductDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<Tab>("ingredients");
  const [favorited, setFavorited] = useState(false);
  const [favoriteLoading, setFavoriteLoading] = useState(false);
  const [hasViewedConflicts, setHasViewedConflicts] = useState(false);
  const [cautionExpanded, setCautionExpanded] = useState(true);
  const [safeExpanded, setSafeExpanded] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const { data, loading, error } = useApi<ProductDetailResponse>(`/products/${id}`);
  const { data: conflicts, loading: loadingConflicts } = useApi<ConflictResponse[]>(`/products/${id}/conflicts`);

  const product = data?.product;
  const ingredients = data?.ingredients ?? [];
  const isFav = data?.is_favorite || favorited;
  const conflictCount = conflicts?.length ?? 0;
  const keyIngredients = ingredients.filter((i) => i.is_key_ingredient || i.ingredient.function_tags?.includes("active"));
  const cautionIngredients = ingredients.filter((i) => i.ingredient.safety_level === "can_trong" || i.ingredient.safety_level === "nguy_co");
  const safeIngredients = ingredients.filter((i) => i.ingredient.safety_level !== "can_trong" && i.ingredient.safety_level !== "nguy_co");

  const handleFavorite = async () => {
    if (!id || favoriteLoading) return;
    setFavoriteLoading(true);
    try {
      if (isFav) { await apiClient.delete(`/products/${id}/favorite`); setFavorited(false); }
      else { await apiClient.post(`/products/${id}/favorite`); setFavorited(true); }
    } catch { /* ignore */ } finally { setFavoriteLoading(false); }
  };

  const handleDelete = async () => {
    if (!id || deleting) return;
    if (!window.confirm(`Xóa "${product?.name ?? "sản phẩm này"}" khỏi thư viện của bạn?`)) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/products/${id}`);
      toast.success("Đã xóa sản phẩm");
      navigate("/products/library");
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Không thể xóa sản phẩm"));
      setDeleting(false);
    }
  };

  const handleSetActiveTab = (t: Tab) => { if (t === "conflicts") setHasViewedConflicts(true); setActiveTab(t); };

  if (loading) return (
    <div className="min-h-dvh flex items-center justify-center" style={{ background: "linear-gradient(160deg, #ffb8b8 0%, #ffd4d4 30%, #FFF4F2 100%)" }}>
      <div className="w-10 h-10 rounded-full border-4 animate-spin" style={{ borderColor: "#FF9494", borderTopColor: "transparent" }} />
    </div>
  );

  if (error || !product) return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 text-center" style={{ background: "linear-gradient(160deg, #ffb8b8 0%, #ffd4d4 30%, #FFF4F2 100%)" }}>
      <p className="font-black text-lg mb-2" style={{ color: "#000" }}>Không tìm thấy sản phẩm</p>
      <p className="text-sm mb-6" style={{ color: "rgba(0,0,0,0.50)" }}>{error ?? "Sản phẩm không tồn tại hoặc bạn không có quyền xem."}</p>
      <Link to="/products/library" className="px-6 py-3 rounded-2xl font-bold text-sm" style={CTA_STYLE}>
        Quay lại thư viện
      </Link>
    </div>
  );

  return (
    <div className="min-h-dvh" style={{ background: "linear-gradient(160deg, #ffb8b8 0%, #ffd4d4 30%, #FFF4F2 100%)", paddingBottom: "calc(6rem + env(safe-area-inset-bottom, 0px))" }}>
      <div className="sticky top-0 z-20 px-6 py-4 flex items-center justify-between border-b" style={STICKY_HEADER}>
        <button onClick={() => navigate("/products/library")} className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center bg-white border border-black/10 hover:opacity-70 transition-all active:scale-95">
          <ArrowLeft className="w-4 h-4" style={{ color: "#171112" }} />
        </button>
        <div className="text-center min-w-0 max-w-[65%]">
          <h1 className="font-black text-base truncate" style={{ color: "#000" }}>{product.name}</h1>
          <p className="text-xs truncate" style={{ color: "rgba(0,0,0,0.45)" }}>{product.brand ?? "Không rõ thương hiệu"}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleFavorite} disabled={favoriteLoading} className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center border transition-all active:scale-95" style={{ background: isFav ? "rgba(239,68,68,0.12)" : "rgba(255,255,255,0.80)", borderColor: isFav ? "rgba(239,68,68,0.25)" : "rgba(0,0,0,0.10)" }}>
            <Heart className="w-4 h-4" style={{ color: isFav ? "#dc2626" : "#171112", fill: isFav ? "#dc2626" : "none" }} />
          </button>
          <button onClick={handleDelete} disabled={deleting} aria-label="Xóa sản phẩm" className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl flex items-center justify-center border transition-all active:scale-95 disabled:opacity-50" style={{ background: "rgba(239,68,68,0.10)", borderColor: "rgba(239,68,68,0.25)" }}>
            <Trash2 className="w-4 h-4" style={{ color: "#dc2626" }} />
          </button>
        </div>
      </div>

      <div className="max-w-3xl lg:max-w-5xl mx-auto px-4 sm:px-6 pt-6">
        <div className="lg:grid lg:grid-cols-[40%_1fr] lg:gap-6 lg:items-start">
          <div className="lg:sticky lg:top-24">
            <div className="rounded-[24px] sm:rounded-[32px] p-5 sm:p-6 mb-4" style={GLASS_CARD}>
              <div className="flex items-center gap-3 mb-4">
                {product.image_url ? (
                  <img src={product.image_url} alt={product.name} className="w-14 h-14 lg:w-20 lg:h-20 rounded-2xl object-cover flex-shrink-0" style={{ border: "1px solid rgba(255,148,148,0.15)" }} />
                ) : (
                  <div className="w-14 h-14 lg:w-20 lg:h-20 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(255,148,148,0.10)", border: "1px solid rgba(255,148,148,0.15)" }}>
                    <Package className="w-7 h-7 lg:w-9 lg:h-9" style={{ color: "#FF9494" }} />
                  </div>
                )}
                <div className="min-w-0 hidden lg:block">
                  <p className="font-black text-lg truncate" style={{ color: "#171112" }}>{product.name}</p>
                  <p className="text-sm truncate mt-0.5" style={{ color: "rgba(0,0,0,0.50)" }}>{product.brand ?? "Không rõ thương hiệu"}</p>
                </div>
              </div>
              {(product.category || product.is_verified) && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {product.category && <span className="text-xs px-3 py-1.5 rounded-full font-semibold" style={{ background: "rgba(255,148,148,0.12)", color: "#be123c" }}>{product.category}</span>}
                  {product.is_verified && <span className="text-xs px-3 py-1.5 rounded-full font-semibold flex items-center gap-1" style={{ background: "rgba(34,197,94,0.12)", color: "#15803d" }}><CheckCircle className="w-3 h-3" /> Đã xác minh</span>}
                </div>
              )}
              <div className="space-y-3">
                <ScoreBar label="An toàn" value={product.safety_score} max={10} />
                <ScoreBar label="EWG" value={product.ewg_score} max={10} lowIsBetter />
                <ScoreBar label="Gây mụn" value={product.comedogenic_rating} max={5} lowIsBetter />
              </div>
            </div>
            <button onClick={() => navigate("/routine")} className="hidden lg:block w-full py-4 rounded-2xl font-black text-base transition-all active:scale-[0.98] hover:-translate-y-0.5" style={CTA_STYLE}>
              Thêm vào routine
            </button>
          </div>

          <div>
            {!hasViewedConflicts && !loadingConflicts && conflictCount > 0 && (
              <button onClick={() => handleSetActiveTab("conflicts")} className="w-full rounded-2xl p-4 mb-4 flex items-center gap-3 text-left transition-all active:scale-[0.99]" style={{ background: "rgba(255,240,240,0.85)", backdropFilter: "blur(12px)", border: "1px solid rgba(239,68,68,0.25)" }}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(239,68,68,0.12)" }}>
                  <AlertTriangle className="w-4 h-4" style={{ color: "#dc2626" }} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-sm" style={{ color: "#7f1d1d" }}>Phát hiện {conflictCount} xung đột</p>
                  <p className="text-xs" style={{ color: "#991b1b" }}>Nhấn để xem tab Xung đột</p>
                </div>
                <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: "#dc2626" }} />
              </button>
            )}

            <TabBar activeTab={activeTab} setActiveTab={handleSetActiveTab} conflictCount={conflictCount} />

            {activeTab === "ingredients" && (
              <div className="space-y-4">
                {keyIngredients.length > 0 && (
                  <div className="rounded-[24px] p-5" style={GLASS_CARD}>
                    <p className="font-black mb-4 flex items-center gap-2" style={{ color: "#000" }}>
                      <Sparkles className="w-5 h-5" style={{ color: "#FF9494" }} /> Hoạt chất chính ({keyIngredients.length})
                    </p>
                    <div className="space-y-3">
                      {keyIngredients.map((item, idx) => {
                        const ing = item.ingredient;
                        const ss = safetyStyle(ing.safety_level);
                        return (
                          <div key={ing.id || idx} className="rounded-2xl p-4 flex items-start gap-3" style={{ background: "rgba(255,148,148,0.06)", border: "1px solid rgba(255,148,148,0.15)" }}>
                            <div className="flex-1 min-w-0">
                              <p className="font-bold text-sm" style={{ color: "#000" }}>{ing.name}</p>
                              {ing.vietnamese_name && <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>{ing.vietnamese_name}</p>}
                              {ing.benefits && ing.benefits.length > 0 && (
                                <div className="flex flex-wrap gap-1 mt-1.5">
                                  {ing.benefits.slice(0, 2).map((b: string, i: number) => <span key={i} className="text-[10px] px-2 py-0.5 rounded-full font-semibold" style={{ background: "rgba(34,197,94,0.12)", color: "#15803d" }}>✓ {b}</span>)}
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              <span className="text-xs px-2 py-0.5 rounded-full font-semibold" style={{ background: ss.bg, color: ss.color }}>{safetyLabel(ing.safety_level)}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="rounded-[24px] p-5" style={GLASS_CARD}>
                  <p className="font-black mb-4" style={{ color: "#000" }}>Danh sách đầy đủ ({ingredients.length} thành phần)</p>
                  {ingredients.length === 0 ? <p className="text-sm" style={{ color: "rgba(0,0,0,0.40)" }}>Chưa có dữ liệu thành phần</p> : (
                    <>
                      {cautionIngredients.length > 0 && (
                        <div className="mb-3">
                          <button onClick={() => setCautionExpanded((v) => !v)} className="w-full flex items-center justify-between py-2 px-2 rounded-xl mb-1 transition-colors" style={{ background: "rgba(239,68,68,0.06)" }}>
                            <span className="text-xs font-bold" style={{ color: "#dc2626" }}>Cần lưu ý ({cautionIngredients.length})</span>
                            <ChevronRight className="w-3.5 h-3.5 transition-transform duration-200" style={{ color: "#dc2626", transform: cautionExpanded ? "rotate(90deg)" : "rotate(0deg)" }} />
                          </button>
                          {cautionExpanded && (
                            <div className="space-y-0.5">
                              {cautionIngredients.map((item, idx) => (
                                <div key={item.ingredient.id || idx} className="flex items-center justify-between py-2 px-2 rounded-xl" style={{ background: item.is_key_ingredient ? "rgba(255,148,148,0.07)" : "transparent" }}>
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-xs w-6 text-right flex-shrink-0" style={{ color: "rgba(0,0,0,0.35)" }}>{item.position_in_list ?? (ingredients.indexOf(item) + 1)}.</span>
                                    <span className="text-sm truncate" style={{ fontWeight: item.is_key_ingredient ? 600 : 400, color: item.is_key_ingredient ? "#FF9494" : "rgba(0,0,0,0.70)" }}>{item.ingredient.name}</span>
                                  </div>
                                  {item.is_key_ingredient && <span className="text-[10px] px-2 py-0.5 rounded-full flex-shrink-0 ml-2 font-semibold" style={{ background: "rgba(255,148,148,0.12)", color: "#be123c", border: "1px solid rgba(255,148,148,0.25)" }}>Hoạt chất</span>}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                      {safeIngredients.length > 0 && (
                        <div>
                          <button onClick={() => setSafeExpanded((v) => !v)} className="w-full flex items-center justify-between py-2 px-2 rounded-xl mb-1 transition-colors" style={{ background: "rgba(34,197,94,0.06)" }}>
                            <span className="text-xs font-bold" style={{ color: "#15803d" }}>An toàn ({safeIngredients.length})</span>
                            <ChevronRight className="w-3.5 h-3.5 transition-transform duration-200" style={{ color: "#15803d", transform: safeExpanded ? "rotate(90deg)" : "rotate(0deg)" }} />
                          </button>
                          {safeExpanded && (
                            <div className="space-y-0.5">
                              {safeIngredients.map((item, idx) => (
                                <div key={item.ingredient.id || idx} className="flex items-center justify-between py-2 px-2 rounded-xl" style={{ background: item.is_key_ingredient ? "rgba(255,148,148,0.07)" : "transparent" }}>
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="text-xs w-6 text-right flex-shrink-0" style={{ color: "rgba(0,0,0,0.35)" }}>{item.position_in_list ?? (ingredients.indexOf(item) + 1)}.</span>
                                    <span className="text-sm truncate" style={{ fontWeight: item.is_key_ingredient ? 600 : 400, color: item.is_key_ingredient ? "#FF9494" : "rgba(0,0,0,0.70)" }}>{item.ingredient.name}</span>
                                  </div>
                                  {item.is_key_ingredient && <span className="text-[10px] px-2 py-0.5 rounded-full flex-shrink-0 ml-2 font-semibold" style={{ background: "rgba(255,148,148,0.12)", color: "#be123c", border: "1px solid rgba(255,148,148,0.25)" }}>Hoạt chất</span>}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="rounded-2xl p-4 flex gap-3" style={{ background: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,148,148,0.15)" }}>
                  <Info className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: "#FF9494" }} />
                  <p className="text-xs leading-relaxed" style={{ color: "rgba(0,0,0,0.55)" }}>Thành phần liệt kê theo nồng độ giảm dần. Hoạt chất được đánh dấu để bạn dễ dàng nhận biết.</p>
                </div>
              </div>
            )}

            {activeTab === "conflicts" && (
              <div className="space-y-4">
                {loadingConflicts ? (
                  <div className="rounded-[24px] p-12 flex items-center justify-center" style={GLASS_CARD}>
                    <div className="w-8 h-8 rounded-full border-4 animate-spin" style={{ borderColor: "#FF9494", borderTopColor: "transparent" }} />
                  </div>
                ) : conflictCount === 0 ? (
                  <div className="rounded-[24px] p-10 text-center" style={GLASS_CARD}>
                    <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "rgba(34,197,94,0.12)" }}>
                      <CheckCircle className="w-8 h-8" style={{ color: "#22c55e" }} />
                    </div>
                    <p className="font-black mb-1" style={{ color: "#000" }}>Không phát hiện xung đột</p>
                    <p className="text-sm" style={{ color: "rgba(0,0,0,0.50)" }}>Các thành phần trong sản phẩm tương thích tốt với nhau!</p>
                  </div>
                ) : (
                  conflicts!.map((c, idx) => {
                    const isDanger = c.severity === "danger" || c.severity === "nguy_hiem";
                    return (
                      <div key={idx} className="rounded-[24px] p-5" style={isDanger ? { background: "rgba(255,240,240,0.85)", backdropFilter: "blur(12px)", border: "1px solid rgba(239,68,68,0.25)", boxShadow: "0 4px 24px rgba(239,68,68,0.06)" } : { background: "rgba(255,250,235,0.85)", backdropFilter: "blur(12px)", border: "1px solid rgba(234,179,8,0.25)", boxShadow: "0 4px 24px rgba(234,179,8,0.06)" }}>
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5" style={{ background: isDanger ? "rgba(239,68,68,0.12)" : "rgba(234,179,8,0.12)" }}>
                            <AlertTriangle className="w-4 h-4" style={{ color: isDanger ? "#dc2626" : "#ca8a04" }} />
                          </div>
                          <div className="flex-1">
                            <div className="flex flex-wrap gap-2 items-center mb-2">
                              <span className="font-black text-sm" style={{ color: isDanger ? "#7f1d1d" : "#713f12" }}>{c.conflict_type === "conflict" ? "Xung đột" : c.conflict_type === "separation" ? "Tách thời gian" : "Cảnh báo"}</span>
                              <span className="text-[10px] px-2.5 py-0.5 rounded-full font-black" style={{ background: isDanger ? "rgba(239,68,68,0.15)" : "rgba(234,179,8,0.15)", color: isDanger ? "#dc2626" : "#ca8a04" }}>{isDanger ? "Nguy hiểm" : "Cảnh báo"}</span>
                            </div>
                            <p className="text-sm mb-3" style={{ color: isDanger ? "#7f1d1d" : "#713f12" }}>{c.reason}</p>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-xs px-3 py-1.5 rounded-full font-semibold" style={{ background: "rgba(255,255,255,0.70)", color: isDanger ? "#7f1d1d" : "#713f12" }}>{c.ingredient_a?.name ?? "?"}</span>
                              <span className="font-black text-sm" style={{ color: isDanger ? "#ef4444" : "#ca8a04" }}>✕</span>
                              <span className="text-xs px-3 py-1.5 rounded-full font-semibold" style={{ background: "rgba(255,255,255,0.70)", color: isDanger ? "#7f1d1d" : "#713f12" }}>{c.ingredient_b?.name ?? "?"}</span>
                            </div>
                            {c.alternative_tip && <div className="rounded-xl p-3 mt-3" style={{ background: "rgba(255,255,255,0.55)" }}><p className="text-xs font-bold" style={{ color: isDanger ? "#7f1d1d" : "#713f12" }}>Gợi ý: {c.alternative_tip}</p></div>}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === "alternatives" && (
              <div className="space-y-4">
                {ingredients.filter((i) => i.ingredient.safety_level === "can_trong" || i.ingredient.safety_level === "nguy_co").length > 0 ? (
                  <>
                    <div className="rounded-[24px] p-5" style={GLASS_CARD}>
                      <p className="font-black mb-4 flex items-center gap-2" style={{ color: "#000" }}><ShieldCheck className="w-5 h-5" style={{ color: "#FF9494" }} /> Thành phần cần lưu ý</p>
                      <div className="space-y-3">
                        {ingredients.filter((i) => i.ingredient.safety_level === "can_trong" || i.ingredient.safety_level === "nguy_co").map((item, idx) => {
                          const ing = item.ingredient;
                          const ss = safetyStyle(ing.safety_level);
                          return (
                            <div key={idx} className="rounded-2xl p-4" style={{ background: "rgba(255,148,148,0.06)", border: "1px solid rgba(255,148,148,0.12)" }}>
                              <div className="flex items-start justify-between gap-2 mb-2">
                                <p className="font-bold text-sm" style={{ color: "#000" }}>{ing.name}</p>
                                <span className="text-xs px-2 py-0.5 rounded-full font-semibold flex-shrink-0" style={{ background: ss.bg, color: ss.color }}>{safetyLabel(ing.safety_level)}</span>
                              </div>
                              {ing.avoid_if && ing.avoid_if.length > 0 && <div className="space-y-1">{ing.avoid_if.slice(0, 2).map((a: string, i: number) => <p key={i} className="text-xs" style={{ color: "#dc2626" }}>✗ Tránh nếu: {a}</p>)}</div>}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    {conflicts && conflicts.filter((c) => c.alternative_tip).length > 0 && (
                      <div className="rounded-[24px] p-5" style={GLASS_CARD}>
                        <p className="font-black mb-4" style={{ color: "#000" }}>Gợi ý thay thế</p>
                        <div className="space-y-3">
                          {conflicts.filter((c) => c.alternative_tip).map((c, idx) => (
                            <div key={idx} className="rounded-2xl p-4" style={{ background: "rgba(255,148,148,0.06)", border: "1px solid rgba(255,148,148,0.12)" }}>
                              <p className="text-sm" style={{ color: "#000" }}>{c.alternative_tip}</p>
                              <p className="text-xs mt-1" style={{ color: "rgba(0,0,0,0.45)" }}>{c.ingredient_a?.name} + {c.ingredient_b?.name}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="rounded-[24px] p-10 text-center" style={GLASS_CARD}>
                    <div className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "rgba(255,148,148,0.10)" }}>
                      <Sparkles className="w-8 h-8" style={{ color: "#FF9494" }} />
                    </div>
                    <p className="font-black mb-1" style={{ color: "#000" }}>Thành phần đã tối ưu</p>
                    <p className="text-sm" style={{ color: "rgba(0,0,0,0.50)" }}>Không có thành phần nào cần cân nhắc thay thế</p>
                  </div>
                )}
                <button onClick={() => navigate("/routine")} className="lg:hidden w-full py-4 rounded-2xl font-black text-base transition-all active:scale-[0.98]" style={CTA_STYLE}>
                  Thêm vào routine
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}