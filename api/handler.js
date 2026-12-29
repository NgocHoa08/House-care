import { createHandler } from '../lib/handler.mjs'
import { postgres } from '../lib/postgres.mjs'
import { waitUntil } from '@vercel/functions'

let pending
export default async function handler(req,res){
  const url=new URL(req.url,'https://house-care.invalid')
  let path=url.pathname
  if(path==='/api/handler'){
    const route=url.searchParams.get('route')
    if(route) path='/'+route
  }
  try{
    const connection=process.env.DATABASE_URL || process.env.POSTGRES_URL
    if(!connection) throw Object.assign(new Error('Website chưa kết nối cơ sở dữ liệu. Cần đặt DATABASE_URL trên Vercel.'),{status:503})
    pending??=postgres(connection).then(db=>createHandler(db,{vercel:true,waitUntil})).catch(err=>{pending=null;throw err})
    const app=await pending
    return app(req,res,path)
  }catch(err){
    console.error('House Care initialization',err.code||err.name)
    res.writeHead(503,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
    res.end(JSON.stringify({error:err.status===503?err.message:'Chưa kết nối được cơ sở dữ liệu. Vui lòng thử lại sau.'}))
  }
}
