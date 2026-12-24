import {$,root,esc,icon,btn,state,api,toast,dialog,close,reference} from './ui.js'
import {home,loadShelf,productAction,catalog,shelf} from './products.js'
import {analyze,showResult,archive,resultAction} from './results.js'
import {library,libraryAction,pairList} from './library.js'
import {storageKey} from './ui.js'
import {personal,initPersonal} from './personal.js'
import {toolsNav} from './studio.js'

function nav(){
    const active=location.hash.slice(1).split('/')[0]||'analisis'
    $('#nav').innerHTML=[['analisis','Beranda','house'],['produk','Produk','package'],['katalog','Bahan','book-open'],['rutinitas','Rutinitas','calendar-days'],['jurnal','Jurnal','notebook-pen'],['arsip','Arsip','bookmark']]
        .map(([id,label,ico])=>`<a href="#${id}" ${(active==='hasil'?'analisis':active)===id?'aria-current="page"':''}>${icon(ico,18)}${label}</a>`).join('')
    const dark=document.documentElement.dataset.theme==='dark'
    $('#account').innerHTML=`<button class="square language" type="button" data-language aria-label="${document.documentElement.lang==='en'?'Bahasa Indonesia':'English'}" title="${document.documentElement.lang==='en'?'Bahasa Indonesia':'English'}">${document.documentElement.lang==='en'?'ID':'EN'}</button><button data-act="theme" class="square" title="Ganti tema" aria-label="Tema ${dark?'terang':'gelap'}">${icon(dark?'sun':'moon',19)}</button><a class="btn secondary" href="#profil">${icon('user-round',17)}${esc(state.member?.name?.split(' ')[0]||'Profil')}</a>${state.user?'<a class="square" href="#staf" aria-label="Panel staf">'+icon('shield-check')+'</a>':''}`
}
async function refresh(){
    const [catalog,products]=await Promise.all([api('/catalog'),api('/products')])
    Object.assign(state,catalog,products)
    nav()
}
function guide(){
    dialog('Cara kerja Rona',`<div class="guide">
    <h3>1. Catat bahan pada label</h3><p>Tambahkan satu kartu untuk setiap produk atau varian. Cari nama bahan di katalog. Jika namanya belum jelas, catat sebagai Belum Terpetakan.</p>
    <h3>2. Pilih 2–5 produk</h3><p>Tandai sesi pemakaian setiap produk. Rona memeriksa bahan yang berulang, membandingkan pasangan dari produk berbeda, dan mencari sesi yang sama.</p>
    <h3>3. Baca cakupan hasil</h3><p>${state.publishedCount?'Ada '+state.publishedCount+' aturan yang tersedia.':'Belum ada aturan yang diterbitkan oleh staf.'} Hanya aturan yang disetujui dan diterbitkan yang dapat memunculkan temuan. Hasil tidak menilai keamanan pribadi atau menggantikan pemeriksaan tenaga kesehatan.</p>
    <h3>4. Susun rutinitasmu</h3><p>Simpan kartu, lalu buka Rutinitas untuk mengatur jadwal dan Jurnal untuk mencatat perkembangan. Di Profil kamu bisa mengatur penyimpanan dan sinkronisasi.</p>
    <p class="note">Kartu dan arsip disimpan di peramban. Analisis mengirim ID sementara, ID bahan, jumlah istilah belum terpetakan, dan sesi. Foto pemindai diproses di perangkat. Periksa ulang tulisan sebelum memetakan.</p>
    <div class="row"><a href="#evaluasi">Isi evaluasi</a><a href="#staf">Ruang staf</a></div>
    ${btn('demo','Coba simulasi aturan','flask-conical','btn full')}</div>`)
}
function errorPage(error){
    root.innerHTML=`<div class="panel empty"><h2>Halaman belum bisa dibuka</h2><p>${esc(error.message)}</p>${btn('reload','Muat ulang','refresh-cw')}</div>`
}
async function route(){
    close()
    document.querySelector('.scan-dialog[open]')?.close()
    nav()
    window.scrollTo(0,0)
    const [page,id]=location.hash.slice(1).split('/')
    toolsNav(page)
    try{
        if(state.guestOnly&&['staf','kelola','evaluasi'].includes(page)){location.hash='analisis';return}
        if(page==='staf'){
            root.innerHTML='<p>Memuat panel staf…</p>'
            const {renderStaff}=await import('./staff.js')
            if(location.hash.split('/')[0]==='#staf')await renderStaff({root,api,icon,esc,toast,refresh,reference,dialog,close,get user(){return state.user}},id)
        } else if(page==='kelola'){
            if(state.user?.role!=='admin'){location.hash='staf';return}
            await (await import('./admin.js')).manageProducts(refresh)
        } else if(page==='evaluasi') (await import('./evaluation.js')).evaluate()
        else if(['rutinitas','jurnal','profil','cerdas'].includes(page))await personal(page)
        else if(['banding','anggaran','bpom'].includes(page))await (await import('./shop.js')).shop(page,id)
        else if(page==='pindai')(await import('./multi.js')).multi()
        else if(page==='asisten')await (await import('./assistant.js')).assistant()
        else if(page==='produk')library()
        else if(page==='pasangan')await pairList()
        else if(page==='jelajah')(await import('./explore.js')).explore()
        else if(page==='katalog')catalog()
        else if(page==='arsip'&&!id)archive()
        else if(page==='hasil'||(page==='arsip'&&id))showResult(id)
        else home()
        if(state.guestOnly)document.querySelectorAll('[href="#staf"],[href="#evaluasi"]').forEach(a=>a.hidden=true)
    }catch(e){errorPage(e)}
}
$('.skip').onclick=e=>{e.preventDefault();root.focus()}
document.addEventListener('click',async e=>{
    const el=e.target.closest('[data-act]')
    if(!el || !el.isConnected)return
    const {act,id}=el.dataset
    if(el.closest('.staff'))return
    try{
        if(act==='close')close()
        else if(act==='theme'){
            const theme=document.documentElement.dataset.theme==='dark'?'light':'dark'
            document.documentElement.dataset.theme=theme
            nav()
            toolsNav(location.hash.slice(1).split('/')[0])
            try{localStorage.setItem('rona.theme',theme)}catch{}
        }
        else if(act==='reload')location.reload()
        else if(act==='guide')guide()
        else if(act==='demo'||act==='analyze'){
            el.disabled=true
            await analyze(act==='demo')
        }
        else if(act.startsWith('lib-'))await libraryAction(act,id)
        else if(['save','remove-archive'].includes(act))resultAction(act,id)
        else if(!location.hash.startsWith('#staf'))productAction(act,id)
    }catch(error){
        const modal=$('dialog[open]')
        if(modal){
            let alert=$('[role="alert"]',modal)
            if(!alert){
                alert=document.createElement('p')
                alert.setAttribute('role','alert')
                alert.className='error'
                modal.append(alert)
            }
            alert.textContent=error.message
            alert.scrollIntoView({block:'nearest'})
        }else toast(error.message)
    }
    finally {if(act==='analyze'||act==='demo')el.disabled=false}
})
window.addEventListener('storage',e=>{
    if(e.key===storageKey('cards')&&!shelf.examples){
        const selected=shelf.selected
        loadShelf(false)
        shelf.selected=selected.filter(id=>shelf.cards.some(c=>c.id===id))
        if($('#products')&&!$('dialog').open)home()
    }
    if(e.key===storageKey('archives')&&location.hash==='#arsip')archive()
})
async function start(){
    try{
        await refresh()
        loadShelf()
        initPersonal()
        window.addEventListener('hashchange',route)
        await route()
    }catch(e){errorPage(e)}
}
start()
if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{})
window.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault()
    $('#install').hidden=false
    $('#install').onclick=async()=>{await e.prompt();$('#install').hidden=true}
})
