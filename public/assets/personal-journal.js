import {root,esc,icon,dialog,toast,confirmAction,state} from './ui.js'
import {today,offset,pretty,yearsAgo,field,tools,check,option,save,journal,allProducts,productSelect,modal,dayObject,iso,activities} from './personal-data.js'

const moods=['Sangat kurang nyaman','Kurang nyaman','Biasa','Nyaman','Sangat nyaman']
const feelings=['Lembap','Kering','Berminyak','Terasa kencang','Kemerahan','Halus','Kusam','Sensitif']
let period=30
let month=''
const currentMonth=()=>today().slice(0,7)+'-01'
function monthGrid(rows){
    const first=month||currentMonth(),start=dayObject(first),next=dayObject(first)
    next.setMonth(next.getMonth()+1)
    const prev=dayObject(first)
    prev.setMonth(prev.getMonth()-1)
    const checks=activities().checks||{}
    const index=new Map(rows.map(r=>[r.day,r]))
    const cells=[]
    let logged=0,finished=0
    for(let i=0;i<(start.getDay()+6)%7;i++)cells.push('<span></span>')
    for(let day=first;day<iso(next);day=offset(day,1)){
        const row=index.get(day),done=checks[day]?.length||0
        if(row)logged++
        finished+=done
        const label=pretty(day,true)+(row?', skor '+row.score+' dari 5':', belum dicatat')+(done?', '+done+' langkah selesai':'')
        cells.push(`<button type="button" aria-label="${label}" title="${label}" data-self="journal-day" data-key="${day}"
            class="${day===today()?'today':''} ${row?'logged':''}" ${day>today()?'disabled':''}>
            ${Number(day.slice(-2))}${row?`<span>${row.score}</span>`:''}${done?icon('check',12):''}</button>`)
    }
    return `<section class="panel ps-month">
        <div class="row between"><h2>Kalender progres</h2>${tools('journal-month','Hari ini','',currentMonth(),'link')}</div>
        <div class="row between">
        ${first>yearsAgo(20)?tools('journal-month','Bulan sebelumnya','chevron-left',iso(prev),'square'):'<span></span>'}
        <strong>${start.toLocaleDateString('id-ID',{month:'long',year:'numeric'})}</strong>
        ${first<currentMonth()?tools('journal-month','Bulan berikutnya','chevron-right',iso(next),'square'):'<span class="ps-spacer"></span>'}</div>
        <div class="ps-grid-month">${['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(v=>`<small>${v}</small>`).join('')}${cells.join('')}</div>
        <div class="row between"><span class="pill">${logged} hari dicatat</span><small>${icon('check',14)} ${finished} langkah selesai</small></div>
        <small>Pilih tanggal untuk menulis atau mengubah jurnal. Angka kecil menunjukkan skor kenyamananmu.</small></section>`
}
function detail(points,i){
    const entry=points[i],previous=points[i-1]
    const delta=previous?entry.score-previous.score:0
    const change=previous?(delta?(delta>0?'+':'')+delta+' dibanding ':'Sama dengan ')+pretty(previous.day):'Catatan pertama dalam rentang ini'
    return `<span class="u-score">${entry.score}<small>/ 5</small></span>
        <div class="flex"><small>${pretty(entry.day,true)}</small><strong>${moods[entry.score-1]}</strong>
        <small>${change}</small></div>${tools('journal-edit','Ubah catatan','pencil',entry.day,'square')}`
}
function trend(points){
    const start=offset(today(),1-period)
    const axis=i=>28+(5-i)*34
    const x=day=>35+(new Date(day)-new Date(start))/86400000*445/(period-1)
    const path=points.map(p=>x(p.day)+','+axis(p.score)).join(' ')
    return `<section class="panel">
        <div class="row between"><h2>Catatan kenyamanan</h2>
        <select class="compact" aria-label="Rentang grafik" id="ps-period">${[7,30,90].map(d=>option(d,d+' hari',period)).join('')}</select></div>
        <p class="muted">Penilaian pribadi dari 1 (sangat kurang nyaman) hingga 5 (sangat nyaman).</p>
        ${points.length?`<svg class="ps-chart" viewBox="0 0 510 210" role="group" aria-label="Grafik skor kenyamanan ${period} hari terakhir">
        <defs><linearGradient id="u-soft" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--purple)" stop-opacity=".22"/><stop offset="1" stop-color="var(--purple)" stop-opacity=".02"/></linearGradient></defs>
        ${[1,2,3,4,5].map(n=>`<line x1="26" x2="494" y1="${axis(n)}" y2="${axis(n)}"/><text x="5" y="${axis(n)+5}">${n}</text>`).join('')}
        <text x="28" y="195">${pretty(start)}</text><text x="491" y="195" text-anchor="end">Hari ini</text>
        <polygon points="${x(points[0].day)},168 ${path} ${x(points.at(-1).day)},168" fill="url(#u-soft)"/>
        <polyline points="${path}"/>${points.map((r,i)=>`<circle cx="${x(r.day)}" cy="${axis(r.score)}" r="${period===90?2.6:5}" role="button" aria-pressed="${i===points.length-1}" aria-label="${pretty(r.day,true)}, skor ${r.score} dari 5" tabindex="0" data-point="${i}"><title>${pretty(r.day)} · ${r.score}</title></circle>`).join('')}</svg>
        ${points.length>1?`<label class="u-trend-slider">Geser atau pilih titik untuk melihat catatan
        <input type="range" id="u-trend-pick" min="0" max="${points.length-1}" value="${points.length-1}" aria-valuetext="${pretty(points.at(-1).day,true)}"></label>`:''}
        <div class="row u-trend-details" aria-live="polite">${detail(points,points.length-1)}</div>
        <div class="row between"><small>${points.length} hari dicatat</small>
        <span class="pill">Rata-rata ${(points.reduce((n,p)=>n+p.score,0)/points.length).toLocaleString('id-ID',{maximumFractionDigits:1})} / 5</span></div>
        <small>Hanya hari yang dicatat memiliki titik. Garis menghubungkan catatan tanpa memperkirakan hari yang kosong.</small>`:
        '<div class="ps-nodata">Grafik akan muncul setelah kamu mencatat pengalaman dalam periode ini.</div>'}
    </section>`
}

