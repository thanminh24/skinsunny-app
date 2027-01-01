import { useState, useRef } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Camera, CheckCircle, XCircle, AlertTriangle, Lightbulb, Info } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "../../lib/api-client";
import { getApiErrorMessage, getQualityRejectionFromError } from "../../lib/api-error";
import type { CaptureResponse, AnalysisResponse } from "../../lib/api-types";
import logoImage from "figma:asset/780248e0cae17c661babfbbb5b0b8968d10bd3c4.png";

export function PhotoQualityCheckPage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [photoTaken, setPhotoTaken] = useState(false);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>("");
  const [qualityCheck, setQualityCheck] = useState<{
    passed: boolean;
    issues: string[];
    score: number;
  } | null>(null);
  const [checking, setChecking] = useState(false);
  const [captureId, setCaptureId] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const handleTakePhoto = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 128 * 1024 * 1024) {
      toast.error("File quá lớn. Vui lòng chọn ảnh dưới 128MB.");
      return;
    }
    setCapturedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setPhotoTaken(true);
    setChecking(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const { data: capture } = await apiClient.post<CaptureResponse>("/captures/upload", fd);
      setCaptureId(capture.id);
      const avgScore = Math.round((capture.lighting_score + capture.focus_score + capture.angle_score) / 3);
      setQualityCheck({ passed: true, issues: [], score: avgScore });
      toast.success("Chất lượng ảnh đạt yêu cầu!");
    } catch (err: unknown) {
      const rejection = getQualityRejectionFromError(err);
      if (rejection) {
        const scores = [rejection.lighting_score, rejection.focus_score, rejection.angle_score].filter(
          (score): score is number => typeof score === "number",
        );
        const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
        setQualityCheck({
          passed: false,
          issues: [rejection.quality_reason ?? rejection.message],
          score: avgScore,
        });
        toast.error(rejection.message);
      } else {
        toast.error(getApiErrorMessage(err, "Lỗi kiểm tra chất lượng"));
        setPhotoTaken(false);
      }
    } finally {
      setChecking(false);
    }
  };

  const handleRetake = () => {
    setPhotoTaken(false);
    setQualityCheck(null);
    setCapturedFile(null);
    setPreviewUrl("");
    setCaptureId(null);
  };

  const handleAccept = async () => {
    if (!captureId) {
      navigate("/home");
      return;
    }
    setAnalyzing(true);
    try {
      await apiClient.post<AnalysisResponse>(`/captures/${captureId}/analyze`);
      toast.success("Phân tích da hoàn tất!");
    } catch {
      // Analysis failure is non-fatal — heuristic fallback already ran server-side
      toast.success("Đã lưu ảnh thành công!");
    } finally {
      setAnalyzing(false);
      navigate("/home");
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      {/* Header */}
      <div
        className="sticky top-0 z-10 px-5 py-4 flex items-center justify-between"
        style={{
          background: "rgba(255,244,242,0.96)",
          backdropFilter: "blur(20px)",
          borderBottom: "1px solid rgba(0,0,0,0.06)",
        }}
      >
        <button onClick={() => navigate(-1)}>
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000000" }} />
          </div>
        </button>
        <img src={logoImage} alt="SkinSunny" className="h-8 w-auto" />
        <div className="w-9" />
      </div>

      <div className="px-5 py-6 pb-20 space-y-4" style={{ maxWidth: "640px", margin: "0 auto" }}>
        <div>
          <h2 className="text-2xl font-bold" style={{ color: "#000000" }}>Kiểm tra chất lượng ảnh</h2>
          <p className="text-sm mt-1" style={{ color: "rgba(0,0,0,0.50)" }}>Đảm bảo ảnh đạt tiêu chuẩn chất lượng</p>
        </div>

        {/* Hướng dẫn chụp ảnh */}
        {!photoTaken && (
          <div className="rounded-2xl p-5 space-y-4" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
            <div className="flex items-center gap-2 mb-1">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "#FFF4F2" }}>
                <Lightbulb className="w-4 h-4" style={{ color: "#FF9494" }} strokeWidth={1.5} />
              </div>
              <h3 className="font-semibold" style={{ color: "#000000" }}>Hướng dẫn chụp ảnh</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                {[
                  { title: "Ánh sáng tốt", desc: "Ánh sáng tự nhiên hoặc phòng đủ sáng" },
                  { title: "Mặt ở giữa", desc: "Toàn bộ khuôn mặt hiển thị trong khung" },
                  { title: "Biểu cảm tự nhiên", desc: "Thư giãn, không cười hay nhăn mặt" },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <CheckCircle className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: "#FF9494" }} strokeWidth={2} />
                    <div>
                      <p className="text-sm font-semibold" style={{ color: "#000000" }}>{item.title}</p>
                      <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.50)" }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="space-y-3">
                {[
                  { title: "Không trang điểm", desc: "Da sạch, không makeup để chính xác" },
                  { title: "Không dùng filter", desc: "Dùng camera gốc, không dùng mạng xã hội" },
                  { title: "Tránh ánh chói", desc: "Không đèn chiếu trực tiếp từ trên" },
                ].map((item, i) => (
                  <div key={i} className="flex items-start gap-2.5">
                    <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: "rgba(0,0,0,0.35)" }} strokeWidth={2} />
                    <div>
                      <p className="text-sm font-semibold" style={{ color: "#000000" }}>{item.title}</p>
                      <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.50)" }}>{item.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={handleFileSelected}
            />
            <button
              onClick={handleTakePhoto}
              className="w-full mt-2 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95"
              style={{ background: "#000000", color: "#FFFFFF" }}
            >
              <Camera className="w-5 h-5" strokeWidth={1.5} />
              Chụp ảnh
            </button>
          </div>
        )}

        {/* Xem trước & Kiểm tra chất lượng */}
        {photoTaken && (
          <div className="rounded-2xl p-5" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
            <div
              className="rounded-2xl overflow-hidden mb-4"
              style={{ aspectRatio: "3/4", background: "#FFF4F2" }}
            >
              <img
                src={previewUrl || "https://images.unsplash.com/photo-1614976193754-0142a6f0f685?w=400"}
                alt="Ảnh đã chụp"
                className="w-full h-full object-cover"
              />
            </div>

            {qualityCheck && (
              <div className="space-y-4">
                {/* Điểm chất lượng */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold" style={{ color: "rgba(0,0,0,0.65)" }}>Điểm chất lượng</span>
                    <span className="font-bold" style={{ color: "#FF9494" }}>{qualityCheck.score}%</span>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: "#F1D1D3" }}>
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{ width: `${qualityCheck.score}%`, background: "#FF9494" }}
                    />
                  </div>
                </div>

                {/* Kết quả */}
                {qualityCheck.passed ? (
                  <div
                    className="rounded-2xl p-4 flex items-start gap-3"
                    style={{ background: "#FFF4F2", border: "1.5px solid #FF9494" }}
                  >
                    <CheckCircle className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: "#FF9494" }} strokeWidth={2} />
                    <div>
                      <h4 className="font-semibold" style={{ color: "#000000" }}>Ảnh đạt yêu cầu!</h4>
                      <p className="text-sm mt-0.5" style={{ color: "rgba(0,0,0,0.55)" }}>
                        Ảnh của bạn đạt tiêu chuẩn chất lượng và sẵn sàng để phân tích.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div
                    className="rounded-2xl p-4 flex items-start gap-3"
                    style={{ background: "#FFF4F2", border: "1.5px solid #F1D1D3" }}
                  >
                    <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: "#FF9494" }} strokeWidth={2} />
                    <div className="flex-1">
                      <h4 className="font-semibold" style={{ color: "#000000" }}>Phát hiện vấn đề chất lượng</h4>
                      <ul className="text-sm mt-1 space-y-1" style={{ color: "rgba(0,0,0,0.60)" }}>
                        {qualityCheck.issues.map((issue, idx) => (
                          <li key={idx}>• {issue}</li>
                        ))}
                      </ul>
                      <p className="text-sm mt-1.5" style={{ color: "rgba(0,0,0,0.50)" }}>
                        Vui lòng chụp lại để có kết quả tốt hơn.
                      </p>
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-3">
                  <button
                    onClick={handleRetake}
                    className="flex-1 py-3 rounded-2xl font-semibold transition-all active:scale-95"
                    style={{ background: "#FFF4F2", color: "#000000", border: "1.5px solid #F1D1D3" }}
                  >
                    Chụp lại
                  </button>
                  {qualityCheck.passed && (
                    <button
                      onClick={handleAccept}
                      disabled={analyzing}
                      className="flex-1 py-3 rounded-2xl font-bold transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-70"
                      style={{ background: "#000000", color: "#FFFFFF" }}
                    >
                      {analyzing ? (
                        <>
                          <div
                            className="w-4 h-4 border-2 rounded-full animate-spin flex-shrink-0"
                            style={{ borderColor: "rgba(255,255,255,0.3)", borderTopColor: "#FFFFFF" }}
                          />
                          Đang phân tích da...
                        </>
                      ) : (
                        "Chấp nhận & Tiếp tục"
                      )}
                    </button>
                  )}
                </div>
              </div>
            )}

            {checking && (
              <div className="text-center py-6">
                <div
                  className="w-8 h-8 border-4 rounded-full mx-auto mb-3 animate-spin"
                  style={{ borderColor: "#F1D1D3", borderTopColor: "#FF9494" }}
                />
                <p className="text-sm" style={{ color: "rgba(0,0,0,0.50)" }}>Đang phân tích chất lượng ảnh...</p>
              </div>
            )}
          </div>
        )}

        {/* Info */}
        <div
          className="rounded-2xl p-4 flex items-start gap-3"
          style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.06)" }}
        >
          <Info className="w-4 h-4 flex-shrink-0 mt-0.5" style={{ color: "#FF9494" }} strokeWidth={1.5} />
          <p className="text-sm" style={{ color: "rgba(0,0,0,0.55)" }}>
            <strong style={{ color: "#000000" }}>Tại sao chất lượng quan trọng:</strong> Ảnh chất lượng cao đảm bảo phân tích AI chính xác và theo dõi tiến trình da tốt hơn theo thời gian.
          </p>
        </div>
      </div>
    </div>
  );
}
