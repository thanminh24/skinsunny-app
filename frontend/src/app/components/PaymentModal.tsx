import { useState } from 'react';
import { X, CreditCard, QrCode, Check, Lock } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';

interface PaymentModalProps {
  isOpen: boolean;
  plan: {
    duration: string;
    price: number;
  };
  onClose: () => void;
  onPaymentSuccess: () => void;
}

type PaymentMethod = 'qr' | 'card';

export function PaymentModal({ isOpen, plan, onClose, onPaymentSuccess }: PaymentModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qr');
  const [cardDetails, setCardDetails] = useState({
    number: '',
    name: '',
    expiry: '',
    cvv: ''
  });
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const formatCardNumber = (value: string) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    const matches = v.match(/\d{4,16}/g);
    const match = (matches && matches[0]) || '';
    const parts = [];

    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }

    if (parts.length) {
      return parts.join(' ');
    } else {
      return value;
    }
  };

  const formatExpiry = (value: string) => {
    const v = value.replace(/\s+/g, '').replace(/[^0-9]/gi, '');
    if (v.length >= 2) {
      return v.slice(0, 2) + '/' + v.slice(2, 4);
    }
    return v;
  };

  const handleCardInputChange = (field: string, value: string) => {
    if (field === 'number') {
      setCardDetails({ ...cardDetails, [field]: formatCardNumber(value) });
    } else if (field === 'expiry') {
      setCardDetails({ ...cardDetails, [field]: formatExpiry(value) });
    } else if (field === 'cvv') {
      setCardDetails({ ...cardDetails, [field]: value.replace(/[^0-9]/gi, '').slice(0, 3) });
    } else {
      setCardDetails({ ...cardDetails, [field]: value });
    }
  };

  const handlePayment = () => {
    if (paymentMethod === 'card') {
      if (!cardDetails.number || !cardDetails.name || !cardDetails.expiry || !cardDetails.cvv) {
        toast.error('Vui lòng điền đầy đủ thông tin thẻ');
        return;
      }

      if (cardDetails.number.replace(/\s/g, '').length !== 16) {
        toast.error('Số thẻ không hợp lệ');
        return;
      }

      if (cardDetails.cvv.length !== 3) {
        toast.error('CVV không hợp lệ');
        return;
      }
    }

    setIsProcessing(true);

    // Simulate payment processing
    setTimeout(() => {
      setIsProcessing(false);
      onPaymentSuccess();
    }, 3000);
  };

  // Generate QR code data
  const qrData = JSON.stringify({
    service: 'SkinSunny Pro',
    amount: plan.price,
    duration: `${plan.duration} tháng`,
    transactionId: `SS-${Date.now()}`
  });

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
      <div className="bg-[#f5eee0] rounded-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="bg-[#3e5d89] text-white p-6 rounded-t-2xl flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold">Thanh toán</h2>
            <p className="text-blue-100 text-sm mt-1">
              Gói {plan.duration} tháng - {plan.price.toLocaleString('vi-VN')}đ
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center hover:bg-white/20 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Payment Method Selection */}
          <div>
            <h3 className="font-bold text-gray-900 mb-3">Chọn phương thức thanh toán</h3>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => setPaymentMethod('qr')}
                className={`p-4 rounded-xl border-2 transition-all ${
                  paymentMethod === 'qr'
                    ? 'border-[#3e5d89] bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <QrCode className={`w-8 h-8 mx-auto mb-2 ${
                  paymentMethod === 'qr' ? 'text-[#3e5d89]' : 'text-gray-400'
                }`} />
                <p className={`text-sm font-semibold ${
                  paymentMethod === 'qr' ? 'text-[#3e5d89]' : 'text-gray-600'
                }`}>
                  QR Code
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Momo, ZaloPay
                </p>
              </button>

              <button
                onClick={() => setPaymentMethod('card')}
                className={`p-4 rounded-xl border-2 transition-all ${
                  paymentMethod === 'card'
                    ? 'border-[#3e5d89] bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <CreditCard className={`w-8 h-8 mx-auto mb-2 ${
                  paymentMethod === 'card' ? 'text-[#3e5d89]' : 'text-gray-400'
                }`} />
                <p className={`text-sm font-semibold ${
                  paymentMethod === 'card' ? 'text-[#3e5d89]' : 'text-gray-600'
                }`}>
                  Thẻ tín dụng
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Visa, Mastercard
                </p>
              </button>
            </div>
          </div>

          {/* QR Code Payment */}
          {paymentMethod === 'qr' && (
            <div className="bg-white rounded-xl p-6 border-2 border-[#3e5d89]">
              <div className="text-center">
                <div className="bg-white p-4 rounded-lg inline-block mb-4">
                  <QRCodeSVG
                    value={qrData}
                    size={200}
                    level="H"
                    includeMargin={true}
                  />
                </div>
                <h4 className="font-bold text-gray-900 mb-2">Quét mã QR để thanh toán</h4>
                <p className="text-sm text-gray-600 mb-4">
                  Mở ứng dụng Momo hoặc ZaloPay và quét mã QR trên
                </p>
                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-sm text-blue-900">
                    <strong>Số tiền:</strong> {plan.price.toLocaleString('vi-VN')}đ
                  </p>
                  <p className="text-sm text-blue-900 mt-1">
                    <strong>Nội dung:</strong> SkinSunny Pro {plan.duration} tháng
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Card Payment */}
          {paymentMethod === 'card' && (
            <div className="space-y-4">
              <div className="bg-gradient-to-br from-[#3e5d89] to-[#2d4666] rounded-xl p-6 text-white min-h-48 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -mr-16 -mt-16"></div>
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-8">
                    <div className="w-12 h-10 bg-yellow-400 rounded opacity-80"></div>
                    <p className="text-xs opacity-75">PRO</p>
                  </div>
                  <p className="text-lg tracking-wider mb-6 font-mono">
                    {cardDetails.number || '•••• •••• •••• ••••'}
                  </p>
                  <div className="flex justify-between items-end">
                    <div>
                      <p className="text-xs opacity-75 mb-1">Chủ thẻ</p>
                      <p className="font-semibold text-sm uppercase">
                        {cardDetails.name || 'TÊN CHỦ THẺ'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs opacity-75 mb-1">Hết hạn</p>
                      <p className="font-semibold text-sm">
                        {cardDetails.expiry || 'MM/YY'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">
                    Số thẻ
                  </label>
                  <input
                    type="text"
                    placeholder="1234 5678 9012 3456"
                    value={cardDetails.number}
                    onChange={(e) => handleCardInputChange('number', e.target.value)}
                    maxLength={19}
                    className="w-full px-4 py-3 rounded-lg border-2 border-gray-300 focus:border-[#3e5d89] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">
                    Tên chủ thẻ
                  </label>
                  <input
                    type="text"
                    placeholder="NGUYEN VAN A"
                    value={cardDetails.name}
                    onChange={(e) => handleCardInputChange('name', e.target.value.toUpperCase())}
                    className="w-full px-4 py-3 rounded-lg border-2 border-gray-300 focus:border-[#3e5d89] focus:outline-none uppercase"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">
                      Ngày hết hạn
                    </label>
                    <input
                      type="text"
                      placeholder="MM/YY"
                      value={cardDetails.expiry}
                      onChange={(e) => handleCardInputChange('expiry', e.target.value)}
                      maxLength={5}
                      className="w-full px-4 py-3 rounded-lg border-2 border-gray-300 focus:border-[#3e5d89] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-900 mb-2">
                      CVV
                    </label>
                    <input
                      type="text"
                      placeholder="123"
                      value={cardDetails.cvv}
                      onChange={(e) => handleCardInputChange('cvv', e.target.value)}
                      maxLength={3}
                      className="w-full px-4 py-3 rounded-lg border-2 border-gray-300 focus:border-[#3e5d89] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Security Notice */}
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <Lock className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
              <div className="text-sm text-green-800">
                <p className="font-semibold mb-1">Bảo mật thanh toán</p>
                <p>
                  Thông tin thanh toán của bạn được mã hóa SSL 256-bit và không được lưu trữ 
                  trên máy chủ của chúng tôi.
                </p>
              </div>
            </div>
          </div>

          {/* Payment Button */}
          <button
            onClick={handlePayment}
            disabled={isProcessing}
            className={`w-full py-4 rounded-xl font-bold text-white transition-all ${
              isProcessing
                ? 'bg-gray-400 cursor-not-allowed'
                : 'bg-[#3e5d89] hover:bg-[#2d4666] shadow-lg'
            }`}
          >
            {isProcessing ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-5 h-5 border-3 border-white border-t-transparent rounded-full animate-spin"></div>
                Đang xử lý...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <Check className="w-5 h-5" />
                Thanh toán {plan.price.toLocaleString('vi-VN')}đ
              </span>
            )}
          </button>

          <p className="text-xs text-center text-gray-500">
            Bằng cách thanh toán, bạn đồng ý với{' '}
            <a href="#" className="text-[#3e5d89] underline">Điều khoản dịch vụ</a>
            {' '}và{' '}
            <a href="#" className="text-[#3e5d89] underline">Chính sách hoàn tiền</a>.
          </p>
        </div>
      </div>
    </div>
  );
}
