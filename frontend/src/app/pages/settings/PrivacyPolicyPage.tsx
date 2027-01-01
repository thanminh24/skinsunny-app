import { useNavigate } from "react-router";
import { ArrowLeft, Shield } from "lucide-react";

import { PRIVACY_SECTIONS } from "../../constants/tos-privacy-content";

export function PrivacyPolicyPage() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      <div className="sticky top-0 z-10 px-5 pt-12 pb-4 flex items-center justify-between" style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
        <button onClick={() => navigate(-1)} aria-label="Quay lại">
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </button>
        <h1 className="font-bold" style={{ color: "#000000" }}>Chính sách bảo mật</h1>
        <div className="w-9" />
      </div>

      <div className="px-5 py-5 pb-5 space-y-3" style={{ maxWidth: "700px", margin: "0 auto" }}>
        <div className="rounded-2xl p-4 flex items-center gap-3" style={{ background: "linear-gradient(120deg, #FF9494, #F1D1D3)" }}>
          <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: "rgba(255,255,255,0.30)" }}>
            <Shield className="w-5 h-5" style={{ color: "#000" }} />
          </div>
          <div>
            <p className="font-bold" style={{ color: "#000" }}>Chính sách bảo mật</p>
            <p className="text-xs" style={{ color: "rgba(0,0,0,0.60)" }}>Phiên bản 1.0 · Có hiệu lực từ 16/05/2026</p>
          </div>
        </div>

        {PRIVACY_SECTIONS.map((section) => (
          <div key={section.title} className="rounded-2xl p-4" style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.06)", boxShadow: "0 2px 8px rgba(0,0,0,0.04)" }}>
            <p className="font-semibold text-sm mb-1.5" style={{ color: "#C0666A" }}>{section.title}</p>
            <p className="text-sm whitespace-pre-line" style={{ color: "rgba(0,0,0,0.70)" }}>{section.body}</p>
          </div>
        ))}
      </div>

    </div>
  );
}
