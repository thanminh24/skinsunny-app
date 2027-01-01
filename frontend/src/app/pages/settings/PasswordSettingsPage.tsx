import { useState } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { toast } from "sonner";
import { BottomNav } from "../../components/BottomNav";
import { apiClient } from "../../../lib/api-client";
import { getApiErrorMessage } from "../../../lib/api-error";

export function PasswordSettingsPage() {
  const navigate = useNavigate();
  const [show, setShow] = useState({ current: false, new: false, confirm: false });
  const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = async () => {
    if (!form.currentPassword || !form.newPassword || !form.confirmPassword) {
      toast.error("Vui lòng điền đầy đủ thông tin");
      return;
    }
    if (form.newPassword !== form.confirmPassword) {
      toast.error("Mật khẩu mới không khớp");
      return;
    }
    if (form.newPassword.length < 8) {
      toast.error("Mật khẩu phải có ít nhất 8 ký tự");
      return;
    }
    const hasUpper = /[A-Z]/.test(form.newPassword);
    const hasLower = /[a-z]/.test(form.newPassword);
    const hasDigitOrSpecial = /[0-9!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(form.newPassword);
    if (!hasUpper || !hasLower) {
      toast.error("Mật khẩu phải có cả chữ hoa và chữ thường");
      return;
    }
    if (!hasDigitOrSpecial) {
      toast.error("Mật khẩu phải có ít nhất 1 số hoặc ký tự đặc biệt");
      return;
    }
    setIsLoading(true);
    try {
      await apiClient.post("/auth/change-password", {
        current_password: form.currentPassword,
        new_password: form.newPassword,
      });
      toast.success("Đã đổi mật khẩu thành công!");
      setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (e: any) {
      toast.error(getApiErrorMessage(e, "Lỗi đổi mật khẩu"));
    } finally {
      setIsLoading(false);
    }
  };

  const fields = [
    { id: "current", label: "Mật khẩu hiện tại", key: "currentPassword" as const, showKey: "current" as const },
    { id: "new", label: "Mật khẩu mới", key: "newPassword" as const, showKey: "new" as const },
    { id: "confirm", label: "Xác nhận mật khẩu mới", key: "confirmPassword" as const, showKey: "confirm" as const },
  ];

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div className="sticky top-0 z-10 px-5 pt-12 pb-4 flex items-center justify-between" style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
        <button onClick={() => navigate("/settings")} aria-label="Quay lại">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </button>
        <h1 className="font-bold" style={{ color: "#000000" }}>Đổi mật khẩu</h1>
        <div className="w-9" />
      </div>

      <div className="px-5 py-5 pb-32 space-y-4" style={{ maxWidth: "600px", margin: "0 auto" }}>
        <div className="rounded-2xl p-5 space-y-4" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
          {fields.map((field) => (
            <div key={field.id}>
              <Label className="text-sm font-medium mb-1.5 block" style={{ color: "rgba(0,0,0,0.65)" }}>{field.label}</Label>
              <div className="relative">
                <Input
                  type={show[field.showKey] ? "text" : "password"}
                  placeholder="••••••••"
                  value={form[field.key]}
                  onChange={(e) => setForm({ ...form, [field.key]: e.target.value })}
                  className="rounded-xl pr-10"
                  style={{ borderColor: "rgba(0,0,0,0.10)", background: "#FFF4F2" }}
                />
                <button
                  type="button"
                  onClick={() => setShow({ ...show, [field.showKey]: !show[field.showKey] })}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                  style={{ color: "rgba(0,0,0,0.40)" }}
                >
                  {show[field.showKey] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {field.id === "new" && (
                <p className="text-xs mt-1.5" style={{ color: "rgba(0,0,0,0.45)" }}>
                  Ít nhất 8 ký tự · Chữ hoa + thường · 1 số hoặc ký tự đặc biệt
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="rounded-2xl p-4 space-y-1.5" style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}>
          {["Ít nhất 8 ký tự", "Kết hợp chữ hoa và thường", "Ít nhất 1 số hoặc ký tự đặc biệt"].map((tip) => (
            <div key={tip} className="flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full" style={{ background: "#FF9494" }} />
              <p className="text-xs" style={{ color: "rgba(0,0,0,0.60)" }}>{tip}</p>
            </div>
          ))}
        </div>

        <button
          onClick={handleSave}
          disabled={isLoading}
          className="w-full py-3.5 rounded-2xl font-bold transition-all active:scale-95 disabled:opacity-60"
          style={{ background: "#000000", color: "#FFFFFF" }}
        >
          {isLoading ? "Đang lưu..." : "Lưu mật khẩu mới"}
        </button>
      </div>

      <BottomNav />
    </div>
  );
}
