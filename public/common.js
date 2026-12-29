export function esc(value){
  return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
}
export const icon = name=>`<svg class="icon" aria-hidden="true"><use href="/icons.svg#${name}"></use></svg>`
export const $ = selector=>document.querySelector(selector)
export const $$ = selector=>[...document.querySelectorAll(selector)]
export async function api(path,method='GET',data,headers={}){
  const file=data instanceof File
  let response
  try{
    response=await fetch('/api/'+path,{method,signal:AbortSignal.timeout(file?90000:20000),headers:{'X-House-Care':'1',...headers,...(data?{'Content-Type':file?'application/octet-stream':'application/json'}:{})},
      body:file?data:JSON.stringify(data)})
  }catch{throw Error('Không thể kết nối máy chủ. Kiểm tra kết nối và thử lại.')}
  const result=await response.json().catch(()=>{throw Error('Máy chủ chưa phản hồi đúng. Vui lòng thử lại sau.')})
  if(!response.ok) throw Object.assign(Error(result.error),{status:response.status})
  return result
}
export function failure(error){
  $('#app').innerHTML='<div class="loading"><p>'+esc(error.message)+'</p><button class="primary">Tải lại</button></div>'
  $('.loading button').onclick=()=>location.reload()
}
