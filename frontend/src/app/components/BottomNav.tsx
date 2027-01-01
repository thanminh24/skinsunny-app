import { Link, useLocation } from "react-router";
import { useState } from "react";
import { Camera, Grid2X2, Home, Menu, Package, Settings, X } from "lucide-react";

const navTabs = [
  { label: "Hôm nay", to: "/home", icon: Home },
  { label: "Nhật ký", to: "/history", icon: Grid2X2 },
  { label: "Chụp ảnh", to: "/capture", icon: Camera },
  { label: "Sản phẩm", to: "/product-analysis", icon: Package },
  { label: "Cài đặt", to: "/settings", icon: Settings },
];

const navRoutes = [...navTabs.map((tab) => tab.to)];
const productsPrefix = ["/products/", "/product-analysis"];

export function BottomNav() {
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const showNav =
    navRoutes.includes(location.pathname) ||
    productsPrefix.some((prefix) => location.pathname.startsWith(prefix));

  if (!showNav) return null;

  const isActive = (to: string) => {
    if (to === "/product-analysis") {
      return location.pathname === "/product-analysis" || location.pathname.startsWith("/products/");
    }
    return location.pathname === to;
  };

  return (
    <>
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 px-3 pb-4">
        <nav
          className="mx-auto grid grid-cols-5 gap-1 rounded-[28px] px-2 py-2 shadow-xl"
          style={{
            maxWidth: 520,
            background: "rgba(255,255,255,0.90)",
            border: "1px solid rgba(255,148,148,0.28)",
            backdropFilter: "blur(22px)",
          }}
        >
          {navTabs.map((tab) => {
            const active = isActive(tab.to);
            const Icon = tab.icon;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className="min-w-0 rounded-2xl px-1.5 py-2 flex flex-col items-center justify-center gap-1 transition-all active:scale-95"
                style={{
                  background: active ? "#FF9494" : "transparent",
                  color: active ? "#000000" : "rgba(0,0,0,0.58)",
                }}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                <span className="text-[11px] font-semibold leading-none truncate max-w-full">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="md:hidden h-[92px]" />

      <button
        onClick={() => setMenuOpen(true)}
        className="hidden md:flex fixed top-4 right-4 z-50 items-center justify-center rounded-full w-11 h-11 shadow-lg transition-all duration-200 hover:scale-105"
        style={{
          background: "rgba(255,255,255,0.95)",
          border: "1px solid rgba(0,0,0,0.08)",
          backdropFilter: "blur(12px)",
        }}
        aria-label="Mở menu"
      >
        <Menu className="w-5 h-5" style={{ color: "#000000" }} />
      </button>

      {menuOpen && (
        <div
          className="hidden md:flex fixed inset-0 z-50"
          style={{ background: "rgba(0,0,0,0.40)" }}
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="ml-auto h-full flex flex-col pt-6 pb-10 px-6 shadow-2xl w-full max-w-[340px]"
            style={{ background: "#FFFFFF", borderLeft: "1px solid rgba(0,0,0,0.06)" }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-8">
              <p className="font-bold" style={{ color: "#000000", fontSize: "1.1rem" }}>SkinSunny</p>
              <button
                onClick={() => setMenuOpen(false)}
                className="rounded-full w-9 h-9 flex items-center justify-center transition-colors hover:bg-gray-100"
                aria-label="Đóng menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 flex-1">
              {navTabs.map((tab) => {
                const active = isActive(tab.to);
                const Icon = tab.icon;
                return (
                  <Link
                    key={tab.to}
                    to={tab.to}
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-3 rounded-2xl px-4 py-3 transition-all duration-200"
                    style={{
                      background: active ? "#FFF4F2" : "transparent",
                      border: active ? "1.5px solid #F1D1D3" : "1.5px solid transparent",
                    }}
                  >
                    <Icon className="w-5 h-5 flex-shrink-0" style={{ color: active ? "#FF9494" : "rgba(0,0,0,0.50)" }} />
                    <span className="font-medium" style={{ color: active ? "#000000" : "rgba(0,0,0,0.65)" }}>
                      {tab.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function HomeButton() {
  return (
    <Link
      to="/home"
      className="inline-flex items-center justify-center rounded-full w-10 h-10 transition-all active:scale-90"
      style={{ background: "#FFF4F2", border: "1.5px solid #F1D1D3", color: "#000000" }}
      aria-label="Về trang chủ"
    >
      <Home className="w-4 h-4" />
    </Link>
  );
}
