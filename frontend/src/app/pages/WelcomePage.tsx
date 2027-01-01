import { useEffect, useState, useRef } from "react";
import { Link, Navigate } from "react-router";
import {
  ArrowRight, Camera, BarChart3, Heart,
  MessageCircle, CheckCircle, ChevronDown,
  Star, X, Menu, ChevronLeft, ChevronRight,
} from "lucide-react";
import { FacePlaceholder } from "../components/FacePlaceholder";
import { InitialAvatar } from "../components/InitialAvatar";
import logoImage from "figma:asset/780248e0cae17c661babfbbb5b0b8968d10bd3c4.png";

/* ─────────────────────────────────────────────
   Global styles
───────────────────────────────────────────── */
const GLOBAL_STYLE = `
  /* ── ĐÃ FIX FONT: Dùng Playfair Display để hỗ trợ tiếng Việt hoàn hảo, chống vỡ font ── */
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700&display=swap');
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');
  
  *, body { font-family: 'Inter', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
  
  .serif { 
    font-family: 'Playfair Display', ui-serif, Georgia, serif !important; 
  }
  
  html { scroll-behavior: smooth; }

  /* ── Scroll-reveal ── */
  [data-reveal] {
    opacity: 0; transform: translateY(32px);
    transition: opacity 0.75s cubic-bezier(0.16,1,0.3,1),
                transform 0.75s cubic-bezier(0.16,1,0.3,1);
    transition-delay: var(--reveal-delay, 0ms);
  }
  [data-reveal].revealed { opacity: 1; transform: translateY(0); }
  [data-reveal-stagger] > * {
    opacity: 0; transform: translateY(24px);
    transition: opacity 0.65s cubic-bezier(0.16,1,0.3,1),
                transform 0.65s cubic-bezier(0.16,1,0.3,1);
    transition-delay: var(--reveal-delay, 0ms);
  }
  [data-reveal-stagger] > *.revealed { opacity: 1; transform: translateY(0); }
  [data-reveal-stagger] > *:nth-child(1) { --reveal-delay: 0ms; }
  [data-reveal-stagger] > *:nth-child(2) { --reveal-delay: 90ms; }
  [data-reveal-stagger] > *:nth-child(3) { --reveal-delay: 180ms; }
  [data-reveal-stagger] > *:nth-child(4) { --reveal-delay: 270ms; }
  [data-reveal-stagger] > *:nth-child(5) { --reveal-delay: 360ms; }
  [data-reveal-stagger] > *:nth-child(6) { --reveal-delay: 450ms; }

  /* ── Drawer ── */
  .drawer-overlay {
    position: fixed; inset: 0; z-index: 200;
    background: rgba(255,244,242,0.97); backdrop-filter: blur(24px);
    display: flex; flex-direction: column;
    transform: translateX(-100%);
    transition: transform 0.38s cubic-bezier(0.16,1,0.3,1);
  }
  .drawer-overlay.open { transform: translateX(0); }

  /* ── Carousel ── */
  .carousel-scroll {
    display: flex; gap: 20px; overflow-x: auto;
    padding-bottom: 12px; cursor: grab;
    -webkit-overflow-scrolling: touch;
    scroll-snap-type: x mandatory; scrollbar-width: none;
  }
  .carousel-scroll:active { cursor: grabbing; }
  .carousel-scroll::-webkit-scrollbar { display: none; }
  .carousel-scroll > * { scroll-snap-align: start; }

  /* ── Feature tabs ── */
  .feat-tab-list {
    display: flex; gap: 10px; overflow-x: auto; flex-wrap: wrap;
    -webkit-overflow-scrolling: touch; scrollbar-width: none; padding-bottom: 4px;
    justify-content: center;
  }
  .feat-tab-list::-webkit-scrollbar { display: none; }
  .feat-tab-panel { display: grid; grid-template-columns: 1fr; gap: 32px; }

  /* ── How It Works 3-card grid ── */
  .how-cards-grid {
    display: grid; grid-template-columns: 1fr; gap: 24px;
  }

  /* ── Navbar responsive ── */
  .desktop-nav   { display: none; }
  .desktop-login { display: none; }
  .desktop-cta   { display: none; }
  .mobile-hamburger { display: flex; }
  .nav-link {
    font-size: 13px; font-weight: 500; letter-spacing: 0.01em;
    color: rgba(0,0,0,0.55); text-decoration: none;
    transition: color 0.2s;
  }
  .nav-link:hover { color: #000; }

  /* ── Hero Nâng cấp: Tách biệt Ảnh và Text trên Mobile ── */
  .hero-section { 
    background-color: #FFF4F2;
    background-image: radial-gradient(circle at top right, rgba(255,189,189,0.3) 0%, transparent 60%),
                      radial-gradient(circle at bottom left, rgba(255,236,236,0.5) 0%, transparent 60%);
    position: relative; 
    overflow: hidden; 
  }
  .hero-container { 
    display: flex; 
    flex-direction: column; 
    position: relative; 
  }
  .hero-image-col {
    position: relative; 
    width: 100%; 
    height: 55vh;         /* Giới hạn chiều cao ảnh ở 55% màn hình */
    min-height: 400px; 
    max-height: 550px;
    flex-shrink: 0; 
    overflow: hidden;
    z-index: 10; 
    background: transparent;
  }
  
  /* Phần Text được đẩy xuống dưới ảnh, hòa làm một với nền mà không đè lên mặt */
  .hero-text-col {
    position: relative; 
    padding: 0 24px 40px; 
    text-align: center;
    background: transparent; 
    margin-top: -30px; /* Nhích lên xíu để nối mạch với ảnh */
    z-index: 20;
  }
  
  .hero-badge-wrap { display: flex; justify-content: center; margin-bottom: 18px; }
  .hero-subtext { max-width: 360px; margin: 0 auto 28px; }
  .hero-cta-wrap { display: block; }
  .hero-cta-inner { width: 100%; height: 58px; }
  .hero-edge-blend { display: none; }
  .hero-trust-badges { display: none; }

  /* Blend mờ ở đáy ảnh trên mobile để tiếp nối mượt với phần Text */
  .hero-mobile-blend {
    position: absolute; bottom: 0; left: 0; width: 100%; height: 35%;
    background: linear-gradient(to bottom, rgba(255,244,242,0) 0%, #FFF4F2 100%);
    z-index: 12; pointer-events: none;
  }

  /* AI Scanner Constraints for Mobile - Đã hạ thấp xuống vùng mặt */
  .ai-scanner-box {
    position: absolute;
    top: 15%; left: 15%; right: 15%; bottom: 20%; 
    z-index: 15; pointer-events: none;
    overflow: hidden;
  }

  /* ── CTA hover ── */
  .hero-cta-btn {
    transition: transform 0.2s cubic-bezier(0.16,1,0.3,1),
                box-shadow 0.2s cubic-bezier(0.16,1,0.3,1);
  }
  .hero-cta-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 18px 48px rgba(255,148,148,0.52) !important;
  }
  .hero-cta-btn:active { transform: translateY(0); }

  /* ── AI scanner keyframes ── */
  @keyframes scan-laser {
    0%   { transform: translateY(-100%); }
    100% { transform: translateY(200%); } 
  }
  @keyframes ping-soft {
    0%,100% { opacity: 0.6; transform: scale(1); }
    50%     { opacity: 0;   transform: scale(1.5); }
  }

  /* ── Desktop breakpoint ── */
  @media(min-width: 768px) {
    .desktop-nav   { display: flex !important; }
    .desktop-login { display: block !important; }
    .desktop-cta   { display: block !important; }
    .mobile-hamburger { display: none !important; }

    .how-cards-grid {
      grid-template-columns: repeat(3, 1fr); gap: 32px;
    }
    .feat-tab-panel {
      grid-template-columns: 1fr 1fr; gap: 64px; align-items: center;
    }

    .hero-section {
      background-image: radial-gradient(circle at center right, rgba(255,189,189,0.2) 0%, transparent 60%);
    }
    .hero-container {
      flex-direction: row-reverse; align-items: center;
      min-height: calc(100vh - 64px); max-width: 1280px; margin: 0 auto;
    }
    .hero-text-col {
      position: static; width: 50%; padding: 88px 56px 88px 64px;
      text-align: left; background: transparent; margin-top: 0;
    }
    .hero-image-col {
      position: relative; inset: auto; width: 50%; height: calc(100vh - 64px); max-height: none;
    }
    .hero-badge-wrap { justify-content: flex-start; margin-bottom: 24px; }
    .hero-subtext { max-width: 400px; margin: 0 0 36px; }
    .hero-cta-wrap { display: inline-block; }
    .hero-cta-inner { width: auto; height: 60px; padding: 0 44px; }
    
    .hero-edge-blend { display: block; } /* Hiển thị viền blend trái trên desktop */
    .hero-mobile-blend { display: none; } /* Ẩn blend đáy trên desktop */
    .hero-trust-badges { display: flex; }

    .ai-scanner-box {
      top: 20%; left: 25%; right: 25%; bottom: 25%; /* Cân lại khung trên máy tính */
    }
  }

  @media (prefers-reduced-motion: reduce) {
    html { scroll-behavior: auto; }
    [data-reveal], [data-reveal-stagger] > * {
      opacity: 1; transform: none; transition: none;
    }
  }
`;

