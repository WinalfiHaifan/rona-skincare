import {root,state,esc,$,toast} from './ui.js'
import {modal,field,notice} from './personal-data.js'
import {tasks,evaluate} from './evaluation.js'

export async function cloud(path,body){
    const options={method:body?'POST':'GET',cache:'no-store',credentials:'same-origin',signal:AbortSignal.timeout(body?30000:12000)}
    if(body){
        options.headers={'Content-Type':'application/json','X-Rona':'3.1'}
        options.body=JSON.stringify(path==='/evaluation'?{...body,language:document.documentElement.lang}:body)
    }
    const r=await fetch('/cloud/'+path.split('/').pop(),options)
    const result=await r.json()
    if(!r.ok)throw Error(result.message||'Layanan tidak tersedia.')
    return result
}
export async function session(){
    try{return {...await cloud('/session'),online:true}}
    catch{return {online:true,unavailable:true,member:null}}
}
const authLink=(route='profil')=>`<a target="_top" class="btn" href="${esc(state.signin.split('?')[0]+'?return_to='+encodeURIComponent('/#'+route))}">Masuk dengan ChatGPT</a>`
const exitLink=()=>`<a class="link" target="_top" href="${esc(state.signout)}">Keluar</a>`
export function onlinePanel(){
    return `<section class="panel stack"><h2>Akun Rona</h2>${state.unavailable?'<p>Layanan akun sedang tidak tersedia. Kamu tetap dapat memakai mode tamu.</p>':
        state.signedIn?`<p>Kamu sudah masuk. Aktifkan profil agar bisa menyimpan salinan terenkripsi antarperangkat.</p>
        <button class="btn" data-self="ac-activate">Aktifkan profil Rona</button>${exitLink()}`:
        `<p>Mode tamu aktif. Masuk jika ingin mendaftar atau memindahkan catatan ke perangkat lain.</p>${authLink()}`}
        <small>Data tamu terpisah. Tidak ada unggahan otomatis.</small></section>`
}
export function manageCloud(op,purge,reload){
    const m=state.member, title={activate:'Aktifkan profil Rona',account:'Ubah nama panggilan',clear:'Hapus salinan server',delete:'Hapus akun Rona',logout:'Keluar dari Rona'}[op]
    const notes={activate:'Rona menyimpan nama panggilan dan pengenal akun tersamar. Unggah salinan hanya jika diperlukan. Akun Rona dapat dihapus dari Profil.',logout:'Pada perangkat bersama, bersihkan juga data akun lokal yang belum diunggah.',delete:'Profil Rona, salinan di server dan catatan akun di peramban ini akan dihapus. Akun ChatGPT, data tamu, survei, dan telaah tetap ada. Bersihkan juga perangkat lain.',clear:'Hanya salinan di server yang akan dihapus. Data di perangkat tetap ada.'}
    const destructive=['clear','delete'].includes(op)
    modal(title, (notes[op]?notice(notes[op]):'')+
      (['activate','account'].includes(op)?field('Nama panggilan',`<input required name="name" maxlength="48" value="${esc(m?.name)}">`):'')+
      (destructive||op==='activate'?`<label class="ps-check"><input type="checkbox" required name="consent">${destructive?'Saya memahami penghapusan ini tidak bisa dibatalkan.':'Saya menyetujui penyimpanan profil Rona.'}</label>`:'')+
      (op==='logout'?'<label class="ps-check"><input type="checkbox" name="purge">Bersihkan data akun di perangkat ini</label>':''),title,async f=>{
        if(op==='logout'){
            if(f.has('purge'))purge()
            try{localStorage.setItem('rona.v1.switch',crypto.randomUUID())}catch{}
            window.open(state.signout,'_top')
            return
        }
        await cloud('/'+(op==='activate'?'register':op),{name:f.get('name'),consent:f.has('consent'),owner:m?.id,revision:m?.revision})
        if(op==='delete')purge()
        reload()
      },destructive)
}

