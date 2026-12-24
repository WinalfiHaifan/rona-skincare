import {root,esc,icon,read,state,art,toast,date,storageKey} from './ui.js'
import {favoriteButton,isFavorite,favoriteIds,profile,tools,today,field,option,save,allProducts,modal,check} from './personal-data.js'
import {routine,routineAction,markStep,routineStats,checkClock} from './personal-routine.js'
import {renderJournal,journalAction} from './personal-journal.js'
import {accountAction,watchAccounts} from './personal-sync.js'
import {renderSmart,smartAction,ingredientWatch,smartEntry,preferenceFields,readPreferences,focus} from './personal-smart.js'

export {favoriteButton,isFavorite,ingredientWatch,smartEntry}
const types=['Normal','Kering','Berminyak','Kombinasi','Belum tahu']

function editProfile(){
    const p=profile()
    modal('Edit profil kulit',`
        <div class="two">${field('Nama panggilan',`<input name="nickname" maxlength="60" placeholder="Opsional" value="${esc(p.nickname)}">`)}
        ${field('Jenis kulit',`<select name="skin">${types.map(s=>option(s,s,p.skin||'Belum tahu')).join('')}</select>`)}</div>
        <fieldset><legend>Yang ingin kamu pantau</legend>
        <div class="ps-tags">${focus.map(v=>`<label><input type="checkbox" name="focus" value="${v}" ${check(p.focus?.includes(v))}><span>${v}</span></label>`).join('')}</div></fieldset>
        ${preferenceFields(p)}
        ${field('Tujuan pribadi',`<textarea name="goals" maxlength="500" rows="3" placeholder="Contoh, rutin mengisi jurnal setiap malam">${esc(p.goals)}</textarea>`)}`,
        'Simpan profil',fd=>{
            save('profile',{...p,...readPreferences(fd),nickname:fd.get('nickname').trim(),skin:fd.get('skin'),focus:fd.getAll('focus'),goals:fd.get('goals').trim()})
            renderProfile()
            toast('Profil tersimpan di peramban ini.')
        })
}
function accountPanel(){
    if(state.guestOnly)return `<section class="panel"><h2>Mode tamu</h2><p class="muted">Profil, rutinitas, dan jurnal tersimpan di peramban ini.</p></section>`
    const m=state.member
    if(!m)return `<section class="panel"><h2>Akun pengunjung</h2>
        <p class="muted">Kamu memakai mode tamu. Buat akun jika ingin memindahkan data secara terenkripsi antarperangkat yang terhubung ke server Rona yang sama.</p>
        <div class="row">${tools('ac-register','Buat akun','user-plus','','btn')}${tools('ac-login','Masuk','log-in')}</div>
        <small>Data tamu dan akun terpisah. Setelah mendaftar, kamu bisa menyalin data tamu sendiri.</small></section>`
    const local=read('personalRevision',0)
    return `<section class="panel"><h2>${esc(m.name)}</h2><p class="muted">${esc(m.email)}</p>
        <div class="row">${tools('ac-account','Ubah akun','settings-2','','link')}${tools('ac-logout','Keluar','log-out','','link')}</div></section>
        <section class="panel"><h2>Sinkronisasi manual</h2>
        <p class="muted">Unggah dari perangkat pertama, lalu masuk dan unduh di perangkat lain pada server Rona yang sama. Gunakan frasa rahasia yang sama.</p>
        <div class="ps-note">${m.syncedAt?`Salinan ${m.revision} · ${date(m.syncedAt)}<br>${m.revision!==local?'Salinan terbaru belum diunduh ke perangkat ini.':'Perubahan berikutnya tetap lokal sampai diunggah.'}`:'Belum ada salinan di server.'}</div>
        <div class="row">${tools('ac-push','Unggah','cloud-upload','','btn')}${m.syncedAt?tools('ac-pull','Unduh','cloud-download'):''}</div>
        <small>Maksimal 3 MB sebelum enkripsi. Foto tidak disertakan secara otomatis. Setiap unggahan mengganti salinan sebelumnya.</small>
        ${tools('ac-import','Salin data tamu','copy-plus','','link')}</section>`
}
function renderProfile(){
    const p=profile(),m=state.member
    const items=allProducts(),favorites=favoriteIds()
    const cards=read('cards',[])
    root.innerHTML=`<section class="ps">
        <div class="page-title row between"><div><h1>Profil saya</h1><p>Kelola preferensi, produk favorit, dan privasi data.</p></div>
        <span class="pill">${icon(m?'user-check':'monitor',17)} ${m?'Akun pengunjung':'Mode tamu'}</span></div>
        <div class="ps-layout"><div class="stack">
            <section class="panel"><div class="row"><span class="ps-avatar">${icon('user-round',27)}</span>
            <div class="flex"><h2>${esc(p.nickname||m?.name||'Profil kulit')}</h2>
            <small>${p.skin?'Jenis kulit · '+esc(p.skin):'Isi sesuai pengalamanmu sendiri.'}</small></div>
            ${tools('profile','Edit profil','pencil')}</div>
            ${p.focus?.length?`<div class="tags">${p.focus.map(v=>`<span>${esc(v)}</span>`).join('')}</div>`:''}
            ${p.goals?`<p>${esc(p.goals)}</p>`:''}
            ${p.prefer?.length?`<small>Dicari · ${esc(p.prefer.join(', '))}</small>`:''}
            ${ingredientWatch(cards)}
            <div class="row ps-links">${tools('smart-quiz',p.quiz?'Ulangi kuis':'Kuis profil kulit','list-checks')}
            <a class="link" href="#cerdas">Lihat rekomendasi ${icon('arrow-right',16)}</a></div>
            </section>
            <section class="panel" id="ps-favorites"><div class="row between"><h2>Produk favorit</h2><span class="pill">${favorites.length}</span></div>
            ${favorites.map(id=>{
                const item=items.find(p=>p.id===id)
                return `<div class="item ps-fav-row">${art(item?.category)}
                    <div class="flex"><strong>${esc(item?.name||'Produk tidak tersedia')}</strong>
                    <small>${esc(item?.category)}</small>
                    ${item?item.custom?'<a class="link" href="#analisis">Produk saya</a>':`<button class="link" data-act="lib-detail" data-id="${esc(id)}">Komposisi</button>`:''}
                    </div>${favoriteButton(id,item?.name||'produk')}</div>`
            }).join('')||`<div class="ps-nodata">${icon('heart',26)}<p>Tandai produk dengan ikon hati untuk menyimpannya di sini.</p><a class="link" href="#produk">Jelajahi produk ${icon('arrow-right',16)}</a></div>`}</section>
        </div><aside class="stack">${accountPanel()}
            <section class="panel"><h2>Privasi</h2>
            <p class="muted">Catatan lokal dapat dibaca orang yang memakai profil peramban ini. Menghapus data situs juga menghapus foto dan catatan lokal.</p>
            <div class="stack ps-safety">${tools('ac-erase','Hapus data perangkat','trash-2','','link')}
            ${m?.syncedAt?tools('ac-clear','Hapus salinan server','cloud-off','','link'):''}
            ${m?tools('ac-delete','Hapus akun','user-minus','','link'):''}</div>
            ${state.guestOnly?'':`<a href="#staf" class="link">Masuk staf ${icon('arrow-up-right',16)}</a>`}</section></aside>
        </div>
    </section>`
}