function photoTag(entry){
    return entry.photo&&/^data:image\/jpeg;base64,[a-z0-9+/]+=*$/i.test(entry.photo)
        ? `<img src="${entry.photo}" loading="lazy" alt="Foto jurnal ${pretty(entry.day)}">` : ''
}
export function renderJournal(){
    const rows=journal().sort((a,b)=>b.day.localeCompare(a.day))
    const hasToday=rows.some(r=>r.day===today())
    const photos=rows.filter(r=>r.photo)
    const points=rows.filter(r=>r.day>=offset(today(),1-period)).reverse()
    root.innerHTML=`<section class="ps">
        <div class="page-title row between"><div><h1>Jurnal kulit</h1>
        <p>Amati perubahan dari hari ke hari lewat catatan dan foto pribadi.</p></div>
        ${tools('journal-new','Tambah catatan','plus','','btn')}</div>
        <div class="ps-layout"><div class="stack">
        ${trend(points)}
        <section class="panel">
        <div class="row between"><h2>Riwayat jurnal</h2><span class="pill">${rows.length} catatan</span></div>
        ${rows.map(r=>`<article class="item ps-entry">
        ${r.photo?`<button type="button" data-self="journal-photo" data-key="${r.day}" class="ps-photo">${photoTag(r)}</button>`:''}
        <div class="flex"><strong>${pretty(r.day,true)}</strong>
        <small>${r.score} / 5 · ${moods[r.score-1]}</small>
        ${r.tags.length?`<div class="tags">${r.tags.map(s=>`<span>${esc(s)}</span>`).join('')}</div>`:''}
        ${r.notes?`<p>${esc(r.notes)}</p>`:''}
        ${r.product?`<small>Produk yang dicatat · ${esc(r.product)}</small>`:''}
        <div class="row ps-entry-actions">${tools('journal-edit','Ubah catatan','pencil',r.day,'link')}${tools('journal-delete','Hapus catatan','trash-2',r.day,'link')}</div>
        </div></article>`).join('')||'<p class="muted">Belum ada catatan tersimpan.</p>'}</section></div>
        <aside class="stack">
        ${monthGrid(rows)}
        <section class="panel"><h2>${pretty(today())}</h2>
            <p>${hasToday?'Kamu sudah mengisi jurnal hari ini.':'Bagaimana rasanya hari ini? Pilih skor untuk mulai menulis.'}</p>
            ${hasToday?tools('journal-edit','Ubah catatan hari ini','pencil',today()):`<div class="ps-scores">${moods.map((v,i)=>`<button type="button" data-self="journal-score" title="${v}" aria-label="Skor ${i+1}, ${v}" data-key="${i+1}">${i+1}</button>`).join('')}</div>`}
        </section>
        <section class="panel"><h2>Foto perjalanan</h2>
            <p class="muted">${photos.length<2?'Tambahkan foto pada dua tanggal untuk melihatnya berdampingan.':'Pilih tanggal untuk melihat dua foto berdampingan.'}</p>
            ${photos.length?`<div class="ps-photos">${photos.slice(0,2).map(r=>`<button type="button" data-self="journal-photo" data-key="${r.day}">${photoTag(r)}<small>${pretty(r.day)}</small></button>`).join('')}</div>`:''}
            ${photos.length>=2?tools('journal-compare','Bandingkan foto','columns-2','','btn secondary full'):''}
            <small>${state.guestOnly&&!state.member?'Foto dan catatan hanya tersimpan di peramban ini.':'Foto disimpan di peramban. Saat menyinkronkan, kamu bisa memilih untuk menyertakannya.'}</small>
        </section>
        <a href="#rutinitas" class="link">${icon('calendar-check')} Lihat jadwal rutinitas</a></aside></div>
    </section>`
    root.querySelector('#ps-period').onchange=e=>{period=Number(e.target.value);renderJournal()}
    const slider=root.querySelector('#u-trend-pick'),dots=root.querySelectorAll('[data-point]')
    function highlight(i){
        if(!points[i])return
        root.querySelector('.u-trend-details').innerHTML=detail(points,i)
        dots.forEach((dot,index)=>dot.setAttribute('aria-pressed',String(i===index)))
        if(slider){
            slider.value=i
            slider.setAttribute('aria-valuetext',pretty(points[i].day,true))
        }
    }
    if(slider)slider.oninput=e=>highlight(Number(e.target.value))
    dots.forEach((dot,i)=>{
        dot.onclick=()=>highlight(i)
        dot.onkeydown=e=>{
            if(!['Enter',' '].includes(e.key))return
            e.preventDefault()
            highlight(i)
        }
    })
}

