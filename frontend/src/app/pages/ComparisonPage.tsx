import { useState } from "react";
import { ArrowLeft, TrendingUp, TrendingDown } from "lucide-react";
import { useNavigate } from "react-router";
import { useApi } from "../../lib/use-api";
import type { CaptureResponse, AnalysisResponse } from "../../lib/api-types";
import { BottomNav } from "../components/BottomNav";

type Range = "7" | "30" | "90";

export function ComparisonPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState<Range>("7");

  const daysMap: Record<Range, number> = { "7": 7, "30": 30, "90": 90 };
  const days = daysMap[range];

  const { data: captures } = useApi<CaptureResponse[]>("/history/timeline", [range]);

  const entries = captures ?? [];
  const today = entries[0];
  const past = entries.find((_, idx) => idx > 0 && idx <= Math.ceil(days / 7)) || entries[entries.length - 1];

  // Fallback: use empty analysis if no data
  const todayAnalysis: Partial<AnalysisResponse> = (today as any)?.analysis ?? { overall_score: 0, acne: 0, oiliness: 0, redness: 0, texture: 0 };
  const pastAnalysis: Partial<AnalysisResponse> = (past as any)?.analysis ?? { overall_score: 0, acne: 0, oiliness: 0, redness: 0, texture: 0 };

  const scoreChange = (todayAnalysis.overall_score ?? 0) - (pastAnalysis.overall_score ?? 0);

  const metricRows = [
    { label: "Điểm tổng", todayVal: todayAnalysis.overall_score ?? 0, pastVal: pastAnalysis.overall_score ?? 0, higher: true },
    { label: "Mụn", todayVal: todayAnalysis.acne_score ?? 0, pastVal: pastAnalysis.acne_score ?? 0, higher: false },
    { label: "Dầu nhờn", todayVal: todayAnalysis.oiliness ?? 0, pastVal: pastAnalysis.oiliness ?? 0, higher: false },
    { label: "Đỏ da", todayVal: todayAnalysis.redness ?? 0, pastVal: pastAnalysis.redness ?? 0, higher: false },
    { label: "Kết cấu", todayVal: todayAnalysis.texture_score ?? 0, pastVal: pastAnalysis.texture_score ?? 0, higher: true },
  ];

  return (
    <div className="min-h-screen" style={{ background: "#FFF4F2" }}>
      {/* Header */}
      <div
        className="sticky top-0 z-10 px-4 md:px-8 pt-10 md:pt-5 pb-4 flex items-center justify-between"
        style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)", borderBottom: "1px solid rgba(0,0,0,0.06)" }}
      >
        <button onClick={() => navigate(-1)}>
          <div className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "#F1D1D3" }}>
            <ArrowLeft className="w-4 h-4" style={{ color: "#000" }} />
          </div>
        </button>
        <h1 className="font-bold" style={{ color: "#000" }}>So sánh tiến trình 📊</h1>
        <div className="w-9" />
      </div>

      <div className="container-fluid px-4 md:px-8 pt-5 md:pt-8 pb-32" style={{ maxWidth: "1180px", margin: "0 auto" }}>
        <div className="row g-4">
          <div className="col-12 col-lg-5">
            {/* Range selector */}
            <div
              className="flex rounded-3xl p-1 mb-3"
              style={{ background: "#FFFFFF", border: "1.5px solid rgba(0,0,0,0.06)" }}
            >
              {(["7", "30", "90"] as Range[]).map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className="flex-1 py-2.5 rounded-2xl font-semibold text-sm transition-all duration-200"
                  style={{
                    background: range === r ? "#FF9494" : "transparent",
                    color: range === r ? "#000" : "rgba(0,0,0,0.45)",
                  }}
                >
                  {r} ngày
                </button>
              ))}
            </div>

            {/* Score change summary */}
            <div
              className="rounded-3xl p-5 text-center"
              style={{ background: scoreChange > 0 ? "#FFF4F2" : "#FFFFFF", border: `2px solid ${scoreChange > 0 ? "#FF9494" : "rgba(0,0,0,0.06)"}` }}
            >
              <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(0,0,0,0.40)" }}>
                Thay đổi trong {days} ngày
              </p>
              <div className="flex items-center justify-center gap-3 mb-1">
                {scoreChange > 0
                  ? <TrendingUp className="w-6 h-6" style={{ color: "#FF9494" }} />
                  : <TrendingDown className="w-6 h-6" style={{ color: "rgba(0,0,0,0.45)" }} />
                }
                <span
                  className="text-4xl font-bold"
                  style={{ color: scoreChange > 0 ? "#FF9494" : "#000" }}
                >
                  {scoreChange > 0 ? "+" : ""}{scoreChange.toFixed(1)}
                </span>
              </div>
              <span
                className="text-xs px-3 py-1 rounded-full font-semibold"
                style={{
                  background: scoreChange > 0 ? "#FF9494" : "#F1D1D3",
                  color: "#000",
                }}
              >
                {scoreChange > 0 ? "Cải thiện 🎉" : scoreChange === 0 ? "Ổn định" : "Cần chú ý"}
              </span>
            </div>

            {/* Photo comparison */}
            <div
              className="rounded-3xl overflow-hidden"
              style={{ background: "#FFFFFF", boxShadow: "0 18px 44px rgba(52,20,24,0.08)" }}
            >
              <div className="p-4 pb-0">
                <p className="font-semibold mb-3" style={{ color: "#000" }}>So sánh ảnh</p>
              </div>
              <div className="grid grid-cols-2 gap-3 p-4">
                {[
                  { label: `${days} ngày trước`, entry: past, color: "rgba(0,0,0,0.45)", img: past?.image_url },
                  { label: "Hôm nay", entry: today, color: "#FF9494", img: today?.image_url },
                ].map((item) => (
                  <div key={item.label}>
                    <p className="text-xs font-semibold text-center mb-2" style={{ color: item.color }}>{item.label}</p>
                    <div className="aspect-[3/4] rounded-3xl overflow-hidden" style={{ background: "#F1D1D3" }}>
                      <img
                        src={item.img}
                        alt={item.label}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div
                      className="mt-2 rounded-2xl p-2 text-center"
                      style={{ background: "#FFF4F2" }}
                    >
                      <span className="text-sm font-bold" style={{ color: item.color }}>
                        {(item.entry as any)?.analysis?.overall_score ?? 0}
                      </span>
                      <span className="text-xs" style={{ color: "rgba(0,0,0,0.40)" }}>/100</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="col-12 col-lg-7">
            {/* Metrics comparison */}
            <div
              className="rounded-3xl overflow-hidden"
              style={{ background: "#FFFFFF", boxShadow: "0 18px 44px rgba(52,20,24,0.08)" }}
            >
              <div className="px-5 py-4" style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
                <p className="font-semibold" style={{ color: "#000" }}>Chỉ số chi tiết</p>
              </div>
              <div className="divide-y" style={{ borderColor: "rgba(0,0,0,0.04)" }}>
                {metricRows.map((row) => {
                  const diff = row.todayVal - row.pastVal;
                  const improved = row.higher ? diff > 0 : diff < 0;
                  return (
                    <div key={row.label} className="px-5 py-3">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-sm font-medium" style={{ color: "#000" }}>{row.label}</p>
                        <div className="flex items-center gap-1.5">
                          {improved
                            ? <TrendingUp className="w-3.5 h-3.5" style={{ color: "#FF9494" }} />
                            : diff !== 0 ? <TrendingDown className="w-3.5 h-3.5" style={{ color: "rgba(0,0,0,0.35)" }} /> : null
                          }
                          <span
                            className="text-xs font-bold"
                            style={{ color: improved ? "#FF9494" : diff === 0 ? "rgba(0,0,0,0.40)" : "rgba(0,0,0,0.60)" }}
                          >
                            {diff > 0 ? "+" : ""}{diff}
                          </span>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="h-2 rounded-full overflow-hidden" style={{ background: "#F1D1D3" }}>
                            <div className="h-full rounded-full" style={{ width: `${row.pastVal}%`, background: "rgba(0,0,0,0.20)" }} />
                          </div>
                          <p className="text-xs mt-1" style={{ color: "rgba(0,0,0,0.40)" }}>Trước: {row.pastVal}</p>
                        </div>
                        <div>
                          <div className="h-2 rounded-full overflow-hidden" style={{ background: "#F1D1D3" }}>
                            <div className="h-full rounded-full" style={{ width: `${row.todayVal}%`, background: "#FF9494" }} />
                          </div>
                          <p className="text-xs mt-1" style={{ color: "#FF9494" }}>Sau: {row.todayVal}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Insights */}
            <div
              className="rounded-3xl p-4"
              style={{ background: "#FFF4F2", border: "1px solid rgba(0,0,0,0.06)" }}
            >
              <p className="font-semibold text-sm mb-3" style={{ color: "#000" }}>💡 Nhận xét</p>
              <div className="space-y-2">
                {scoreChange > 0 ? (
                  <>
                    <div className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: "#FF9494" }} />
                      <p className="text-xs" style={{ color: "rgba(0,0,0,0.65)" }}>
                        Mụn giảm {Math.abs((pastAnalysis.acne_score ?? 0) - (todayAnalysis.acne_score ?? 0))}% — lộ trình đang hiệu quả!
                      </p>
                    </div>
                    <div className="flex items-start gap-2">
                      <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: "#FF9494" }} />
                      <p className="text-xs" style={{ color: "rgba(0,0,0,0.65)" }}>
                        Kết cấu da cải thiện — tiếp tục duy trì thói quen tốt.
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="flex items-start gap-2">
                    <div className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-1.5" style={{ background: "rgba(0,0,0,0.40)" }} />
                    <p className="text-xs" style={{ color: "rgba(0,0,0,0.65)" }}>
                      Tiếp tục lộ trình đều đặn để thấy kết quả rõ hơn sau 4-6 tuần.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <BottomNav />
    </div>
  );
}