import {$,root,state,esc,icon,btn,dialog,close,art,toast,matches,sessionIcon,sessions,read,persist,api} from './ui.js'
import {productCard,composition,scopeText,sharedLabelTerms} from './mapping.js'
import {edit,loadShelf,shelf,fillScan} from './products.js'
import {favoriteButton,isFavorite} from './personal.js'
import {openScanner} from './scan.js'
import {listFunctions} from './dictionary.js'
import {analyze} from './results.js'

const choices=new Map()
let brand='',category='',query='',source='',limit=30
const photo=p=>{
    const url=p.localImage||p.image
    return url&&/^(\/assets\/obf-|\/api\/photo\/lokal-|https:\/\/images\.open(?:beauty|food)facts\.org\/)/.test(url)?`<img class="packshot" loading="lazy" referrerpolicy="no-referrer" src="${esc(url)}" alt="${esc(p.name)}">`+art(p.category):art(p.category)
}
document.addEventListener('error',e=>{if(e.target.matches?.('img.packshot'))e.target.remove()},true)
window.addEventListener('rona:favorites',()=>{if($('#library')&&source==='fav')displayList()})
const designations=key=>[...new Map(state.products.map(p=>[p[key].trim().toLowerCase(),p[key]])).values()]
const selectOptions=key=>designations(key).sort((a,b)=>a.localeCompare(b)).map(x=>`<option ${(key==='brand'?brand:category)===x?'selected':''}>${esc(x)}</option>`).join('')
const activeCards=()=>[...choices].map(([id,sessions])=>({...productCard(state.products.find(p=>p.slug===id)),sessions}))
function displayList(){
    const items=state.products.filter((p,i)=>(!brand||p.brand.trim().toLowerCase()===brand.trim().toLowerCase())&&(!category||p.category===category)&&
        (!source||(source==='fav'?isFavorite(p.slug):source==='core'?i<state.coreCount:source==='local'?p.local:p.reviewed===false&&!p.local))&&
        (!query||[p.brand+' '+p.name,p.barcode||'',...p.ingredients,...productCard(p).entries.flatMap(e=>state.ingredients.find(i=>i.id===e.id)?.aliases||[])].some(t=>matches(t,query))))
    if(!source&&!brand&&!category&&!query)items.splice(3,0,...items.splice(state.coreCount,6))
    $('#lib-count').textContent=items.length+' produk ditemukan'
    $('#more-products').hidden=items.length<=limit
    $('#library').innerHTML=items.slice(0,limit).map(p=>{
        const c=productCard(p)
        const picked=choices.has(p.slug)
        return `<article class="panel library-card ${picked?'selected':''}">
        <div class="row">${photo(p)}<div class="flex"><small>${esc(p.brand)} · ${esc(p.category)}</small><h3>${esc(p.name)}</h3><small>${esc(p.size||'')}</small></div>${favoriteButton(p.slug,c.name)}</div>
        <div class="tags">${c.entries.slice(0,3).map(v=>`<span>${esc(v.name)}</span>`).join('')}${c.entries.length>3?`<span>+${c.entries.length-3}</span>`:''}</div>
        <small>${p.local?'Lokal · ':p.scope==='highlights'&&p.reviewed===false?'Merek Indonesia · ':p.reviewed===false?'Komunitas · ':''}${p.scope==='full'?p.ingredients.length+' bahan di sumber':'Bahan pilihan'} · ${c.entries.length} terpetakan</small>
        <div class="row between">${btn('lib-detail','Komposisi','list','link',p.slug,'Komposisi '+c.name)}
        <button type="button" data-act="lib-pick" data-id="${p.slug}" aria-pressed="${picked}" aria-label="Pilih ${esc(c.name)}" class="btn ${picked?'':'secondary'}">${icon(picked?'check':'plus',15)}${picked?'Dipilih':'Pilih'}</button></div></article>`
    }).join('') || `<div class="empty"><h2>Produk tidak ditemukan</h2><p>Catat produk sendiri dengan menempel daftar dari kemasan.</p>${btn('new','Tambah produk','plus')}</div>`
    const tray=$('#tray')
    tray.hidden=!choices.size
    tray.innerHTML=`<div class="row flex"><strong>${choices.size} / 5 dipilih</strong>${btn('lib-clear','Kosongkan','','link')}</div>
        ${btn('lib-compare','Bandingkan','columns-2','btn secondary')}${btn('lib-review','Tinjau pilihan','list-checks','btn secondary') }${btn('lib-analyze','Analisis','sparkles')}`
}
export function library(){
    for(const slug of choices.keys())if(!state.products.some(p=>p.slug===slug))choices.delete(slug)
    root.innerHTML=`<section class="page-title row between"><div><h1>Katalog produk</h1><p>${state.products.length} produk dari ${designations('brand').length} merek. Pilih 2–5 produk untuk dibandingkan.</p></div>
    <div class="row"><button id="scan-code" class="btn">${icon('barcode')} Pindai barcode</button><a href="#banding" class="btn secondary">${icon('columns-2')} Bandingkan</a><a href="#bpom" class="link">Cek BPOM</a></div></section>
    <div class="row v3-sub"><a href="#jelajah">Semua pasangan</a><a href="#pasangan">Acuan TA</a><a href="#pindai">Pindai beberapa produk</a></div>
    <details class="credits"><summary>Asal data dan foto · Cocokkan kembali dengan label</summary><p>Produk acuan mengikuti sumber merek. Data tambahan berasal dari halaman merek Indonesia, Open Beauty Facts dan arsip Rama Yuda serta Nessa Green. Entri bahan pilihan hanya memuat sebagian komposisi. Produk lokal dan komunitas belum diverifikasi. Foto komunitas dapat dimuat dari server sumber.</p><small>Data dan foto kontributor <a href="https://world.openbeautyfacts.org/">Open Beauty Facts</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a> · <a href="/api/data/extended-products" download="katalog-tambahan-rona.json">Unduh data turunan</a> · <a href="/assets/credits.txt" target="_blank" rel="noopener">Sumber dan lisensi</a></small></details>
    <div class="tools lib-tools">
    <label class="search">${icon('search')}<input id="product-search" type="search" aria-label="Cari produk atau bahan" placeholder="Cari produk, merek, atau bahan…" value="${esc(query)}"></label>
    <select id="brand-filter" class="compact" aria-label="Merek"><option value="">Semua merek</option>${selectOptions('brand')}</select>
    <select id="type-filter" class="compact" aria-label="Kategori"><option value="">Semua kategori</option>${selectOptions('category')}</select>
    </div>
    <div class="row between subline"><select class="compact" id="origin" aria-label="Sumber produk"><option value="">Semua sumber</option><option value="core">Acuan TA</option><option value="community">Data tambahan</option><option value="local">Lokal</option><option value="fav">Favorit</option></select><span id="lib-count" role="status"></span>${btn('lib-reset','Atur ulang filter','rotate-ccw','link')}</div>
    <div id="library"></div><button class="btn secondary full" id="more-products">Lihat lebih banyak</button><aside class="panel row" id="tray" hidden></aside>`
    $('#origin').value=source
    $('#origin').onchange=e=>{source=e.target.value;limit=30;displayList()}
    $('#product-search').oninput=e=>{query=e.target.value;limit=30;displayList()}
    $('#brand-filter').onchange=e=>{brand=e.target.value;limit=30;displayList()}
    $('#type-filter').onchange=e=>{category=e.target.value;limit=30;displayList()}
    $('#more-products').onclick=()=>{limit+=30;displayList()}
    $('#scan-code').onclick=()=>openScanner({mode:'code',onProduct:p=>libraryAction('lib-detail',p.slug),onLabel:(text,code)=>{edit();fillScan(text,code)}})
    displayList()
}
function review(){
    const box=dialog('Tinjau pilihan',`<p class="muted">Pilih sesi untuk tiap produk bila diketahui. Kosongkan jika belum ditentukan.</p>
    ${activeCards().map(c=>`<div class="item"><div class="row between"><strong class="flex">${esc(c.name)}</strong>${btn('lib-remove','','x','square',c.id,'Keluarkan '+c.name)}</div>
    <div class="row session-options">${sessions.map(s=>`<label><input type="checkbox" data-key="${c.id}" value="${s}" ${c.sessions.includes(s)?'checked':''}>${icon(sessionIcon(s),15)}${s}</label>`).join('')}</div></div>`).join('')}
    <div class="row end">${btn('lib-save','Simpan ke produk saya','bookmark','btn secondary')}${btn('lib-analyze','Analisis','sparkles')}</div>`)
    box.querySelectorAll('input').forEach(el=>el.onchange=()=>{
        const values=choices.get(el.dataset.key)
        choices.set(el.dataset.key,sessions.filter(s=>s===el.value?el.checked:values.includes(s)))
    })
}
export async function libraryAction(act,id){
    const product=state.products.find(p=>p.slug===id)
    if(act==='lib-reset'){brand=query=category=source='';limit=30;return library()}
    if(act==='lib-pair'){
        const pair=id.split('|').map(slug=>productCard(state.products.find(x=>x.slug===slug)))
        return analyze(false,pair)
    }
    if(act==='lib-detail'){
        const c=productCard(product)
        const box=dialog(c.name,`<div class="stack">
        <div class="row">${photo(product)}<div class="flex"><b>${esc(product.brand)}</b> · ${esc(product.category)}<small>${esc(product.size)} ${esc(product.barcode)}</small></div>${favoriteButton(id,c.name)}</div>
        <div><h3>${c.entries.length} bahan terpetakan</h3><div class="tags">${c.entries.map(e=>`<span>${esc(e.name)}</span>`).join('')}</div></div>
        ${composition(c.label)}
        <div class="row">${btn('lib-compare','Bandingkan harga & bahan','columns-2','link',id)}<a href="#bpom/${esc(id)}">Cek BPOM</a></div>
        <details id="functions"><summary>Fungsi dan referensi bahan</summary><div></div></details>
        ${product.source==='Open Beauty Facts'?`<small>Data dan foto kontributor Open Beauty Facts · ODbL 1.0 · CC BY-SA 3.0 ${product.ingredientImage?` · <a rel="noopener noreferrer" target="_blank" href="${esc(product.ingredientImage)}">Foto label komposisi</a>`:''}</small>`:`<small>${esc(product.source||'Halaman merek')}</small>`}
        <small>Hanya bahan berwarna ungu yang cocok dengan katalog dan dapat masuk ke analisis.</small>
        <div class="row end">${btn('lib-copy','Salin ke produk saya','plus','btn secondary',id)}
        ${location.hash==='#produk'?btn('lib-pick',choices.has(id)?'Keluarkan':'Pilih untuk analisis','check','btn',id):'<a class="btn" href="#produk">Katalog produk</a>'}</div></div>`)
        $('#functions',box).ontoggle=e=>{if(e.target.open)listFunctions($('div',e.target),product.ingredients)}
        return box
    }
    if(act==='lib-compare'){
        const items=id?[...new Set([...read('compare',[]),id])]:[...choices.keys()]
        if(items.length>5)throw Error('Keluarkan satu produk dari halaman perbandingan terlebih dahulu.')
        if(persist('compare',items)){close();location.hash='banding'}
        return
    }
    if(act==='lib-copy')return edit(productCard(product),null,true)
    if(act==='lib-pick'||act==='lib-remove'){
        if(choices.has(id))choices.delete(id)
        else if(choices.size===5)throw new Error('Pilih maksimal 5 produk.')
        else if(!productCard(product).entries.length)throw new Error('Tidak ada bahan aktif yang dapat dipetakan. Salin dan tinjau kartu dahulu.')
        else choices.set(id,[])
        close();displayList()
        if(act==='lib-remove'&&choices.size)review()
        else $('[data-act="lib-pick"][data-id="'+CSS.escape(id)+'"]')?.focus({preventScroll:true})
        return
    }
    if(act==='lib-clear'){choices.clear();displayList();return}
    if(act==='lib-review')return review()
    if(act==='lib-analyze'){
        if(choices.size<2)throw new Error('Pilih 2 hingga 5 produk untuk memulai analisis.')
        const trigger=$('dialog[open] [data-act="lib-analyze"]')||$('#tray [data-act="lib-analyze"]')
        trigger.disabled=true
        try{await analyze(false,activeCards())}finally{trigger.disabled=false}
    }
    if(act==='lib-save'){
        const saved=read('cards',[]),selected=[]
        let added=0
        for(const c of activeCards()){
            const previous=saved.find(s=>s.label?.slug===c.id)
            if(previous){selected.push(previous.id);continue}
            c.id=crypto.randomUUID()
            selected.push(c.id);saved.unshift(c);added++
        }
        if(!persist('cards',saved))throw new Error('Kartu belum disimpan. Periksa izin atau ruang peramban.')
        loadShelf(false)
        shelf.selected=selected
        close()
        location.hash='analisis'
        toast(added===selected.length?`${added} produk disimpan.`:`${added} kartu baru. Kartu lama dipilih tanpa mengubah data atau sesinya.`)
    }
}

