# Triển khai House Care trên Vercel và Supabase

## 1. Tạo cơ sở dữ liệu Supabase

1. Mở [Supabase Dashboard](https://supabase.com/dashboard), tạo dự án riêng và lưu mật khẩu cơ sở dữ liệu vào nơi an toàn.
2. Khi dự án đã sẵn sàng, chọn **Connect → Transaction pooler**. Sao chép chuỗi PostgreSQL cổng `6543`. Dùng đúng máy chủ và mã dự án hiển thị trong bảng điều khiển.
3. Thay toàn bộ `[YOUR-PASSWORD]` bằng mật khẩu cơ sở dữ liệu. Mã hóa URL các ký tự đặc biệt trong phần mật khẩu, chẳng hạn `@` thành `%40`. Không gửi chuỗi này qua chat hoặc đưa vào GitHub.

[Hướng dẫn kết nối PostgreSQL của Supabase](https://supabase.com/docs/guides/database/connecting-to-postgres) giải thích cách chọn pooler cho serverless. Ứng dụng kết nối từ máy chủ qua TLS và không cần khóa API phía trình duyệt.

## 2. Nhập dự án trên Vercel

Chọn kho [NgocHoa08/House-care](https://github.com/NgocHoa08/House-care) và nhánh `main`. Nếu đã mở màn hình New Project trước khi cập nhật mã nguồn, tải lại trang để nhận commit mới.

| Mục | Giá trị |
| --- | --- |
| Project Name | `house-care` hoặc tên còn trống |
| Root Directory | `./` |
| Application Preset / Framework Preset | **Other** |
| Build and Output Settings | Giữ mặc định. `vercel.json` chọn thư mục `public` và định tuyến tới `api/handler.js` |
| Node.js | 24.x theo `package.json` |

Trong **Environment Variables**, chọn **Production** cho từng biến và đánh dấu nhạy cảm nếu có tùy chọn.

| Key | Value |
| --- | --- |
| `DATABASE_URL` | Chuỗi Transaction pooler đã điền mật khẩu ở bước 1 |
| `ADMIN_PASSWORD` | Mật khẩu đăng nhập quản trị do bạn tự đặt, 12–128 ký tự, khác mật khẩu cơ sở dữ liệu |

Bấm **Deploy**. Để chạy bản Preview, dùng một dự án Supabase thử nghiệm riêng và mật khẩu riêng. Nếu đổi biến sau khi triển khai, hãy **Redeploy**. Không đưa bí mật vào biến có tiền tố công khai.

Bản Vercel tự bật cookie HTTPS. Mã phiên ngẫu nhiên được lưu dưới dạng băm trong PostgreSQL. Không cần `SESSION_SECRET`, `SECURE_COOKIE`, `DATA_DIR` hoặc thao tác chạy SQL thủ công. Lựa chọn gói Vercel theo [điều kiện sử dụng](https://vercel.com/docs/limits/fair-use-guidelines). Hobby chỉ dành cho mục đích cá nhân phi thương mại.

## 3. Xác nhận website hoạt động

1. Mở trang chủ. Lần gọi API đầu tiên tạo schema riêng `housecare`, bảy bảng nội bộ có RLS, nội dung ban đầu và tài khoản `admin`. Bản cũ tự bổ sung bảng `email_settings`. Tài khoản PostgreSQL cần quyền tạo schema và bảng. Không thêm `housecare` vào danh sách schema công khai của Data API. Không có dữ liệu SQLite cục bộ nào được gửi lên tự động.
2. Mở `/admin` trên cùng tên miền. Đăng nhập với tên `admin` và mật khẩu đã đặt. Biến `ADMIN_PASSWORD` chỉ dùng khi khởi tạo. Để thay mật khẩu sau đó, dùng **Tài khoản → Đổi mật khẩu**. Khi đổi, các phiên hiện tại hết hiệu lực.
3. Giữ trang quản trị mở, dùng điện thoại gửi yêu cầu thử rồi đối chiếu mã yêu cầu. Trang quản trị kiểm tra thay đổi mỗi 5 giây khi trình duyệt hoạt động. Khi có yêu cầu mới, danh sách và bộ đếm tự cập nhật. Có thể chọn **Bật thông báo** trên trình duyệt hỗ trợ. Khi đóng tab, yêu cầu vẫn được lưu.
4. Kiểm tra cập nhật trạng thái, ghi chú, ảnh và tải lại trang. Nội dung và ảnh tải lên nằm trong PostgreSQL. Mỗi ảnh tối đa 4 MB. Kiểm tra dung lượng và sao lưu trên Supabase định kỳ.
5. Trước khi dùng với khách hàng thật, xác minh hotline, địa chỉ, email, hình ảnh và đánh giá ban đầu.

Nếu trang báo lỗi kết nối, kiểm tra biến Production, mật khẩu, quyền truy cập và trạng thái Supabase. Mở Vercel → Logs để xem mã lỗi. Nếu máy chủ cơ sở dữ liệu dùng CA riêng, có thể đặt `DATABASE_CA` bằng chứng chỉ CA dạng PEM do nhà cung cấp cấp. Không tắt kiểm tra TLS.

<a id="gmail"></a>
## Nhận yêu cầu qua Gmail

1. Trên PostgreSQL, đặt biến máy chủ `MAIL_ENCRYPTION_KEY` bằng 32 byte ngẫu nhiên dạng 64 ký tự hex. Có thể tạo bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Trên Vercel lưu dưới dạng Sensitive cho Production và triển khai lại. Giữ khóa riêng cho từng môi trường. SQLite mặc định tạo tệp `mail.key` trong thư mục dữ liệu. Nếu đổi hoặc mất khóa, cần nhập lại mật khẩu ứng dụng.
2. Bật xác minh 2 bước cho Gmail gửi thư và [tạo mật khẩu ứng dụng](https://myaccount.google.com/apppasswords) tên House Care. Xem [điều kiện của Google](https://support.google.com/accounts/answer/185833?hl=vi) nếu tùy chọn không xuất hiện.
3. Mở **Quản trị → Email nhận yêu cầu**. Điền Gmail gửi, mật khẩu ứng dụng 16 ký tự và email nhận. Dùng hộp thư được phép nhận thông tin khách hàng. Bấm **Lưu thiết lập** rồi **Gửi thư thử**. Kiểm tra cả thư rác. Sau khi nhận được thư, bật **Tự động gửi email khi có yêu cầu mới** và lưu lại.
4. Thư gồm mã yêu cầu, tên, điện thoại, dịch vụ, địa chỉ, lịch hẹn và lời nhắn. Máy chủ gửi qua SMTP Gmail với TLS cổng 465. Yêu cầu được lưu trước khi gửi. Khi gửi lỗi, kiểm tra kết quả gần nhất ở mục email và xử lý yêu cầu trong admin. Hệ thống không tự gửi lại thư lỗi. Ngắt kết nối sẽ xóa thiết lập trên web. Để thu hồi mật khẩu ứng dụng, xóa mật khẩu đó trong tài khoản Google.

## Máy chủ riêng với SQLite

1. Chọn máy chủ hỗ trợ Node.js 24 trở lên hoặc Docker và có ổ lưu trữ lâu dài. Trang tĩnh hoặc dịch vụ xóa ổ đĩa sau mỗi lần triển khai sẽ không giữ được các yêu cầu.
2. Giải nén và chạy bằng Dockerfile hoặc chạy `npm ci` rồi `node server.mjs` ở thư mục có tệp này. Chạy một tiến trình để quản lý phiên đăng nhập và kết nối trực tiếp.
3. Gắn một volume bền vững, cho phép tài khoản chạy Node ghi vào đó. Đặt `DATA_DIR` bằng đường dẫn đến volume. Dockerfile dùng `/data` và tài khoản `node`. Khi dùng Node trực tiếp hãy đặt thêm `HOST=0.0.0.0`, `SECURE_COOKIE=1` và `PORT` theo cổng nội bộ của nhà cung cấp.
4. Trước lần chạy đầu, lưu `ADMIN_PASSWORD` trong mục biến bí mật của dịch vụ. Dùng một mật khẩu riêng từ 12 đến 128 ký tự. Nếu bỏ trống, lần đầu ứng dụng sẽ tạo tệp access.txt trong thư mục dữ liệu. Tên đăng nhập là `admin`. Khi cơ sở dữ liệu đã có tài khoản, đổi mật khẩu trong admin.
5. Cấu hình tên miền với HTTPS. Nếu dùng proxy, giữ nguyên Host, tắt chế độ đệm cho `/api/events` và cho phép kết nối dài. Chỉ đặt `TRUST_PROXY=1` nếu máy chủ ứng dụng chỉ nhận từ một proxy tin cậy và proxy này ghi IP khách ở cuối X-Forwarded-For. Nếu không, các yêu cầu qua proxy có thể dùng chung hạn mức. Không mở trực tiếp cổng nội bộ ra Internet.
6. Sử dụng `GET /api/site` làm kiểm tra tình trạng dịch vụ. Sao lưu volume định kỳ. Có thể dừng tiến trình và sao lưu cả thư mục dữ liệu.
