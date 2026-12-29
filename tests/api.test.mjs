import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import { once } from 'node:events'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomBytes } from 'node:crypto'

test('House Care API', async t=>{
  const dir=await mkdtemp(join(tmpdir(),'house-care-test-'))
  const password=randomBytes(18).toString('hex')
  let server,origin,cookie=''
  async function start(){
    server=spawn(process.execPath,['server.mjs'],{env:{...process.env,DATABASE_URL:'',HOST:'127.0.0.1',PORT:'0',ADMIN_PASSWORD:password,DATA_DIR:dir}})
    const [output]=await once(server.stdout,'data')
    origin=output.toString().trim().split(' ')[2]
  }
  async function stop(){
    if(server?.exitCode===null && !server.killed){
      const done=once(server,'exit')
      server.kill()
      await done
    }
  }
  t.after(async()=>{await stop();await rm(dir,{recursive:true,force:true,maxRetries:3})})
  await start()
  async function call(method,path,data,status=200,headers={}){
    const raw=Buffer.isBuffer(data)
    const res=await fetch(origin+'/api/'+path,{
      method,headers:{'X-House-Care':'1','Content-Type':raw?'application/octet-stream':'application/json',cookie,...headers},
      body:raw?data:JSON.stringify(data)})
    const payload=await res.json()
    assert.equal(res.status,status,method+' '+path+' '+(payload.error||res.status))
    const key=res.headers.get('set-cookie')
    if(key) cookie=key.split(';')[0]
    return payload
  }
  const auth=()=>call('POST','login',{username:'admin',password})
  const details={name:'Khách thử',phone:'0912345678',services:['s1'],message:'Kiểm tra'}
  await t.test('Private resources and protected writes',async()=>{
    await call('GET','requests',undefined,401)
    await call('GET','events',undefined,401)
    await call('PUT','site',{},401)
    await call('POST','images',Buffer.from('no'),401)
    await call('POST','login',{username:'admin',password:'wrong'},401)
    await call('POST','requests',details,403,{origin:'http://other.invalid'})
    for(const path of ['/.data/access.txt','/server.mjs','/.data/housecare.sqlite']){
      assert.equal((await fetch(origin+path)).status,404)
    }
  })
  await t.test('Only valid customer requests are recorded',async()=>{
    for(const patch of [{phone:'abc'},{name:' '},{services:['missing']},{message:'x'.repeat(1501)}])
      await call('POST','requests',{...details,...patch},400)
    for(const appointment of ['2001-01-01T12:00','2099-02-30T10:00','no-date'])
      await call('POST','requests',{...details,appointment},400)
    const request={...details,appointment:'2099-12-24T09:00',address:'Hà Nội',submission:randomBytes(16).toString('hex')}
    const result=await call('POST','requests',request,201)
    assert.deepEqual(await call('POST','requests',request),result)
    assert.equal(result.id,1)
    await auth()
    const rows=await call('GET','requests')
    assert.equal(rows.length,1)
    const [row]=rows
    assert.equal(row.address,'Hà Nội')
    assert.equal(row.appointment,request.appointment)
    assert.match(row.services,/Cầu thang/)
    const update={rev:1,note:'Hẹn khách',status:'Đã hẹn'}
    await call('PATCH','requests/1',{...update,status:'bad'},400)
    await call('PATCH','requests/1',update)
    await call('PATCH','requests/1',update,409)
    await call('DELETE','requests/1',{rev:1},409)
  })
  await t.test('Configuration, image validation and conflict handling',async()=>{
    const data=await call('GET','site')
    const invalid=structuredClone(data)
    invalid.content.general.facebook='javascript:alert(1)'
    await call('PUT','site',invalid,400)
    invalid.content.general.facebook=''
    invalid.content.services=invalid.content.services.filter(s=>s.id!=='s2')
    await call('PUT','site',invalid,400)
    await call('POST','images',Buffer.from('<html>'),400)
    const file=await readFile('Ellipse 235.png')
    const {url}=await call('POST','images',file,201)
    const bytes=Buffer.from(await (await fetch(origin+url)).arrayBuffer())
    assert.deepEqual(bytes,file)
    data.content.general.logo=url
    data.content.hero.title='Đã cập nhật'
    await call('PUT','site',data)
    await call('PUT','site',data,409)
  })
  await t.test('Restart retains content and notes, invalidates sessions',async()=>{
    await stop()
    await start()
    await call('GET','requests',undefined,401)
    await auth()
    assert.equal((await call('GET','site')).content.hero.title,'Đã cập nhật')
    const [row]=await call('GET','requests')
    assert.equal(row.note,'Hẹn khách')
    await call('DELETE','requests/1',{rev:row.rev})
    assert.deepEqual(await call('GET','requests'),[])
    await call('POST','logout')
    await call('GET','requests',undefined,401)
  })
})
