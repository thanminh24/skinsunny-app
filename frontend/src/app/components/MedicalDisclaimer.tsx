import { useState } from "react";
import { AlertTriangle, Check } from "lucide-react";

interface MedicalDisclaimerProps {
  onAccept: () => void;
  onDecline?: () => void;
}

export function MedicalDisclaimer({ onAccept, onDecline }: MedicalDisclaimerProps) {
  const [agreed, setAgreed] = useState(false);

  return (
    <div className="fixed inset-0 flex items-center justify-center p-4 z-50" style={{ background: "rgba(0,0,0,0.60)" }}>
      <div className="rounded-2xl w-full overflow-hidden" style={{ maxWidth: "520px", background: "#FFFFFF", maxHeight: "90vh", overflowY: "auto" }}>

        {/* Header — coral theme */}
        <div className="p-5" style={{ background: "linear-gradient(135deg, #FF9494 0%, #F1D1D3 100%)" }}>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: "#FFFFFF" }}>
              <AlertTriangle className="w-6 h-6" style={{ color: "#FF9494" }} />
            </div>
            <div>
              <h2 className="font-bold text-lg" style={{ color: "#000000" }}>Miễn Trừ Trách Nhiệm</h2>
              <p className="text-sm" style={{ color: "rgba(0,0,0,0.60)" }}>Vui lòng đọc kỹ trước khi sử dụng</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4">
          {/* Important notice — red/white */}
          <div className="flex items-start gap-3 rounded-2xl p-4" style={{ background: "#FFF4F2", border: "1.5px solid #FF9494" }}>
            <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "#FF9494" }}>
              <AlertTriangle className="w-4 h-4" style={{ color: "#FFFFFF" }} />
            </div>
            <p className="text-sm" style={{ color: "#000000" }}>
              SkinSunny là công cụ hỗ trợ chăm sóc da dựa trên AI. Đây <strong>KHÔNG phải</strong> là dịch vụ y tế chuyên nghiệp.
            </p>
          </div>

          {/* Disclaimer items */}
          <div className="space-y-3">
            {[
              {
                title: "1. Không thay thế tư vấn y tế",
                body: "Thông tin và phân tích từ SkinSunny chỉ mang tính chất tham khảo. Ứng dụng không thay thế việc khám, tư vấn hoặc điều trị từ bác sĩ da liễu có chứng chỉ hành nghề.",
              },
              {
                title: "2. Giới hạn trách nhiệm",
                body: "Nếu người dùng không thực hiện đúng 100% lộ trình chăm sóc da được đề xuất bởi SkinSunny, bên cung cấp dịch vụ sẽ không chịu trách nhiệm đối với kết quả hoặc tình trạng da phát sinh.",
              },
              {
                title: "3. Khi nào cần gặp bác sĩ",
                body: "Bạn nên gặp bác sĩ da liễu nếu: có mụn nặng hoặc đau, thay đổi bất thường về nốt ruồi, phát ban hoặc đỏ da kéo dài, tiền sử gia đình ung thư da.",
              },
              {
                title: "4. Bảo mật dữ liệu",
                body: "Ảnh và dữ liệu của bạn được lưu trữ để phân tích và cải thiện dịch vụ. Chúng tôi cam kết bảo vệ quyền riêng tư theo chính sách bảo mật của SkinSunny.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-2xl p-4" style={{ background: "#FFF4F2", border: "1px solid rgba(0,0,0,0.06)" }}>
                <p className="font-semibold text-sm mb-1" style={{ color: "#FF9494" }}>{item.title}</p>
                <p className="text-sm" style={{ color: "rgba(0,0,0,0.70)" }}>{item.body}</p>
              </div>
            ))}
          </div>

          {/* Agreement checkbox */}
          <label className="flex items-start gap-3 cursor-pointer rounded-2xl p-4" style={{ background: "#FFFFFF", border: "1.5px solid #FF9494" }}>
            <div
              onClick={() => setAgreed(!agreed)}
              className="w-6 h-6 rounded-lg border-2 flex-shrink-0 flex items-center justify-center cursor-pointer transition-all"
              style={{ borderColor: agreed ? "#FF9494" : "rgba(0,0,0,0.20)", background: agreed ? "#FF9494" : "transparent" }}
            >
              {agreed && <Check className="w-4 h-4" style={{ color: "#000000" }} />}
            </div>
            <span className="text-sm" style={{ color: "rgba(0,0,0,0.75)" }}>
              Tôi đã đọc và đồng ý với các điều khoản. Tôi hiểu rằng SkinSunny không thay thế tư vấn y tế và tôi cam kết thực hiện đúng lộ trình được đề xuất.
            </span>
          </label>
        </div>

        {/* Footer */}
        <div className="px-5 pb-6 flex gap-3">
          {onDecline && (
            <button
              onClick={onDecline}
              className="flex-1 px-5 py-3 rounded-2xl font-semibold"
              style={{ background: "#F1D1D3", color: "#000000" }}
            >
              Từ chối
            </button>
          )}
          <button
            onClick={onAccept}
            disabled={!agreed}
            className="flex-1 px-5 py-3 rounded-2xl font-bold transition-all"
            style={{
              background: agreed ? "#000000" : "#F1D1D3",
              color: agreed ? "#FFFFFF" : "rgba(0,0,0,0.35)",
              cursor: agreed ? "pointer" : "not-allowed",
            }}
          >
            Tôi đồng ý và tiếp tục
          </button>
        </div>
      </div>
    </div>
  );
}
