const img = name => '/media/'+name+'.webp'
export const seed = {
  general: {
    brand:'House Care',logo:img('logo'),title:'House Care | Dịch vụ sửa chữa, chăm sóc nhà cửa',
    description:'Tư vấn sửa chữa điện nước, điều hòa, chống thấm, nội thất và cải tạo nhà tại Hà Nội.',
    phone:'0947 33 88 33',email:'support@housecare.com',address:'Số 12 Khuất Duy Tiến, P. Thanh Xuân, TP. Hà Nội',
    facebook:'',youtube:'',zalo:'',
    home:'Trang chủ',about:'Giới thiệu',services:'Dịch vụ',process:'Quy trình',benefits:'Ưu điểm',reviews:'Feedback',map:'Bản đồ',contact:'Liên hệ'
  },
  hero:{
    photo:img('hero'),title:'Dịch vụ sửa chữa',accent:'chăm sóc nhà cửa',slogan:'An tâm tận hưởng cuộc sống',
    trust:'Uy tín chuyên nghiệp',speed:'Phục vụ nhanh chóng',price:'Giá cả hợp lý'
  },
  quick:[
    ['Sửa chữa điện nước','light',2],['Sơn sửa nhà cửa','paint',6],['Vệ sinh nhà cửa','clean',7],
    ['Chăm sóc cảnh quan','garden',9],['Bảo trì thiết bị','ac',4]
  ].map(([title,image,id])=>({title,image:img(image),service:'s'+id})),
  about:{
    image:img('about'),title:'Nhà cũ không cần làm lại',lead:'Chỉ',accent:'House Care',end:'là đủ',
    problem:'Vòi nước rò rỉ, điện chập chờn, tường thấm ẩm, cửa cong vênh, đồ gỗ xuống cấp… Những việc nhỏ tích tụ mỗi ngày khiến ngôi nhà dần mất đi sự tiện nghi.',
    concern:'Bạn không muốn gọi nhiều nhóm thợ, cũng không muốn bỏ ra một khoản tiền lớn để thay mới mọi thứ.',
    answer:'House Care giúp bạn sửa đúng chỗ, làm mới đúng cách.',
    detail:'Ưu tiên tận dụng những gì còn tốt, xử lý hư hỏng tận gốc, để ngôi nhà sạch đẹp và đáng sống hơn với chi phí hợp lý.',
    story:'Từ việc nhỏ ít người nhận đến thiết kế, thi công cải tạo cùng công ty mẹ Amore Design, House Care hướng tới một giải pháp chăm sóc nhà trọn gói.'
  },
  headings:{
    services:'Mọi vấn đề của ngôi nhà',solution:'Một đầu mối giải quyết',book:'Đặt lịch ngay',
    process:'Quy trình phục vụ',subtitle:'Đơn giản, nhanh chóng',
    values:'Giá trị của House Care',promise:'Cam kết với bạn',image:img('values'),
    reviews:'Khách hàng nói về chúng tôi',projects:'Hình ảnh dự án'
  },
  services:[
    ['Phá dỡ – Xây dựng','Phá dỡ, dọn trạc thải, xây trát, ốp lát và cải tạo nhà.'],
    ['Cửa – Cầu thang','Đóng mới, sửa chữa cửa nhôm kính, cửa gỗ, cầu thang và lan can.'],
    ['Điện – Nước','Làm mới, sửa chữa hệ thống điện nước, thông tắc và lắp đặt thiết bị.'],
    ['Hạng mục kim khí: Sắt – Kính – Inox','Gia công, sửa chữa, làm mới các hạng mục sắt, thép, kính, inox, nhôm.'],
    ['Điện lạnh – Điều hòa','Lắp đặt, bảo trì và sửa chữa điều hòa, điện lạnh, hệ thống khí tươi và thông gió.'],
    ['Nội thất đồ gỗ','Thiết kế, sản xuất, sửa chữa nội thất gỗ, bọc da, lắp mành rèm.'],
    ['Trần – Tường – Sàn','Sơn bả, sửa trần thạch cao, dán giấy, ốp tường, lát sàn gỗ, nhựa hoặc gạch.'],
    ['Vệ sinh công nghiệp','Vệ sinh nhà cửa, làm sạch sau thi công, giặt mành rèm và sofa.'],
    ['Chống thấm, chống mối','Tìm vị trí thấm, xử lý chống thấm, chống mối và nấm mốc.'],
    ['Các hạng mục khác theo nhu cầu','Treo tranh, khoan tường, hàn xì, chăm sóc cảnh quan và các công việc khác.']
  ].map(([title,description],i)=>({id:'s'+i,title,description,image:img('service'+i)})),
  steps:[
    {title:'Tiếp nhận & nghiên cứu giải pháp',description:'Gọi hotline hoặc gửi yêu cầu, mô tả sự cố.'},
    {title:'Khảo sát & báo giá',description:'Điều phối thợ phù hợp, thống nhất phương án.'},
    {title:'Thi công & bảo hành',description:'Hoàn thành, nghiệm thu và hỗ trợ sau sửa chữa.'}
  ],
  values:[{title:'Tiết kiệm thời gian với kinh nghiệm sẵn có'},{title:'Quản lý dễ dàng với một đầu mối'},{title:'Chuyên nghiệp với mức giá hợp lý'}],
  team:{
    image:img('quality'),title:'Ưu điểm nổi bật',accent:'của House Care',description:'Một cuộc gọi, nhiều việc được giải quyết. Từ sửa chữa điện nước, chống thấm, sơn sửa đến cải tạo toàn bộ ngôi nhà.',
    teamTitle:'Đội ngũ của chúng tôi',teamAccent:'House Care Teams',teamPhoto:img('team'),
    teamText:'Với đội ngũ quản lý, công nhân, thợ và kế toán giàu kinh nghiệm trong ngành xây dựng, chúng tôi có thể đảm nhận cả những việc sửa chữa nhỏ lẫn công trình cải tạo lớn.'
  },
  benefits:[
    ['Chất lượng dịch vụ','Thợ kiểm tra nguyên nhân, trao đổi phương án và cùng bạn nghiệm thu từng hạng mục sau khi sửa.'],
    ['Đội ngũ chuyên môn','Mỗi công việc được giao cho thợ đúng chuyên môn, từ điện nước đến mộc và hoàn thiện nội thất.'],
    ['Đa dạng giải pháp','Bạn có thể chọn sửa từng phần, tận dụng thiết bị còn tốt hoặc lên kế hoạch cải tạo đồng bộ.'],
    ['Công nghệ tiên tiến','Thiết bị đo và dụng cụ chuyên dụng giúp xác định vị trí hư hỏng, hạn chế đục phá khi sửa chữa.']
  ].map(([title,description])=>({title,description})),
  reviews:[
    ['Nguyễn Văn Anh','Chúng tôi thực sự rất hài lòng về chất lượng dịch vụ của House Care. Đội kỹ thuật đã xử lý được cả những yêu cầu phức tạp của gia đình.'],
    ['Nguyễn Thị Lan','Cán bộ kỹ thuật hiện trường tương tác rất nhanh. Dịch vụ sau bán hàng đáp ứng tốt.'],
    ['Nguyễn Đức Lâm','Tôi hài lòng với cách đội kỹ thuật trao đổi và xử lý các công việc sửa chữa trong nhà.']
  ].map(([title,description],i)=>({title,description,role:'Khách hàng',rating:'5',image:'/media/avatar'+i+'.png'})),
  projects:['Cải tạo phòng tắm','Lắp đặt điều hòa','Thi công nội thất','Hoàn thiện cầu thang'].map((title,i)=>({title,image:img('project'+i)})),
  contact:{
    image:img('contact'),title:'Liên hệ với chúng tôi',name:'Họ và tên',phone:'Số điện thoại',
    choices:'Dịch vụ muốn tư vấn',note:'Các yêu cầu khác nếu có',send:'Gửi yêu cầu ngay',
    success:'House Care đã nhận yêu cầu và sẽ gọi lại để xác nhận lịch với bạn.',follow:'Theo dõi chúng tôi'
  }
}
