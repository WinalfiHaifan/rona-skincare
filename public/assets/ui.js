export const $ = (selector, el=document) => el.querySelector(selector)
export const root = $('#konten')
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export function icon(name, size=18) {
    const data = window.lucide.icons[name.replace(/(^|-)([a-z0-9])/g,(_,sep,c)=>c.toUpperCase())]
    if (!data) return ''
    const svg = window.lucide.createElement(data)
    svg.setAttribute('width',size)
    svg.setAttribute('height',size)
    svg.setAttribute('aria-hidden','true')
    svg.setAttribute('stroke-width','1.8')
    return svg.outerHTML
}
export const btn = (act,text,ico='',cls='btn',id='',title=text) =>
    `<button type="button" class="${cls}" data-act="${act}" data-id="${esc(id)}" aria-label="${esc(title)}" title="${esc(title)}">${ico?icon(ico):''}${esc(text)}</button>`
export const sessions = ['Pagi','Siang','Malam']
export const sessionIcon = s=>({'Pagi':'sunrise','Siang':'sun','Malam':'moon'}[s]||'clock')
export const date = t=>new Date(t).toLocaleString('id-ID',{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})
export const schedule = c=>c.sessions.length ? c.sessions.map(s=>`<span>${icon(sessionIcon(s),15)}${esc(s)}</span>`).join('') : '<span>Belum Ditentukan</span>'
export function reference(r) {
    const link = r.url || (r.doi ? 'https://doi.org/'+r.doi : '')
    const title = /^https?:\/\//i.test(link) ? `<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(r.title)} ${icon('external-link',14)}</a>` : esc(r.title)
    return `<div class="reference"><strong>${title}</strong><div>${esc([...new Set([r.authors,r.publisher,r.year].filter(Boolean))].join(', '))}</div>
    ${r.doi?`<div>DOI ${esc(r.doi)}</div>`:''}${r.location?`<div>${esc(r.location)}</div>`:''}${r.note?`<p>${esc(r.note)}</p>`:''}</div>`
}
let timer
export function toast(text){
    clearTimeout(timer)
    const el=$('#notice')
    el.textContent=text
    el.classList.add('show')
    timer=setTimeout(()=>el.classList.remove('show'),4000)
}
export function dialog(title,html){
    const box=$('dialog')
    box.className=''
    box.innerHTML=`<div class="row between dlghead"><h2 id="dlg-title">${esc(title)}</h2>${btn('close','','x','square','','Tutup')}</div>${html}`
    if(!box.open) box.showModal()
    box.scrollTop=0
    return box
}
export function close(){ $('dialog').close() }
export function confirmAction(title,detail,button,action){
    const box=dialog(title,`<p>${esc(detail)}</p><div class="row end">${btn('close','Batal','','btn secondary')}<button class="btn danger" id="confirm">${esc(button)}</button></div>`)
    $('#confirm',box).onclick=()=>{close(); action()}
}
export const state={ingredients:[],csrf:'',user:null}
export async function api(path, body) {
    let res
    try {
        res=await fetch('/api'+path,{method:body?'POST':'GET',cache:'no-store',
            headers:{'Accept':'application/json','Content-Type':'application/json','X-CSRF-Token':state.csrf},
            body:body? JSON.stringify(body):undefined})
    } catch {throw new Error('Server Rona tidak terhubung. Jalankan kembali Rona dan coba lagi.')}
    const data=await res.json().catch(()=>null)
    if(!res.ok || !data) {
        const error=new Error((res.status<500 && data?.message) || 'Layanan Rona belum tersedia. Periksa koneksi basis data.')
        error.status=res.status
        throw error
    }
    if(data.csrf) state.csrf=data.csrf
    if('user' in data) state.user=data.user
    if('member' in data) state.member=data.member
    return data
}
export const storageKey=key=>'rona.v1.'+(state.member?'u.'+state.member.id+'.':'')+key
export function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(storageKey(key))??'null') ?? fallback }
    catch {toast('Penyimpanan peramban tidak dapat dibaca. Periksa pengaturan situs.');return fallback}
}
export function persist(key,value) {
    try { localStorage.setItem(storageKey(key),JSON.stringify(value));return true }
    catch {toast('Gagal menyimpan. Periksa izin atau ruang penyimpanan peramban.');return false}
}
export const matches = (v,q)=>String(v).toLowerCase().includes(q.trim().toLowerCase())
export function ingredients(query=''){
    return state.ingredients.filter(i=>[i.name,...i.aliases].some(s=>matches(s,query)))
        .sort((a,b)=>Number(b.name.toLowerCase()===query.trim().toLowerCase())-Number(a.name.toLowerCase()===query.trim().toLowerCase()) || a.name.localeCompare(b.name))
}
export function art(category) {
    const kind=({'Pembersih wajah':'pump','Toner':'toner','Serum':'serum','Pelembap':'jar','Tabir surya':'tube','Eksfolian':'toner','Masker':'jar','Krim mata':'tube'})[category]||'serum'
    const paths={
        pump:'<path d="M20 10h18l4 2M28 10v6M23 16h10v5H23zM17 32q0-10 7-10h8q7 0 7 10v21q0 3-3 3H20q-3 0-3-3Z"/><path d="M23 36h10m-10 4h6"/>',
        toner:'<rect x="21" y="7" width="14" height="11" rx="2"/><rect x="17" y="19" width="22" height="37" rx="5"/><path d="M23 34h10m-10 4h7"/>',
        serum:'<path d="M23 21v-8a5 5 0 0 1 10 0v8M19 21h18v8H19zM20 29q-6 3-6 8v15q0 4 4 4h20q4 0 4-4V37q0-5-6-8Z"/><path d="M22 40h12m-12 5h8"/>',
        jar:'<rect x="7" y="19" width="42" height="10" rx="3"/><path d="M9 29h38v16q0 5-5 5H14q-5 0-5-5Z"/><path d="M21 38h14m-14 4h9"/>',
        tube:'<path d="M12 10h32l-6 37H18ZM19 47h18v8H19ZM13 15h30"/><circle cx="28" cy="30" r="5"/>'
    }
    return `<span aria-hidden="true" class="art ${kind}"><svg width="50" height="55" viewBox="0 0 56 64" stroke="currentColor" stroke-width="2.15" fill="white" stroke-linejoin="round" stroke-linecap="round">${paths[kind]}</svg></span>`
}
