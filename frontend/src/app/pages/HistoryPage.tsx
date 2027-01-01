import { useState, useMemo } from "react";
import { Link, useNavigate, useLocation } from "react-router";
import { Plus, ChevronRight, TrendingUp, TrendingDown, Lock } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { BottomNav, HomeButton } from "../components/BottomNav";
import { useApi } from "../../lib/use-api";
import type { ChartPointResponse, HistoryTimelineEntry, CaptureResponse, UserResponse } from "../../lib/api-types";
type TabType = "timeline" | "weekly" | "daily";

const MOTIVATIONAL_QUOTES = [
  "Da đẹp không đến trong một ngày, nhưng mỗi ngày chăm sóc là một bước tiến.",
  "Kiên trì là bí quyết của làn da khỏe mạnh. Tiếp tục duy trì thói quen nhé!",
  "Chụp ảnh mỗi ngày giúp bạn thấy rõ sự thay đổi — dù nhỏ hay lớn đều có giá trị.",
  "Làn da phản ánh sức khỏe bên trong. Uống đủ nước và ngủ đủ giấc nhé!",
  "Hành trình ngàn dặm bắt đầu từ một bước. Bạn đang đi đúng hướng rồi!",
  "Chăm sóc da đều đặn quan trọng hơn sản phẩm đắt tiền. Bạn đang làm rất tốt!",
  "Mỗi ngày là cơ hội mới để da bạn tốt hơn. Đừng bỏ lỡ nhé!",
  "Tiến trình da không phải đường thẳng — có lên có xuống. Cứ kiên trì đi!",
  "SPF mỗi ngày, dù nắng hay không — đó là đầu tư tốt nhất cho làn da tương lai.",
  "Tự hào về từng cải thiện nhỏ. Mỗi điểm số tăng là công sức của bạn!",
];

