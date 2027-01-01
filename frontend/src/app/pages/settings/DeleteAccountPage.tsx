import { useState } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Trash2, AlertTriangle } from "lucide-react";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { toast } from "sonner";
import { BottomNav } from "../../components/BottomNav";
import { apiClient } from "../../../lib/api-client";
import { getApiErrorMessage } from "../../../lib/api-error";
import { useAuth } from "../../../contexts/AuthContext";

export function DeleteAccountPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [confirmation, setConfirmation] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleDelete = async () => {
    if (confirmation !== "XÓA TÀI KHOẢN") {
      toast.error("Vui lòng nhập đúng xác nhận");
      return;
    }
    setIsLoading(true);
    try {
      await apiClient.delete("/settings/account");
      logout();
      toast.success("Tài khoản đã được xóa");
      navigate("/");
    } catch (e: any) {
      toast.error(getApiErrorMessage(e, "Lỗi xóa tài khoản"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div className="sticky top-0 z-10 px-5 pt-12 pb-4 flex items-center justify-between" style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
        <button onClick={() => navigate("/settings")} aria-label="Quay lại">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </button>
        <h1 className="font-bold" style={{ color: "#000000" }}>Xóa tài khoản</h1>
        <div className="w-9" />
      </div>

      <div className="px-5 py-5 pb-32 space-y-4" style={{ maxWidth: "600px", margin: "0 auto" }}>
        {/* Warning */}
        <div className="rounded-2xl p-4 flex items-start gap-3" style={{ background: "#FFF4F2", border: "1.5px solid #FF9494" }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "#FF9494" }}>
            <AlertTriangle className="w-5 h-5" style={{ color: "#FFFFFF" }} />
          </div>
          <div>
            <p className="font-bold text-sm mb-1" style={{ color: "#000" }}>Hành động không thể hoàn tác</p>
            <p className="text-xs" style={{ color: "rgba(0,0,0,0.65)" }}>
              Xóa tài khoản sẽ xóa vĩnh viễn tất cả dữ liệu, ảnh phân tích, lộ trình và lịch sử chăm sóc da của bạn.
            </p>
          </div>
        </div>

        <div className="rounded-2xl p-5 space-y-3" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          <p className="font-semibold text-sm" style={{ color: "#000" }}>Những gì sẽ bị mất:</p>
          {["Toàn bộ ảnh phân tích da", "Lịch sử tiến trình", "Lộ trình chăm sóc da", "Điểm thưởng và streak", "Dữ liệu sản phẩm"].map((item) => (
            <div key={item} className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: "#FF9494" }} />
              <p className="text-sm" style={{ color: "rgba(0,0,0,0.65)" }}>{item}</p>
            </div>
          ))}
        </div>

        <div className="rounded-2xl p-5 space-y-3" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          <Label className="text-sm font-medium block" style={{ color: "#000" }}>
            Nhập <strong>XÓA TÀI KHOẢN</strong> để xác nhận
          </Label>
          <Input
            placeholder="XÓA TÀI KHOẢN"
            value={confirmation}
            onChange={(e) => setConfirmation(e.target.value)}
            className="rounded-xl"
            style={{ borderColor: confirmation === "XÓA TÀI KHOẢN" ? "#FF9494" : "rgba(0,0,0,0.10)", background: "#FFF4F2" }}
          />
          <button
            onClick={handleDelete}
            disabled={isLoading || confirmation !== "XÓA TÀI KHOẢN"}
            className="w-full py-3 rounded-xl font-bold transition-all active:scale-95 disabled:opacity-40"
            style={{ background: confirmation === "XÓA TÀI KHOẢN" ? "#000000" : "#F1D1D3", color: confirmation === "XÓA TÀI KHOẢN" ? "#FFFFFF" : "rgba(0,0,0,0.40)" }}
          >
            <span className="flex items-center justify-center gap-2">
              <Trash2 className="w-4 h-4" />
              {isLoading ? "Đang xử lý..." : "Xóa tài khoản của tôi"}
            </span>
          </button>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}