const testimonials = [
  { quote: "Mình bị mụn 3 năm, thử đủ loại mỹ phẩm rồi. Xong cài app này chụp ảnh, nó đề xuất routine, sau 2 tuần da đỡ thấy rõ luôn.", name: "Minh Anh", role: "Sinh viên, 22 tuổi", stars: 5 },
  { quote: "Tính năng quét thành phần mỹ phẩm xịn thật. Mình quét kem dưỡng đang dùng mới biết có cồn khô, hoá ra đây là lý do da mình kích ứng bấy lâu.", name: "Thanh Hà", role: "Nhân viên văn phòng, 27 tuổi", stars: 5 },
  { quote: "Chồng mình cũng dùng chung. Tối nào hai vợ chồng cũng mở app so sánh tiến trình. Thấy da cải thiện từng tuần, có động lực chăm sóc hơn hẳn.", name: "Khánh Linh", role: "Freelancer, 24 tuổi", stars: 5 },
  { quote: "Ban đầu tưởng AI nói chung chung, ai ngờ phân tích da mình chi tiết thật. Mỗi ngày chụp một tấm, nhìn lại sau 1 tháng thấy da khác hẳn.", name: "Anh Thư", role: "Sinh viên, 18 tuổi", stars: 5 },
  { quote: "Mình là con trai, trước toàn nghĩ skincare phức tạp lắm. Nhưng app nó gợi ý routine AM/PM đơn giản, làm theo thôi. Da đỡ dầu với mụn hẳn sau 1 tuần.", name: "Hoàng Nam", role: "Kỹ sư, 26 tuổi", stars: 5 },
];

const HOW_STEPS = [
  { step: "01", title: "Chụp ảnh mỗi ngày", desc: "Chụp selfie hoặc tải ảnh lên. App tự nhận diện khuôn mặt và kiểm tra ánh sáng, góc chụp để đảm bảo phân tích chính xác nhất." },
  { step: "02", title: "AI phân tích tình trạng da", desc: "Đánh giá 7 chỉ số: mụn, kết cấu, độ ẩm, độ sáng, lỗ chân lông, sắc tố và nếp nhăn - kết quả có ngay trong vài giây." },
  { step: "03", title: "Nhận lộ trình riêng", desc: "Routine AM/PM cá nhân hoá theo loại da và vấn đề cụ thể của bạn tự động cập nhật hàng tuần theo sự cải thiện." },
];