export function HistoryPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState<TabType>((location.state as { tab?: TabType } | null)?.tab ?? "timeline");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState(0);
  const [period, setPeriod] = useState<7 | 14 | 30>(30);

  const motivationalQuote = useMemo(
    () => MOTIVATIONAL_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_QUOTES.length)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // All hooks must be called unconditionally — before any conditional return
  const { data: timeline } = useApi<HistoryTimelineEntry[]>("/history/timeline");
  const { data: chartData } = useApi<ChartPointResponse[]>(`/history/chart?days=${period}`);
  const { data: allCaptures } = useApi<CaptureResponse[]>("/captures");
  const { data: currentUser } = useApi<UserResponse>("/users/me");

  const isPro = currentUser?.plan_type === "pro" || currentUser?.plan_type === "admin";

  const timelineMap = useMemo(() => {
    const map = new Map<string, HistoryTimelineEntry>();
    for (const entry of (timeline ?? [])) { map.set(entry.capture_id, entry); }
    return map;
  }, [timeline]);

  const todayCaptures = useMemo(() => {
    const now = new Date();
    const todayStr = now.toDateString();
    const analyzed = (allCaptures ?? []).filter(c => c.is_analyzed && !c.quality_rejected);
    const todayList = analyzed.filter(c => new Date(c.captured_at).toDateString() === todayStr);
    const getSlot = (h: number) => h >= 5 && h < 11 ? "morning" : h >= 11 && h < 13 ? "noon" : h >= 13 && h < 18 ? "afternoon" : "evening";
    const bySlot: Record<string, CaptureResponse | undefined> = {};
    for (const cap of todayList) {
      const slot = getSlot(new Date(cap.captured_at).getHours());
      if (!bySlot[slot]) bySlot[slot] = cap;
    }
    return bySlot;
  }, [allCaptures]);

  const entries = timeline ?? [];
  const currentEntry = entries[currentIndex];

  const handleSwipeLeft = () => {
    if (currentIndex < entries.length - 1) {
      setDirection(1);
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handleSwipeRight = () => {
    if (currentIndex > 0) {
      setDirection(-1);
      setCurrentIndex(currentIndex - 1);
    }
  };

  const formatDatetime = (dateStr: string) => {
    const d = new Date(dateStr);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  // Latest data point for weekly tab

  const progressChartData = (chartData ?? []).map(point => ({
    date: new Date(point.recorded_at).toLocaleDateString("vi-VN", { day: "numeric", month: "short" }),
    score: point.overall_score,
    acne: point.acne_score,
    texture: point.texture_score,
    oiliness: point.oiliness,
    redness: point.redness,
  }));

  const variants = {
    enter: (d: number) => ({ x: d > 0 ? 280 : -280, opacity: 0 }),
    center: { x: 0, opacity: 1 },
    exit: (d: number) => ({ x: d > 0 ? -280 : 280, opacity: 0 }),
  };

  const tabs: { id: TabType; label: string; proOnly?: boolean }[] = [
    { id: "timeline", label: "Mốc thời gian" },
    { id: "weekly", label: "Tiến trình" },
    { id: "daily", label: "So sánh trong ngày", proOnly: true },
  ];

  return (
    <div
      className="min-h-screen"
      style={{ background: "#FFF4F2" }}
    >
      {/* Header */}
      <div
        className="sticky top-0 z-40 px-5 md:px-8 pt-12 pb-3"
        style={{ background: "rgba(255,244,242,0.96)", backdropFilter: "blur(20px)" }}
      >
        <div className="flex items-center justify-between mb-3">
          <h1 className="font-bold text-lg" style={{ color: "#000000" }}>Nhật ký da</h1>
          <HomeButton />
        </div>
        {/* Tab switcher - scrollable */}
        <div
          className="flex gap-2 overflow-x-auto pb-3 scrollbar-hide"
          style={{ borderBottom: "1px solid rgba(0,0,0,0.06)", scrollbarWidth: "none" }}
        >
          {tabs.map((tab) => {
            const locked = tab.proOnly && !isPro;
            return (
              <button
                key={tab.id}
                onClick={() => { if (!locked) setActiveTab(tab.id); }}
                className="px-4 py-2 rounded-full text-sm font-semibold transition-all duration-200 flex-shrink-0 flex items-center gap-1.5"
                style={{
                  background: activeTab === tab.id ? "#FF9494" : "#FFFFFF",
                  color: activeTab === tab.id ? "#000000" : "rgba(0,0,0,0.45)",
                  border: activeTab === tab.id ? "none" : "1.5px solid rgba(0,0,0,0.10)",
                }}
              >
                {locked && <Lock className="w-3 h-3" />}
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* ── TAB: Mốc thời gian ── */}
      {activeTab === "timeline" && (
        <div className="container-fluid px-3 pb-32 max-w-[1000px] mx-auto">
          {/* Date + label */}
          {currentEntry && (
            <div className="flex items-center justify-between py-4">
              <div>
                <p className="font-semibold" style={{ color: "#000000" }}>
                  {formatDatetime(currentEntry.captured_at)}
                </p>
                <p className="text-sm mt-0.5" style={{ color: "rgba(0,0,0,0.45)" }}>
                  Bắt đầu chu trình
                </p>
              </div>
              <button style={{ color: "rgba(0,0,0,0.30)" }}>
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          )}

          {/* Swipeable Photo */}
          <div
            className="relative overflow-hidden rounded-2xl"
            style={{ background: "#F1D1D3" }}
          >
            <AnimatePresence initial={false} custom={direction} mode="wait">
              <motion.div
                key={currentIndex}
                custom={direction}
                variants={variants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ x: { type: "spring", stiffness: 320, damping: 32 }, opacity: { duration: 0.18 } }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.15}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60) handleSwipeLeft();
                  else if (info.offset.x > 60) handleSwipeRight();
                }}
                style={{ cursor: "grab" }}
              >
                {currentEntry?.thumbnail_url ? (
                  <img
                    src={currentEntry.thumbnail_url}
                    alt={`Da ngày ${currentEntry.captured_at}`}
                    className="w-full object-cover"
                    style={{
                      height: "420px",
                      borderRadius: "1rem",
                      userSelect: "none",
                      pointerEvents: "none",
                    }}
                    draggable={false}
                  />
                ) : entries.length === 0 ? (
                  <div className="w-full flex flex-col items-center justify-center gap-3 text-center px-6" style={{ height: "420px", background: "#F1D1D3", borderRadius: "1rem" }}>
                    <span style={{ fontSize: 40 }}>📸</span>
                    <p className="font-semibold text-base" style={{ color: "rgba(0,0,0,0.65)" }}>Bạn chưa có ảnh nào</p>
                    <p className="text-sm leading-relaxed" style={{ color: "rgba(0,0,0,0.45)" }}>Bạn phải có ảnh để có thể dùng được tính năng này</p>
                  </div>
                ) : (
                  <div className="w-full flex items-center justify-center" style={{ height: "420px", background: "#F1D1D3", borderRadius: "1rem" }}>
                    <span style={{ fontSize: 32 }}>📷</span>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>

            {/* Score badge */}
            <div
              className="absolute top-3 right-3 px-3 py-1.5 rounded-full"
              style={{ background: "rgba(255,255,255,0.90)", backdropFilter: "blur(8px)" }}
            >
              <span className="text-sm font-bold" style={{ color: "#FF9494" }}>
                {currentEntry?.overall_score ?? 0}/100
              </span>
            </div>
          </div>

          {/* Dot indicators */}
          <div className="flex justify-center gap-1.5 mt-4">
            {entries.map((_, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setDirection(idx > currentIndex ? 1 : -1);
                  setCurrentIndex(idx);
                }}
                className="rounded-full transition-all duration-200"
                style={{
                  height: "6px",
                  width: idx === currentIndex ? "24px" : "6px",
                  background: idx === currentIndex ? "#FF9494" : "#F1D1D3",
                }}
              />
            ))}
          </div>

          {/* CHỈ SỐ DA TRONG NGÀY card */}
          <div
            className="mt-5 rounded-2xl p-4"
            style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}
          >
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "rgba(0,0,0,0.40)" }}>
                CHỈ SỐ DA TRONG NGÀY
              </p>
              {currentEntry && (
                <span className="text-sm font-bold" style={{ color: "#FF9494" }}>
                  {currentEntry.overall_score}/100
                </span>
              )}
            </div>
            <div className="space-y-2.5">
              {[
                { label: "Mụn", value: currentEntry?.acne_score ?? 0 },
                { label: "Dầu", value: currentEntry?.oiliness ?? 0 },
                { label: "Kết cấu", value: currentEntry?.texture_score ?? 0 },
                { label: "Đỏ da", value: currentEntry?.redness ?? 0 },
              ].map(({ label, value }) => (
                <div key={label} className="flex items-center gap-3">
                  <span className="text-xs w-14 flex-shrink-0" style={{ color: "rgba(0,0,0,0.55)" }}>{label}</span>
                  <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: "#F1D1D3" }}>
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${value}%`, background: "#FF9494" }}
                    />
                  </div>
                  <span className="text-xs w-7 text-right font-medium" style={{ color: "#000000" }}>{value}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Notes */}
          {currentEntry?.notes && (
            <div
              className="mt-3 rounded-2xl p-4"
              style={{ background: "#FFFFFF", border: "1px solid rgba(0,0,0,0.06)" }}
            >
              <p className="text-xs font-semibold mb-1.5" style={{ color: "rgba(0,0,0,0.40)" }}>
                Ghi chú
              </p>
              <p className="text-sm" style={{ color: "rgba(0,0,0,0.70)" }}>
                {currentEntry.notes}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ── TAB: Tiến trình ── */}
      {activeTab === "weekly" && (
        <div className="container-fluid px-3 pb-32 pt-4 max-w-[1000px] mx-auto">
          {/* Period selector */}
          <div className="flex gap-2 mb-4">
            {[7, 14, 30].map((d) => (
              <button key={d} onClick={() => setPeriod(d as 7|14|30)}
                className="px-3 py-1 rounded-full text-xs font-semibold"
                style={{
                  background: period === d ? "#FF9494" : "#FFFFFF",
                  color: period === d ? "#000" : "rgba(0,0,0,0.45)",
                  border: period === d ? "none" : "1px solid rgba(0,0,0,0.10)"
                }}>
                {d} ngày
              </button>
            ))}
          </div>

          {/* Full comparison view */}
          {(() => {
            const firstPoint = progressChartData[0];
            const latestPoint = progressChartData[progressChartData.length - 1];
            const hasData = progressChartData.length >= 2;
            const scoreDelta = hasData ? Math.round(latestPoint.score - firstPoint.score) : 0;

            const cutoff = new Date();
            cutoff.setDate(cutoff.getDate() - period);
            const periodEntries = entries.filter(e => new Date(e.captured_at) >= cutoff);
            const newestEntry = periodEntries[0] ?? entries[0];
            const oldestEntry = periodEntries[periodEntries.length - 1] ?? entries[entries.length - 1];

            const metricRows = [
              { label: "Điểm tổng", first: firstPoint?.score ?? 0, latest: latestPoint?.score ?? 0, higherBetter: true },
              { label: "Mụn", first: firstPoint?.acne ?? 0, latest: latestPoint?.acne ?? 0, higherBetter: true },
              { label: "Dầu nhờn", first: firstPoint?.oiliness ?? 0, latest: latestPoint?.oiliness ?? 0, higherBetter: false },
              { label: "Đỏ da", first: firstPoint?.redness ?? 0, latest: latestPoint?.redness ?? 0, higherBetter: false },
              { label: "Kết cấu", first: firstPoint?.texture ?? 0, latest: latestPoint?.texture ?? 0, higherBetter: true },
            ];

            return (
              <div className="row g-3">
                <div className="col-12 col-md-5">
                  {/* Score change */}
                  <div className="rounded-2xl p-5 text-center mb-3" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
                    <p className="text-xs font-semibold uppercase tracking-wide mb-2" style={{ color: "rgba(0,0,0,0.40)" }}>
                      Thay đổi trong {period} ngày
                    </p>
                    {!hasData ? (
                      <div className="py-2">
                        <p className="text-2xl mb-2">📅</p>
                        <p className="text-sm font-semibold mb-1" style={{ color: "#000" }}>Cần ít nhất 2 ngày</p>
                        <p className="text-xs leading-relaxed" style={{ color: "rgba(0,0,0,0.50)" }}>
                          Chụp ảnh mỗi ngày để so sánh tiến trình. Hôm nay là ngày {progressChartData.length > 0 ? "đầu tiên" : "bắt đầu"} — hẹn gặp lại ngày mai!
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-center gap-3 mb-2">
                          {scoreDelta >= 0
                            ? <TrendingUp className="w-6 h-6" style={{ color: "#FF9494" }} />
                            : <TrendingDown className="w-6 h-6" style={{ color: "rgba(0,0,0,0.45)" }} />
                          }
                          <span className="text-4xl font-bold" style={{ color: scoreDelta >= 0 ? "#FF9494" : "#000" }}>
                            {scoreDelta >= 0 ? "+" : ""}{scoreDelta}
                          </span>
                        </div>
                        <span className="text-xs px-3 py-1 rounded-full font-semibold"
                          style={{ background: scoreDelta > 0 ? "#FF9494" : "#F1D1D3", color: "#000" }}>
                          {scoreDelta > 0 ? "Cải thiện 🎉" : scoreDelta === 0 ? "Ổn định" : "Cần chú ý"}
                        </span>
                      </>
                    )}
                  </div>

                  {/* Photo comparison */}
                  {(newestEntry || oldestEntry) && (
                    <div className="rounded-2xl overflow-hidden mb-3" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
                      <div className="p-4 pb-0">
                        <p className="font-semibold text-sm mb-3" style={{ color: "#000" }}>So sánh ảnh</p>
                      </div>
                      <div className="grid grid-cols-2 gap-3 p-4">
                        {[
                          { label: `${period} ngày trước`, entry: oldestEntry, color: "rgba(0,0,0,0.45)" },
                          { label: "Hôm nay", entry: newestEntry, color: "#FF9494" },
                        ].map((item) => (
                          <div key={item.label}>
                            <p className="text-xs font-semibold text-center mb-2" style={{ color: item.color }}>{item.label}</p>
                            <div className="aspect-[3/4] rounded-2xl overflow-hidden" style={{ background: "#F1D1D3" }}>
                              {item.entry?.thumbnail_url ? (
                                <img src={item.entry.thumbnail_url} alt={item.label} className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-2xl">📷</div>
                              )}
                            </div>
                            <div className="mt-2 rounded-xl p-2 text-center" style={{ background: "#FFF4F2" }}>
                              <span className="text-sm font-bold" style={{ color: item.color }}>
                                {item.entry?.overall_score ?? 0}
                              </span>
                              <span className="text-xs" style={{ color: "rgba(0,0,0,0.40)" }}>/100</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="col-12 col-md-7">
                  {/* Detailed metrics */}
                  {hasData && (
                    <div className="rounded-2xl overflow-hidden mb-3" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
                      <div className="px-5 py-4" style={{ borderBottom: "1px solid rgba(0,0,0,0.06)" }}>
                        <p className="font-semibold text-sm" style={{ color: "#000" }}>Chỉ số chi tiết</p>
                      </div>
                      <div>
                        {metricRows.map((row) => {
                          const diff = row.latest - row.first;
                          const improved = row.higherBetter ? diff > 0 : diff < 0;
                          return (
                            <div key={row.label} className="px-5 py-3" style={{ borderBottom: "1px solid rgba(0,0,0,0.04)" }}>
                              <div className="flex items-center justify-between mb-2">
                                <p className="text-sm font-medium" style={{ color: "#000" }}>{row.label}</p>
                                <div className="flex items-center gap-1.5">
                                  {diff !== 0 && (improved
                                    ? <TrendingUp className="w-3.5 h-3.5" style={{ color: "#FF9494" }} />
                                    : <TrendingDown className="w-3.5 h-3.5" style={{ color: "rgba(0,0,0,0.35)" }} />
                                  )}
                                  <span className="text-xs font-bold"
                                    style={{ color: improved ? "#FF9494" : diff === 0 ? "rgba(0,0,0,0.40)" : "rgba(0,0,0,0.60)" }}>
                                    {diff > 0 ? "+" : ""}{diff}
                                  </span>
                                </div>
                              </div>
                              <div className="grid grid-cols-2 gap-3">
                                <div>
                                  <div className="h-2 rounded-full overflow-hidden" style={{ background: "#F1D1D3" }}>
                                    <div className="h-full rounded-full" style={{ width: `${row.first}%`, background: "rgba(0,0,0,0.20)" }} />
                                  </div>
                                  <p className="text-xs mt-1" style={{ color: "rgba(0,0,0,0.40)" }}>Trước: {row.first}</p>
                                </div>
                                <div>
                                  <div className="h-2 rounded-full overflow-hidden" style={{ background: "#F1D1D3" }}>
                                    <div className="h-full rounded-full" style={{ width: `${row.latest}%`, background: "#FF9494" }} />
                                  </div>
                                  <p className="text-xs mt-1" style={{ color: "#FF9494" }}>Sau: {row.latest}</p>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Motivational quote */}
                  <div className="rounded-2xl p-4" style={{ background: "#FFF4F2", border: "1px solid rgba(0,0,0,0.08)" }}>
                    <div className="flex items-start gap-3">
                      <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "#FF9494" }}>
                        <span className="text-sm">✨</span>
                      </div>
                      <div>
                        <p className="font-semibold text-sm mb-1" style={{ color: "#000000" }}>Động lực hôm nay</p>
                        <p className="text-sm italic" style={{ color: "rgba(0,0,0,0.65)" }}>
                          "{motivationalQuote}"
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* FAB - Add photo */}
      <Link to="/capture">
        <button
          className="fixed bottom-24 right-5 w-14 h-14 rounded-full flex items-center justify-center shadow-xl transition-all duration-200 active:scale-90 z-40"
          style={{ background: "#000000" }}
        >
          <Plus className="w-6 h-6" style={{ color: "#FFFFFF" }} />
        </button>
      </Link>

      {/* ── TAB: So sánh trong ngày ── */}
      {activeTab === "daily" && (
        <div className="container-fluid px-3 pb-32 max-w-[1000px] mx-auto pt-4">
          {!isPro ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="w-16 h-16 rounded-full flex items-center justify-center mb-4" style={{ background: "#F1D1D3" }}>
                <Lock className="w-8 h-8" style={{ color: "#FF9494" }} />
              </div>
              <p className="font-bold text-lg mb-2" style={{ color: "#000" }}>Tính năng Pro</p>
              <p className="text-sm mb-6 px-6" style={{ color: "rgba(0,0,0,0.55)" }}>
                So sánh da trong ngày chỉ dành cho thành viên Pro. Nâng cấp để xem ảnh chụp theo từng buổi trong ngày.
              </p>
              <button
                onClick={() => navigate("/subscription")}
                className="px-8 py-3 rounded-full font-bold text-sm"
                style={{ background: "#000000", color: "#FFFFFF" }}
              >
                Nâng cấp Pro
              </button>
            </div>
          ) : (
            <div className="row g-3">
              {/* Date header */}
              <div className="col-12">
                <p className="text-xs font-semibold uppercase tracking-wide" style={{ color: "rgba(0,0,0,0.40)" }}>
                  {new Date().toLocaleDateString("vi-VN", { weekday: "long", day: "2-digit", month: "2-digit", year: "numeric" })}
                </p>
              </div>

              {/* 4 time-slot cards — vertical photo style like Tiến trình */}
              {([
                { slot: "morning",   label: "Buổi sáng", emoji: "🌅", range: "5h – 11h" },
                { slot: "noon",      label: "Buổi trưa",  emoji: "☀️", range: "11h – 13h" },
                { slot: "afternoon", label: "Buổi chiều", emoji: "🌤", range: "13h – 18h" },
                { slot: "evening",   label: "Buổi tối",   emoji: "🌙", range: "18h – 5h" },
              ] as const).map(({ slot, label, emoji, range }) => {
                const cap = todayCaptures[slot];
                const score = cap ? (timelineMap.get(cap.id)?.overall_score ?? null) : null;
                return (
                  <div key={slot} className="col-6 col-md-3">
                    <div className="rounded-2xl overflow-hidden" style={{ background: "#FFFFFF", boxShadow: "0 2px 8px rgba(0,0,0,0.06)" }}>
                      {/* Vertical photo */}
                      <div className="aspect-[3/4] overflow-hidden" style={{ background: "#F1D1D3" }}>
                        {cap ? (
                          <img
                            src={cap.thumbnail_url || cap.image_url}
                            alt={label}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-1">
                            <span className="text-3xl">{emoji}</span>
                            <span className="text-[10px] font-medium" style={{ color: "rgba(0,0,0,0.35)" }}>Chưa chụp</span>
                          </div>
                        )}
                      </div>

                      {/* Info below photo */}
                      <div className="p-3 text-center">
                        <p className="font-bold text-sm mb-0.5" style={{ color: "#000" }}>{label}</p>
                        <p className="text-[10px] mb-2" style={{ color: "rgba(0,0,0,0.40)" }}>{range}</p>
                        <div className="rounded-xl py-1.5 px-2" style={{ background: "#FFF4F2" }}>
                          {score !== null ? (
                            <>
                              <span className="text-xl font-black" style={{ color: "#FF9494" }}>{score}</span>
                              <span className="text-xs ml-0.5" style={{ color: "rgba(0,0,0,0.35)" }}>/100</span>
                            </>
                          ) : (
                            <span className="text-sm font-medium" style={{ color: "rgba(0,0,0,0.25)" }}>—</span>
                          )}
                        </div>
                        {cap && (
                          <p className="text-[10px] mt-1.5" style={{ color: "rgba(0,0,0,0.40)" }}>
                            {new Date(cap.captured_at).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Tip card */}
              <div className="col-12">
                <div className="rounded-2xl p-4" style={{ background: "#FFF4F2", border: "1px solid rgba(0,0,0,0.08)" }}>
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0" style={{ background: "#FF9494" }}>
                      <span className="text-sm">💡</span>
                    </div>
                    <div>
                      <p className="font-semibold text-sm mb-1" style={{ color: "#000000" }}>Mẹo hôm nay</p>
                      <p className="text-sm" style={{ color: "rgba(0,0,0,0.65)" }}>
                        Chụp ảnh đủ 4 buổi trong ngày giúp AI theo dõi biến động da chính xác hơn và đưa ra gợi ý phù hợp theo từng thời điểm.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <BottomNav />
    </div>
  );
}