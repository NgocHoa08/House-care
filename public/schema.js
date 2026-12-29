// Shared by the editor and API. Each item defines a label, input type and optional length.
export const groups = {
  general:['Thông tin chung','settings',{
    brand:'Tên thương hiệu',logo:['Logo','image'],title:'Tiêu đề trình duyệt',description:['Mô tả tìm kiếm','area'],
    phone:['Hotline','tel'],email:['Email','email'],address:'Địa chỉ trên bản đồ',
    facebook:['Facebook','url'],youtube:['YouTube','url'],zalo:['Zalo','url'],
    home:'Menu trang chủ',about:'Menu giới thiệu',services:'Menu dịch vụ',process:'Menu quy trình',
    benefits:'Menu ưu điểm',reviews:'Menu đánh giá',map:'Menu bản đồ',contact:'Menu liên hệ'
  }],
  hero:['Ảnh bìa & khẩu hiệu','panels-top-left',{
    photo:['Ảnh bìa bên phải','image'],title:['Tiêu đề','text',31],accent:['Dòng nổi bật','text',28],slogan:['Khẩu hiệu','text',42],
    trust:['Cam kết về uy tín','text',28],speed:['Cam kết về tốc độ','text',28],price:['Cam kết về giá','text',28]
  }],
  quick:['Nút chọn nhanh','list-ordered',{title:['Tên nút','text',32],image:['Ảnh tròn','image'],service:['Dịch vụ tương ứng','service']},[0,5]],
  about:['Giới thiệu','users',{
    image:['Ảnh giới thiệu','image'],title:'Tiêu đề',lead:'Chữ viết tay',accent:'Tên nổi bật',end:'Cuối tiêu đề',
    problem:['Vấn đề','area'],concern:['Nhu cầu','area'],answer:'Giải pháp',detail:['Chi tiết','area'],story:['Giới thiệu thêm','area']
  }],
  headings:['Tiêu đề các mục','pencil',{
    services:'Tiêu đề dịch vụ',solution:'Dòng phụ dịch vụ',book:'Nút đặt lịch',process:'Tiêu đề quy trình',subtitle:'Dòng phụ quy trình',
    values:'Tiêu đề giá trị',promise:'Dòng phụ giá trị',image:['Ảnh minh họa giá trị','image'],reviews:'Tiêu đề đánh giá',projects:'Tiêu đề dự án'
  }],
  services:['Dịch vụ','wrench',{title:'Tên dịch vụ',description:['Mô tả','area'],image:['Ảnh dịch vụ','image']},[1,60]],
  steps:['Quy trình','list-ordered',{title:'Tên bước',description:['Mô tả','area']},[1,12]],
  values:['Giá trị','heart',{title:'Nội dung cam kết'},[1,9]],
  team:['Ưu điểm & đội ngũ','users',{
    image:['Ảnh ưu điểm','image'],title:'Tiêu đề ưu điểm',accent:'Chữ nổi bật',description:['Giới thiệu','area'],
    teamTitle:'Tiêu đề đội ngũ',teamAccent:'Tên đội ngũ',teamPhoto:['Ảnh đội ngũ','image'],teamText:['Mô tả đội ngũ','area']
  }],
  benefits:['Danh sách ưu điểm','circle-check',{title:'Ưu điểm',description:['Mô tả','area']},[1,20]],
  reviews:['Đánh giá','star',{title:'Khách hàng',role:'Vai trò',rating:['Số sao','rating'],description:['Nhận xét','area'],image:['Chân dung','image']},[0,100]],
  projects:['Hình ảnh dự án','images',{title:'Tên dự án',image:['Ảnh dự án','image']},[0,100]],
  contact:['Biểu mẫu liên hệ','phone',{
    image:['Ảnh bên phải','image'],title:'Tiêu đề',name:'Nhãn họ tên',phone:'Nhãn điện thoại',choices:'Nhãn chọn dịch vụ',
    note:'Nhãn ghi chú',send:'Nút gửi',success:['Thông báo thành công','area'],follow:'Tiêu đề mạng xã hội'
  }]
}
export const statuses = ['Mới','Đã liên hệ','Đã hẹn','Hoàn tất','Đã hủy']
export function spec(field){
  const [label,type='text',max=type==='area'?1400:type==='url'?500:120]=Array.isArray(field)?field:[field]
  return {label,type,max}
}
export function normalizePhone(phone){
  return phone.replace(/[. ()-]/g,'').replace(/^\+84/,'0')
}
export function validPhone(phone){
  return /^(?:0[35789]\d{8}|02\d{9}|1[89]00\d{4,6})$/.test(normalizePhone(phone))
}
