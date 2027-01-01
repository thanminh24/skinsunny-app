import { useState } from "react";
import { CheckCircle2, Circle, Flame, ListChecks } from "lucide-react";
import { Card } from "./ui/card";
import { toast } from "sonner";

interface ChecklistItem {
  id: string;
  label: string;
  time: "morning" | "evening";
  completed: boolean;
}

export function DailyChecklist() {
  const [items, setItems] = useState<ChecklistItem[]>([
    { id: "1", label: "Sữa rửa mặt", time: "morning", completed: false },
    { id: "2", label: "Serum Vitamin C", time: "morning", completed: false },
    { id: "3", label: "Kem dưỡng ẩm", time: "morning", completed: false },
    { id: "4", label: "Kem chống nắng SPF 50", time: "morning", completed: false },
    { id: "5", label: "Tẩy trang kép", time: "evening", completed: false },
    { id: "6", label: "Retinol", time: "evening", completed: false },
    { id: "7", label: "Kem đêm", time: "evening", completed: false },
  ]);

  const [streak, setStreak] = useState(7);

  const toggleItem = (id: string) => {
    setItems(
      items.map((item) =>
        item.id === id ? { ...item, completed: !item.completed } : item
      )
    );
    toast.success("Đã cập nhật checklist! 🎉");
  };

  const morningItems = items.filter((i) => i.time === "morning");
  const eveningItems = items.filter((i) => i.time === "evening");
  const morningCompleted = morningItems.filter((i) => i.completed).length;
  const eveningCompleted = eveningItems.filter((i) => i.completed).length;

  return (
    <Card 
      className="p-7 border-0"
      style={{
        background: "#FFFFFF",
        borderRadius: "28px",
        boxShadow: "0 2px 8px rgba(0, 0, 0, 0.06)"
      }}
    >
      {/* Header with Streak - Pro coral system */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div 
            className="w-10 h-10 rounded-full flex items-center justify-center"
            style={{ background: "#FF9494" }}
          >
            <ListChecks
              className="w-5 h-5"
              style={{ color: "#000000" }}
              strokeWidth={1.5}
            />
          </div>
          <h3 
            className="text-xl font-bold"
            style={{ color: "#000000" }}
          >
            Checklist hàng ngày
          </h3>
        </div>
        <div 
          className="flex items-center gap-2 px-4 py-2 rounded-full"
          style={{ background: "#F1D1D3" }}
        >
          <Flame 
            className="w-5 h-5" 
            style={{ color: "#FF9494" }}
            strokeWidth={1.5}
          />
          <span 
            className="text-sm font-bold"
            style={{ color: "#000000" }}
          >
            {streak} ngày
          </span>
        </div>
      </div>

      {/* Morning routine */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h4 
            className="font-bold flex items-center gap-2"
            style={{ color: "#000000" }}
          >
            <span>🌅</span> Buổi sáng
          </h4>
          <span 
            className="text-sm font-semibold"
            style={{ color: "rgba(0, 0, 0, 0.60)" }}
          >
            {morningCompleted}/{morningItems.length}
          </span>
        </div>
        <div className="space-y-2">
          {morningItems.map((item) => (
            <button
              key={item.id}
              onClick={() => toggleItem(item.id)}
              className="w-full flex items-center gap-3 p-4 rounded-2xl transition-all text-left group"
              style={{
                background: "transparent"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#FFF4F2";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
              }}
            >
              {item.completed ? (
                <div 
                  className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: "#FF9494" }}
                >
                  <CheckCircle2 
                    className="w-5 h-5" 
                    style={{ color: "#000000" }}
                    strokeWidth={2}
                  />
                </div>
              ) : (
                <div 
                  className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-colors"
                  style={{ border: "2px solid #F1D1D3" }}
                >
                  <Circle 
                    className="w-4 h-4" 
                    style={{ color: "rgba(0, 0, 0, 0.20)" }}
                    strokeWidth={1.5}
                  />
                </div>
              )}
              <span
                className={`flex-1 font-medium transition-all ${
                  item.completed ? "line-through" : ""
                }`}
                style={{
                  color: item.completed 
                    ? "rgba(0, 0, 0, 0.38)" 
                    : "#000000"
                }}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Evening routine */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h4 
            className="font-bold flex items-center gap-2"
            style={{ color: "#000000" }}
          >
            <span>🌙</span> Buổi tối
          </h4>
          <span 
            className="text-sm font-semibold"
            style={{ color: "rgba(0, 0, 0, 0.60)" }}
          >
            {eveningCompleted}/{eveningItems.length}
          </span>
        </div>
        <div className="space-y-2">
          {eveningItems.map((item) => (
            <button
              key={item.id}
              onClick={() => toggleItem(item.id)}
              className="w-full flex items-center gap-3 p-4 rounded-2xl transition-all text-left group"
              style={{
                background: "transparent"
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "#FFF4F2";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "transparent";
              }}
            >
              {item.completed ? (
                <div 
                  className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: "#FF9494" }}
                >
                  <CheckCircle2 
                    className="w-5 h-5" 
                    style={{ color: "#000000" }}
                    strokeWidth={2}
                  />
                </div>
              ) : (
                <div 
                  className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-colors"
                  style={{ border: "2px solid #F1D1D3" }}
                >
                  <Circle 
                    className="w-4 h-4" 
                    style={{ color: "rgba(0, 0, 0, 0.20)" }}
                    strokeWidth={1.5}
                  />
                </div>
              )}
              <span
                className={`flex-1 font-medium transition-all ${
                  item.completed ? "line-through" : ""
                }`}
                style={{
                  color: item.completed 
                    ? "rgba(0, 0, 0, 0.38)" 
                    : "#000000"
                }}
              >
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>
    </Card>
  );
}
