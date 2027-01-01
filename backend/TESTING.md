# Cách kiểm tra các module có hoạt động không

## 1) Kiểm tra nhanh toàn hệ thống

```bash
cd skinsunny-backend
python bootstrap.py --serve
```

Mở Swagger:

```text
http://localhost:8000/docs
```

Hoặc kiểm tra tự động các endpoint chính:

```bash
python scripts/e2e_smoke.py
```

Các luồng nên test theo thứ tự:
1. `POST /api/v1/auth/register`
2. `POST /api/v1/auth/verify-otp`
3. `POST /api/v1/auth/login`
4. Dán access token vào nút **Authorize**
5. `POST /api/v1/captures`
6. `POST /api/v1/captures/{capture_id}/analyze`
7. `GET /api/v1/history`
8. `POST /api/v1/products/scan`
9. `POST /api/v1/products/scan-ocr`
10. `GET /api/v1/dashboard/home`

## 1.1) Kiểm tra upload ảnh capture thật

Trong Swagger, gọi:

```text
POST /api/v1/captures/upload
```

Chọn file JPEG/PNG/WEBP, sau đó lấy `id` trả về và gọi:

```text
POST /api/v1/captures/{capture_id}/analyze
```

## 2) Kiểm tra từng module bằng Smoke Test

```bash
pytest -q tests/smoke_test.py
```

Hoặc chạy toàn bộ test:

```bash
pytest -q
```

Mục đích:
- xác nhận app import được
- router mount được
- app khởi động không lỗi

## 3) Kiểm tra AI face analysis module

```bash
pytest -q tests/test_face_analysis_engine.py
```

Test fallback khi bật model thật nhưng thiếu runtime/model:

```bash
pytest -q tests/test_face_analysis_engine_real_mode_fallback.py
```

Module pass khi:
- trả đủ score
- tạo đủ 5 vùng mặt
- có `model_version`
- có cảnh báo không phải chẩn đoán y khoa

### Test model-backed path local
Bật trong `.env`:

```env
FACE_AI_ENABLED=true
FACE_AI_MODEL_VERSION=hybrid-face-analysis-v1
FACE_SEGMENTATION_MODEL_PATH=/abs/path/to/segmentation-model.pth
FACE_CLASSIFIER_MODEL_PATH=/abs/path/to/export.pkl
```

Ví dụ với model weights local:

```env
FACE_AI_ENABLED=true
FACE_AI_MODEL_VERSION=merged-acne-face-analysis-v1
FACE_SEGMENTATION_MODEL_PATH=./models/acnes_model.pth
FACE_CLASSIFIER_MODEL_PATH=./models/face_problems_export.pkl
```

Cài thêm:

```bash
python -m pip install -r requirements-ai.txt
```

Sau đó tạo một capture có `image_url` trỏ tới file local hoặc `file:///abs/path/image.jpg`, rồi gọi:

```bash
POST /api/v1/captures/{capture_id}/analyze
```

Kiểm tra response:
- `model_version`
- `confidence_score`
- `detected_zones`
- `heatmap_url`

## 4) Kiểm tra OCR bằng VLM

### Chế độ mock để test module
Trong `.env`:

```env
VLM_OCR_PROVIDER=mock
```

Chạy test:

```bash
pytest -q tests/test_vlm_ocr.py
```

### Chế độ VLM thật
Trong `.env`:

```env
OPENROUTER_ENABLED=true
OPENROUTER_API_KEY=your_key
OPENROUTER_CHAT_MODEL=google/gemini-2.5-flash
VLM_OCR_PROVIDER=openrouter
VLM_OCR_MODEL=google/gemini-2.5-flash
```

Gọi API:

```json
POST /api/v1/products/scan-ocr
{
  "image_url": "https://.../product-label.jpg",
  "scan_method": "vlm_ocr"
}
```

Hoặc nếu OCR ngoài app đã có sẵn text thô:

```json
POST /api/v1/products/scan-ocr
{
  "raw_text": "Water, Glycerin, Niacinamide, Panthenol",
  "scan_method": "vlm_ocr"
}
```

Module pass khi:
- tạo hoặc match được product
- parse được danh sách ingredients
- tạo được `product_ingredients`
- ghi log vào `product_scan_logs`

## 5) Kiểm tra DB side-effect từng module

### Capture module
Sau khi analyze:
- có bản ghi ở `skin_captures`
- có bản ghi ở `skin_analyses`
- có snapshot ở `skin_metrics_history`

### Product OCR module
Sau khi scan OCR:
- có bản ghi ở `products`
- có bản ghi ở `ingredients`
- có bản ghi ở `product_ingredients`
- có log ở `product_scan_logs`

### Billing / notification side-effect
Sau khi analyze capture:
- `coin_transactions` tăng thêm 1 bản ghi
- `notification_logs` tăng thêm 1 bản ghi

## 6) Kiểm tra end-to-end bằng curl

```bash
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@skinsunny.app","password":"YOUR_DEMO_PASSWORD"}'
```

Thay `YOUR_DEMO_PASSWORD` bằng mật khẩu demo đã đặt khi cài đặt.
Lấy token rồi gọi tiếp:

```bash
curl -X POST http://localhost:8000/api/v1/products/scan-ocr \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer YOUR_TOKEN' \
  -d '{"raw_text":"Water, Glycerin, Niacinamide, Panthenol","scan_method":"vlm_ocr"}'
```

## 7) Khi nào coi như module hỏng

- API 500
- response thiếu field chính
- DB không sinh side-effect mong đợi
- response AI không có `model_version`
- OCR không trả được ingredient list dù input text đơn giản

## 8) Khuyến nghị thực tế

- Dev local: test bằng `mock` trước
- Staging: bật `openrouter` cho VLM OCR thật
- Face AI local: chỉ bật khi máy có đủ dependency/model weights
- Không dùng output face analysis như kết luận y khoa; đây là phân tích tình trạng da cho skincare app
