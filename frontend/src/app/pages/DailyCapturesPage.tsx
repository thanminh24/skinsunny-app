import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  RotateCcw,
  ScanFace,
  Sparkles,
  SunMedium,
  Upload,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "../../lib/api-client";
import { getApiErrorMessage, getQualityRejectionFromError } from "../../lib/api-error";
import type { AnalysisResponse, CaptureResponse } from "../../lib/api-types";
import { toDiseaseVI } from "../../lib/disease-labels";
import { BottomNav, HomeButton } from "../components/BottomNav";

type Stage = "prep" | "guide" | "preview" | "analyzing" | "result";

const ANALYSIS_STEPS = [
  "Đang phát hiện khuôn mặt...",
  "Đang phân tích vùng da...",
  "Đang tổng hợp chỉ số...",
  "Đang hoàn tất kết quả...",
];

const PREP_ITEMS = [
  {
    title: "Vén tóc ra sau tai",
    detail: "Để lộ toàn bộ khuôn mặt và đường chân tóc trước khi chụp.",
    icon: ScanFace,
  },
  {
    title: "Tẩy trang hoàn toàn",
    detail: "Không dùng kem nền, phấn phủ hoặc sản phẩm che phủ.",
    icon: Sparkles,
  },
  {
    title: "Rửa mặt sạch",
    detail: "Dùng sữa rửa mặt dịu nhẹ và thấm khô bằng khăn sạch.",
    icon: Check,
  },
  {
    title: "Chọn nơi đủ sáng",
    detail: "Ưu tiên ánh sáng trắng đều hoặc ánh sáng tự nhiên.",
    icon: SunMedium,
  },
  {
    title: "Nhìn thẳng vào camera",
    detail: "Giữ điện thoại ngang tầm mắt, biểu cảm tự nhiên.",
    icon: Camera,
  },
];

const CAPTURE_INSTRUCTION_STORAGE_KEY = "skinsunny_hide_capture_instruction_modal";

const CAPTURE_INSTRUCTION_STEPS = [
  {
    title: "Vén tóc ra sau tai",
    description: "Để lộ toàn bộ khuôn mặt và đường chân tóc trước khi chụp.",
    icon: ScanFace,
  },
  {
    title: "Tẩy trang hoàn toàn",
    description: "Không dùng kem nền, phấn phủ hoặc sản phẩm che phủ.",
    icon: Sparkles,
  },
  {
    title: "Rửa mặt sạch",
    description: "Dùng sữa rửa mặt dịu nhẹ và thấm khô bằng khăn sạch.",
    icon: Check,
  },
  {
    title: "Chọn nơi đủ sáng",
    description: "Ưu tiên ánh sáng trắng đều hoặc ánh sáng tự nhiên.",
    icon: SunMedium,
  },
  {
    title: "Nhìn thẳng vào camera",
    description: "Giữ điện thoại ngang tầm mắt, biểu cảm tự nhiên.",
    icon: Camera,
  },
];


