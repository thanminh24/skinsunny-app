import { Link } from "react-router";
import {
  Camera, BookOpen, AlertTriangle, Package,
  ChevronRight, Sparkles, Zap,
} from "lucide-react";
import { BottomNav } from "../../components/BottomNav";
import { useApi } from "../../../lib/use-api";
import type { ProductResponse, ConflictResponse } from "../../../lib/api-types";

/* ─── Style tokens ────────────────────────────────────────── */
const WHITE_CARD: React.CSSProperties = {
  background: "#FFFFFF",
  borderRadius: "24px",
  border: "1px solid rgba(0,0,0,0.03)",
  boxShadow: "0 4px 24px rgba(0,0,0,0.02)",
};

const SCAN_CARD: React.CSSProperties = {
  background: "linear-gradient(135deg, #FF9494 0%, #FF8A8A 100%)",
  borderRadius: "24px",
  boxShadow: "0 12px 32px rgba(255,148,148,0.35)",
  border: "none",
};

const STICKY_HEADER: React.CSSProperties = {
  background: "rgba(255,255,255,0.85)",
  backdropFilter: "blur(18px)",
  WebkitBackdropFilter: "blur(18px)",
  borderColor: "rgba(255,200,200,0.18)",
};

/* ─── Skeleton shimmer row ────────────────────────────────── */
function SkeletonRow() {
  return (
    <div className="flex items-center gap-3 py-3 animate-pulse">
      <div className="w-10 h-10 rounded-xl flex-shrink-0" style={{ background: "rgba(255,148,148,0.12)" }} />
      <div className="flex-1 space-y-2">
        <div className="h-3 rounded-full w-3/5" style={{ background: "rgba(255,148,148,0.12)" }} />
        <div className="h-2 rounded-full w-2/5" style={{ background: "rgba(255,148,148,0.08)" }} />
      </div>
    </div>
  );
}

/* ─── Recent product row ──────────────────────────────────── */
function ProductRow({ p }: { p: ProductResponse }) {
  return (
    <Link to={`/products/${p.id}/ingredients`} className="block">
      <div className="flex items-center gap-3 py-3 rounded-2xl px-3 -mx-3 transition-colors duration-150 hover:bg-[#FFF4F2] active:bg-[#FFE8E8] cursor-pointer">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-[#FFF4F2]">
          <Package className="w-5 h-5" style={{ color: "#FF9494" }} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-sm truncate" style={{ color: "#171112" }}>{p.name}</p>
          <p className="text-xs truncate font-medium mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>
            {p.brand ?? "Không rõ thương hiệu"}
          </p>
        </div>
        {p.safety_score != null && (
          <span
            className="text-xs font-black flex-shrink-0 px-2.5 py-1 rounded-lg tabular-nums bg-[#FFF4F2]"
            style={{ color: "#FF9494" }}
          >
            {p.safety_score}
          </span>
        )}
        <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: "rgba(0,0,0,0.20)" }} />
      </div>
    </Link>
  );
}

