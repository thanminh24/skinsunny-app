import { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { ArrowLeft, MailCheck, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../components/ui/input-otp";
import { apiClient } from "../../lib/api-client";
import { useAuth } from "../../contexts/AuthContext";
import type { RegisterResponse, TokenResponse } from "../../lib/api-types";
import logoImage from "figma:asset/780248e0cae17c661babfbbb5b0b8968d10bd3c4.png";

type VerifyOTPState = {
  email?: string;
  user_id?: string;
  otp_preview?: string | null;
};

export function VerifyOTPPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const state = (location.state ?? {}) as VerifyOTPState;
  const [email, setEmail] = useState(state.email ?? "");
  const [otpCode, setOtpCode] = useState(state.otp_preview ?? "");
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const maskedEmail = useMemo(() => email.trim() || "email của bạn", [email]);

  const handleVerify = async (event: React.FormEvent) => {
    event.preventDefault();
    const cleanEmail = email.trim();
    const cleanCode = otpCode.trim();
    if (!cleanEmail || cleanCode.length < 4) {
      toast.error("Vui lòng nhập email và mã OTP");
      return;
    }

    setIsVerifying(true);
    try {
      const { data } = await apiClient.post<TokenResponse>("/auth/verify-otp", {
        email: cleanEmail,
        otp_code: cleanCode,
      });
      login(data.access_token, data.user);
      toast.success("Xác minh email thành công");
      navigate(data.onboarding_required ? "/survey" : "/home");
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(detail ?? "Mã OTP không hợp lệ hoặc đã hết hạn");
    } finally {
      setIsVerifying(false);
    }
  };

  const handleResend = async () => {
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      toast.error("Vui lòng nhập email trước khi gửi lại mã");
      return;
    }

    setIsResending(true);
    try {
      const { data } = await apiClient.post<RegisterResponse>("/auth/resend-otp", { email: cleanEmail });
      if (data.otp_preview) {
        setOtpCode(data.otp_preview);
      }
      toast.success("Đã gửi lại mã OTP");
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      toast.error(detail ?? "Không thể gửi lại mã OTP");
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: "#FFF4F2" }}>
      <div
        className="sticky top-0 z-10 px-5 py-4 flex items-center justify-between"
        style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}
      >
        <Link to="/signup">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </Link>
        <img src={logoImage} alt="SkinSunny" className="h-8" />
        <div className="w-9" />
      </div>

      <div className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="w-full" style={{ maxWidth: "420px" }}>
          <div className="text-center mb-6">
            <div className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4" style={{ background: "#F1D1D3" }}>
              <MailCheck className="w-7 h-7" style={{ color: "#000" }} />
            </div>
            <h1 className="text-2xl font-bold" style={{ color: "#000000" }}>Xác minh email</h1>
            <p className="mt-2 text-sm" style={{ color: "rgba(0,0,0,0.55)" }}>
              Nhập mã OTP đã được gửi tới {maskedEmail}
            </p>
          </div>

          <form onSubmit={handleVerify} className="rounded-3xl p-6 shadow-lg space-y-5" style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.06)" }}>
            <div>
              <Label htmlFor="verify-email" className="text-sm font-medium mb-1.5 block" style={{ color: "#000" }}>Email</Label>
              <Input
                id="verify-email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="email@example.com"
                className="rounded-xl"
                style={{ borderColor: "rgba(0,0,0,0.12)", background: "#FFF4F2" }}
                required
              />
            </div>

            <div>
              <Label className="text-sm font-medium mb-2 block" style={{ color: "#000" }}>Mã OTP</Label>
              <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} containerClassName="justify-center">
                <InputOTPGroup>
                  {[0, 1, 2, 3, 4, 5].map((index) => (
                    <InputOTPSlot
                      key={index}
                      index={index}
                      className="h-12 w-11 rounded-xl border text-base font-bold"
                      style={{ borderColor: "rgba(0,0,0,0.12)", background: "#FFF4F2" }}
                    />
                  ))}
                </InputOTPGroup>
              </InputOTP>
              {state.otp_preview && (
                <p className="text-xs mt-2 text-center" style={{ color: "rgba(0,0,0,0.50)" }}>
                  Dev OTP: {state.otp_preview}
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={isVerifying || otpCode.trim().length < 4 || !email.trim()}
              className="w-full py-3 rounded-xl font-bold transition-all active:scale-95 disabled:opacity-60"
              style={{ background: "#FF9494", color: "#000000" }}
            >
              {isVerifying ? "Đang xác minh..." : "Xác minh"}
            </button>

            <button
              type="button"
              onClick={handleResend}
              disabled={isResending || !email.trim()}
              className="w-full py-3 rounded-xl font-semibold flex items-center justify-center gap-2 disabled:opacity-60"
              style={{ background: "#F1D1D3", color: "#000000" }}
            >
              <RefreshCw className="w-4 h-4" />
              {isResending ? "Đang gửi lại..." : "Gửi lại mã"}
            </button>
          </form>

          <p className="text-center text-sm mt-5" style={{ color: "rgba(0,0,0,0.55)" }}>
            Đã xác minh?{" "}
            <Link to="/login" className="font-semibold" style={{ color: "#FF9494" }}>Đăng nhập</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
