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
- Gửi một hồ sơ thử nghiệm có thể chọn cả đơn và đôi; kiểm tra lệ phí = 200.000đ × số nội dung đã chọn.
- Gửi hồ sơ đồng đội thứ hai với tên/số điện thoại đối ứng; kiểm tra cột MaCapDoi và TrangThaiCapDoi chuyển thành “Đã ghép cặp”.
- Thử một cặp khai sai số điện thoại hoặc tên để chắc chắn không tự ghép nhầm.
- Mở `tra-cuu.html`, tra cứu bằng mã và số điện thoại tương ứng.
- Mở `quan-tri.html`, nhập khóa riêng của từng thành viên, cập nhật trạng thái thanh toán và trạng thái đăng ký.
- Tra cứu lại để chắc chắn thay đổi được hiển thị.
- Xóa hồ sơ thử nghiệm trước khi mở đăng ký chính thức.

## Lưu ý bảo mật và vận hành
- Không chia sẻ khóa của bất kỳ thành viên nào. Không đặt giá trị khóa trong mã nguồn website.
- Trang quản trị yêu cầu khóa mỗi lần tải danh sách/cập nhật.
- Dữ liệu vận động viên gồm số điện thoại; chỉ người được BTC phân công mới được truy cập Sheet.
- Ảnh QR và lệ phí hiện chưa được cấu hình. Không thông báo chuyển khoản cho đến khi BTC xác nhận thông tin chính thức.
- Mỗi vận động viên có một hồ sơ; nội dung đơn và đôi được lưu cùng hồ sơ. Phí được tính 200.000đ cho mỗi nội dung.
- Cặp đôi chỉ chuyển sang “Đã ghép cặp” khi hai vận động viên đăng ký đối ứng bằng đúng họ tên, số điện thoại, nội dung đôi và nhóm tuổi.
- Nếu một bên chưa đăng ký hoặc thông tin không khớp, trạng thái giữ “Chờ đồng đội đăng ký”.
- Sau khi đổi quyền truy cập hoặc phiên bản Apps Script, cần kiểm tra lại deployment URL.