export function personalSummary(){
    const stats=routineStats(),favorites=favoriteIds().length
    const notes=read('journal',[])
    const entry=notes.find(r=>r.day===today())
    const tiles=[
        ['rutinitas','calendar-check','Rutinitas hari ini',stats.count?stats.done+' dari '+stats.count+' selesai':'Atur jadwal',stats.expiring?stats.expiring+' batas pemakaian dekat':stats.next?'Berikutnya pukul '+stats.next.at:''],
        ['jurnal','notebook-pen','Jurnal kulit',entry?'Skor hari ini '+entry.score+' / 5':'Tulis catatan',notes.length?notes.length+' catatan tersimpan':''],
        ['profil','heart','Produk favorit',favorites?favorites+' produk':'Lihat profil',state.member?.name||'Mode tamu']
    ]
    return `<div class="ps-summary">${tiles.map(([page,symbol,title,action,detail])=>`<a href="#${page}">
        <span class="ps-avatar">${icon(symbol,20)}</span><span><small>${title}</small><strong>${esc(action)}</strong>
        ${detail?`<small>${esc(detail)}</small>`:''}</span>${icon('chevron-right',16)}</a>`).join('')}</div>`
}
function toggleFavorite(button){
    const id=button.dataset.fav,ids=new Set(favoriteIds())
    if(ids.has(id))ids.delete(id)
    else ids.add(id)
    save('favorites',[...ids])
    document.querySelectorAll('[data-fav]').forEach(b=>{
        if(b.dataset.fav!==id)return
        b.setAttribute('aria-pressed',String(ids.has(id)))
        b.title=(ids.has(id)?'Hapus dari favorit ':'Tambahkan ke favorit ')+b.dataset.label
        b.setAttribute('aria-label',b.title)
    })
    if(location.hash==='#profil')renderProfile()
    const summary=document.querySelector('.ps-summary')
    if(summary)summary.outerHTML=personalSummary()
    window.dispatchEvent(new CustomEvent('rona:favorites',{detail:{id,active:ids.has(id)}}))
    toast(ids.has(id)?'Tersimpan di favorit.':'Dihapus dari favorit.')
}
let started=false
export function initPersonal(){
    if(started)return
    started=true
    watchAccounts()
    document.addEventListener('click',e=>{
        const button=e.target.closest('[data-self],[data-fav]')
        if(!button)return
        const {self,key}=button.dataset
        try{
            if(button.hasAttribute('data-fav'))return toggleFavorite(button)
            if(self==='profile')return editProfile()
            if(self.startsWith('smart-'))return smartAction(self,key)
            if(self.startsWith('ac-'))return accountAction(self.slice(3))
            if(self.startsWith('journal-'))return journalAction(self,key)
            routineAction(self,key)
        }catch(error){toast(error.message)}
    })
    document.addEventListener('change',e=>{
        if(!e.target.matches('[data-check-step]'))return
        try{markStep(e.target)}catch(error){e.target.checked=!e.target.checked;toast(error.message)}
    })
    window.addEventListener('storage',e=>{
        const page=location.hash.slice(1)
        if(document.querySelector('dialog[open]')||!['profil','jurnal','rutinitas','cerdas'].includes(page))return
        if(['cards','profile','journal','favorites','routine'].some(key=>e.key===storageKey(key)))personal(page)
    })
    setInterval(checkClock,30000)
    window.addEventListener('focus',checkClock)
}
export function personal(page){
    if(page==='cerdas')return renderSmart()
    if(page==='rutinitas')return routine()
    if(page==='jurnal')return renderJournal()
    return renderProfile()
}

