import { createServer } from 'node:http'
import { isIP } from 'node:net'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { existsSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { seed } from './seed.mjs'
import { groups, spec, statuses, validPhone } from './public/schema.js'

const root = fileURLToPath(new URL('.', import.meta.url))
const data = process.env.DATA_DIR || join(root,'.data')
const passwordFile = join(data,'access.txt')
mkdirSync(data,{recursive:true,mode:0o700})
const db = new DatabaseSync(join(data,'housecare.sqlite'))
db.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE IF NOT EXISTS site (id INTEGER PRIMARY KEY, rev INTEGER, content TEXT);
  CREATE TABLE IF NOT EXISTS admin (id INTEGER PRIMARY KEY, salt TEXT, hash BLOB);
  CREATE TABLE IF NOT EXISTS media (id TEXT PRIMARY KEY, type TEXT, data BLOB);
  CREATE TABLE IF NOT EXISTS requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT, created TEXT, name TEXT, phone TEXT, services TEXT, message TEXT,
    status TEXT DEFAULT 'Mới', note TEXT DEFAULT '', rev INTEGER DEFAULT 1
  );`)
const sql = q=>db.prepare(q)
// Upgrade existing installations without replacing saved leads.
const columns=new Set(sql('PRAGMA table_info(requests)').all().map(col=>col.name))
for(const column of ['appointment','address','submission']){
  if(!columns.has(column)) db.exec('ALTER TABLE requests ADD COLUMN '+column+' TEXT')
}
db.exec('CREATE UNIQUE INDEX IF NOT EXISTS requests_submission ON requests(submission)')
sql('INSERT OR IGNORE INTO site VALUES(1,1,?)').run(JSON.stringify(seed))
function setPassword(value){
  const salt=randomBytes(16).toString('hex')
  sql('INSERT OR REPLACE INTO admin VALUES(1,?,?)').run(salt,scryptSync(value,salt,64))
}
if(!sql('SELECT id FROM admin').get()){
  const password=process.env.ADMIN_PASSWORD || randomBytes(15).toString('base64url')
  if(password.length<12 || password.length>128) throw Error('ADMIN_PASSWORD phải có 12 đến 128 ký tự.')
  if(!process.env.ADMIN_PASSWORD) writeFileSync(passwordFile,'admin\n'+password+'\n',{mode:0o600})
  setPassword(password)
}
function checkPassword(value){
  const {salt,hash}=sql('SELECT * FROM admin').get()
  return typeof value==='string' && value.length<=128 && timingSafeEqual(scryptSync(value,salt,64),hash)
}
function site(){
  const {rev,content}=sql('SELECT * FROM site').get()
  return {rev,content:JSON.parse(content)}
}
function ensure(ok,msg='Dữ liệu không hợp lệ.',status=400){
  if(!ok) throw Object.assign(new Error(msg),{status})
}
function field(value,max,min=1){
  ensure(typeof value==='string' && value.trim().length>=min && value.length<=max)
  return value.trim()
}
function validate(content){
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
        if(type==='image') ensure((/^\/media\/[a-z0-9]+\.(png|webp)$/.test(value) && existsSync(join(root,'public',value))) ||
          (/^\/uploads\/[a-f0-9]{32}$/.test(value) && sql('SELECT id FROM media WHERE id=?').get(value.slice(9))),bad)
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
  return result
}
const sessions=new Map(), limits=new Map()
// Only signal changes. Customer details require an authenticated fetch.
const streams=new Map()
function notifyInbox(changed=false){
  for(const [res,key] of streams){
    if(!(sessions.get(key)?.end>Date.now())){
      streams.delete(res)
      res.end('event: expired\ndata: 1\n\n')
    }else res.write(changed?'data: changed\n\n':': heartbeat\n\n')
  }
}
setInterval(()=>notifyInbox(),20000).unref()
function limit(key,count,minutes){
  const now=Date.now()
  if(!limits.has(key) || limits.get(key).end<=now) limits.set(key,{end:now+minutes*60000,count:0})
  ensure(++limits.get(key).count<=count,'Quá nhiều lần thử. Vui lòng thử lại sau '+minutes+' phút.',429)
}
setInterval(()=>{
  for(const table of [sessions,limits]) for(const [k,v] of table) if(v.end<Date.now()) table.delete(k)
},60000).unref()
async function body(req,max){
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
function upload(bytes){
  let type
  if(bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) type='image/png'
  if(bytes.subarray(0,3).equals(Buffer.from('ffd8ff','hex'))) type='image/jpeg'
  if(bytes.toString('ascii',0,4)==='RIFF' && bytes.toString('ascii',8,12)==='WEBP') type='image/webp'
  ensure(type,'Chỉ hỗ trợ PNG, JPEG hoặc WebP.')
  const id=randomBytes(16).toString('hex')
  sql('INSERT INTO media VALUES(?,?,?)').run(id,type,bytes)
  return {url:'/uploads/'+id}
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'}
const conflict='Dữ liệu đã được thay đổi ở cửa sổ khác. Vui lòng tải lại trước khi lưu.'
const server=createServer(async(req,res)=>{
  const method=req.method
  const forwarded=req.headers['x-forwarded-for']?.split(',').at(-1)?.trim()
  const ip=process.env.TRUST_PROXY==='1' && forwarded && isIP(forwarded)?forwarded:req.socket.remoteAddress
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob:; frame-src https://www.google.com; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin')
  res.setHeader('Cache-Control','no-store')
  function send(value,code=200,type='application/json; charset=utf-8'){
    res.writeHead(code,{'Content-Type':type})
    res.end(Buffer.isBuffer(value)?value:JSON.stringify(value))
  }
  try{
    const path=new URL(req.url,'http://localhost').pathname
    if(!path.startsWith('/api/')){
      ensure(method==='GET'||method==='HEAD','Không hỗ trợ.',405)
      if(/^\/uploads\/[a-f0-9]{32}$/.test(path)){
        const media=sql('SELECT * FROM media WHERE id=?').get(path.slice(9))
        ensure(media,'Không tìm thấy ảnh.',404)
        res.setHeader('Cache-Control','public, max-age=86400')
        return send(Buffer.from(media.data),200,media.type)
      }
      const file=path==='/'?'/index.html':['/admin','/admin/'].includes(path)?'/admin.html':path
      const type=mime[extname(file)]
      const full=join(root,'public',file)
      ensure(/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.[a-z0-9]+$/i.test(file)&&type&&existsSync(full),'Không tìm thấy trang.',404)
      if(file.startsWith('/fonts/')||file.startsWith('/media/')) res.setHeader('Cache-Control','public, max-age=86400')
      return send(readFileSync(full),200,type)
    }
    if(method!=='GET'){
      ensure(req.headers['x-house-care']==='1' && (!req.headers.origin || new URL(req.headers.origin).host===req.headers.host),'Nguồn yêu cầu không hợp lệ.',403)
    }
    const route=method+' '+path
    if(route==='GET /api/site') return send(site())
    if(route==='POST /api/requests'){
      limit('form'+ip,15,10)
      const input=await json(req)
      const name=field(input.name,100,2),phone=field(input.phone,24),message=field(input.message,1500,0)
      ensure(validPhone(phone),'Vui lòng kiểm tra số điện thoại.')
      const address=field(input.address??'',240,0),appointment=field(input.appointment??'',16,0)
      const submission=input.submission??null
      if(submission!==null){
        ensure(typeof submission==='string' && /^[a-f0-9]{32}$/.test(submission))
        const saved=sql('SELECT id FROM requests WHERE submission=?').get(submission)
        if(saved) return send(saved)
      }
      if(appointment){
        const local=new Date(appointment+':00Z')
        ensure(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(appointment) && Number.isFinite(local.getTime()) &&
          local.toISOString().slice(0,16)===appointment && local.getTime()-7*3600000>Date.now(),
          'Vui lòng chọn ngày giờ hợp lệ trong tương lai theo giờ Việt Nam.')
      }
      const catalog=site().content.services
      ensure(Array.isArray(input.services) && input.services.length<=catalog.length)
      const services=catalog.filter(s=>input.services.includes(s.id))
      ensure(services.length===input.services.length,'Dịch vụ đã thay đổi, vui lòng tải lại trang.')
      const row=sql('INSERT INTO requests(created,name,phone,services,message,address,appointment,submission) VALUES (?,?,?,?,?,?,?,?)')
        .run(new Date().toISOString(),name,phone,services.map(s=>s.title).join(', '),message,address,appointment,submission)
      notifyInbox(true)
      return send({id:row.lastInsertRowid},201)
    }
    const token=req.headers.cookie?.match(/(?:^|;\s*)hc=([a-f0-9]+)/)?.[1]
    const active=sessions.get(token)?.end>Date.now()
    const cookie=(value,age)=>res.setHeader('Set-Cookie','hc='+value+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age+(process.env.SECURE_COOKIE==='1'?'; Secure':''))
    if(route==='GET /api/session') return send({active})
    if(route==='POST /api/login'){
      limit('login'+ip,10,10)
      const input=await json(req)
      ensure(input.username==='admin' && checkPassword(input.password),'Tên đăng nhập hoặc mật khẩu chưa đúng.',401)
      limits.delete('login'+ip)
      sessions.delete(token)
      const key=randomBytes(32).toString('hex')
      sessions.set(key,{end:Date.now()+28800000})
      cookie(key,28800)
      return send({active:true})
    }
    ensure(active,'Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.',401)
    if(route==='GET /api/events'){
      res.writeHead(200,{'Content-Type':'text/event-stream','X-Accel-Buffering':'no'})
      streams.set(res,token)
      res.on('close',()=>streams.delete(res))
      res.write('retry: 3000\ndata: ready\n\n')
      return
    }
    if(route==='POST /api/logout'){
      sessions.delete(token)
      notifyInbox()
      cookie('',0)
      return send({active:false})
    }
    if(route==='PUT /api/password'){
      limit('password'+ip,10,10)
      const input=await json(req)
      ensure(checkPassword(input.old),'Mật khẩu hiện tại không đúng.')
      ensure(typeof input.password==='string' && input.password.length>=12 && input.password.length<=128 && input.password!==input.old,'Chọn mật khẩu mới từ 12 đến 128 ký tự.')
      setPassword(input.password)
      sessions.clear()
      notifyInbox()
      cookie('',0)
      rmSync(passwordFile,{force:true})
      return send({active:false})
    }
    if(route==='PUT /api/site'){
      const {content,rev}=await json(req,2000000)
      ensure(Number.isInteger(rev))
      const result=validate(content)
      ensure(sql('UPDATE site SET rev=rev+1,content=? WHERE id=1 AND rev=?').run(JSON.stringify(result),rev).changes,conflict,409)
      return send(site())
    }
    if(route==='POST /api/images') return send(upload(await body(req,5*1024*1024)),201)
    if(route==='GET /api/requests') return send(sql('SELECT id,created,name,phone,services,message,address,appointment,status,note,rev FROM requests ORDER BY id DESC').all())
    const match=path.match(/^\/api\/requests\/(\d+)$/)
    if(match && ['PATCH','DELETE'].includes(method)){
      const {rev,status,note}=await json(req)
      ensure(Number.isInteger(rev))
      const args=[Number(match[1]),rev]
      if(method==='PATCH'){
        ensure(statuses.includes(status))
        ensure(sql('UPDATE requests SET status=?, note=?, rev=rev+1 WHERE id=? AND rev=?').run(status,field(note,2000,0),...args).changes,conflict,409)
      }else ensure(sql('DELETE FROM requests WHERE id=? AND rev=?').run(...args).changes,conflict,409)
      notifyInbox(true)
      return send({ok:true})
    }
    send({error:'Không tìm thấy.'},404)
  }catch(error){
    if(!error.status) console.error(error)
    send({error:error.status?error.message:'Máy chủ gặp lỗi. Vui lòng thử lại.'},error.status||500)
  }
})
const host=process.env.HOST || '127.0.0.1'
server.listen(Number(process.env.PORT||3010),host,()=>{
  console.log('House Care http://'+host+':'+server.address().port)
  if(existsSync(passwordFile)) console.log('Thông tin đăng nhập /admin nằm tại '+passwordFile)
})
