import { useNavigate } from "react-router";
import { ArrowLeft, Database, HardDrive } from "lucide-react";
import { toast } from "sonner";
import { BottomNav } from "../../components/BottomNav";

export function DataStoragePage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div className="sticky top-0 z-10 px-5 pt-12 pb-4 flex items-center justify-between" style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
        <button onClick={() => navigate("/settings")} aria-label="Quay lại">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </button>
        <h1 className="font-bold" style={{ color: "#000000" }}>Dữ liệu & Lưu trữ</h1>
        <div className="w-9" />
      </div>

      <div className="px-5 py-5 pb-32 space-y-4" style={{ maxWidth: "600px", margin: "0 auto" }}>
        {/* Storage overview */}
        <div className="rounded-2xl p-5" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "#FF9494" }}>
              <HardDrive className="w-5 h-5" style={{ color: "#000" }} />
            </div>
            <div>
              <p className="font-bold" style={{ color: "#000" }}>Dung lượng đã dùng</p>
              <p className="text-xs" style={{ color: "rgba(0,0,0,0.50)" }}>Tổng: 45.2 MB / 500 MB</p>
            </div>
          </div>
          <div className="h-3 rounded-full overflow-hidden" style={{ background: "#F1D1D3" }}>
            <div className="h-full rounded-full" style={{ width: "9%", background: "#FF9494" }} />
          </div>
          <p className="text-xs mt-2 text-right" style={{ color: "rgba(0,0,0,0.45)" }}>9% đã sử dụng</p>
        </div>

        {/* Storage breakdown */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          {[
            { label: "Ảnh phân tích da", size: "38.4 MB", icon: "📸" },
            { label: "Cache ứng dụng", size: "5.1 MB", icon: "💾" },
            { label: "Dữ liệu hội thoại AI", size: "1.7 MB", icon: "💬" },
          ].map((item, idx, arr) => (
            <div key={item.label} className="flex items-center justify-between px-4 py-3.5" style={{ borderBottom: idx < arr.length - 1 ? "1px solid rgba(0,0,0,0.05)" : "none" }}>
              <div className="flex items-center gap-3">
                <span className="text-xl">{item.icon}</span>
                <p className="font-medium text-sm" style={{ color: "#000" }}>{item.label}</p>
              </div>
              <p className="text-sm font-semibold" style={{ color: "#FF9494" }}>{item.size}</p>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          {[
            { label: "Xóa cache ứng dụng", action: () => toast.success("Đã xóa cache!"), color: "#FF9494" },
            { label: "Xóa ảnh cũ (>90 ngày)", action: () => toast.success("Đã xóa ảnh cũ!"), color: "#FF9494" },
          ].map((item, idx, arr) => (
            <button key={item.label} onClick={item.action} className="w-full flex items-center justify-between px-4 py-3.5 text-left" style={{ borderBottom: idx < arr.length - 1 ? "1px solid rgba(0,0,0,0.05)" : "none" }}>
              <p className="font-medium text-sm" style={{ color: item.color }}>{item.label}</p>
            </button>
          ))}
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
