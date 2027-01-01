import { useEffect, useState } from "react";
import { apiClient, clearToken } from "../lib/api-client";
import type { UxAnalytics, StatusReport, PaymentRecord } from "../lib/api-types";

// ─── Palette & primitives ─────────────────────────────────────────────────────

const P = {
  bg: "linear-gradient(135deg, #FFF4F2 0%, #FFFFFF 55%, #ffc9c9 100%)",
  card: "rgba(255,255,255,0.93)",
  primary: "#FF9494",
  light: "#FFF4F2",
  mid: "#ffc9c9",
  dark: "#C0666A",
  border: "rgba(0,0,0,0.07)",
  shadow: "0 12px 38px rgba(52,20,24,0.08)",
  text: "#000000",
  muted: "rgba(0,0,0,0.52)",
} as const;

const PIE_COLORS = ["#4D96FF", "#FF6B6B", "#FFD93D", "#6BCB77", "#C77DFF", "#FF9F43"];
const BAR_COLORS = ["#FF9494", "#4D96FF", "#6BCB77", "#FFD93D", "#C77DFF", "#FF6B6B", "#FF9F43", "#00C9A7", "#845EC2", "#FFC75F"];

const Card = ({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) => (
  <div style={{ background: P.card, border: `1px solid ${P.border}`, borderRadius: 24, padding: "20px 24px", boxShadow: P.shadow, ...style }}>
    {children}
  </div>
);

const Label = ({ children }: { children: React.ReactNode }) => (
  <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: P.primary, marginBottom: 2 }}>{children}</p>
);

const Stat = ({ label, value, sub }: { label: string; value: string | number; sub?: string }) => (
  <div style={{ background: P.card, border: `1px solid ${P.border}`, borderRadius: 24, padding: "18px 22px", boxShadow: P.shadow }}>
    <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.14em", textTransform: "uppercase", color: P.primary, marginBottom: 6 }}>{label}</p>
    <p style={{ fontSize: 30, fontWeight: 800, color: P.text, letterSpacing: "-0.03em", lineHeight: 1 }}>{value}</p>
    {sub && <p style={{ fontSize: 11, color: P.muted, marginTop: 5 }}>{sub}</p>}
  </div>
);

// ─── Donut pie ────────────────────────────────────────────────────────────────

// An arc that ends where it starts is not drawn, so a full circle stops just short.
const FULL_CIRCLE_SHARE = 0.9999;

