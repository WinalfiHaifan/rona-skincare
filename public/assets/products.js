import {$,root,esc,icon,btn,state,read,persist,toast,dialog,close,confirmAction,art,matches,ingredients,sessions,sessionIcon,schedule,reference} from './ui.js'

import {parseLabel,mapTerms,productCard,composition} from './mapping.js'
import {personalSummary,favoriteButton} from './personal.js'
import * as profileModule from './personal.js'
import {featureLinks,displayArt} from './studio.js'
import {openScanner} from './scan.js'
const categories=['Pembersih wajah','Toner','Serum','Essence','Pelembap','Tabir surya','Eksfolian','Masker','Krim mata','Lainnya']
const options=(list,current)=>list.map(v=>`<option ${v===current?'selected':''}>${esc(v)}</option>`).join('')
export const shelf={cards:[],selected:[],query:'',category:'',examples:false}
export const chosen=()=>shelf.selected.map(id=>shelf.cards.find(c=>c.id===id)).filter(Boolean)
function samples(){
    return state.products.slice(0,3).map(productCard)
}
export function loadShelf(useSamples=read('cards',null)===null) {
    shelf.examples=useSamples
    shelf.cards=useSamples?samples():read('cards',[])
    shelf.selected=useSamples?shelf.cards.slice(0,2).map(c=>c.id):[]
    shelf.query=shelf.category=''
}
function product(c){
    const selected=shelf.selected.includes(c.id)
    return `<article class="product ${selected?'selected':''}">
        <button type="button" data-act="pick" data-id="${esc(c.id)}" aria-pressed="${selected}" aria-label="Pilih ${esc(c.name)}" class="pick">
        ${art(c.category)}
        <span class="pinfo">
        <span class="pname">${esc(c.name)}</span>
        <span class="category">${esc(c.category)}</span>
        <span class="tags">${c.entries.slice(0,3).map(e=>`<span class="${e.id?'':'warning'}">${esc(e.name)}${e.id?'':' ?'}</span>`).join('')}${c.entries.length>3?`<span>+${c.entries.length-3}</span>`:''}</span>
        </span>
        <span class="sched">${schedule(c)}</span>
        <span class="tick">${selected?icon('check',16):''}</span></button>
        <div class="card-actions">${favoriteButton(c.label?.slug||c.id,c.name)}${btn('edit','','pencil','square',c.id,(shelf.examples?'Salin dan edit ':'Edit ')+c.name)}
        ${!shelf.examples ? btn('delete','','trash-2','square',c.id,'Hapus '+c.name):btn('lib-detail','','list','square',c.id,'Komposisi '+c.name)}</div></article>`
}
export function drawShelf(){
    const {cards,category,query,examples}=shelf
    const selection=chosen()
    const filtered=cards.filter(c=>(!category||c.category===category)&&matches(c.name,query))
    $('#products').innerHTML=filtered.map(product).join('')||
        `<div class="empty">${icon(cards.length?'search-x':'package-plus',32)}<h3>${cards.length?'Produk tidak ditemukan':'Belum ada produk'}</h3>
        ${cards.length?btn('reset','Hapus filter','','link'):`<p>Siapkan label produk untuk mencatat bahan aktifnya.</p>${btn('new','Tambah produk','plus','btn secondary')}`}</div>`
    $('#selection').innerHTML=`<div class="row between"><h2>Daftar analisis</h2><span class="count" role="status">${selection.length} / 5</span></div>
    <p class="muted">Pilih 2–5 produk untuk dibandingkan.</p>
    <div class="shortlist">${selection.map(c=>`<div class="row">${art(c.category)}<div class="flex"><strong>${esc(c.name)}</strong><small>${c.entries.length} bahan</small></div>
        ${btn('pick','','x','square',c.id,'Keluarkan '+c.name)}</div>`).join('') || '<p class="muted">Pilih kartu produk di daftar untuk memulai.</p>'}</div>
    <button type="button" class="btn full" data-act="analyze">${icon('sparkles')}Analisis kombinasi${icon('arrow-right')}</button>
    <div class="privacy">${icon('lock-keyhole',15)} ${examples?'Pilihan dari katalog, belum disimpan':'Kartu disimpan di peramban ini'}</div>
    <a href="#produk" class="link browse-link">Jelajahi ${state.products.length} produk ${icon('arrow-right',15)}</a>`
}
export function home(){
    const {examples}=shelf
    root.innerHTML=`<section class="hero">
    ${displayArt()}
    <div class="copy"><div class="eyebrow">${icon('sparkles',17)} Rona · Panduan perawatan wajah</div>
    <h1>Kenali isi <em>skincare</em>-mu</h1>
    <p>Pindai komposisi, bandingkan bahan aktif, lalu susun rutinitas yang sesuai dengan pilihanmu.</p>
    <div class="row">${btn('scan','Pindai label','scan-line')}<a href="#cerdas" class="btn secondary">Kuis kulit</a></div></div></section>
    ${featureLinks()}
    ${personalSummary()}
    <div class="workspace"><section class="shelf"><div class="row between shelf-head"><h2>${examples?'Pilihan produk':'Produk saya'}</h2>${btn('new','Tambah produk','plus')}</div>
    <div class="tools"><label class="search">${icon('search')}<input aria-label="Cari produk" type="search" id="q" value="${esc(shelf.query)}" placeholder="Cari produk…"></label>
    <label class="filter">${icon('sliders-horizontal',16)}<select aria-label="Filter kategori" id="category"><option value="">Semua kategori</option>${options(categories,shelf.category)}</select></label></div>
    <div class="row between subline">${examples?`<a class="link" href="#produk">${icon('package',15)} Pilih dari katalog</a>${btn('real',read('cards',[]).length?'Kembali ke produk saya':'Kosongkan contoh','','link')}`:`<span>${shelf.cards.length} produk tersimpan</span><a href="#produk" class="link">Pilih dari katalog</a>`}</div>
    <div class="stack" id="products"></div></section><aside class="panel" id="selection"></aside></div>
    ${profileModule.smartEntry?.()||''}
    <div class="row v3-end">${btn('guide','Cara kerja Rona','circle-help','link')}<a href="#arsip">Arsip hasil</a></div>`
    drawShelf()
    $('#q').oninput=e=>{shelf.query=e.target.value;drawShelf()}
    $('#category').onchange=e=>{shelf.category=e.target.value;drawShelf()}
}
export function edit(card,extra,copy=!!card&&shelf.examples){
    const c=card||{name:'',category:'',sessions:[],source:'',entries:extra?[extra]:[]}
    const entries=structuredClone(c.entries)
    let label=c.label
    const box=dialog(copy?'Salin dari katalog':card?'Edit produk':'Tambah produk',`
    <form id="product-form" class="stack">
    ${!card&&!extra?`<a href="#produk" class="link">${icon('package')} Pilih produk dan komposisi dari katalog</a>`:''}
    <div class="two">
    <label class="field">Nama produk<input autofocus name="name" maxlength="260" value="${esc(c.name)}" required placeholder="Contoh: Serum pagi"></label>
    <label class="field">Kategori<select name="category" required><option value="">Pilih kategori</option>${options([...new Set([...categories,...(c.category?[c.category]:[])])],c.category)}</select></label></div>
    <div class="row"><button id="scan-label" class="btn secondary" type="button">${icon('scan-line')} Pindai kemasan</button><label class="field flex">Barcode (opsional)<input name="barcode" inputmode="numeric" pattern="[0-9]{8,14}" maxlength="14" value="${esc(c.barcode||c.label?.barcode)}"></label></div>
    <div class="field"><label for="ingredient-search">Bahan aktif</label>
    <div class="tags" id="entries"></div>
    <div class="search">${icon('search')}<input type="search" autocomplete="off" id="ingredient-search" placeholder="Cari nama INCI atau sinonim"></div>
    <div id="suggestions"></div><small class="muted">Pilih bahan yang sesuai label. Catat istilah yang belum pasti secara terpisah.</small></div>
    <details class="paste"><summary>${label?'Periksa atau ganti komposisi':'Tempel daftar komposisi'}</summary>
    <div class="stack"><div id="label-preview">${composition(label)}</div>
    <label class="field">Daftar dari kemasan<textarea id="paste-label" rows="3" maxlength="12000" placeholder="Aqua, Glycerin, Niacinamide, 1,2-Hexanediol…"></textarea></label>
    <small>Pisahkan nama dengan koma atau baris baru. Pemetaan mengganti pilihan bahan. Istilah lain tetap tersimpan dalam komposisi lokal.</small>
    ${btn('parse','Petakan komposisi','scan-text','btn secondary')}<div role="status" id="paste-result"></div></div></details>
    <fieldset><legend>Sesi pemakaian</legend><div class="row session-options">${sessions.map(s=>`<label><input name="sessions" type="checkbox" value="${s}" ${c.sessions.includes(s)?'checked':''}>${icon(sessionIcon(s),17)} ${s}</label>`).join('')}</div>
    <small class="muted">Bisa lebih dari satu. Kosongkan jika belum ditentukan.</small></fieldset>
    <label class="field">Sumber catatan (opsional)<input maxlength="350" name="source" value="${esc(c.source)}" placeholder="Misalnya label kemasan atau tautan produk"></label>
    <div role="alert" class="error" id="form-error"></div>
    <div class="row end">${btn('close','Batal','','btn secondary')}<button type="submit" class="btn">${icon('check')} Simpan produk</button></div></form>`)
    const q=$('#ingredient-search'),error=$('#form-error'),suggest=$('#suggestions')
    $('#scan-label').onclick=()=>openScanner({mode:'label',
        onLabel:(text,barcode)=>fillScan(text,barcode),
        onProduct:p=>{
            const source=productCard(p)
            const form=$('#product-form').elements
            if(!form.name.value.trim())form.name.value=source.name
            if(!form.category.value)form.category.value=categories.includes(p.category)?p.category:'Lainnya'
            form.source.value=source.source
            fillScan(p.ingredients.join('\n'),p.barcode)
        }})
    function chips(){
        $('#entries').innerHTML=entries.map((v,i)=>btn('remove-entry',v.name+(v.id?'':' · Belum Terpetakan'),'x','chip '+(v.id?'':'warning'),i,'Hapus bahan '+v.name)).join('')
    }
    function search(){
        const term=q.value.trim()
        if(!term){suggest.innerHTML='';return}
        const results=ingredients(term)
        suggest.innerHTML=`<div class="listbox">${results.slice(0,15).map(item=>`<button type="button" data-act="add-entry" data-id="${item.id}">
        <strong>${esc(item.name)}</strong><small>${esc(item.aliases.join(', '))}</small>${icon('plus',16)}</button>`).join('')||'<small>Belum ada padanan di katalog.</small>'}</div>
        ${btn('unknown','Catat “'+term+'” sebagai Belum Terpetakan','circle-plus','link')}`
    }
    q.maxLength=160
    chips()
    $('#paste-label').oninput=()=>{$('#paste-result').textContent=''}
    $('[data-act="parse"]').onclick=()=>{
        const terms=parseLabel($('#paste-label').value)
        const note=$('#paste-result')
        if(!terms.length||terms.length>300||terms.some(t=>t.length>300)){
            note.textContent='Gunakan 1–300 nama, masing-masing hingga 300 karakter.';return
        }
        const mapped=mapTerms(terms)
        if(mapped.entries.length>30){
            note.textContent='Lebih dari 30 bahan dikenali. Pilih maksimal 30 bahan untuk dikaji.';return
        }
        entries.splice(0,entries.length,...mapped.entries)
        label={ingredients:terms,outside:mapped.outside,scope:'user'}
        $('#label-preview').innerHTML=composition(label)
        $('#paste-label').value=q.value=error.textContent=''
        if(c.label?.url&&$('[name=source]').value===c.label.url)$('[name=source]').value=''
        chips();search()
        note.textContent=entries.length?`${entries.length} bahan dikenali. Tinjau kembali pilihan di atas.`:'Belum ada padanan tepat. Gunakan kolom bahan aktif untuk mencatat sedikitnya satu istilah sebagai Belum Terpetakan.'
        note.scrollIntoView({block:'nearest'})
    }
    q.oninput=search
    q.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('button',suggest)?.click()}}
    $('#product-form').onclick=e=>{
        const target=e.target.closest('[data-act]')
        if(!target)return
        const {act,id}=target.dataset
        error.textContent=''
        if(act==='remove-entry'){ entries.splice(Number(id),1);chips();q.focus();return }
        if(!['add-entry','unknown'].includes(act))return
        const i=state.ingredients.find(x=>x.id===Number(id))
        const entry=i?{id:i.id,name:i.name}:{id:null,name:q.value.trim()}
        if(entries.length>=30){error.textContent='Maksimum 30 bahan per produk.';return}
        if(entries.some(t=>i ? t.id===i.id : matches(t.name,entry.name)&&entry.name.length===t.name.length)){error.textContent='Bahan ini sudah ada.';return}
        entries.push(entry);q.value='';chips();search();q.focus()
    }
    $('#product-form').onsubmit=e=>{
        e.preventDefault()
        const f=new FormData(e.target),name=f.get('name').trim()
        if($('#paste-label').value.trim()){error.textContent='Pilih Petakan komposisi atau kosongkan daftar yang ditempel.';$('.paste').open=true;return}
        if(!name || !entries.length || q.value.trim()){
            error.textContent=!name?'Masukkan nama produk.':q.value.trim()?'Pilih hasil pencarian, catat istilah, atau kosongkan kolom pencarian.':'Tambahkan sedikitnya satu bahan.'
            return
        }
        const id=card&&!copy?card.id:crypto.randomUUID()
        const product={id,name,category:f.get('category'),sessions:f.getAll('sessions'),source:f.get('source').trim(),entries,label,barcode:f.get('barcode')}
        const cards=read('cards',[])
        const idx=cards.findIndex(x=>x.id===id)
        if(idx<0)cards.unshift(product);else cards[idx]=product
        if(!persist('cards',cards)){error.textContent='Gagal menyimpan. Periksa izin atau ruang peramban.';return}
        if(shelf.examples)shelf.selected=[]
        if(idx<0&&shelf.selected.length<5)shelf.selected.push(id)
        Object.assign(shelf,{cards,examples:false,query:'',category:''})
        close()
        if(!$('#products')) location.hash='analisis'
        else home()
        toast('Produk disimpan di peramban ini.')
    }
    return box
}
export function fillScan(text,barcode){
    $('.paste').open=true
    $('#paste-label').value=text
    if(barcode)$('#product-form [name=barcode]').value=barcode
    $('#paste-label').focus()
    $('#paste-result').textContent='Cocokkan teks dengan kemasan, lalu pilih Petakan komposisi.'
    $('#paste-result').scrollIntoView({block:'nearest'})
}
export function productAction(act,id){
    const c=shelf.cards.find(v=>v.id===id)
    switch(act){
        case 'new':return edit()
        case 'scan':return openScanner({mode:'label',onProduct:p=>edit(productCard(p),null,true),onLabel:(text,code)=>{edit();fillScan(text,code)}})
        case 'edit':return edit(c)
        case 'from-catalog':{
            const i=state.ingredients.find(i=>i.id===Number(id))
            return edit(null,{id:i.id,name:i.name})
        }
        case 'delete':return confirmAction('Hapus produk?',`Kartu “${c.name}” akan dihapus. Arsip hasil yang sudah tersimpan tetap tersedia.`,'Hapus produk',()=>{
            const cards=read('cards',[]).filter(v=>v.id!==id)
            if(persist('cards',cards)){
                shelf.selected=shelf.selected.filter(key=>key!==id)
                shelf.cards=cards;home();toast('Kartu produk dihapus.')
            }
        })
        case 'pick':{
            if(!c)return
            const old=shelf.selected
            if(old.includes(id))shelf.selected=old.filter(k=>k!==id)
            else if(old.length>=5)return toast('Maksimal 5 produk. Keluarkan salah satu untuk mengganti pilihan.')
            else old.push(id)
            drawShelf()
            $('#products [data-id="'+CSS.escape(id)+'"]')?.focus({preventScroll:true})
            return
        }
        case 'reset':shelf.query=shelf.category='';return home()
        case 'real':if(read('cards',null)===null&&!persist('cards',[]))return;loadShelf(false);return home()
        case 'samples':loadShelf(true);return home()
        case 'source':{
            const i=state.ingredients.find(i=>i.id===Number(id))
            return dialog(i.name,`<div class="stack"><div><h3>Sinonim terdaftar</h3><p>${esc(i.aliases.join(', ')||'Belum ada sinonim.')}</p><h3>Rujukan identitas</h3>${reference(i.source)}</div>${btn('from-catalog','Buat produk dengan bahan ini','plus','btn',id)}</div>`)
        }
    }
}
export function catalog(){
    root.innerHTML=`<section class="page-title"><h1>Katalog bahan</h1><p>Cari dari ${state.ingredients.length} bahan aktif. Buka nama bahan untuk memeriksa sinonim dan sumbernya.</p></section>
    <div class="row"><button class="btn" id="active-tab">Bahan analisis</button><button class="btn secondary" id="glossary-tab">Glosarium INCI</button></div>
    <div class="tools"><label class="search">${icon('search')}<input id="catalog-search" type="search" aria-label="Cari bahan" placeholder="Cari bahan, misalnya nikotinamida…"></label></div>
    <div id="glossary-info"></div>
    <p class="muted" role="status" id="found"></p><div class="catalog" id="catalog-list"></div>`
    const search=()=>{
        const items=ingredients($('#catalog-search').value)
        $('#found').textContent=items.length+' bahan ditemukan'
        $('#catalog-list').innerHTML=items.map(i=>`<button class="panel row" data-act="source" data-id="${i.id}">
        <span class="monogram">${esc(i.name[0].toUpperCase())}</span><span class="flex"><strong>${esc(i.name)}</strong><small>${esc(i.aliases.join(', ')||'Lihat sumber')}</small></span>${icon('chevron-right')}</button>`).join('') || '<p>Coba nama lain yang tercantum pada label produk.</p>'
    }
    $('#catalog-search').oninput=search;search()
    $('#active-tab').onclick=catalog
    $('#glossary-tab').onclick=async()=>{
        const m=await import('./dictionary.js')
        await m.glossary()
    }
}
