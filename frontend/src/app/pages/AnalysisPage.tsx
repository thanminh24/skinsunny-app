import { useState, useRef, useEffect } from "react";
import type { ElementType } from "react";
import { Link } from "react-router";
import {
  ScanLine,
  Camera,
  Upload,
  AlertTriangle,
  CheckCircle,
  Info,
  Pill,
  Package,
  Clock,
  Trash2,
  ChevronDown,
  ChevronUp,
  Zap,
  ArrowLeft,
} from "lucide-react";
import { BottomNav, HomeButton } from "../components/BottomNav";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { apiClient } from "../../lib/api-client";

type IngredientStatus = "safe" | "irritant" | "allergen" | "overlap" | "active";

interface Ingredient {
  name: string;
  status: IngredientStatus;
  note?: string;
}

interface ScannedProduct {
  id: string;
  name: string;
  brand: string;
  type: "cosmetic" | "medicine";
  scannedAt: string;
  ingredients: Ingredient[];
  warnings: string[];
}

type TabType = "scan" | "saved";

/** Map API safety rating strings to our internal IngredientStatus type. */
function mapSafetyToStatus(rating: string | undefined): IngredientStatus {
  switch (rating?.toLowerCase()) {
    case "safe":
      return "safe";
    case "irritant":
    case "irritating":
      return "irritant";
    case "allergen":
    case "allergic":
      return "allergen";
    case "active":
      return "active";
    case "overlap":
      return "overlap";
    default:
      return "safe";
  }
}

const statusConfig: Record<IngredientStatus, { label: string; color: string; bg: string; icon: ElementType }> = {
  safe: { label: "An toàn", color: "#22c55e", bg: "rgba(34,197,94,0.10)", icon: CheckCircle },
  irritant: { label: "Gây kích ứng", color: "#FF9494", bg: "rgba(255,148,148,0.12)", icon: AlertTriangle },
  allergen: { label: "Dễ dị ứng", color: "#f97316", bg: "rgba(249,115,22,0.10)", icon: AlertTriangle },
  overlap: { label: "Trùng công hiệu", color: "#a855f7", bg: "rgba(168,85,247,0.10)", icon: Zap },
  active: { label: "Hoạt chất mạnh", color: "#3b82f6", bg: "rgba(59,130,246,0.10)", icon: Info },
};

