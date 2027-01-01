import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, Crown, Star, ChevronLeft, ChevronRight } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import { toast } from "sonner";
import { apiClient } from "../../lib/api-client";
import { getApiErrorMessage } from "../../lib/api-error";
import { useAuth } from "../../contexts/AuthContext";
import { InitialAvatar } from "../components/InitialAvatar";
import logoImage from "figma:asset/780248e0cae17c661babfbbb5b0b8968d10bd3c4.png";

type PlanDuration = "1" | "3" | "6" | "12";

const durationOptions = [
  { duration: "1" as const, label: "1 tháng" },
  { duration: "3" as const, label: "3 tháng" },
  { duration: "6" as const, label: "6 tháng" },
  { duration: "12" as const, label: "12 tháng", popular: true }
];

const priceMap: Record<PlanDuration, number> = {
  "1": 69_000,
  "3": 169_000,
  "6": 329_000,
  "12": 599_000,
};

const durationToCycle: Record<PlanDuration, string> = {
  "1": "1month",
  "3": "3month",
  "6": "6month",
  "12": "12month",
};

// Dữ liệu đánh giá từ WelcomePage
const testimonials = [
  { quote: "Mình bị mụn 3 năm, thử đủ loại mỹ phẩm rồi. Xong cài app này chụp ảnh, nó đề xuất routine, sau 2 tuần da đỡ thấy rõ luôn.", name: "Minh Anh", role: "Sinh viên, 22 tuổi", stars: 5 },
  { quote: "Tính năng quét thành phần mỹ phẩm xịn thật. Mình quét kem dưỡng đang dùng mới biết có cồn khô, hoá ra đây là lý do da mình kích ứng bấy lâu.", name: "Thanh Hà", role: "Nhân viên văn phòng, 27 tuổi", stars: 5 },
  { quote: "Chồng mình cũng dùng chung. Tối nào hai vợ chồng cũng mở app so sánh tiến trình. Thấy da cải thiện từng tuần, có động lực chăm sóc hơn hẳn.", name: "Khánh Linh", role: "Freelancer, 24 tuổi", stars: 5 },
  { quote: "Ban đầu tưởng AI nói chung chung, ai ngờ phân tích da mình chi tiết thật. Mỗi ngày chụp một tấm, nhìn lại sau 1 tháng thấy da khác hẳn.", name: "Anh Thư", role: "Sinh viên, 18 tuổi", stars: 5 },
  { quote: "Mình là con trai, trước toàn nghĩ skincare phức tạp lắm. Nhưng app nó gợi ý routine AM/PM đơn giản, làm theo thôi. Da đỡ dầu với mụn hẳn sau 1 tuần.", name: "Hoàng Nam", role: "Kỹ sư, 26 tuổi", stars: 5 },
];

const faqs = [
  {
    q: "Trial hoạt động thế nào?",
    a: "Tài khoản mới được dùng full tính năng trong 7 ngày. Hết hạn trial, hệ thống sẽ yêu cầu chuyển sang Pro.",
  },
  {
    q: "Thanh toán bằng gì?",
    a: "Thanh toán qua PayOS bằng QR, ví điện tử hoặc chuyển khoản ngân hàng được hỗ trợ.",
  },
  {
    q: "Có hoàn tiền không?",
    a: "Không. Sau khi PayOS xác nhận giao dịch thành công, SkinSunny không áp dụng hoàn tiền.",
  },
];

function formatPrice(price: number) {
  return `${Math.round(price).toLocaleString("vi-VN")}đ`;
}

const glassCard = {
  background: "rgba(255,255,255,0.60)",
  backdropFilter: "blur(14px)",
  WebkitBackdropFilter: "blur(14px)",
  border: "1px solid rgba(255,255,255,0.75)",
  boxShadow: "0 4px 20px rgba(0,0,0,0.05), 0 1px 4px rgba(0,0,0,0.03)",
} as React.CSSProperties;

// CSS chuyên dụng cho Carousel của WelcomePage
const CAROUSEL_STYLE = `
  .carousel-scroll {
    display: flex; gap: 20px; overflow-x: auto;
    padding-bottom: 12px; cursor: grab;
    -webkit-overflow-scrolling: touch;
    scroll-snap-type: x mandatory; scrollbar-width: none;
  }
  .carousel-scroll:active { cursor: grabbing; }
  .carousel-scroll::-webkit-scrollbar { display: none; }
  .carousel-scroll > * { scroll-snap-align: start; }
  .desktop-cta { display: none; }
  @media(min-width: 768px) {
    .desktop-cta { display: flex !important; }
  }
`;

