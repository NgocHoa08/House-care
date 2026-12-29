import { $, $$, api, esc as e, icon, failure } from './common.js'
import { groups, spec, statuses, normalizePhone } from './schema.js'

const editor=$('#editor')
let site,requests,tab='inbox',timer,filter='',search='',dirty=false
let stream,refreshTimer,generation=0,connection='Đang kết nối…'
const notificationSupported=()=>window.isSecureContext&&'Notification' in window
const alertsEnabled=()=>notificationSupported()&&Notification.permission==='granted'&&localStorage.getItem('hc-notify')==='on'
const appointment=row=>row.appointment?row.appointment.slice(0,10).split('-').reverse().join('/')+' lúc '+row.appointment.slice(11):''

function indicators(){
  if(!requests) return
  const n=requests.filter(r=>r.status==='Mới').length
  document.title=(n?'('+n+') ':'')+'Quản trị House Care'
  $('#count').textContent=n
  $('#count').hidden=!n
  if($('#sync')){
    $('#sync').textContent=connection
    $('#sync').classList.toggle('online',connection==='Đang nhận yêu cầu')
    $('#notify').textContent=alertsEnabled()?'Tắt thông báo':'Bật thông báo'
    $$('[data-filter]').forEach(btn=>{
      btn.querySelector('b').textContent=requests.filter(r=>!btn.dataset.filter||r.status===btn.dataset.filter).length
    })
  }
}
async function allRequests(){
  const rows=[]
  let batch
  do{
    const headers=rows.length?{'X-Before-Id':String(rows.at(-1).id)}:{}
    batch=await api('requests','GET',undefined,headers)
    rows.push(...batch)
  }while(batch.length===150)
  return rows
}
function stopWatching(){
  generation++
  stream?.close()
  clearInterval(refreshTimer)
  refreshTimer=null
  stream=null
  connection='Đang kết nối…'
}
async function refreshRequests(checkVersion=false){
  const current=++generation
  try{
    if(checkVersion===true){
      const summary=await api('inbox-version')
      if(current!==generation||!requests) return
      if(Number(summary.total)===requests.length && summary.latest===(requests[0]?.id??null)
        && Number(summary.revisions)===requests.reduce((sum,r)=>sum+r.rev,0)){
        connection='Đang nhận yêu cầu'
        indicators()
        return
      }
    }
    const rows=await allRequests()
    if(current!==generation || !requests) return
    const fresh=rows.filter(r=>r.id>(requests[0]?.id||0) && r.status==='Mới')
    requests=rows
    connection=site.poll||stream?.readyState===1?'Đang nhận yêu cầu':'Đang kiểm tra định kỳ'
    indicators()
    if(tab==='inbox') results()
    if(!fresh.length) return
    const title=fresh.length===1?'Có yêu cầu mới #'+fresh[0].id:'Có '+fresh.length+' yêu cầu mới'
    toast(title)
    if(alertsEnabled()){
      try{
        const notification=new Notification(title,{body:'Mở House Care để xem và liên hệ khách hàng.',tag:'hc-'+fresh[0].id,icon:'/media/logo.webp'})
        notification.onclick=()=>{
          notification.close()
          window.focus()
          if(!requests||editor.open||!discard()) return
          search=filter=''
          tab='inbox'
          show()
          const row=requests?.find(r=>r.id===fresh[0].id)
          if(row) editRequest(row)
        }
      }catch{toast(title+' · Trình duyệt này chỉ hỗ trợ thông báo trong trang.')}
    }
  }catch(err){
    if(current!==generation) return
    if(err.status===401) return login(err.message)
    connection='Mất kết nối · Đang thử lại'
    indicators()
  }
}
function watch(){
  stopWatching()
  indicators()
  if(site.poll){
    let busy=false
    const check=async()=>{
      if(busy) return
      busy=true
      try{await refreshRequests(true)}finally{busy=false}
    }
    check()
    refreshTimer=setInterval(check,5000)
    return
  }
  stream=new EventSource('/api/events')
  stream.onmessage=refreshRequests
  stream.addEventListener('expired',()=>login('Phiên đăng nhập đã kết thúc.'))
  stream.onerror=()=>{
    connection='Đang kết nối lại…'
    indicators()
    refreshRequests()
  }
  refreshTimer=setInterval(()=>{if(connection!=='Đang nhận yêu cầu') refreshRequests()},10000)
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&refreshTimer) refreshRequests()})
async function toggleNotification(){
  if(!notificationSupported()) return toast('Thông báo hệ thống cần HTTPS hoặc localhost và trình duyệt hỗ trợ.')
  if(alertsEnabled()) localStorage.removeItem('hc-notify')
  else{
    const result=await Notification.requestPermission()
    if(result!=='granted') return toast('Chưa có quyền thông báo. Bạn vẫn nhận được yêu cầu trong trang quản trị.')
    localStorage.setItem('hc-notify','on')
    toast('Đã bật thông báo cho trình duyệt này. Giữ trang quản trị mở để nhận tin.')
  }
  indicators()
}
const options=(list,selected)=>list.map(([key,text])=>`<option value="${e(key)}" ${selected===key?'selected':''}>${e(text)}</option>`).join('')
const statusOptions=value=>options(statuses.map(x=>[x,x]),value)
function toast(text){
  clearTimeout(timer)
  $('#toast').textContent=text
  $('#toast').hidden=false
  timer=setTimeout(()=>$('#toast').hidden=true,3400)
}
function error(err){
  if(err.status===401 && !$('#login')){login(err.message);return}
  const alert=editor.open?editor.querySelector('[role=alert]'):$('[role=alert]')
  if(alert){alert.textContent=err.message;alert.scrollIntoView({block:'nearest'})}
  else toast(err.message)
}
function login(message=''){
  stopWatching()
  document.title='Quản trị House Care'
  editor.close()
  site=requests=null
  dirty=false
  tab='inbox'
  filter=search=''
  $('#app').innerHTML=`<main class="login"><form id="login">
    <img src="/media/logo.webp" alt="House Care"><h1>Đăng nhập quản trị</h1>
    <label>Tên đăng nhập<input name="username" autocomplete="username" required autofocus></label>
    <label>Mật khẩu<input name="password" type="password" autocomplete="current-password" required></label>
    <p role="alert">${e(message)}</p>
    <button class="primary">Đăng nhập ${icon('arrow-right')}</button>
    <a href="/">${icon('arrow-left')} Về trang chủ</a></form></main>`
  $('#login').onsubmit=async ev=>{
    ev.preventDefault()
    const btn=$('#login button')
    btn.disabled=true
    try{await api('login','POST',Object.fromEntries(new FormData(ev.target)));await load()}
    catch(err){error(err)}
    finally{btn.disabled=false}
  }
}
async function load(){
  ;[site,requests]=await Promise.all([api('site'),allRequests()])
  $('#app').innerHTML=`
   <header><button class="mobile" aria-label="Danh mục">${icon('menu')}</button><a href="/admin"><img src="/media/logo.webp" alt="">House Care</a>
     <a href="/" target="_blank">Xem trang ${icon('external-link')}</a><button id="logout">${icon('log-out')} Đăng xuất</button></header>
   <aside><button data-tab="inbox">${icon('inbox')} Yêu cầu tư vấn <span id="count" hidden></span></button>
    <button data-tab="email">${icon('mail')}Email nhận yêu cầu</button>
    <p>Nội dung website</p>
    ${Object.entries(groups).map(([key,[name,symbol]])=>`<button data-tab="${key}">${icon(symbol)}${name}</button>`).join('')}
    <p>Tài khoản</p><button data-tab="password">${icon('lock-keyhole')}Đổi mật khẩu</button>
   </aside><main id="panel"></main>`
  $('.mobile').onclick=()=>$('aside').classList.toggle('shown')
  $('#panel').onclick=()=>$('aside').classList.remove('shown')
  $('#logout').onclick=async()=>{
    if(!discard()) return
    try{await api('logout','POST');login()}catch(err){error(err)}
  }
  $$('[data-tab]').forEach(btn=>btn.onclick=()=>{
    if(!discard()) return
    $('aside').classList.remove('shown')
    tab=btn.dataset.tab
    show()
    window.scrollTo(0,0)
  })
  show()
  watch()
}
function discard(){return !dirty||confirm('Bỏ các chỉnh sửa chưa lưu?')}
window.addEventListener('beforeunload',ev=>{if(dirty){ev.preventDefault();ev.returnValue=true}})
function show(){
  dirty=false
  $$('[data-tab]').forEach(btn=>btn.classList.toggle('active',tab===btn.dataset.tab))
  if(tab==='inbox') inbox()
  else if(tab==='email') emailSettings()
  else if(tab==='password') password()
  else if(groups[tab][3]) collection()
  else editFields()
}
function inbox(){
  $('#panel').innerHTML=`<div class="title"><h1>Yêu cầu tư vấn</h1>
    <button id="refresh" class="outline">${icon('refresh-cw')} Làm mới</button>
    <button id="export" class="primary">${icon('download')} Xuất CSV</button></div>
    <div class="reception"><span id="sync" role="status"></span><button id="notify" type="button"></button></div>
    <div class="stats">${['',...statuses].map(status=>`<button data-filter="${status}">${status||'Tất cả'}<b></b></button>`).join('')}</div>
    <div class="box">
    <div class="search">${icon('search')}<input type="search" aria-label="Tìm yêu cầu" value="${e(search)}" placeholder="Tìm theo tên, số điện thoại, dịch vụ…"></div>
    <div id="results"></div></div>`
  $('#refresh').onclick=refreshRequests
  $('#notify').onclick=toggleNotification
  indicators()
  $('[type=search]').oninput=ev=>{search=ev.target.value;results()}
  $$('[data-filter]').forEach(btn=>btn.onclick=()=>{filter=btn.dataset.filter;results()})
  $('#export').onclick=exportCsv
  results()
}
const time=value=>new Date(value).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'})
const plain=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replaceAll('đ','d').replace(/[\s.()-]/g,'')
function filtered(){
  return requests.filter(r=>(!filter||filter===r.status)&&plain([r.id,r.name,r.phone,r.services,r.address,appointment(r),r.message,r.note].join(' ')).includes(plain(search)))
}
function results(){
  const rows=filtered()
  $$('[data-filter]').forEach(btn=>btn.classList.toggle('selected',btn.dataset.filter===filter))
  $('#export').disabled=!rows.length
  $('#results').innerHTML=rows.length?rows.map(r=>`
    <button class="row lead" data-id="${r.id}"><span><b>${e(r.name)}</b>${e(r.phone)}</span>
    <span><b>${e(r.services)||'Tư vấn chung'}</b>${e([appointment(r),r.address,r.message].filter(Boolean).join(' · '))}</span>
    <span class="status s${statuses.indexOf(r.status)}">${r.status}</span>
    <span>#${r.id}<br>${time(r.created)}</span>${icon('chevron-right')}</button>`).join(''):
    `<div class="empty">${icon('inbox')}<h3>${requests.length?'Không có yêu cầu phù hợp':'Chưa có yêu cầu tư vấn'}</h3>
    ${requests.length?'Thử đổi từ khóa hoặc bộ lọc.':'Khi khách gửi biểu mẫu liên hệ, yêu cầu sẽ xuất hiện tại đây.'}</div>`
  $$('[data-id]').forEach(btn=>btn.onclick=()=>editRequest(requests.find(r=>r.id===+btn.dataset.id)))
}
function exportCsv(){
  const rows=[['Mã','Thời gian (VN)','Họ tên','Điện thoại','Dịch vụ','Địa chỉ','Lịch mong muốn (VN)','Lời nhắn','Trạng thái','Ghi chú'],
    ...filtered().map(r=>[r.id,time(r.created),r.name,r.phone,r.services,r.address,appointment(r),r.message,r.status,r.note])]
  const cell=value=>'"'+String(value).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"'
  const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
  const a=document.createElement('a')
  a.href=url;a.download='house-care-'+new Date().toISOString().slice(0,10)+'.csv';a.click()
  setTimeout(()=>URL.revokeObjectURL(url),3000)
}
function modal(title,html){
  editor.innerHTML=`<div class="title"><h2>${e(title)}</h2><button aria-label="Đóng" class="close round">${icon('x')}</button></div>${html}`
  editor.querySelector('.close').onclick=()=>{if(discard()) editor.close()}
  editor.showModal()
  editor.scrollTop=0
}
editor.oncancel=ev=>{if(!discard())ev.preventDefault()}
editor.onclose=()=>{dirty=false;editor.innerHTML=''}
function bindForm(form,save){
  form.oninput=()=>dirty=true
  form.onsubmit=async ev=>{
    ev.preventDefault()
    const btn=form.querySelector('.primary')
    form.querySelector('[role=alert]').textContent=''
    btn.disabled=true
    try{await save(Object.fromEntries(new FormData(form)))}
    catch(err){error(err)}
    finally{btn.disabled=false}
  }
}
function editRequest(row){
  modal('Yêu cầu #'+row.id,`
    <small>${time(row.created)} · Giờ Việt Nam</small><h3>${e(row.name)}</h3>
    <a class="phone" href="tel:${normalizePhone(row.phone)}">${icon('phone')} ${e(row.phone)}</a>
    <h4>Dịch vụ</h4><p>${e(row.services)||'Tư vấn chung'}</p>
    ${row.address?'<h4>Địa chỉ cần hỗ trợ</h4><p>'+e(row.address)+'</p>':''}
    ${row.appointment?'<h4>Lịch mong muốn (giờ Việt Nam)</h4><p>'+e(appointment(row))+'</p>':''}
    <h4>Lời nhắn của khách</h4><p class="message">${e(row.message)||'Không có lời nhắn.'}</p>
    <form><label>Trạng thái<select name="status">${statusOptions(row.status)}</select></label>
      <label>Ghi chú nội bộ<textarea name="note" maxlength="2000" rows="4">${e(row.note)}</textarea></label>
      <p role="alert"></p>
      <div class="actions"><button type="button" class="delete">${icon('trash-2')} Xóa</button><button class="primary">Lưu thay đổi</button></div>
    </form>`)
  async function update(method,data){
    await api('requests/'+row.id,method,{...data,rev:row.rev})
    await refreshRequests()
    if(!requests) return
    editor.close()
    show()
    toast(method==='PATCH'?'Đã lưu yêu cầu.':'Đã xóa yêu cầu.')
  }
  bindForm(editor.querySelector('form'),data=>update('PATCH',data))
  $('#editor .delete').onclick=async()=>{
    if(confirm('Xóa vĩnh viễn yêu cầu #'+row.id+'?')){
      try{await update('DELETE',{})}catch(err){error(err)}
    }
  }
}
async function emailSettings(){
  $('#panel').innerHTML='<h1>Email nhận yêu cầu</h1><p class="hint" id="mail-loading">Đang tải thiết lập…</p>'
  const loading=$('#mail-loading')
  try{
    const settings=await api('email')
    if(loading.isConnected) renderEmail(settings)
  }catch(err){
    if(!loading.isConnected) return
    loading.textContent='Không tải được thiết lập. Chọn lại mục Email nhận yêu cầu để thử lại.'
    error(err)
  }
}
function renderEmail(settings){
  const {sender,recipient,enabled,configured,available,rev,lastAt,lastResult}=settings
  const active=enabled&&available
  $('#panel').innerHTML=`<h1>Email nhận yêu cầu</h1>
    <p class="hint">Nhận thông tin khách hàng qua Gmail ngay cả khi bạn đóng trang quản trị.</p>
    <form class="box mail-settings">
      <div class="mail-head">${icon('mail')}<h3>Thông báo qua Gmail</h3>
        <span class="status ${active?'s0':'s1'}">${active?'Đang bật':'Đang tắt'}</span></div>
      ${available?'':'<p class="mail-warning">Cần thiết lập MAIL_ENCRYPTION_KEY trên máy chủ để kết nối Gmail.</p>'}
      <fieldset ${available?'':'disabled'}>
        <label>Gmail gửi thư<input name="sender" type="email" maxlength="254" required autocomplete="off"
          placeholder="tenban@gmail.com" value="${e(sender)}"></label>
        <label>Mật khẩu ứng dụng Google<input type="password" name="password" maxlength="64" autocomplete="new-password"
          placeholder="${configured?'Đã lưu · Để trống để giữ nguyên':'16 ký tự từ Google'}" ${configured?'':'required'}></label>
        <p class="mail-guide">Bật xác minh 2 bước rồi <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noopener noreferrer">tạo mật khẩu ứng dụng ${icon('external-link')}</a> cho House Care. Không nhập mật khẩu đăng nhập Google.</p>
        <label>Email nhận yêu cầu<input type="email" name="recipient" maxlength="254" required
          placeholder="nhanyeucau@example.com" value="${e(recipient)}"></label>
        <p class="mail-guide">Có thể dùng chính Gmail gửi thư. Chỉ chọn hộp thư được phép nhận tên, số điện thoại, địa chỉ và lời nhắn của khách.</p>
        <label class="mail-toggle"><input type="checkbox" name="enabled" ${enabled?'checked':''}>Tự động gửi email khi có yêu cầu mới</label>
      </fieldset>
      <p role="alert"></p>
      <div class="actions">
        ${configured?'<button type="button" class="delete">Ngắt kết nối</button>':''}
        <button type="button" class="outline" id="mail-test">${icon('send')}Gửi thư thử</button>
        <button class="primary" ${available?'':'disabled'}>${icon('check')}Lưu thiết lập</button>
      </div>
      <p class="mail-feedback" role="status"></p>
    </form>`
  const form=$('.mail-settings')
  const test=$('#mail-test')
  const feedback=$('.mail-feedback')
  const hint=()=>{
    test.disabled=!available||!configured||dirty
    feedback.textContent=dirty||!configured?'Lưu thiết lập trước khi gửi thư thử.':
      lastAt?time(lastAt)+' · '+lastResult:'Bạn có thể gửi thư thử ngay cả khi đã tắt thông báo.'
  }
  hint()
  form.oninput=()=>{
    dirty=true
    form.elements.password.required=!configured||form.elements.sender.value.trim().toLowerCase()!==sender
    hint()
  }
  async function run(path,method,data,success){
    const buttons=[...form.querySelectorAll('button,fieldset')]
    const initial=buttons.map(el=>el.disabled)
    buttons.forEach(el=>el.disabled=true)
    form.querySelector('[role=alert]').textContent=''
    feedback.textContent=method==='POST'?'Đang gửi thư thử…':'Đang lưu…'
    try{
      const updated=await api(path,method,{...data,rev})
      if(!form.isConnected) return
      dirty=false
      renderEmail(updated)
      toast(success)
    }catch(err){
      if(!form.isConnected) return
      buttons.forEach((el,i)=>el.disabled=initial[i])
      feedback.textContent=''
      error(err)
    }
  }
  form.onsubmit=ev=>{
    ev.preventDefault()
    run('email','PUT',{...Object.fromEntries(new FormData(form)),enabled:form.elements.enabled.checked},'Đã lưu thiết lập email.')
  }
  test.onclick=()=>run('email/test','POST',{},'Gmail đã tiếp nhận thư thử. Hãy kiểm tra hộp thư.')
  if(configured) form.querySelector('.delete').onclick=()=>{
    if(confirm('Tắt thông báo và xóa thiết lập Gmail đã lưu? Các yêu cầu của khách vẫn được giữ lại.')){
      run('email','DELETE',{},'Đã ngắt kết nối Gmail.')
    }
  }
}
function password(){
  $('#panel').innerHTML=`<h1>Đổi mật khẩu</h1><form class="box password">
    <label>Mật khẩu hiện tại<input type="password" name="old" autocomplete="current-password" required></label>
    <label>Mật khẩu mới (ít nhất 12 ký tự)<input type="password" name="password" autocomplete="new-password" minlength="12" maxlength="128" required></label>
    <label>Nhập lại mật khẩu mới<input type="password" name="repeat" autocomplete="new-password" required></label>
    <p role="alert"></p><button class="primary">Đổi mật khẩu</button>
    <p class="hint">Sau khi đổi, tất cả phiên đăng nhập sẽ kết thúc.</p></form>`
  bindForm($('.password'),async data=>{
    if(data.password!==data.repeat) throw Error('Mật khẩu nhập lại không khớp.')
    await api('password','PUT',data)
    login()
    toast('Đã đổi mật khẩu. Vui lòng đăng nhập lại.')
  })
}
async function publish(value){
  const saved=await api('site','PUT',{rev:site.rev,content:{...site.content,[tab]:value}})
  site=saved
  if(editor.open) editor.close()
  show()
  toast('Đã cập nhật website.')
}
const action=(symbol,title,i)=>`<button title="${title}" aria-label="${title}" data-action="${symbol}" data-index="${i}">${icon(symbol)}</button>`
function collection(){
  const [label,,,range]=groups[tab],list=site.content[tab]
  $('#panel').innerHTML=`<div class="title"><h1>${label} <small>(${list.length})</small></h1>
    ${list.length<range[1]?'<button class="primary" id="add">'+icon('plus')+'Thêm mới</button>':''}</div>
    <div class="box collection">${list.map((row,i)=>`<div class="row">
      ${row.image?`<img src="${e(row.image)}" alt="">`:''}
      <div><b>${e(row.title)}</b><p>${e(row.description||site.content.services.find(s=>s.id===row.service)?.title||'')}</p></div>
      <div class="tools">${i?action('arrow-up','Chuyển lên',i):''}${i<list.length-1?action('arrow-down','Chuyển xuống',i):''}
      ${action('pencil','Chỉnh sửa',i)}${list.length>range[0]?action('trash-2','Xóa',i):''}</div>
    </div>`).join('')||'<p class="empty">Chưa có nội dung. Chọn “Thêm mới” để hiển thị mục này.</p>'}</div>`
  if($('#add')) $('#add').onclick=()=>editFields(list.length)
  $$('[data-action]').forEach(btn=>btn.onclick=async()=>{
    const i=+btn.dataset.index,act=btn.dataset.action
    if(act==='pencil') return editFields(i)
    const next=[...list]
    if(act==='trash-2'){
      if(tab==='services'&&site.content.quick.some(q=>q.service===list[i].id)){
        toast('Hãy đổi liên kết ở Nút chọn nhanh trước khi xóa dịch vụ này.');return
      }
      if(!confirm('Xóa “'+list[i].title+'” khỏi trang?')) return
      next.splice(i,1)
    }else{
      const target=i+(act==='arrow-up'?-1:1)
      ;[next[target],next[i]]=[next[i],next[target]]
    }
    btn.disabled=true
    try{await publish(next)}catch(err){error(err);btn.disabled=false}
  })
}
function input(key,definition,value=''){
  const {label,type,max}=spec(definition)
  const attrs=`name="${key}" maxlength="${max}" ${type==='url'?'':'required'}`
  let control=`<input ${attrs} type="${type}" value="${e(value)}">`
  if(type==='image') control=`<span class="photo">${value?`<img src="${e(value)}" alt="">`:'<img hidden alt="">'}
    <input type="file" name="${key}" accept="image/png,image/jpeg,image/webp" ${value?'':'required'}></span>`
  if(type==='area') control=`<textarea ${attrs} rows="4">${e(value)}</textarea>`
  if(type==='rating') control=`<select name="${key}">${options(['5','4','3','2','1'].map(n=>[n,n+' sao']),value)}</select>`
  if(type==='service') control=`<select name="${key}">${options(site.content.services.map(s=>[s.id,s.title]),value)}</select>`
  return `<label class="field ${type}">${label}${type==='url'?' (tùy chọn)':''}${control}</label>`
}
function editFields(index){
  const [label,,defs,range]=groups[tab]
  const value=site.content[tab],row=range?value[index]||{}:value
  const html=`<form class="fields">
    ${Object.entries(defs).map(([key,def])=>input(key,def,row[key])).join('')}
    <p role="alert"></p><div class="actions"><button class="primary">${icon('save')} Lưu thay đổi</button></div></form>`
  if(range) modal((value[index]?'Chỉnh sửa · ':'Thêm mới · ')+label,html)
  else $('#panel').innerHTML=`<h1>${label}</h1><div class="box">${html}</div>`
  const form=$('.fields')
  form.querySelectorAll('[type=file]').forEach(el=>el.onchange=async()=>{
    const file=el.files[0],preview=el.previousElementSibling
    el.setCustomValidity('')
    if(!file){
      preview.hidden=!row[el.name]
      if(row[el.name]) preview.src=row[el.name]
      return
    }
    try{
      const max=site.poll?4:5
      if(file.size>max*1024*1024) throw Error('Ảnh tối đa '+max+' MB.')
      if(!['image/png','image/webp','image/jpeg'].includes(file.type)) throw Error('Chọn ảnh JPG, PNG hoặc WebP.')
      const blob=URL.createObjectURL(file)
      preview.src=blob
      try{await preview.decode()}catch{throw Error('Không thể mở ảnh này.')}finally{URL.revokeObjectURL(blob)}
      preview.hidden=false
    }catch(err){el.setCustomValidity(err.message);el.reportValidity()}
  })
  bindForm(form,async data=>{
    const updated={...row}
    for(const [key,item] of Object.entries(data)){
      if(item instanceof File){
        if(item.size) updated[key]=(await api('images','POST',item)).url
      }else updated[key]=item.trim()
    }
    if(tab==='services'&&!updated.id) updated.id=crypto.randomUUID()
    if(!range) return publish(updated)
    const next=[...value]
    next[index]=updated
    await publish(next)
  })
}
api('session').then(({active})=>active?load():login()).catch(failure)
