import { useState, useMemo } from "react";
import { useNavigate, Link } from "react-router";
import {
  ArrowLeft, Package, AlertTriangle,
  ChevronRight, ScanLine, Search, X,
} from "lucide-react";
import { BottomNav } from "../../components/BottomNav";
import { useApi } from "../../../lib/use-api";
import type { ProductResponse, ConflictResponse } from "../../../lib/api-types";

const STICKY_HEADER: React.CSSProperties = {
  background: "rgba(255,255,255,0.85)",
  backdropFilter: "blur(18px)",
  WebkitBackdropFilter: "blur(18px)",
  borderColor: "rgba(255,200,200,0.18)",
};

const STICKY_SEARCH: React.CSSProperties = {
  background: "rgba(255,249,248,0.85)",
  backdropFilter: "blur(18px)",
  WebkitBackdropFilter: "blur(18px)",
  borderColor: "rgba(255,200,200,0.18)",
};

const WHITE_CARD: React.CSSProperties = {
  background: "rgba(255,255,255,0.70)",
  backdropFilter: "blur(16px)",
  WebkitBackdropFilter: "blur(16px)",
  border: "1px solid rgba(255,255,255,0.80)",
  boxShadow: "0 10px 40px rgba(52,20,24,0.06)",
};

const CATEGORIES = [
  { label: "Tất cả",          match: null },
  { label: "Làm sạch",        match: ["làm sạch", "cleanser", "sữa rửa", "foam"] },
  { label: "Dưỡng ẩm",        match: ["dưỡng ẩm", "moisturizer", "cream", "lotion"] },
  { label: "Treatment",       match: ["treatment", "serum", "essence", "ampoule"] },
  { label: "Kem chống nắng",  match: ["chống nắng", "sunscreen", "sunblock", "spf"] },
  { label: "Toner",           match: ["toner", "nước hoa hồng"] },
];

function scoreColor(score: number | null | undefined) {
  if (score == null) return { bg: "rgba(0,0,0,0.05)", color: "rgba(0,0,0,0.35)", bar: "#e5e7eb" };
  if (score >= 7)    return { bg: "rgba(34,197,94,0.12)",  color: "#15803d",  bar: "#22c55e" };
  if (score >= 4)    return { bg: "rgba(234,179,8,0.12)",  color: "#a16207",  bar: "#f59e0b" };
  return               { bg: "rgba(239,68,68,0.12)",   color: "#dc2626",  bar: "#ef4444" };
}

function SkeletonCard() {
  return (
    <div className="rounded-[24px] p-4 md:p-5 flex items-center md:flex-col md:items-start gap-3 md:gap-0 animate-pulse" style={WHITE_CARD}>
      <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl flex-shrink-0 md:mb-3" style={{ background: "rgba(255,148,148,0.10)" }} />
      <div className="flex-1 w-full space-y-2">
        <div className="h-3 rounded-full w-3/5" style={{ background: "rgba(0,0,0,0.06)" }} />
        <div className="h-2 rounded-full w-2/5" style={{ background: "rgba(0,0,0,0.04)" }} />
      </div>
    </div>
  );
}

