import { createHash,randomBytes,scryptSync,timingSafeEqual } from 'node:crypto'
import { isIP } from 'node:net'
import { groups, spec, statuses, validPhone } from '../public/schema.js'
import { seed } from '../seed.mjs'
import { emailService,validMailbox } from './email.mjs'

const builtInImages=new Set(JSON.stringify(seed).match(/\/media\/[a-z0-9]+\.(?:webp|png)/g))
const conflict='Dữ liệu đã được thay đổi ở cửa sổ khác. Vui lòng tải lại trước khi lưu.'
const digest=value=>createHash('sha256').update(value).digest('hex')
const sessionLifetime=8*60*60

function ensure(ok,msg='Dữ liệu không hợp lệ.',status=400){
  if(!ok) throw Object.assign(new Error(msg),{status})
}
function field(value,max,min=1){
  ensure(typeof value==='string' && value.trim().length>=min && value.length<=max)
  return value.trim()
}
async function validate(content,query){
  const uploads=new Set()
  ensure(content && typeof content==='object')
  const result={}
  for(const [key,[name,,fields,range]] of Object.entries(groups)){
    const items=range?content[key]:[content[key]]
    ensure(Array.isArray(items) && (!range || (items.length>=range[0] && items.length<=range[1])), 'Kiểm tra số mục trong '+name)
    const clean=items.map(row=>{
      ensure(row && typeof row==='object')
      const item={}
      if(key==='services'){
        ensure(typeof row.id==='string' && /^[a-z0-9-]{1,64}$/.test(row.id))
        item.id=row.id
      }
      for(const [k,definition] of Object.entries(fields)){
        const {label,type,max}=spec(definition)
        const value=field(row[k],max,type==='url'?0:1)
        const bad='Kiểm tra trường '+label+' trong mục '+name+'.'
        if(type==='image' && !builtInImages.has(value)){
          ensure(/^\/uploads\/[a-f0-9]{32}$/.test(value),bad)
          uploads.add(value.slice(9))
        }
        if(type==='url' && value) ensure(/^https?:\/\//i.test(value) && URL.canParse(value),bad)
        if(type==='rating') ensure(/^[1-5]$/.test(value),bad)
        if(type==='tel') ensure(validPhone(value),bad)
        if(type==='email') ensure(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),bad)
        item[k]=value
      }
      return item
    })
    result[key]=range?clean:clean[0]
  }
  const ids=new Set(result.services.map(s=>s.id))
  ensure(ids.size===result.services.length)
  ensure(result.quick.every(q=>ids.has(q.service)),'Hãy đổi dịch vụ liên kết trong Nút chọn nhanh trước khi xóa.')
  if(uploads.size){
    const placeholders=Array.from(uploads,()=>'?').join(',')
    const found=await query('SELECT id FROM housecare.media WHERE id IN ('+placeholders+')',...uploads)
    ensure(found.length===uploads.size,'Ảnh đã chọn không còn tồn tại.')
  }
  return result
}

