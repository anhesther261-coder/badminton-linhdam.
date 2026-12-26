# Cập nhật ảnh VĐV

Ảnh không bắt buộc, không ảnh hưởng thanh toán. BTC cấp mã riêng cho từng VĐV, gửi riêng qua Zalo. Cấp lại mã thu hồi mã cũ. Ảnh lưu trong thư mục Drive mới không chia sẻ công khai, tối đa 3 MB/ảnh để phù hợp giới hạn serverless. Backend tạo tab AnhVDV2027 riêng khi cấp mã lần đầu; không chạy setup() và không sửa dữ liệu đăng ký cũ.

## Triển khai
1. Kiểm tra Code.gs đang chạy trên Apps Script, sao lưu bản hiện tại và đối chiếu các thay đổi. Đưa các thay đổi avatar vào bản đang chạy; giữ nguyên partner-directory.gs và Script Properties.
2. Deploy > Manage deployments > Edit > New version, giữ nguyên URL và quyền hiện có.
3. Kiểm tra tra cứu với hồ sơ thử nghiệm được BTC cho phép; adminList phải có avatarStatus; kiểm tra mã sai, thiếu đồng ý, VĐV đôi, tải xuống, thay ảnh, quyền truy cập ảnh và hồ sơ đăng ký cũ. Không dùng dữ liệu VĐV thật cho test ghi.
4. Sau khi backend xác nhận hoạt động, hợp nhất nhánh vào main và kiểm tra Vercel production. Frontend chỉ hiện phần ảnh khi có avatarStatus từ backend.

Nếu backend lỗi, rollback phiên bản Apps Script trước đó; không xóa tab ảnh hoặc hồ sơ.