function ProductCard({ product }: { product: ProductResponse }) {
  const sc = scoreColor(product.safety_score);
  return (
    <Link to={`/products/${product.id}/ingredients`} className="block h-full">
      <div
        className="group rounded-[24px] p-4 md:p-5 h-full cursor-pointer flex items-center gap-3 md:flex-col md:items-start md:gap-0 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(255,148,148,0.12)] active:scale-[0.98]"
        style={WHITE_CARD}
      >
        <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl flex items-center justify-center flex-shrink-0 md:mb-4 bg-[#FFF4F2]">
          <Package className="w-6 h-6 md:w-7 md:h-7" style={{ color: "#FF9494" }} />
        </div>
        <div className="flex-1 min-w-0 md:w-full md:flex-none">
          <p className="font-bold text-sm md:text-base leading-snug" style={{ color: "#171112", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>
            {product.name}
          </p>
          <p className="text-xs mt-0.5 truncate" style={{ color: "rgba(0,0,0,0.40)" }}>
            {product.brand ?? "Không rõ thương hiệu"} {product.category ? ` · ${product.category}` : ""}
          </p>
          {product.safety_score != null && (
            <div className="mt-2 md:mt-3">
              <div className="hidden md:block">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[10px] font-semibold" style={{ color: "rgba(0,0,0,0.40)" }}>An toàn</span>
                  <span className="text-xs font-black px-2 py-0.5 rounded-full tabular-nums" style={{ background: sc.bg, color: sc.color }}>{product.safety_score}/10</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.06)" }}>
                  <div className="h-full rounded-full transition-all duration-700" style={{ width: `${(product.safety_score / 10) * 100}%`, background: sc.bar }} />
                </div>
              </div>
              <div className="flex items-center gap-1.5 md:hidden">
                <div className="h-1.5 w-14 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.06)" }}>
                  <div className="h-full rounded-full" style={{ width: `${(product.safety_score / 10) * 100}%`, background: sc.bar }} />
                </div>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full tabular-nums" style={{ background: sc.bg, color: sc.color }}>{product.safety_score}</span>
              </div>
            </div>
          )}
        </div>
        <ChevronRight className="w-4 h-4 flex-shrink-0 md:hidden transition-transform duration-200 group-hover:translate-x-1" style={{ color: "rgba(0,0,0,0.20)" }} />
        <div className="hidden md:flex w-full justify-end mt-3">
          <ChevronRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" style={{ color: "rgba(0,0,0,0.25)" }} />
        </div>
      </div>
    </Link>
  );
}

function Chip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex-shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all duration-200 active:scale-95"
      style={active ? { background: "#FF9494", color: "#fff", boxShadow: "0 4px 12px rgba(255,148,148,0.35)" } : { background: "#FFFFFF", color: "rgba(0,0,0,0.55)", border: "1px solid rgba(0,0,0,0.08)" }}
    >
      {label}
    </button>
  );
}