async function body(req,max){
  // Vercel's Node helpers may already have consumed the request stream.
  if('body' in req){
    let parsed
    try{parsed=req.body}catch{ensure(false)}
    if(parsed!==undefined){
      const raw=Buffer.isBuffer(parsed)?parsed:Buffer.from(JSON.stringify(parsed))
      ensure(raw.length<=max,'Dữ liệu quá lớn.',413)
      return raw
    }
  }
  const chunks=[]
  let size=0
  for await (const chunk of req){
    size+=chunk.length
    ensure(size<=max,'Dữ liệu quá lớn.',413)
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
async function json(req,max=16000){
  ensure(req.headers['content-type']?.startsWith('application/json'))
  const raw=await body(req,max)
  let parsed
  try { parsed=JSON.parse(raw) } catch { ensure(false) }
  ensure(parsed && typeof parsed==='object')
  return parsed
}
async function upload(bytes,query){
  let type
  if(bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) type='image/png'
  if(bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex'))) type='image/jpeg'
  if(bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP') type='image/webp'
  ensure(type,'Chỉ hỗ trợ PNG, JPEG hoặc WebP.')
  const id=randomBytes(16).toString('hex')
  await query('INSERT INTO housecare.media VALUES(?,?,?)',id,type,bytes)
  return {url:'/uploads/'+id}
}

export function createHandler(db,{vercel=false,waitUntil}={}){
  const {query}=db
  const mail=emailService(db)
  const one=async(...args)=>(await query(...args))[0]
  async function site(){
    const {rev,content}=await one('SELECT rev,content FROM housecare.site WHERE id=1')
    return {rev,content:JSON.parse(content),poll:db.cloud}
  }
  async function verify(value){
    if(typeof value!=='string'||value.length>128) return null
    const {salt,hash}=await one('SELECT salt,hash FROM housecare.admin WHERE id=1')
    return timingSafeEqual(scryptSync(value,salt,64),hash)?salt:null
  }
  async function limit(key,count,minutes){
    const now=Date.now()
    const {hits}=await one(`INSERT INTO housecare.limits(key,hits,expires) VALUES(?,1,?)
      ON CONFLICT(key) DO UPDATE SET
        hits=CASE WHEN limits.expires<=? THEN 1 ELSE limits.hits+1 END,
        expires=CASE WHEN limits.expires<=? THEN excluded.expires ELSE limits.expires END RETURNING hits`,
      digest(key),now+minutes*60000,now,now)
    if(Math.random()<0.03) await query('DELETE FROM housecare.limits WHERE expires<=?',now)
    ensure(hits<=count,'Quá nhiều lần thử. Vui lòng thử lại sau '+minutes+' phút.',429)
  }
  const streams=new Map()
  function notifyInbox(revoke){
    for(const [res,client] of streams){
      if(revoke===true || client.token===revoke || client.expires<=Date.now()){
        streams.delete(res)
        res.end('event: expired\ndata: 1\n\n')
      }else if(!revoke) res.write('data: changed\n\n')
    }
  }
  return async function handler(req,res,path){
    const method=req.method
    const forwarded=req.headers['x-forwarded-for']?.split(',').at(-1)?.trim()
    const trust=vercel||process.env.TRUST_PROXY==='1'
    const ip=trust&&forwarded&&isIP(forwarded)?forwarded:req.socket.remoteAddress
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cache-Control','private, no-store')
    function send(value,code=200,type='application/json; charset=utf-8'){
      res.writeHead(code,{'Content-Type':type})
      res.end(Buffer.isBuffer(value)?value:JSON.stringify(value))
    }
    try{
      if(/^\/uploads\/[a-f0-9]{32}$/.test(path) && ['GET','HEAD'].includes(method)){
        const media=await one('SELECT type,data FROM housecare.media WHERE id=?',path.slice(9))
        ensure(media,'Không tìm thấy ảnh.',404)
        res.setHeader('Cache-Control','public, max-age=86400')
        return send(Buffer.from(media.data),200,media.type)
      }
      if(method!=='GET'){
        const origin=req.headers.origin
        ensure(req.headers['x-house-care']==='1' && (!origin || (URL.canParse(origin)&&new URL(origin).host===req.headers.host)),'Nguồn yêu cầu không hợp lệ.',403)
      }
      const route=method+' '+path
      if(route==='GET /api/site') return send(await site())
      if(route==='POST /api/requests'){
        await limit('form'+ip,15,10)
        const input=await json(req)
        const name=field(input.name,100,2),phone=field(input.phone,24),message=field(input.message,1500,0)
        ensure(validPhone(phone),'Vui lòng kiểm tra số điện thoại.')
        const address=field(input.address??'',240,0),appointment=field(input.appointment??'',16,0)
        const submission=input.submission??null
        if(submission!==null){
          ensure(typeof submission==='string' && /^[a-f0-9]{32}$/.test(submission))
          const saved=await one('SELECT id FROM housecare.requests WHERE submission=?',submission)
          if(saved) return send(saved)
        }
        if(appointment){
          const local=new Date(appointment+':00Z')
          ensure(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(appointment) && Number.isFinite(local.getTime()) &&
            local.toISOString().slice(0,16)===appointment && local.getTime()-7*3600000>Date.now(),
            'Vui lòng chọn ngày giờ hợp lệ trong tương lai theo giờ Việt Nam.')
        }
        const catalog=(await site()).content.services
        ensure(Array.isArray(input.services) && input.services.length<=catalog.length)
        const services=catalog.filter(s=>input.services.includes(s.id))
        ensure(services.length===input.services.length,'Dịch vụ đã thay đổi, vui lòng tải lại trang.')
        const titles=services.map(s=>s.title).join(', ')
        const row=await one(`INSERT INTO housecare.requests(created,name,phone,services,message,address,appointment,submission)
          VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(submission) DO NOTHING RETURNING id`,new Date().toISOString(),name,phone,titles,message,address,appointment,submission)
        if(!row) return send(await one('SELECT id FROM housecare.requests WHERE submission=?',submission))
        notifyInbox()
        const notification=mail.notify({id:row.id,name,phone,message,address,appointment,services:titles})
        if(waitUntil) waitUntil(notification)
        else await notification
        return send(row,201)
      }
      const raw=req.headers.cookie?.match(/(?:^|;\s*)hc=([a-f0-9]{64})(?:;|$)/)?.[1]
      const token=raw?digest(raw):null
      const cookie=(value,age)=>res.setHeader('Set-Cookie','hc='+value+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age+
        (vercel||process.env.SECURE_COOKIE==='1'?'; Secure':''))
      if(route==='POST /api/login'){
        await limit('login'+ip,10,10)
        const input=await json(req)
        const salt=input.username==='admin'&&await verify(input.password)
        ensure(salt,'Tên đăng nhập hoặc mật khẩu chưa đúng.',401)
        const key=randomBytes(32).toString('hex')
        await query('DELETE FROM housecare.limits WHERE key=?',digest('login'+ip))
        await query('DELETE FROM housecare.sessions WHERE token=? OR expires<=?',token,Date.now())
        await query('INSERT INTO housecare.sessions(token,salt,expires) VALUES(?,?,?)',digest(key),salt,Date.now()+sessionLifetime*1000)
        cookie(key,sessionLifetime)
        return send({active:true})
      }
      const session=token&&await one(`SELECT s.expires,s.salt FROM housecare.sessions s
        JOIN housecare.admin a ON a.id=1 AND a.salt=s.salt WHERE token=? AND expires>?`,token,Date.now())
      if(route==='GET /api/session') return send({active:!!session})
      ensure(session,'Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.',401)
      if(route==='GET /api/email') return send(mail.describe(await mail.read()))
      if(['PUT /api/email','DELETE /api/email','POST /api/email/test'].includes(route)){
        const input=await json(req,2048)
        const row=await mail.read()
        ensure(input.rev===row.rev,conflict,409)
        if(method==='DELETE'){
          ensure(await one(`UPDATE housecare.email_settings SET rev=rev+1,sender='',recipient='',credential='',
            enabled=0,last_at=NULL,last_result=NULL WHERE id=1 AND rev=? RETURNING id`,row.rev),conflict,409)
          return send(mail.describe(await mail.read()))
        }
        ensure(mail.describe(row).available,'Máy chủ chưa có khóa mã hóa email hợp lệ.',503)
        if(method==='POST'){
          ensure(row.credential,'Hãy lưu thiết lập Gmail trước khi gửi thư thử.')
          await limit('email-test',5,10)
          const failure=await mail.send(row)
          ensure(!failure,failure,502)
          return send(mail.describe(await mail.read()))
        }
        const sender=field(input.sender,254).toLowerCase()
        const recipient=field(input.recipient,254)
        const password=field(input.password??'',64,0).replaceAll(' ','')
        ensure(validMailbox(sender)&&validMailbox(recipient),'Kiểm tra địa chỉ gửi và địa chỉ nhận. Mỗi ô chỉ nhận một email.')
        ensure(typeof input.enabled==='boolean')
        ensure(password || (row.credential && row.sender===sender),'Nhập mật khẩu ứng dụng cho Gmail gửi thư.')
        ensure(!password||/^[a-zA-Z0-9]{16}$/.test(password),'Mật khẩu ứng dụng Google cần đủ 16 ký tự.')
        const saved=await mail.save(row,{sender,recipient,password,enabled:input.enabled})
        ensure(saved,conflict,409)
        return send(saved)
      }
      if(route==='GET /api/events' && !db.cloud){
        res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no'})
        streams.set(res,{token,expires:session.expires})
        const heartbeat=setInterval(()=>{
          if(session.expires<=Date.now()) notifyInbox(token)
          else res.write(': heartbeat\n\n')
        },20000)
        res.on('close',()=>{clearInterval(heartbeat);streams.delete(res)})
        res.write('retry: 3000\ndata: ready\n\n')
        return
      }
      if(route==='POST /api/logout'){
        await query('DELETE FROM housecare.sessions WHERE token=?',token)
        notifyInbox(token)
        cookie('',0)
        return send({active:false})
      }
      if(route==='PUT /api/password'){
        await limit('password'+ip,10,10)
        const input=await json(req)
        ensure(await verify(input.old)===session.salt,'Mật khẩu hiện tại không đúng.')
        ensure(typeof input.password==='string' && input.password.length>=12 && input.password.length<=128 && input.password!==input.old,'Chọn mật khẩu mới từ 12 đến 128 ký tự.')
        const salt=randomBytes(16).toString('hex')
        ensure(await one('UPDATE housecare.admin SET salt=?,hash=? WHERE id=1 AND salt=? RETURNING id',
          salt,scryptSync(input.password,salt,64),session.salt),conflict,409)
        await query('DELETE FROM housecare.sessions WHERE salt=?',session.salt)
        notifyInbox(true)
        cookie('',0)
        db.clearInitialPassword?.()
        return send({active:false})
      }
      if(route==='PUT /api/site'){
        const {content,rev}=await json(req,2000000)
        ensure(Number.isInteger(rev))
        const result=await validate(content,query)
        ensure(await one('UPDATE housecare.site SET rev=rev+1,content=? WHERE id=1 AND rev=? RETURNING id',
          JSON.stringify(result),rev),conflict,409)
        return send(await site())
      }
      if(route==='POST /api/images') return send(await upload(await body(req,(db.cloud?4:5)*1024*1024),query),201)
      if(route==='GET /api/requests'){
        const before=Number(req.headers['x-before-id']||2147483648)
        ensure(Number.isSafeInteger(before)&&before>0)
        return send(await query(`SELECT id,created,name,phone,services,message,address,appointment,status,note,rev
          FROM housecare.requests WHERE id<=? ORDER BY id DESC LIMIT 150`,Math.min(before-1,2147483647)))
      }
      if(route==='GET /api/inbox-version'){
        return send(await one('SELECT COUNT(*) AS total,MAX(id) AS latest,SUM(rev) AS revisions FROM housecare.requests'))
      }
      const match=path.match(/^\/api\/requests\/(\d+)$/)
      if(match && ['PATCH','DELETE'].includes(method)){
        const {rev,status,note}=await json(req)
        ensure(Number.isInteger(rev))
        const args=[Number(match[1]),rev]
        if(method==='PATCH'){
          ensure(statuses.includes(status))
          ensure(await one('UPDATE housecare.requests SET status=?,note=?,rev=rev+1 WHERE id=? AND rev=? RETURNING id',
            status,field(note,2000,0),...args),conflict,409)
        }else ensure(await one('DELETE FROM housecare.requests WHERE id=? AND rev=? RETURNING id',...args),conflict,409)
        notifyInbox()
        return send({ok:true})
      }
      send({error:'Không tìm thấy.'},404)
    }catch(error){
      if(!error.status) console.error('House Care API',error.code||error.name)
      send({error:error.status?error.message:'Máy chủ gặp lỗi. Vui lòng thử lại.'},error.status||500)
    }
  }
}
