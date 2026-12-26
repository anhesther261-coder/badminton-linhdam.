# Cập nhật ảnh VĐV và trạng thái tìm đồng đội
- Ảnh chỉ xuất hiện trong màn hình báo đã nhận hồ sơ mới. Có thể bỏ qua; không cần mã nhập tay, ảnh không ảnh hưởng đăng ký. Nếu phản hồi đăng ký bị mất và phải xác minh lại bằng SĐT, không hiện nút ảnh (không đủ xác thực).
- Mỗi ảnh tối đa 3 MB để phù hợp giới hạn request/response. Token ký HMAC chỉ trả trong phản hồi đăng ký gốc, không công khai qua tra cứu. BTC có thể xem/tải bằng quyền quản trị.
- Dữ liệu ảnh lưu vào một spreadsheet và thư mục Drive mới riêng tư, do Apps Script tự tạo khi có ảnh đầu tiên. Không đưa định danh file hoặc token vào bảng đăng ký đang chia sẻ. Không chạy setup().
- Tìm đồng đội: trạng thái matched hiển thị công khai, không nhận lời mời mới, có thể mở tìm lại. Hồ sơ ẩn cũ vẫn ẩn; không thay đổi trạng thái cũ hoặc lời mời đã chấp nhận.
## Triển khai
1. Sao lưu và đối chiếu Apps Script đang chạy với Code.gs và partner-directory.gs. Chỉ áp dụng phần thay đổi, giữ Script Properties, URL và file khác.
2. Deploy > Manage deployments > Edit > New version, giữ URL và quyền truy cập đang dùng. Kiểm tra các endpoint cũ không thay đổi.
3. Test với dữ liệu giả lập/hồ sơ thử được BTC cho phép, không ghi vào hồ sơ VĐV thật: matchStatus, matchList, mời hồ sơ đã ghép (phải bị từ chối), tìm lại; đăng ký mới, token, ảnh đơn/đôi, không đồng ý, file sai, quản trị xem/tải.
4. Hợp nhất nhánh sau khi backend xác nhận hoạt động. Kiểm tra Vercel production. Nếu lỗi, rollback phiên bản trước; không xóa hồ sơ hay ảnh.

- Danh sách VĐV đã duyệt chỉ hiển thị ảnh thu nhỏ JPEG 96×96 nếu VĐV/phụ huynh tích thêm đồng ý công khai. Không trả ảnh gốc hoặc định danh Drive. BTC có nút gỡ ảnh công khai theo yêu cầu; không xóa bản gốc.

Production version 47 deployed 26/12/2026; retained existing matchedInvite flow from version 46 and main branch.