export function AnalysisPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<TabType>("scan");
  const [scanMode, setScanMode] = useState<"idle" | "scanning" | "result">("idle");
  const [scanType, setScanType] = useState<"cosmetic" | "medicine">("cosmetic");
  const [scanResult, setScanResult] = useState<ScannedProduct | null>(null);
  const [savedProducts, setSavedProducts] = useState<ScannedProduct[]>(() => {
    try {
      const stored = localStorage.getItem("saved_products");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [expandedIngredients, setExpandedIngredients] = useState<string | null>(null);

  // Persist saved products to localStorage whenever they change
  useEffect(() => {
    localStorage.setItem("saved_products", JSON.stringify(savedProducts));
  }, [savedProducts]);

  /** Trigger hidden file input, then upload the selected image to the scan-ocr endpoint. */
  const handleScan = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setScanMode("scanning");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("product_type", scanType);

      const { data } = await apiClient.post("/products/scan-ocr", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      // Parse ingredient list from OCR response and fetch detail for each
      // eslint-disable-next-line @typescript-eslint/no-explicit-any -- API response shape is not strictly typed at this layer
      const rawIngredients: any[] = data.ingredients ?? data.parsed_ingredients ?? [];

      const ingredients: Ingredient[] = await Promise.all(
        rawIngredients.map(async (ing: any): Promise<Ingredient> => {
          if (typeof ing === "string") {
            return {
              name: ing,
              status: "safe",
            };
          }

          const ingId = ing.id ?? ing.ingredient_id;
          if (ingId) {
            try {
              const { data: detail } = await apiClient.get(`/products/ingredients/${ingId}`);
              return {
                name: detail.name ?? ing.name ?? "",
                status: mapSafetyToStatus(detail.safety_rating ?? detail.status),
                note: detail.note ?? detail.warning ?? detail.description,
              };
            } catch {
              // Fall back to whatever the scan response provided
              return {
                name: ing.name ?? "",
                status: mapSafetyToStatus(ing.status ?? ing.safety_rating),
                note: ing.note ?? ing.warning,
              };
            }
          }
          // No ID — use raw scan data directly
          return {
            name: ing.name ?? "",
            status: mapSafetyToStatus(ing.status ?? ing.safety_rating),
            note: ing.note ?? ing.warning,
          };
        })
      );

      // Build conflict warnings from the conflicts endpoint
      let warnings: string[] = [];
      try {
        const { data: conflictsData } = await apiClient.get("/products/conflicts");
        // eslint-disable-next-line @typescript-eslint/no-explicit-any -- response shape not strictly typed
        const conflictList: any[] = conflictsData.conflicts ?? conflictsData ?? [];
        const ingredientNames = ingredients.map((i) => i.name.toLowerCase());

        conflictList.forEach((conflict: any) => {
          const a = (conflict.ingredient_a ?? conflict.a ?? "").toLowerCase();
          const b = (conflict.ingredient_b ?? conflict.b ?? "").toLowerCase();
          const hasA = ingredientNames.some((n) => n.includes(a));
          const hasB = ingredientNames.some((n) => n.includes(b));
          if (hasA && hasB) {
            warnings.push(
              conflict.warning ??
                conflict.message ??
                `⚠️ ${conflict.ingredient_a ?? a} + ${conflict.ingredient_b ?? b}: Có thể gây tương tác không mong muốn.`
            );
          }
        });
      } catch {
        // Conflicts endpoint is non-critical — proceed without warnings
      }

      const result: ScannedProduct = {
        id: data.id ?? Date.now().toString(),
        name: data.name ?? data.product_name ?? "Sản phẩm không xác định",
        brand: data.brand ?? data.manufacturer ?? "",
        type: data.type ?? scanType,
        scannedAt: new Date().toISOString(),
        ingredients,
        warnings,
      };

      setScanResult(result);
      setScanMode("result");
      toast.success("Quét thành phần thành công!");
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ??
          err?.response?.data?.detail ??
          err?.message ??
          "Lỗi khi quét sản phẩm"
      );
      setScanMode("idle");
    } finally {
      // Reset file input so re-selecting the same file triggers change again
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSave = () => {
    if (!scanResult) return;
    setSavedProducts((prev) => [scanResult, ...prev]);
    toast.success("Đã lưu sản phẩm vào danh sách!");
    setScanMode("idle");
    setScanResult(null);
    setActiveTab("saved");
  };

  const handleDelete = (id: string) => {
    setSavedProducts((prev) => prev.filter((p) => p.id !== id));
    toast.success("Đã xóa sản phẩm");
  };

  const ingredientCounts = (ingredients: Ingredient[]) => ({
    safe: ingredients.filter(i => i.status === "safe").length,
    warn: ingredients.filter(i => i.status !== "safe").length,
  });

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      {/* Header */}
      <div
        className="sticky top-0 z-10 px-5 md:px-8 pt-12 pb-3"
        style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)" }}
      >
        <div className="flex items-center justify-between mb-3">
          <button onClick={() => navigate(-1)} aria-label="Quay lại">
            <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
              <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
            </div>
          </button>
          <h1 className="font-bold text-lg" style={{ color: "#000000" }}>Phân tích mỹ phẩm</h1>
          <HomeButton />
        </div>
        {/* Tabs */}
        <div
          className="flex gap-2 pb-3"
          style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}
        >
          {[
            { id: "scan" as TabType, label: "Quét sản phẩm" },
            { id: "saved" as TabType, label: `Đã lưu (${savedProducts.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className="px-4 py-2 rounded-full text-sm font-semibold transition-all duration-200"
              style={{
                background: activeTab === tab.id ? "#FF9494" : "#FFFFFF",
                color: activeTab === tab.id ? "#000000" : "rgba(0,0,0,0.45)",
                border: activeTab === tab.id ? "none" : "1.5px solid rgba(0,0,0,0.10)",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── TAB: Quét sản phẩm ── */}
      {activeTab === "scan" && (
        <div className="container-fluid px-3 pb-32 pt-4" style={{ maxWidth: "900px", margin: "0 auto" }}>
          {/* Hidden file input for image upload */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            accept="image/*"
            capture="environment"
            className="hidden"
          />

          {/* Legend */}
          <div
            className="rounded-2xl p-4"
            style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
          >
            <p className="text-xs font-semibold mb-3" style={{ color: "rgba(0,0,0,0.45)" }}>
              Phân loại thành phần
            </p>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(statusConfig).map(([key, cfg]) => (
                <div key={key} className="flex items-center gap-2">
                  <div
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ background: cfg.color }}
                  />
                  <span className="text-xs" style={{ color: "rgba(0,0,0,0.60)" }}>{cfg.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Scan type selector */}
          {scanMode === "idle" && (
            <div>
              <p className="text-xs font-semibold mb-2" style={{ color: "rgba(0,0,0,0.40)" }}>
                Loại sản phẩm muốn quét
              </p>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: "cosmetic" as const, label: "Mỹ phẩm", icon: Package, desc: "Serum, kem, toner..." },
                  { id: "medicine" as const, label: "Thuốc da liễu", icon: Pill, desc: "Retinoid, kháng sinh..." },
                ].map((type) => (
                  <button
                    key={type.id}
                    onClick={() => setScanType(type.id)}
                    className="rounded-2xl p-4 text-left transition-all duration-200"
                    style={{
                      background: scanType === type.id ? "#FFF4F2" : "#FFFFFF",
                      border: scanType === type.id ? "2px solid #FF9494" : "2px solid rgba(0,0,0,0.06)",
                    }}
                  >
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center mb-2"
                      style={{ background: scanType === type.id ? "#FF9494" : "#F1D1D3" }}
                    >
                      <type.icon className="w-5 h-5" style={{ color: "#000000" }} strokeWidth={1.5} />
                    </div>
                    <p className="font-bold text-sm" style={{ color: "#000000" }}>{type.label}</p>
                    <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>{type.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Scan area */}
          {scanMode === "idle" && (
            <div
              className="rounded-2xl p-8 flex flex-col items-center text-center"
              style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
            >
              <div
                className="w-24 h-24 rounded-2xl flex items-center justify-center mb-4"
                style={{ background: "#FFF4F2", border: "2px dashed #F1D1D3" }}
              >
                <ScanLine className="w-12 h-12" style={{ color: "#FF9494" }} strokeWidth={1.5} />
              </div>
              <h3 className="font-bold mb-1" style={{ color: "#000000" }}>
                Quét nhãn thành phần
              </h3>
              <p className="text-sm mb-5" style={{ color: "rgba(0,0,0,0.50)" }}>
                Đặt nhãn thành phần {scanType === "medicine" ? "thuốc" : "mỹ phẩm"} vào khung hình, AI sẽ tự động nhận diện và phân tích
              </p>
              <div className="flex gap-3 w-full">
                <button
                  onClick={handleScan}
                  className="flex-1 py-3 rounded-2xl flex items-center justify-center gap-2 font-semibold transition-all active:scale-95"
                  style={{ background: "#000000", color: "#FFFFFF" }}
                >
                  <Camera className="w-5 h-5" strokeWidth={1.5} />
                  Chụp ảnh
                </button>
                <button
                  onClick={handleScan}
                  className="flex-1 py-3 rounded-2xl flex items-center justify-center gap-2 font-semibold transition-all active:scale-95"
                  style={{ background: "#FFF4F2", color: "#000000", border: "1.5px solid #F1D1D3" }}
                >
                  <Upload className="w-5 h-5" strokeWidth={1.5} />
                  Tải ảnh lên
                </button>
              </div>
            </div>
          )}

          {/* Scanning animation */}
          {scanMode === "scanning" && (
            <div
              className="rounded-2xl p-8 flex flex-col items-center text-center"
              style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
            >
              <div
                className="w-24 h-24 rounded-2xl flex items-center justify-center mb-4 relative"
                style={{ background: "#FFF4F2" }}
              >
                {/* Scanning beam animation */}
                <ScanLine className="w-12 h-12" style={{ color: "#FF9494" }} strokeWidth={1.5} />
                <div
                  className="absolute inset-0 rounded-2xl border-2"
                  style={{
                    borderColor: "#FF9494",
                    animation: "pulse 1s ease-in-out infinite",
                  }}
                />
              </div>
              <h3 className="font-bold mb-1" style={{ color: "#000000" }}>Đang phân tích...</h3>
              <p className="text-sm mb-4" style={{ color: "rgba(0,0,0,0.50)" }}>
                AI đang nhận diện thành phần và kiểm tra cơ sở dữ liệu
              </p>
              {/* Animated dots */}
              <div className="flex gap-1.5">
                {[0, 1, 2].map(i => (
                  <div
                    key={i}
                    className="w-2 h-2 rounded-full"
                    style={{
                      background: "#FF9494",
                      animation: `bounce 0.6s ease-in-out ${i * 0.2}s infinite`,
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Scan result */}
          {scanMode === "result" && scanResult && (
            <div className="space-y-4">
              {/* Product header */}
              <div
                className="rounded-2xl p-5"
                style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
              >
                <div className="flex items-start gap-3 mb-4">
                  <div
                    className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: scanResult.type === "medicine" ? "#FFF4F2" : "#F1D1D3" }}
                  >
                    {scanResult.type === "medicine"
                      ? <Pill className="w-6 h-6" style={{ color: "#FF9494" }} strokeWidth={1.5} />
                      : <Package className="w-6 h-6" style={{ color: "#000000" }} strokeWidth={1.5} />
                    }
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-bold" style={{ color: "#000000" }}>{scanResult.name}</h3>
                      <span
                        className="text-xs px-2 py-0.5 rounded-full"
                        style={{
                          background: scanResult.type === "medicine" ? "#FFF4F2" : "#F1D1D3",
                          color: "#000000",
                        }}
                      >
                        {scanResult.type === "medicine" ? "💊 Thuốc" : "💄 Mỹ phẩm"}
                      </span>
                    </div>
                    <p className="text-sm" style={{ color: "rgba(0,0,0,0.50)" }}>{scanResult.brand}</p>
                  </div>
                </div>

                {/* Summary */}
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { val: scanResult.ingredients.length, label: "Thành phần" },
                    { val: ingredientCounts(scanResult.ingredients).warn, label: "Cần lưu ý", color: "#FF9494" },
                    { val: scanResult.warnings.length, label: "Cảnh báo", color: "#f97316" },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="text-center rounded-xl p-3"
                      style={{ background: "#FFF4F2" }}
                    >
                      <p className="font-bold text-lg" style={{ color: item.color || "#000000" }}>{item.val}</p>
                      <p className="text-xs" style={{ color: "rgba(0,0,0,0.45)" }}>{item.label}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Warnings */}
              {scanResult.warnings.length > 0 && (
                <div
                  className="rounded-2xl p-4"
                  style={{ background: "#FFF4F2", border: "1.5px solid #FF9494" }}
                >
                  <div className="flex items-center gap-2 mb-3">
                    <AlertTriangle className="w-5 h-5" style={{ color: "#FF9494" }} />
                    <p className="font-bold text-sm" style={{ color: "#000000" }}>Cảnh báo tương tác</p>
                  </div>
                  <div className="space-y-2">
                    {scanResult.warnings.map((w, i) => (
                      <p key={i} className="text-sm" style={{ color: "rgba(0,0,0,0.70)" }}>{w}</p>
                    ))}
                  </div>
                </div>
              )}

              {/* Ingredient list */}
              <div
                className="rounded-2xl overflow-hidden"
                style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
              >
                <div className="px-5 py-4" style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
                  <p className="font-semibold" style={{ color: "#000000" }}>Danh sách thành phần</p>
                  <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.40)" }}>
                    Sắp xếp theo nồng độ (cao → thấp)
                  </p>
                </div>
                <div className="divide-y" style={{ borderColor: "rgba(0,0,0,0.04)" }}>
                  {scanResult.ingredients.map((ing, i) => {
                    const cfg = statusConfig[ing.status];
                    const Icon = cfg.icon;
                    return (
                      <div
                        key={i}
                        className="px-5 py-3 flex items-start gap-3"
                        style={{ background: ing.status !== "safe" ? cfg.bg : "transparent" }}
                      >
                        <Icon
                          className="w-4 h-4 flex-shrink-0 mt-0.5"
                          style={{ color: cfg.color }}
                          strokeWidth={1.5}
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium" style={{ color: "#000000" }}>{ing.name}</p>
                          {ing.note && (
                            <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.55)" }}>{ing.note}</p>
                          )}
                        </div>
                        {ing.status !== "safe" && (
                          <span
                            className="text-xs px-2 py-0.5 rounded-full font-semibold flex-shrink-0"
                            style={{ background: cfg.color + "20", color: cfg.color }}
                          >
                            {cfg.label}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex gap-3">
                <button
                  onClick={() => { setScanMode("idle"); setScanResult(null); }}
                  className="flex-1 py-3 rounded-2xl font-semibold"
                  style={{ background: "#F1D1D3", color: "#000000" }}
                >
                  Quét lại
                </button>
                <button
                  onClick={handleSave}
                  className="flex-1 py-3 rounded-2xl font-semibold"
                  style={{ background: "#000000", color: "#FFFFFF" }}
                >
                  Lưu sản phẩm
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── TAB: Đã lưu ── */}
      {activeTab === "saved" && (
        <div className="container-fluid px-3 pb-32 pt-4" style={{ maxWidth: "900px", margin: "0 auto" }}>
          {savedProducts.length === 0 ? (
            <div
              className="rounded-2xl p-8 text-center"
              style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
            >
              <Package className="w-12 h-12 mx-auto mb-3" style={{ color: "#F1D1D3" }} strokeWidth={1} />
              <p className="font-semibold" style={{ color: "#000000" }}>Chưa có sản phẩm nào</p>
              <p className="text-sm mt-1 mb-4" style={{ color: "rgba(0,0,0,0.45)" }}>
                Quét mỹ phẩm hoặc thuốc để lưu lại
              </p>
              <button
                onClick={() => setActiveTab("scan")}
                className="px-6 py-2.5 rounded-2xl font-semibold"
                style={{ background: "#FF9494", color: "#000000" }}
              >
                Quét ngay
              </button>
            </div>
          ) : (
            <>
              <p className="text-xs font-semibold" style={{ color: "rgba(0,0,0,0.40)" }}>
                {savedProducts.length} sản phẩm đã lưu
              </p>
              {savedProducts.map((product) => {
                const counts = ingredientCounts(product.ingredients);
                const isExpanded = expandedIngredients === product.id;
                return (
                  <div
                    key={product.id}
                    className="rounded-2xl overflow-hidden"
                    style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
                  >
                    {/* Product header */}
                    <div className="p-4">
                      <div className="flex items-start gap-3">
                        <div
                          className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{ background: product.type === "medicine" ? "#FFF4F2" : "#F1D1D3" }}
                        >
                          {product.type === "medicine"
                            ? <Pill className="w-5 h-5" style={{ color: "#FF9494" }} strokeWidth={1.5} />
                            : <Package className="w-5 h-5" style={{ color: "#000000" }} strokeWidth={1.5} />
                          }
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-bold text-sm" style={{ color: "#000000" }}>{product.name}</p>
                              <p className="text-xs" style={{ color: "rgba(0,0,0,0.45)" }}>{product.brand}</p>
                            </div>
                            <button
                              onClick={() => handleDelete(product.id)}
                              className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
                              style={{ background: "#FFF4F2" }}
                            >
                              <Trash2 className="w-3.5 h-3.5" style={{ color: "rgba(0,0,0,0.40)" }} strokeWidth={1.5} />
                            </button>
                          </div>
                          {/* Mini stats */}
                          <div className="flex items-center gap-3 mt-2">
                            <span className="text-xs" style={{ color: "rgba(0,0,0,0.40)" }}>
                              <Clock className="w-3 h-3 inline mr-1" />
                              {new Date(product.scannedAt).toLocaleDateString("vi-VN")}
                            </span>
                            <span className="text-xs" style={{ color: "#22c55e" }}>✓ {counts.safe} an toàn</span>
                            {counts.warn > 0 && (
                              <span className="text-xs" style={{ color: "#FF9494" }}>⚠️ {counts.warn} cần lưu ý</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Warnings */}
                      {product.warnings.length > 0 && (
                        <div
                          className="mt-3 rounded-xl p-3"
                          style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}
                        >
                          {product.warnings.map((w, i) => (
                            <p key={i} className="text-xs" style={{ color: "rgba(0,0,0,0.65)" }}>{w}</p>
                          ))}
                        </div>
                      )}

                      {/* Expand toggle */}
                      <button
                        onClick={() => setExpandedIngredients(isExpanded ? null : product.id)}
                        className="w-full mt-3 py-2 rounded-xl flex items-center justify-center gap-1 transition-all"
                        style={{ background: "#FFF4F2" }}
                      >
                        <span className="text-xs font-semibold" style={{ color: "rgba(0,0,0,0.55)" }}>
                          {isExpanded ? "Ẩn thành phần" : `Xem ${product.ingredients.length} thành phần`}
                        </span>
                        {isExpanded
                          ? <ChevronUp className="w-3.5 h-3.5" style={{ color: "rgba(0,0,0,0.40)" }} />
                          : <ChevronDown className="w-3.5 h-3.5" style={{ color: "rgba(0,0,0,0.40)" }} />
                        }
                      </button>
                    </div>

                    {/* Expanded ingredient list */}
                    {isExpanded && (
                      <div style={{ borderTop: "1px solid rgba(0,0,0,0.06)" }}>
                        {product.ingredients.map((ing, i) => {
                          const cfg = statusConfig[ing.status];
                          const Icon = cfg.icon;
                          return (
                            <div
                              key={i}
                              className="px-4 py-2.5 flex items-start gap-2.5"
                              style={{
                                borderBottom: i < product.ingredients.length - 1 ? "1px solid rgba(0,0,0,0.04)" : "none",
                                background: ing.status !== "safe" ? cfg.bg : "transparent",
                              }}
                            >
                              <Icon className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" style={{ color: cfg.color }} strokeWidth={1.5} />
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-medium" style={{ color: "#000000" }}>{ing.name}</p>
                                {ing.note && (
                                  <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.50)" }}>{ing.note}</p>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      <BottomNav />
    </div>
  );
}
