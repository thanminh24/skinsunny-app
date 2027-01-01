import { useState } from "react";
import { apiClient, saveToken } from "../lib/api-client";
import type { LoginResponse } from "../lib/api-types";

const DEMO_EMAIL = "demo@skinsunny.app";

interface Props {
  onLogin: () => void;
}

export function LoginPage({ onLogin }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    if (email !== DEMO_EMAIL) {
      setError("Chỉ tài khoản demo được phép truy cập trang này.");
      return;
    }

    setLoading(true);
    try {
      const { data } = await apiClient.post<LoginResponse>("/auth/login", { email, password });
      if (data.user.email !== DEMO_EMAIL) {
        setError("Chỉ tài khoản demo được phép truy cập trang này.");
        return;
      }
      saveToken(data.access_token);
      onLogin();
    } catch {
      setError("Email hoặc mật khẩu không đúng. Vui lòng thử lại.");
    } finally {
      setLoading(false);
    }
  }

  // Shared input style
  const inputStyle: React.CSSProperties = {
    width: "100%",
    height: 54,
    background: "rgba(255,244,242,0.50)",
    border: "1.5px solid #F1D1D3",
    borderRadius: 16,
    padding: "0 16px",
    fontSize: 14,
    color: "#111",
    outline: "none",
    boxSizing: "border-box",
    transition: "border-color 0.15s, box-shadow 0.15s",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: 11,
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase" as const,
    color: "rgba(0,0,0,0.55)",
    marginBottom: 8,
  };

  return (
    <>
      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(14px); } to { opacity:1; transform:translateY(0); } }
        .admin-input:focus { border-color:#FF9494 !important; box-shadow:0 0 0 4px rgba(255,148,148,0.12) !important; background:#fff !important; }
        .login-btn:hover:not(:disabled) { box-shadow:0 8px 24px rgba(255,148,148,0.50) !important; }
        .login-btn:active:not(:disabled) { transform:scale(0.97) !important; }
      `}</style>

      <div style={{ display: "flex", minHeight: "100dvh", background: "#FF9494" }}>
        {/* ── Left brand panel (desktop only) ── */}
        <div style={{
          display: "none",
          flexDirection: "column",
          flex: "0 0 55%",
          padding: "56px 48px",
          background: "radial-gradient(circle at 40% 20%, #FFFFFF 15%, #FF9494 100%)",
          position: "relative",
          overflow: "hidden",
        }} className="brand-panel">
          <style>{`.brand-panel { display:none } @media(min-width:768px){.brand-panel{display:flex!important}}`}</style>

          {/* Logo text */}
          <div style={{ position: "relative", zIndex: 10 }}>
            <span style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.22em", textTransform: "uppercase", color: "#FF9494" }}>
              SkinSunny
            </span>
          </div>

          <div style={{ position: "relative", zIndex: 10, marginTop: 48 }}>
            <h1 style={{ fontSize: 44, fontWeight: 900, letterSpacing: "-0.03em", lineHeight: 1.15, color: "#111", margin: 0 }}>
              SkinSunny<br />
              <span style={{ color: "#FF9494" }}>Admin</span>
            </h1>
            <p style={{ fontSize: 16, color: "rgba(0,0,0,0.55)", marginTop: 14, lineHeight: 1.6, maxWidth: 320 }}>
              Bảng điều khiển phân tích — theo dõi trải nghiệm người dùng, sức khoẻ da và hiệu suất ứng dụng.
            </p>
          </div>

          {/* Decorative blobs */}
          <div style={{ position: "absolute", bottom: -60, right: -60, width: 380, height: 380, borderRadius: "50%", background: "rgba(255,255,255,0.12)", zIndex: 0 }} />
          <div style={{ position: "absolute", bottom: 60, right: 80, width: 200, height: 200, borderRadius: "50%", background: "rgba(255,255,255,0.08)", zIndex: 0 }} />

          {/* Stat pills */}
          <div style={{ position: "absolute", bottom: 56, left: 48, zIndex: 10, display: "flex", flexDirection: "column", gap: 12 }}>
            {[
              { icon: "📊", label: "UX Analytics", sub: "Realtime" },
              { icon: "🔬", label: "Skin Reports", sub: "Tuần qua" },
              { icon: "💬", label: "AI Chat Insights", sub: "Hội thoại" },
            ].map(item => (
              <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 12, background: "rgba(255,255,255,0.75)", backdropFilter: "blur(12px)", borderRadius: 14, padding: "10px 16px" }}>
                <span style={{ fontSize: 20 }}>{item.icon}</span>
                <div>
                  <p style={{ fontSize: 13, fontWeight: 700, color: "#111", margin: 0 }}>{item.label}</p>
                  <p style={{ fontSize: 11, color: "rgba(0,0,0,0.50)", margin: 0 }}>{item.sub}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Right login form ── */}
        <div style={{
          flex: 1,
          background: "#fff",
          borderRadius: "32px 32px 0 0",
          display: "flex",
          flexDirection: "column",
          padding: "40px 24px 24px",
          overflowY: "auto",
          animation: "fadeUp 0.4s ease",
        }}>
          <div style={{ width: "100%", maxWidth: 400, margin: "auto", paddingBottom: 32 }}>

            {/* Mobile SkinSunny label */}
            <p style={{ fontSize: 11, fontWeight: 800, letterSpacing: "0.2em", textTransform: "uppercase", color: "#FF9494", marginBottom: 8 }}>
              SkinSunny Admin
            </p>

            <h2 style={{ fontSize: 30, fontWeight: 900, letterSpacing: "-0.03em", color: "#111", margin: "0 0 8px" }}>
              Đăng nhập
            </h2>
            <p style={{ fontSize: 14, color: "rgba(0,0,0,0.50)", marginBottom: 36 }}>
              Chỉ dành cho tài khoản demo được uỷ quyền
            </p>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
              <div>
                <label style={labelStyle}>Địa chỉ email</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="demo@skinsunny.app"
                  required
                  style={inputStyle}
                  className="admin-input"
                />
              </div>

              <div>
                <label style={labelStyle}>Mật khẩu</label>
                <div style={{ position: "relative" }}>
                  <input
                    type={showPw ? "text" : "password"}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    style={{ ...inputStyle, paddingRight: 48 }}
                    className="admin-input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw(!showPw)}
                    style={{ position: "absolute", right: 14, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "rgba(0,0,0,0.40)", padding: 4, fontSize: 16 }}
                    aria-label={showPw ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  >
                    {showPw ? "🙈" : "👁"}
                  </button>
                </div>
              </div>

              {error && (
                <div style={{ background: "#FFF5F5", border: "1px solid rgba(229,62,62,0.2)", borderRadius: 14, padding: "12px 16px" }}>
                  <p style={{ fontSize: 13, color: "#e53e3e", margin: 0 }}>{error}</p>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="login-btn"
                style={{
                  width: "100%",
                  minHeight: 56,
                  borderRadius: 9999,
                  border: "none",
                  background: "linear-gradient(135deg, #F8A8B2 0%, #FF9494 100%)",
                  color: "#fff",
                  fontSize: 13,
                  fontWeight: 800,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  cursor: loading ? "not-allowed" : "pointer",
                  opacity: loading ? 0.6 : 1,
                  boxShadow: "0 6px 20px rgba(255,148,148,0.40)",
                  transition: "all 0.2s",
                  marginTop: 8,
                }}
              >
                {loading ? "Đang đăng nhập..." : "Đăng nhập"}
              </button>
            </form>

            <p style={{ fontSize: 12, color: "rgba(0,0,0,0.38)", textAlign: "center", marginTop: 32, lineHeight: 1.6 }}>
              Truy cập không được uỷ quyền sẽ bị từ chối.
            </p>
          </div>
        </div>
      </div>
    </>
  );
}