/* ─── How it works step ───────────────────────────────────── */
function Step({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-6 h-6 rounded-full bg-[#FFF4F2] flex items-center justify-center flex-shrink-0">
        <span className="text-xs font-black" style={{ color: "#FF9494" }}>{n}</span>
      </div>
      <p className="text-sm font-medium" style={{ color: "#171112" }}>{text}</p>
    </div>
  );
}

/* ─── Main page ───────────────────────────────────────────── */
export function ProductAnalysisPage() {
  const { data: products, loading: loadingProducts } = useApi<ProductResponse[]>("/products/library");
  const { data: conflicts, loading: loadingConflicts } = useApi<ConflictResponse[]>("/products/conflicts");

  const productCount  = products?.length ?? 0;
  const conflictCount = conflicts?.length ?? 0;
  const dangerCount   = conflicts?.filter(
    (c: ConflictResponse) => c.severity === "danger" || c.severity === "nguy_hiem",
  ).length ?? 0;
  const recentProducts = products?.slice(0, 4) ?? [];
  const hasProducts    = !loadingProducts && productCount > 0;

  return (
    <div
      className="min-h-dvh"
      style={{
        background: "linear-gradient(160deg, #ffb8b8 0%, #ffd4d4 30%, #FFF4F2 100%)",
        paddingBottom: "calc(6rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      {/* ══════════════════════════════════════════════════════
          STICKY HEADER
      ══════════════════════════════════════════════════════ */}
      <div
        className="sticky top-0 z-20 border-b px-4 md:px-8 py-4 flex items-center justify-between"
        style={STICKY_HEADER}
      >
        <div className="max-w-6xl mx-auto w-full flex items-center justify-between gap-4">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="font-black text-xl md:text-2xl tracking-tight truncate" style={{ color: "#171112" }}>
              Phân tích sản phẩm
            </h1>
            <p className="text-xs md:text-sm font-medium truncate" style={{ color: "rgba(0,0,0,0.45)" }}>
              Quét &amp; kiểm tra thành phần mỹ phẩm
            </p>
          </div>

          <div className="flex-shrink-0">
            <span
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-bold bg-white border"
              style={{ color: "#171112", borderColor: "rgba(255,148,148,0.2)" }}
            >
              <Package className="w-3.5 h-3.5" style={{ color: "#FF9494" }} />
              <span className="hidden sm:inline">{loadingProducts ? "Đang tải..." : `${productCount} sản phẩm`}</span>
              <span className="sm:hidden">{productCount}</span>
            </span>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-8 pt-6">
        
        {/* ══════════════════════════════════════════════════════
            RESPONSIVE CSS GRID
        ══════════════════════════════════════════════════════ */}
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6 items-start">

          {/* ── Col 1 · SCAN ── */}
          <Link to="/products/scan" className="col-span-1 lg:col-start-1 lg:row-start-1 block h-full">
            <div
              className="p-6 flex flex-col items-center text-center gap-3
                cursor-pointer transition-all duration-300 h-full min-h-[180px] justify-center
                hover:-translate-y-1 hover:shadow-[0_20px_48px_rgba(255,148,148,0.42)]
                active:scale-[0.98]"
              style={SCAN_CARD}
            >
              <div
                className="w-12 h-12 rounded-full flex items-center justify-center shadow-inner"
                style={{ background: "rgba(255,255,255,0.25)" }}
              >
                <Camera className="w-6 h-6" style={{ color: "#FFFFFF" }} />
              </div>
              <div>
                <p className="font-bold text-base md:text-lg" style={{ color: "#FFFFFF" }}>
                  Quét sản phẩm
                </p>
                <p className="text-xs md:text-sm font-medium mt-1" style={{ color: "rgba(255,255,255,0.8)" }}>
                  OCR nhận thành phần
                </p>
              </div>
            </div>
          </Link>

          {/* ── Col 2 · LIBRARY ── */}
          <Link to="/products/library" className="col-span-1 lg:col-start-2 lg:row-start-1 block h-full">
            <div
              className="p-6 flex flex-col items-center text-center gap-3
                cursor-pointer transition-all duration-300 h-full min-h-[180px] justify-center
                hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(255,148,148,0.12)]
                active:scale-[0.98]"
              style={WHITE_CARD}
            >
              <div className="w-12 h-12 rounded-full bg-[#FFF4F2] flex items-center justify-center">
                <BookOpen className="w-6 h-6" style={{ color: "#FF9494" }} />
              </div>
              <div>
                <p className="font-bold text-base md:text-lg" style={{ color: "#171112" }}>
                  Thư viện
                </p>
                <p className="text-xs md:text-sm font-medium mt-1" style={{ color: "rgba(0,0,0,0.45)" }}>
                  {loadingProducts ? "..." : `${productCount} đã lưu`}
                </p>
              </div>
            </div>
          </Link>

          {/* ── Col 3 · EMPTY / RECENT ── */}
          <div
            className="col-span-2 lg:col-span-1 lg:col-start-3 lg:row-start-1 lg:row-span-2 h-full flex flex-col
              transition-all duration-300 hover:shadow-[0_16px_40px_rgba(255,148,148,0.12)]"
            style={{
              background: "rgba(255,255,255,0.8)",
              backdropFilter: "blur(12px)",
              borderRadius: "24px",
              border: "1px solid rgba(255,255,255,0.9)",
              boxShadow: "0 4px 24px rgba(52,20,24,0.04)"
            }}
          >
            {loadingProducts && (
              <div className="p-6 space-y-1">
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </div>
            )}

            {!loadingProducts && productCount === 0 && (
              <div className="p-8 flex flex-1 flex-col items-center text-center justify-center min-h-[320px]">
                {/* Visual Icon */}
                <div className="relative flex items-center justify-center w-24 h-24 mb-6">
                  <div className="absolute inset-0 rounded-full bg-[#FFF4F2] animate-pulse" />
                  <div className="absolute inset-3 rounded-full bg-[#FFE8E8]" />
                  <div className="relative w-12 h-12 rounded-full bg-white flex items-center justify-center shadow-sm">
                    <Package className="w-6 h-6" style={{ color: "#FF9494" }} />
                  </div>
                </div>
                
                <h3 className="font-black text-xl mb-2" style={{ color: "#171112" }}>Chưa có sản phẩm</h3>
                <p className="text-sm font-medium leading-relaxed px-4 mb-8" style={{ color: "rgba(0,0,0,0.45)" }}>
                  Quét nhãn thành phần để AI phân tích an toàn và xung đột
                </p>
                <Link to="/products/scan" className="w-full">
                  <button
                    className="w-full py-3.5 rounded-full font-bold text-sm transition-all active:scale-95 hover:-translate-y-0.5"
                    style={{
                      background: "#FF9494",
                      color: "#171112",
                      boxShadow: "0 8px 24px rgba(255,148,148,0.30)",
                    }}
                  >
                    Quét sản phẩm đầu tiên
                  </button>
                </Link>
              </div>
            )}

            {hasProducts && (
              <div className="p-6 flex-1 flex flex-col">
                <div className="flex items-center justify-between mb-4">
                  <p className="font-black text-base" style={{ color: "#171112" }}>Đã quét gần đây</p>
                  <Link to="/products/library">
                    <span className="text-xs font-bold transition-opacity hover:opacity-60" style={{ color: "#FF9494" }}>
                      Xem tất cả
                    </span>
                  </Link>
                </div>
                <div className="divide-y flex-1" style={{ borderColor: "rgba(0,0,0,0.04)" }}>
                  {recentProducts.map((p) => (
                    <ProductRow key={p.id} p={p} />
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* ── Col 4 · HOW IT WORKS & CONFLICTS ── */}
          <div className="col-span-2 lg:col-span-2 lg:col-start-1 lg:row-start-2 flex flex-col gap-4 md:gap-6 h-full">
            
            {/* Conflict Alert Banner */}
            {!loadingConflicts && conflictCount > 0 && (
              <Link to="/products/conflicts" className="block w-full">
                <div
                  className="rounded-[24px] p-5 flex items-center gap-4 cursor-pointer
                    transition-all duration-300 active:scale-[0.99] hover:-translate-y-0.5"
                  style={{
                    background: dangerCount > 0 ? "rgba(255,245,245,0.85)" : "rgba(255,251,235,0.85)",
                    backdropFilter: "blur(12px)",
                    border: dangerCount > 0 ? "1px solid rgba(239,68,68,0.15)" : "1px solid rgba(234,179,8,0.18)",
                    boxShadow: dangerCount > 0 ? "0 4px 20px rgba(239,68,68,0.06)" : "0 4px 20px rgba(234,179,8,0.06)",
                  }}
                >
                  <div
                    className="w-12 h-12 rounded-full flex items-center justify-center flex-shrink-0"
                    style={{ background: dangerCount > 0 ? "rgba(239,68,68,0.10)" : "rgba(234,179,8,0.10)" }}
                  >
                    {dangerCount > 0
                      ? <Zap className="w-6 h-6" style={{ color: "#dc2626" }} />
                      : <AlertTriangle className="w-6 h-6" style={{ color: "#ca8a04" }} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-base" style={{ color: dangerCount > 0 ? "#7f1d1d" : "#713f12" }}>
                      Phát hiện {conflictCount} xung đột
                      {dangerCount > 0 ? ` · ${dangerCount} nguy hiểm` : ""}
                    </p>
                    <p className="text-sm font-medium mt-0.5" style={{ color: dangerCount > 0 ? "#991b1b" : "#92400e" }}>
                      Nhấn để xem chi tiết và khuyến nghị xử lý
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 flex-shrink-0" style={{ color: dangerCount > 0 ? "#dc2626" : "#ca8a04" }} />
                </div>
              </Link>
            )}

            {/* How It Works Card */}
            <div 
              className="p-6 md:p-8 flex-1 rounded-[24px]" 
              style={{
                background: "rgba(255,255,255,0.8)",
                backdropFilter: "blur(12px)",
                border: "1px solid rgba(255,255,255,0.9)",
                boxShadow: "0 4px 24px rgba(52,20,24,0.04)"
              }}
            >
              <div className="flex items-center gap-2 mb-6">
                <Sparkles className="w-5 h-5" style={{ color: "#FF9494" }} />
                <p className="font-bold text-base" style={{ color: "#FF9494" }}>
                  Cách hoạt động
                </p>
              </div>
              <div className="space-y-4">
                <Step n={1} text="Quét nhãn thành phần bằng camera" />
                <Step n={2} text="AI đọc và phân tích INCI" />
                <Step n={3} text="Phát hiện xung đột & thành phần rủi ro" />
                <Step n={4} text="Nhận gợi ý thay thế an toàn hơn" />
              </div>
            </div>
          </div>

        </div>
      </div>

      <BottomNav />
    </div>
  );
}