import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft, ChevronRight, FileText, Shield, Trash2 } from "lucide-react";
import { Switch } from "../../components/ui/switch";
import { toast } from "sonner";
import { BottomNav } from "../../components/BottomNav";
import { apiClient } from "../../../lib/api-client";
import type { PreferenceResponse } from "../../../lib/api-types";

export function PrivacySettingsPage() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState({
    shareDataForResearch: false,
    allowAnalytics: true,
    showProgressPublicly: false,
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isDeletingPhotos, setIsDeletingPhotos] = useState(false);

  useEffect(() => {
    apiClient.get<PreferenceResponse>("/settings/preferences")
      .then((r) => {
        const p = r.data.privacy_settings;
        if (p && typeof p === "object") {
          setSettings((prev) => ({
            ...prev,
            ...(p as Record<string, boolean>),
          }));
        }
      })
      .catch(() => {});
  }, []);

  const handleToggle = (key: keyof typeof settings) => {
    setSettings({ ...settings, [key]: !settings[key] });
  };

  const handleDeleteAllPhotos = async () => {
    const confirmed = window.confirm(
      "Bạn có chắc muốn xóa TOÀN BỘ dữ liệu ảnh của tài khoản không?\n\nHành động này sẽ xóa tất cả ảnh và kết quả phân tích da. Không thể hoàn tác."
    );
    if (!confirmed) return;
    setIsDeletingPhotos(true);
    try {
      await apiClient.delete("/captures/all");
      toast.success("Đã xóa toàn bộ dữ liệu ảnh thành công");
    } catch {
      toast.error("Lỗi khi xóa dữ liệu ảnh");
    } finally {
      setIsDeletingPhotos(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiClient.patch("/settings/preferences", { privacy_settings: settings });
      toast.success("Đã lưu cài đặt quyền riêng tư");
    } catch {
      toast.error("Lỗi lưu cài đặt");
    } finally {
      setIsSaving(false);
    }
  };

  const toggles = [
    { key: "shareDataForResearch" as const, label: "Chia sẻ dữ liệu nghiên cứu", desc: "Giúp cải thiện AI chăm sóc da (ẩn danh)" },
    { key: "allowAnalytics" as const, label: "Cho phép phân tích", desc: "Thu thập dữ liệu sử dụng ứng dụng" },
    { key: "showProgressPublicly" as const, label: "Hiển thị tiến trình công khai", desc: "Chia sẻ tiến trình với cộng đồng" },
  ];

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div className="sticky top-0 z-10 px-5 pt-12 pb-4 flex items-center justify-between" style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
        <button onClick={() => navigate("/settings")} aria-label="Quay lại">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </button>
        <h1 className="font-bold" style={{ color: "#000000" }}>Quyền riêng tư</h1>
        <div className="w-9" />
      </div>

      <div className="px-5 py-5 pb-32 space-y-4" style={{ maxWidth: "600px", margin: "0 auto" }}>
        <div className="rounded-2xl p-4 flex items-center gap-3" style={{ background: "linear-gradient(120deg, #FF9494, #F1D1D3)" }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.30)" }}>
            <Shield className="w-5 h-5" style={{ color: "#000" }} />
          </div>
          <div>
            <p className="font-bold" style={{ color: "#000" }}>Bảo mật dữ liệu</p>
            <p className="text-xs" style={{ color: "rgba(0,0,0,0.60)" }}>Quản lý quyền truy cập dữ liệu của bạn</p>
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          {toggles.map((item, idx) => (
            <div
              key={item.key}
              className="flex items-center justify-between px-4 py-3.5"
              style={{ borderBottom: idx < toggles.length - 1 ? "1px solid rgba(0,0,0,0.05)" : "none" }}
            >
              <div className="flex-1 mr-3">
                <p className="font-medium text-sm" style={{ color: "#000" }}>{item.label}</p>
                <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>{item.desc}</p>
              </div>
              <Switch
                checked={settings[item.key]}
                onCheckedChange={() => handleToggle(item.key)}
              />
            </div>
          ))}
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving}
          className="w-full py-3.5 rounded-2xl font-bold transition-all active:scale-95 disabled:opacity-60"
          style={{ background: "#000000", color: "#FFFFFF" }}
        >
          {isSaving ? "Đang lưu..." : "Lưu thay đổi"}
        </button>

        {/* Xóa dữ liệu ảnh */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          <p className="px-4 pt-4 pb-2 text-xs font-semibold" style={{ color: "rgba(0,0,0,0.45)" }}>DỮ LIỆU ẢNH</p>
          <div className="flex items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-3 flex-1 mr-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(239,68,68,0.10)" }}>
                <Trash2 className="w-4 h-4" style={{ color: "#ef4444" }} />
              </div>
              <div>
                <p className="font-medium text-sm" style={{ color: "#ef4444" }}>Xóa toàn bộ dữ liệu ảnh</p>
                <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>Xóa tất cả ảnh và lịch sử phân tích da</p>
              </div>
            </div>
            <button
              onClick={handleDeleteAllPhotos}
              disabled={isDeletingPhotos}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all active:scale-95 disabled:opacity-60"
              style={{ background: "rgba(239,68,68,0.10)", color: "#ef4444" }}
            >
              {isDeletingPhotos ? "Đang xóa..." : "Xóa"}
            </button>
          </div>
        </div>

        <div className="rounded-2xl p-4" style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}>
          <p className="text-xs" style={{ color: "rgba(0,0,0,0.60)" }}>
            Dữ liệu của bạn được bảo vệ theo chính sách bảo mật SkinSunny. Chúng tôi không bao giờ bán thông tin cá nhân cho bên thứ ba.
          </p>
        </div>

        {/* Tài liệu pháp lý */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          <p className="px-4 pt-4 pb-2 text-xs font-semibold" style={{ color: "rgba(0,0,0,0.45)" }}>TÀI LIỆU PHÁP LÝ</p>
          <Link
            to="/settings/tos"
            className="flex items-center justify-between px-4 py-3.5"
            style={{ borderBottom: "1px solid rgba(0,0,0,0.05)" }}
          >
            <div className="flex items-center gap-3">
              <FileText className="w-5 h-5" style={{ color: "#C0666A" }} />
              <span className="font-medium text-sm" style={{ color: "#000" }}>Điều khoản dịch vụ</span>
            </div>
            <ChevronRight className="w-5 h-5" style={{ color: "rgba(0,0,0,0.25)" }} />
          </Link>
          <Link
            to="/settings/privacy-policy"
            className="flex items-center justify-between px-4 py-3.5"
          >
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5" style={{ color: "#C0666A" }} />
              <span className="font-medium text-sm" style={{ color: "#000" }}>Chính sách bảo mật</span>
            </div>
            <ChevronRight className="w-5 h-5" style={{ color: "rgba(0,0,0,0.25)" }} />
          </Link>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
