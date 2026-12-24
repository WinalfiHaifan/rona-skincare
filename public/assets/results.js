import {$,root,esc,icon,btn,api,read,persist,toast,dialog,close,confirmAction,schedule,reference,date} from './ui.js'
import {chosen,shelf} from './products.js'
import {composition,sharedLabelTerms} from './mapping.js'
import {graph} from './graph.js'
import * as profileModule from './personal.js'

const statuses={uncovered:'Belum Tercakup',matched:'Temuan',inapplicable:'Tidak Berlaku pada Konteks',insufficient:'Data Belum Memadai'}
const relation={same:'Sesi Sama',different:'Sesi Berbeda',unknown:'Sesi Belum Ditentukan'}
const archives=()=>read('archives',[])
let latest=null
export async function analyze(demo=false,products=null,origin=''){
    const originHash=location.hash
    const cards=demo ? [
        ['A',[1,3],['Pagi']],['B',[2,4],['Pagi','Siang']],['C',[1,5],['Malam']]
    ].map(([id,ids,sessions])=>({id,name:'Kartu '+id,category:'Simulasi',sessions,source:'Kasus D-01',entries:ids.map(i=>({id:i,name:'XYZWV'[i-1]}))}))
        : (products||chosen()).map(c=>({...c,id:crypto.randomUUID()}))
    if(cards.length<2||cards.length>5)return toast('Pilih 2 hingga 5 produk untuk memulai analisis.')
    const request=cards.map(({id,entries,sessions})=>({id,ingredients:entries.filter(e=>e.id).map(e=>e.id),unknown:entries.filter(e=>!e.id).length,sessions}))
    const result=await api(demo?'/demo':'/analyze',{cards:request})
    if(originHash!==location.hash)return
    latest={id:crypto.randomUUID(),time:new Date().toISOString(),cards,result,origin,library:!demo&&Boolean(products||shelf.examples),fromLibrary:!!products}
    close()
    if(location.hash==='#hasil'){showResult();scrollTo(0,0)}
    else location.hash='hasil'
}
const type=a=>a.result.demo?'Simulasi D-01':a.origin==='rutinitas'?'Jadwal rutinitas':a.library?'Katalog produk':a.sample?'Produk contoh':'Produk saya'
function versionInfo(pair){
    const v=pair.version
    if(!v)return ''
    return `<div class="evidence"><b>Aturan ${esc(v.ruleId)} · Versi ${v.number}</b>
    ${pair.checks.map(x=>`<div>${icon(x.met===true?'circle-check':x.met===false?'circle-x':'circle-help',15)}
    ${x.predicate==='session'?`Bahan ${x.role} digunakan pada sesi ${x.value}`:relation[x.predicate]} — ${x.met==null?'belum diketahui':x.met?'terpenuhi':'tidak terpenuhi'}</div>`).join('')||'<div>Aturan cukup memerlukan kedua bahan.</div>'}
    ${pair.status==='matched'?`<p>${esc(v.finding)}</p>`:''}
    <p class="muted">Batas penerapan — ${esc(v.limits)}</p>
    ${v.references.map(reference).join('')}</div>`
}
export function showResult(id) {
    const saved=archives().find(a=>a.id===(id||latest?.id))
    const entry=saved||(!id&&latest)
    if(!entry){location.replace(id?'#arsip':'#analisis');return}
    const {result:r,cards}=entry
    const stat=r.stats
    const name=k=>{
        const c=cards.find(x=>x.id===k)
        return esc(c?.name)+(cards.filter(x=>x.name===c?.name).length>1?' ('+(cards.indexOf(c)+1)+')':'')
    }
    const origin=p=>`<strong>${esc(p.nameA)} + ${esc(p.nameB)}</strong><small>${name(p.cardA)} dan ${name(p.cardB)} · ${relation[p.relation]} ${p.shared.length?'('+p.shared.join(', ')+')':''}</small>`
    const gaps=cards.filter(c=>c.entries.some(e=>!e.id))
    const findings=r.pairs.filter(p=>p.status==='matched')
    const labels=cards.map(c=>c.label).filter(Boolean)
    const sharedNames=sharedLabelTerms(labels)
    root.innerHTML=`<section class="page-title between row">
    <div><a class="link" href="#${id?'arsip':entry.origin==='rutinitas'?'rutinitas':entry.fromLibrary?'produk':'analisis'}">${icon('arrow-left')} Kembali ke ${id?'arsip':entry.origin==='rutinitas'?'rutinitas':'produk'}</a>
    <h1>Hasil analisis</h1><p>${type(entry)} · ${date(entry.time)}</p></div>
    <div class="row noprint">${btn('print','Cetak / PDF','printer','btn secondary')}<button id="pdf-download" class="btn secondary">${icon('file-down')} Unduh PDF</button>(SAVE)</div></section>
    <div class="stack result">
    ${r.demo?'<div class="note">Simulasi D-01 menggunakan simbol X, Y, Z, W, dan V. Aturan R-X1 hanya digunakan untuk menguji logika.</div>':''}
    ${cards.some(c=>c.label)?`<div class="note">Hanya bahan yang dipilih dan terpetakan yang dibandingkan. Nama di luar katalog tetap terlihat di rincian komposisi. ${cards.some(c=>c.label?.scope==='highlights')?'<b>Ada produk dengan informasi bahan pilihan saja.</b>':''} Periksa kembali kemasan produkmu.</div>`:''}
    <div class="metrics">${[[stat.products,'Produk'],[stat.candidates,'Pasangan berbeda'],[r.repeats.length,'Bahan berulang'],[stat.findings,'Temuan aturan']].map(([x,t])=>`<div><b>${x}</b>${t}</div>`).join('')}</div>
    ${r.status==='insufficient'?'<div class="note warn"><b>Data Belum Memadai</b> — Minimal dua produk harus memiliki bahan yang terpetakan.</div>':''}
    ${r.status==='repetition_only'?'<div class="note">Semua pasangan memiliki identitas bahan yang sama. Hanya pengulangan yang dapat diperiksa.</div>':''}
    ${gaps.length?`<div class="note warn"><strong>Belum Terpetakan</strong> — Istilah berikut tidak ikut dalam perbandingan.
    ${gaps.map(c=>`<div>${name(c.id)} — ${esc(c.entries.filter(e=>!e.id).map(e=>e.name).join(', '))}</div>`).join('')}</div>`:''}
    ${r.demo?'':profileModule.ingredientWatch?.(cards)||''}
    <section class="panel" id="graph"></section>
    <div class="results-grid"><div class="stack"><section class="panel">
    <h2>${icon('copy-check',22)} Bahan berulang</h2>
    ${r.repeats.map(i=>`<div class="item"><strong>${esc(i.name)}</strong><small>${i.cards.map(name).join(', ')}</small></div>`).join('')||'<p class="muted">Tidak ada bahan terpetakan yang berulang antarproduk.</p>'}
    </section>
    <section class="panel"><h2>${icon('scan-search',22)} Temuan aturan</h2>
    ${findings.map(p=>`<div class="item">${origin(p)}${versionInfo(p)}</div>`).join('') || `<p>${!stat.published?'Belum ada aturan yang diterbitkan oleh staf. Pengulangan bahan dan kesamaan sesi tetap bisa diperiksa.':'Tidak ada aturan yang terpenuhi untuk data ini. Lihat cakupan pasangan di bawah.'}</p>`}
    <p class="muted">Hasil ini tidak menentukan keamanan, dosis, atau reaksi kulit seseorang.</p>
    ${!stat.published?btn('demo','Lihat simulasi aturan','flask-conical','link'):''}</section></div>
    <div class="stack"><section class="panel"><h2>Produk yang diperiksa</h2>
    ${cards.map(c=>`<div class="item"><strong>${name(c.id)}</strong> <span class="muted">· ${esc(c.category)}</span>
    <small>${esc(c.entries.map(e=>e.name+(e.id?'':' (?)')).join(', '))}</small>
    <div class="sched">${schedule(c)}</div>${c.label?`<details><summary>Komposisi (${c.label.ingredients.length} istilah)</summary>${composition(c.label)}</details>`:''}
    ${c.source&&c.source===c.label?.url?'':`<small>Sumber — ${esc(c.source||'Input pengguna')}</small>`}</div>`).join('')}</section></div></div>
    ${labels.length>1?`<details class="panel" id="label-comparison"><summary>Nama yang sama pada daftar komposisi (${sharedNames.length})</summary>
    <p>Perbandingan teks dari ${labels.length} daftar sumber, termasuk istilah di luar katalog. Hanya huruf kapital dan spasi yang diseragamkan. Dua istilah berbeda tidak disamakan berdasarkan sinonim di sini. Hasil ini tidak dipakai dalam aturan bahan aktif.</p>
    <div class="terms">${sharedNames.map(term=>`<span>${esc(term)}</span>`).join('')||'<small>Tidak ditemukan nama yang sama persis.</small>'}</div></details>`:''}
    <details class="panel" open><summary>Sesi pemakaian</summary>
    ${r.contexts.map(x=>`<div class="row between item"><span>${x.cards.map(name).join(' + ')}</span><span class="pill">${relation[x.relation]}${x.shared.length?' · '+x.shared.join(', '):''}</span></div>`).join('')}</details>
    <section class="panel"><div class="row between"><h2>Cakupan pasangan</h2>
    <select class="compact" id="status-filter" aria-label="Filter status pasangan"><option value="">Semua status</option>
    ${Object.entries(statuses).map(([key,value])=>`<option value="${key}">${value} (${r.pairs.filter(p=>p.status===key).length})</option>`).join('')}</select></div>
    <p class="muted">Belum Tercakup berarti belum ada aturan terbit untuk pasangan tersebut.</p>
    <div id="pairs"></div><div class="row between noprint" id="pager"></div></section>
    <details class="panel"><summary>Jejak pencocokan dan inferensi</summary><p>${stat.productPairs} pasangan produk menghasilkan ${stat.raw} kandidat awal. Sebanyak ${stat.identical} pasangan seidentitas dipisahkan. Dari ${stat.published} aturan publik, terjadi ${stat.evaluated} evaluasi pada pasangan yang relevan.</p>
    ${r.rounds.map((x,i)=>`<div class="item">Putaran ${i+1} — ${x.context} fakta sesi baru, ${x.findings} temuan baru.</div>`).join('')}</details>
    </div>`.replace('(SAVE)',saved?'<span class="pill">Tersimpan di arsip</span>':btn('save','Simpan hasil','bookmark'))
    graph(r,cards,versionInfo)
    $('#pdf-download').onclick=async e=>{
        const el=e.currentTarget
        el.disabled=true
        try{await (await import('./result-pdf.js')).exportResult(entry)}
        catch{toast('PDF belum bisa diunduh. Gunakan Cetak / PDF.')}
        finally{el.disabled=false}
    }
    const filter=$('#status-filter')
    function draw(page=0,all=false){
        const items=r.pairs.filter(p=>all||!filter.value||p.status===filter.value)
        const rows=all?items:items.slice(10*page,10*page+10)
        $('#pairs').innerHTML=rows.map(p=>`<div class="item"><div class="row between"><div>${origin(p)}</div><span class="pill">${statuses[p.status]}</span></div>
            ${p.version?`<details><summary>Aturan dan sumber</summary>${versionInfo(p)}</details>`:''}</div>`).join('')||'<p>Tidak ada pasangan untuk pilihan ini.</p>'
        $('#pager').innerHTML=items.length<=10?'':`<button class="link" id="prev" ${!page?'disabled':''}>Sebelumnya</button><small>${page+1} / ${Math.ceil(items.length/10)}</small><button class="link" id="next" ${(page+1)*10>=items.length?'disabled':''}>Berikutnya</button>`
        if($('#prev')){$('#prev').onclick=()=>draw(page-1);$('#next').onclick=()=>draw(page+1)}
    }
    draw()
    filter.onchange=()=>draw()
    $('[data-act="print"]').onclick=()=>{
        draw(0,true)
        const folded=[...root.querySelectorAll('details:not([open])')]
        folded.forEach(el=>el.open=true)
        window.print()
        folded.forEach(el=>el.open=false)
        draw()
    }
}
export function archive(){
    const items=archives()
    root.innerHTML=`<div class="page-title"><h1>Arsip hasil</h1><p>Salinan hasil saat analisis disimpan di profil peramban ini. Perubahan kartu dan aturan tidak mengubah arsip.</p></div>
    <div class="stack">${items.map(a=>`<article class="row panel"><div class="flex"><span class="muted">${date(a.time)} · ${type(a)}</span><h3>${esc(a.cards.map(c=>c.name).join(' + '))}</h3>
    <small>${a.result.repeats.length} bahan berulang · ${a.result.stats.findings} temuan aturan</small></div>
    <a class="btn secondary" href="#arsip/${esc(a.id)}">Buka hasil ${icon('arrow-right')}</a>${btn('remove-archive','','trash-2','square',a.id,'Hapus arsip')}</article>`).join('')||`<section class="panel empty">${icon('bookmark',35)}<h2>Belum ada hasil tersimpan</h2><p>Pilih Simpan hasil setelah menjalankan analisis.</p><a class="btn" href="#analisis">Pilih produk</a></section>`}</div>`
}
export function resultAction(act,id){
    if(act==='remove-archive')confirmAction('Hapus arsip?','Salinan hasil ini akan dihapus dari peramban. Kartu produk tetap tersedia.','Hapus arsip',()=>{
        if(persist('archives',archives().filter(a=>a.id!==id))){archive();toast('Arsip dihapus.')}
    })
    if(act==='save'&&latest){
        const items=archives()
        if(items.some(a=>a.id===latest.id))return
        if(persist('archives',[latest,...items])){
            showResult()
            toast('Hasil disimpan di peramban ini.')
        }
    }
}
