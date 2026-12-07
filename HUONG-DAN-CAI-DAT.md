# Cài đặt hệ thống đăng ký Badminton 2027

## 1. Tạo Google Sheet
1. Tạo một Google Sheets mới trong tài khoản Google của Ban tổ chức.
2. Sao chép ID trong URL: phần nằm giữa `/d/` và `/edit`.
3. Mở Extensions → Apps Script.

## 2. Đưa backend lên Apps Script
1. Mở file `Code.gs` trong repository này và sao chép toàn bộ nội dung vào trình soạn thảo Apps Script.
2. Vào Project Settings → Script Properties, thêm:
   - `SPREADSHEET_ID`: ID Google Sheet vừa tạo.
   - `ADMIN_KEY`: một chuỗi bí mật dài, khó đoán; không dùng mật khẩu đang sử dụng ở nơi khác.
3. Chọn hàm `setup` và Run một lần; cấp quyền để tạo tab `DangKy2027` và hàng tiêu đề.

## 3. Triển khai Web App
1. Deploy → New deployment → Web app.
2. Execute as: Me.
3. Who has access: Anyone.
4. Deploy và sao chép URL kết thúc bằng `/exec`.

## 4. Kết nối website
Thay chuỗi `DAN_URL_WEB_APP_APPS_SCRIPT_SAU_KHI_DEPLOY` bằng URL /exec vừa tạo trong:
- `dang-ky.html`
- `tra-cuu.html`
- `quan-tri.html`

Commit các thay đổi lên nhánh main. Vercel sẽ tự triển khai nếu đang kết nối với nhánh này.

## 5. Kiểm tra trước khi công bố
- Gửi một hồ sơ thử nghiệm, kiểm tra mã LDNV27-0001 (hoặc mã tiếp theo) xuất hiện trong Sheet.
- Mở `tra-cuu.html`, tra cứu bằng mã và số điện thoại tương ứng.
- Mở `quan-tri.html`, nhập ADMIN_KEY, cập nhật trạng thái thanh toán và trạng thái đăng ký.
- Tra cứu lại để chắc chắn thay đổi được hiển thị.
- Xóa hồ sơ thử nghiệm trước khi mở đăng ký chính thức.

## Lưu ý bảo mật và vận hành
- Không chia sẻ ADMIN_KEY. Không đặt ADMIN_KEY trong mã nguồn website.
- Trang quản trị yêu cầu khóa mỗi lần tải danh sách/cập nhật.
- Dữ liệu vận động viên gồm số điện thoại; chỉ người được BTC phân công mới được truy cập Sheet.
- Ảnh QR và lệ phí hiện chưa được cấu hình. Không thông báo chuyển khoản cho đến khi BTC xác nhận thông tin chính thức.
- Hệ thống hiện lưu nội dung đăng ký và trạng thái; chưa tích hợp tải ảnh minh chứng giao dịch. Có thể bổ sung trường tải minh chứng sau khi thống nhất cách lưu trữ an toàn.
- Sau khi đổi quyền truy cập hoặc phiên bản Apps Script, cần kiểm tra lại deployment URL.