function CaptureInstructionModal({
  stepIndex,
  dontShowAgain,
  onDontShowAgainChange,
  onBack,
  onNext,
  onClose,
}: {
  stepIndex: number;
  dontShowAgain: boolean;
  onDontShowAgainChange: (value: boolean) => void;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const step = CAPTURE_INSTRUCTION_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === CAPTURE_INSTRUCTION_STEPS.length - 1;
  const stepNumber = String(stepIndex + 1).padStart(2, "0");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center px-3 py-5 sm:px-6"
      style={{
        background: "rgba(0,0,0,0.34)",
        backdropFilter: "blur(10px)",
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="capture-instruction-title"
      onClick={onClose}
    >
      <div
        className="relative w-[94vw] max-w-xl overflow-hidden rounded-[32px] sm:rounded-[40px]"
        style={{
          background: "rgba(255,255,255,0.96)",
          border: "1px solid rgba(255,255,255,0.72)",
          boxShadow: "0 32px 100px rgba(52,20,24,0.24)",
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div
          className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full blur-3xl"
          style={{ background: "rgba(255,148,148,0.20)" }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 -left-16 h-64 w-64 rounded-full blur-3xl"
          style={{ background: "rgba(241,209,211,0.36)" }}
          aria-hidden="true"
        />

        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full transition-transform active:scale-95"
          style={{
            background: "rgba(255,255,255,0.86)",
            border: "1px solid rgba(255,148,148,0.20)",
            boxShadow: "0 8px 22px rgba(52,20,24,0.06)",
          }}
          aria-label="Đóng hướng dẫn"
        >
          <X className="h-4 w-4" style={{ color: "#000000" }} />
        </button>

        {/* Đã FIX: Ẩn nút mũi tên Chevron trên mobile, chỉ hiện trên Desktop (sm:flex) */}
        <button
          type="button"
          onClick={onBack}
          disabled={isFirst}
          className="absolute left-3 top-1/2 z-20 hidden sm:flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full transition-all active:scale-95 disabled:opacity-30 sm:left-4 sm:h-12 sm:w-12"
          style={{
            background: "rgba(255,255,255,0.90)",
            border: "1px solid rgba(255,148,148,0.22)",
            color: "#A94F55",
            boxShadow: "0 10px 28px rgba(52,20,24,0.08)",
            backdropFilter: "blur(12px)",
          }}
          aria-label="Quay lại bước trước"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onNext}
          className="absolute right-3 top-1/2 z-20 hidden sm:flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full transition-all active:scale-95 sm:right-4 sm:h-12 sm:w-12"
          style={{
            background: "rgba(255,255,255,0.90)",
            border: "1px solid rgba(255,148,148,0.22)",
            color: "#A94F55",
            boxShadow: "0 10px 28px rgba(52,20,24,0.08)",
            backdropFilter: "blur(12px)",
          }}
          aria-label={isLast ? "Bắt đầu chụp" : "Chuyển sang bước tiếp theo"}
        >
          <ChevronRight className="h-5 w-5" />
        </button>

        <div
          className="relative px-10 pb-6 pt-9 text-center sm:px-14 sm:pb-7 sm:pt-10"
          style={{
            background: "linear-gradient(135deg, #FFF4F2 0%, #FFFFFF 48%, #F1D1D3 120%)",
          }}
        >
          <p className="mb-2 text-xs font-black uppercase tracking-[0.16em]" style={{ color: "#A94F55" }}>
            Hướng dẫn chụp ảnh
          </p>

          <h2
            id="capture-instruction-title"
            className="text-2xl font-black leading-tight md:text-3xl"
            style={{ color: "#000000", letterSpacing: "-0.03em" }}
          >
            Chuẩn bị trước khi phân tích da
          </h2>

          <p className="mx-auto mt-3 max-w-[420px] text-sm leading-6 md:text-base" style={{ color: "rgba(0,0,0,0.65)" }}>
            Làm lần lượt các bước dưới đây để ảnh rõ hơn và kết quả phân tích chính xác hơn.
          </p>

          <div className="relative mx-auto mt-6 flex min-h-[260px] max-w-[420px] items-center justify-center rounded-[32px] px-6 py-8 sm:min-h-[280px]">
            <div
              className="absolute inset-0 rounded-[32px]"
              style={{
                background: "rgba(255,255,255,0.68)",
                border: "1px solid rgba(255,148,148,0.20)",
                backdropFilter: "blur(16px)",
              }}
              aria-hidden="true"
            />

            <span
              className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 select-none text-[112px] font-black leading-none sm:text-[136px]"
              style={{
                color: "transparent",
                WebkitTextStroke: "1px rgba(255,148,148,0.38)",
                opacity: 0.62,
                letterSpacing: "-0.1em",
              }}
              aria-hidden="true"
            >
              {stepNumber}
            </span>

            <div className="relative z-10 pt-20">
              <span
                className="mx-auto mb-4 inline-flex rounded-full px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.14em]"
                style={{
                  background: "#F1D1D3",
                  color: "#000000",
                }}
              >
                Bước {stepNumber}
              </span>

              <h3 className="text-2xl font-black leading-tight sm:text-3xl" style={{ color: "#000000", letterSpacing: "-0.03em" }}>
                {step.title}
              </h3>

              <p className="mx-auto mt-3 max-w-[320px] text-sm leading-6 sm:text-base" style={{ color: "rgba(0,0,0,0.65)" }}>
                {step.description}
              </p>
            </div>
          </div>
        </div>

        <div className="relative px-6 pb-6 pt-5 sm:px-8">
          <div className="mb-5 flex items-center justify-center gap-2">
            {CAPTURE_INSTRUCTION_STEPS.map((item, index) => (
              <button
                key={item.title}
                type="button"
                aria-label={`Bước ${index + 1}`}
                className="h-2.5 rounded-full transition-all"
                style={{
                  width: index === stepIndex ? "28px" : "10px",
                  background: index === stepIndex ? "#FF9494" : "#F1D1D3",
                }}
              />
            ))}
          </div>

          <label
            className="mb-5 flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold"
            style={{
              background: "#FFF4F2",
              border: "1px solid #F1D1D3",
              color: "rgba(0,0,0,0.72)",
            }}
          >
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(event) => onDontShowAgainChange(event.target.checked)}
              className="h-4 w-4 accent-[#FF9494]"
            />
            Không hiển thị lại hướng dẫn này
          </label>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onBack}
              disabled={isFirst}
              className="flex-1 rounded-2xl min-h-[56px] px-5 py-3.5 text-sm font-bold transition-all active:scale-95 disabled:opacity-40"
              style={{
                background: "transparent",
                color: "#000000",
                border: "1px solid rgba(0,0,0,0.10)",
              }}
            >
              Quay lại
            </button>

            <button
              type="button"
              onClick={onNext}
              className="flex-[1.35] rounded-2xl min-h-[56px] px-5 py-3.5 text-sm font-black transition-all active:scale-95"
              style={{
                background: "#FF9494",
                color: "#000000",
                boxShadow: "0 10px 26px rgba(255,148,148,0.28)",
              }}
            >
              {isLast ? "Bắt đầu chụp" : "Tiếp theo"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}


function getMetricItems(analysis: AnalysisResponse | null) {
  return [
    { label: "Mụn", value: Math.max(0, 100 - (analysis?.acne_score ?? 100)), color: "#FF9494" },
    { label: "Dầu", value: Math.max(0, 100 - (analysis?.pores_score ?? 100)), color: "#f59e0b" },
    { label: "Đỏ da", value: Math.max(0, 100 - (analysis?.brightness_score ?? 100)), color: "#ef4444" },
    { label: "Kết cấu", value: Math.max(0, 100 - (analysis?.texture_score ?? 100)), color: "#8b5cf6" },
  ];
}

function getMACSMetrics(analysis: AnalysisResponse | null) {
  const M = analysis?.acne_score ?? 0;
  const A = analysis?.hydration_score ?? 0;
  const C = analysis?.texture_score ?? 0;
  const S = analysis?.brightness_score ?? 0;
  return { M, A, C, S };
}

function getCompositeIndices(M: number, A: number, C: number, S: number) {
  return [
    { key: "barrier", label: "Barrier Index", sublabel: "Hàng rào bảo vệ", value: Math.round(0.4 * A + 0.3 * M + 0.3 * C), formula: "0.4A + 0.3M + 0.3C", color: "#22c55e", desc: "Độ vững chắc lớp màng lipid bảo vệ da" },
    { key: "glow", label: "Glow Index", sublabel: "Độ căng bóng", value: Math.round(0.5 * S + 0.3 * A + 0.2 * C), formula: "0.5S + 0.3A + 0.2C", color: "#f59e0b", desc: "Hiệu ứng thị giác phát sáng căng bóng" },
    { key: "smoothness", label: "Smoothness Index", sublabel: "Độ láng mịn bề mặt", value: Math.round(0.6 * C + 0.2 * M + 0.2 * A), formula: "0.6C + 0.2M + 0.2A", color: "#8b5cf6", desc: "Cảm giác mịn màng khi chạm vào da" },
    { key: "recovery", label: "Recovery Capacity", sublabel: "Khả năng phục hồi", value: Math.round(0.5 * A + 0.3 * C + 0.2 * M), formula: "0.5A + 0.3C + 0.2M", color: "#3b82f6", desc: "Tốc độ da tự chữa lành sau tổn thương" },
  ];
}

export function DailyCapturesPage() {
  const navigate = useNavigate();
  const [stage, setStage] = useState<Stage>("prep");
  const [capturedImage, setCapturedImage] = useState<string | null>(null);
  const [capturedFile, setCapturedFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [stepText, setStepText] = useState(ANALYSIS_STEPS[0]);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResponse | null>(null);
  const [showInstructionModal, setShowInstructionModal] = useState(false);
  const [instructionStep, setInstructionStep] = useState(0);
  const [dontShowInstructionAgain, setDontShowInstructionAgain] = useState(false);
  const [hideInstructionGuide, setHideInstructionGuide] = useState(
    () => localStorage.getItem(CAPTURE_INSTRUCTION_STORAGE_KEY) === "true",
  );
  const [currentSlide, setCurrentSlide] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (stage === "guide") {
      void startWebcam();
    } else {
      stopWebcam();
    }

    return () => stopWebcam();
  }, [stage]);

  const beginCaptureFlow = () => {
    if (hideInstructionGuide) {
      setStage("guide");
      return;
    }

    setInstructionStep(0);
    setDontShowInstructionAgain(false);
    setShowInstructionModal(true);
  };

  const closeInstructionModal = () => {
    setShowInstructionModal(false);
  };

  const handleInstructionNext = () => {
    const isLastStep = instructionStep === CAPTURE_INSTRUCTION_STEPS.length - 1;

    if (!isLastStep) {
      setInstructionStep((current) => current + 1);
      return;
    }

    if (dontShowInstructionAgain) {
      localStorage.setItem(CAPTURE_INSTRUCTION_STORAGE_KEY, "true");
      setHideInstructionGuide(true);
    }

    setShowInstructionModal(false);
    setStage("guide");
  };

  const handleInstructionBack = () => {
    setInstructionStep((current) => Math.max(0, current - 1));
  };

  const startWebcam = async () => {
    if (streamRef.current) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      toast.info("Không mở được camera, vui lòng chọn ảnh từ thiết bị.");
      fileInputRef.current?.click();
    }
  };

  const stopWebcam = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  };

  const openFilePicker = () => {
    fileInputRef.current?.click();
  };

  const handleFileSelected = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 128 * 1024 * 1024) {
      toast.error("Ảnh quá lớn. Giới hạn là 128MB.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (loadEvent) => {
      setCapturedImage((loadEvent.target?.result as string) ?? null);
      setCapturedFile(file);
      setAnalysisResult(null);
      setStage("preview");
    };
    reader.readAsDataURL(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleCapture = async () => {
    if (!videoRef.current) {
      openFilePicker();
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth || 720;
    canvas.height = videoRef.current.videoHeight || 960;
    const context = canvas.getContext("2d");

    if (!context) {
      openFilePicker();
      return;
    }

    context.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) {
      openFilePicker();
      return;
    }

    setCapturedImage(dataUrl);
    setCapturedFile(new File([blob], `capture-${Date.now()}.jpg`, { type: "image/jpeg" }));
    setAnalysisResult(null);
    stopWebcam();
    setStage("preview");
  };

  const handleRetake = () => {
    setCapturedImage(null);
    setCapturedFile(null);
    setAnalysisResult(null);
    setProgress(0);
    setStepText(ANALYSIS_STEPS[0]);
    setStage("guide");
  };

  const handleAnalyze = async () => {
    if (!capturedFile) {
      toast.error("Vui lòng chọn ảnh trước khi phân tích.");
      return;
    }

    setStage("analyzing");
    setProgress(0);
    setStepText(ANALYSIS_STEPS[0]);

    const advance = (index: number) => {
      if (index < ANALYSIS_STEPS.length) {
        setStepText(ANALYSIS_STEPS[index]);
        setProgress(((index + 1) / ANALYSIS_STEPS.length) * 100);
      }
    };

    try {
      advance(0);
      const formData = new FormData();
      formData.append("file", capturedFile);

      const { data: capture } = await apiClient.post<CaptureResponse>("/captures/upload", formData);

      advance(1);
      const { data: analysis } = await apiClient.post<AnalysisResponse>(
        `/captures/${capture.id}/analyze`,
        undefined,
        { timeout: 120_000 },
      );

      advance(2);
      setAnalysisResult(analysis);
      advance(3);

      setTimeout(() => {
        setStage("result");
      }, 350);
    } catch (error: unknown) {
      const axiosError = error as { code?: string };
      if (axiosError.code === "ECONNABORTED") {
        toast.error("Phân tích ảnh quá thời gian chờ. Vui lòng thử lại.");
      } else {
        const rejection = getQualityRejectionFromError(error);
        toast.error(rejection?.message ?? getApiErrorMessage(error, "Lỗi khi phân tích ảnh."));
      }
      setStage("preview");
    }
  };

  const resultImage = analysisResult?.heatmap_url || capturedImage;
  const metrics = getMetricItems(analysisResult);

  if (stage === "prep") {
    const showFullPrepGuide = hideInstructionGuide;
    const CurrentStepIcon = PREP_ITEMS[currentSlide].icon;

    return (
      <>
        {/* ── MOBILE LAYOUT (< lg) — carousel, no popup ── */}
        <div className="flex lg:hidden min-h-[100dvh] flex-col" style={{ background: "#FFF4F2" }}>
          <div className="flex flex-shrink-0 items-center justify-between px-5 pb-3 pt-10">
            <button
              onClick={() => navigate("/home")}
              className="flex h-10 w-10 items-center justify-center rounded-full transition-all active:scale-95"
              style={{ background: "rgba(255,255,255,0.82)", border: "1px solid rgba(0,0,0,0.07)", boxShadow: "0 4px 14px rgba(52,20,24,0.07)" }}
              aria-label="Quay lại trang chủ"
            >
              <ArrowLeft className="h-4 w-4" style={{ color: "#000000" }} />
            </button>
            <HomeButton />
          </div>

          <div className="flex flex-1 flex-col overflow-hidden" style={{ background: "#FFFFFF", borderRadius: "40px 40px 0 0" }}>
            <div className="flex-shrink-0 px-6 pb-2 pt-6">
              <div className="mb-2.5 flex items-center gap-2.5">
                <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg" style={{ background: "#FFF4F2" }}>
                  <ScanFace className="h-[13px] w-[13px]" style={{ color: "#FF8D8D" }} />
                </div>
                <p className="text-[9px] font-black uppercase tracking-[0.26em]" style={{ color: "#C0666A" }}>
                  HƯỚNG DẪN CHỤP
                </p>
              </div>
              <h1 className="text-[22px] font-black leading-[1.22]" style={{ color: "#000000", letterSpacing: "-0.03em" }}>
                Chuẩn bị trước khi phân tích da
              </h1>
            </div>

            <div className="relative flex-1 flex flex-col justify-center">
              <button
                onClick={() => setCurrentSlide((prev) => Math.max(0, prev - 1))}
                className="absolute left-3 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 items-center justify-center rounded-full transition-all duration-200 active:scale-90"
                style={{ background: "rgba(255,244,242,0.95)", boxShadow: "0 2px 8px rgba(255,148,148,0.10)", opacity: currentSlide === 0 ? 0 : 1, pointerEvents: currentSlide === 0 ? "none" : "auto" }}
                aria-label="Bước trước"
                tabIndex={currentSlide === 0 ? -1 : 0}
              >
                <ChevronLeft className="h-4 w-4" style={{ color: "#FF8D8D" }} />
              </button>
              <button
                onClick={() => setCurrentSlide((prev) => Math.min(PREP_ITEMS.length - 1, prev + 1))}
                className="absolute right-3 top-1/2 -translate-y-1/2 z-20 flex h-8 w-8 items-center justify-center rounded-full transition-all duration-200 active:scale-90"
                style={{ background: "rgba(255,244,242,0.95)", boxShadow: "0 2px 8px rgba(255,148,148,0.10)", opacity: currentSlide === PREP_ITEMS.length - 1 ? 0 : 1, pointerEvents: currentSlide === PREP_ITEMS.length - 1 ? "none" : "auto" }}
                aria-label="Bước tiếp theo"
                tabIndex={currentSlide === PREP_ITEMS.length - 1 ? -1 : 0}
              >
                <ChevronRight className="h-4 w-4" style={{ color: "#FF8D8D" }} />
              </button>

              <div className="flex w-full flex-col items-start px-12 text-left">
                <div className="mb-4 flex items-center gap-3">
                  <div
                    className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl"
                    style={{ background: "#FFF4F2", border: "1.5px solid #F1D1D3", boxShadow: "0 4px 14px rgba(255,148,148,0.10)" }}
                  >
                    <CurrentStepIcon className="h-6 w-6" style={{ color: "#FF8D8D" }} />
                  </div>
                  <span className="rounded-full px-3 py-1 text-[11px] font-black" style={{ background: "#F1D1D3", color: "#000000", letterSpacing: "0.02em" }}>
                    Bước {String(currentSlide + 1).padStart(2, "0")}
                  </span>
                </div>
                <h2 className="mb-2 text-[22px] font-black leading-tight" style={{ color: "#000000", letterSpacing: "-0.02em" }}>
                  {PREP_ITEMS[currentSlide].title}
                </h2>
                <p className="text-[15px] leading-relaxed text-gray-400">
                  {PREP_ITEMS[currentSlide].detail}
                </p>
              </div>
            </div>

            <div className="mt-auto px-6 pb-8">
              <button
                onClick={() => {
                  if (!hideInstructionGuide) {
                    localStorage.setItem(CAPTURE_INSTRUCTION_STORAGE_KEY, "true");
                    setHideInstructionGuide(true);
                  }
                  setStage("guide");
                }}
                className="w-full rounded-full py-[15px] text-[15px] font-bold transition-all active:scale-[0.97]"
                style={{ background: "#FF9494", color: "#000000", boxShadow: "0 10px 28px rgba(255,148,148,0.32)" }}
              >
                Bắt đầu chụp
              </button>
            </div>
          </div>
        </div>

        {/* ── DESKTOP LAYOUT (>= lg) — with popup option ── */}
        <div className="hidden min-h-screen lg:block" style={{ background: "#FFF4F2" }}>
          <div className="max-w-[1120px] mx-auto px-4 md:px-8 pt-8 md:pt-12 pb-28">
            <div className="flex items-center justify-between mb-5 md:mb-6">
              <button
                onClick={() => navigate("/home")}
                className="w-10 h-10 rounded-full flex items-center justify-center"
                style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)", boxShadow: "0 8px 22px rgba(52,20,24,0.06)" }}
                aria-label="Quay lại trang chủ"
              >
                <ArrowLeft className="w-4 h-4" style={{ color: "#000000" }} />
              </button>
              <HomeButton />
            </div>

          {showFullPrepGuide ? (
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5 lg:gap-6 items-start">
              <div
                className="rounded-[32px] p-5 md:p-7"
                style={{
                  background: "#FFFFFF",
                  border: "1px solid rgba(0,0,0,0.06)",
                  boxShadow: "0 18px 48px rgba(52,20,24,0.08)",
                }}
              >
                
                <div className="flex flex-col md:flex-row md:items-start gap-4 md:gap-5 mb-6 md:mb-8">
                  <div className="flex items-center gap-3 md:block md:w-auto">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
                      style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}
                    >
                      <ScanFace className="w-6 h-6" style={{ color: "#FF8D8D" }} />
                    </div>
                    <p className="md:hidden text-xs font-bold uppercase tracking-[0.16em] leading-snug" style={{ color: "#C0666A" }}>
                      Hướng dẫn chụp ảnh
                    </p>
                  </div>
                  
                  <div className="flex-1 min-w-0">
                    <p className="hidden md:block text-xs font-bold uppercase tracking-[0.16em] mb-2" style={{ color: "#C0666A" }}>
                      Hướng dẫn chụp ảnh
                    </p>
                    <h1 className="text-[26px] md:text-4xl font-bold leading-tight" style={{ color: "#000000", letterSpacing: "-0.03em" }}>
                      Chuẩn bị trước khi phân tích da
                    </h1>
                    <p className="text-[15px] md:text-base mt-2 max-w-[680px]" style={{ color: "rgba(0,0,0,0.65)", lineHeight: 1.7 }}>
                      Làm lần lượt các bước dưới đây để ảnh rõ hơn và kết quả phân tích chính xác hơn.
                    </p>
                  </div>
                </div>

                {/* Đã FIX: Mở rộng padding top/bottom (py-6 -my-6) để không cắt mất shadow */}
                <div className="relative flex md:flex-col gap-4 md:gap-3.5 overflow-x-auto md:overflow-visible snap-x snap-mandatory md:snap-none items-stretch py-6 -my-6 px-2 -mx-2 md:p-0 md:m-0 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                  <div
                    className="absolute left-[22px] top-8 bottom-8 w-px hidden md:block"
                    style={{ background: "linear-gradient(180deg, rgba(255,148,148,0.28), rgba(241,209,211,0.32))" }}
                    aria-hidden="true"
                  />

                  {PREP_ITEMS.map((item, index) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.title}
                        className="relative flex-none w-[260px] sm:w-[320px] md:w-auto h-auto md:h-full snap-center rounded-3xl p-5 md:p-6 flex flex-col md:flex-row items-start gap-4 md:gap-5 transition-transform hover:-translate-y-0.5"
                        style={{
                          background: "#FFFFFF",
                          border: "1px solid rgba(0,0,0,0.06)",
                          boxShadow: "0 10px 28px rgba(52,20,24,0.06)",
                        }}
                      >
                        <div className="flex items-center gap-3 md:block">
                          <div
                            className="relative z-10 w-12 h-12 md:w-11 md:h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
                            style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}
                          >
                            <Icon className="w-6 h-6 md:w-5 md:h-5" style={{ color: "#FF8D8D" }} />
                          </div>
                          <span
                            className="md:hidden px-3 py-1.5 rounded-full text-xs font-bold"
                            style={{ background: "#F1D1D3", color: "#000000" }}
                          >
                            Bước {String(index + 1).padStart(2, "0")}
                          </span>
                        </div>

                        <div className="flex-1 min-w-0 w-full flex flex-col">
                          <div className="hidden md:flex flex-wrap items-center gap-2 mb-1.5">
                            <span
                              className="px-2.5 py-1 rounded-full text-[11px] font-bold"
                              style={{ background: "#F1D1D3", color: "#000000" }}
                            >
                              Bước {String(index + 1).padStart(2, "0")}
                            </span>
                            <p className="font-bold text-lg" style={{ color: "#000000" }}>
                              {item.title}
                            </p>
                          </div>

                          <p className="md:hidden font-bold text-[17px] mb-2" style={{ color: "#000000" }}>
                            {item.title}
                          </p>
                          
                          <p className="text-sm leading-relaxed" style={{ color: "rgba(0,0,0,0.65)" }}>
                            {item.detail}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <aside className="space-y-4 lg:sticky lg:top-6">
                <div
                  className="rounded-[32px] p-5"
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid rgba(0,0,0,0.06)",
                    boxShadow: "0 18px 48px rgba(52,20,24,0.08)",
                  }}
                >
                  <p className="text-xs font-bold uppercase tracking-[0.16em] mb-3" style={{ color: "#C0666A" }}>
                    Sẵn sàng chụp
                  </p>
                  <div className="space-y-3">
                    {[
                      "Ánh sáng đều",
                      "Mặt không bị che",
                      "Camera ngang tầm mắt",
                    ].map((item) => (
                      <div key={item} className="flex items-center gap-3">
                        <div className="w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "#FFF4F2" }}>
                          <Check className="w-4 h-4" style={{ color: "#FF8D8D" }} />
                        </div>
                        <span className="text-sm font-medium" style={{ color: "rgba(0,0,0,0.68)" }}>
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Đã FIX UX: min-h-[56px] cho nút bấm chính */}
                  <button
                    onClick={beginCaptureFlow}
                    className="w-full mt-5 min-h-[56px] px-6 rounded-3xl font-bold text-base transition-all active:scale-95"
                    style={{ background: "#FF8D8D", color: "#000000", boxShadow: "0 10px 26px rgba(255,141,141,0.28)" }}
                  >
                    Bắt đầu chụp
                  </button>
                </div>

                <div
                  className="rounded-[28px] p-4"
                  style={{
                    background: "#FFFFFF",
                    border: "1px solid rgba(0,0,0,0.06)",
                    boxShadow: "0 10px 28px rgba(52,20,24,0.06)",
                  }}
                >
                  <p className="text-sm leading-relaxed" style={{ color: "rgba(0,0,0,0.65)" }}>
                    Ảnh của bạn được lưu trong khu vực dữ liệu của tài khoản và có thể xóa ở mục{" "}
                    <span style={{ color: "#000000", fontWeight: 700 }}>Cài đặt &gt; Dữ liệu và lưu trữ</span>.
                  </p>
                </div>
              </aside>
            </div>
          ) : (
            <div
              className="relative overflow-hidden rounded-[36px] p-5 md:p-8 lg:p-10"
              style={{
                background: "linear-gradient(135deg, rgba(255,255,255,0.96) 0%, rgba(255,244,242,0.94) 48%, rgba(241,209,211,0.72) 100%)",
                border: "1px solid rgba(255,148,148,0.20)",
                boxShadow: "0 24px 80px rgba(52,20,24,0.10)",
              }}
            >
              <div
                className="absolute -right-24 -top-24 h-72 w-72 rounded-full blur-3xl pointer-events-none"
                style={{ background: "rgba(255,148,148,0.22)" }}
                aria-hidden="true"
              />

              <div className="relative grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-center">
                <div>
                  <div
                    className="mb-5 inline-flex items-center gap-2 rounded-full px-4 py-2"
                    style={{ background: "#FFFFFF", border: "1px solid rgba(255,148,148,0.22)" }}
                  >
                    <ScanFace className="w-4 h-4" style={{ color: "#C0666A" }} />
                    <span className="text-xs font-black uppercase tracking-[0.14em]" style={{ color: "#A94F55" }}>
                      Phân tích da bằng ảnh
                    </span>
                  </div>

                  <h1 className="text-4xl md:text-5xl lg:text-6xl font-black leading-[1.02]" style={{ color: "#000000", letterSpacing: "-0.05em" }}>
                    Chụp ảnh da hôm nay
                  </h1>
                  <p className="mt-4 max-w-[620px] text-base md:text-lg leading-7" style={{ color: "rgba(0,0,0,0.65)" }}>
                    Trước khi mở camera, SkinSunny sẽ hiển thị nhanh 5 bước chuẩn bị để ảnh rõ hơn và kết quả phân tích chính xác hơn.
                  </p>

                  <div className="mt-7 grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {["Không che mặt", "Ánh sáng đều", "Camera ngang mắt"].map((item) => (
                      <div
                        key={item}
                        className="rounded-3xl px-4 py-3 text-sm font-bold"
                        style={{ background: "rgba(255,255,255,0.72)", border: "1px solid rgba(255,148,148,0.18)", color: "rgba(0,0,0,0.68)" }}
                      >
                        <Check className="inline-block w-4 h-4 mr-2 align-[-2px]" style={{ color: "#FF8D8D" }} />
                        {item}
                      </div>
                    ))}
                  </div>
                </div>

                <aside
                  className="rounded-[32px] p-5 md:p-6"
                  style={{
                    background: "rgba(255,255,255,0.78)",
                    border: "1px solid rgba(255,148,148,0.20)",
                    boxShadow: "0 18px 48px rgba(52,20,24,0.08)",
                    backdropFilter: "blur(16px)",
                  }}
                >
                  <div className="w-16 h-16 rounded-[24px] flex items-center justify-center mb-5" style={{ background: "linear-gradient(135deg, #FF9494 0%, #F1D1D3 100%)" }}>
                    <Camera className="w-8 h-8" style={{ color: "#000000" }} />
                  </div>

                  <p className="text-xs font-black uppercase tracking-[0.16em] mb-2" style={{ color: "#A94F55" }}>
                    Sẵn sàng bắt đầu
                  </p>
                  <p className="text-sm leading-6 mb-5" style={{ color: "rgba(0,0,0,0.65)" }}>
                    Nhấn bắt đầu để xem popup hướng dẫn, sau đó mở camera hoặc tải ảnh từ thiết bị.
                  </p>

                  <button
                    onClick={beginCaptureFlow}
                    className="w-full min-h-[56px] px-6 rounded-3xl font-black text-base transition-all active:scale-95"
                    style={{ background: "#FF8D8D", color: "#000000", boxShadow: "0 14px 34px rgba(255,141,141,0.32)" }}
                  >
                    Bắt đầu chụp
                  </button>

                  <p className="mt-4 text-xs leading-5" style={{ color: "rgba(0,0,0,0.42)" }}>
                    Nếu chọn “Không hiển thị lại”, lần sau trang này sẽ quay về dạng hướng dẫn đầy đủ như trước.
                  </p>
                </aside>
              </div>
            </div>
          )}
        </div>

        {showInstructionModal && (
          <CaptureInstructionModal
            stepIndex={instructionStep}
            dontShowAgain={dontShowInstructionAgain}
            onDontShowAgainChange={setDontShowInstructionAgain}
            onBack={handleInstructionBack}
            onNext={handleInstructionNext}
            onClose={closeInstructionModal}
          />
        )}

        <BottomNav />
      </div>
    </>
    );
  }

  if (stage === "guide") {
    return (
      <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileSelected}
        />

        <div className="max-w-[1200px] mx-auto px-4 md:px-8 pt-12 pb-32">
          {/* Đã FIX: Ẩn nút Back về trang trước trên Mobile, gỡ nút Home */}
          <div className="flex items-center justify-start mb-6">
            <button
              onClick={() => setStage("prep")}
              className="w-10 h-10 rounded-full hidden md:flex items-center justify-center"
              style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.08)" }}
              aria-label="Quay lại"
            >
              <ArrowLeft className="w-4 h-4" style={{ color: "#000000" }} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-5 items-start">
            <div
              className="rounded-[32px] p-5 md:p-6"
              style={{ background: "#FFFFFF", boxShadow: "0 8px 24px rgba(15,23,42,0.06)" }}
            >
              <div className="aspect-[3/4] w-full rounded-[28px] overflow-hidden relative" style={{ background: "#111827" }}>
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                <div
                  className="absolute inset-[10%] rounded-[32px] border-2 border-dashed pointer-events-none"
                  style={{ borderColor: "rgba(255,255,255,0.75)" }}
                />
              </div>

              <div className="mt-5 flex flex-col md:flex-row gap-3">
                <button
                  onClick={handleCapture}
                  className="flex-1 min-h-[56px] rounded-2xl font-bold flex items-center justify-center gap-2"
                  style={{ background: "#000000", color: "#FFFFFF" }}
                >
                  <Camera className="w-4 h-4" />
                  Chụp ảnh
                </button>
                <button
                  onClick={openFilePicker}
                  className="flex-1 min-h-[56px] rounded-2xl font-semibold flex items-center justify-center gap-2"
                  style={{ background: "#FFF4F2", color: "#000000", border: "1px solid rgba(0,0,0,0.08)" }}
                >
                  <Upload className="w-4 h-4" />
                  Tải ảnh lên
                </button>
              </div>
            </div>

            <div
              className="rounded-[32px] p-5"
              style={{ background: "#FFFFFF", boxShadow: "0 8px 24px rgba(15,23,42,0.06)" }}
            >
              <p className="text-xs font-semibold uppercase tracking-wide mb-3" style={{ color: "rgba(0,0,0,0.42)" }}>
                Hướng dẫn nhanh
              </p>
              <div className="space-y-3">
                {[
                  "Giữ khuôn mặt ở giữa khung hình.",
                  "Không cúi mặt hoặc ngửa mặt quá nhiều.",
                  "Tránh ánh sáng quá gắt hoặc ngược sáng.",
                  "Không để tay, tóc hoặc khẩu trang che mặt.",
                ].map((item) => (
                  <div key={item} className="flex items-start gap-3">
                    <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "#FFF4F2" }}>
                      <Check className="w-3.5 h-3.5" style={{ color: "#FF9494" }} />
                    </div>
                    <p className="text-sm leading-relaxed" style={{ color: "rgba(0,0,0,0.65)" }}>
                      {item}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <BottomNav />
      </div>
    );
  }

  if (stage === "preview") {
    return (
      <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileSelected}
        />

        <div className="max-w-[1100px] mx-auto px-4 md:px-8 pt-12 pb-32">
          <div
            className="rounded-[32px] p-4 md:p-6"
            style={{ background: "#FFFFFF", boxShadow: "0 8px 24px rgba(15,23,42,0.06)" }}
          >
            <div className="rounded-[28px] overflow-hidden" style={{ background: "#111827" }}>
              {capturedImage ? (
                <img src={capturedImage} alt="Ảnh xem trước" className="w-full object-cover" style={{ maxHeight: "72vh" }} />
              ) : (
                <div className="aspect-[3/4] flex items-center justify-center">
                  <ImagePlus className="w-10 h-10" style={{ color: "rgba(255,255,255,0.55)" }} />
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-col md:flex-row gap-3">
              <button
                onClick={handleRetake}
                className="flex-1 min-h-[56px] rounded-2xl font-semibold"
                style={{ background: "#FFF4F2", color: "#000000", border: "1px solid rgba(0,0,0,0.08)" }}
              >
                Chụp lại
              </button>
              <button
                onClick={handleAnalyze}
                className="flex-1 min-h-[56px] rounded-2xl font-bold"
                style={{ background: "#FF8D8D", color: "#000000" }}
              >
                Phân tích ảnh
              </button>
            </div>
          </div>
        </div>
        <BottomNav />
      </div>
    );
  }

  if (stage === "analyzing") {
    return (
      <div className="min-h-screen flex items-center justify-center px-4" style={{ background: "#FFF4F2" }}>
        <div
          className="w-full max-w-[560px] rounded-[32px] p-8 text-center"
          style={{ background: "#FFFFFF", boxShadow: "0 8px 24px rgba(15,23,42,0.06)" }}
        >
          <div className="w-16 h-16 rounded-full mx-auto mb-5 flex items-center justify-center" style={{ background: "#FFF4F2" }}>
            <ScanFace className="w-8 h-8" style={{ color: "#FF9494" }} />
          </div>
          <h2 className="text-xl font-bold mb-2" style={{ color: "#000000" }}>
            Đang phân tích làn da
          </h2>
          <p className="text-sm mb-6" style={{ color: "rgba(0,0,0,0.65)" }}>
            Hệ thống đang xử lý ảnh và tổng hợp các chỉ số.
          </p>

          <div className="h-3 rounded-full overflow-hidden mb-4" style={{ background: "#F1D1D3" }}>
            <div className="h-full rounded-full transition-all duration-500" style={{ width: `${progress}%`, background: "#FF8D8D" }} />
          </div>

          <p className="text-sm font-medium" style={{ color: "#000000" }}>
            {stepText}
          </p>
        </div>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div className="max-w-[1180px] mx-auto px-4 md:px-8 pt-12 pb-32">
        {/* Đã FIX: Gỡ nút Home, Căn chỉnh Header cho Result */}
        <div className="flex items-center relative justify-center mb-6">
          <button onClick={handleRetake} className="absolute left-0 text-sm font-semibold" style={{ color: "#FF8D8D" }}>
            Chụp lại
          </button>
          <p className="font-bold text-center" style={{ color: "#000000" }}>
            Kết quả phân tích
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] gap-5 items-start">
          <div className="space-y-4">
            <div
              className="rounded-[32px] overflow-hidden"
              style={{ background: "#FFFFFF", boxShadow: "0 8px 24px rgba(15,23,42,0.06)" }}
            >
              {resultImage ? (
                <img
                  src={resultImage}
                  alt="Kết quả phân tích da"
                  className="w-full aspect-[4/5] sm:aspect-[3/4] object-cover"
                />
              ) : null}

              <div className="p-6 text-center">
                <p className="text-sm font-medium mb-1" style={{ color: "rgba(0,0,0,0.65)" }}>
                  Điểm sức khỏe da
                </p>
                <p className="text-5xl font-bold mb-1" style={{ color: "#000000" }}>
                  {analysisResult?.overall_score ?? 0}
                </p>
                <p className="text-sm" style={{ color: "rgba(0,0,0,0.40)" }}>
                  /100
                </p>
              </div>
            </div>

            <button
              onClick={() => navigate("/routine")}
              className="w-full min-h-[56px] rounded-3xl font-bold text-base"
              style={{ background: "#FF8D8D", color: "#000000" }}
            >
              Xem routine của bạn
            </button>

          </div>

          <div className="space-y-4">
            {/* MACS core metrics */}
            <div className="rounded-[32px] p-6" style={{ background: "#FFFFFF", boxShadow: "0 8px 24px rgba(15,23,42,0.06)" }}>
              <h3 className="font-bold mb-1" style={{ color: "#000000" }}>Chỉ số da cốt lõi</h3>
              <p className="text-xs mb-4" style={{ color: "rgba(0,0,0,0.40)" }}>M · A · C · S</p>
              {(() => {
                const { M, A, C, S } = getMACSMetrics(analysisResult);
                return (
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { key: "M", label: "Sạch mụn", value: M, color: "#FF9494", desc: "Acne score" },
                      { key: "A", label: "Độ ẩm", value: A, color: "#3b82f6", desc: "Hydration" },
                      { key: "C", label: "Kết cấu", value: C, color: "#8b5cf6", desc: "Texture" },
                      { key: "S", label: "Độ sáng", value: S, color: "#f59e0b", desc: "Brightness" },
                    ].map((m) => (
                      <div key={m.key} className="rounded-2xl p-4" style={{ background: "#FFF4F2", border: `1.5px solid ${m.color}22` }}>
                        <div className="flex items-center justify-between mb-2">
                          <div>
                            <span className="text-xs font-black uppercase tracking-wider" style={{ color: m.color }}>{m.key}</span>
                            <p className="text-sm font-bold" style={{ color: "#000000" }}>{m.label}</p>
                            <p className="text-[10px]" style={{ color: "rgba(0,0,0,0.40)" }}>{m.desc}</p>
                          </div>
                          <span className="text-2xl font-black" style={{ color: m.color }}>{m.value}</span>
                        </div>
                        <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.08)" }}>
                          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${m.value}%`, background: m.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            {/* Composite indices */}
            <div className="rounded-[32px] p-6" style={{ background: "#FFFFFF", boxShadow: "0 8px 24px rgba(15,23,42,0.06)" }}>
              <h3 className="font-bold mb-1" style={{ color: "#000000" }}>Chỉ số tổng hợp</h3>
              <p className="text-xs mb-4" style={{ color: "rgba(0,0,0,0.40)" }}>Tính từ M · A · C · S</p>
              {(() => {
                const { M, A, C, S } = getMACSMetrics(analysisResult);
                return (
                  <div className="space-y-3">
                    {getCompositeIndices(M, A, C, S).map((idx) => (
                      <div key={idx.key} className="rounded-2xl p-4" style={{ background: "#FFF4F2", border: `1px solid ${idx.color}18` }}>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="min-w-0">
                            <p className="text-sm font-black" style={{ color: "#000000" }}>{idx.label}</p>
                            <p className="text-xs font-medium" style={{ color: "rgba(0,0,0,0.55)" }}>{idx.sublabel}</p>
                            <p className="text-[10px] mt-0.5" style={{ color: "rgba(0,0,0,0.38)" }}>{idx.desc}</p>
                          </div>
                          <div className="flex-shrink-0 text-right">
                            <span className="text-2xl font-black" style={{ color: idx.color }}>{idx.value}</span>
                          </div>
                        </div>
                        <div className="h-2 rounded-full overflow-hidden" style={{ background: "rgba(0,0,0,0.08)" }}>
                          <div className="h-full rounded-full transition-all duration-700" style={{ width: `${idx.value}%`, background: idx.color }} />
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>

            <div
              className="rounded-[32px] p-6"
              style={{ background: "#FFFFFF", boxShadow: "0 8px 24px rgba(15,23,42,0.06)" }}
            >
              <h3 className="font-bold mb-4" style={{ color: "#000000" }}>
                Vấn đề phát hiện
              </h3>

              {analysisResult?.diseases?.length ? (
                <div className="space-y-3">
                  {analysisResult.diseases
                    .sort((a, b) => b.pct - a.pct)
                    .map((disease) => (
                      <div
                        key={`${disease.name}-${disease.severity}`}
                        className="rounded-2xl p-4"
                        style={{ background: "#FFF4F2" }}
                      >
                        <div className="flex items-center justify-between gap-3 mb-1">
                          <p className="font-semibold" style={{ color: "#000000" }}>
                            {toDiseaseVI(disease.name)}
                          </p>
                          <span className="text-sm font-bold" style={{ color: "#FF8D8D" }}>
                            {disease.pct}%
                          </span>
                        </div>
                        <p className="text-sm" style={{ color: "rgba(0,0,0,0.65)" }}>
                          Mức độ: {disease.severity}
                        </p>
                      </div>
                    ))}
                </div>
              ) : (
                <p className="text-sm" style={{ color: "rgba(0,0,0,0.65)" }}>
                  Chưa phát hiện vấn đề nổi bật trên ảnh hiện tại.
                </p>
              )}
            </div>

            {analysisResult?.ai_summary ? (
              <div
                className="rounded-[32px] p-6"
                style={{ background: "#FFFFFF", boxShadow: "0 8px 24px rgba(15,23,42,0.06)" }}
              >
                <h3 className="font-bold mb-3" style={{ color: "#000000" }}>
                  Tóm tắt AI
                </h3>
                <p className="text-sm leading-relaxed" style={{ color: "rgba(0,0,0,0.65)" }}>
                  {analysisResult.ai_summary}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}