// The message box mounts after this page, so an immediate message is lost.
function showAfterMount(message: string) {
  setTimeout(() => toast.error(message), 0);
}

export function SubscriptionPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [selectedDuration, setSelectedDuration] = useState<PlanDuration | null>(null);
  const [paying, setPaying] = useState(false);
  const handledPayOSReturnRef = useRef(false);
  const { refreshUser } = useAuth();
  
  // Logic Carousel
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const CARD_WIDTH = 360; 
  const scrollCarousel = (dir: "prev" | "next") => {
    carouselRef.current?.scrollBy({ left: dir === "next" ? CARD_WIDTH : -CARD_WIDTH, behavior: "smooth" });
  };

  useEffect(() => {
    if (handledPayOSReturnRef.current) return;
    const code = searchParams.get("code");
    const cancel = searchParams.get("cancel");
    const orderCode = searchParams.get("orderCode");
    const status = searchParams.get("status")?.toLowerCase();
    const isPayOSReturn =
      code !== null ||
      cancel === "true" ||
      status === "cancelled" ||
      status === "canceled" ||
      status === "cancel";
    if (!isPayOSReturn) return;

    handledPayOSReturnRef.current = true;

    if (
      cancel === "true" ||
      status === "cancelled" ||
      status === "canceled" ||
      status === "cancel"
    ) {
      showAfterMount("Thanh toán đã bị hủy.");
      navigate("/subscription", { replace: true });
      return;
    }

    if (code === "00" && orderCode) {
      apiClient
        .post("/billing/subscriptions/verify", { order_code: orderCode })
        .then(({ data }) => {
          if (data?.status === "active") {
            toast.success("Gói Pro đã được kích hoạt thành công!");
          } else {
            toast.info(
              "Thanh toán đang được xác nhận. Gói Pro sẽ kích hoạt trong vài phút.",
            );
          }
        })
        .catch((err: unknown) => {
          const httpStatus = (err as { response?: { status?: number } })?.response?.status;
          if (httpStatus === 402) {
            toast.info(
              "Thanh toán đang được xác nhận. Gói Pro sẽ kích hoạt trong vài phút.",
            );
          } else {
            toast.error(
              "Không thể xác nhận thanh toán. Vui lòng liên hệ hỗ trợ nếu đã thanh toán.",
            );
          }
        })
        .finally(() => {
          refreshUser();
          navigate("/subscription", { replace: true });
        });
    } else {
      showAfterMount("Thanh toán không thành công.");
      navigate("/subscription", { replace: true });
    }
  }, [navigate, refreshUser, searchParams]);

  const handleSubscribe = async () => {
    if (!selectedDuration) {
      toast.error("Vui lòng chọn thời hạn");
      return;
    }
    setPaying(true);
    try {
      const { data } = await apiClient.post("/billing/subscriptions/initiate", {
        plan_type: "pro",
        billing_cycle: durationToCycle[selectedDuration],
        payment_method: "payos",
        auto_renew: false,
      });
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
        return;
      }
      toast.success("Đã tạo yêu cầu thanh toán Pro");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Lỗi tạo thanh toán Pro"));
    } finally {
      setPaying(false);
    }
  };

  const selectedOption = durationOptions.find((d) => d.duration === selectedDuration);

  return (
    <div
      className="min-h-screen"
      style={{ background: "linear-gradient(160deg, #ffb8b8 0%, #ffd4d4 30%, #FFF4F2 100%)" }}
    >
      <style>{CAROUSEL_STYLE}</style>
      
      {/* ── Header ── */}
      <div
        className="sticky top-0 z-10 px-6 py-4 flex items-center justify-between"
        style={{
          background: "rgba(255,255,255,0.88)",
          backdropFilter: "blur(20px)",
          WebkitBackdropFilter: "blur(20px)",
          borderBottom: "1px solid rgba(255,200,200,0.18)",
        }}
      >
        <button
          onClick={() => navigate("/home", { replace: true })}
          className="w-10 h-10 rounded-2xl flex items-center justify-center"
          style={{ background: "rgba(245,245,245,0.8)" }}
          aria-label="Quay lại"
        >
          <ArrowLeft className="w-4 h-4" style={{ color: "#1A1A1A" }} />
        </button>
        <img src={logoImage} alt="SkinSunny" className="h-8 w-auto" />
        <div className="w-10" />
      </div>

      <div className={selectedDuration ? "pb-36" : "pb-20"}>

        {/* ── Hero ── */}
        <div className="text-center px-6 pt-6 pb-4">
          <div
            className="w-12 h-12 rounded-3xl flex items-center justify-center mx-auto mb-4"
            style={{
              background: "linear-gradient(135deg, #FF9494 0%, #ff7070 100%)",
              boxShadow: "0 8px 24px rgba(255,148,148,0.35)",
            }}
          >
            <Crown className="w-6 h-6" style={{ color: "#ffffff" }} />
          </div>
          <h1
            className="text-2xl font-bold mb-2"
            style={{ color: "#1A1A1A", letterSpacing: "-0.5px" }}
          >
            SkinSunny Pro
          </h1>
        </div>

        {/* ── 4 Pricing Cards ── */}
        <div className="px-4 sm:px-5 max-w-5xl mx-auto">
          <p
            className="text-xs font-semibold uppercase tracking-widest mb-5 text-center"
            style={{ color: "#000000" }}
          >
            Chọn thời hạn
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {durationOptions.map((opt) => {
              const isSelected = selectedDuration === opt.duration;
              return (
                <button
                  key={opt.duration}
                  onClick={() => setSelectedDuration(opt.duration)}
                  className="relative rounded-3xl text-left transition-all duration-200 px-4 py-3 sm:p-6"
                  style={
                    isSelected
                      ? {
                          background: "rgba(255,245,245,0.90)",
                          backdropFilter: "blur(12px)",
                          WebkitBackdropFilter: "blur(12px)",
                          border: "2px solid #FF9494",
                          boxShadow:
                            "0 8px 32px rgba(255,148,148,0.22), 0 2px 8px rgba(255,148,148,0.12)",
                        }
                      : {
                          background: "rgba(255,255,255,0.65)",
                          backdropFilter: "blur(12px)",
                          WebkitBackdropFilter: "blur(12px)",
                          border: "1.5px solid rgba(255,255,255,0.85)",
                          boxShadow:
                            "0 4px 20px rgba(0,0,0,0.05), 0 1px 3px rgba(0,0,0,0.03)",
                        }
                  }
                >
                  {opt.popular && (
                    <div
                      className="absolute -top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full whitespace-nowrap"
                      style={{
                        background: "linear-gradient(90deg, #FF9494 0%, #ff7474 100%)",
                        boxShadow: "0 2px 8px rgba(255,148,148,0.4)",
                      }}
                    >
                      <span className="text-xs font-bold" style={{ color: "#ffffff" }}>
                        Tốt nhất
                      </span>
                    </div>
                  )}

                  {isSelected && (
                    <div
                      className="absolute top-3 right-3 w-5 h-5 rounded-full flex items-center justify-center"
                      style={{ background: "#FF9494" }}
                    >
                      <Check className="w-3 h-3" style={{ color: "#ffffff" }} />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-3 sm:hidden">
                    <p className="font-semibold text-sm leading-tight" style={{ color: "#FF9494" }}>
                      {opt.label}
                    </p>
                    <p className="font-bold text-base leading-tight" style={{ color: "#1A1A1A" }}>
                      {formatPrice(priceMap[opt.duration])}
                    </p>
                  </div>

                  <div className="hidden sm:block">
                    <p className="font-semibold text-sm mb-5" style={{ color: "#FF9494" }}>
                      {opt.label}
                    </p>
                    <p className="text-2xl font-bold" style={{ color: "#1A1A1A" }}>
                      {formatPrice(priceMap[opt.duration])}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* ── Social Proof / Customer Reviews (Carousel) ── */}
        <div className="px-4 sm:px-5 max-w-5xl mx-auto mt-10">
          <h3
            className="font-bold text-center mb-6 text-xl"
            style={{ color: "#1A1A1A", letterSpacing: "-0.3px" }}
          >
            Khách hàng nói gì về SkinSunny Pro?
          </h3>

          <div style={{ position: "relative" }}>
            <button
              onClick={() => scrollCarousel("prev")}
              aria-label="Xem đánh giá trước"
              className="desktop-cta"
              style={{
                position: "absolute", left: -20, top: "50%", transform: "translateY(-50%)",
                zIndex: 10, width: 44, height: 44, borderRadius: "50%", border: "none",
                background: "#fff", cursor: "pointer",
                boxShadow: "0 4px 18px rgba(0,0,0,0.12)",
                alignItems: "center", justifyContent: "center",
              }}
            >
              <ChevronLeft style={{ width: 20, height: 20, color: "#FF9494" }} strokeWidth={2.5} />
            </button>

            <div ref={carouselRef} className="carousel-scroll" style={{ padding: "8px 4px 16px" }}>
              {testimonials.map(({ quote, name, role, stars }) => (
                <div key={name} style={{ minWidth: 320, maxWidth: 340, ...glassCard, borderRadius: 24, padding: "28px", display: "flex", flexDirection: "column", flexShrink: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                    <InitialAvatar name={name} />
                    <div style={{ display: "flex", gap: 2 }}>
                      {Array.from({ length: stars }).map((_, i) => (
                        <Star key={i} style={{ width: 13, height: 13, color: "#FF9494" }} fill="#FF9494" />
                      ))}
                    </div>
                  </div>
                  <p className="text-sm leading-[1.8]" style={{ color: "rgba(0,0,0,0.68)", flex: 1, marginBottom: 18, fontStyle: "italic" }}>"{quote}"</p>
                  <div>
                    <p className="text-sm font-bold" style={{ color: "#111" }}>{name}</p>
                    <p className="text-xs" style={{ color: "rgba(0,0,0,0.42)", marginTop: 2 }}>{role}</p>
                  </div>
                </div>
              ))}
            </div>

            <button
              onClick={() => scrollCarousel("next")}
              aria-label="Xem đánh giá tiếp theo"
              className="desktop-cta"
              style={{
                position: "absolute", right: -20, top: "50%", transform: "translateY(-50%)",
                zIndex: 10, width: 44, height: 44, borderRadius: "50%", border: "none",
                background: "#fff", cursor: "pointer",
                boxShadow: "0 4px 18px rgba(0,0,0,0.12)",
                alignItems: "center", justifyContent: "center",
              }}
            >
              <ChevronRight style={{ width: 20, height: 20, color: "#FF9494" }} strokeWidth={2.5} />
            </button>
          </div>
        </div>

        {/* ── FAQ ── */}
        <div className="px-4 sm:px-5 max-w-5xl mx-auto mt-4 mb-2">
          <div className="rounded-3xl p-6 sm:p-7" style={glassCard}>
            <h3 className="font-bold mb-6" style={{ color: "#1A1A1A" }}>
              Câu hỏi thường gặp
            </h3>
            <div className="space-y-5">
              {faqs.map((item, i) => (
                <div key={item.q}>
                  <p className="font-semibold text-sm mb-1.5" style={{ color: "#1A1A1A" }}>
                    {item.q}
                  </p>
                  <p className="text-sm leading-relaxed" style={{ color: "#000000" }}>
                    {item.a}
                  </p>
                  {i < faqs.length - 1 && (
                    <div
                      className="mt-5"
                      style={{ borderBottom: "1px solid rgba(0,0,0,0.05)" }}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Fixed bottom CTA ── */}
      {selectedDuration && (
        <div
          className="fixed bottom-0 left-0 right-0 z-[60] px-4 pt-3"
          style={{
            background: "rgba(255,255,255,0.96)",
            backdropFilter: "blur(24px)",
            WebkitBackdropFilter: "blur(24px)",
            borderTop: "1px solid rgba(255,200,200,0.22)",
            paddingBottom: "calc(12px + env(safe-area-inset-bottom, 0px))",
          }}
        >
          <div style={{ maxWidth: "540px", margin: "0 auto" }}>
            <div className="flex items-center justify-between gap-2 sm:gap-3 mb-2">
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-xs leading-tight mb-1" style={{ color: "#FF9494" }}>
                  Pro · {selectedOption?.label}
                </p>
                <span className="font-bold text-base leading-none" style={{ color: "#FF9494" }}>
                  {formatPrice(priceMap[selectedDuration])}
                </span>
              </div>
              <button
                onClick={handleSubscribe}
                disabled={paying}
                className="flex-shrink-0 px-4 py-2.5 sm:px-5 sm:py-3 rounded-2xl font-bold text-sm transition-opacity disabled:opacity-60"
                style={{
                  background: "linear-gradient(90deg, #FF9494 0%, #ff7474 100%)",
                  color: "#ffffff",
                  boxShadow: "0 4px 16px rgba(255,148,148,0.38)",
                }}
              >
                {paying ? "Đang xử lý..." : "Đăng ký ngay"}
              </button>
            </div>
            <p className="text-[10px] leading-snug text-center mt-2 mx-1" style={{ color: "#868686" }}>
              Thanh toán qua PayOS · Không hoàn tiền sau khi giao dịch được xác nhận
            </p>
          </div>
        </div>
      )}
    </div>
  );
}