export function ProductLibraryPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("Tất cả");

  const { data: products, loading: loadingProducts }  = useApi<ProductResponse[]>("/products/library");
  const { data: conflicts, loading: loadingConflicts } = useApi<ConflictResponse[]>("/products/conflicts");

  const conflictCount = conflicts?.length ?? 0;
  const productCount  = products?.length ?? 0;

  const filteredProducts = useMemo(() => {
    if (!products) return [];
    const q = search.toLowerCase().trim();
    const chip = CATEGORIES.find((c) => c.label === selectedCategory);
    const matchTerms = chip?.match ?? null;

    return products.filter((p: ProductResponse) => {
      const matchesSearch = !q || p.name.toLowerCase().includes(q) || (p.brand ?? "").toLowerCase().includes(q) || (p.category ?? "").toLowerCase().includes(q);
      const cat = (p.category ?? "").toLowerCase();
      const matchesCategory = !matchTerms || matchTerms.some((term) => cat.includes(term));
      return matchesSearch && matchesCategory;
    });
  }, [products, search, selectedCategory]);

  const headerTop = 73;

  return (
    <div
      className="min-h-dvh"
      style={{
        background: "linear-gradient(160deg, #ffb8b8 0%, #ffd4d4 30%, #FFF4F2 100%)",
        paddingBottom: "calc(6rem + env(safe-area-inset-bottom, 0px))"
      }}
    >
      <style>{`
        @keyframes conflict-glow {
          0%,100% { box-shadow: 0 0 0 0 rgba(239,68,68,0.30); }
          50%      { box-shadow: 0 0 0 6px rgba(239,68,68,0); }
        }
        .conflict-pulse { animation: conflict-glow 2.2s ease-out infinite; }
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      {/* ══════ Sticky header ══════ */}
      <div className="sticky top-0 z-20 border-b" style={STICKY_HEADER}>
        <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 py-4 flex items-center justify-between">
          <button
            onClick={() => navigate("/product-analysis")}
            aria-label="Quay lại"
            className="w-10 h-10 rounded-2xl flex items-center justify-center bg-white border border-black/10 hover:opacity-70 transition-all active:scale-95"
          >
            <ArrowLeft className="w-4 h-4" style={{ color: "#171112" }} />
          </button>
          <div className="text-center">
            <h1 className="font-black text-lg" style={{ color: "#000" }}>Thư viện sản phẩm</h1>
            <p className="text-xs" style={{ color: "rgba(0,0,0,0.40)" }}>{loadingProducts ? "Đang tải..." : `${productCount} sản phẩm`}</p>
          </div>
          <div className="w-10" />
        </div>
      </div>

      {/* ══════ Sticky search + category chips ══════ */}
      <div className="sticky z-10 border-b" style={{ top: `${headerTop}px`, ...STICKY_SEARCH }}>
        <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-3 pb-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute top-1/2 -translate-y-1/2 pointer-events-none" style={{ left: "16px", color: "rgba(0,0,0,0.40)" }} />
            <input
              type="text"
              placeholder="Tìm theo tên, thương hiệu, loại..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pr-10 py-2.5 rounded-2xl text-sm outline-none transition-all"
              style={{ paddingLeft: "44px", background: "rgba(255,255,255,0.9)", border: "1.5px solid rgba(0,0,0,0.07)", color: "#000" }}
              onFocus={(e) => { e.currentTarget.style.border = "1.5px solid #FF9494"; e.currentTarget.style.boxShadow = "0 0 0 3px rgba(255,148,148,0.10)"; }}
              onBlur={(e) => { e.currentTarget.style.border = "1.5px solid rgba(0,0,0,0.07)"; e.currentTarget.style.boxShadow = "none"; }}
            />
            {search && (
              <button onClick={() => setSearch("")} aria-label="Xóa tìm kiếm" className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full flex items-center justify-center transition-colors hover:bg-black/5">
                <X className="w-4 h-4" style={{ color: "rgba(0,0,0,0.40)" }} />
              </button>
            )}
          </div>
          <div className="flex gap-2 overflow-x-auto hide-scrollbar mt-4 pb-0.5">
            {CATEGORIES.map((cat) => (
              <Chip key={cat.label} label={cat.label} active={selectedCategory === cat.label} onClick={() => setSelectedCategory(cat.label)} />
            ))}
          </div>
        </div>
      </div>

      {/* ══════ Main content ══════ */}
      <div className="max-w-5xl mx-auto w-full px-4 sm:px-6 pt-5 space-y-5">
        <div className="grid grid-cols-2 gap-4">
          {[
            { value: productCount, label: "sản phẩm đã lưu", color: "#FF9494", onClick: undefined },
            { value: loadingConflicts ? "—" : conflictCount, label: conflictCount > 0 ? "xung đột · Xem →" : "xung đột", color: conflictCount > 0 ? "#dc2626" : "rgba(0,0,0,0.50)", onClick: () => navigate("/products/conflicts") },
          ].map((stat, i) => (
            <button
              key={i} onClick={stat.onClick} disabled={!stat.onClick}
              className="rounded-[20px] p-4 text-left transition-all active:scale-[0.98] hover:-translate-y-1 hover:shadow-lg col-span-1"
              style={{ ...WHITE_CARD, cursor: stat.onClick ? "pointer" : "default" }}
            >
              <p className="font-black text-2xl tabular-nums" style={{ color: stat.color }}>{stat.value}</p>
              <p className="text-xs mt-0.5" style={{ color: stat.color === "#FF9494" ? "rgba(0,0,0,0.45)" : stat.color }}>{stat.label}</p>
            </button>
          ))}
        </div>

        {!loadingConflicts && conflictCount > 0 && (
          <button
            onClick={() => navigate("/products/conflicts")}
            className="w-full rounded-[20px] p-4 flex items-center gap-3 text-left transition-all duration-300 active:scale-[0.99] hover:-translate-y-0.5"
            style={{ background: "rgba(255,245,245,0.85)", backdropFilter: "blur(12px)", border: "1px solid rgba(239,68,68,0.20)", boxShadow: "0 4px 20px rgba(239,68,68,0.06)" }}
          >
            <div className="conflict-pulse w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(239,68,68,0.10)" }}>
              <AlertTriangle className="w-5 h-5" style={{ color: "#dc2626" }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-bold text-sm" style={{ color: "#7f1d1d" }}>Phát hiện {conflictCount} xung đột tiềm ẩn</p>
              <p className="text-xs" style={{ color: "#991b1b" }}>Nhấn để xem chi tiết và khuyến nghị xử lý</p>
            </div>
            <ChevronRight className="w-4 h-4 flex-shrink-0" style={{ color: "#dc2626" }} />
          </button>
        )}

        {loadingProducts ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => <SkeletonCard key={i} />)}
          </div>
        ) : productCount === 0 ? (
          <div className="rounded-[32px] py-12 px-8 flex flex-col items-center text-center" style={WHITE_CARD}>
            <div className="relative flex items-center justify-center mb-6" style={{ width: 96, height: 96 }}>
              <div className="absolute inset-0 rounded-full animate-pulse" style={{ background: "rgba(255,148,148,0.08)" }} />
              <div className="absolute rounded-full" style={{ inset: 12, background: "rgba(255,148,148,0.13)" }} />
              <div className="relative w-14 h-14 rounded-full bg-[#FFF4F2] flex items-center justify-center">
                <Package className="w-7 h-7" style={{ color: "#FF9494" }} />
              </div>
            </div>
            <p className="font-black text-xl mb-2" style={{ color: "#171112" }}>Thư viện trống</p>
            <p className="text-sm mb-7 max-w-xs leading-relaxed" style={{ color: "rgba(0,0,0,0.45)" }}>
              Quét nhãn thành phần sản phẩm đầu tiên để bắt đầu phân tích với AI
            </p>
            <button
              onClick={() => navigate("/products/scan")}
              className="px-8 py-3 rounded-full font-bold text-sm transition-all active:scale-95 hover:-translate-y-0.5"
              style={{ background: "linear-gradient(135deg, #FF9494 0%, #FF8A8A 100%)", color: "#171112", boxShadow: "0 10px 24px rgba(255,148,148,0.30)" }}
            >
              Quét sản phẩm đầu tiên
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-[24px] py-12 px-8 flex flex-col items-center text-center" style={WHITE_CARD}>
            <div className="w-14 h-14 rounded-full bg-[#FFF4F2] flex items-center justify-center mb-4">
              <Search className="w-6 h-6" style={{ color: "#FF9494" }} />
            </div>
            <p className="font-bold text-base mb-1" style={{ color: "#171112" }}>Không có kết quả</p>
            <p className="text-sm mb-4" style={{ color: "rgba(0,0,0,0.45)" }}>Thử từ khoá khác hoặc chọn danh mục "Tất cả"</p>
            <button onClick={() => { setSearch(""); setSelectedCategory("Tất cả"); }} className="px-5 py-2 rounded-full text-xs font-bold transition-all active:scale-95" style={{ background: "#FFF4F2", color: "#FF9494" }}>
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-5">
            {filteredProducts.map((product: ProductResponse) => <ProductCard key={product.id} product={product} />)}
          </div>
        )}

        {productCount > 0 && (
          <button
            onClick={() => navigate("/products/scan")}
            className="w-full rounded-[20px] py-4 flex items-center justify-center gap-2 border-2 border-dashed transition-all active:scale-[0.98] hover:border-[#FF9494] hover:bg-[#FFF4F2] group"
            style={{ borderColor: "rgba(255,148,148,0.30)", color: "#FF9494", background: "transparent" }}
          >
            <ScanLine className="w-4 h-4 transition-transform duration-200 group-hover:-translate-y-0.5" />
            <span className="font-semibold text-sm">Thêm sản phẩm khác</span>
          </button>
        )}
      </div>
      <BottomNav />
    </div>
  );
}