# Đưa House Care lên mạng

Bản đóng gói chỉ gồm máy chủ, giao diện và nội dung ban đầu trong thiết kế. Tệp không chứa mật khẩu, dữ liệu cá nhân hoặc nội dung đã sửa trên máy cục bộ.

## Cấu hình dịch vụ

1. Chọn máy chủ hỗ trợ Node.js 24 trở lên hoặc Docker và có ổ lưu trữ lâu dài. Trang tĩnh hoặc dịch vụ xóa ổ đĩa sau mỗi lần triển khai sẽ không giữ được các yêu cầu.
2. Giải nén và chạy bằng Dockerfile hoặc dùng lệnh `node server.mjs` ở thư mục có tệp này. Không cần cài thư viện npm lúc chạy. Chạy một tiến trình để quản lý phiên đăng nhập và kết nối trực tiếp.
3. Gắn một volume bền vững, cho phép tài khoản chạy Node ghi vào đó. Đặt `DATA_DIR` bằng đường dẫn đến volume. Dockerfile dùng `/data` và tài khoản `node`. Khi dùng Node trực tiếp hãy đặt thêm `HOST=0.0.0.0`, `SECURE_COOKIE=1` và `PORT` theo cổng nội bộ của nhà cung cấp.
4. Trước lần chạy đầu, lưu `ADMIN_PASSWORD` trong mục biến bí mật của dịch vụ. Dùng một mật khẩu riêng từ 12 đến 128 ký tự. Nếu bỏ trống, lần đầu ứng dụng sẽ tạo tệp access.txt trong thư mục dữ liệu. Tên đăng nhập là `admin`. Khi cơ sở dữ liệu đã có tài khoản, đổi mật khẩu trong admin.
5. Cấu hình tên miền với HTTPS. Nếu dùng proxy, giữ nguyên Host, tắt chế độ đệm cho `/api/events` và cho phép kết nối dài. Chỉ đặt `TRUST_PROXY=1` nếu máy chủ ứng dụng chỉ nhận từ một proxy tin cậy và proxy này ghi IP khách ở cuối X-Forwarded-For. Nếu không, các yêu cầu qua proxy có thể dùng chung hạn mức. Không mở trực tiếp cổng nội bộ ra Internet.
6. Sử dụng `GET /api/site` làm kiểm tra tình trạng dịch vụ. Sao lưu volume định kỳ. Có thể dừng tiến trình và sao lưu cả thư mục dữ liệu.

## Kiểm tra trước khi chia sẻ

- Đăng nhập tại đường dẫn `/admin`. Xác minh thương hiệu, hotline, email, địa chỉ, nội dung, đánh giá và hình ảnh. Chỉ công bố thông tin đã xác nhận.
- Mở mục **Yêu cầu tư vấn**. Dòng **Đang nhận yêu cầu** cho biết kênh cập nhật đang kết nối. Có thể chọn **Bật thông báo** và cấp quyền cho trình duyệt trên máy quản lý. Giữ tab admin mở. Phiên đăng nhập có thời hạn 8 giờ.
- Dùng điện thoại qua 4G hoặc 5G truy cập tên miền, chọn dịch vụ, nhập số liên hệ, gửi thử. Đối chiếu mã trên trang xác nhận và mã trong quản trị. Đổi trạng thái, tải lại và kiểm tra dữ liệu vẫn còn.
- Yêu cầu được lưu trên máy chủ ngay cả khi không mở trang quản trị. Khi mở lại, mục **Mới** liệt kê những yêu cầu chưa xử lý. Chưa cấu hình gửi tin nhắn, email hay thông báo hệ thống khi đóng trang.
