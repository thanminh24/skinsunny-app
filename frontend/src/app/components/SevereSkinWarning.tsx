import { AlertTriangle, X, Heart, Phone, MapPin, Calendar } from 'lucide-react';

interface SevereSkinWarningProps {
  isOpen: boolean;
  onClose: () => void;
  severity: 'moderate' | 'severe' | 'critical';
  issues: string[];
}

export function SevereSkinWarning({ isOpen, onClose, severity, issues }: SevereSkinWarningProps) {
  if (!isOpen) return null;

  const getSeverityConfig = () => {
    switch (severity) {
      case 'critical':
        return {
          bgColor: 'bg-red-50',
          borderColor: 'border-red-500',
          iconColor: 'text-red-600',
          titleColor: 'text-red-900',
          textColor: 'text-red-800',
          buttonColor: 'bg-red-600 hover:bg-red-700',
          title: '🚨 CẢNH BÁO NGHIÊM TRỌNG',
          message: 'Tình trạng da của bạn có dấu hiệu đáng lo ngại và CẦN được bác sĩ da liễu khám NGAY.',
          urgency: 'Khẩn cấp - Nên đặt lịch trong vòng 24-48 giờ'
        };
      case 'severe':
        return {
          bgColor: 'bg-orange-50',
          borderColor: 'border-orange-500',
          iconColor: 'text-orange-600',
          titleColor: 'text-orange-900',
          textColor: 'text-orange-800',
          buttonColor: 'bg-orange-600 hover:bg-orange-700',
          title: '⚠️ CẢNH BÁO QUAN TRỌNG',
          message: 'Tình trạng da của bạn có dấu hiệu cần được bác sĩ da liễu kiểm tra sớm.',
          urgency: 'Trong vòng 1-2 tuần'
        };
      default:
        return {
          bgColor: 'bg-yellow-50',
          borderColor: 'border-yellow-500',
          iconColor: 'text-yellow-600',
          titleColor: 'text-yellow-900',
          textColor: 'text-yellow-800',
          buttonColor: 'bg-yellow-600 hover:bg-yellow-700',
          title: '⚡ LƯU Ý',
          message: 'Tình trạng da của bạn nên được bác sĩ da liễu tư vấn để điều trị hiệu quả hơn.',
          urgency: 'Trong 2-4 tuần tới'
        };
    }
  };

  const config = getSeverityConfig();

  const recommendations = [
    {
      icon: <Calendar className="w-5 h-5" />,
      title: 'Đặt lịch hẹn',
      description: `${config.urgency} để được bác sĩ khám và tư vấn.`
    },
    {
      icon: <MapPin className="w-5 h-5" />,
      title: 'Tìm bác sĩ da liễu',
      description: 'Chọn bác sĩ có chứng chỉ hành nghề da liễu uy tín.'
    },
    {
      icon: <Phone className="w-5 h-5" />,
      title: 'Chuẩn bị khám',
      description: 'Mang theo ảnh da, danh sách sản phẩm đang dùng và lịch sử dị ứng.'
    }
  ];

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
      <div className="bg-[#f5eee0] rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className={`${config.bgColor} border-b-4 ${config.borderColor} p-6 rounded-t-2xl`}>
          <div className="flex items-start justify-between">
            <div className="flex items-start gap-4">
              <div className={`w-16 h-16 ${config.iconColor} bg-white rounded-full flex items-center justify-center flex-shrink-0 animate-pulse`}>
                <AlertTriangle className="w-8 h-8" />
              </div>
              <div>
                <h2 className={`text-2xl font-bold ${config.titleColor}`}>
                  {config.title}
                </h2>
                <p className={`${config.textColor} mt-2 font-semibold`}>
                  {config.message}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="w-10 h-10 rounded-full bg-white/50 hover:bg-white flex items-center justify-center transition-colors flex-shrink-0"
            >
              <X className="w-5 h-5 text-gray-700" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Detected Issues */}
          <div>
            <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
              <span className="w-6 h-6 bg-[#3e5d89] text-white rounded-full flex items-center justify-center text-xs">!</span>
              Dấu hiệu phát hiện
            </h3>
            <div className="bg-white rounded-xl p-4 border-2 border-gray-200">
              <ul className="space-y-2">
                {issues.map((issue, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <span className={`${config.iconColor} mt-0.5`}>•</span>
                    <span className="text-gray-700">{issue}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Why See a Doctor */}
          <div>
            <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
              <Heart className="w-5 h-5 text-[#3e5d89]" />
              Tại sao nên gặp bác sĩ?
            </h3>
            <div className="bg-blue-50 rounded-xl p-4 border border-blue-200">
              <ul className="space-y-2 text-sm text-blue-900">
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 font-bold">✓</span>
                  <span><strong>Chẩn đoán chính xác:</strong> Bác sĩ có thể xác định nguyên nhân chính xác và loại trừ các vấn đề nghiêm trọng.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 font-bold">✓</span>
                  <span><strong>Điều trị đúng cách:</strong> Tránh tự điều trị gây tổn thương da hoặc để lại sẹo lâu dài.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 font-bold">✓</span>
                  <span><strong>Phòng ngừa biến chứng:</strong> Điều trị kịp thời giúp ngăn ngừa sẹo lõm, đốm đen, hoặc lây lan mụn viêm.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 font-bold">✓</span>
                  <span><strong>Kê đơn thuốc:</strong> Nhiều trường hợp cần thuốc kê đơn (retinoid, kháng sinh) mà chỉ bác sĩ mới kê được.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Recommendations */}
          <div>
            <h3 className="font-bold text-gray-900 mb-3">
              📋 Khuyến nghị hành động
            </h3>
            <div className="space-y-3">
              {recommendations.map((rec, index) => (
                <div key={index} className="bg-white rounded-xl p-4 border-2 border-gray-200 flex items-start gap-4">
                  <div className="w-10 h-10 bg-[#3e5d89]/10 rounded-full flex items-center justify-center text-[#3e5d89] flex-shrink-0">
                    {rec.icon}
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">{rec.title}</p>
                    <p className="text-sm text-gray-600 mt-1">{rec.description}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Important Warning */}
          <div className="bg-red-50 border-2 border-red-300 rounded-xl p-4">
            <p className="font-bold text-red-900 mb-2">
              ⚠️ Lưu ý quan trọng
            </p>
            <ul className="text-sm text-red-800 space-y-1">
              <li>• <strong>KHÔNG</strong> tự ý nặn mụn hoặc sử dụng kim châm mụn - có thể gây nhiễm trùng và sẹo.</li>
              <li>• <strong>KHÔNG</strong> tự mua thuốc kháng sinh hoặc corticoid bôi mà chưa có chỉ định của bác sĩ.</li>
              <li>• <strong>KHÔNG</strong> dùng quá nhiều sản phẩm cùng lúc - có thể làm da kích ứng nặng hơn.</li>
              <li>• <strong>NGỪNG NGAY</strong> nếu có triệu chứng dị ứng: sưng mặt, khó thở, nổi mề đay → GỌI CẤP CỨU.</li>
            </ul>
          </div>

          {/* What SkinSunny Can Do */}
          <div>
            <h3 className="font-bold text-gray-900 mb-3">
              💡 SkinSunny có thể giúp gì?
            </h3>
            <div className="bg-green-50 rounded-xl p-4 border border-green-200">
              <ul className="space-y-2 text-sm text-green-800">
                <li className="flex items-start gap-2">
                  <span className="text-green-600">✓</span>
                  <span>Theo dõi tiến trình da qua ảnh để chia sẻ với bác sĩ</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600">✓</span>
                  <span>Ghi chú phản ứng với sản phẩm và thuốc được kê</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600">✓</span>
                  <span>Hỗ trợ tuân thủ liệu trình điều trị của bác sĩ</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-green-600">✓</span>
                  <span>Xuất báo cáo để mang theo khi đi khám</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 px-6 py-3 border-2 border-gray-300 rounded-xl font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
            >
              Đã hiểu
            </button>
            <button
              onClick={() => {
                // Simulate opening booking or doctor finder
                window.open('https://www.google.com/search?q=bác+sĩ+da+liễu+gần+tôi', '_blank');
                onClose();
              }}
              className={`flex-1 px-6 py-3 rounded-xl font-semibold text-white transition-colors shadow-lg ${config.buttonColor}`}
            >
              Tìm bác sĩ da liễu
            </button>
          </div>

          {/* Disclaimer */}
          <div className="bg-gray-50 rounded-lg p-3 text-xs text-gray-600 text-center">
            SkinSunny là công cụ hỗ trợ, không thay thế tư vấn y tế chuyên nghiệp. 
            Phân tích AI có thể không chính xác 100%. Khi nghi ngờ, hãy gặp bác sĩ.
          </div>
        </div>
      </div>
    </div>
  );
}
