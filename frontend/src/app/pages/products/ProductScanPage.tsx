import { useState, useRef } from "react";
import { useNavigate } from "react-router";
import {
  ArrowLeft, Camera, ScanLine, Edit, Save,
  RotateCcw, Upload, CheckCircle, AlertCircle,
} from "lucide-react";
import { apiClient } from "../../../lib/api-client";
import type { ProductOCRResponse, OCRIngredientItem } from "../../../lib/api-types";

type ScanState = "idle" | "ready" | "scanning" | "review" | "saving";

const PRODUCT_CATEGORIES = ["Làm sạch", "Dưỡng ẩm", "Treatment", "Kem chống nắng", "Toner"] as const;

interface FormData {
  name: string;
  brand: string;
  drug_form: string;
  category: string;
  structuredIngredients: OCRIngredientItem[];
}

/* ─── Laser viewfinder ────────────────────────────────────── */
function Viewfinder({ active }: { active: boolean }) {
  const cornerStyle = (pos: string): React.CSSProperties => {
    const isTop = pos.includes("top");
    const isLeft = pos.includes("left");
    return {
      position: "absolute",
      width: 24,
      height: 24,
      borderColor: "#FF9494",
      borderStyle: "solid",
      borderTopWidth: isTop ? 3 : 0,
      borderBottomWidth: isTop ? 0 : 3,
      borderLeftWidth: isLeft ? 3 : 0,
      borderRightWidth: isLeft ? 0 : 3,
      borderRadius: isTop && isLeft ? "6px 0 0 0" : isTop ? "0 6px 0 0" : isLeft ? "0 0 0 6px" : "0 0 6px 0",
      top: isTop ? 10 : "auto",
      bottom: isTop ? "auto" : 10,
      left: isLeft ? 10 : "auto",
      right: isLeft ? "auto" : 10,
    };
  };

  return (
    <div className="relative w-full" style={{ aspectRatio: "4/3" }}>
      {/* Corner brackets */}
      <div style={cornerStyle("top-left")} />
      <div style={cornerStyle("top-right")} />
      <div style={cornerStyle("bottom-left")} />
      <div style={cornerStyle("bottom-right")} />

      {/* Laser line — only visible when idle/ready (no image) */}
      {active && (
        <div
          className="absolute left-3 right-3 h-0.5 rounded-full"
          style={{
            background: "linear-gradient(90deg, transparent, #FF9494 30%, #FF9494 70%, transparent)",
            animation: "laser-scan 2s ease-in-out infinite",
            boxShadow: "0 0 8px 2px rgba(255,148,148,0.50)",
            top: 0,
          }}
        />
      )}

      {/* Center icon */}
      {active && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
          <div
            className="w-16 h-16 rounded-full flex items-center justify-center"
            style={{ background: "rgba(255,148,148,0.12)" }}
          >
            <ScanLine className="w-8 h-8" style={{ color: "#FF9494" }} />
          </div>
          <p className="text-xs font-semibold text-center px-6" style={{ color: "rgba(0,0,0,0.50)" }}>
            Đặt nhãn thành phần vào khung hình
          </p>
        </div>
      )}
    </div>
  );
}

