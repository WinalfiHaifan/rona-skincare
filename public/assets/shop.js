import {$,state,root,esc,icon,api,dialog,toast,close,persist,read,sessions,art} from './ui.js'
import {productCard,sharedLabelTerms,norm} from './mapping.js'
import {analyze} from './results.js'
import {priceMatcher} from './personal-smart.js'

const rupiah=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n)
const label=p=>p.brand+' '+p.name
const bpom='https://cekbpom.pom.go.id/produk-kosmetika/'
const bySlug=id=>state.products.find(p=>p.slug===id)
const mine=()=>read('cards',[]).map(c=>({name:c.name,slug:c.id,category:c.category,brand:'',custom:true}))
const lookup=id=>bySlug(id)||mine().find(p=>p.slug===id)
const stored=()=>read('budget',{limit:0,items:[]})
const compareIds=()=>read('compare',[]).filter(id=>bySlug(id))
const item=id=>stored().items.find(x=>x.id===id)
const thumb=p=>p.localImage&&/^\/assets\/obf-\d+\.jpg$/.test(p.localImage)?`<img src="${esc(p.localImage)}" alt="" class="packshot">`:art(p.category)
export const monthly=x=>30*x.price/x.days
const money=x=>x?rupiah(x.price):'Belum dicatat'
const button=(name,text,id='',ic='',cls='link')=>`<button type="button" class="${cls}" data-shop="${name}" data-id="${esc(id)}">${ic?icon(ic):''}${esc(text)}</button>`
const num=(s,v)=>Number.isFinite(Number(s))&&Number(s)>0&&Number(s)<=v
function pick(mode){
    const all=mode==='budget'?[...mine(),...state.products]:state.products
    const box=dialog(mode==='budget'?'Pilih produk untuk anggaran':'Tambahkan pembanding',`<div class="search">${icon('search')}<input type="search" aria-label="Cari nama atau merek" id="spot-search" placeholder="Cari nama, merek, atau barcode…" autofocus></div><div id="spots"></div>`)
    function fill(){
        const q=norm($('#spot-search').value)
        const chosen=mode==='budget'?stored().items.map(i=>i.id):compareIds()
        $('#spots').innerHTML=all.filter(p=>!chosen.includes(p.slug)&&norm(label(p)+' '+(p.barcode||'')).includes(q)).slice(0,25).map(p=>`<div class="row item">${thumb(p)}<strong class="flex">${esc(label(p))}<small>${p.custom?'Kartu saya':esc(p.category)}</small></strong>${button(mode==='budget'?'price':'include','Pilih',p.slug,'plus')}</div>`).join('')||'<p>Belum ada hasil lain yang sesuai.</p>'
    }
    $('#spot-search',box).oninput=fill;fill()
}
export function pricing(id,after=redraw){
    const p=lookup(id),current=item(id)
    if(!p)return toast('Produk tidak tersedia lagi.')
    const size=(p.size||'').match(/([\d.,]+)\s*(ml|g)\b/i)
    const unit=current?.unit||size?.[2]?.toLowerCase()||'ml'
    const form=dialog('Catat harga',`<form id="price" class="stack"><strong>${esc(label(p))}</strong>
    <label class="field">Harga satu kemasan (Rp)<input name="price" required type="number" min="1" max="100000000" value="${esc(current?.price)}" placeholder="Contoh 75000"></label>
    <label class="field">Satu kemasan biasanya habis dalam berapa hari?<input name="days" required type="number" min="1" max="3650" value="${esc(current?.days||30)}"></label>
    <div class="two"><label class="field">Isi per kemasan (opsional)<input name="size" type="number" step="any" min=".01" max="100000" value="${esc(current?.size||size?.[1]?.replace(',','.'))}"></label><label class="field">Satuan<select name="unit">${['ml','g','buah'].map(u=>`<option ${u===unit?'selected':''}>${u}</option>`).join('')}</select></label></div>
    <p class="muted">Gunakan harga dari struk atau toko pilihanmu. Rona akan menyimpan perkiraan biaya ini di anggaran.</p><div class="error" role="alert"></div><button class="btn">Simpan harga</button></form>`).querySelector('form')
    form.onsubmit=e=>{
        e.preventDefault()
        const d=Object.fromEntries(new FormData(form))
        if(!num(d.price,1e8)||!num(d.days,3650)||(d.size&&!num(d.size,1e5)))return
        const data=stored()
        data.items=[...data.items.filter(x=>x.id!==id),{id,price:+d.price,days:+d.days,size:d.size?+d.size:null,unit:d.unit,active:current?.active!==false}]
        if(!persist('budget',data))return
        close();after()
    }
}
function compare(){
    const list=compareIds().map(bySlug),cards=list.map(productCard)
    const pairings=[]
    list.forEach((p,i)=>list.slice(i+1).forEach((q,j)=>{
        const a=cards[i],b=cards[j+i+1],shared=a.entries.filter(e=>b.entries.some(t=>t.id===e.id))
        const text=sharedLabelTerms([a.label,b.label])
        pairings.push(`<article class="item"><strong>${esc(a.name)} × ${esc(b.name)}</strong><div class="tags">${shared.map(e=>`<span>${esc(e.name)}</span>`).join('')||'<small>Tanpa pengulangan terpetakan</small>'}</div>
        <details><summary>${text.length} nama yang sama pada label</summary><p>${esc(text.join(', ')||'Tidak ditemukan.')}</p></details></article>`)
    }))
    root.innerHTML=`<div class="page-title row between"><div><a href="#produk">Katalog produk</a><h1>Bandingkan produk</h1><p>Bandingkan 2–5 produk dengan harga yang kamu catat sendiri.</p></div>
        <div class="row">${list.length<5?button('choose','Tambah produk','','plus','btn secondary'):''}${list.length>=2?button('analyze','Analisis bahan','','sparkles','btn'):''}</div></div>
    <div class="stack">${list.length?`<div class="v3-compare">${list.map((p,i)=>{
        const x=item(p.slug)
        return `<section class="panel stack"><div class="row between">${thumb(p)}${button('exclude','Keluarkan',p.slug,'x')}</div>
        <div><small>${esc(p.brand)} · ${esc(p.category)}</small><h3>${esc(p.name)}</h3><small>${esc(p.market)} · ${p.reviewed===false?'Belum diverifikasi':'Acuan TA'}</small></div>
        <div class="price-line"><b>${money(x)}</b> · ${x?.size?esc(x.size+' '+x.unit):esc(p.size||'Ukuran belum tercatat')}<small>${x?.size?rupiah(x.price/x.size)+' / '+esc(x.unit):'Tambahkan ukuran untuk harga satuan'}</small>${button('price',x?'Ubah harga':'Catat harga',p.slug,'pencil')}</div>
        <div><strong>${p.ingredients.length} nama pada label</strong><small>${cards[i].entries.length} bahan aktif terpetakan</small>
        <div class="tags">${cards[i].entries.map(e=>`<span>${esc(e.name)}</span>`).join('')}</div></div>
        <details><summary>Daftar komposisi</summary><p>${esc(p.ingredients.join(', '))}</p><a href="${esc(p.url)}" rel="noopener noreferrer" target="_blank">Sumber produk</a></details>
        <a class="link" href="#bpom/${p.slug}">Periksa di BPOM</a></section>`
    }).join('')}</div>`:`<section class="panel v3-empty"><h2>Mulai dari dua produk</h2><p>Pilih dari katalog atau coba dua produk acuan tanpa mengubah kartu pribadimu.</p>${button('example','Bandingkan contoh','','columns-2','btn')}</section>`}
    ${pairings.length?`<section class="panel"><h2>Kesamaan komposisi</h2><p>Bandingkan harga satuan dengan satuan yang sama. Persamaan bahan tidak menunjukkan kesetaraan fungsi atau kadar.</p>${pairings.join('')}</section>`:''}
    <a href="#anggaran" class="link">Lihat anggaran 30 hari</a></div>`
}
// With one item per category, picking the cheapest in each category and then
// sorting the representatives by cost maximizes the number of categories.
function proposal(data,onlyChosen){
    const match=priceMatcher(),personal=read('cards',[]),eligible=[],flagged=[],unknown=[]
    const focus=read('profile',{}).quiz?.categories||[]
    for(const x of data.items){
        const p=bySlug(x.id)||personal.find(c=>c.id===x.id)
        if(!p){unknown.push(x.id);continue}
        const {wanted,flagged:hit,categoryMatch}=match(p)
        const row={id:x.id,name:p.brand?label(p):p.name,category:p.category,cost:monthly(x),wanted,hit,categoryMatch}
        if(focus.length&&onlyChosen&&!categoryMatch)continue
        if(hit.length){flagged.push(row);continue}
        if(!Number.isFinite(row.cost)||row.cost<=0||!(p.ingredients||p.entries)?.length){unknown.push(x.id);continue}
        eligible.push(row)
    }
    eligible.sort((a,b)=>a.cost-b.cost||Number(b.categoryMatch)-Number(a.categoryMatch)||b.wanted.length-a.wanted.length||a.name.localeCompare(b.name,'id'))
    const picks=[],included=new Set()
    let sum=0
    for(const row of eligible){
        if(included.has(row.category)||sum+row.cost>data.limit+1e-7)continue
        picks.push(row)
        included.add(row.category)
        sum+=row.cost
    }
    return {picks,sum,flagged,unknown,focus}
}
function pricePlan(data,onlyChosen){
    const {picks,sum,flagged,unknown,focus}=proposal(data,onlyChosen)
    return `<div class="row between"><h2>${icon('sparkles',21)} Pilihan sesuai anggaran</h2>
    ${focus.length?`<label class="ps-check"><input type="checkbox" id="u-preferred" ${onlyChosen?'checked':''}> Kategori kuis saja</label>`:''}</div>
    <p class="muted">Simulasi dari harga yang kamu catat. Rona memilih satu produk termurah per kategori untuk 30 hari, lalu memasukkan sebanyak mungkin kategori hingga batas tercapai.</p>
    ${focus.length&&onlyChosen?`<small>Kategori pilihan · ${esc(focus.join(', '))}</small>`:''}
    ${picks.length?`<div class="u-proposed-list">${picks.map(p=>`<article class="row">
      ${thumb(lookup(p.id))}
      <div class="flex"><small>${esc(p.category)}${p.categoryMatch?' · Pilihan kuis':''}</small><strong>${esc(p.name)}</strong>
      ${p.wanted.length?`<small>Dicari · ${esc(p.wanted.join(', '))}</small>`:''}</div><strong>${rupiah(p.cost)}</strong></article>`).join('')}</div>
      <div class="row between u-proposed-total"><div><strong>${rupiah(sum)} / 30 hari</strong>
        <small>${picks.length} kategori · Sisa ${rupiah(Math.max(0,data.limit-sum))}</small></div>
        ${button('apply-plan','Gunakan pilihan ini','','check','btn')}</div>
        <small>Harga lainnya tetap tersimpan sebagai alternatif. Jadwal tidak berubah.</small>`:
      `<div class="ps-note">${!data.limit?'Tentukan batas biaya di atas untuk melihat simulasi.':!data.items.length?'Catat harga dan lama pemakaian produk pertamamu.':'Belum ada pilihan yang memenuhi kriteria. Coba ubah batas atau tambahkan harga lain.'}</div>`}
    ${flagged.length?`<details class="u-omitted"><summary>${flagged.length} produk dikecualikan karena daftar perhatian</summary>
      ${flagged.map(p=>`<p>${esc(p.name)} · ${esc(p.hit.join(', '))}</p>`).join('')}</details>`:''}
    ${unknown.length?`<small>${unknown.length} produk tidak dapat diperiksa.</small>`:''}
    <small>Bandingkan kembali dengan kemasan. Biaya terendah tidak menjamin kecocokan, keamanan, atau kesetaraan produk.</small>`
}
function budget(){
    const data=stored(),total=data.items.filter(x=>x.active!==false).reduce((a,i)=>a+monthly(i),0),delta=data.limit-total
    root.innerHTML=`<div class="page-title row between"><div><a href="#analisis">Beranda</a><h1>Anggaran perawatan</h1><p>Harga kemasan × 30 dibagi jumlah hari pemakaian. Semua harga berasal dari catatanmu.</p></div>
        ${button('newprice','Catat produk','','plus','btn')}</div>
        <div class="stack"><section class="panel v3-budget"><div><div class="eyebrow">Perkiraan untuk 30 hari</div><h2>${rupiah(total)}</h2>
        ${data.limit?`<progress max="${data.limit}" value="${Math.min(total,data.limit)}"></progress><p>${delta>=0?'Sisa anggaran':'Melebihi anggaran'} <b>${rupiah(Math.abs(delta))}</b></p>`:'<p>Tentukan batas anggaran untuk melihat sisa biaya.</p>'}</div>
        <form class="stack" id="limit"><label class="field">Batas anggaran (Rp)<input type="number" min="0" max="1000000000" required name="amount" value="${data.limit||''}" placeholder="Contoh 250000"></label><button class="btn secondary">Simpan batas</button></form></section>
        <section class="panel u-budget-plan" id="u-budget-plan">${pricePlan(data,false)}</section>
        <section class="panel"><div class="row between"><h2>Rincian biaya</h2>
        ${data.items.some(x=>x.active===false)?button('use-all','Hitung semua','','rotate-ccw'):''}</div>
        <small>Centang untuk memasukkan produk ke perkiraan biaya.</small>${data.items.sort((a,b)=>monthly(b)-monthly(a)).map(x=>{
            const p=lookup(x.id)
            return `<div class="item row u-cost-item"><input type="checkbox" aria-label="Hitung ${esc(p?label(p):'produk')}" data-cost-id="${esc(x.id)}" ${x.active!==false?'checked':''}>
            ${p?thumb(p):''}<div class="flex"><b>${esc(p?label(p):'Produk tidak tersedia')}</b><small>${rupiah(x.price)} · ${x.days} hari per kemasan</small>
            ${x.active!==false?`<progress aria-label="Porsi biaya" max="${total}" value="${monthly(x)}"></progress>`:'<small>Alternatif · Tidak dihitung</small>'}</div><div><strong>${rupiah(monthly(x))}</strong><small>per 30 hari</small></div>
            <div class="row">${p?button('price','Ubah',x.id,'pencil'):''}${button('remove-price','Hapus',x.id,'trash-2')}</div></div>`
        }).join('')||'<p>Catat harga produk pertama atau tambahkan harga dari halaman perbandingan.</p>'}</section>
        <a class="link" href="#banding">Bandingkan harga dan komposisi</a></div>`
    $('#limit').onsubmit=e=>{
        e.preventDefault();const current=stored()
        current.limit=Number(e.target.elements.amount.value)
        if(persist('budget',current))budget()
    }
    $('#u-budget-plan').onchange=e=>{
        if(e.target.id==='u-preferred')$('#u-budget-plan').innerHTML=pricePlan(stored(),e.target.checked)
    }
    root.querySelectorAll('[data-cost-id]').forEach(input=>input.onchange=()=>{
        const current=stored(),x=current.items.find(x=>x.id===input.dataset.costId)
        if(!x)return budget()
        x.active=input.checked
        if(!persist('budget',current)){input.checked=!input.checked;return}
        budget()
        Array.from(root.querySelectorAll('[data-cost-id]')).find(el=>el.dataset.costId===x.id)?.focus({preventScroll:true})
    })
}
let indexCache
async function registry(id){
    const product=bySlug(id)
    const q=product?product.brand+' '+product.name:''
    root.innerHTML=`<div class="page-title"><a href="#produk">Katalog produk</a><h1>Periksa registrasi BPOM</h1><p>Cari nomor kosmetik yang tercantum pada kemasan, lalu periksa kembali di layanan resmi BPOM.</p></div>
    <div class="stack"><div class="panel"><div class="row between"><h2>Indeks kosmetik Indonesia</h2><a class="btn" target="_blank" rel="noopener noreferrer" href="${bpom}">${icon('external-link')} Buka Cek BPOM</a></div>
    <p class="muted">Indeks arsip tanpa komposisi. Temuan di sini belum memastikan status izin saat ini. Nama produk dapat berbeda antarnegara. Cocokkan nama, nomor dan pendaftar di layanan resmi.</p>
    <label class="search">${icon('search')}<input type="search" id="reg-q" aria-label="Cari nomor registrasi" placeholder="Nama produk, merek atau nomor registrasi…" value="${esc(q)}"></label>
    <small id="reg-count" role="status">Memuat indeks…</small></div><section class="panel" id="reg-matches"></section></div>`
    const input=$('#reg-q')
    const data=indexCache??=await api('/data/indonesia-index')
    if(!input.isConnected)return
    const rows=data.map(p=>({...p,key:norm([p.name,p.brand,p.registration].join(' '))}))
    function render(){
        const terms=norm(input.value).split(' ')
        const results=rows.filter(p=>terms.every(t=>p.key.includes(t)))
        $('#reg-count').textContent=results.length.toLocaleString('id-ID')+' hasil dari '+rows.length.toLocaleString('id-ID')+' catatan · menampilkan hingga 30 hasil'
        $('#reg-matches').innerHTML=results.slice(0,30).map(p=>`<div class="row item"><div class="flex"><small>${esc(p.brand)}</small><strong>${esc(p.name)}</strong><p>${esc(p.registration)}</p><small>${esc(p.source)} · ${esc(p.checked)}</small></div>
        ${button('copy-code','Salin nomor',p.registration,'copy')}</div>`).join('')||`<p>Nama atau nomor belum ditemukan dalam indeks. Coba satu kata kunci atau cari langsung di Cek BPOM.</p>${q?button('copy-code','Salin nama produk',q,'copy'):''}`
    }
    input.oninput=render;render()
}
function redraw(){
    if(location.hash==='#anggaran')budget()
    else if(location.hash==='#banding')compare()
}
document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-shop]')
    if(!b)return
    const {shop:act,id}=b.dataset
    try{
        if(act==='price')return pricing(id)
        if(act==='apply-plan'||act==='use-all'){
            const data=stored(),plan=proposal(data,$('#u-preferred')?.checked)
            if(act==='apply-plan'&&!plan.picks.length)return budget()
            const selected=new Set(plan.picks.map(p=>p.id))
            for(const x of data.items)x.active=act==='use-all'||selected.has(x.id)
            if(persist('budget',data)){
                budget()
                $('.v3-budget').scrollIntoView({block:'center'})
                toast('Perkiraan biaya diperbarui.')
            }
            return
        }
        if(act==='choose'||act==='newprice')return pick(act==='choose'?'compare':'budget')
        if(act==='remove-price'){
            const current=stored()
            current.items=current.items.filter(i=>i.id!==id)
            persist('budget',current);budget();return
        }
        if(act==='copy-code'){await navigator.clipboard.writeText(id);toast('Disalin ke papan klip.');return}
        const ids=compareIds()
        if(act==='analyze')return await analyze(false,ids.map(i=>productCard(bySlug(i))),'banding')
        if(act==='include'&&ids.length>=5)return toast('Pilih hingga lima produk.')
        const next=act==='exclude'?ids.filter(x=>x!==id):act==='example'?state.products.slice(0,2).map(p=>p.slug):[...new Set([...ids,id])]
        if(persist('compare',next)){close();compare()}
    }catch(err){toast(err.message)}
})
export async function shop(page,id){
    if(!location.hash.startsWith('#'+page))return
    if(page==='banding')compare()
    if(page==='anggaran')budget()
    if(page==='bpom')await registry(id)
}
