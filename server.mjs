import { createServer } from 'node:http'
import { existsSync,readFileSync } from 'node:fs'
import { join,extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHandler } from './lib/handler.mjs'
import { sqlite } from './lib/sqlite.mjs'

const root=fileURLToPath(new URL('.',import.meta.url))
const data=process.env.DATA_DIR || join(root,'.data')
const db=process.env.DATABASE_URL
  ?await (await import('./lib/postgres.mjs')).postgres(process.env.DATABASE_URL)
  :sqlite(data)
const handler=createHandler(db)
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8'}

const server=createServer((req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self'; img-src 'self' blob:; frame-src https://www.google.com; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin')
  res.setHeader('Cache-Control','no-store')
  try{
    const path=new URL(req.url,'http://localhost').pathname
    if(path.startsWith('/api/')||path.startsWith('/uploads/')) return handler(req,res,path)
    const file=path==='/'?'/index.html':['/admin','/admin/'].includes(path)?'/admin.html':path
    const type=mime[extname(file)]
    const full=join(root,'public',file)
    if(!['GET','HEAD'].includes(req.method)||!/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.[a-z0-9]+$/i.test(file)||!type||!existsSync(full)){
      res.writeHead(404)
      return res.end()
    }
    if(file.startsWith('/fonts/')||file.startsWith('/media/')) res.setHeader('Cache-Control','public, max-age=86400')
    res.writeHead(200,{'Content-Type':type})
    res.end(readFileSync(full))
  }catch{
    res.statusCode=400
    res.end()
  }
})
const host=process.env.HOST || '127.0.0.1'
server.listen(Number(process.env.PORT||3010),host,()=>{
  console.log('House Care http://'+host+':'+server.address().port)
  const passwordFile=join(data,'access.txt')
  if(!db.cloud && existsSync(passwordFile)) console.log('Thông tin đăng nhập /admin nằm tại '+passwordFile)
})
