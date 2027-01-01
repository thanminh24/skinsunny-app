import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ArrowLeft, Check, FileText, MailCheck, RefreshCw, Shield } from "lucide-react";
import { Input } from "../components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "../components/ui/input-otp";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { toast } from "sonner";
import { apiClient } from "../../lib/api-client";
import { getApiErrorMessage } from "../../lib/api-error";
import { useAuth } from "../../contexts/AuthContext";
import type { RegisterResponse, TokenResponse, UserResponse } from "../../lib/api-types";
import logoImage from "figma:asset/780248e0cae17c661babfbbb5b0b8968d10bd3c4.png";
import mobileLogo from "../../assets/logo2.png";
import { TOS_SECTIONS, PRIVACY_SECTIONS } from "../constants/tos-privacy-content";

type SignupFormData = {
  name: string;
  email: string;
  password: string;
  skinType: string;
  concerns: string[];
  currentProducts: string;
  age: string;
  gender: string;
  skincareExperience: string;
};

const skinTypes = ["Da dầu", "Da khô", "Da hỗn hợp", "Da thường", "Da nhạy cảm"];
const concerns = ["Mụn", "Nếp nhăn", "Đốm nâu", "Đỏ da", "Không đều màu", "Lỗ chân lông to", "Khô da", "Dầu thừa"];

function skinTypeToApiValue(value: string) {
  const map: Record<string, string> = {
    "Da dầu": "oily",
    "Da khô": "dry",
    "Da hỗn hợp": "combination",
    "Da thường": "normal",
    "Da nhạy cảm": "sensitive",
  };
  return map[value] ?? value.toLowerCase().replace(/\s+/g, "_");
}

/** Minimal "back" link used at the start of each step's action row. */
function BackLink({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 text-sm font-medium uppercase tracking-wide flex-shrink-0"
      style={{ color: "rgba(0,0,0,0.50)" }}
    >
      <ArrowLeft className="w-3.5 h-3.5" />
      {children}
    </button>
  );
}

/** Primary gradient pill button used for forward / submit actions. */
function PrimaryButton({
  onClick,
  type = "button",
  disabled,
  children,
}: {
  onClick?: () => void;
  type?: "button" | "submit";
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className="flex-1 w-full min-h-[56px] px-6 rounded-2xl text-white uppercase font-bold tracking-widest text-sm bg-gradient-to-r from-[#F8A8B2] to-[#FF9494] shadow-lg shadow-[#FF9494]/40 transition-all active:scale-95 disabled:opacity-50 disabled:shadow-none"
    >
      {children}
    </button>
  );
}

