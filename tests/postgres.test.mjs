import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'

const local=process.env.TEST_POSTGRES_URL
test('Vercel entry point shares PostgreSQL state across function instances',{skip:!local},async t=>{
  const url=new URL(local)
  assert.ok(['localhost','127.0.0.1','[::1]'].includes(url.hostname),'Only use a local PostgreSQL test instance')
  const {default:pg}=await import('pg')
  const client=new pg.Client({connectionString:local})
  await client.connect()
  const name='hc_test_'+randomBytes(8).toString('hex')
  await client.query('CREATE DATABASE '+name)
  url.pathname='/'+name
  const password=randomBytes(24).toString('hex')
  process.env.DATABASE_URL=url.href
  process.env.ADMIN_PASSWORD=password
  process.env.MAIL_ENCRYPTION_KEY=randomBytes(32).toString('hex')
  const servers=[]
  t.after(async()=>{
    for(const server of servers) server.close()
    await client.query('DROP DATABASE '+name+' WITH (FORCE)')
    await client.end()
  })
  async function start(id){
    const {default:handler}=await import('../api/handler.js?instance='+id)
    const server=createServer(handler)
    servers.push(server)
    server.listen(0,'127.0.0.1')
    await once(server,'listening')
    return 'http://127.0.0.1:'+server.address().port
  }
  const a=await start('a'),b=await start('b')
  let cookie=''
  async function call(base,path,method='GET',data,status=200,headers={}){
    const response=await fetch(base+'/api/handler?route='+path,{method,
      headers:{cookie,'X-House-Care':'1','Content-Type':Buffer.isBuffer(data)?'image/png':'application/json',...headers},
      body:Buffer.isBuffer(data)?data:JSON.stringify(data)})
    assert.equal(response.status,status,path+' HTTP '+response.status)
    const key=response.headers.get('set-cookie')
    if(key){
      assert.match(key,/; Secure/)
      assert.match(key,/; HttpOnly/)
      cookie=key.split(';')[0]
    }
    return response.json()
  }
  const [site,other]=await Promise.all([call(a,'api/site'),call(b,'api/site')])
  assert.equal(site.poll,true)
  assert.deepEqual(site,other)
  await call(a,'api/requests','GET',undefined,401)
  const request={name:'Khách thử',phone:'0912345678',services:['s1'],message:'Gọi lại',submission:randomBytes(16).toString('hex')}
  const result=await call(a,'api/requests','POST',request,201)
  assert.deepEqual(await call(b,'api/requests','POST',request),result)
  await call(a,'api/login','POST',{username:'admin',password})
  assert.equal((await call(b,'api/session')).active,true)
  const settings=await call(a,'api/email')
  assert.equal(settings.enabled,false)
  const mail=await call(a,'api/email','PUT',{sender:'test@example.com',recipient:'owner@example.com',
    password:'abcdefghijklmnop',enabled:false,rev:settings.rev})
  assert.equal(mail.configured,true)
  assert.deepEqual(await call(b,'api/email'),mail)
  const [row]=await call(b,'api/requests')
  assert.equal(row.message,request.message)
  assert.equal((await call(a,'api/requests','GET',undefined,200,{'X-Before-Id':String(row.id)})).length,0)
  const edit={status:'Đã hẹn',note:'Hẹn khảo sát',rev:row.rev}
  await call(b,'api/requests/'+row.id,'PATCH',edit)
  await call(a,'api/requests/'+row.id,'PATCH',edit,409)
  assert.equal(Number((await call(a,'api/inbox-version')).revisions),2)
  const file=await readFile('Ellipse 235.png')
  const image=await call(a,'api/images','POST',file,201)
  const response=await fetch(b+image.url)
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),file)
  site.content.general.logo=image.url
  await call(b,'api/site','PUT',site)
  assert.equal((await call(a,'api/site')).content.general.logo,image.url)
  await call(a,'api/requests/'+row.id,'DELETE',{rev:2})
  assert.deepEqual(await call(b,'api/requests'),[])
  await call(b,'api/password','PUT',{old:password,password:password+'2'})
  const cold=await start('cold')
  assert.equal((await call(cold,'api/site')).content.general.logo,image.url)
  await call(a,'api/requests','GET',undefined,401)
  await call(a,'api/login','POST',{username:'admin',password:password+'2'})
  const previous=cookie
  await call(b,'api/logout','POST')
  cookie=previous
  await call(a,'api/requests','GET',undefined,401)
  const db=new pg.Client({connectionString:url.href})
  await db.connect()
  try{
    const {rows}=await db.query("SELECT relrowsecurity FROM pg_class WHERE relnamespace='housecare'::regnamespace AND relkind='r'")
    assert.equal(rows.length,7)
    assert.ok(rows.every(r=>r.relrowsecurity))
    // Simulate an existing installation without email settings or bootstrap password.
    await db.query('DROP TABLE housecare.email_settings')
    delete process.env.ADMIN_PASSWORD
    const upgraded=await start('upgrade')
    assert.equal((await call(upgraded,'api/site')).content.general.logo,image.url)
    await call(upgraded,'api/login','POST',{username:'admin',password:password+'2'})
    assert.equal((await call(upgraded,'api/email')).configured,false)
  }finally{await db.end()}
})
