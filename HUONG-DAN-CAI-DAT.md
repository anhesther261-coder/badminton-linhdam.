# Cài đặt hệ thống đăng ký Badminton 2027

## 1. Tạo Google Sheet
1. Tạo một Google Sheets mới trong tài khoản Google của Ban tổ chức.
2. Sao chép ID trong URL: phần nằm giữa `/d/` và `/edit`.
3. Mở Extensions → Apps Script.

## 2. Đưa backend lên Apps Script
1. Mở file `Code.gs` trong repository này và sao chép toàn bộ nội dung vào trình soạn thảo Apps Script.
2. Vào Project Settings → Script Properties, thêm:
   - `SPREADSHEET_ID`: ID Google Sheet vừa tạo.
   - `ADMIN_KEY_BAOBINH`: khóa riêng của Bảo Bình.
   - `ADMIN_KEY_NHUNG`: khóa riêng của Cẩm Nhung.
   - `ADMIN_KEY_LAM`: khóa riêng của Bảo Lâm.
   - Đặt khóa trong Script Properties, không ghi giá trị khóa vào mã nguồn. Khóa `ADMIN_KEY` cũ không còn được chấp nhận khi bản Apps Script mới được triển khai.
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
- Gửi một hồ sơ thử nghiệm có thể chọn cả đơn và đôi; kiểm tra lệ phí đơn 200.000đ/VĐV, đôi 400.000đ/cặp, đơn + đôi 600.000đ.
- Chỉ gửi một hồ sơ cho cả cặp; kiểm tra MaCapDoi và trạng thái “Đã đăng ký cặp”.
- Thử đăng ký lại cùng cặp với thứ tự tên đảo ngược: hệ thống phải từ chối hồ sơ trùng.
- Mở `tra-cuu.html`, tra cứu bằng mã và số điện thoại tương ứng.
- Mở `quan-tri.html`, nhập khóa riêng của từng thành viên, cập nhật trạng thái thanh toán và trạng thái đăng ký.
- Tra cứu lại để chắc chắn thay đổi được hiển thị.
- Xóa hồ sơ thử nghiệm trước khi mở đăng ký chính thức.

## Lưu ý bảo mật và vận hành
- Không chia sẻ khóa của bất kỳ thành viên nào. Không đặt giá trị khóa trong mã nguồn website.
- Trang quản trị yêu cầu khóa mỗi lần tải danh sách/cập nhật.
- Dữ liệu vận động viên gồm số điện thoại; chỉ người được BTC phân công mới được truy cập Sheet.
- Ảnh QR và lệ phí hiện chưa được cấu hình. Không thông báo chuyển khoản cho đến khi BTC xác nhận thông tin chính thức.
- Một người đại diện đăng ký cho cả cặp; nội dung đơn và đôi có thể được lưu cùng hồ sơ. Phí đôi là 400.000đ/cặp.
- Cặp đủ tên hai VĐV được ghi nhận ngay, không yêu cầu hồ sơ đối ứng.
- Cặp chỉ xuất hiện trong danh sách thi đấu sau khi BTC duyệt thanh toán và xác nhận đăng ký. Hồ sơ cũ không bị xóa.
- Sau khi đổi quyền truy cập hoặc phiên bản Apps Script, cần kiểm tra lại deployment URL.