export function SignupPage() {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [step, setStep] = useState(1);
  const [showOtp, setShowOtp] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [verifiedUser, setVerifiedUser] = useState<UserResponse | null>(null);
  const [tosTab, setTosTab] = useState<"tos" | "privacy">("tos");
  const [tosAgreed, setTosAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [formData, setFormData] = useState<SignupFormData>({
    name: "",
    email: "",
    password: "",
    skinType: "",
    concerns: [],
    currentProducts: "",
    age: "",
    gender: "",
    skincareExperience: "",
  });
  const [pendingToken, setPendingToken] = useState<string | null>(null);

  const toggleConcern = (concern: string) => {
    setFormData((prev) => ({
      ...prev,
      concerns: prev.concerns.includes(concern) ? prev.concerns.filter((c) => c !== concern) : [...prev.concerns, concern],
    }));
  };

  const registerForOtp = async () => {
    const validationError = validateStep1();
    if (validationError) {
      toast.error(validationError);
      return;
    }
    setIsSubmitting(true);
    try {
      const { data } = await apiClient.post<RegisterResponse>("/auth/register", {
        full_name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        age: Number.parseInt(formData.age, 10),
        gender: formData.gender,
      });

      if (data.access_token && data.user) {
        // Keep token in React state -- write to localStorage only in completeProfile()
        // to avoid race conditions with stale AuthContext refreshUser() calls.
        setPendingToken(data.access_token);
        setVerifiedUser(data.user);
        setStep(2);
        return;
      }

      // OTP disabled for testing -- auto-verify silently with preview code
      if (data.otp_preview) {
        const { data: tokenData } = await apiClient.post<TokenResponse>("/auth/verify-otp", {
          email: formData.email,
          otp_code: data.otp_preview,
        });
        setPendingToken(tokenData.access_token);
        setVerifiedUser(tokenData.user);
        setStep(2);
        return;
      }

      // Production: show OTP UI (backend sends real email OTP)
      setOtpPreview(data.otp_preview);
      setOtpCode(data.otp_preview ?? "");
      setShowOtp(true);
      toast.success("Mã OTP đã được gửi tới email của bạn");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Không thể tạo tài khoản"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const verifyOtp = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsVerifying(true);
    try {
      const { data } = await apiClient.post<TokenResponse>("/auth/verify-otp", {
        email: formData.email,
        otp_code: otpCode,
      });
      setPendingToken(data.access_token);
      setVerifiedUser(data.user);
      setShowOtp(false);
      setStep(2);
      toast.success("Email đã được xác thực");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Mã OTP không hợp lệ hoặc đã hết hạn"));
    } finally {
      setIsVerifying(false);
    }
  };

  const resendOtp = async () => {
    setIsResending(true);
    try {
      const { data } = await apiClient.post<RegisterResponse>("/auth/resend-otp", { email: formData.email });
      setOtpPreview(data.otp_preview);
      if (data.otp_preview) setOtpCode(data.otp_preview);
      toast.success("Đã gửi lại mã OTP");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Không thể gửi lại mã OTP"));
    } finally {
      setIsResending(false);
    }
  };

  const completeProfile = async () => {
    const token = pendingToken;
    if (!token) throw new Error("No auth token -- please restart registration");
    // Commit token to localStorage now so the apiClient interceptor attaches it.
    // We wait until here (steps 2-4 complete) so there's no race with any
    // stale refreshUser() that AuthContext may have started on mount.
    localStorage.setItem("access_token", token);
    if (verifiedUser) localStorage.setItem("current_user", JSON.stringify(verifiedUser));

    const { data } = await apiClient.post<UserResponse>("/users/profile/setup", {
      display_name: formData.name,
      gender: formData.gender,
      age: Number.parseInt(formData.age, 10),
      skin_type: skinTypeToApiValue(formData.skinType),
      skin_concerns: formData.concerns,
      skincare_experience: formData.skincareExperience || null,
    });
    login(token, data);
    setVerifiedUser(data);
  };

  const handleAcceptDisclaimer = async () => {
    setTosAgreed(false);
    setIsSubmitting(true);
    try {
      if (!verifiedUser && !pendingToken) {
        toast.error("Vui lòng xác minh email trước khi hoàn tất");
        setStep(1);
        setShowOtp(true);
        return;
      }

      await completeProfile();

      toast.success("Chào mừng bạn đến với SkinSunny!");
      navigate("/home");
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err, "Không thể hoàn tất hồ sơ"));
    } finally {
      setIsSubmitting(false);
    }
  };

  const stepTitles = ["Thông tin cơ bản", "Loại da", "Vấn đề da", "Lộ trình hiện tại", "Điều khoản & Bảo mật"];
  const canSubmitBasic = formData.name && formData.email && formData.password && formData.age && formData.gender;

  const validateStep1 = (): string | null => {
    if (formData.name.trim().length < 2) return "Họ và tên phải có ít nhất 2 ký tự";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) return "Email không hợp lệ";
    const age = Number.parseInt(formData.age, 10);
    if (!Number.isFinite(age) || age < 13 || age > 120) return "Tuổi phải từ 13 đến 120";
    if (!formData.gender) return "Vui lòng chọn giới tính";
    const pw = formData.password;
    if (pw.length < 8) return "Mật khẩu phải có ít nhất 8 ký tự";
    if (!/[A-Z]/.test(pw)) return "Mật khẩu phải có ít nhất 1 chữ hoa";
    if (!/[a-z]/.test(pw)) return "Mật khẩu phải có ít nhất 1 chữ thường";
    if (!/[0-9]/.test(pw)) return "Mật khẩu phải có ít nhất 1 chữ số";
    if (!/[!@#$%^&*()_+\-=\[\]{};':\"\\|,.<>/?]/.test(pw)) return "Mật khẩu phải có ít nhất 1 ký tự đặc biệt";
    return null;
  };

  const softInputClass =
    "w-full h-[54px] bg-[#FFF4F2]/50 border border-[#F1D1D3] rounded-2xl px-4 text-sm text-[#111] transition-all focus:bg-white focus:border-[#FF9494] focus:ring-4 focus:ring-[#FF9494]/10 outline-none";

  return (
    <div className="bg-[#FF9494] md:bg-white min-h-dvh flex items-stretch p-0">
      <div className="w-full min-h-dvh bg-transparent md:bg-white grid grid-cols-1 md:grid-cols-2 relative">

        {/* Left column: visual & hero image */}
        <div
          className="relative hidden md:flex md:flex-col overflow-hidden p-12 lg:p-14"
          style={{ background: "radial-gradient(circle at 40% 20%, #FFFFFF 15%, #FF9494 100%)" }}
        >
          {/* Desktop-only logo — parent is hidden md:flex so this never appears on mobile */}
          <img src={logoImage} alt="SkinSunny" className="h-9 self-start relative z-10 hidden md:block" />

          <h1 className="text-4xl lg:text-5xl font-extrabold tracking-tight leading-[1.15] mt-12 text-[#111] relative z-10">
            Bắt đầu hành trình
            <br />
            da đẹp cùng <span className="text-[#FF9494]">SkinSunny</span>
          </h1>
          <p className="text-sm mt-4 max-w-[320px] relative z-10" style={{ color: "rgba(0,0,0,0.55)" }}>
            chỉ vài bước đơn giản để có lộ trình chăm sóc da cá nhân hóa dành riêng cho bạn
          </p>

        </div>

        {/* Mobile-only brand gradient banner */}
        <div className="md:hidden relative h-[25vh] bg-[#FF9494] flex items-center justify-center">
          <img src={mobileLogo} alt="SkinSunny" className="h-20 w-auto object-contain relative z-10" />
        </div>

        {/* Right column: form area */}
        <div className="flex-1 w-full bg-white z-10 p-6 md:p-12 lg:p-16 flex flex-col justify-center">
          <div className="flex items-center justify-between mb-6 md:mb-8">
            <Link to="/" aria-label="Quay lại trang chủ" className="flex items-center gap-1.5 text-sm font-medium" style={{ color: "rgba(0,0,0,0.50)" }}>
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>

          <div className="w-full max-w-[440px] mx-auto">
            <div className="mb-8">
              <div className="flex items-center gap-1.5 mb-2">
                {[1, 2, 3, 4, 5].map((s) => (
                  <span
                    key={s}
                    className="h-1.5 w-1.5 rounded-full transition-colors"
                    style={{ background: s <= step ? "#FF9494" : "rgba(0,0,0,0.15)" }}
                  />
                ))}
              </div>
              <p className="text-xs uppercase tracking-widest font-semibold" style={{ color: "rgba(0,0,0,0.45)" }}>
                Bước {step}/5 · {stepTitles[step - 1]}
              </p>
            </div>

            {step === 1 && !showOtp && (
              <div className="space-y-7">
                <div>
                  <h2 className="text-3xl font-extrabold tracking-tight" style={{ color: "#111111" }}>Bắt đầu nào</h2>
                  <p className="text-sm mt-1" style={{ color: "rgba(0,0,0,0.55)" }}>tạo tài khoản để bắt đầu hành trình chăm sóc da</p>
                </div>

                <div className="space-y-5">
                  <div>
                    <Label htmlFor="name" className="text-xs font-medium uppercase tracking-wide mb-2 block" style={{ color: "rgba(0,0,0,0.55)" }}>Họ và tên</Label>
                    <Input id="name" placeholder="Nguyễn Văn A" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className={softInputClass} />
                  </div>
                  <div>
                    <Label htmlFor="email" className="text-xs font-medium uppercase tracking-wide mb-2 block" style={{ color: "rgba(0,0,0,0.55)" }}>Email</Label>
                    <Input id="email" type="email" placeholder="email@example.com" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className={softInputClass} />
                  </div>
                  <div>
                    <Label htmlFor="password" className="text-xs font-medium uppercase tracking-wide mb-2 block" style={{ color: "rgba(0,0,0,0.55)" }}>Mật khẩu</Label>
                    <Input id="password" type="password" placeholder="Tối thiểu 8 ký tự, có chữ hoa và số" value={formData.password} onChange={(e) => setFormData({ ...formData, password: e.target.value })} className={softInputClass} />
                    <div className="border-l-2 pl-3 mt-3" style={{ borderColor: "#F1D1D3" }}>
                      <p className="text-xs font-semibold uppercase tracking-wide mb-1.5" style={{ color: "#C0666A" }}>yêu cầu mật khẩu</p>
                      <ul className="text-xs space-y-1 list-none" style={{ color: "rgba(0,0,0,0.50)" }}>
                        <li>ít nhất 8 ký tự</li>
                        <li>có chữ hoa và chữ thường</li>
                        <li>có ít nhất 1 chữ số</li>
                        <li>có ít nhất 1 ký tự đặc biệt (!@#$%...)</li>
                      </ul>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-5">
                    <div>
                      <Label htmlFor="age" className="text-xs font-medium uppercase tracking-wide mb-2 block" style={{ color: "rgba(0,0,0,0.55)" }}>Tuổi</Label>
                      <Input id="age" type="number" placeholder="22" value={formData.age} onChange={(e) => setFormData({ ...formData, age: e.target.value })} min="13" max="120" className={softInputClass} />
                    </div>
                    <div>
                      <Label htmlFor="gender" className="text-xs font-medium uppercase tracking-wide mb-2 block" style={{ color: "rgba(0,0,0,0.55)" }}>Giới tính</Label>
                      <Select value={formData.gender} onValueChange={(v) => setFormData({ ...formData, gender: v })}>
                        <SelectTrigger id="gender" className={`${softInputClass} !h-[54px]`}>
                          <SelectValue placeholder="Chọn" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Female">Nữ</SelectItem>
                          <SelectItem value="Male">Nam</SelectItem>
                          <SelectItem value="Other">Khác</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                <PrimaryButton onClick={registerForOtp} disabled={!canSubmitBasic || isSubmitting}>
                  {isSubmitting ? "đang tạo tài khoản..." : "tiếp tục"}
                </PrimaryButton>
              </div>
            )}

            {step === 1 && showOtp && (
              <form onSubmit={verifyOtp} className="space-y-7">
                <div className="text-center">
                  <div className="w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4" style={{ border: "1.5px solid #FF9494" }}>
                    <MailCheck className="w-5 h-5" style={{ color: "#FF9494" }} />
                  </div>
                  <h2 className="text-3xl font-extrabold tracking-tight" style={{ color: "#111111" }}>Xác minh email</h2>
                  <p className="text-sm mt-1" style={{ color: "rgba(0,0,0,0.55)" }}>nhập mã OTP đã gửi tới {formData.email}</p>
                </div>
                <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode} containerClassName="justify-center">
                  <InputOTPGroup className="gap-2">
                    {[0, 1, 2, 3, 4, 5].map((index) => (
                      <InputOTPSlot
                        key={index}
                        index={index}
                        className="w-12 h-14 rounded-xl border border-[#F1D1D3] bg-[#FFF4F2]/50 text-base font-bold"
                      />
                    ))}
                  </InputOTPGroup>
                </InputOTP>
                {otpPreview && <p className="text-xs text-center" style={{ color: "rgba(0,0,0,0.45)" }}>dev otp: {otpPreview}</p>}
                <button
                  type="submit"
                  disabled={isVerifying || otpCode.length < 4}
                  className="w-full py-3.5 rounded-2xl text-white uppercase font-bold tracking-widest text-sm bg-gradient-to-r from-[#F8A8B2] to-[#FF9494] shadow-lg shadow-[#FF9494]/40 transition-all active:scale-95 disabled:opacity-60 disabled:shadow-none"
                >
                  {isVerifying ? "đang xác minh..." : "xác minh"}
                </button>
                <button
                  type="button"
                  onClick={resendOtp}
                  disabled={isResending}
                  className="w-full py-2 text-sm font-medium uppercase tracking-wide flex items-center justify-center gap-2 disabled:opacity-60"
                  style={{ color: "rgba(0,0,0,0.55)" }}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {isResending ? "đang gửi lại..." : "gửi lại mã"}
                </button>
              </form>
            )}

            {step === 2 && (
              <div className="space-y-7">
                <div>
                  <h2 className="text-3xl font-extrabold tracking-tight" style={{ color: "#111111" }}>Loại da của bạn</h2>
                  <p className="text-sm mt-1" style={{ color: "rgba(0,0,0,0.55)" }}>giúp chúng tôi cá nhân hóa lộ trình chăm sóc da</p>
                </div>
                <div className="flex flex-wrap gap-x-7 gap-y-3">
                  {skinTypes.map((type) => {
                    const active = formData.skinType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setFormData({ ...formData, skinType: type })}
                        className="pb-1.5 border-b-2 text-sm font-medium transition-all"
                        style={{ borderColor: active ? "#FF9494" : "transparent", color: active ? "#000000" : "rgba(0,0,0,0.45)" }}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-5 pt-2">
                  <BackLink onClick={() => { setStep(1); setShowOtp(false); }}>quay lại</BackLink>
                  <PrimaryButton onClick={() => setStep(3)} disabled={!formData.skinType}>tiếp tục</PrimaryButton>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-7">
                <div>
                  <h2 className="text-3xl font-extrabold tracking-tight" style={{ color: "#111111" }}>Vấn đề da của bạn</h2>
                  <p className="text-sm mt-1" style={{ color: "rgba(0,0,0,0.55)" }}>Chọn tất cả các mục phù hợp</p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  {concerns.map((concern) => {
                    const active = formData.concerns.includes(concern);
                    return (
                      <button
                        key={concern}
                        type="button"
                        onClick={() => toggleConcern(concern)}
                        className="px-4 py-2 rounded-full text-sm font-medium transition-all"
                        style={{
                          background: active ? "rgba(255,148,148,0.14)" : "transparent",
                          color: active ? "#C0666A" : "rgba(0,0,0,0.55)",
                        }}
                      >
                        {concern}
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-5 pt-2">
                  <BackLink onClick={() => setStep(2)}>quay lại</BackLink>
                  <PrimaryButton onClick={() => setStep(4)} disabled={formData.concerns.length === 0}>tiếp tục</PrimaryButton>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-7">
                <div>
                  <h2 className="text-3xl font-extrabold tracking-tight" style={{ color: "#111111" }}>Lộ trình hiện tại</h2>
                  <p className="text-sm mt-1" style={{ color: "rgba(0,0,0,0.55)" }}>tùy chọn - cho chúng tôi biết sản phẩm bạn đang dùng</p>
                </div>

                <div>
                  <Label className="text-xs font-medium uppercase tracking-wide mb-2 block" style={{ color: "rgba(0,0,0,0.55)" }}>Sản phẩm đang dùng</Label>
                  <Textarea
                    placeholder="vd: sữa rửa mặt cerave, serum niacinamide, kem chống nắng..."
                    value={formData.currentProducts}
                    onChange={(e) => setFormData({ ...formData, currentProducts: e.target.value })}
                    rows={3}
                    className="w-full min-h-[100px] bg-[#FFF4F2]/50 border border-[#F1D1D3] rounded-2xl p-4 text-sm text-[#111] transition-all focus:bg-white focus:border-[#FF9494] focus:ring-4 focus:ring-[#FF9494]/10 outline-none resize-none"
                  />
                </div>

                <div>
                  <h3 className="text-base font-bold mb-1" style={{ color: "#000000" }}>
                    Kinh nghiệm skincare của bạn như nào?
                  </h3>
                  <p className="text-sm mb-2" style={{ color: "rgba(0,0,0,0.55)" }}>
                    giúp chúng tôi cá nhân hoá gợi ý dành riêng cho bạn
                  </p>

                  <div className="divide-y" style={{ borderColor: "rgba(0,0,0,0.08)" }}>
                    {([
                      {
                        value: "beginner",
                        label: "Người mới bắt đầu",
                        desc: "Tôi mới bắt đầu tìm hiểu về skincare",
                      },
                      {
                        value: "intermediate",
                        label: "Trung cấp",
                        desc: "Tôi đã có routine cơ bản và hiểu một số thành phần",
                      },
                      {
                        value: "expert",
                        label: "Chuyên gia",
                        desc: "Tôi am hiểu sâu về da liễu và thành phần mỹ phẩm",
                      },
                    ] as const).map(({ value, label, desc }) => {
                      const active = formData.skincareExperience === value;
                      return (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setFormData({ ...formData, skincareExperience: value })}
                          className="w-full py-4 flex items-start gap-3 text-left transition-colors"
                        >
                          <span
                            className="mt-1 w-2.5 h-2.5 rounded-full flex-shrink-0 transition-all"
                            style={{
                              background: active ? "#FF9494" : "transparent",
                              border: active ? "none" : "1.5px solid rgba(0,0,0,0.25)",
                            }}
                          />
                          <span>
                            <span className="font-semibold text-sm block" style={{ color: active ? "#000000" : "rgba(0,0,0,0.65)" }}>
                              {label}
                            </span>
                            <span className="text-xs" style={{ color: "rgba(0,0,0,0.45)" }}>
                              {desc}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center gap-5 pt-2">
                  <BackLink onClick={() => setStep(3)}>quay lại</BackLink>
                  <PrimaryButton onClick={() => setStep(5)} disabled={isSubmitting}>
                    {isSubmitting ? "đang hoàn tất..." : "tiếp tục"}
                  </PrimaryButton>
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-3xl font-extrabold tracking-tight" style={{ color: "#111111" }}>
                    Điều khoản & Bảo mật
                  </h2>
                  <p className="text-sm mt-1" style={{ color: "rgba(0,0,0,0.55)" }}>
                    vui lòng đọc kỹ trước khi hoàn tất đăng ký
                  </p>
                </div>

                <div className="flex gap-6 border-b" style={{ borderColor: "rgba(0,0,0,0.08)" }}>
                  {(["tos", "privacy"] as const).map((tab) => {
                    const active = tosTab === tab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setTosTab(tab)}
                        className="pb-2.5 -mb-px text-sm font-semibold flex items-center gap-1.5 border-b-2 transition-all uppercase tracking-wide"
                        style={{ borderColor: active ? "#FF9494" : "transparent", color: active ? "#000000" : "rgba(0,0,0,0.40)" }}
                      >
                        {tab === "tos"
                          ? <><FileText className="w-3.5 h-3.5" /> điều khoản</>
                          : <><Shield className="w-3.5 h-3.5" /> bảo mật</>
                        }
                      </button>
                    );
                  })}
                </div>

                <div className="overflow-y-auto pr-1" style={{ maxHeight: "36vh" }}>
                  {(tosTab === "tos" ? TOS_SECTIONS : PRIVACY_SECTIONS).map((section, i) => (
                    <div
                      key={section.title}
                      className="py-3"
                      style={{ borderTop: i !== 0 ? "1px solid rgba(0,0,0,0.06)" : undefined }}
                    >
                      <p className="font-semibold text-xs uppercase tracking-wide mb-1.5" style={{ color: "#C0666A" }}>
                        {section.title}
                      </p>
                      <p className="text-xs whitespace-pre-line leading-relaxed" style={{ color: "rgba(0,0,0,0.65)" }}>
                        {section.body}
                      </p>
                    </div>
                  ))}
                </div>

                <label className="flex items-start gap-3 cursor-pointer select-none pt-1">
                  <input
                    type="checkbox"
                    checked={tosAgreed}
                    onChange={() => setTosAgreed(!tosAgreed)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className="w-4 h-4 rounded-sm flex-shrink-0 flex items-center justify-center mt-0.5 transition-all"
                    style={{
                      border: tosAgreed ? "none" : "1.5px solid rgba(0,0,0,0.25)",
                      background: tosAgreed ? "#FF9494" : "transparent",
                    }}
                  >
                    {tosAgreed && (
                      <Check className="w-2.5 h-2.5" style={{ color: "#FFFFFF" }} strokeWidth={3} />
                    )}
                  </span>
                  <span className="text-sm leading-relaxed" style={{ color: "rgba(0,0,0,0.70)" }}>
                    tôi đã đọc và đồng ý với Điều khoản dịch vụ và Chính sách bảo mật của SkinSunny
                  </span>
                </label>

                <div className="flex items-center gap-5 pt-1">
                  <BackLink onClick={() => setStep(4)}>quay lại</BackLink>
                  <button
                    type="button"
                    onClick={handleAcceptDisclaimer}
                    disabled={!tosAgreed || isSubmitting}
                    className="flex-1 py-3.5 rounded-2xl uppercase font-bold tracking-widest text-sm shadow-lg transition-all active:scale-95 disabled:shadow-none"
                    style={{
                      color: tosAgreed ? "#FFFFFF" : "rgba(0,0,0,0.35)",
                      background: tosAgreed ? undefined : "#F1D1D3",
                      backgroundImage: tosAgreed ? "linear-gradient(to right, #F8A8B2, #FF9494)" : undefined,
                      boxShadow: tosAgreed ? "0 10px 25px -5px rgba(255,148,148,0.4)" : "none",
                      cursor: tosAgreed && !isSubmitting ? "pointer" : "not-allowed",
                    }}
                  >
                    {isSubmitting ? "đang hoàn tất..." : "hoàn tất"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* "Already have an account?" — pinned to the bottom of the form column */}
          <p className="mt-auto pt-8 text-sm text-center" style={{ color: "rgba(0,0,0,0.50)" }}>
            Đã có tài khoản?{" "}
            <Link to="/login" className="font-semibold" style={{ color: "#FF9494" }}>Đăng nhập</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
