import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { ArrowLeft, KeyRound, Eye, EyeOff, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { apiClient } from "../../lib/api-client";
import logoImage from "figma:asset/780248e0cae17c661babfbbb5b0b8968d10bd3c4.png";

function validatePassword(pw: string): string | null {
  if (pw.length < 8) return "Mật khẩu phải có ít nhất 8 ký tự";
  if (!/[A-Z]/.test(pw)) return "Mật khẩu phải có ít nhất 1 chữ hoa";
  if (!/[a-z]/.test(pw)) return "Mật khẩu phải có ít nhất 1 chữ thường";
  if (!/[0-9]/.test(pw)) return "Mật khẩu phải có ít nhất 1 chữ số";
  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>/?]/.test(pw)) return "Mật khẩu phải có ít nhất 1 ký tự đặc biệt";
  return null;
}

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const email = searchParams.get("email") ?? "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token || !email) {
      toast.error("Link đặt lại mật khẩu không hợp lệ");
      return;
    }
    const validationError = validatePassword(newPassword);
    if (validationError) {
      toast.error(validationError);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("Mật khẩu xác nhận không khớp");
      return;
    }

    setIsLoading(true);
    try {
      await apiClient.post("/auth/reset-password", {
        email,
        token,
        new_password: newPassword,
      });
      setSuccess(true);
      toast.success("Đặt lại mật khẩu thành công");
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(detail ?? "Link không hợp lệ hoặc đã hết hạn");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#FFF4F2" }}>
      <div
        className="sticky top-0 z-10 px-5 py-4 flex items-center justify-between"
        style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}
      >
        <Link to="/login">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </Link>
        <img src={logoImage} alt="SkinSunny" className="h-8" />
        <div className="w-9" />
      </div>

      <div className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full" style={{ maxWidth: "420px" }}>
          {success ? (
            <div
              className="rounded-3xl p-8 text-center shadow-lg"
              style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.06)" }}
            >
              <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "#F1D1D3" }}>
                <CheckCircle2 className="w-7 h-7" style={{ color: "#000" }} />
              </div>
              <h2 className="text-xl font-bold mb-2" style={{ color: "#000000" }}>Đặt lại thành công!</h2>
              <p className="text-sm mb-6" style={{ color: "rgba(0,0,0,0.55)" }}>
                Mật khẩu của bạn đã được cập nhật. Hãy đăng nhập với mật khẩu mới.
              </p>
              <button
                onClick={() => navigate("/login")}
                className="w-full py-3 rounded-xl font-bold"
                style={{ background: "#FF9494", color: "#000000" }}
              >
                Đăng nhập
              </button>
            </div>
          ) : (
            <>
              <div className="text-center mb-6">
                <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "#F1D1D3" }}>
                  <KeyRound className="w-7 h-7" style={{ color: "#000" }} />
                </div>
                <h1 className="text-2xl font-bold" style={{ color: "#000000" }}>Đặt lại mật khẩu</h1>
                <p className="mt-2 text-sm" style={{ color: "rgba(0,0,0,0.55)" }}>
                  Nhập mật khẩu mới cho tài khoản {email}
                </p>
              </div>

              {(!token || !email) && (
                <div
                  className="rounded-2xl p-4 mb-4 text-sm text-center"
                  style={{ background: "#FFF0F0", border: "1px solid rgba(200,50,50,0.20)", color: "#C0404A" }}
                >
                  Link đặt lại mật khẩu không hợp lệ. Vui lòng yêu cầu lại.
                </div>
              )}

              <form
                onSubmit={handleSubmit}
                className="rounded-3xl p-6 shadow-lg space-y-5"
                style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.06)" }}
              >
                <div>
                  <Label htmlFor="new-password" className="text-sm font-medium mb-1.5 block" style={{ color: "#000" }}>
                    Mật khẩu mới
                  </Label>
                  <div className="relative">
                    <Input
                      id="new-password"
                      type={showNew ? "text" : "password"}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Tối thiểu 8 ký tự"
                      className="rounded-xl pr-10"
                      style={{ borderColor: "rgba(0,0,0,0.12)", background: "#FFF4F2" }}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2"
                      style={{ color: "rgba(0,0,0,0.40)" }}
                    >
                      {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <Label htmlFor="confirm-password" className="text-sm font-medium mb-1.5 block" style={{ color: "#000" }}>
                    Xác nhận mật khẩu
                  </Label>
                  <div className="relative">
                    <Input
                      id="confirm-password"
                      type={showConfirm ? "text" : "password"}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Nhập lại mật khẩu mới"
                      className="rounded-xl pr-10"
                      style={{ borderColor: "rgba(0,0,0,0.12)", background: "#FFF4F2" }}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((v) => !v)}
                      className="absolute right-3 top-1/2 -translate-y-1/2"
                      style={{ color: "rgba(0,0,0,0.40)" }}
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {confirmPassword && newPassword !== confirmPassword && (
                    <p className="text-xs mt-1" style={{ color: "#C0404A" }}>Mật khẩu không khớp</p>
                  )}
                </div>

                <div className="rounded-2xl p-3" style={{ background: "#FFF4F2", border: "1px solid rgba(0,0,0,0.06)" }}>
                  <p className="text-xs font-semibold mb-2" style={{ color: "#C0666A" }}>Yêu cầu mật khẩu</p>
                  <ul className="text-xs space-y-1 list-none" style={{ color: "rgba(0,0,0,0.55)" }}>
                    <li>• Ít nhất 8 ký tự</li>
                    <li>• Có chữ hoa và chữ thường</li>
                    <li>• Có ít nhất 1 chữ số</li>
                    <li>• Có ít nhất 1 ký tự đặc biệt (!@#$%...)</li>
                  </ul>
                </div>

                <button
                  type="submit"
                  disabled={isLoading || !newPassword || !confirmPassword || !token || !email}
                  className="w-full py-3 rounded-xl font-bold transition-all active:scale-95 disabled:opacity-60"
                  style={{ background: "#FF9494", color: "#000000" }}
                >
                  {isLoading ? "Đang cập nhật..." : "Đặt lại mật khẩu"}
                </button>
              </form>

              <p className="text-center text-sm mt-5" style={{ color: "rgba(0,0,0,0.55)" }}>
                <Link to="/forgot-password" className="font-semibold" style={{ color: "#FF9494" }}>
                  Yêu cầu link mới
                </Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
