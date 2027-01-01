import { useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, Calendar, TrendingUp, TrendingDown, Minus, AlertCircle } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import { Progress } from "../components/ui/progress";
import { useApi } from "../../lib/use-api";
import type { ChartPointResponse } from "../../lib/api-types";
import logoImage from "figma:asset/780248e0cae17c661babfbbb5b0b8968d10bd3c4.png";

type TimeRange = "7" | "30" | "custom";

export function ComparisonAdvancedPage() {
  const [timeRange, setTimeRange] = useState<TimeRange>("7");
  const [customStartDay, setCustomStartDay] = useState<number>(4);
  const [customEndDay, setCustomEndDay] = useState<number>(11);

  const period = timeRange === "30" ? "30d" : "7d";
  const { data: chartPoints } = useApi<ChartPointResponse[]>(`/history/chart?period=${period}`, [period]);

  const getComparisonData = () => {
    const points = chartPoints ?? [];
    if (points.length < 2) return { startData: null, endData: null };

    let startIdx = 0;
    let endIdx = Math.min(points.length - 1, timeRange === "7" ? 1 : timeRange === "30" ? 4 : Math.floor(Math.abs(customEndDay - customStartDay) / 7));

    if (timeRange === "custom") {
      startIdx = Math.min(Math.floor(customStartDay / 7), points.length - 1);
      endIdx = Math.min(Math.floor(customEndDay / 7), points.length - 1);
    }

    return { startData: points[startIdx], endData: points[endIdx] };
  };

  const { startData, endData } = getComparisonData();

  const calculateChange = (current: number, previous: number) => current - previous;

  const getChangeIcon = (change: number) => {
    if (change > 0) return <TrendingUp className="w-5 h-5 text-green-600" />;
    if (change < 0) return <TrendingDown className="w-5 h-5 text-red-600" />;
    return <Minus className="w-5 h-5 text-gray-400" />;
  };

  const getChangeColor = (change: number, isImprovement: boolean = true) => {
    if (isImprovement) {
      return change > 0 ? "text-green-600" : change < 0 ? "text-red-600" : "text-gray-600";
    } else {
      return change < 0 ? "text-green-600" : change > 0 ? "text-red-600" : "text-gray-600";
    }
  };

  const startScore = startData?.overall_score ?? 0;
  const endScore = endData?.overall_score ?? 0;
  const scoreChange = calculateChange(startScore, endScore);
  const acneChange = calculateChange(startData?.acne_score ?? 0, endData?.acne_score ?? 0);
  const textureChange = calculateChange(startData?.texture_score ?? 0, endData?.texture_score ?? 0);
  const oilinessChange = calculateChange(startData?.oiliness ?? 0, endData?.oiliness ?? 0);
  const rednessChange = calculateChange(startData?.redness ?? 0, endData?.redness ?? 0);

  const getDaysDifference = () => {
    if (timeRange === "7") return 7;
    if (timeRange === "30") return 30;
    return Math.abs(customEndDay - customStartDay);
  };

  const generateAIInsights = () => {
    const insights: string[] = [];

    if (scoreChange > 5) {
      insights.push("🎉 Điểm sức khỏe da cải thiện rõ rệt! Liệu trình đang rất hiệu quả.");
    } else if (scoreChange < -5) {
      insights.push("⚠️ Điểm sức khỏe da giảm. Cân nhắc điều chỉnh liệu trình.");
    }

    if (acneChange < -10) {
      insights.push("✅ Tình trạng mụn giảm đáng kể. Tiếp tục duy trì!");
    } else if (acneChange > 10) {
      insights.push("❌ Mụn tăng. Có thể do purging hoặc sản phẩm không phù hợp.");
    }

    if (textureChange < -5) {
      insights.push("✅ Kết cấu da mịn màng hơn!");
    }

    if (oilinessChange < -10) {
      insights.push("✅ Da cân bằng dầu tốt hơn.");
    } else if (oilinessChange > 10) {
      insights.push("💧 Da tiết dầu nhiều hơn. Cân nhắc điều chỉnh sản phẩm dưỡng ẩm.");
    }

    if (rednessChange < -10) {
      insights.push("✅ Tình trạng đỏ da giảm. Rào da đang được phục hồi.");
    }

    if (insights.length === 0) {
      insights.push("📊 Da ổn định. Tiếp tục theo dõi để đánh giá xu hướng dài hạn.");
    }

    return insights;
  };

  const aiInsights = generateAIInsights();

  return (
    <div className="min-h-screen pb-24" style={{ background: "#FFF4F2" }}>
      {/* Header */}
      <div className="sticky top-0 z-10 border-b shadow-lg" style={{ background: "rgba(255,255,255,0.84)", backdropFilter: "blur(22px)", borderColor: "rgba(0,0,0,0.06)" }}>
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/analysis">
            <Button variant="ghost" size="icon" className="hover:bg-white/20 text-gray-950">
              <ArrowLeft className="w-5 h-5" />
            </Button>
          </Link>
          <img src={logoImage} alt="SkinSunny" className="h-10 drop-shadow-md" />
          <div className="w-10" />
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-10 space-y-6 md:space-y-8">
        {/* Title */}
        <div className="rounded-[32px] p-6 md:p-8 shadow-xl" style={{ background: "linear-gradient(135deg, #FFFFFF 0%, #FFF4F2 52%, #F1D1D3 100%)", border: "1px solid rgba(0,0,0,0.06)" }}>
          <h2 className="text-3xl font-bold mb-2 drop-shadow-md">📊 So sánh tiến trình</h2>
          <p className="text-black/60 font-medium text-lg">Phân tích sự thay đổi của da theo thời gian</p>
        </div>

        {/* Time Range Selector */}
        <Card className="p-6 bg-white shadow-lg border border-black/5">
          <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#FF9494]" />
            Chọn khoảng thời gian
          </h3>
          <div className="grid grid-cols-3 gap-3 mb-4">
            <button
              onClick={() => setTimeRange("7")}
              className={`p-4 rounded-2xl border-2 font-semibold transition-all ${
                timeRange === "7"
                  ? "border-[#FF9494] bg-[#FFF4F2] text-[#FF9494]"
                  : "border-gray-200 hover:border-[#FF9494] hover:bg-[#FFF4F2]/50"
              }`}
            >
              <div className="text-2xl font-bold">7</div>
              <div className="text-xs mt-1">Ngày</div>
            </button>
            <button
              onClick={() => setTimeRange("30")}
              className={`p-4 rounded-2xl border-2 font-semibold transition-all ${
                timeRange === "30"
                  ? "border-[#FF9494] bg-[#FFF4F2] text-[#FF9494]"
                  : "border-gray-200 hover:border-[#FF9494] hover:bg-[#FFF4F2]/50"
              }`}
            >
              <div className="text-2xl font-bold">30</div>
              <div className="text-xs mt-1">Ngày</div>
            </button>
            <button
              onClick={() => setTimeRange("custom")}
              className={`p-4 rounded-2xl border-2 font-semibold transition-all ${
                timeRange === "custom"
                  ? "border-[#FF9494] bg-[#FFF4F2] text-[#FF9494]"
                  : "border-gray-200 hover:border-[#FF9494] hover:bg-[#FFF4F2]/50"
              }`}
            >
              <div className="text-lg font-bold">Tùy chỉnh</div>
              <div className="text-xs mt-1">Chọn ngày</div>
            </button>
          </div>

          {/* Custom Date Range */}
          {timeRange === "custom" && (
            <div className="space-y-3 p-4 bg-gray-50 rounded-2xl">
              <div>
                <label className="text-sm font-semibold text-gray-700 mb-2 block">Từ ngày:</label>
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={customStartDay}
                  onChange={(e) => setCustomStartDay(Number(e.target.value))}
                  className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-[#FF9494] focus:outline-none"
                  placeholder="Ví dụ: 4"
                />
              </div>
              <div>
                <label className="text-sm font-semibold text-gray-700 mb-2 block">Đến ngày:</label>
                <input
                  type="number"
                  min="0"
                  max="90"
                  value={customEndDay}
                  onChange={(e) => setCustomEndDay(Number(e.target.value))}
                  className="w-full p-3 border-2 border-gray-200 rounded-lg focus:border-[#FF9494] focus:outline-none"
                  placeholder="Ví dụ: 11"
                />
              </div>
              <div className="text-sm text-gray-600 bg-blue-50 p-3 rounded-lg border border-blue-200">
                <AlertCircle className="w-4 h-4 inline mr-1" />
                So sánh: Ngày {customStartDay} với Ngày {customEndDay} ({Math.abs(customEndDay - customStartDay)} ngày chênh lệch)
              </div>
            </div>
          )}
        </Card>

        {/* Overall Score Comparison */}
        <Card className="p-6 bg-white shadow-lg border border-black/5">
          <h3 className="font-bold text-gray-900 mb-4">Điểm sức khỏe da</h3>
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="text-center p-4 bg-blue-50 rounded-2xl">
              <div className="text-sm text-gray-600 mb-1">
                {timeRange === "custom" ? `Ngày ${customEndDay}` : `${getDaysDifference()} ngày trước`}
              </div>
              <div className="text-4xl font-bold text-blue-600">{endScore}</div>
            </div>
            <div className="text-center p-4 bg-[#FFF4F2] rounded-2xl">
              <div className="text-sm text-gray-600 mb-1">
                {timeRange === "custom" ? `Ngày ${customStartDay}` : "Hôm nay"}
              </div>
              <div className="text-4xl font-bold text-green-600">{startScore}</div>
            </div>
          </div>

          <div className={`flex items-center justify-center gap-3 p-4 rounded-2xl ${
            scoreChange > 0 ? "bg-green-100" : scoreChange < 0 ? "bg-red-100" : "bg-gray-100"
          }`}>
            {getChangeIcon(scoreChange)}
            <span className={`text-2xl font-bold ${getChangeColor(scoreChange)}`}>
              {scoreChange > 0 ? "+" : ""}{scoreChange.toFixed(1)}
            </span>
            <span className="text-gray-700 font-medium">
              {scoreChange > 0 ? "Cải thiện" : scoreChange < 0 ? "Giảm" : "Không đổi"}
            </span>
          </div>
        </Card>

        {/* Detailed Metrics */}
        <Card className="p-6 bg-white shadow-lg border border-black/5">
          <h3 className="font-bold text-gray-900 mb-4">Chi tiết thay đổi</h3>
          <div className="space-y-4">
            {/* Acne */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-gray-700">Mụn</span>
                <div className="flex items-center gap-2">
                  <span className="text-gray-600">{endData?.acne_score ?? 0}%</span>
                  <span className="text-gray-400">→</span>
                  <span className="font-bold text-gray-900">{startData?.acne_score ?? 0}%</span>
                  <span className={`font-bold ${getChangeColor(acneChange, false)}`}>
                    ({acneChange > 0 ? "+" : ""}{acneChange.toFixed(0)}%)
                  </span>
                </div>
              </div>
              <div className="relative h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="absolute h-full bg-pink-400 transition-all duration-500"
                  style={{ width: `${startData?.acne_score ?? 0}%` }}
                />
              </div>
            </div>

            {/* Texture */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-gray-700">Kết cấu</span>
                <div className="flex items-center gap-2">
                  <span className="text-gray-600">{endData?.texture_score ?? 0}%</span>
                  <span className="text-gray-400">→</span>
                  <span className="font-bold text-gray-900">{startData?.texture_score ?? 0}%</span>
                  <span className={`font-bold ${getChangeColor(textureChange, false)}`}>
                    ({textureChange > 0 ? "+" : ""}{textureChange.toFixed(0)}%)
                  </span>
                </div>
              </div>
              <div className="relative h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="absolute h-full bg-purple-400 transition-all duration-500"
                  style={{ width: `${startData?.texture_score ?? 0}%` }}
                />
              </div>
            </div>

            {/* Oiliness */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-gray-700">Dầu</span>
                <div className="flex items-center gap-2">
                  <span className="text-gray-600">{endData?.oiliness ?? 0}%</span>
                  <span className="text-gray-400">→</span>
                  <span className="font-bold text-gray-900">{startData?.oiliness ?? 0}%</span>
                  <span className={`font-bold ${getChangeColor(oilinessChange, false)}`}>
                    ({oilinessChange > 0 ? "+" : ""}{oilinessChange.toFixed(0)}%)
                  </span>
                </div>
              </div>
              <div className="relative h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="absolute h-full bg-blue-400 transition-all duration-500"
                  style={{ width: `${startData?.oiliness ?? 0}%` }}
                />
              </div>
            </div>

            {/* Redness */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-gray-700">Đỏ da</span>
                <div className="flex items-center gap-2">
                  <span className="text-gray-600">{endData?.redness ?? 0}%</span>
                  <span className="text-gray-400">→</span>
                  <span className="font-bold text-gray-900">{startData?.redness ?? 0}%</span>
                  <span className={`font-bold ${getChangeColor(rednessChange, false)}`}>
                    ({rednessChange > 0 ? "+" : ""}{rednessChange.toFixed(0)}%)
                  </span>
                </div>
              </div>
              <div className="relative h-2 bg-gray-200 rounded-full overflow-hidden">
                <div
                  className="absolute h-full bg-orange-400 transition-all duration-500"
                  style={{ width: `${startData?.redness ?? 0}%` }}
                />
              </div>
            </div>
          </div>
        </Card>

        {/* AI Insights */}
        <Card className="p-6 bg-gradient-to-br from-white to-[#FFF4F2] shadow-lg border border-[#F1D1D3]">
          <div className="flex items-start gap-3 mb-4">
            <div className="w-10 h-10 bg-gradient-to-br from-[#FF9494] to-[#F1D1D3] rounded-2xl flex items-center justify-center flex-shrink-0">
              <TrendingUp className="w-5 h-5 text-gray-950" />
            </div>
            <div>
              <h3 className="font-bold text-gray-900 text-lg">Nhận xét tiến trình</h3>
              <p className="text-sm text-gray-600">Dựa trên {getDaysDifference()} ngày dữ liệu</p>
            </div>
          </div>
          <div className="space-y-2">
            {aiInsights.map((insight, idx) => (
              <div key={idx} className="bg-white/60 rounded-lg p-3 border border-purple-100">
                <p className="text-sm text-gray-800">{insight}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-3">
          <Link to="/survey">
            <Button className="w-full h-12 bg-gradient-to-r from-[#FF9494] to-[#F1D1D3] hover:from-[#FF9494] hover:to-[#F1D1D3] text-gray-950 font-semibold rounded-2xl">
              Làm khảo sát AI
            </Button>
          </Link>
          <Link to="/analysis">
            <Button variant="outline" className="w-full h-12 rounded-2xl font-semibold">
              Xem chi tiết
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
