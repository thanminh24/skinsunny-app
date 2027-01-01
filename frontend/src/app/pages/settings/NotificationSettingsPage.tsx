import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Bell } from "lucide-react";
import { Switch } from "../../components/ui/switch";
import { toast } from "sonner";
import { BottomNav } from "../../components/BottomNav";
import { apiClient } from "../../../lib/api-client";
import { getApiErrorMessage } from "../../../lib/api-error";
import type { PreferenceResponse } from "../../../lib/api-types";

export function NotificationSettingsPage() {
  const navigate = useNavigate();
  const [settings, setSettings] = useState({
    pushEnabled: true,
    emailEnabled: true,
    dailyReminder: true,
    reminderTime: "09:00",
    weeklyReport: true,
    progressMilestones: true,
    productRecommendations: false,
    blogUpdates: false,
  });

  useEffect(() => {
    apiClient.get<PreferenceResponse>("/settings/preferences")
      .then((r) => {
        const ns = r.data.email_notification_settings;
        const savedTime = r.data.daily_capture_reminder_time;
        if (savedTime) {
          setSettings((prev) => ({ ...prev, reminderTime: savedTime.slice(0, 5) }));
        }
        if (ns && typeof ns === "object") {
          setSettings((prev) => ({ ...prev, ...(ns as Record<string, unknown>) } as typeof prev));
        }
      })
      .catch(() => {});
  }, []);

  const handleReminderTime = (reminderTime: string) => {
    if (!reminderTime) return;
    const previous = settings.reminderTime;
    setSettings({ ...settings, reminderTime });
    apiClient.patch("/settings/preferences", { daily_capture_reminder_time: reminderTime })
      .then(() => toast.success("Đã lưu giờ nhắc nhở"))
      .catch((e: unknown) => {
        toast.error(getApiErrorMessage(e, "Lỗi lưu giờ nhắc nhở"));
        setSettings((prev) => ({ ...prev, reminderTime: previous }));
      });
  };

  const handleToggle = (key: keyof typeof settings) => {
    const updated = { ...settings, [key]: !settings[key] };
    setSettings(updated);
    const notificationPayload: Record<string, boolean> = {};
    toggleItems.forEach((item) => { notificationPayload[item.key] = updated[item.key]; });
    apiClient.patch("/settings/preferences", { email_notification_settings: notificationPayload })
      .then(() => toast.success("Đã cập nhật tùy chọn thông báo"))
      .catch((e: any) => {
        toast.error(getApiErrorMessage(e, "Lỗi cập nhật thông báo"));
        setSettings(settings); // revert
      });
  };

  const toggleItems = [
    { key: "pushEnabled" as const, label: "Thông báo đẩy", desc: "Nhận thông báo trực tiếp trên thiết bị" },
    { key: "emailEnabled" as const, label: "Thông báo email", desc: "Nhận cập nhật qua email" },
    { key: "dailyReminder" as const, label: "Nhắc nhở hàng ngày", desc: "Nhắc chụp ảnh da mỗi ngày" },
    { key: "weeklyReport" as const, label: "Báo cáo hàng tuần", desc: "Tóm tắt tiến trình da mỗi tuần" },
    { key: "progressMilestones" as const, label: "Cột mốc tiến trình", desc: "Thông báo khi đạt thành tích mới" },
    { key: "productRecommendations" as const, label: "Gợi ý sản phẩm", desc: "Thông báo về sản phẩm phù hợp" },
  ];

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div className="sticky top-0 z-10 px-5 pt-12 pb-4 flex items-center justify-between" style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
        <button onClick={() => navigate("/settings")} aria-label="Quay lại">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </button>
        <h1 className="font-bold" style={{ color: "#000000" }}>Thông báo</h1>
        <div className="w-9" />
      </div>

      <div className="px-5 py-5 pb-32 space-y-3" style={{ maxWidth: "600px", margin: "0 auto" }}>
        {/* Header card */}
        <div className="rounded-2xl p-4 flex items-center gap-3" style={{ background: "linear-gradient(120deg, #FF9494, #F1D1D3)" }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.30)" }}>
            <Bell className="w-5 h-5" style={{ color: "#000" }} />
          </div>
          <div>
            <p className="font-bold" style={{ color: "#000" }}>Quản lý thông báo</p>
            <p className="text-xs" style={{ color: "rgba(0,0,0,0.60)" }}>Tuỳ chỉnh thông báo theo ý muốn</p>
          </div>
        </div>

        {/* Reminder time */}
        {settings.dailyReminder && (
          <div className="rounded-2xl p-4" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
            <p className="font-medium text-sm mb-2" style={{ color: "#000" }}>Giờ nhắc nhở hàng ngày</p>
            <input
              type="time"
              value={settings.reminderTime}
              onChange={(e) => handleReminderTime(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl text-sm"
              style={{ border: "1.5px solid #F1D1D3", background: "#FFF4F2", color: "#000" }}
            />
          </div>
        )}

        {/* Toggle items */}
        <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          {toggleItems.map((item, idx) => (
            <div
              key={item.key}
              className="flex items-center justify-between px-4 py-3.5"
              style={{ borderBottom: idx < toggleItems.length - 1 ? "1px solid rgba(0,0,0,0.05)" : "none" }}
            >
              <div className="flex-1 min-w-0 mr-3">
                <p className="font-medium text-sm" style={{ color: "#000" }}>{item.label}</p>
                <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>{item.desc}</p>
              </div>
              <Switch
                checked={settings[item.key] as boolean}
                onCheckedChange={() => handleToggle(item.key)}
                style={{ accentColor: "#FF9494" }}
              />
            </div>
          ))}
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