function PieCard({ title, dist }: { title: string; dist: Record<string, number> }) {
  const total = Object.values(dist ?? {}).reduce((a, b) => a + b, 0);
  const data = Object.entries(dist ?? {}).sort((a, b) => b[1] - a[1]).map(([label, value]) => ({ label, value }));
  const SZ = 180; const cx = SZ / 2; const cy = SZ / 2; const R = SZ * 0.44; const r = SZ * 0.24;
  let angle = -Math.PI / 2;
  const slices = total > 0 ? data.map((d, i) => {
    const sw = Math.min(d.value / total, FULL_CIRCLE_SHARE) * 2 * Math.PI;
    const a0 = angle; angle += sw;
    const [c0, s0, c1, s1] = [Math.cos(a0), Math.sin(a0), Math.cos(angle), Math.sin(angle)];
    const lg = sw > Math.PI ? 1 : 0;
    return {
      path: `M${cx + r * c0} ${cy + r * s0}L${cx + R * c0} ${cy + R * s0}A${R} ${R} 0 ${lg} 1 ${cx + R * c1} ${cy + R * s1}L${cx + r * c1} ${cy + r * s1}A${r} ${r} 0 ${lg} 0 ${cx + r * c0} ${cy + r * s0}Z`,
      color: PIE_COLORS[i % PIE_COLORS.length], label: d.label, value: d.value, pct: Math.round((d.value / total) * 100),
    };
  }) : [];
  return (
    <Card>
      <Label>{title}</Label>
      <p style={{ fontSize: 11, color: P.muted, marginBottom: 14 }}>{total} phản hồi</p>
      {total === 0 ? <p style={{ fontSize: 13, color: P.muted, padding: "16px 0" }}>Chưa có dữ liệu</p> : (
        <>
          <div style={{ display: "flex", justifyContent: "center", marginBottom: 14 }}>
            <svg width={SZ} height={SZ} viewBox={`0 0 ${SZ} ${SZ}`}>
              {slices.map((s, i) => <path key={i} d={s.path} fill={s.color} />)}
              <text x={cx} y={cy - 5} textAnchor="middle" fontSize="20" fontWeight="800" fill={P.text}>{total}</text>
              <text x={cx} y={cy + 12} textAnchor="middle" fontSize="9" fill={P.muted}>phản hồi</text>
            </svg>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "6px 12px" }}>
            {slices.map(s => (
              <div key={s.label} style={{ display: "flex", alignItems: "flex-start", gap: 6 }}>
                <div style={{ width: 9, height: 9, borderRadius: 2, background: s.color, flexShrink: 0, marginTop: 2 }} />
                <div>
                  <span style={{ fontSize: 11, color: P.text }}>{s.label}</span>
                  <span style={{ display: "block", fontSize: 11, color: P.muted, fontWeight: 600 }}>{s.value} · {s.pct}%</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

// ─── UX Tab ───────────────────────────────────────────────────────────────────

function UxTab({ d }: { d: UxAnalytics }) {
  const retTotal = Object.values(d.return_intention_distribution ?? {}).reduce((a, b) => a + b, 0);
  const posRet = (d.return_intention_distribution["Chắc chắn có"] ?? 0) + (d.return_intention_distribution["Có thể"] ?? 0);
  const posRetPct = retTotal > 0 ? Math.round((posRet / retTotal) * 100) : 0;
  const satisfactionDist = d.satisfaction_score_distribution ?? {};
  const filled = Math.round(d.avg_satisfaction_score);
  const STAR_COLORS: Record<number, string> = { 5: "#4D96FF", 4: "#6BCB77", 3: "#FFD93D", 2: "#FF9F43", 1: "#FF6B6B" };

  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(170px,1fr))", gap: 14, marginBottom: 22 }}>
        <Stat label="Tổng phản hồi" value={d.total_responses} sub="khảo sát UX" />
        <Stat label="Người dùng" value={d.unique_users} sub="unique accounts" />
        <Stat label="Hài lòng TB" value={d.avg_satisfaction_score > 0 ? `${d.avg_satisfaction_score}/5` : "—"} />
        <Stat label="Muốn quay lại" value={`${posRetPct}%`} sub={`${posRet}/${retTotal} người`} />
      </div>

      {/* Satisfaction + return pie */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 14, marginBottom: 22 }}>
        <Card>
          <Label>Mức độ hài lòng tổng thể</Label>
          <p style={{ fontSize: 11, color: P.muted, marginBottom: 16 }}>Rating 1–5</p>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ textAlign: "center" }}>
              <p style={{ fontSize: 52, fontWeight: 900, color: P.dark, lineHeight: 1 }}>{d.avg_satisfaction_score > 0 ? d.avg_satisfaction_score.toFixed(1) : "—"}</p>
              <div style={{ display: "flex", gap: 3, justifyContent: "center", marginTop: 6 }}>
                {[1,2,3,4,5].map(s => (
                  <svg key={s} width="16" height="16" viewBox="0 0 24 24">
                    <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" fill={s <= filled ? "#FFD93D" : "#e5e7eb"} />
                  </svg>
                ))}
              </div>
            </div>
            <div style={{ flex: 1 }}>
              {([5,4,3,2,1] as const).map(star => {
                const cnt = satisfactionDist[String(star)] ?? 0;
                const tot = Object.values(satisfactionDist).reduce((a,b)=>a+b,0);
                const max = Math.max(...Object.values(satisfactionDist),1);
                return (
                  <div key={star} style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: P.text, width: 10 }}>{star}</span>
                    <div style={{ flex: 1, height: 8, background: P.mid, borderRadius: 9999, overflow: "hidden" }}>
                      <div style={{ height: "100%", width: `${(cnt/max)*100}%`, background: STAR_COLORS[star], borderRadius: 9999 }} />
                    </div>
                    <span style={{ fontSize: 10, color: P.muted, width: 50 }}>{cnt} ({tot>0?Math.round((cnt/tot)*100):0}%)</span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
        <PieCard title="Ý định tiếp tục sử dụng" dist={d.return_intention_distribution} />
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))", gap: 14, marginBottom: 22 }}>
        <PieCard title="Quá trình chụp ảnh & phân tích da" dist={d.analysis_ease_distribution} />
        <PieCard title="Hiểu kết quả phân tích da" dist={d.result_understanding_distribution} />
        <PieCard title="Lộ trình AI có thực tế không" dist={d.routine_usefulness_distribution} />
        <PieCard title="Thực hiện routine tuần qua" dist={d.routine_completion_distribution} />
      </div>

      {d.recent_responses.length > 0 && (
        <Card>
          <Label>Phản hồi gần đây</Label>
          <div style={{ overflowX: "auto", marginTop: 14 }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
              <thead><tr style={{ borderBottom: `1px solid ${P.mid}` }}>
                {["Tuần","Hài lòng","Quay lại","Chụp ảnh","Ngày"].map(h => (
                  <th key={h} style={{ textAlign: "left", padding: "6px 10px", color: P.muted, fontWeight: 600, fontSize: 11 }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {d.recent_responses.map(r => (
                  <tr key={r.id} style={{ borderBottom: "1px solid rgba(0,0,0,0.04)" }}>
                    <td style={{ padding: "8px 10px", fontWeight: 600, color: P.text }}>{r.week_label ?? "—"}</td>
                    <td style={{ padding: "8px 10px" }}>{r.satisfaction_score != null ? `${r.satisfaction_score}/5` : "—"}</td>
                    <td style={{ padding: "8px 10px", color: P.muted }}>{r.return_intention ?? "—"}</td>
                    <td style={{ padding: "8px 10px", color: P.muted }}>{r.analysis_ease ?? "—"}</td>
                    <td style={{ padding: "8px 10px", color: P.muted }}>{r.created_at ? new Date(r.created_at).toLocaleDateString("vi-VN") : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </>
  );
}

// ─── Status Tab ───────────────────────────────────────────────────────────────

const TOPIC_VN: Record<string, string> = {
  acne: "Mụn", dark_spot: "Thâm/Nám", dry: "Khô da", oily: "Da dầu",
  wrinkle: "Lão hoá", sunscreen: "Chống nắng", cleanser: "Rửa mặt",
  ingredient: "Thành phần", routine: "Routine", sensitive: "Nhạy cảm",
};

const SCORE_META = [
  { key: "overall",   label: "Tổng thể", color: "#FF9494", icon: "✨" },
  { key: "hydration", label: "Độ ẩm",    color: "#4D96FF", icon: "💧" },
  { key: "acne",      label: "Mụn",      color: "#FF6B6B", icon: "🔬" },
  { key: "texture",   label: "Kết cấu",  color: "#6BCB77", icon: "🌿" },
] as const;

// Circular gauge donut showing score/100 as a filled arc
function GaugeDonut({ score, color, label, icon }: { score: number; color: string; label: string; icon: string }) {
  const SZ = 110; const cx = SZ / 2; const cy = SZ / 2; const R = 44; const r = 30;
  const pct = Math.min(score / 100, 1);
  const angle = -Math.PI / 2 + pct * 2 * Math.PI;
  const lg = pct >= 0.5 ? 1 : 0;
  const ex = cx + R * Math.cos(angle);
  const ey = cy + R * Math.sin(angle);
  const sx = cx; const sy = cy - R;  // start top
  const ir = cx + r * Math.cos(angle);
  const iy = cy + r * Math.sin(angle);
  const arcPath = pct >= 0.999
    ? `M${cx} ${cy-R}A${R} ${R} 0 1 1 ${cx-0.001} ${cy-R}Z M${cx} ${cy-r}A${r} ${r} 0 1 0 ${cx-0.001} ${cy-r}Z`
    : `M${sx} ${sy}L${cx} ${cy-r}A${r} ${r} 0 ${lg} 1 ${ir} ${iy}L${ex} ${ey}A${R} ${R} 0 ${lg} 0 ${sx} ${sy}Z`;

  return (
    <div style={{ textAlign: "center" }}>
      <svg width={SZ} height={SZ} viewBox={`0 0 ${SZ} ${SZ}`}>
        {/* Background ring */}
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={color} strokeWidth={R-r} opacity={0.10}/>
        {/* Filled arc */}
        {pct > 0 && <path d={arcPath} fill={color} opacity={0.85}/>}
        {/* Center */}
        <text x={cx} y={cy - 4} textAnchor="middle" fontSize="18" fontWeight="800" fill={color}>{score > 0 ? Math.round(score) : "—"}</text>
        <text x={cx} y={cy + 12} textAnchor="middle" fontSize="9" fill="rgba(0,0,0,0.45)">/100</text>
      </svg>
      <p style={{ fontSize: 12, fontWeight: 700, color: "rgba(0,0,0,0.65)", margin: "2px 0 0" }}>{icon} {label}</p>
    </div>
  );
}

function StatusTab({ d }: { d: StatusReport }) {
  const [activeScore, setActiveScore] = useState<"avg_overall"|"avg_hydration"|"avg_acne"|"avg_texture">("avg_overall");
  const SCORE_COLORS = { avg_overall: "#FF9494", avg_hydration: "#4D96FF", avg_acne: "#FF6B6B", avg_texture: "#6BCB77" } as const;
  const SCORE_LABELS = { avg_overall: "Tổng thể", avg_hydration: "Độ ẩm", avg_acne: "Mụn", avg_texture: "Kết cấu" } as const;

  const topicEntries = Object.entries(d.topic_distribution).sort((a,b)=>b[1]-a[1]);
  const maxTopic = topicEntries[0]?.[1] ?? 1;

  const g = d.growth_stats ?? { total_registered: 0, paid_users: 0, free_users: 0, conversion_rate: 0, total_visits: 0 };

  return (
    <>
      {/* Growth / acquisition metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(155px,1fr))", gap: 14, marginBottom: 22 }}>
        <Stat label="Tổng lượt truy cập" value={g.total_visits} sub="sự kiện truy cập đã ghi DB" />
        <Stat label="Tài khoản đã đăng ký" value={g.total_registered} sub="tổng người dùng" />
        <Stat label="User trả phí" value={g.paid_users} sub="gói Pro" />
        <Stat label="User miễn phí" value={g.free_users} sub="gói Trial / Free" />
        <Stat
          label="Tỷ lệ chuyển đổi"
          value={g.conversion_rate > 0 ? `${g.conversion_rate}%` : "—"}
          sub="trả phí / miễn phí"
        />
      </div>

      {/* Scan metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(155px,1fr))", gap: 14, marginBottom: 22 }}>
        <Stat label="Tổng lượng scan" value={d.total_scans} sub="người dùng đã scan" />
        <Stat
          label="Routine hoàn thiện"
          value={d.routine_completion_rate > 0 ? `${d.routine_completion_rate}%` : "—"}
          sub={d.routine_completion_rate > 0 ? "hoàn thành trong 30 ngày" : "chưa có dữ liệu"}
        />
        <Stat
          label="Scan tháng này"
          value={d.last_month_avg_scores.count}
          sub="người dùng trong 30 ngày qua"
        />
      </div>

      {/* Skin score gauge donuts (last 30 days avg) */}
      <Card style={{ marginBottom: 14 }}>
        <Label>Điểm sức khoẻ da — 30 ngày gần nhất</Label>
        <p style={{ fontSize: 11, color: P.muted, marginBottom: 18 }}>
          {d.last_month_avg_scores.count > 0
            ? `Trung bình từ ${d.last_month_avg_scores.count} lần phân tích`
            : "Chưa có phân tích trong 30 ngày qua"}
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", gap: 8 }}>
          {SCORE_META.map(m => (
            <GaugeDonut
              key={m.key}
              score={d.last_month_avg_scores[m.key]}
              color={m.color}
              label={m.label}
              icon={m.icon}
            />
          ))}
        </div>
      </Card>

      {/* Weekly scan trend */}
      <Card style={{ marginBottom: 14 }}>
        <Label>Xu hướng quét da theo tuần</Label>
        <p style={{ fontSize: 11, color: P.muted, marginBottom: 10 }}>{d.weekly_scan_trend.length} tuần gần nhất</p>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
          {(Object.keys(SCORE_COLORS) as (keyof typeof SCORE_COLORS)[]).map(k => (
            <button key={k} onClick={() => setActiveScore(k)} style={{
              fontSize: 10, fontWeight: 700, padding: "3px 10px", borderRadius: 20,
              border: `1.5px solid ${SCORE_COLORS[k]}`,
              background: activeScore === k ? SCORE_COLORS[k] : "transparent",
              color: activeScore === k ? "#fff" : SCORE_COLORS[k],
              cursor: "pointer",
            }}>{SCORE_LABELS[k]}</button>
          ))}
        </div>
        {d.weekly_scan_trend.length === 0 ? (
          <p style={{ fontSize: 13, color: P.muted }}>Chưa có dữ liệu scan</p>
        ) : (() => {
          const W=620, H=150, pl=38, pt=12, pb=34, pr=14;
          const cw=W-pl-pr, ch=H-pt-pb;
          const maxC = Math.max(...d.weekly_scan_trend.map(x=>x.count), 1);
          const pts = d.weekly_scan_trend.map((item,i)=>({
            x: (i/(d.weekly_scan_trend.length-1||1))*cw,
            y: ch - (item[activeScore]/100)*ch,
            cnt: item.count, week: item.week,
          }));
          const pathD = pts.map((p,i)=>`${i===0?'M':'L'}${p.x},${p.y}`).join(' ');
          const bw = Math.min(32, cw/d.weekly_scan_trend.length - 4);
          return (
            <div style={{ overflowX: "auto" }}>
              <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: "block", minWidth: 300 }}>
                <g transform={`translate(${pl},${pt})`}>
                  {[0,0.5,1].map(pct=>(
                    <g key={pct}>
                      <line x1={0} y1={ch*(1-pct)} x2={cw} y2={ch*(1-pct)} stroke={P.mid} strokeWidth={0.5} strokeDasharray="3,3"/>
                      <text x={-5} y={ch*(1-pct)+4} textAnchor="end" fontSize={9} fill={P.muted}>{Math.round(maxC*pct)}</text>
                    </g>
                  ))}
                  {d.weekly_scan_trend.map((item,i)=>{
                    const x=(i/(d.weekly_scan_trend.length-1||1))*cw;
                    const bh=(item.count/maxC)*ch;
                    return (
                      <g key={item.week}>
                        <rect x={x-bw/2} y={ch-bh} width={bw} height={bh} fill={P.primary} opacity={0.2} rx={3}/>
                        <text x={x} y={ch+20} textAnchor="middle" fontSize={9} fill={P.muted}>{item.week.slice(5)}</text>
                      </g>
                    );
                  })}
                  <path d={pathD} fill="none" stroke={SCORE_COLORS[activeScore]} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"/>
                  {pts.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r={4} fill={SCORE_COLORS[activeScore]} stroke="#fff" strokeWidth={1.5}/>)}
                </g>
              </svg>
            </div>
          );
        })()}
      </Card>

      {/* Topic bar — most discussed topics */}
      <Card>
        <Label>Chủ đề được bàn luận nhiều nhất</Label>
        <p style={{ fontSize: 11, color: P.muted, marginBottom: 14 }}>Tất cả hội thoại AI — theo số lần xuất hiện</p>
        {topicEntries.length === 0 ? <p style={{ fontSize: 13, color: P.muted }}>Chưa có dữ liệu hội thoại</p> : (
          <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
            {topicEntries.map(([t, cnt], i) => (
              <div key={t} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 11, color: P.text, width: 88, flexShrink: 0 }}>{TOPIC_VN[t] ?? t}</span>
                <div style={{ flex: 1, height: 11, background: P.mid, borderRadius: 9999, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${(cnt/maxTopic)*100}%`, background: BAR_COLORS[i%BAR_COLORS.length], borderRadius: 9999 }}/>
                </div>
                <span style={{ fontSize: 11, color: P.muted, width: 28, textAlign: "right" }}>{cnt}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

// ─── Payment Tab ─────────────────────────────────────────────────────────────

const PLAN_LABELS: Record<string, string> = {
  trial: "Trial", free: "Free", pro: "Pro", premium: "Premium",
};

function PaymentTab({ d }: { d: PaymentRecord[] }) {
  if (d.length === 0) {
    return (
      <Card>
        <Label>Lịch sử thanh toán</Label>
        <p style={{ fontSize: 13, color: P.muted, marginTop: 12 }}>Chưa có giao dịch nào.</p>
      </Card>
    );
  }
  return (
    <Card>
      <Label>Lịch sử thanh toán</Label>
      <p style={{ fontSize: 11, color: P.muted, marginBottom: 14 }}>{d.length} giao dịch</p>
      <div style={{ overflowX: "auto" }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
          <thead>
            <tr style={{ borderBottom: `1px solid ${P.mid}` }}>
              {["Tên tài khoản", "Email", "Gói sử dụng", "Ngày mua", "Transaction ID"].map(h => (
                <th key={h} style={{ textAlign: "left", padding: "6px 12px", color: P.muted, fontWeight: 600, fontSize: 11, whiteSpace: "nowrap" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {d.map((r, i) => (
              <tr key={i} style={{ borderBottom: "1px solid rgba(0,0,0,0.04)" }}>
                <td style={{ padding: "9px 12px", fontWeight: 600, color: P.text }}>{r.full_name || "—"}</td>
                <td style={{ padding: "9px 12px", color: P.muted }}>{r.email}</td>
                <td style={{ padding: "9px 12px" }}>
                  <span style={{ background: P.light, color: P.dark, borderRadius: 8, padding: "2px 10px", fontWeight: 700, fontSize: 11 }}>
                    {PLAN_LABELS[r.plan_type] ?? r.plan_type}
                  </span>
                </td>
                <td style={{ padding: "9px 12px", color: P.muted, whiteSpace: "nowrap" }}>
                  {r.paid_at ? new Date(r.paid_at).toLocaleDateString("vi-VN", { year: "numeric", month: "2-digit", day: "2-digit" }) : "—"}
                </td>
                <td style={{ padding: "9px 12px", color: P.muted, fontFamily: "monospace", fontSize: 11 }}>
                  {r.transaction_ref || <span style={{ color: P.border }}>—</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

// ─── Dashboard Page ───────────────────────────────────────────────────────────

type TabId = "ux" | "status" | "payments";
const TABS: { id: TabId; label: string }[] = [
  { id: "ux", label: "Trải nghiệm người dùng" },
  { id: "status", label: "Status & Report" },
  { id: "payments", label: "Quản lý thanh toán" },
];

interface Props { onLogout: () => void }

export function DashboardPage({ onLogout }: Props) {
  const [tab, setTab] = useState<TabId>("ux");
  const [uxData, setUxData] = useState<UxAnalytics | null>(null);
  const [statusData, setStatusData] = useState<StatusReport | null>(null);
  const [paymentData, setPaymentData] = useState<PaymentRecord[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      apiClient.get<UxAnalytics>("/admin/ux-analytics"),
      apiClient.get<StatusReport>("/admin/status-report"),
      apiClient.get<PaymentRecord[]>("/admin/payments"),
    ])
      .then(([u, s, p]) => { setUxData(u.data); setStatusData(s.data); setPaymentData(p.data); })
      .catch((err) => {
        const detail = err.response?.data?.detail;
        setError(detail ? `Không thể tải dữ liệu: ${detail}` : "Không thể tải dữ liệu. Vui lòng thử lại.");
      })
      .finally(() => setLoading(false));
  }, []);

  function handleLogout() {
    clearToken();
    onLogout();
  }

  if (loading) return (
    <div style={{ minHeight: "100vh", background: P.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      <div style={{ textAlign: "center" }}>
        <div style={{ width: 40, height: 40, borderRadius: "50%", border: `3px solid ${P.mid}`, borderTopColor: P.primary, animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }}/>
        <p style={{ color: P.muted, fontSize: 14 }}>Đang tải dữ liệu...</p>
      </div>
    </div>
  );

  if (error) return (
    <div style={{ minHeight: "100vh", background: P.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ background: P.card, borderRadius: 24, padding: "36px 44px", textAlign: "center", boxShadow: P.shadow }}>
        <p style={{ fontSize: 28, marginBottom: 10 }}>⚠️</p>
        <p style={{ color: P.text, fontWeight: 700, marginBottom: 6 }}>Lỗi tải dữ liệu</p>
        <p style={{ color: P.muted, fontSize: 13, marginBottom: 18 }}>{error}</p>
        <button onClick={handleLogout} style={{ padding: "10px 24px", borderRadius: 12, border: "none", background: P.primary, color: "#fff", cursor: "pointer", fontWeight: 600 }}>
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: P.bg }}>
      {/* Header */}
      <div style={{ background: "rgba(255,255,255,0.90)", borderBottom: `1px solid ${P.border}`, backdropFilter: "blur(16px)", position: "sticky", top: 0, zIndex: 20, padding: "14px 24px" }}>
        <div style={{ maxWidth: 1120, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: P.primary, margin: 0 }}>SkinSunny</p>
            <h1 style={{ fontSize: 18, fontWeight: 800, color: P.text, letterSpacing: "-0.02em", margin: 0 }}>Admin Analytics</h1>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#5cb85c" }}/>
              <span style={{ fontSize: 11, color: P.muted }}>demo</span>
            </div>
            <button onClick={handleLogout} style={{ fontSize: 12, padding: "6px 14px", borderRadius: 20, border: `1px solid ${P.border}`, background: "transparent", color: P.muted, cursor: "pointer" }}>
              Đăng xuất
            </button>
          </div>
        </div>

        <div style={{ maxWidth: 1120, margin: "10px auto 0", display: "flex", gap: 4 }}>
          {TABS.map(t => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding: "7px 20px", borderRadius: 20, border: "none", fontSize: 13,
              fontWeight: tab === t.id ? 700 : 500,
              background: tab === t.id ? P.primary : "transparent",
              color: tab === t.id ? "#fff" : P.muted,
              cursor: "pointer", transition: "all 0.2s",
            }}>{t.label}</button>
          ))}
        </div>
      </div>

      <main style={{ maxWidth: 1120, margin: "0 auto", padding: "24px 20px 60px" }}>
        {tab === "ux" && uxData && <UxTab d={uxData} />}
        {tab === "status" && statusData && <StatusTab d={statusData} />}
        {tab === "payments" && paymentData && <PaymentTab d={paymentData} />}
      </main>
    </div>
  );
}