const head=(title,desc)=>`<div class="page-title"><h1>${title}</h1><p>${desc}</p></div>`
const asCsv=(name,rows)=>{
    const cell=x=>{
        let value=String(x??'')
        if(/^[\s\uFEFF]*[=+\-@\t\r]/.test(value))value="'"+value
        return '"'+value.replaceAll('"','""')+'"'
    }
    const a=document.createElement('a')
    a.href=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
    a.download=name+'.csv';a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function listen(selector,fn){
    const el=$(selector)
    if(!el)return
    el.onclick=async e=>{
        e.preventDefault()
        el.disabled=true
        try{await fn()}catch(err){toast(err.message)}finally{el.disabled=false}
    }
}
const badge=val=>`<strong class="cloud-big">${esc(val)}</strong>`
async function admin(){
    if(!state.staff){root.innerHTML=head('Ruang staf','Hanya pemilik situs yang dapat mengelola sesi dan undangan.');return}
    const {collecting,feedback:f,assignments:a,reviews:r}=await cloud('/staff')
    if(location.hash!=='#staf')return
    const n=f.length, mean=n?(f.reduce((v,x)=>v+x.score,0)/n).toFixed(1):'—'
    const pending=a.filter(x=>x.status==='active'&&new Date(x.expires)>new Date()).length
    root.innerHTML=head('Ruang staf','Kelola sesi penelitian dan undangan telaah. Hasil ini tidak menerbitkan aturan.')+`<div class="stack cloud-staff">
      <section class="panel two"><div><h2>Evaluasi pengguna</h2><p>${collecting?'Terbuka':'Tertutup'} · <a href="#evaluasi">Lihat formulir</a></p>
        <div class="row"><div>${badge(n)}Respons</div><div>${badge(mean)}Rerata SUS</div></div>
        <p>Periksa kelayakan partisipan sebelum pelaporan. Satu kuki hanya membatasi pengiriman dari peramban yang sama.</p>
        <div class="row"><button class="btn" id="toggle-survey">${collecting?'Tutup sesi':'Buka sesi'}</button><button class="btn secondary" id="csv-survey">Ekspor SUS dan UAT</button></div></div>
        <div><h2>Tugas berhasil</h2>${tasks.map((task,i)=>{
            const count=f.filter(v=>JSON.parse(v.tasks)[i]).length
            return `<div class="cloud-task"><span>${esc(task)}</span><b>${count} / ${n}</b><progress aria-label="${esc(task)}" max="${n||1}" value="${count}"></progress></div>`
        }).join('')}</div></section>
      <section class="panel stack"><h2>Telaah 50 pasangan</h2><p>${pending} penugasan aktif · ${r.length} entri telaah. Verifikasi kompetensi dan persetujuan pakar di luar aplikasi. Kirim kode secara pribadi.</p>
      <div class="row"><button class="btn" id="issue">Buat undangan</button><button class="btn secondary" id="csv-review">Ekspor telaah</button></div>
      <div id="ticket" aria-live="polite"></div>
      ${a.map(x=>`<div class="cloud-ticket"><span>${esc(x.id.slice(0,8))} · ${new Date(x.expires)<new Date()?'Berakhir':({active:'Aktif',pending:'Menunggu',revoked:'Dicabut'})[x.status]} · ${r.filter(v=>v.assignment_id===x.id).length}/50 · ${esc(x.expires.slice(0,10))}</span>${x.status!=='revoked'?`<button class="link" id="end-${x.id}">Cabut akses</button>`:''}</div>`).join('')}</section></div>`
    listen('#toggle-survey',async()=>{await cloud('/control',{collecting:!collecting});await admin()})
    listen('#csv-survey',()=>asCsv('rona-31-survei',[['waktu_utc','versi','bahasa',...Array.from({length:10},(_,i)=>'SUS'+(i+1)),...tasks,'skor'],...f.map(v=>[v.consent_at,v.version,v.language,...JSON.parse(v.answers),...JSON.parse(v.tasks).map(Number),v.score])]))
    listen('#csv-review',()=>asCsv('rona-31-telaah',[['penugasan','nomor','bahan_A','bahan_B','keputusan','konteks_dan_alasan','referensi','waktu_utc'],...r.map(x=>[x.assignment_id,x.position,x.ingredient_a,x.ingredient_b,x.decision,x.context,x.reference,x.reviewed_at])]))
    listen('#issue',async()=>{
        const {code,expires}=await cloud('/invite',{})
        if(location.hash!=='#staf')return
        await admin()
        if($('#ticket'))$('#ticket').innerHTML=`<div class="ps-note">Salin sekarang. Kode hanya tampil sekali dan berlaku sampai ${esc(expires.slice(0,10))} UTC.<br><strong>${esc(location.origin)}/#telaah</strong><br><code>${esc(code)}</code></div>`
    })
    for(const x of a)listen('#end-'+x.id,async()=>{if(confirm('Cabut undangan ini dan hentikan aksesnya?')){await cloud('/revoke',{id:x.id});await admin()}})
}
async function review(position){
    const d=await cloud('/review')
    if(location.hash!=='#telaah')return
    root.innerHTML=head('Telaah pakar','Penilaian bersifat independen. Frekuensi hanya menghitung pasangan produk dalam katalog inti.')
    if(!d.active){
        root.insertAdjacentHTML('beforeend',`<form id="claim" class="panel stack"><h2>Undangan pribadi</h2><label>Kode sekali pakai<input type="text" required name="code" autocomplete="off" minlength="36" maxlength="36"></label>
          <label><input type="checkbox" required name="consent"> Saya penelaah yang diundang dan menyetujui penyimpanan pengenal tersamar, waktu dan isi telaah untuk TA. Pemilik dapat mengekspor hasil.</label><button class="btn">Terima undangan</button></form>`)
        $('#claim').onsubmit=async e=>{e.preventDefault();try{await cloud('/claim',{code:e.target.code.value.trim(),consent:e.target.consent.checked});await review()}catch(err){toast(err.message)}}
        return
    }
    const {items,reviews}=d
    const current=position||items.find(([i])=>!reviews.some(x=>x.position===i))?.[0]||1
    const [i,left,right,count]=items[current-1]
    const item=reviews.find(x=>x.position===i)||{}
    root.insertAdjacentHTML('beforeend',`<form id="sheet" class="panel stack"><div class="row"><strong>${reviews.length} dari 50 tersimpan</strong><progress max="50" value="${reviews.length}"></progress></div>
        <label>Pilih pasangan<select id="pick">${items.map(([j,a,b])=>`<option value="${j}" ${i===j?'selected':''}>${reviews.some(x=>x.position===j)?'✓ ':''}${j}. ${esc(a)} × ${esc(b)}</option>`).join('')}</select></label>
        <h2>${esc(left)} × ${esc(right)}</h2><small>Muncul pada ${count} pasangan produk. Apakah bukti mendukung penyusunan aturan untuk konteks yang Anda jelaskan?</small>
        <label>Keputusan<select name="decision" required><option value="">Pilih keputusan</option>${Object.entries({accept:'Dukung',revise:'Perlu revisi',reject:'Tolak',insufficient:'Bukti belum cukup'}).map(([k,v])=>`<option value="${k}" ${item.decision===k?'selected':''}>${v}</option>`).join('')}</select></label>
        <label>Konteks, alasan, dan batasan<textarea name="context" required minlength="5" maxlength="1200" rows="4">${esc(item.context)}</textarea></label>
        <label>Referensi atau keterangan kekurangan bukti<textarea name="reference" required minlength="3" maxlength="800">${esc(item.reference)}</textarea></label>
        <button class="btn">Simpan telaah</button><small>Tersedia sampai ${esc(d.expires.slice(0,10))} UTC. Penyimpanan tidak menerbitkan aturan.</small></form>`)
    $('#pick').onchange=e=>review(+e.target.value).catch(e=>toast(e.message))
    $('#sheet').onsubmit=async e=>{
        e.preventDefault()
        try{await cloud('/submit',{position:i,...Object.fromEntries(new FormData(e.target))});await review();toast('Telaah tersimpan.')}catch(err){toast(err.message)}
    }
}
export async function cloudPage(page){
    if(state.unavailable)throw Error('Layanan online belum tersedia. Muat ulang untuk mencoba lagi.')
    if(page==='evaluasi'){
        evaluate()
        if(!state.collecting){
            const f=$('#eval-form')
            f.querySelectorAll('input, button').forEach(el=>el.disabled=true)
            f.insertAdjacentHTML('afterbegin','<div class="ps-note" role="status">Pratinjau formulir. Sesi evaluasi belum dibuka atau sudah berakhir. Tidak ada jawaban yang dikirim.</div>')
        }else $('#eval-form').insertAdjacentHTML('afterbegin','<div class="ps-note">Khusus peserta uji yang diundang. Satu pengiriman per peramban. Penanda acak dari kuki disimpan sebagai sidik digital untuk membatasi duplikasi. Jawaban tidak dihubungkan ke profil Rona.</div>')
        return
    }
    if(!state.signedIn){
        root.innerHTML=head(page==='staf'?'Ruang staf':'Telaah pakar',page==='staf'?'Masuk dengan akun pemilik situs.':'Masuk untuk menggunakan undangan penelaah.')+authLink(page)
        return
    }
    return page==='staf'?admin():review()
}