type LucideComponent = typeof Camera;

const FEATURES: { tab: string; Icon: LucideComponent; title: string; desc: string; bullets: string[]; }[] = [
  { tab: "Theo dõi ảnh", Icon: Camera, title: "Theo dõi hành trình da mỗi ngày", desc: "Chụp ảnh mỗi ngày, theo dõi sự cải thiện. So sánh trước/sau theo tuần, tháng với timeline trực quan.", bullets: ["Nhận dạng khuôn mặt tự động", "Kiểm tra chất lượng ảnh (ánh sáng, góc chụp)", "So sánh timeline theo tuần/tháng", "Lưu lịch sử không giới hạn"] },
  { tab: "Phân tích da", Icon: BarChart3, title: "AI đọc da sâu hơn gương", desc: "Phân tích 7 chỉ số sức khoẻ da chỉ trong vài giây cho bạn bức tranh toàn diện mà mắt thường không thể thấy.", bullets: ["7 chỉ số: mụn, kết cấu, độ ẩm, sắc tố, lỗ chân lông…", "Điểm sức khoẻ da tổng thể /100", "Bản đồ mụn nhiệt (heatmap)", "Xu hướng cải thiện theo tuần/tháng"] },
  { tab: "Lộ trình riêng", Icon: Heart, title: "Routine chỉ dành cho làn da bạn", desc: "Không có routine copy-paste. AM/PM steps cá nhân hoá từ kết quả phân tích và tự cập nhật khi da bạn cải thiện.", bullets: ["Routine sáng/tối dựa trên loại da", "Đề xuất sản phẩm phù hợp túi tiền", "Cập nhật hàng tuần theo tiến trình", "Nhắc nhở check-in hàng ngày"] },
  { tab: "Chat tư vấn", Icon: MessageCircle, title: "Chuyên gia da liễu AI 24/7", desc: "Hỏi bất cứ điều gì về skincare thành phần mỹ phẩm, xung đột sản phẩm, lời khuyên và nhận câu trả lời ngay.", bullets: ["Quét và phân tích thành phần mỹ phẩm", "Phát hiện xung đột sản phẩm", "Lời khuyên dựa trên kết quả phân tích thực tế", "Phản hồi tức thì, 24/7"] },
];

const FAQ_ITEMS = [
  { q: "SkinSunny hoạt động thế nào?", a: "Bạn chụp ảnh selfie mỗi ngày. Hệ thống phân tích 7 chỉ số da và đưa ra lộ trình chăm sóc sáng/tối phù hợp được cập nhật hàng tuần." },
  { q: "Dùng thử 7 ngày có giới hạn gì không?", a: "Không giới hạn gì cả. Bạn dùng full tất cả tính năng trong 7 ngày: phân tích da, routine cá nhân hoá, chat tư vấn, theo dõi tiến trình. Không cần thẻ tín dụng." },
  { q: "Dữ liệu của tôi có an toàn không?", a: "Có. Ảnh và dữ liệu da của bạn được mã hoá. Chúng tôi không bán hay chia sẻ dữ liệu cho bên thứ ba. Bạn có thể xoá tài khoản bất kỳ lúc nào." },
  { q: "Tôi không biết gì về skincare có dùng được không?", a: "Dùng tốt. App được thiết kế cho mọi trình độ: từ người mới đến người đã có kinh nghiệm. Mỗi bước đều có giải thích lý do đằng sau." },
  { q: "Huỷ gói Pro có dễ không?", a: "Dễ. Vào Cài đặt > Gói đăng ký là huỷ được ngay. Sau khi huỷ bạn vẫn dùng tiếp đến hết thời gian đã thanh toán." },
];