// Re-encode a small JPEG in memory, dropping EXIF and avoiding any upload while editing.
async function preparePhoto(file){
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>12*1024*1024)
        throw Error('Pilih foto JPG, PNG, atau WebP hingga 12 MB.')
    const bitmap=await createImageBitmap(file).catch(()=>null)
    if(!bitmap)throw Error('Foto tidak dapat dibaca.')
    const canvas=document.createElement('canvas')
    const size=Math.min(1,800/Math.max(bitmap.width,bitmap.height))
    canvas.width=Math.max(1,Math.round(bitmap.width*size))
    canvas.height=Math.max(1,Math.round(bitmap.height*size))
    const ctx=canvas.getContext('2d',{alpha:false})
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    bitmap.close()
    const result=canvas.toDataURL('image/jpeg',0.74)
    if(!result.startsWith('data:image/jpeg')||result.length>500000)throw Error('Foto masih terlalu besar. Pilih foto lain.')
    return result
}
function editEntry(original='',score=3){
    const entry=journal().find(v=>v.day===original)
    const day=entry?.day||original||today(),tags=entry?.tags||[]
    let photo=entry?.photo||''
    const form=modal(entry?'Ubah catatan':'Catatan baru',`
        ${field('Tanggal',`<input name="day" type="date" value="${day}" min="${yearsAgo(20)}" max="${today()}" required>`)}
        <fieldset><legend>Seberapa nyaman kulitmu?</legend>
        <div class="ps-scores">${moods.map((v,i)=>`<label title="${v}"><input type="radio" name="score" value="${i+1}" ${check(i+1===(entry?.score||score))}><span>${i+1}</span></label>`).join('')}</div><small id="ps-mood">${moods[(entry?.score||score)-1]}</small></fieldset>
        <fieldset><legend>Yang kamu rasakan (opsional)</legend>
        <div class="ps-tags">${feelings.map(v=>`<label><input type="checkbox" name="tags" value="${v}" ${check(tags.includes(v))}><span>${v}</span></label>`).join('')}</div></fieldset>
        ${field('Produk terkait (opsional)',productSelect(entry?.item,true))}
        ${field('Catatan',`<textarea name="notes" rows="3" maxlength="1800" placeholder="Tulis yang kamu amati hari ini">${esc(entry?.notes)}</textarea>`)}
        ${field('Foto pribadi (opsional)',`<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"><small>JPG, PNG, atau WebP hingga 12 MB. Foto diperkecil di perangkat ini.</small>`)}
        <div class="row" id="ps-preview"></div>`,
        'Simpan catatan',fd=>{
            const rows=journal(),day=fd.get('day'),item=fd.get('item')
            if(day!==original&&rows.some(v=>v.day===day))throw Error('Tanggal ini sudah memiliki catatan. Pilih hari lain atau buka Ubah catatan.')
            const next={day,score:Number(fd.get('score')),tags:fd.getAll('tags'),notes:fd.get('notes').trim(),photo,item,
                product:allProducts().find(p=>p.id===item)?.name||''}
            save('journal',[next,...rows.filter(v=>v.day!==original)])
            month=day.slice(0,7)+'-01'
            renderJournal()
            toast('Catatan tersimpan di peramban ini.')
        })
    const file=form.elements.photo,preview=form.querySelector('#ps-preview')
    function draw(){
        preview.innerHTML=photo?photoTag({day,photo})+'<button type="button" class="link">Hapus foto</button>':''
        if(photo)preview.querySelector('button').onclick=()=>{file.value='';photo='';draw()}
    }
    draw()
    form.onchange=e=>{if(e.target.name==='score')form.querySelector('#ps-mood').textContent=moods[Number(e.target.value)-1]}
    file.onchange=async()=>{
        if(!file.files[0])return
        const submit=form.querySelector('[type=submit]'),error=form.querySelector('[role=alert]')
        submit.disabled=true
        file.disabled=true
        error.textContent=''
        try{photo=await preparePhoto(file.files[0]);draw()}
        catch(e){error.textContent=e.message;file.value=''}
        finally{submit.disabled=false;file.disabled=false}
    }
}
export function journalAction(action,key){
    if(action==='journal-month'){
        month=key
        root.querySelector('.ps-month').outerHTML=monthGrid(journal())
        return
    }
    if(action==='journal-day')return editEntry(key)
    if(action==='journal-new')return editEntry()
    if(action==='journal-score')return editEntry('',Number(key))
    if(action==='journal-edit')return editEntry(key)
    if(action==='journal-delete')return confirmAction('Hapus catatan '+pretty(key)+'?',
        'Catatan dan foto tanggal ini dihapus dari perangkat.'+(state.guestOnly?'':' Salinan di server tidak berubah hingga diunggah ulang atau dihapus.'),'Hapus',()=>{
            save('journal',journal().filter(r=>r.day!==key))
            renderJournal()
        })
    const photos=journal().filter(r=>r.photo).sort((a,b)=>a.day.localeCompare(b.day))
    if(action==='journal-photo'){
        const entry=photos.find(v=>v.day===key)
        if(entry)dialog(pretty(key,true),'<div class="ps-preview">'+photoTag(entry)+'</div>')
    }
    if(action==='journal-compare'){
        if(photos.length<2)return
        const box=dialog('Bandingkan dua tanggal',`<div class="row ps-tabs">
        <button class="btn secondary" data-view="pair" aria-pressed="true">Berdampingan</button>
        <button class="btn secondary" data-view="split" aria-pressed="false">Geser pembatas</button></div>
        <div class="ps-compare">${[photos[0],photos.at(-1)].map((p,i)=>`<div>
        ${field(i?'Foto kedua':'Foto pertama',`<select>${photos.map(v=>option(v.day,pretty(v.day),p.day)).join('')}</select>`)}
        <div class="ps-preview">${photoTag(p)}</div><small class="ps-photo-score"></small></div>`).join('')}</div>
        <div class="ps-split" hidden>
        <svg viewBox="0 0 500 380" role="img" aria-label="Foto pertama di kiri dan foto kedua di kanan">
        <defs><clipPath id="ps-left-cut"><rect x="0" y="0" width="250" height="380"/></clipPath></defs>
        <image width="500" height="380" preserveAspectRatio="xMidYMid slice"/>
        <image width="500" height="380" preserveAspectRatio="xMidYMid slice" clip-path="url(#ps-left-cut)"/>
        <line x1="250" x2="250" y1="0" y2="380" stroke="white" stroke-width="3"/>
        </svg>
        <input type="range" min="0" max="500" value="250" aria-label="Geser pembatas dua foto">
        <small>Geser untuk membandingkan bagian tengah foto. Tepi foto dipotong di tampilan ini.</small></div>
        <div class="ps-note" id="ps-photo-summary"></div>
        <small>Sudut pengambilan dan cahaya bisa berbeda. Skor berasal dari catatanmu. Rona tidak menilai kondisi kulit dari foto.</small>`)
        box.classList.add('wide')
        const selects=[...box.querySelectorAll('select')],previews=box.querySelectorAll('.ps-preview')
        const split=box.querySelector('.ps-split'),images=split.querySelectorAll('image')
        const buttons=box.querySelectorAll('[data-view]'),range=split.querySelector('input'),line=split.querySelector('line')
        function draw(){
            const [a,b]=selects.map(s=>photos.find(p=>p.day===s.value))
            for(const [i,entry] of [a,b].entries()){
                previews[i].innerHTML=photoTag(entry)
                previews[i].nextElementSibling.textContent=entry.score+' / 5 · '+moods[entry.score-1]
                const src=previews[i].querySelector('img')?.src||''
                images[1-i].setAttribute('href',src)
            }
            const gap=Math.abs(Math.round((dayObject(b.day)-dayObject(a.day))/86400000))
            const diff=b.score-a.score
            box.querySelector('#ps-photo-summary').textContent=gap+' hari terpisah · Selisih skor foto kedua terhadap pertama '+(diff>0?'+':'')+diff
        }
        selects.forEach((s,i)=>s.onchange=()=>{
            const other=selects[1-i]
            if(s.value===other.value)other.value=(photos.find(p=>p.day!==s.value)).day
            draw()
        })
        buttons.forEach(button=>button.onclick=()=>{
            const sliding=button.dataset.view==='split'
            split.hidden=!sliding
            previews.forEach(p=>p.hidden=sliding)
            buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
        })
        range.oninput=()=>{
            split.querySelector('rect').setAttribute('width',range.value)
            line.setAttribute('x1',range.value)
            line.setAttribute('x2',range.value)
        }
        draw()
    }
}

