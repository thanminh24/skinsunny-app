import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft, Mail, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { apiClient } from "../../lib/api-client";
import logoImage from "figma:asset/780248e0cae17c661babfbbb5b0b8968d10bd3c4.png";

type ForgotPasswordResponse = { message: string; reset_preview?: string | null };

export function ForgotPasswordPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [resetPreview, setResetPreview] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    try {
      const { data } = await apiClient.post<ForgotPasswordResponse>("/auth/forgot-password", { email });
      setResetPreview(data.reset_preview ?? null);
      setEmailSent(true);
      toast.success("Đã gửi email đặt lại mật khẩu!");
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(detail ?? "Lỗi gửi email");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      {/* Header */}
      <div
        className="sticky top-0 z-10 px-5 py-4 flex items-center justify-between"
        style={{
          background: "rgba(255,244,242,0.96)",
          backdropFilter: "blur(20px)",
          borderBottom: "1px solid rgba(0,0,0,0.06)",
        }}
      >
        <Link to="/login">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000000" }} />
          </div>
        </Link>
        <img src={logoImage} alt="SkinSunny" className="h-8 w-auto" />
        <div className="w-9" />
      </div>

      <div className="flex items-center justify-center px-5 py-12">
        <div className="w-full" style={{ maxWidth: "420px" }}>
          {!emailSent ? (
            <div
              className="rounded-3xl p-8"
              style={{ background: "#FFFFFF", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}
            >
              <div className="text-center mb-7">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                  style={{ background: "#FFF4F2" }}
                >
                  <Mail className="w-8 h-8" style={{ color: "#FF9494" }} strokeWidth={1.5} />
                </div>
                <h1 className="text-2xl font-bold mb-2" style={{ color: "#000000" }}>Quên mật khẩu?</h1>
                <p className="text-sm" style={{ color: "rgba(0,0,0,0.55)" }}>
                  Đừng lo! Nhập email của bạn và chúng tôi sẽ gửi hướng dẫn đặt lại.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div>
                  <label className="block text-sm font-medium mb-1.5" style={{ color: "rgba(0,0,0,0.65)" }}>
                    Địa chỉ email
                  </label>
                  <input
                    type="email"
                    placeholder="email@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="w-full px-4 py-3 rounded-xl outline-none text-sm"
                    style={{
                      background: "#FFF4F2",
                      border: "1.5px solid rgba(0,0,0,0.08)",
                      color: "#000000",
                    }}
                    onFocus={(e) => (e.target.style.borderColor = "#FF9494")}
                    onBlur={(e) => (e.target.style.borderColor = "rgba(0,0,0,0.08)")}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 rounded-2xl font-bold transition-all active:scale-95 disabled:opacity-60"
                  style={{ background: "#000000", color: "#FFFFFF" }}
                >
                  {isLoading ? "Đang gửi..." : "Gửi link đặt lại"}
                </button>
              </form>

              <div className="mt-6 text-center">
                <Link to="/login" className="text-sm font-semibold" style={{ color: "#FF9494" }}>
                  Quay lại đăng nhập
                </Link>
              </div>
            </div>
          ) : (
            <div
              className="rounded-3xl p-8 text-center"
              style={{ background: "#FFFFFF", boxShadow: "0 4px 24px rgba(0,0,0,0.08)" }}
            >
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-4"
                style={{ background: "#FFF4F2" }}
              >
                <CheckCircle2 className="w-8 h-8" style={{ color: "#FF9494" }} strokeWidth={1.5} />
              </div>
              <h1 className="text-2xl font-bold mb-2" style={{ color: "#000000" }}>Kiểm tra email</h1>
              <p className="text-sm mb-4" style={{ color: "rgba(0,0,0,0.55)" }}>
                Chúng tôi đã gửi hướng dẫn đặt lại mật khẩu đến{" "}
                <strong style={{ color: "#000000" }}>{email}</strong>
              </p>
              {resetPreview && (
                <div className="mb-5 rounded-xl px-4 py-3 text-left" style={{ background: "#FFF4F2", border: "1px solid #F1D1D3" }}>
                  <p className="text-xs font-semibold mb-1" style={{ color: "#C0666A" }}>Dev — Mã đặt lại mật khẩu:</p>
                  <p className="text-sm font-mono font-bold" style={{ color: "#000000" }}>{resetPreview}</p>
                  <button
                    type="button"
                    onClick={() => navigate(`/reset-password?token=${encodeURIComponent(resetPreview)}&email=${encodeURIComponent(email)}`)}
                    className="mt-3 w-full py-2.5 rounded-xl font-bold text-sm"
                    style={{ background: "#000000", color: "#FFFFFF" }}
                  >
                    Đặt lại mật khẩu trong dev
                  </button>
                </div>
              )}
              <div className="space-y-3">
                <button
                  onClick={() => (window.location.href = "mailto:")}
                  className="w-full py-3.5 rounded-2xl font-bold transition-all active:scale-95"
                  style={{ background: "#FF9494", color: "#000000" }}
                >
                  Mở ứng dụng email
                </button>
                <button
                  onClick={() => setEmailSent(false)}
                  className="w-full py-3 rounded-2xl font-semibold transition-all"
                  style={{ background: "#FFF4F2", color: "rgba(0,0,0,0.60)", border: "1px solid #F1D1D3" }}
                >
                  Không nhận được email? Thử lại
                </button>
              </div>
              <div className="mt-6">
                <Link to="/login" className="text-sm font-semibold" style={{ color: "#FF9494" }}>
                  Quay lại đăng nhập
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
