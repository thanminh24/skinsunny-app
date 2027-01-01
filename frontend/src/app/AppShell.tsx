import { Outlet, useLocation, useNavigate } from "react-router";
import { useMemo } from "react";
import { useAuth } from "../contexts/AuthContext";

const AUTH_FREE_ROUTES = new Set(["/", "/login", "/signup", "/verify-otp", "/forgot-password", "/reset-password", "/subscription", "/settings/tos", "/settings/privacy-policy"]);

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, logout } = useAuth();

  const showPlanGate = useMemo(() => {
    if (!isAuthenticated || !user?.must_choose_subscription) return false;
    if (AUTH_FREE_ROUTES.has(location.pathname)) return false;
    return true;
  }, [isAuthenticated, location.pathname, user?.must_choose_subscription]);

  const handleDecline = () => {
    logout();
    navigate("/", { replace: true });
  };

  const handleUpgrade = () => {
    navigate("/subscription", { replace: true });
  };

  return (
    <>
      <Outlet />
      {showPlanGate && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center px-5"
          style={{ background: "rgba(0,0,0,0.50)" }}
        >
          <div
            className="w-full max-w-sm rounded-2xl p-5"
            style={{ background: "#FFFFFF", boxShadow: "0 16px 40px rgba(0,0,0,0.18)" }}
          >
            <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(0,0,0,0.45)" }}>
              Gói dùng thử đã hết hạn
            </p>
            <h2 className="text-lg font-bold mb-2" style={{ color: "#000000" }}>
              Bạn cần chọn tiếp tục thanh toán hoặc đăng xuất
            </h2>
            <p className="text-sm mb-4" style={{ color: "rgba(0,0,0,0.60)" }}>
              Tài khoản này đã hết thời gian Trial. Để tiếp tục dùng hệ thống, hãy chuyển sang gói Pro.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={handleDecline}
                className="w-full py-3 rounded-xl font-semibold"
                style={{ background: "#F1D1D3", color: "#000000" }}
              >
                Không
              </button>
              <button
                onClick={handleUpgrade}
                className="w-full py-3 rounded-xl font-bold"
                style={{ background: "#000000", color: "#FFFFFF" }}
              >
                Thanh toán
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