export async function pairList(){
    root.innerHTML='<p role="status">Memeriksa semua pasangan produk…</p>'
    const {pairs,publishedCount}=await api('/product-pairs')
    if(location.hash!=='#pasangan')return
    const names=Object.fromEntries(state.products.map(p=>[p.slug,p.brand+' '+p.name]))
    const available=pairs.filter(p=>p.status!=='unavailable')
    const repeated=available.filter(p=>p.shared.length)
    root.innerHTML=`<div class="page-title"><a href="#produk" class="link">${icon('arrow-left')} Katalog produk</a>
    <h1>Pasangan produk acuan</h1><p>Pengujian menggunakan ${state.coreCount} produk acuan TA dengan sesi kosong. Hanya nama yang terpetakan ke katalog bahan yang dibandingkan. Daftar produk dapat memuat bahan pilihan saja.</p></div>
    <section class="metrics">${[[available.length,'Pasangan diperiksa'],[repeated.length,'Dengan pengulangan'],[available.length-repeated.length,'Tanpa pengulangan'],[publishedCount,'Aturan terbit']].map(([n,title])=>`<div><b>${n}</b>${title}</div>`).join('')}</section>
    <p class="note">Tidak ada pengulangan atau temuan tidak berarti produk aman dipakai bersama. ${pairs.length>available.length?`Sebanyak ${pairs.length-available.length} pasangan tidak bisa diperiksa.`:''}</p>
    <div class="tools lib-tools"><label class="search">${icon('search')}<input type="search" id="pair-query" aria-label="Cari pasangan" placeholder="Cari produk atau bahan berulang…"></label>
    <select class="compact" aria-label="Pengulangan" id="pair-status"><option value="">Semua pasangan</option><option value="yes">Ada pengulangan</option><option value="no">Tanpa pengulangan</option></select>
    <button type="button" class="btn secondary" id="download-pairs">${icon('download')} Unduh CSV</button></div>
    <p id="pair-count" class="muted" role="status"></p><section id="pair-list" class="panel"></section><div id="more-pairs" class="row end"></div>`
    let count=20,filtered=[]
    function render(){
        const status=$('#pair-status').value
        filtered=pairs.filter(p=>(!status||(p.status!=='unavailable'&&Boolean(p.shared.length)===(status==='yes')))&&matches([names[p.first],names[p.second],...p.shared].join(' '),$('#pair-query').value))
        $('#pair-count').textContent=filtered.length+' pasangan ditemukan'
        $('#pair-list').innerHTML=filtered.slice(0,count).map(p=>`<div class="item row between">
            <div class="flex"><strong>${esc(names[p.first])} + ${esc(names[p.second])}</strong>
            <div class="tags">${p.status==='unavailable'?'<small>Belum dapat diperiksa</small>':p.shared.map(name=>`<span>${esc(name)}</span>`).join('')||'<small>Tanpa pengulangan terpetakan</small>'}</div>
            <small>${p.candidates} pasangan bahan berbeda · ${p.findings} temuan aturan</small></div>
            ${p.status!=='unavailable'?btn('lib-pair','Rincian','chevron-right','link',p.first+'|'+p.second):''}</div>`).join('')||'Ubah pencarian atau filter untuk melihat pasangan lain.'
        $('#more-pairs').innerHTML=filtered.length>count?'<button class="btn secondary">Lihat lebih banyak</button>':''
    }
    $('#pair-query').oninput=$('#pair-status').onchange=()=>{count=20;render()}
    $('#more-pairs').onclick=()=>{count+=30;render()}
    $('#download-pairs').onclick=()=>{
        const rows=[['Produk A','Produk B','Bahan berulang','Pasangan bahan berbeda','Temuan','Status','Sesi','Aturan terbit','Sumber A','Sumber B','Cakupan A','Cakupan B']]
        const products=Object.fromEntries(state.products.map(p=>[p.slug,p]))
        for(const p of filtered)rows.push([names[p.first],names[p.second],p.shared.join(', '),p.candidates,p.findings,p.status==='unavailable'?'Tidak diperiksa':'Diperiksa','Belum ditentukan',publishedCount,products[p.first].url,products[p.second].url,scopeText(products[p.first].scope),scopeText(products[p.second].scope)])
        rows[0].push('Jumlah nama sama pada label (teks saja)','Nama sama pada label termasuk di luar katalog (teks saja)')
        filtered.forEach((p,i)=>{
            const terms=sharedLabelTerms([products[p.first],products[p.second]])
            rows[i+1].push(terms.length,terms.join(' | '))
        })
        const safe=v=>'"'+String(v).replace(/^(\s*[=+@-])/,"'$1").replaceAll('"','""')+'"'
        const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(safe).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
        const a=document.createElement('a')
        a.href=url;a.download='Rona - '+filtered.length+' pasangan produk.csv';a.click()
        setTimeout(()=>URL.revokeObjectURL(url),1500)
    }
    render()
}
