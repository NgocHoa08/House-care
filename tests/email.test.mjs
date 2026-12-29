import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { mkdtemp,rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomBytes } from 'node:crypto'
import { createHandler } from '../lib/handler.mjs'
import { sqlite } from '../lib/sqlite.mjs'
import nodemailer from 'nodemailer'

test('Gmail settings stay private and delivery cannot break request capture',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'hc-mail-'))
  const password=randomBytes(20).toString('hex')
  process.env.ADMIN_PASSWORD=password
  delete process.env.MAIL_ENCRYPTION_KEY
  const db=sqlite(dir)
  const sent=[]
  let fail=false
  const stream=nodemailer.createTransport({streamTransport:true,buffer:true})
  t.mock.method(nodemailer,'createTransport',options=>({
    async sendMail(data){
      if(fail) throw Object.assign(new Error('secret error'),{code:'EAUTH'})
      const {envelope}=await stream.sendMail(data)
      sent.push({...data,options,envelope})
    },
    close(){}
  }))
  const handler=createHandler(db)
  const server=createServer((req,res)=>handler(req,res,req.url))
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(async()=>{
    server.close()
    db.close()
    await rm(dir,{recursive:true,force:true,maxRetries:3})
  })
  let cookie=''
  async function call(method,path,body,expected=200){
    const res=await fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{
      method,headers:{'Content-Type':'application/json','X-House-Care':'1',cookie},body:JSON.stringify(body)
    })
    if(res.headers.has('set-cookie')) cookie=res.headers.get('set-cookie').split(';')[0]
    const json=await res.json()
    assert.equal(res.status,expected,path+' '+JSON.stringify(json))
    assert.doesNotMatch(JSON.stringify(json),/abcdefghijklmnop|secret error|credential|abcd efgh/)
    return json
  }
  for(const [method,path] of [['GET','email'],['PUT','email'],['POST','email/test'],['DELETE','email']]){
    await call(method,path,undefined,401)
  }
  await call('POST','login',{username:'admin',password})
  const initial=await call('GET','email')
  assert.equal(initial.configured,false)
  const data={sender:'sender@gmail.com',recipient:'team@example.com',enabled:false,rev:initial.rev,password:'abcd efgh ijkl mnop'}
  await call('PUT','email',{...data,recipient:'a@ex.com,b@ex.com'},400)
  await call('PUT','email',{...data,recipient:'a@ex.com\r\nBcc: theft@example.com'},400)
  await call('PUT','email',{...data,password:'short'},400)
  const saved=await call('PUT','email',data)
  assert.equal(saved.configured,true)
  assert.doesNotMatch(JSON.stringify(await call('GET','site')),/team@example.com|sender@gmail.com/)
  assert.ok(!db.query('SELECT credential FROM email_settings')[0].credential.includes('abcdefghijklmnop'))
  await call('PUT','email',data,409)
  await call('POST','email/test',{rev:saved.rev,recipient:'ignored@example.com'})
  assert.deepEqual(sent[0].envelope.to,[data.recipient])
  assert.equal(sent[0].envelope.from,data.sender)
  assert.equal(sent[0].options.host,'smtp.gmail.com')
  assert.equal(sent[0].options.secure,true)
  assert.deepEqual(sent[0].options.auth,{user:data.sender,pass:'abcdefghijklmnop'})
  const lead={name:'Khách thử',phone:'0912345678',address:'Hà Nội',services:['s1'],message:'Gọi lại',appointment:'2099-11-01T14:30'}
  await call('POST','requests',lead,201)
  assert.equal(sent.length,1)
  await call('PUT','email',{...saved,sender:'new@gmail.com'},400)
  const active=await call('PUT','email',{...saved,enabled:true})
  const request={...lead,submission:'a'.repeat(32)}
  const id=await call('POST','requests',request,201)
  assert.deepEqual(await call('POST','requests',request),id)
  assert.equal(sent.length,2)
  assert.match(sent[1].subject,new RegExp('#'+id.id))
  for(const part of [lead.name,lead.phone,lead.address,lead.message,'01/11/2099','14:30']) assert.ok(sent[1].text.includes(part))
  fail=true
  await call('POST','email/test',{rev:active.rev},502)
  await call('POST','requests',lead,201)
  assert.equal((await call('GET','requests')).length,3)
  assert.match((await call('GET','email')).lastResult,/Gmail từ chối/)
  const removed=await call('DELETE','email',{rev:active.rev})
  assert.equal(removed.configured,false)
  assert.equal(removed.enabled,false)
  assert.equal(db.query('SELECT credential FROM email_settings')[0].credential,'')
})