/* ─── Main page ───────────────────────────────────────────── */
export function ProductScanPage() {
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [scanState, setScanState] = useState<ScanState>("idle");
  const [preview, setPreview] = useState<string | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [ocrResult, setOcrResult] = useState<ProductOCRResponse | null>(null);
  const [form, setForm] = useState<FormData>({ name: "", brand: "", drug_form: "", category: "", structuredIngredients: [] });
  const [error, setError] = useState<string | null>(null);

  const headerSubtitle =
    scanState === "scanning" ? "AI đang phân tích..." :
    scanState === "saving" ? "Đang lưu..." :
    scanState === "review" ? "Xem lại kết quả" :
    scanState === "ready" ? "Nhấn Quét để phân tích" :
    "Chụp nhãn thành phần";

  /* ── Step 1: pick file ── */
  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setPreview(URL.createObjectURL(file));
    setPendingFile(file);
    setScanState("ready");
    if (fileRef.current) fileRef.current.value = "";
  };

  /* ── Step 2: OCR scan ── */
  const handleScan = async () => {
    if (!pendingFile) return;
    setScanState("scanning");
    setError(null);
    const fd = new FormData();
    fd.append("file", pendingFile);
    fd.append("scan_method", "vlm_ocr");
    try {
      const res = await apiClient.post<ProductOCRResponse>("/products/scan-ocr", fd, { timeout: 60_000 });
      const ocr = res.data;
      const hasName = !!ocr.product_name?.trim();
      const hasIngredients = ocr.ingredients.length > 0;
      if (!hasName && !hasIngredients) {
        setError("Không đọc được nhãn sản phẩm. Vui lòng chụp lại rõ nét, đủ sáng và thẳng hơn.");
        setScanState("ready");
        return;
      }
      setOcrResult(ocr);
      setForm({
        name: ocr.product_name ?? "",
        brand: ocr.brand ?? "",
        drug_form: ocr.drug_form ?? "",
        category: ocr.category ?? "",
        structuredIngredients: ocr.ingredients.length > 0
          ? ocr.ingredients
          : (ocr.inci_text ?? "").split(",").map(s => s.trim()).filter(Boolean).map(n => ({ name: n, dosage: null })),
      });
      setScanState("review");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        "Không thể đọc nhãn. Thử lại với ảnh rõ hơn.";
      setError(msg);
      setScanState("ready");
    }
  };

  /* ── Step 3: save ── */
  const handleSave = async () => {
    if (!form.name.trim()) { setError("Vui lòng nhập tên sản phẩm"); return; }
    setScanState("saving");
    setError(null);
    try {
      await apiClient.post("/products", {
        name: form.name.trim(),
        brand: form.brand.trim() || undefined,
        drug_form: form.drug_form.trim() || undefined,
        category: form.category.trim() || undefined,
        structured_ingredients: form.structuredIngredients.length > 0
          ? form.structuredIngredients.map(i => ({ name: i.name, dosage: i.dosage ?? null }))
          : undefined,
        scan_method: "vlm_ocr",
      });
      navigate("/products/library");
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        "Không thể lưu sản phẩm. Thử lại.";
      setError(msg);
      setScanState("review");
    }
  };

  const handleReset = () => {
    setScanState("idle");
    setPreview(null);
    setPendingFile(null);
    setOcrResult(null);
    setForm({ name: "", brand: "", drug_form: "", category: "", structuredIngredients: [] });
    setError(null);
  };

  return (
    <div
      className="min-h-dvh"
      style={{
        background: "linear-gradient(160deg, #ffb8b8 0%, #ffd4d4 30%, #FFF4F2 100%)",
        paddingBottom: "calc(6rem + env(safe-area-inset-bottom, 0px))",
      }}
    >
      {/* ── Keyframe injection ── */}
      <style>{`
        @keyframes laser-scan {
          0%   { top: 10px; opacity: 1; }
          48%  { opacity: 1; }
          50%  { top: calc(100% - 12px); opacity: 0.6; }
          52%  { opacity: 1; }
          100% { top: 10px; opacity: 1; }
        }
      `}</style>

      {/* ── Sticky header ── */}
      <div
        className="sticky top-0 z-20 px-6 py-4 flex items-center justify-between border-b"
        style={{
          background: "rgba(255,255,255,0.85)",
          backdropFilter: "blur(18px)",
          WebkitBackdropFilter: "blur(18px)",
          borderColor: "rgba(255,200,200,0.18)",
        }}
      >
        <button
          onClick={() => navigate("/product-analysis")}
          aria-label="Quay lại"
          className="w-10 h-10 rounded-2xl flex items-center justify-center bg-white border border-black/10 hover:opacity-70 transition-all active:scale-95"
        >
          <ArrowLeft className="w-4 h-4" style={{ color: "#171112" }} />
        </button>
        <div className="text-center">
          <h1 className="font-black text-lg" style={{ color: "#000" }}>Quét sản phẩm</h1>
          <p className="text-xs" style={{ color: "rgba(0,0,0,0.45)" }}>{headerSubtitle}</p>
        </div>
        <div className="w-10" />
      </div>

      <div className="max-w-3xl mx-auto px-4 sm:px-6 pt-6 space-y-4">

        {/* ── Error banner ── */}
        {error && (
          <div
            className="rounded-2xl p-4 flex items-start gap-3"
            style={{
              background: "rgba(255,240,240,0.85)",
              backdropFilter: "blur(12px)",
              WebkitBackdropFilter: "blur(12px)",
              border: "1px solid rgba(239,68,68,0.25)",
            }}
          >
            <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" style={{ color: "#dc2626" }} />
            <p className="text-sm font-semibold" style={{ color: "#7f1d1d" }}>{error}</p>
          </div>
        )}

        {/* ═══════ STEP 1 & 2: pick image → scan ═══════ */}
        {(scanState === "idle" || scanState === "ready" || scanState === "scanning") && (
          <div
            className="rounded-[32px] p-6"
            style={{
              background: "rgba(255,255,255,0.75)",
              backdropFilter: "blur(20px)",
              WebkitBackdropFilter: "blur(20px)",
              border: "1px solid rgba(255,255,255,0.85)",
              boxShadow: "0 10px 40px rgba(52,20,24,0.08)",
            }}
          >
            {/* Step indicator pills */}
            <div className="flex items-center justify-center gap-2 mb-5">
              {[
                { num: 1, label: "Chọn ảnh", active: scanState === "idle" },
                { num: 2, label: "Quét nhãn", active: scanState === "ready" || scanState === "scanning" },
              ].map((step, i) => (
                <div key={step.num} className="flex items-center gap-2">
                  {i > 0 && <div className="w-8 h-px" style={{ background: "rgba(0,0,0,0.15)" }} />}
                  <div
                    className="px-3 py-1 rounded-full text-xs font-bold transition-all"
                    style={{
                      background: step.active ? "#FF9494" : "rgba(0,0,0,0.07)",
                      color: step.active ? "#000" : "rgba(0,0,0,0.40)",
                      boxShadow: step.active ? "0 4px 10px rgba(255,148,148,0.30)" : "none",
                    }}
                  >
                    {step.num} · {step.label}
                  </div>
                </div>
              ))}
            </div>

            {/* Image preview / viewfinder */}
            <div
              className="relative w-full rounded-[20px] overflow-hidden mb-5"
              style={{ aspectRatio: "4/3", background: "rgba(255,148,148,0.06)", border: "1.5px solid rgba(255,148,148,0.20)" }}
            >
              {preview ? (
                <img src={preview} alt="Preview nhãn sản phẩm" className="w-full h-full object-cover" />
              ) : (
                <Viewfinder active />
              )}

              {/* Scanning overlay */}
              {scanState === "scanning" && (
                <div
                  className="absolute inset-0 flex flex-col items-center justify-center gap-4"
                  style={{ background: "rgba(255,244,242,0.92)", backdropFilter: "blur(4px)" }}
                >
                  <div
                    className="w-14 h-14 rounded-full border-4 animate-spin"
                    style={{ borderColor: "#FF9494", borderTopColor: "transparent" }}
                  />
                  <div className="text-center">
                    <p className="font-black text-sm" style={{ color: "#000" }}>AI đang đọc nhãn...</p>
                    <p className="text-xs mt-1" style={{ color: "rgba(0,0,0,0.50)" }}>Thường mất 5–15 giây</p>
                  </div>
                  {/* Animated scan bar */}
                  <div className="w-48 h-1 rounded-full overflow-hidden" style={{ background: "rgba(255,148,148,0.20)" }}>
                    <div
                      className="h-full rounded-full"
                      style={{
                        background: "#FF9494",
                        animation: "progress-pulse 1.4s ease-in-out infinite",
                        width: "60%",
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* ── idle: pick image ── */}
            {scanState === "idle" && (
              <div className="space-y-3">
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      if (fileRef.current) {
                        fileRef.current.setAttribute("capture", "environment");
                        fileRef.current.click();
                      }
                    }}
                    className="flex-1 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                    style={{
                      background: "#FF9494",
                      color: "#000",
                      boxShadow: "0 8px 20px rgba(255,148,148,0.30)",
                    }}
                  >
                    <Camera className="w-4 h-4" />
                    Chụp ảnh
                  </button>
                  <button
                    onClick={() => {
                      if (fileRef.current) {
                        fileRef.current.removeAttribute("capture");
                        fileRef.current.click();
                      }
                    }}
                    className="flex-1 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                    style={{
                      background: "rgba(255,255,255,0.70)",
                      color: "#000",
                      border: "1px solid rgba(0,0,0,0.10)",
                    }}
                  >
                    <Upload className="w-4 h-4" />
                    Chọn ảnh
                  </button>
                </div>
                <p className="text-xs text-center" style={{ color: "rgba(0,0,0,0.40)" }}>
                  Ảnh rõ · đủ sáng · thẳng · nhìn thấy toàn bộ nhãn
                </p>
              </div>
            )}

            {/* ── ready: confirm scan ── */}
            {scanState === "ready" && (
              <div className="space-y-3">
                <button
                  onClick={handleScan}
                  className="w-full py-3.5 rounded-2xl font-black flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                  style={{
                    background: "#FF9494",
                    color: "#000",
                    boxShadow: "0 10px 24px rgba(255,148,148,0.30)",
                  }}
                >
                  <ScanLine className="w-4 h-4" />
                  Quét nhãn ngay
                </button>
                <button
                  onClick={() => { setPreview(null); setPendingFile(null); setError(null); setScanState("idle"); }}
                  className="w-full py-3 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                  style={{ background: "rgba(255,255,255,0.70)", color: "rgba(0,0,0,0.55)", border: "1px solid rgba(0,0,0,0.10)" }}
                >
                  Đổi ảnh khác
                </button>
              </div>
            )}

            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelected} />
          </div>
        )}

        {/* ═══════ STEP 3: review & save ═══════ */}
        {(scanState === "review" || scanState === "saving") && (
          <div className="space-y-4">
            {/* OCR success badge */}
            {ocrResult && (
              <div className="flex items-center gap-2">
                <CheckCircle className="w-4 h-4" style={{ color: "#15803d" }} />
                <span
                  className="text-xs px-2.5 py-1 rounded-full font-semibold"
                  style={{ background: "rgba(34,197,94,0.12)", color: "#15803d" }}
                >
                  AI đọc thành công
                </span>
              </div>
            )}

            {/* Form card */}
            <div
              className="rounded-[32px] p-5 space-y-4"
              style={{
                background: "rgba(255,255,255,0.75)",
                backdropFilter: "blur(20px)",
                WebkitBackdropFilter: "blur(20px)",
                border: "1px solid rgba(255,255,255,0.85)",
                boxShadow: "0 10px 40px rgba(52,20,24,0.08)",
              }}
            >
              <div className="flex items-center gap-2 pb-1">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center"
                  style={{ background: "rgba(255,148,148,0.12)" }}
                >
                  <Edit className="w-4 h-4" style={{ color: "#FF9494" }} />
                </div>
                <p className="font-black" style={{ color: "#000" }}>Xem lại & Chỉnh sửa</p>
              </div>

              {/* Name field */}
              <div>
                <label className="text-xs font-semibold mb-1.5 block" style={{ color: "rgba(0,0,0,0.55)" }}>
                  Tên sản phẩm <span style={{ color: "#FF9494" }}>*</span>
                </label>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="VD: Serum dưỡng ẩm Vitamin C"
                  className="w-full rounded-2xl px-4 py-3 text-sm outline-none transition-all"
                  style={{ background: "rgba(255,148,148,0.06)", border: "1.5px solid rgba(255,148,148,0.20)", color: "#000" }}
                  onFocus={(e) => (e.currentTarget.style.borderColor = "#FF9494")}
                  onBlur={(e) => (e.currentTarget.style.borderColor = "rgba(255,148,148,0.20)")}
                />
              </div>

              {/* Drug form field */}
              <div>
                <label className="text-xs font-semibold mb-1.5 block" style={{ color: "rgba(0,0,0,0.55)" }}>Dạng thuốc</label>
                <input
                  value={form.drug_form}
                  onChange={(e) => setForm({ ...form, drug_form: e.target.value })}
                  placeholder="VD: Kem bôi da, Viên uống..."
                  className="w-full rounded-2xl px-4 py-3 text-sm outline-none transition-all"
                  style={{ background: "rgba(255,148,148,0.06)", border: "1.5px solid rgba(255,148,148,0.20)", color: "#000" }}
                  onFocus={(e) => (e.currentTarget.style.borderColor = "#FF9494")}
                  onBlur={(e) => (e.currentTarget.style.borderColor = "rgba(255,148,148,0.20)")}
                />
              </div>

              {/* Brand field */}
              <div>
                <label className="text-xs font-semibold mb-1.5 block" style={{ color: "rgba(0,0,0,0.55)" }}>Thương hiệu</label>
                <input
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  placeholder="VD: The Ordinary, Kiehl's..."
                  className="w-full rounded-2xl px-4 py-3 text-sm outline-none transition-all"
                  style={{ background: "rgba(255,148,148,0.06)", border: "1.5px solid rgba(255,148,148,0.20)", color: "#000" }}
                  onFocus={(e) => (e.currentTarget.style.borderColor = "#FF9494")}
                  onBlur={(e) => (e.currentTarget.style.borderColor = "rgba(255,148,148,0.20)")}
                />
              </div>

              {/* Category chip picker */}
              <div>
                <label className="text-xs font-semibold mb-2 flex items-center gap-1.5" style={{ color: "rgba(0,0,0,0.55)" }}>
                  Loại sản phẩm
                  {form.category && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-full" style={{ background: "#dcfce7", color: "#15803d" }}>
                      AI nhận diện
                    </span>
                  )}
                </label>
                <div className="flex flex-wrap gap-2">
                  {PRODUCT_CATEGORIES.map((cat) => {
                    const active = form.category === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setForm({ ...form, category: active ? "" : cat })}
                        className="px-3 py-1.5 rounded-full text-xs font-bold transition-all"
                        style={{
                          background: active ? "#FF9494" : "rgba(255,148,148,0.08)",
                          color: active ? "#000" : "rgba(0,0,0,0.55)",
                          border: active ? "1.5px solid #FF9494" : "1.5px solid rgba(255,148,148,0.20)",
                        }}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Ingredient table */}
              <div>
                <label className="text-xs font-semibold mb-2 block" style={{ color: "rgba(0,0,0,0.55)" }}>
                  Thành phần ({form.structuredIngredients.length})
                </label>
                <div className="rounded-2xl overflow-hidden" style={{ border: "1.5px solid rgba(255,148,148,0.20)" }}>
                  {/* Table header */}
                  <div className="grid grid-cols-[1fr_auto] px-3 py-2" style={{ background: "rgba(255,148,148,0.10)" }}>
                    <span className="text-xs font-bold" style={{ color: "rgba(0,0,0,0.60)" }}>Hoạt chất</span>
                    <span className="text-xs font-bold w-28 text-right" style={{ color: "rgba(0,0,0,0.60)" }}>Liều lượng</span>
                  </div>
                  {/* Table rows */}
                  {form.structuredIngredients.length === 0 ? (
                    <p className="text-xs text-center py-4" style={{ color: "rgba(0,0,0,0.35)" }}>Không có thành phần được nhận diện</p>
                  ) : (
                    form.structuredIngredients.map((ing, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-[1fr_auto] gap-2 px-3 py-2 items-center"
                        style={{ borderTop: idx > 0 ? "1px solid rgba(255,148,148,0.12)" : "none", background: idx % 2 === 0 ? "rgba(255,255,255,0.60)" : "rgba(255,148,148,0.03)" }}
                      >
                        <input
                          value={ing.name}
                          onChange={(e) => {
                            const updated = [...form.structuredIngredients];
                            updated[idx] = { ...updated[idx], name: e.target.value };
                            setForm({ ...form, structuredIngredients: updated });
                          }}
                          className="text-sm outline-none bg-transparent truncate"
                          style={{ color: "#000" }}
                        />
                        <input
                          value={ing.dosage ?? ""}
                          onChange={(e) => {
                            const updated = [...form.structuredIngredients];
                            updated[idx] = { ...updated[idx], dosage: e.target.value || null };
                            setForm({ ...form, structuredIngredients: updated });
                          }}
                          placeholder="—"
                          className="text-sm outline-none bg-transparent text-right w-28 font-mono"
                          style={{ color: ing.dosage ? "#7c3aed" : "rgba(0,0,0,0.30)" }}
                        />
                      </div>
                    ))
                  )}
                </div>
                <p className="text-xs mt-1.5" style={{ color: "rgba(0,0,0,0.40)" }}>
                  Nhấn vào ô để chỉnh sửa. Liều lượng theo đúng nhãn thuốc.
                </p>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex gap-3">
              <button
                onClick={handleReset}
                disabled={scanState === "saving"}
                className="flex-1 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                style={{
                  background: "rgba(255,255,255,0.70)",
                  color: "#000",
                  border: "1px solid rgba(0,0,0,0.10)",
                  opacity: scanState === "saving" ? 0.5 : 1,
                }}
              >
                <RotateCcw className="w-4 h-4" />
                Quét lại
              </button>
              <button
                onClick={handleSave}
                disabled={scanState === "saving"}
                className="flex-[2] py-3.5 rounded-2xl font-black flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                style={{
                  background: "#FF9494",
                  color: "#000",
                  boxShadow: "0 10px 24px rgba(255,148,148,0.30)",
                  opacity: scanState === "saving" ? 0.75 : 1,
                }}
              >
                {scanState === "saving" ? (
                  <div className="w-4 h-4 rounded-full border-2 border-t-transparent animate-spin border-black" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {scanState === "saving" ? "Đang lưu..." : "Lưu vào thư viện"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
