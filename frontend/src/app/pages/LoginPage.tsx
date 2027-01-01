import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft, Check, Eye, EyeOff } from "lucide-react";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { toast } from "sonner";
import { apiClient } from "../../lib/api-client";
import { getApiErrorMessage } from "../../lib/api-error";
import { useAuth } from "../../contexts/AuthContext";
import type { TokenResponse } from "../../lib/api-types";
import logoImage from "figma:asset/780248e0cae17c661babfbbb5b0b8968d10bd3c4.png";
import mobileLogo from "../../assets/logo2.png";

export function LoginPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const { data } = await apiClient.post<TokenResponse>("/auth/login", formData);
      login(data.access_token, data.user);
      toast.success("Chào mừng bạn trở lại!");
      navigate(data.onboarding_required ? "/survey" : "/home");
    } catch (err: unknown) {
      const message = getApiErrorMessage(err, "Thông tin đăng nhập không đúng");
      if (message === "Email not verified yet") {
        toast.error("Tài khoản chưa xác minh email. Vui lòng nhập OTP.");
        navigate("/verify-otp", { state: { email: formData.email } });
      } else {
        toast.error(message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const softInputClass =
    "w-full h-[54px] bg-[#FFF4F2]/50 border border-[#F1D1D3] rounded-2xl px-4 text-sm text-[#111] transition-all focus:bg-white focus:border-[#FF9494] focus:ring-4 focus:ring-[#FF9494]/10 outline-none";

  return (
    <div className="bg-[#FF9494] md:bg-[#FFF4F2] min-h-dvh py-0 md:py-10 flex items-center justify-center">
      <div className="max-w-[1200px] w-full min-h-dvh md:min-h-0 bg-transparent md:bg-white rounded-none md:rounded-[40px] shadow-none md:shadow-[0_24px_80px_rgba(52,20,24,0.08)] overflow-hidden flex flex-col md:grid grid-cols-1 lg:grid-cols-[55%_45%] mx-0 md:mx-4 relative">

        {/* Left column: desktop brand visual */}
        <div
          className="relative hidden md:flex md:flex-col overflow-hidden p-10 lg:p-14"
          style={{ background: "radial-gradient(circle at 40% 20%, #FFFFFF 15%, #FF9494 100%)" }}
        >
          {/* Desktop-only logo */}
          <img src={logoImage} alt="SkinSunny" className="h-9 self-start relative z-10 hidden md:block" />

          <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.15] mt-12 text-[#111] relative z-10">
            Chào mừng
            <br />
            trở lại <span className="text-[#FF9494]">SkinSunny</span>
          </h1>

        </div>

        {/* Mobile-only brand banner */}
        <div className="md:hidden relative h-[25vh] flex items-center justify-center">
          <img src={mobileLogo} alt="SkinSunny" className="h-30 w-auto object-contain relative z-10" />
        </div>


        <div className="relative bg-white w-full flex-1 rounded-t-[32px] md:rounded-none z-10 p-6 md:p-8 lg:p-14 flex flex-col md:shadow-none mt-2 md:mt-0">
          <div className="flex items-center justify-between mb-6 md:mb-8">
            <Link
              to="/"
              aria-label="Quay lại trang chủ"
              className="flex items-center gap-1.5 text-sm font-medium"
              style={{ color: "rgba(0,0,0,0.50)" }}
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>

          <div className="w-full max-w-[440px] mx-auto">
            <div className="mb-8">
              <h2 className="text-3xl font-extrabold tracking-tight" style={{ color: "#111111" }}>
                Đăng nhập
              </h2>
            </div>

            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <Label
                  htmlFor="email"
                  className="text-xs font-medium uppercase tracking-wide mb-2 block"
                  style={{ color: "rgba(0,0,0,0.55)" }}
                >
                  Địa chỉ email
                </Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="email@example.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className={softInputClass}
                  required
                />
              </div>

              <div>
                <Label
                  htmlFor="password"
                  className="text-xs font-medium uppercase tracking-wide mb-2 block"
                  style={{ color: "rgba(0,0,0,0.55)" }}
                >
                  Mật khẩu
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    placeholder="nhập mật khẩu"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className={`${softInputClass} pr-12`}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2"
                    style={{ color: "rgba(0,0,0,0.40)" }}
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
              </div>

              {/* Checkbox "ghi nhớ đăng nhập" — toàn bộ kích thước/bo góc/màu dùng inline style
                  để không phụ thuộc vào Tailwind class có thể bị config khác override */}
              <div style={{ display: "flex", flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: "16px" }}>
                <label
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    alignItems: "center",
                    gap: "8px",
                    cursor: "pointer",
                    userSelect: "none",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={() => setRememberMe(!rememberMe)}
                    style={{ position: "absolute", width: "1px", height: "1px", padding: 0, margin: "-1px", overflow: "hidden", clip: "rect(0,0,0,0)", whiteSpace: "nowrap", border: 0 }}
                  />
                  <span
                    aria-hidden="true"
                    style={{
                      width: "16px",
                      height: "16px",
                      minWidth: "16px",
                      minHeight: "16px",
                      borderRadius: "4px",
                      flexShrink: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      transition: "all 150ms",
                      border: rememberMe ? "none" : "1.5px solid rgba(0,0,0,0.25)",
                      background: rememberMe ? "#FF9494" : "transparent",
                      boxSizing: "border-box",
                    }}
                  >
                    {rememberMe && (
                      <Check size={10} strokeWidth={3.5} style={{ color: "#FFFFFF" }} />
                    )}
                  </span>
                  <span style={{ fontSize: "14px", fontWeight: 500, color: "#4b5563", lineHeight: 1 }}>
                    Ghi nhớ đăng nhập
                  </span>
                </label>

                <Link
                  to="/forgot-password"
                  className="text-sm font-semibold text-[#FF9494] hover:underline"
                >
                  Quên mật khẩu?
                </Link>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="w-full min-h-[56px] px-6 rounded-full text-white uppercase font-bold tracking-widest text-sm bg-gradient-to-r from-[#F8A8B2] to-[#FF9494] shadow-lg shadow-[#FF9494]/40 transition-all active:scale-95 disabled:opacity-50 disabled:shadow-none mt-8"
              >
                {isLoading ? "đang đăng nhập..." : "đăng nhập"}
              </button>
            </form>
          </div>

          {/* "Don't have an account?" — pinned to bottom of form column */}
          <p className="mt-auto pt-8 pb-4 md:pb-0 text-sm text-center" style={{ color: "rgba(0,0,0,0.50)" }}>
            Chưa có tài khoản?{" "}
            <Link to="/signup" className="font-semibold" style={{ color: "#FF9494" }}>Đăng ký</Link>
          </p>
        </div>
      </div>
    </div>
  );
}