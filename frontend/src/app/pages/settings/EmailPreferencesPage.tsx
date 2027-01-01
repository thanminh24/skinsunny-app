import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Mail } from "lucide-react";
import { Switch } from "../../components/ui/switch";
import { toast } from "sonner";
import { BottomNav } from "../../components/BottomNav";
import { apiClient } from "../../../lib/api-client";
import { getApiErrorMessage } from "../../../lib/api-error";
import type { PreferenceResponse } from "../../../lib/api-types";

export function EmailPreferencesPage() {
  const navigate = useNavigate();
  const [prefs, setPrefs] = useState({
    weeklyDigest: true,
    productUpdates: false,
    tipsTricks: true,
    promotions: false,
    securityAlerts: true,
  });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    apiClient.get<PreferenceResponse>("/settings/preferences")
      .then((r) => {
        const ens = r.data.email_notification_settings;
        if (ens && typeof ens === "object") {
          setPrefs({
            weeklyDigest: ens.weeklyDigest ?? true,
            productUpdates: ens.productUpdates ?? false,
            tipsTricks: ens.tipsTricks ?? true,
            promotions: ens.promotions ?? false,
            securityAlerts: ens.securityAlerts ?? true,
          });
        }
      })
      .catch(() => {});
  }, []);

  const items = [
    { key: "weeklyDigest" as const, label: "Tóm tắt hàng tuần", desc: "Báo cáo tiến trình da mỗi tuần" },
    { key: "productUpdates" as const, label: "Cập nhật sản phẩm", desc: "Thông tin về tính năng mới" },
    { key: "tipsTricks" as const, label: "Mẹo chăm sóc da", desc: "Bài viết và lời khuyên hữu ích" },
    { key: "promotions" as const, label: "Khuyến mãi", desc: "Ưu đãi và voucher độc quyền" },
    { key: "securityAlerts" as const, label: "Cảnh báo bảo mật", desc: "Thông báo đăng nhập và thay đổi tài khoản" },
  ];

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div className="sticky top-0 z-10 px-5 pt-12 pb-4 flex items-center justify-between" style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
        <button onClick={() => navigate("/settings")} aria-label="Quay lại">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </button>
        <h1 className="font-bold" style={{ color: "#000000" }}>Tùy chọn email</h1>
        <div className="w-9" />
      </div>

      <div className="px-5 py-5 pb-32 space-y-4" style={{ maxWidth: "600px", margin: "0 auto" }}>
        <div className="rounded-2xl p-4 flex items-center gap-3" style={{ background: "linear-gradient(120deg, #FF9494, #F1D1D3)" }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.30)" }}>
            <Mail className="w-5 h-5" style={{ color: "#000" }} />
          </div>
          <div>
            <p className="font-bold" style={{ color: "#000" }}>Email nhận thông tin</p>
            <p className="text-xs" style={{ color: "rgba(0,0,0,0.60)" }}>Chọn loại email bạn muốn nhận</p>
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          {items.map((item, idx) => (
            <div key={item.key} className="flex items-center justify-between px-4 py-3.5" style={{ borderBottom: idx < items.length - 1 ? "1px solid rgba(0,0,0,0.05)" : "none" }}>
              <div className="flex-1 mr-3">
                <p className="font-medium text-sm" style={{ color: "#000" }}>{item.label}</p>
                <p className="text-xs mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>{item.desc}</p>
              </div>
              <Switch checked={prefs[item.key]} onCheckedChange={() => setPrefs({ ...prefs, [item.key]: !prefs[item.key] })} />
            </div>
          ))}
        </div>

        <button
          onClick={async () => {
            setIsSaving(true);
            try {
              await apiClient.patch("/settings/preferences", { email_notification_settings: prefs });
              toast.success("Đã lưu tùy chọn email!");
            } catch (e: any) {
              toast.error(getApiErrorMessage(e, "Lỗi lưu tùy chọn email"));
            } finally {
              setIsSaving(false);
            }
          }}
          disabled={isSaving}
          className="w-full py-3.5 rounded-2xl font-bold transition-all active:scale-95 disabled:opacity-60"
          style={{ background: "#000000", color: "#FFFFFF" }}
        >
          {isSaving ? "Đang lưu..." : "Lưu tùy chọn"}
        </button>
      </div>
      <BottomNav />
    </div>
  );
}
