import { useMemo } from "react";
import { useLocation, useNavigate } from "react-router";
import { Clock, Home } from "lucide-react";
import { BottomNav } from "../components/BottomNav";

function getFeatureCopy(pathname: string) {
  if (pathname.startsWith("/history")) {
    return {
      title: "Nhật ký sắp ra mắt",
      description: "Tính năng theo dõi lịch sử chấm da đang được hoàn thiện và sẽ được mở lại trong bản cập nhật sau.",
    };
  }

  if (pathname.startsWith("/comparison")) {
    return {
      title: "So sánh da sắp ra mắt",
      description: "Tính năng so sánh tiến trình da đang được tạm khóa và sẽ được mở lại sau khi nhật ký được kích hoạt.",
    };
  }

  return {
    title: "Sản phẩm sắp ra mắt",
    description: "Tính năng quét và quản lý sản phẩm đang được tạm khóa để hoàn thiện trước khi release.",
  };
}

export function FeatureComingSoonPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const copy = useMemo(() => getFeatureCopy(location.pathname), [location.pathname]);

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#FFF4F2" }}>
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <section
          className="w-full max-w-[560px] rounded-[32px] p-7 md:p-9 text-center"
          style={{ background: "#FFFFFF", boxShadow: "0 12px 32px rgba(15,23,42,0.08)" }}
        >
          <div
            className="mx-auto mb-5 w-16 h-16 rounded-full flex items-center justify-center"
            style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}
          >
            <Clock className="w-7 h-7" style={{ color: "#FF9494" }} />
          </div>

          <h1 className="text-2xl md:text-3xl font-bold mb-3" style={{ color: "#000000" }}>
            {copy.title}
          </h1>
          <p className="text-sm md:text-base leading-relaxed mb-6" style={{ color: "rgba(0,0,0,0.58)" }}>
            {copy.description}
          </p>

          <button
            type="button"
            onClick={() => navigate("/home", { replace: true })}
            className="inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 font-bold text-sm transition-all active:scale-95"
            style={{ background: "#000000", color: "#FFFFFF" }}
          >
            <Home className="w-4 h-4" />
            Về trang chủ
          </button>
        </section>
      </main>

      <BottomNav />
    </div>
  );
}
