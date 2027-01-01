import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Camera, HardDrive } from "lucide-react";
import { Switch } from "../../components/ui/switch";
import { toast } from "sonner";
import { BottomNav } from "../../components/BottomNav";
import { apiClient } from "../../../lib/api-client";
import type { PreferenceResponse, StorageQuotaResponse } from "../../../lib/api-types";

export function PhotoStorageSettingsPage() {
  const navigate = useNavigate();
  const [storageEnabled, setStorageEnabled] = useState(false);
  const [settings, setSettings] = useState({
    autoSave: true,
    backupToCloud: false,
    highQuality: true,
    saveToGallery: false,
  });
  const [storage, setStorage] = useState<StorageQuotaResponse | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    apiClient.get<PreferenceResponse>("/settings/preferences")
      .then((r) => {
        setStorageEnabled(r.data.photo_storage_enabled);
      })
      .catch(() => {});

    apiClient.get<StorageQuotaResponse>("/settings/storage")
      .then((r) => setStorage(r.data))
      .catch(() => {});
  }, []);

  const handleMasterToggle = async (enabled: boolean) => {
    setStorageEnabled(enabled);
    try {
      await apiClient.patch("/settings/preferences", { photo_storage_enabled: enabled });
      toast.success(enabled ? "Đã bật lưu trữ ảnh" : "Đã tắt lưu trữ ảnh");
    } catch {
      toast.error("Lỗi cập nhật cài đặt");
      setStorageEnabled(!enabled);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiClient.patch("/settings/preferences", {
        privacy_settings: { photoStorage: settings },
      });
      toast.success("Đã lưu cài đặt lưu trữ ảnh");
    } catch {
      toast.error("Lỗi lưu cài đặt");
    } finally {
      setIsSaving(false);
    }
  };

  const items = [
    { key: "autoSave" as const, label: "Tự động lưu ảnh phân tích", desc: "Lưu mỗi ảnh sau khi phân tích xong" },
    { key: "backupToCloud" as const, label: "Sao lưu lên đám mây", desc: "Tự động sao lưu ảnh lên SkinSunny Cloud" },
    { key: "highQuality" as const, label: "Chất lượng ảnh cao", desc: "Lưu ảnh gốc (tốn nhiều dung lượng hơn)" },
    { key: "saveToGallery" as const, label: "Lưu vào thư viện ảnh", desc: "Tự động lưu vào gallery điện thoại" },
  ];

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div className="sticky top-0 z-10 px-5 pt-12 pb-4 flex items-center justify-between" style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
        <button onClick={() => navigate("/settings")} aria-label="Quay lại">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </button>
        <h1 className="font-bold" style={{ color: "#000000" }}>Lưu trữ ảnh</h1>
        <div className="w-9" />
      </div>

      <div className="px-5 py-5 pb-32 space-y-4" style={{ maxWidth: "600px", margin: "0 auto" }}>
        {/* Master toggle */}
        <div className="rounded-2xl p-4 flex items-center justify-between" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          <div>
            <p className="font-semibold text-sm" style={{ color: "#000" }}>Sử dụng tính năng lưu trữ</p>
            <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>
              Bật/tắt toàn bộ tính năng lưu trữ ảnh
            </p>
          </div>
          <Switch checked={storageEnabled} onCheckedChange={handleMasterToggle} />
        </div>

        {/* Storage usage */}
        {storage && (
          <div className="rounded-2xl p-4 space-y-2" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4" style={{ color: "#FF9494" }} />
              <p className="font-semibold text-sm" style={{ color: "#000" }}>Dung lượng lưu trữ</p>
            </div>
            <div className="w-full h-2 rounded-full" style={{ background: "#F1D1D3" }}>
              <div
                className="h-2 rounded-full transition-all"
                style={{
                  width: `${Math.min((storage.used_mb / storage.quota_mb) * 100, 100)}%`,
                  background: "linear-gradient(90deg, #FF9494, #F1D1D3)",
                }}
              />
            </div>
            <div className="flex justify-between text-xs" style={{ color: "rgba(0,0,0,0.55)" }}>
              <span>{storage.used_mb} MB / {storage.quota_mb} MB</span>
              <span>{storage.photo_count} ảnh</span>
            </div>
          </div>
        )}

        <div className="rounded-2xl p-4 flex items-center gap-3" style={{ background: "linear-gradient(120deg, #FF9494, #F1D1D3)" }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.30)" }}>
            <Camera className="w-5 h-5" style={{ color: "#000" }} />
          </div>
          <div>
            <p className="font-bold" style={{ color: "#000" }}>Quản lý ảnh da</p>
            <p className="text-xs" style={{ color: "rgba(0,0,0,0.60)" }}>Tuỳ chỉnh cách lưu trữ ảnh phân tích</p>
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          {items.map((item, idx) => (
            <div key={item.key} className="flex items-center justify-between px-4 py-3.5" style={{ borderBottom: idx < items.length - 1 ? "1px solid rgba(0,0,0,0.05)" : "none" }}>
              <div className="flex-1 mr-3">
                <p className="font-medium text-sm" style={{ color: "#000" }}>{item.label}</p>
                <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>{item.desc}</p>
              </div>
              <Switch checked={settings[item.key]} onCheckedChange={() => setSettings({ ...settings, [item.key]: !settings[item.key] })} />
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
      </div>
      <BottomNav />
    </div>
  );
}
