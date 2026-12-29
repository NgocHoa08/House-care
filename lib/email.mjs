import { createCipheriv,createDecipheriv,randomBytes } from 'node:crypto'
import nodemailer from 'nodemailer'

export function validMailbox(value){
  if(typeof value!=='string'||value.length>254) return false
  const [local,domain,extra]=value.split('@')
  return extra===undefined && local.length<=64 && /^[a-z0-9_+%-]+(?:\.[a-z0-9_+%-]+)*$/i.test(local)
    && !!domain && domain.includes('.') && domain.split('.').every(s=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(s))
}
function encryptionKey(db){
  const key=process.env.MAIL_ENCRYPTION_KEY
  if(!key) return db.localMailKey?.()
  if(/^[a-f0-9]{64}$/i.test(key)) return Buffer.from(key,'hex')
}
function seal(key,sender,password){
  const iv=randomBytes(12)
  const cipher=createCipheriv('aes-256-gcm',key,iv)
  cipher.setAAD(Buffer.from(sender))
  const data=Buffer.concat([cipher.update(password,'utf8'),cipher.final()])
  return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64')
}
function open(key,row){
  const data=Buffer.from(row.credential,'base64')
  const cipher=createDecipheriv('aes-256-gcm',key,data.subarray(0,12))
  cipher.setAAD(Buffer.from(row.sender))
  cipher.setAuthTag(data.subarray(12,28))
  return Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString('utf8')
}
async function gmail({sender,password,recipient,subject,text}){
  const transport=nodemailer.createTransport({
    host:'smtp.gmail.com',port:465,secure:true,
    auth:{user:sender,pass:password},
    connectionTimeout:6000,greetingTimeout:5000,socketTimeout:8000,dnsTimeout:5000,
    disableFileAccess:true,disableUrlAccess:true
  })
  try{
    await transport.sendMail({from:{name:'House Care',address:sender},to:recipient,subject,text})
  }finally{transport.close()}
}
function message(row){
  if(!row) return {
    subject:'House Care · Kiểm tra email nhận yêu cầu',
    text:'Đây là thư thử từ House Care. Hãy bật thông báo trong trang quản trị để nhận yêu cầu mới của khách hàng.'
  }
  const date=row.appointment?.slice(0,10).split('-').reverse().join('/')
  const subject='House Care · Yêu cầu tư vấn mới #'+row.id
  const text=[subject,'',
    'Khách hàng: '+row.name,'Điện thoại: '+row.phone,'Dịch vụ: '+(row.services||'Tư vấn chung'),
    'Địa chỉ: '+(row.address||'Chưa cung cấp'),
    'Lịch mong muốn: '+(date?date+' lúc '+row.appointment.slice(11)+' (giờ Việt Nam)':'Chưa chọn'),
    'Lời nhắn: '+(row.message||'Không có'),'',
    'Vào trang quản trị House Care để cập nhật trạng thái yêu cầu #'+row.id+'.'
  ].join('\n')
  return {subject,text}
}
export function emailService(db){
  const read=async()=> (await db.query('SELECT * FROM housecare.email_settings WHERE id=1'))[0]
  function describe(row){
    const {rev,sender,recipient,enabled,last_at,last_result}=row
    return {rev,sender,recipient,enabled:!!enabled,configured:!!row.credential,
      available:encryptionKey(db)?.length===32,lastAt:last_at,lastResult:last_result}
  }
  async function save(row,{sender,recipient,password,enabled}){
    const credential=password?seal(encryptionKey(db),sender,password):row.credential
    const changed=sender!==row.sender || recipient!==row.recipient || !!password
    const [saved]=await db.query(`UPDATE housecare.email_settings SET sender=?,recipient=?,credential=?,enabled=?,
      rev=rev+1,last_at=?,last_result=? WHERE id=1 AND rev=? RETURNING *`,
      sender,recipient,credential,Number(enabled),changed?null:row.last_at,changed?null:row.last_result,row.rev)
    return saved && describe(saved)
  }
  async function send(row,request){
    let error
    try{
      const password=open(encryptionKey(db),row)
      await gmail({sender:row.sender,recipient:row.recipient,password,...message(request)})
    }catch(err){
      error=err.code==='EAUTH'?'Gmail từ chối đăng nhập. Kiểm tra địa chỉ gửi và mật khẩu ứng dụng.':
        err.code==='EENVELOPE'?'Gmail từ chối địa chỉ nhận. Kiểm tra lại email.':
        'Gửi thư thất bại. Kiểm tra kết nối và nhập lại mật khẩu ứng dụng nếu cần.'
    }
    const title=request?'Yêu cầu #'+request.id:'Thư thử'
    const result=title+' · '+(error||'Gmail đã tiếp nhận thư.')
    await db.query('UPDATE housecare.email_settings SET last_at=?,last_result=? WHERE id=1 AND rev=?',
      new Date().toISOString(),result,row.rev)
    return error
  }
  async function notify(request){
    try{
      const row=await read()
      if(row.enabled && row.credential) await send(row,request)
    }catch{
      console.error('House Care: không thể xử lý thông báo email cho yêu cầu',request.id)
    }
  }
  return {read,describe,save,send,notify}
}
