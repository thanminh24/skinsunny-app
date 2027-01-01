import { Trophy, Lock } from "lucide-react";
import { Card } from "./ui/card";

interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  daysRequired: number;
  unlocked: boolean;
  unlockedDate?: string;
  color: string;
}

interface AchievementCardProps {
  achievement: Achievement;
  currentStreak: number;
}

export function AchievementCard({ achievement, currentStreak }: AchievementCardProps) {
  const progress = Math.min((currentStreak / achievement.daysRequired) * 100, 100);
  const isUnlocked = achievement.unlocked;

  return (
    <Card
      className="overflow-hidden border-0 transition-all duration-300 hover:scale-[1.02]"
      style={{
        background: isUnlocked ? "#FFFFFF" : "#FFF4F2",
        borderRadius: "20px",
        boxShadow: isUnlocked 
          ? "0 4px 16px rgba(255, 148, 148, 0.15)" 
          : "0 2px 8px rgba(0, 0, 0, 0.06)",
        opacity: isUnlocked ? 1 : 0.85
      }}
    >
      <div className="p-5">
        <div className="flex items-start gap-4">
          {/* Icon */}
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center flex-shrink-0 relative"
            style={{
              background: isUnlocked ? achievement.color : "#F1D1D3"
            }}
          >
            {isUnlocked ? (
              <span className="text-3xl">{achievement.icon}</span>
            ) : (
              <Lock 
                className="w-7 h-7" 
                style={{ color: "rgba(0, 0, 0, 0.30)" }}
                strokeWidth={1.5}
              />
            )}
            
            {/* Trophy badge for unlocked */}
            {isUnlocked && (
              <div 
                className="absolute -top-1 -right-1 w-6 h-6 rounded-full flex items-center justify-center"
                style={{ background: "#FF9494" }}
              >
                <Trophy 
                  className="w-3.5 h-3.5" 
                  style={{ color: "#000000" }}
                  strokeWidth={2}
                />
              </div>
            )}
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <h4 
              className="font-bold text-base mb-1"
              style={{ color: isUnlocked ? "#000000" : "rgba(0, 0, 0, 0.60)" }}
            >
              {achievement.title}
            </h4>
            <p 
              className="text-sm mb-3 leading-relaxed"
              style={{ color: isUnlocked ? "rgba(0, 0, 0, 0.60)" : "rgba(0, 0, 0, 0.45)" }}
            >
              {achievement.description}
            </p>

            {/* Progress bar for locked */}
            {!isUnlocked && (
              <div className="space-y-1.5">
                <div 
                  className="w-full h-2 rounded-full overflow-hidden"
                  style={{ background: "#F1D1D3" }}
                >
                  <div 
                    className="h-full rounded-full transition-all duration-1000"
                    style={{ 
                      background: "#FF9494",
                      width: `${progress}%`
                    }}
                  />
                </div>
                <p 
                  className="text-xs font-semibold"
                  style={{ color: "rgba(0, 0, 0, 0.60)" }}
                >
                  {currentStreak}/{achievement.daysRequired} ngày
                </p>
              </div>
            )}

            {/* Unlocked date */}
            {isUnlocked && achievement.unlockedDate && (
              <p 
                className="text-xs font-medium"
                style={{ color: "rgba(0, 0, 0, 0.45)" }}
              >
                Đạt được: {achievement.unlockedDate}
              </p>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

export const achievementsList: Achievement[] = [
  {
    id: "week_1",
    title: "🔥 Khởi Đầu Rực Rỡ",
    description: "Chụp ảnh da đầy đủ 7 ngày liên tục",
    icon: "🔥",
    daysRequired: 7,
    unlocked: true,
    unlockedDate: "18/03/2026",
    color: "#FFE8E4"
  },
  {
    id: "week_2",
    title: "⭐ Chăm Chỉ Bền Bỉ",
    description: "Hoàn thành chuỗi 14 ngày không gián đoạn",
    icon: "⭐",
    daysRequired: 14,
    unlocked: false,
    color: "#FFF4F2"
  },
  {
    id: "month_1",
    title: "💎 Kiên Trì Vàng",
    description: "Duy trì lộ trình 30 ngày hoàn hảo",
    icon: "💎",
    daysRequired: 30,
    unlocked: false,
    color: "#FFF4F2"
  },
  {
    id: "month_2",
    title: "👑 Hoàng Tộc Skincare",
    description: "Chuỗi 60 ngày - Bạn là hình mẫu!",
    icon: "👑",
    daysRequired: 60,
    unlocked: false,
    color: "#FFF4F2"
  },
  {
    id: "quarter_1",
    title: "🌟 Huyền Thoại Glowing",
    description: "90 ngày kiên trì - Làn da hoàn hảo!",
    icon: "🌟",
    daysRequired: 90,
    unlocked: false,
    color: "#FFF4F2"
  },
  {
    id: "year_1",
    title: "🏆 Master of Glow",
    description: "Cả năm không nghỉ - Đỉnh cao chăm sóc da!",
    icon: "🏆",
    daysRequired: 365,
    unlocked: false,
    color: "#FFF4F2"
  }
];
