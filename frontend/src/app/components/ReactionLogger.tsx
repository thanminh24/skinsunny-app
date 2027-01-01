import { useState } from "react";
import { AlertTriangle, MessageSquare } from "lucide-react";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Label } from "./ui/label";
import { Textarea } from "./ui/textarea";
import { toast } from "sonner";

type ReactionType = "none" | "mild" | "burning" | "breakout" | "severe";

interface ReactionLoggerProps {
  onLog?: (reaction: { type: ReactionType; notes: string }) => void;
}

export function ReactionLogger({ onLog }: ReactionLoggerProps) {
  const [selectedReaction, setSelectedReaction] = useState<ReactionType>("none");
  const [notes, setNotes] = useState("");

  const reactions = [
    { type: "none" as ReactionType, label: "Không phản ứng ✓", color: "bg-green-100 text-green-700 border-green-200" },
    { type: "mild" as ReactionType, label: "Đỏ nhẹ", color: "bg-yellow-100 text-yellow-700 border-yellow-200" },
    { type: "burning" as ReactionType, label: "Rát/Châm chích", color: "bg-orange-100 text-orange-700 border-orange-200" },
    { type: "breakout" as ReactionType, label: "Nổi mụn", color: "bg-red-100 text-red-700 border-red-200" },
    { type: "severe" as ReactionType, label: "Phản ứng nghiêm trọng", color: "bg-red-100 text-red-700 border-red-200" },
  ];

  const handleSubmit = () => {
    if (selectedReaction === "none" && !notes) {
      toast.success("Đã ghi nhận không có phản ứng");
    } else {
      toast.success("Đã ghi nhận phản ứng thành công");
    }
    onLog?.({ type: selectedReaction, notes });
  };

  return (
    <Card className="p-6 bg-white">
      <div className="flex items-center gap-2 mb-4">
        <AlertTriangle className="w-5 h-5 text-[#3e5d89]" />
        <h3 className="font-semibold text-gray-900">
          Ghi nhận phản ứng da
        </h3>
      </div>

      <div className="space-y-4">
        <div>
          <Label className="text-gray-900 mb-3 block">
            Da bạn phản ứng thế nào hôm nay?
          </Label>
          <div className="grid grid-cols-1 gap-2">
            {reactions.map((reaction) => (
              <button
                key={reaction.type}
                onClick={() => setSelectedReaction(reaction.type)}
                className={`p-3 rounded-lg border-2 text-left font-medium transition-all ${
                  selectedReaction === reaction.type
                    ? reaction.color + " scale-[0.98]"
                    : "bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100"
                }`}
              >
                {reaction.label}
              </button>
            ))}
          </div>
        </div>

        {selectedReaction !== "none" && (
          <div className="space-y-2">
            <Label htmlFor="notes" className="text-gray-900">
              Ghi chú thêm (Tùy chọn)
            </Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Mô tả điều gì đã xảy ra, sản phẩm bạn nghi ngờ, v.v..."
              className="bg-white border-gray-300 text-gray-900"
              rows={3}
            />
          </div>
        )}

        {selectedReaction === "severe" && (
          <Card className="p-4 bg-red-50 border-red-200">
            <div className="flex gap-3">
              <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-red-800">
                <p className="font-semibold mb-1">Phát hiện phản ứng nghiêm trọng</p>
                <p>
                  Ngừng sử dụng tất cả sản phẩm mới ngay lập tức và tham khảo ý kiến bác sĩ da liễu nếu triệu chứng kéo dài hoặc nặng hơn.
                </p>
              </div>
            </div>
          </Card>
        )}

        <Button
          onClick={handleSubmit}
          className="w-full bg-[#3e5d89] hover:bg-[#3e5d89]/90 text-white"
        >
          <MessageSquare className="w-4 h-4 mr-2" />
          Ghi nhận phản ứng
        </Button>
      </div>
    </Card>
  );
}
