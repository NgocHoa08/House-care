# House Care

Website dịch vụ sửa chữa nhà cửa bằng tiếng Việt. Giao diện dùng ảnh trong thư mục gốc, phông chữ và biểu tượng cục bộ. Máy chủ dùng Node.js 24 và SQLite. Không cần cài máy chủ cơ sở dữ liệu riêng.

## Mở trên máy tính

1. Dùng Node.js 24 trở lên. Mở `Chay-House-Care.cmd` trên Windows hoặc chạy `npm start` trong thư mục dự án. Giữ cửa sổ này mở. Nếu máy chủ đã chạy thì mở trực tiếp các liên kết bên dưới.
2. Vào [trang chủ](http://127.0.0.1:3010/) hoặc [trang quản trị](http://127.0.0.1:3010/admin).
3. Tài khoản là `admin`. Khi tạo dữ liệu lần đầu, máy chủ ghi tên đăng nhập và mật khẩu ngẫu nhiên vào hai dòng trong `.data/access.txt`. Mở bằng trình soạn thảo văn bản trên máy đang chạy web.
4. Vào **Tài khoản → Đổi mật khẩu** và lưu mật khẩu mới ở nơi riêng tư. Sau khi đổi, tệp mật khẩu ban đầu sẽ bị xóa và mọi phiên đăng nhập sẽ kết thúc. Phiên đăng nhập có thời hạn 8 giờ.
5. Nhấn Ctrl+C để dừng máy chủ trong cửa sổ đã khởi động. Nếu gặp lỗi EADDRINUSE, kiểm tra trang đã mở được chưa trước khi chạy thêm một bản.

## Sử dụng

- Khách chọn dịch vụ, nhập tên, điện thoại và có thể thêm địa chỉ, ngày giờ mong muốn theo giờ Việt Nam. Khi lưu thành công, trang trả về mã yêu cầu. Nếu mất kết nối sau khi máy chủ đã lưu, gửi lại cùng nội dung ngay trong biểu mẫu đang mở sẽ trả về mã cũ. Nhân viên liên hệ để xác nhận lịch.
- Trong **Yêu cầu tư vấn**, danh sách và số lượng tự cập nhật khi khách gửi. Có thể bật thông báo hệ thống trên trình duyệt có hỗ trợ và giữ tab quản trị mở. Nếu mất kết nối, trang tự thử lại. Yêu cầu gửi khi tab đóng vẫn lưu trên máy chủ và hiển thị khi đăng nhập lại.
- Có thể tìm không dấu theo tên, số điện thoại, địa chỉ, dịch vụ, lịch hoặc lời nhắn, lọc theo trạng thái, mở từng yêu cầu để gọi điện, ghi chú nội bộ, cập nhật trạng thái hoặc xóa. **Xuất CSV** xuất đúng danh sách đang lọc.
- **Thông tin chung** quản lý tên, logo, thông tin tìm kiếm, hotline, email, địa chỉ, menu và các đường dẫn mạng xã hội. Để trống URL để ẩn liên kết. Bản đồ sử dụng địa chỉ đã lưu, cần kết nối Internet khi mở.
- Các mục nội dung quản lý ảnh bìa, khẩu hiệu, phần giới thiệu, tiêu đề, dịch vụ, nút chọn nhanh, quy trình, cam kết, đội ngũ, ưu điểm, đánh giá, dự án và biểu mẫu. Có thể thay ảnh bằng PNG, JPG hoặc WebP tối đa 5 MB mỗi ảnh. Tối đa 5 nút chọn nhanh. Cần đổi liên kết của nút trước khi xóa dịch vụ liên quan.
- Bấm **Lưu thay đổi** để cập nhật. Thao tác đổi thứ tự và xóa có hiệu lực ngay. Tải lại trang khách để xem thay đổi. Nếu hai cửa sổ cùng chỉnh một phiên bản cũ, hệ thống yêu cầu tải lại để tránh ghi đè.
- Số điện thoại, email, địa chỉ và đánh giá ban đầu dựa trên bản thiết kế. Hãy xác minh trước khi công bố. Form lưu và quản lý yêu cầu tại website. Chưa tích hợp dịch vụ gửi SMS, email hay Zalo tự động.

## Dữ liệu và triển khai

- Chỉ thư mục `public` và các đường dẫn API, ảnh tải lên được phục vụ. Không chia sẻ thư mục `.data`. Cơ sở dữ liệu `.data/housecare.sqlite` chứa nội dung, ảnh tải lên, tài khoản và thông tin liên hệ của khách. Dừng máy chủ rồi sao lưu cả thư mục dữ liệu vào nơi riêng tư. Xóa mục khỏi trang không tự xóa tệp ảnh đã tải khỏi cơ sở dữ liệu.
- `seed.mjs` chỉ khởi tạo nội dung ở lần chạy đầu. Các lần sau quản lý nội dung tại trang admin. Không xóa dữ liệu để cập nhật nội dung.
- Máy chủ mặc định chỉ nghe tại 127.0.0.1. Biến môi trường hỗ trợ gồm `PORT`, `HOST`, `DATA_DIR`, `ADMIN_PASSWORD` (12–128 ký tự, chỉ dùng khi khởi tạo lần đầu) và `SECURE_COOKIE=1` khi dùng HTTPS.
- Xem [hướng dẫn triển khai](DEPLOY.md) để chạy trên hosting có HTTPS và ổ lưu trữ bền vững.

## Kiểm thử và tài nguyên

- `npm test` chạy các bài kiểm tra API bằng Node.js với thư mục dữ liệu tạm.
- `python -m pip install playwright`, sau đó `python tests/browser.py` chạy thử trên Google Chrome đã cài. Bài kiểm tra dùng máy chủ riêng ở cổng ngẫu nhiên, thay trang bản đồ bên ngoài bằng nội dung thử và không ghi dữ liệu vào website đang dùng.
- Tài nguyên cần để chạy đã ở trong `public`. Chỉ khi cần tách lại ảnh từ thiết kế gốc và tạo lại phông chữ, biểu tượng mới cần FFmpeg, `npm ci` và `npm run assets`. Các tệp PNG gốc không bị sửa.
