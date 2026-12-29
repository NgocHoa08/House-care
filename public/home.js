import { $, $$, api, esc as e, icon, failure } from './common.js'
import { normalizePhone, validPhone } from './schema.js'
const dialog=$('#dialog')
const image=(src,alt='',lazy=true)=>`<img src="${e(src)}" alt="${e(alt)}" ${lazy?'loading="lazy"':''}>`
const close=`<button class="close round" aria-label="Đóng">${icon('x')}</button>`
const card=(item,i)=>`<article class="review">
  <div class="quote">${image('/media/quote.png')}${e(item.description)}</div>
  <div class="author">${image(item.image)}<div><strong>${e(item.title)}</strong><small>${e(item.role)}</small></div>
  <span aria-label="${item.rating} sao">${'★'.repeat(+item.rating)}</span></div></article>`
const project=(item,i)=>`<button class="project" data-index="${i}" aria-label="Xem ${e(item.title)}">${image(item.image,item.title)}<span>${icon('maximize-2')}</span></button>`
const navKeys=['home','about','services','process','benefits','reviews','map','contact']
function render({content:c}){
  const {general:g,hero:h,about:a,headings:t,team:b,contact:f}=c
  document.title=g.title
  $('meta[name=description]').content=g.description
  $('link[rel=icon]').href=g.logo
  const tel='tel:'+normalizePhone(g.phone)
  const mapLink='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(g.address)
  const socials=['Facebook','YouTube','Zalo'].filter(s=>g[s.toLowerCase()])
  $('#app').innerHTML=`
    <header>
      <a class="mobile-brand" href="#home">${image(g.logo,g.brand,false)}</a>
      <a class="call" href="${tel}">${icon('phone')}${e(g.phone)}</a>
      <button class="menu" aria-expanded="false" aria-label="Mở trình đơn" aria-controls="nav">${icon('menu')}</button>
      <nav id="nav">${navKeys.filter(k=>k!=='reviews'||c.reviews.length).map(k=>`<a href="#${k}">${e(g[k])}</a>`).join('')}</nav>
    </header>
    <main>
      <section id="home" class="hero">
        <div class="scenery">${image(h.photo,'',false)}</div>
        <div class="hero-copy">
          <a href="#home" class="logo">${image(g.logo,g.brand,false)}</a>
          <div class="headline ${h.title.length>20||h.accent.length>17||h.slogan.length>28?'wide-copy':''}"><h1>${e(h.title)}<span>${e(h.accent)}</span></h1>
            <p>${e(h.slogan)}<svg viewBox="0 0 300 21" aria-hidden="true"><path fill="#70be09" d="M0 18 Q120 -4 300 5 Q160 3 10 21Z"/></svg></p>
          </div>
        </div>
        <div class="quick">${c.quick.map((q,i)=>`<button data-quick="${i}">${image(q.image,'',false)}<span>${e(q.title)}</span></button>`).join('')||`<a class="primary" href="#contact">${e(t.book)}</a>`}</div>
        <svg class="wave" viewBox="0 0 805 210" preserveAspectRatio="none" aria-hidden="true">
         <defs>
           <linearGradient id="grass" x2=".85" y2="-.25"><stop stop-color="#a0ee11"/><stop offset=".35" stop-color="#cbff63"/><stop offset=".8" stop-color="#68c300"/></linearGradient>
           <linearGradient id="deep" x1=".45" y1="1" x2=".67" y2="0"><stop stop-color="#06652a"/><stop offset=".45" stop-color="#168124"/><stop offset="1" stop-color="#78cc05"/></linearGradient>
         </defs>
         <path fill="url(#grass)" d="M0 7 Q425 12 805 124 V210H0Z"/>
         <path fill="url(#deep)" stroke="white" stroke-width="4" d="M-5 50 Q365 -10 810 137 V217H-5Z"/>
        </svg>
        <div class="trust">${[h.trust,h.speed,h.price].map((text,i)=>`<div>${icon(['shield-check','timer','handshake'][i])}<b>${e(text)}</b></div>`).join('')}</div>
      </section>
      <section id="about" class="wrap pair">
        ${image(a.image,a.title)}
        <div><h2>${e(a.title)}<span class="about-line"><i>${e(a.lead)}</i> <em>${e(a.accent)}</em> ${e(a.end)}</span></h2>
        <p>${e(a.problem)}</p><p>${e(a.concern)}</p><p class="answer"><strong>${e(a.answer)}</strong><br>${e(a.detail)}</p><p>${e(a.story)}</p></div>
      </section>
      <section id="services" class="wrap">
        <h2>${e(t.services)}<em>${e(t.solution)}</em></h2>
        <div class="services">${c.services.map(s=>`<button data-service="${s.id}">${image(s.image)}<span><strong>${e(s.title)}</strong>${e(s.description)}</span>${icon('chevron-right')}</button>`).join('')}</div>
        <a class="primary book" href="#contact">${e(t.book)}</a>
      </section>
      <section id="process">
        <h2>${e(t.process)}<small>${e(t.subtitle)}</small></h2>
        ${c.steps.map((s,i)=>`<article><b>${String(i+1).padStart(2,'0')}</b><h3>${e(s.title)}</h3>${e(s.description)}</article>`).join('')}
        <span class="bubble">${icon('heart')}</span><span class="bubble small">${icon('heart')}</span>
      </section>
      <section class="values">
        ${image(t.image)}
        <div><h2><b>${c.values.length}</b><span>${e(t.values)}<br><strong>${e(t.promise)}</strong></span></h2>
        ${c.values.map((v,i)=>`<p>${icon(['clock-3','sprout','coins'][i%3])}${e(v.title)}</p>`).join('')}</div>
      </section>
      <section id="benefits" class="wrap pair">
        ${image(b.image)}<div><h2>${e(b.title)} <span>${e(b.accent)}</span></h2><strong>${e(b.description)}</strong>
        ${c.benefits.map(s=>`<article>${icon('circle-check')}<h3>${e(s.title)}</h3><p>${e(s.description)}</p></article>`).join('')}</div>
      </section>
      <section class="wrap pair team"><div><h2>${e(b.teamTitle)}<span>${e(b.teamAccent)}</span></h2><p>${e(b.teamText)}</p></div>${image(b.teamPhoto,b.teamTitle)}</section>
      ${['reviews','projects'].filter(k=>c[k].length).map(k=>`<section id="${k}" class="carousel"><h2>${e(t[k])}</h2>
        <div class="slider"><button class="round prev" aria-label="Trước">${icon('chevron-left')}</button><div class="items"></div>
        <button class="round next" aria-label="Sau">${icon('chevron-right')}</button></div><div class="dots"></div></section>`).join('')}
      <section id="contact">
        ${image(f.image)}
        <form id="request"><h2>${e(f.title)}</h2>
          <div class="person"><label>${e(f.name)} *<input name="name" autocomplete="name" required minlength="2" maxlength="100" placeholder="Nhập họ và tên"></label>
          <label>${e(f.phone)} *<input type="tel" autocomplete="tel" name="phone" required maxlength="24" placeholder="Nhập số điện thoại"></label></div>
          <fieldset><legend>${e(f.choices)}</legend><div>${c.services.map(s=>`<label><input type="checkbox" name="services" value="${s.id}">${e(s.title)}</label>`).join('')}</div></fieldset>
          <label class="location">Địa chỉ cần hỗ trợ (tùy chọn)<input name="address" autocomplete="street-address" maxlength="240" placeholder="Phường, quận, tỉnh hoặc thành phố"></label>
          <details class="schedule"><summary>${icon('calendar-days')} Chọn lịch mong muốn (tùy chọn) ${icon('chevron-down')}</summary>
            <input type="datetime-local" aria-label="Ngày giờ mong muốn" name="appointment">
            <small>Giờ Việt Nam. Chúng tôi sẽ gọi lại để xác nhận.</small>
          </details>
          <label>${e(f.note)}<textarea name="message" maxlength="1440" placeholder="Nhập nội dung"></textarea></label>
          <small class="privacy">House Care sẽ dùng thông tin này để liên hệ và xác nhận yêu cầu của bạn.</small>
          <p role="alert"></p><button class="primary">${e(f.send)}${icon('send')}</button>
        </form>
      </section>
    </main>
    <footer><div class="wrap">
      <a href="#home" class="footer-logo">${image(g.logo,g.brand)}</a>
      <div><h3>${e(g.contact)}</h3>
        <a href="${tel}">${icon('phone')}<span><b>Hotline</b> ${e(g.phone)}</span></a>
        <a href="${mapLink}" target="_blank" rel="noopener">${icon('map-pin')}${e(g.address)}</a>
        <a href="mailto:${e(g.email)}">${icon('mail')}${e(g.email)}</a>
      </div>
      <div id="map"><h3>${e(g.map)}</h3>
        <button class="view-map">${icon('map-pin')}Xem bản đồ</button>
        <a href="${mapLink}" target="_blank" rel="noopener">Chỉ đường trên Google Maps ${icon('external-link')}</a>
      </div>
      <div class="links">${socials.length?`<h3>${e(f.follow)}</h3>`+socials.map(s=>`<a target="_blank" rel="noopener" href="${e(g[s.toLowerCase()])}">${s} ${icon('external-link')}</a>`).join(''):''}
      <a href="/admin">${icon('lock-keyhole')}Quản trị</a></div>
    </div></footer>`
  $('.view-map').onclick=()=>{
    const frame=document.createElement('iframe')
    frame.title='Bản đồ '+g.brand
    frame.src='https://www.google.com/maps?q='+encodeURIComponent(g.address)+'&output=embed'
    $('.view-map').replaceWith(frame)
  }
  const header=$('header')
  function menu(open){
    header.classList.toggle('open',open)
    $('.menu').setAttribute('aria-expanded',String(open))
    $('.menu').setAttribute('aria-label',open?'Đóng trình đơn':'Mở trình đơn')
    $('.menu').innerHTML=icon(open?'x':'menu')
  }
  $('.menu').onclick=()=>menu(!header.classList.contains('open'))
  document.addEventListener('click',ev=>{if(!ev.composedPath().includes($('.menu'))&&header.classList.contains('open')) menu(false)})
  function scroll(){header.classList.toggle('solid',scrollY>24)}
  window.addEventListener('scroll',scroll,{passive:true})
  scroll()
  const form=$('#request')
  const schedule=$('.schedule'),appointment=form.elements.appointment
  const localTime=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,16)
  schedule.ontoggle=()=>{if(schedule.open) appointment.min=localTime()}
  $('.book').onclick=()=>{schedule.open=true}
  appointment.oninvalid=()=>{schedule.open=true}
  form.onreset=()=>{schedule.open=false}
  let generatedNote=''
  function syncNote(){
    const message=form.elements.message
    if(message.value && message.value!==generatedNote) return
    generatedNote=c.quick.filter(q=>form.querySelector('[value="'+q.service+'"]').checked && selected.has(q.title)).map(q=>q.title).join(', ')
    message.value=generatedNote
  }
  const selected=new Set()
  form.addEventListener('reset',()=>{selected.clear();generatedNote=''})
  form.querySelector('fieldset').onchange=ev=>{
    if(!ev.target.checked){
      c.quick.filter(q=>q.service===ev.target.value).forEach(q=>selected.delete(q.title))
      syncNote()
    }
  }
  function choose(id){
    form.querySelector('[value="'+id+'"]').checked=true
    location.hash='contact'
    $('#contact').scrollIntoView()
  }
  $$('[data-service]').forEach(btn=>btn.onclick=()=>choose(btn.dataset.service))
  $$('[data-quick]').forEach(btn=>btn.onclick=()=>{
    const q=c.quick[btn.dataset.quick]
    choose(q.service)
    selected.add(q.title)
    syncNote()
  })
  let lastPayload,submission
  form.onsubmit=async ev=>{
    ev.preventDefault()
    const button=form.querySelector('button'),notice=form.querySelector('[role=alert]')
    const data=new FormData(form)
    if(data.get('name').trim().length<2){notice.textContent='Vui lòng nhập họ tên từ 2 ký tự.';form.elements.name.focus();return}
    if(!validPhone(data.get('phone'))){notice.textContent='Số điện thoại chưa đúng. Ví dụ 0912 345 678.';form.elements.phone.focus();return}
    if(appointment.value){
      if(appointment.value<=localTime()){
        schedule.open=true
        notice.textContent='Vui lòng chọn thời gian trong tương lai.'
        appointment.focus()
        return
      }
    }
    if(button.disabled) return
    const payload={...Object.fromEntries(data),services:data.getAll('services')}
    // Retry the same submission if the connection dropped after the server saved it.
    if(JSON.stringify(payload)!==lastPayload){
      submission=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
      lastPayload=JSON.stringify(payload)
    }
    button.disabled=true
    notice.textContent='Đang gửi…'
    try{
      const {id}=await api('requests','POST',{...payload,submission})
      lastPayload=null
      notice.textContent=''
      form.reset()
      dialog.innerHTML=close+`<div class="success">${icon('circle-check')}<h2>Đã gửi yêu cầu #${id}</h2><p>${e(f.success)}</p><button class="primary">Đóng</button></div>`
      dialog.querySelector('.primary').onclick=()=>dialog.close()
      dialog.showModal()
    }catch(err){notice.textContent=err.status?err.message:'Chưa xác nhận được việc gửi. Hãy thử lại hoặc gọi '+g.phone+'.'}
    finally{button.disabled=false}
  }
  let current=0
  function showPhoto(i){
    const list=c.projects
    current=(i+list.length)%list.length
    const item=list[current]
    dialog.innerHTML=close+`<figure>${image(item.image,item.title,false)}<figcaption>${e(item.title)} · ${current+1}/${list.length}</figcaption></figure>`+
      (list.length>1?`<button aria-label="Ảnh trước" class="round prev">${icon('chevron-left')}</button><button aria-label="Ảnh sau" class="round next">${icon('chevron-right')}</button>`:'')
    if(!dialog.open) dialog.showModal()
  }
  dialog.onclick=ev=>{
    if(ev.target===dialog || ev.target.closest('.close')) dialog.close()
    if(ev.target.closest('.prev')) showPhoto(current-1)
    if(ev.target.closest('.next')) showPhoto(current+1)
  }
  document.addEventListener('keydown',ev=>{
    if(ev.key==='Escape') menu(false)
    if(dialog.open && dialog.querySelector('figure')){
      if(ev.key==='ArrowRight') showPhoto(current+1)
      if(ev.key==='ArrowLeft') showPhoto(current-1)
    }
  })
  function carousel(key,draw){
    const section=$('#'+key)
    if(!section) return
    const items=section.querySelector('.items'),dots=section.querySelector('.dots'),list=c[key]
    const prev=section.querySelector('.prev'),next=section.querySelector('.next')
    let start=0,touch
    function slide(offset){
      start=(start+offset+list.length)%list.length
      const count=innerWidth<=670?(key==='projects'?2:1):innerWidth<=900?(key==='projects'?3:2):key==='projects'?4:3
      const ids=Array.from({length:Math.min(list.length,count)},(_,i)=>(i+start)%list.length)
      items.innerHTML=ids.map(i=>draw(list[i],i)).join('')
      prev.hidden=next.hidden=list.length<=1
      dots.innerHTML=list.length<=1?'':list.map((_,i)=>`<button aria-label="Xem mục ${i+1}" aria-pressed="${start===i}" data-pos="${i}"></button>`).join('')
      items.querySelectorAll('.project').forEach(btn=>btn.onclick=()=>showPhoto(+btn.dataset.index))
    }
    prev.onclick=()=>slide(-1)
    next.onclick=()=>slide(1)
    dots.onclick=ev=>{if(ev.target.dataset.pos) slide(+ev.target.dataset.pos-start)}
    items.ontouchstart=ev=>{touch=ev.changedTouches[0]}
    items.ontouchend=ev=>{
      const end=ev.changedTouches[0],delta=touch.clientX-end.clientX
      if(Math.abs(delta)>50 && Math.abs(delta)>Math.abs(touch.clientY-end.clientY)) slide(Math.sign(delta))
    }
    addEventListener('resize',()=>slide(0))
    slide(0)
  }
  carousel('reviews',card)
  carousel('projects',project)
  if(navKeys.includes(location.hash.slice(1))) requestAnimationFrame(()=>$(location.hash)?.scrollIntoView({behavior:'instant'}))
}
api('site').then(render).catch(failure)
