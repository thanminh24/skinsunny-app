import { Link, useNavigate } from "react-router";
import { BottomNav } from "../components/BottomNav";
import { useApi } from "../../lib/use-api";
import { useAuth } from "../../contexts/AuthContext";
import type { UserResponse } from "../../lib/api-types";

export function SettingsPage() {
  const navigate = useNavigate();
  const { logout } = useAuth();
  const { data: user } = useApi<UserResponse>("/users/me");

  const initials = (user?.full_name ?? "SK")
    .split(" ")
    .slice(0, 3)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("")
    .slice(0, 3);

  const settingsSections = [
    {
      title: "Tài khoản",
      items: [
        { label: "Thông tin cá nhân", path: "/settings/profile" },
        { label: "Đổi mật khẩu", path: "/settings/password" },
        { label: "Tùy chọn email", path: "/settings/email" },
        { label: "Gói đăng ký", path: "/subscription" },
      ],
    },
    {
      title: "Bảo mật và quyền riêng tư",
      items: [
        { label: "Cài đặt quyền riêng tư", path: "/settings/privacy" },
      ],
    },
    {
      title: "Tùy chọn",
      items: [{ label: "Thông báo", path: "/settings/notifications" }],
    },
    {
      title: "Tài khoản",
      items: [{ label: "Xóa tài khoản", path: "/settings/delete-account", danger: true }],
    },
  ];

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div
        className="sticky top-0 z-10 px-5 pt-12 pb-4"
        style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}
      >
        <h1 className="font-bold text-lg" style={{ color: "#000000" }}>Cài đặt</h1>
      </div>

      <div className="container-fluid px-3 pb-32 pt-4" style={{ maxWidth: "900px", margin: "0 auto" }}>
        <div className="row g-3">
          <div className="col-12">
            <div
              className="rounded-2xl p-5 flex items-center gap-4"
              style={{ background: "linear-gradient(135deg, #FF9494 0%, #F1D1D3 100%)", boxShadow: "0 4px 16px rgba(255,148,148,0.25)" }}
            >
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold flex-shrink-0" style={{ background: "rgba(255,255,255,0.30)" }}>
                {initials}
              </div>
              <div className="flex-1">
                <p className="font-bold text-lg" style={{ color: "#000000" }}>{user?.full_name ?? "Tải..."}</p>
                <p className="text-sm" style={{ color: "rgba(0,0,0,0.55)" }}>{user?.email ?? ""}</p>
                <div className="inline-flex items-center gap-1.5 mt-1.5">
                  <div className="inline-flex items-center px-2.5 py-1 rounded-full" style={{ background: "rgba(255,255,255,0.40)" }}>
                    <span className="text-xs font-semibold" style={{ color: "#000" }}>
                      {user?.is_admin || user?.plan_type === "admin"
                        ? "Pro"
                        : user?.plan_type === "pro"
                        ? `Pro · còn ${user?.plan_days_remaining ?? 0} ngày`
                        : `Trial · còn ${user?.plan_days_remaining ?? 0} ngày`}
                    </span>
                  </div>
                  {(user?.is_admin || user?.plan_type === "admin") && (
                    <div className="inline-flex items-center px-2.5 py-1 rounded-full" style={{ background: "rgba(0,0,0,0.15)" }}>
                      <span className="text-xs font-semibold" style={{ color: "#000" }}>Admin</span>
                    </div>
                  )}
                </div>
              </div>
              <Link to="/settings/profile" className="text-xs font-semibold" style={{ color: "rgba(0,0,0,0.55)" }}>
                Hồ sơ
              </Link>
            </div>
          </div>

          {settingsSections.map((section) => (
            <div key={section.title} className="col-12 col-md-6">
              <p className="text-xs font-semibold uppercase tracking-wide mb-2 px-1" style={{ color: "rgba(0,0,0,0.40)" }}>
                {section.title}
              </p>
              <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
                {section.items.map((item, index) => (
                  <Link
                    key={index}
                    to={item.path}
                    className="flex items-center gap-3 px-4 py-3.5 transition-all active:bg-gray-50"
                    style={{ borderBottom: index < section.items.length - 1 ? "1px solid rgba(0,0,0,0.05)" : "none" }}
                  >
                    <p className="flex-1 font-medium text-sm" style={{ color: item.danger ? "#ef4444" : "#000000" }}>{item.label}</p>
                  </Link>
                ))}
              </div>
            </div>
          ))}

          <div className="col-12">
            <button
              onClick={() => {
                if (confirm("Bạn có chắc muốn đăng xuất không?")) {
                  logout();
                  navigate("/");
                }
              }}
              className="w-full rounded-2xl p-4 flex items-center justify-between"
              style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
            >
              <p className="font-medium text-sm" style={{ color: "#000000" }}>Đăng xuất</p>
              <span className="text-xs font-semibold" style={{ color: "rgba(0,0,0,0.30)" }}>Thoát</span>
            </button>
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}