/* ─────────────────────────────────────────────
   AI Facial Scanner Overlay 
───────────────────────────────────────────── */
function AIScannerOverlay() {
  return (
    <div className="ai-scanner-box">
      {/* 4 Góc khung vuông ôm gọn mặt */}
      <div style={{ position: "absolute", top: 0, left: 0, width: 32, height: 32, borderTop: "3px solid #fff", borderLeft: "3px solid #fff", borderRadius: "8px 0 0 0" }} />
      <div style={{ position: "absolute", top: 0, right: 0, width: 32, height: 32, borderTop: "3px solid #fff", borderRight: "3px solid #fff", borderRadius: "0 8px 0 0" }} />
      <div style={{ position: "absolute", bottom: 0, left: 0, width: 32, height: 32, borderBottom: "3px solid #fff", borderLeft: "3px solid #fff", borderRadius: "0 0 0 8px" }} />
      <div style={{ position: "absolute", bottom: 0, right: 0, width: 32, height: 32, borderBottom: "3px solid #fff", borderRight: "3px solid #fff", borderRadius: "0 0 8px 0" }} />

      {/* Tia laser quét chạy dọc trong khung box */}
      <div style={{
        position: "absolute", top: 0, left: 0, width: "100%", height: "35%",
        animation: "scan-laser 2.5s ease-in-out infinite",
        pointerEvents: "none", zIndex: 20,
      }}>
        <div style={{ width: "100%", height: 2, background: "#fff", boxShadow: "0 0 14px 4px rgba(255,255,255,0.85)" }} />
        <div style={{ width: "100%", height: "100%", background: "linear-gradient(to bottom, rgba(255,255,255,0.25), transparent)" }} />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Feature tab visual panels
───────────────────────────────────────────── */
function FeatureVisual({ index }: { index: number }) {
  const wrap = {
    background: "linear-gradient(145deg, #FFF4F2 0%, #FFE8E8 100%)",
    borderRadius: 28,
    padding: "36px 32px",
    position: "relative" as const,
    overflow: "hidden" as const,
    minHeight: 300,
    display: "flex" as const,
    flexDirection: "column" as const,
    justifyContent: "center" as const,
    boxShadow: "0 4px 32px rgba(255,148,148,0.12)",
  };
  const blob = {
    position: "absolute" as const,
    width: 200, height: 200, borderRadius: "50%",
    background: "rgba(255,148,148,0.10)",
    pointerEvents: "none" as const,
  };

  if (index === 0) {
    return (
      <div style={wrap}>
        <div style={{ ...blob, top: -60, right: -60 }} />
        <div style={{ position: "relative", aspectRatio: "4/3", borderRadius: 16, overflow: "hidden", boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}>
          <FacePlaceholder />
        </div>
        <div className="text-xs" style={{ color: "rgba(0,0,0,0.5)", textAlign: "center" as const, marginTop: 14 }}>
          So sánh trước / sau 30 ngày
        </div>
      </div>
    );
  }

  if (index === 1) {
    return (
      <div style={wrap}>
        <div style={{ ...blob, bottom: -60, left: -60 }} />
        <div style={{ background: "#fff", borderRadius: 20, padding: "20px", boxShadow: "0 2px 12px rgba(0,0,0,0.06)" }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 4, marginBottom: 16 }}>
            <span className="text-5xl font-black leading-none" style={{ color: "#FF9494" }}>86</span>
            <span className="text-sm" style={{ color: "rgba(0,0,0,0.3)" }}>/100</span>
          </div>
          {[{ l: "Độ ẩm", v: 82 }, { l: "Kết cấu", v: 70 }, { l: "Sắc tố", v: 88 }, { l: "Mụn", v: 24 }].map(({ l, v }) => (
            <div key={l} style={{ marginBottom: 10 }}>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
                <span className="text-xs" style={{ color: "rgba(0,0,0,0.6)" }}>{l}</span>
                <span className="text-xs font-semibold" style={{ color: "#000" }}>{v}%</span>
              </div>
              <div style={{ height: 6, borderRadius: 999, background: "rgba(0,0,0,0.06)" }}>
                <div style={{ height: "100%", width: `${v}%`, borderRadius: 999, background: "#FF9494" }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (index === 2) {
    return (
      <div style={wrap}>
        <div style={{ ...blob, top: -60, right: -60 }} />
        {[{ label: "AM · Sáng", steps: ["Sữa rửa mặt", "Toner", "SPF50"] }, { label: "PM · Tối", steps: ["Tẩy trang", "Serum", "Kem dưỡng"] }].map(({ label, steps }, ri) => (
          <div key={label} style={{ marginBottom: ri === 0 ? 14 : 0 }}>
            <div className="text-xs font-bold uppercase tracking-[0.06em]" style={{ color: "#FF9494", marginBottom: 8 }}>{label}</div>
            {steps.map((s, si) => (
              <div key={s} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderRadius: 10, background: "#fff", marginBottom: 5, boxShadow: "0 1px 6px rgba(0,0,0,0.05)" }}>
                <div style={{ width: 20, height: 20, borderRadius: 999, background: "#FF9494", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <span className="text-[9px] font-bold" style={{ color: "#fff" }}>{si + 1}</span>
                </div>
                <span className="text-xs font-medium" style={{ color: "#000" }}>{s}</span>
                <CheckCircle style={{ width: 12, height: 12, color: "#FF9494", marginLeft: "auto", flexShrink: 0 }} strokeWidth={2} />
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div style={wrap}>
      <div style={{ ...blob, top: -60, left: -60 }} />
      {[
        { from: "user", text: "Niacinamide và Vitamin C có dùng chung được không?" },
        { from: "ai",   text: "Được, nhưng tốt nhất dùng riêng: Vitamin C sáng + SPF, Niacinamide tối." },
        { from: "user", text: "Routine tối của mình có nên thêm AHA không?" },
      ].map(({ from, text }, i) => (
        <div key={i} style={{ display: "flex", justifyContent: from === "user" ? "flex-end" : "flex-start", marginBottom: 10, alignItems: "flex-end", gap: 6 }}>
          {from === "ai" && (
            <div style={{ width: 26, height: 26, borderRadius: 999, background: "#FF9494", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
              <Heart style={{ width: 12, height: 12, color: "#fff" }} fill="#fff" strokeWidth={0} />
            </div>
          )}
          <div className="text-xs leading-[1.6]" style={{ maxWidth: "75%", padding: "9px 13px", borderRadius: from === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px", background: from === "user" ? "#FF9494" : "#fff", boxShadow: "0 2px 8px rgba(0,0,0,0.06)", color: from === "user" ? "#fff" : "#000" }}>
            {text}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Main Component
───────────────────────────────────────────── */
export function WelcomePage() {
  const [scrolled, setScrolled]           = useState(false);
  const [drawerOpen, setDrawerOpen]       = useState(false);
  const [openFaq, setOpenFaq]             = useState<number | null>(null);
  const [activeFeature, setActiveFeature] = useState(0);
  const observerRef   = useRef<IntersectionObserver | null>(null);
  const carouselRef   = useRef<HTMLDivElement | null>(null);

  const CARD_WIDTH = 360; // minWidth 320 + gap 20 + a bit of peek
  const scrollCarousel = (dir: "prev" | "next") => {
    carouselRef.current?.scrollBy({ left: dir === "next" ? CARD_WIDTH : -CARD_WIDTH, behavior: "smooth" });
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("revealed");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: "0px 0px -48px 0px" },
    );
    observerRef.current = observer;
    document.querySelectorAll("[data-reveal]").forEach((el) => observer.observe(el));
    document.querySelectorAll("[data-reveal-stagger]").forEach((c) => {
      c.querySelectorAll(":scope > *").forEach((ch) => observer.observe(ch));
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [drawerOpen]);

  /* ── Auth check ── */
  if (localStorage.getItem("access_token")) {
    return <Navigate to="/home" replace />;
  }

  const navLinks = [
    { label: "Cách hoạt động", href: "#how-it-works" },
    { label: "Tính năng",      href: "#features" },
    { label: "Đánh giá",       href: "#testimonials" },
    { label: "FAQ",            href: "#faq" },
  ];

  return (
    <div style={{ background: "#FFF4F2", minHeight: "100vh" }}>
      <style>{GLOBAL_STYLE}</style>

      {/* ══════════════════════════════════════
          MOBILE DRAWER
      ══════════════════════════════════════ */}
      <div className={`drawer-overlay ${drawerOpen ? "open" : ""}`} aria-hidden={!drawerOpen} aria-modal={drawerOpen}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "20px 24px" }}>
          <img src={logoImage} alt="SkinSunny" style={{ height: 28 }} />
          <button onClick={() => setDrawerOpen(false)} style={{ background: "none", border: "none", padding: 8, cursor: "pointer" }} aria-label="Đóng menu">
            <X style={{ width: 24, height: 24, color: "#000" }} />
          </button>
        </div>

        <nav style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 32px", gap: 4 }}>
          {navLinks.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setDrawerOpen(false)}
              className="text-3xl font-semibold"
              style={{ display: "block", padding: "20px 0", color: "#000", textDecoration: "none", borderBottom: "1px solid rgba(0,0,0,0.06)", letterSpacing: "-0.01em" }}
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div style={{ padding: "32px 32px 48px", display: "flex", flexDirection: "column", gap: 12 }}>
          <Link to="/signup" onClick={() => setDrawerOpen(false)}>
            <button className="text-base font-bold" style={{ width: "100%", height: 56, borderRadius: 999, border: "none", background: "#FF9494", color: "#000", cursor: "pointer", boxShadow: "0 8px 24px rgba(255,148,148,0.35)" }}>
              Dùng thử miễn phí 7 ngày
            </button>
          </Link>
          <Link to="/login" onClick={() => setDrawerOpen(false)} className="text-sm" style={{ textAlign: "center", color: "rgba(0,0,0,0.5)", textDecoration: "none" }}>
            Đã có tài khoản? Đăng nhập
          </Link>
        </div>
      </div>

      {/* ══════════════════════════════════════
          NAVBAR
      ══════════════════════════════════════ */}
      <nav style={{
        position: "fixed", top: 0, left: 0, right: 0, zIndex: 100,
        background: scrolled ? "rgba(255,255,255,0.96)" : "rgba(255,244,242,0.80)",
        backdropFilter: scrolled ? "blur(24px)" : "blur(16px)",
        borderBottom: scrolled ? "1px solid rgba(0,0,0,0.07)" : "1px solid transparent",
        boxShadow: scrolled ? "0 4px 24px rgba(0,0,0,0.06)" : "none",
        transition: "all 0.35s cubic-bezier(0.16,1,0.3,1)",
      }}>
        <div style={{ position: "relative", maxWidth: 1200, margin: "0 auto", height: 64, display: "flex", alignItems: "center", padding: "0 24px" }}>

          {/* Logo */}
          <img src={logoImage} alt="SkinSunny" style={{ height: 30, flexShrink: 0 }} />

          {/* Desktop center nav */}
          <div className="desktop-nav" style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", gap: 40, alignItems: "center" }}>
            {navLinks.map((item) => (
              <a key={item.href} href={item.href} className="nav-link text-sm font-medium">
                {item.label}
              </a>
            ))}
          </div>

          {/* Right side */}
          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 12 }}>
            <Link to="/login" style={{ textDecoration: "none" }} className="desktop-login">
              <span className="text-sm font-semibold" style={{ color: "#000" }}>Đăng nhập</span>
            </Link>
            <Link to="/signup" style={{ textDecoration: "none" }} className="desktop-cta">
              <button className="text-sm font-bold" style={{ borderRadius: 999, padding: "11px 26px", border: "none", background: "#FF9494", color: "#000", cursor: "pointer", boxShadow: "0 4px 16px rgba(255,148,148,0.40)", transition: "box-shadow 0.2s, transform 0.15s" }}>
                Bắt đầu
              </button>
            </Link>
            <button onClick={() => setDrawerOpen(true)} className="mobile-hamburger" style={{ background: "none", border: "none", padding: 8, cursor: "pointer" }} aria-label="Mở menu">
              <Menu style={{ width: 22, height: 22, color: "#000" }} />
            </button>
          </div>
        </div>
      </nav>

      {/* ══════════════════════════════════════
          HERO SECTION 
      ══════════════════════════════════════ */}
      <section className="hero-section" style={{ paddingTop: 64 }}>
        <div className="hero-container">

          {/* CỘT IMAGE — Nửa trên Mobile, Bên phải Desktop */}
          <div className="hero-image-col">
            <FacePlaceholder />
            <AIScannerOverlay />
          </div>

          {/* CỘT TEXT — Nửa dưới Mobile, Bên trái Desktop */}
          <div className="hero-text-col">
            <div className="hero-badge-wrap">
              <span className="text-xs font-semibold" style={{
                display: "inline-flex", alignItems: "center", gap: 8,
                padding: "6px 16px", borderRadius: 999,
                background: "#fff", border: "1px solid rgba(255,148,148,0.20)",
                boxShadow: "0 2px 10px rgba(255,148,148,0.14)",
                color: "rgba(0,0,0,0.60)",
              }}>
                <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#FF9494", display: "inline-block", animation: "ping-soft 2s ease-in-out infinite" }} />
                Ứng dụng phân tích da bằng ảnh Selfie
              </span>
            </div>

            <h1 className="text-4xl sm:text-5xl md:text-6xl font-bold leading-[1.1]" style={{
              letterSpacing: "-0.03em", color: "#111", marginBottom: 14,
            }}>
              <span className="block">Da đẹp mỗi ngày,</span>
              <span className="block" style={{ color: "#FF9494" }}>bắt đầu từ một bức ảnh</span>
            </h1>

            <p className="hero-subtext text-base leading-[1.75]" style={{ color: "rgba(0,0,0,0.60)" }}>
              Chụp selfie, nhận phân tích da chi tiết và lộ trình chăm sóc cá nhân
            </p>

            <Link to="/signup" style={{ textDecoration: "none" }} className="hero-cta-wrap">
              <button
                className="hero-cta-btn hero-cta-inner text-base font-bold"
                style={{
                  borderRadius: 999, border: "none",
                  background: "#FF9494", color: "#000",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
                  cursor: "pointer", boxShadow: "0 10px 32px rgba(255,148,148,0.42)",
                }}
              >
                Bắt đầu phân tích
                <ArrowRight style={{ width: 20, height: 20 }} strokeWidth={2.5} />
              </button>
            </Link>

            <p className="text-sm" style={{ color: "rgba(0,0,0,0.48)", marginTop: 16 }}>
              Đã có tài khoản?{" "}
              <Link to="/login" className="font-semibold" style={{ color: "#000", textDecoration: "none" }}>Đăng nhập</Link>
            </p>

            <div className="hero-trust-badges" style={{ flexWrap: "wrap", gap: "10px 24px", marginTop: 28 }}>
              {["Phân tích da", "Lộ trình cá nhân hoá", "Theo dõi tiến trình mỗi ngày"].map((label) => (
                <span key={label} className="text-sm" style={{ display: "flex", alignItems: "center", gap: 7, color: "rgba(0,0,0,0.50)" }}>
                  <CheckCircle style={{ width: 14, height: 14, color: "#FF9494", flexShrink: 0 }} strokeWidth={2} />
                  {label}
                </span>
              ))}
            </div>
          </div>

        </div>
      </section>

      {/* ══════════════════════════════════════
          HOW IT WORKS — 3-card grid
      ══════════════════════════════════════ */}
      <section id="how-it-works" data-reveal style={{ padding: "64px 24px", scrollMarginTop: 80 }}>
        <div style={{ maxWidth: 1080, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 52 }}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: "#FF9494", marginBottom: 12 }}>
              Cách hoạt động
            </p>
            <h2 className="text-3xl md:text-4xl font-bold" style={{ color: "#111", letterSpacing: "-0.03em" }}>
              Ba bước đơn giản
            </h2>
          </div>

          <div className="how-cards-grid">
            {HOW_STEPS.map(({ step, title, desc }) => (
              <div
                key={step}
                style={{
                  background: "#fff",
                  borderRadius: 28,
                  padding: "36px 32px",
                  boxShadow: "0 4px 32px rgba(0,0,0,0.07)",
                  border: "1px solid rgba(255,148,148,0.08)",
                }}
              >
                <div style={{
                  width: 56, height: 56, borderRadius: "50%",
                  background: "linear-gradient(135deg, #FF9494 0%, #FFBDBD 100%)",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  marginBottom: 24,
                  boxShadow: "0 6px 20px rgba(255,148,148,0.35)",
                  flexShrink: 0,
                }}>
                  <span className="text-base font-bold" style={{ color: "#fff" }}>{step}</span>
                </div>

                <h3 className="text-xl md:text-2xl font-bold leading-[1.25]" style={{ color: "#111", letterSpacing: "-0.03em", marginBottom: 14 }}>
                  {title}
                </h3>
                <p className="text-base leading-[1.8]" style={{ color: "rgba(0,0,0,0.60)", margin: 0 }}>
                  {desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════
          FEATURES
      ══════════════════════════════════════ */}
      <section id="features" data-reveal style={{ padding: "64px 24px", scrollMarginTop: 80 }}>
        <div style={{ maxWidth: 1080, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 40 }}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: "#FF9494", marginBottom: 12 }}>Tính năng</p>
            <h2 className="text-3xl md:text-4xl font-bold" style={{ color: "#111", letterSpacing: "-0.03em", marginBottom: 12 }}>
              Mọi thứ bạn cần
            </h2>
            <p className="text-base" style={{ color: "rgba(0,0,0,0.60)", maxWidth: 400, margin: "0 auto" }}>
              Phân tích da, routine cá nhân hoá, chat tư vấn tất cả trong một app.
            </p>
          </div>

          <div className="feat-tab-list" style={{ marginBottom: 32 }} role="tablist">
            {FEATURES.map((feat, i) => (
              <button
                key={feat.tab}
                role="tab"
                aria-selected={activeFeature === i}
                onClick={() => setActiveFeature(i)}
                className="feat-tab-btn text-sm font-semibold"
                style={{
                  padding: "11px 22px", borderRadius: 999, border: "none",
                  cursor: "pointer", whiteSpace: "nowrap",
                  background: activeFeature === i ? "#FF9494" : "#fff",
                  color: activeFeature === i ? "#000" : "rgba(0,0,0,0.55)",
                  boxShadow: activeFeature === i ? "0 6px 20px rgba(255,148,148,0.40)" : "0 2px 10px rgba(0,0,0,0.06)",
                  display: "flex", alignItems: "center", gap: 8,
                }}
              >
                <feat.Icon style={{ width: 18, height: 18, color: activeFeature === i ? "#000" : "#FF9494" }} strokeWidth={1.5} />
                {feat.tab}
              </button>
            ))}
          </div>

          {FEATURES.map((feat, i) => (
            <div
              key={feat.tab}
              role="tabpanel"
              className="feat-tab-panel"
              style={{ display: activeFeature === i ? "grid" : "none" }}
            >
              <div>
                <div style={{ width: 56, height: 56, borderRadius: 18, background: "#FFF4F2", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 22, boxShadow: "0 2px 14px rgba(255,148,148,0.14)" }}>
                  <feat.Icon style={{ width: 22, height: 22, color: "#FF9494" }} strokeWidth={1.5} />
                </div>
                <h3 className="text-2xl md:text-3xl font-bold leading-[1.2]" style={{ color: "#111", letterSpacing: "-0.03em", marginBottom: 16 }}>
                  {feat.title}
                </h3>
                <p className="text-base leading-[1.8]" style={{ color: "rgba(0,0,0,0.65)", marginBottom: 24 }}>
                  {feat.desc}
                </p>
                <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 12 }}>
                  {feat.bullets.map((b) => (
                    <li key={b} className="text-sm leading-[1.6]" style={{ display: "flex", alignItems: "flex-start", gap: 12, color: "rgba(0,0,0,0.68)" }}>
                      <CheckCircle style={{ width: 16, height: 16, color: "#FF9494", flexShrink: 0, marginTop: 2 }} strokeWidth={2} />
                      {b}
                    </li>
                  ))}
                </ul>
              </div>
              <FeatureVisual index={i} />
            </div>
          ))}
        </div>
      </section>

      {/* ══════════════════════════════════════
          STATS
      ══════════════════════════════════════ */}
      <section data-reveal style={{ padding: "16px 24px 56px" }}>
        <div style={{ maxWidth: 1080, margin: "0 auto" }}>
          <div data-reveal-stagger style={{ background: "#fff", borderRadius: 28, padding: "48px 40px", boxShadow: "0 4px 32px rgba(0,0,0,0.07)", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 40, textAlign: "center", border: "1px solid rgba(255,148,148,0.10)" }}>
            {[
              { value: "1,000+", label: "Người dùng",       sub: "và vẫn đang tăng" },
              { value: "7",      label: "Chỉ số phân tích", sub: "toàn diện và chính xác" },
              { value: "100%",   label: "Bảo mật dữ liệu",  sub: "không bán thông tin cá nhân" },
            ].map(({ value, label, sub }) => (
              <div key={label}>
                <p className="text-5xl font-black leading-none" style={{ color: "#FF9494", marginBottom: 8 }}>{value}</p>
                <p className="text-base font-bold" style={{ color: "#111", marginBottom: 5 }}>{label}</p>
                <p className="text-sm" style={{ color: "rgba(0,0,0,0.42)" }}>{sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════
          TESTIMONIALS
      ══════════════════════════════════════ */}
      <section id="testimonials" data-reveal style={{ padding: "64px 0", scrollMarginTop: 80 }}>
        <div style={{ maxWidth: 1080, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 44, padding: "0 24px" }}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: "#FF9494", marginBottom: 12 }}>
              Người dùng nói gì
            </p>
            <h2 className="text-3xl md:text-4xl font-bold" style={{ color: "#111", letterSpacing: "-0.03em" }}>
              Hơn 1.000 người đã tin dùng
            </h2>
          </div>

          {/* Wrapper: carousel + desktop prev/next arrows */}
          <div style={{ position: "relative" }}>
            {/* Prev button — desktop only */}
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

            <div ref={carouselRef} className="carousel-scroll" style={{ padding: "8px 24px 16px" }}>
              {testimonials.map(({ quote, name, role, stars }) => (
                <div key={name} style={{ minWidth: 320, maxWidth: 340, background: "#fff", borderRadius: 24, padding: "28px", boxShadow: "0 2px 20px rgba(0,0,0,0.07)", display: "flex", flexDirection: "column", flexShrink: 0, border: "1px solid rgba(255,148,148,0.08)" }}>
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

            {/* Next button — desktop only */}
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
      </section>

      {/* ══════════════════════════════════════
          FAQ
      ══════════════════════════════════════ */}
      <section id="faq" data-reveal style={{ padding: "64px 24px", scrollMarginTop: 80 }}>
        <div style={{ maxWidth: 1080, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 52 }}>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em]" style={{ color: "#FF9494", marginBottom: 12 }}>
              Câu hỏi thường gặp
            </p>
            <h2 className="text-3xl md:text-4xl font-bold" style={{ color: "#111", letterSpacing: "-0.03em" }}>
              Bạn cần biết thêm?
            </h2>
          </div>

          <div data-reveal-stagger style={{ maxWidth: 720, margin: "0 auto", display: "flex", flexDirection: "column", gap: 10 }}>
            {FAQ_ITEMS.map(({ q, a }, i) => (
              <div
                key={q}
                className="faq-card"
                style={{ background: "#fff", borderRadius: 20, boxShadow: "0 2px 14px rgba(0,0,0,0.06)", overflow: "hidden", border: "1px solid rgba(0,0,0,0.04)" }}
              >
                <button
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  aria-expanded={openFaq === i}
                  style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", padding: "22px 26px", background: "none", border: "none", cursor: "pointer", textAlign: "left" }}
                >
                  <span className="text-base font-bold leading-[1.4]" style={{ color: "#111" }}>{q}</span>
                  <ChevronDown
                    style={{
                      width: 18, height: 18,
                      color: openFaq === i ? "#FF9494" : "rgba(0,0,0,0.28)",
                      flexShrink: 0, marginLeft: 16,
                      transform: openFaq === i ? "rotate(180deg)" : "rotate(0deg)",
                      transition: "transform 0.35s cubic-bezier(0.16,1,0.3,1), color 0.2s",
                    }}
                  />
                </button>
                <div style={{ display: "grid", gridTemplateRows: openFaq === i ? "1fr" : "0fr", transition: "grid-template-rows 0.38s cubic-bezier(0.16,1,0.3,1)" }}>
                  <div style={{ minHeight: 0, overflow: "hidden" }}>
                    <p className="text-sm leading-[1.85]" style={{ padding: "0 26px 22px", color: "rgba(0,0,0,0.65)" }}>{a}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════
          FINAL CTA
      ══════════════════════════════════════ */}
      <section data-reveal style={{ padding: "16px 24px 72px" }}>
        <div style={{ maxWidth: 1080, margin: "0 auto" }}>
          <div style={{ borderRadius: 36, padding: "80px 48px", textAlign: "center", background: "linear-gradient(135deg, #FF9494 0%, #FFBDBD 50%, #F1D1D3 100%)", position: "relative", overflow: "hidden" }}>
            <div style={{ position: "absolute", top: -80, right: -80, width: 320, height: 320, borderRadius: "50%", background: "rgba(255,255,255,0.18)", pointerEvents: "none" }} />
            <div style={{ position: "absolute", bottom: -60, left: -60, width: 240, height: 240, borderRadius: "50%", background: "rgba(255,255,255,0.12)", pointerEvents: "none" }} />
            <div style={{ position: "absolute", top: 40, left: 60, width: 80, height: 80, borderRadius: "50%", background: "rgba(255,255,255,0.10)", pointerEvents: "none" }} />

            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold leading-[1.2]" style={{ color: "#111", letterSpacing: "-0.03em", marginBottom: 14, position: "relative" }}>
              Bắt đầu hành trình<br />da đẹp ngay hôm nay
            </h2>
            <p className="text-base" style={{ color: "rgba(0,0,0,0.65)", marginBottom: 36, position: "relative" }}>
              Dùng thử 7 ngày miễn phí
            </p>
            <Link to="/signup" style={{ textDecoration: "none", position: "relative" }}>
              <button className="text-base font-bold" style={{ height: 62, padding: "0 52px", borderRadius: 999, border: "none", background: "#ffffff", color: "#ff9494", display: "inline-flex", alignItems: "center", gap: 12, cursor: "pointer", boxShadow: "0 12px 40px rgba(0,0,0,0.28)" }}>
                Dùng thử miễn phí
                <ArrowRight style={{ width: 20, height: 20 }} strokeWidth={2.5} />
              </button>
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════
          FOOTER
      ══════════════════════════════════════ */}
<footer style={{ borderTop: "1px solid rgba(0,0,0,0.07)", padding: "36px 24px", background: "#FFF4F2" }}>
        <div style={{ maxWidth: 1080, margin: "0 auto", display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 24 }}>
          
          {/* Cột trái: Logo */}
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <img src={logoImage} alt="Skin Sunny" style={{ height: 28 }} />
            <span className="text-sm font-bold" style={{ color: "rgba(0,0,0,0.55)" }}>Skin Sunny</span>
          </div>

          {/* Cột giữa: Copyright (Đẩy ra dòng mới trên mobile, ở giữa trên desktop) */}
          <p 
            className="text-sm w-full md:w-auto order-last md:order-none mt-4 md:mt-0" 
            style={{ color: "rgba(0,0,0,0.38)", textAlign: "center", flex: 1 }}
          >
            © 2026 Skin Sunny. Bảo lưu mọi quyền.
          </p>

          {/* Cột phải: Links & Social Icons */}
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            {/* Links */}
            <div className="text-sm flex gap-4 text-black/45">
              <Link to="/settings/tos" className="hover:text-[#FF9494] transition-colors" style={{ textDecoration: "none" }}>Điều khoản</Link>
              <Link to="/settings/privacy-policy" className="hover:text-[#FF9494] transition-colors" style={{ textDecoration: "none" }}>Bảo mật</Link>
            </div>

            {/* Vạch ngăn cách */}
            <div style={{ width: 1, height: 16, background: "rgba(0,0,0,0.1)" }} aria-hidden="true" />

            {/* Social Icons */}
            <div className="flex items-center gap-3.5">
              <a
                href="https://www.facebook.com/SkinSunnyAI"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Trang Facebook Skin Sunny"
                className="text-black/40 hover:text-[#FF9494] transition-colors active:scale-95"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
                </svg>
              </a>
              <a
                href="https://www.tiktok.com/@skinsunnyai"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Kênh TikTok Skin Sunny"
                className="text-black/40 hover:text-[#FF9494] transition-colors active:scale-95"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.01.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93v7.2c0 1.96-.64 3.92-1.85 5.43-1.15 1.4-2.8 2.3-4.63 2.53-2.3.29-4.75-.24-6.52-1.74-1.69-1.42-2.65-3.52-2.58-5.74.07-2.3 1.13-4.44 2.92-5.78 1.6-1.2 3.65-1.65 5.61-1.34V12.7c-1.3-.12-2.65.1-3.79.73-1.04.57-1.8 1.5-2.12 2.64-.32 1.1-.19 2.33.37 3.33.56 1 1.46 1.73 2.57 2.05 1.11.3 2.32.22 3.36-.26 1.16-.54 2-1.58 2.29-2.83.18-.76.24-1.56.24-2.34V.02z" />
                </svg>
              </a>
            </div>
          </div>

        </div>
      </footer>
    </div>
  );
}