import {root,esc,icon,art,state,toast,dialog,close,api,sessions,reference,read} from './ui.js'
import {productCard,norm,scopeText,parseLabel} from './mapping.js'
import {field,tools,check,option,save,profile,activities,cards,allProducts,favoriteIds,favoriteButton,modal,today} from './personal-data.js'

export const focus=['Hidrasi','Kenyamanan','Minyak berlebih','Kemerahan','Tekstur','Noda','Perlindungan matahari','Sensitivitas']
const categories=()=>[...new Set((state.products||[]).map(p=>p.category))].sort((a,b)=>a.localeCompare(b,'id'))
const aad=(path,label)=>`<a class="link" href="https://www.aad.org/public/everyday-care/skin-care-basics/care/${path}" target="_blank" rel="noopener noreferrer">${label} ${icon('external-link',14)}</a>`
const triggers={
    'Kering':'Sering terasa kasar atau bersisik',
    'Berminyak':'Sering tampak mengilap dan terasa berminyak',
    'Kombinasi':'Sebagian area kering, sebagian berminyak',
    'Normal':'Umumnya terasa nyaman dan seimbang',
    'Belum tahu':'Berubah-ubah atau belum yakin'
}
const radios=(name,items,chosen,type='checkbox')=>`<div class="ps-tags">${items.map(v=>`<label><input name="${name}" type="${type}" value="${esc(v)}" ${check(chosen?.includes(v))}><span>${esc(v)}</span></label>`).join('')}</div>`

// The ID is used only when the entire name or a curated alias matches. A raw label
// match outside the catalog is a separate namespace and never enters the rule engine.
function dictionary(){
    const aliases=new Map()
    for(const ingredient of state.ingredients){
        for(const n of [ingredient.name,...ingredient.aliases])aliases.set(norm(n),ingredient)
    }
    function resolve(term){
        const key=norm(term),item=aliases.get(key)
        return {key:item?'id:'+item.id:'label:'+key,item}
    }
    const index=terms=>new Map(terms.map(term=>[resolve(term).key,term]))
    const matches=(list,names)=>list.filter(v=>names.has(resolve(v).key))
    return {resolve,index,matches}
}
const termsOf=c=>[...(c.label?.ingredients||[]),...(c.entries||[]).map(e=>e.name).filter(Boolean)]
export function priceMatcher(){
    const dict=dictionary(),p=profile(),chosen=p.quiz?.categories||[]
    return product=>{
        const names=dict.index(product.ingredients||termsOf(product))
        const wanted=dict.matches(p.prefer||[],names),flagged=dict.matches(p.avoid||[],names)
        return {wanted,flagged,categoryMatch:chosen.includes(product.category)}
    }
}
export function preferenceFields(p){
    return `<div class="two">
    ${field('Bahan yang kamu cari',`<textarea name="prefer" maxlength="700" rows="2" placeholder="Contoh, Glycerin">${esc(p.prefer?.join(', '))}</textarea>`)}
    ${field('Bahan perhatian',`<textarea name="avoid" maxlength="700" rows="2" placeholder="Contoh, Retinol">${esc(p.avoid?.join(', '))}</textarea>`)}
    </div><small>Keduanya opsional. Pisahkan nama dengan koma atau baris baru. Daftar perhatian menandai label tanpa mengubah hasil aturan.</small>`
}
export function readPreferences(fd){
    const dict=dictionary()
    const list=k=>[...dict.index(parseLabel(fd.get(k)||'')).values()]
    const prefer=list('prefer'),avoid=list('avoid')
    const overlap=dict.matches(prefer,dict.index(avoid))
    if(overlap.length)throw Error('Pilih satu daftar saja untuk '+overlap.join(', ')+'.')
    return {prefer,avoid}
}
export function ingredientWatch(selected=[]){
    const {avoid=[]}=profile()
    if(!avoid.length)return ''
    const dict=dictionary()
    const flagged=selected.map(c=>{
        const found=dict.matches(avoid,dict.index(termsOf(c)))
        return found.length?`<div class="ps-hit"><strong>${esc(c.name)}</strong> · ${esc(found.join(', '))}</div>`:''
    }).join('')
    return `<div class="ps-note ps-watch">
        <div class="row between"><strong>${icon('flag',16)} Daftar perhatian</strong>${tools('smart-check','Cek label','scan-text','','link')}</div>
        <small>${esc(avoid.join(', '))}</small>
        ${flagged||`<small>${selected.length?'Belum ditemukan pada data yang tersedia.':'Belum ada produk untuk dicocokkan.'}</small>`}
        <small>Pencocokan nama dan sinonim katalog dengan profil saat ini. Periksa kemasan karena daftar dapat tidak lengkap. Ini bukan penilaian keamanan.</small></div>`
}
function quiz(){
    const p=profile()
    const box=dialog('Kuis profil kulit',`<form class="stack ps-form">
        <div class="row between"><strong id="ps-q-step"></strong><progress class="ps-progress" value="1" max="3"></progress></div>
        <section class="ps-question"><h3>Apa yang paling sering kamu amati?</h3>
        <p class="muted">Pilih satu gambaran yang paling mendekati pengalaman sehari-hari.</p>
        <div class="ps-answers">${Object.entries(triggers).map(([skin,title])=>`<label><input type="radio" name="observed" value="${skin}" ${check(p.quiz?.observed===skin)}> ${title}</label>`).join('')}</div>
        <small>Deskripsi ringkas mengacu pada ${aad('skin-care-for-men','ciri jenis kulit menurut AAD')}. Kuis ini untuk mencatat pengalaman pribadi, bukan diagnosis.</small></section>
        <section class="ps-question" hidden><h3>Apa yang ingin kamu pantau?</h3>
        ${radios('focus',focus,p.focus)}
        <h3>Kategori produk yang ingin dilihat</h3>
        ${radios('categories',categories(),p.quiz?.categories)}
        <small>Pilih satu atau beberapa kategori. Kosongkan jika ingin mencari hanya berdasarkan nama bahan.</small></section>
        <section class="ps-question" hidden><h3>Periksa ringkasanmu</h3>
        ${field('Gambaran kulit yang ingin disimpan',`<select name="skin">${Object.keys(triggers).map(t=>option(t,t,p.skin)).join('')}</select>`)}
        <div class="ps-note" id="ps-review"></div>
        ${preferenceFields(p)}
        <small>Kategori dan nama bahan mengatur pilihan produk. Jenis kulit dan fokus hanya dicatat di profil. Kamu dapat mengubahnya kapan saja.</small></section>
        <span class="error" role="alert"></span>
        <div class="row between"><button type="button" class="link" id="ps-back">Kembali</button>
        <button type="submit" class="btn" id="ps-next">Lanjut</button></div></form>`)
    const form=box.querySelector('form'),back=form.querySelector('#ps-back'),next=form.querySelector('#ps-next'),error=form.querySelector('[role=alert]')
    let page=0
    function show(index){
        page=index
        form.querySelectorAll('section').forEach((s,i)=>{s.hidden=i!==page})
        form.querySelector('#ps-q-step').textContent=`Langkah ${page+1} dari 3`
        form.querySelector('progress').value=page+1
        back.textContent=page?'Kembali':'Batal'
        next.textContent=page===2?'Simpan dan lihat pilihan':'Lanjut'
        error.textContent=''
        box.scrollTop=0
    }
    back.onclick=()=>page?show(page-1):close()
    form.onsubmit=e=>{
        e.preventDefault()
        const fd=new FormData(form)
        const observed=fd.get('observed'),favorites=fd.getAll('categories'),watching=fd.getAll('focus')
        try{
            if(!observed)throw Error('Pilih satu jawaban. Kamu bisa memilih belum yakin.')
            if(page===0){
                form.elements.skin.value=observed===p.quiz?.observed?p.skin:observed
                return show(1)
            }
            if(page===1){
                form.querySelector('#ps-review').innerHTML=`<strong>Fokus</strong> · ${esc(watching.join(', ')||'Belum dipilih')}<br><strong>Kategori</strong> · ${esc(favorites.join(', ')||'Semua kategori')}`
                return show(2)
            }
            const prefs=readPreferences(fd)
            if(!favorites.length&&!prefs.prefer.length)throw Error('Tulis minimal satu bahan yang dicari atau kembali untuk memilih kategori.')
            save('profile',{...p,...prefs,skin:fd.get('skin'),focus:watching,quiz:{observed,categories:favorites,day:today()}})
            close()
            if(location.hash==='#cerdas')renderSmart()
            else location.hash='cerdas'
            toast('Preferensi tersimpan. Lihat alasan di setiap produk.')
        }catch(err){error.textContent=err.message;error.scrollIntoView({block:'nearest'})}
    }
    show(0)
}

function checker(id){
    const product=state.products.find(p=>p.slug===id),p=profile()
    const dict=dictionary(),avoid=dict.index(p.avoid||[]),prefer=dict.index(p.prefer||[])
    const box=dialog('Cek daftar bahan',`<form class="stack ps-form">
        ${product?`<div><strong>${esc(product.brand+' '+product.name)}</strong><small>${esc(scopeText(sourceScope(product)))}</small></div>`:''}
        ${field('Komposisi pada label',`<textarea maxlength="6500" name="terms" rows="4" placeholder="Tempel nama bahan, pisahkan dengan koma atau baris baru" required>${esc(product?.ingredients.join('\n'))}</textarea>`)}
        <small>Dicocokkan dengan nama dan sinonim di katalog. Pemeriksaan berjalan di peramban tanpa mengirim label.</small>
        <button class="btn" type="submit">Cek dengan profil</button>
        <div id="ps-checker" aria-live="polite"></div></form>`)
    const form=box.querySelector('form'),out=box.querySelector('#ps-checker')
    function inspect(){
        const terms=parseLabel(form.elements.terms.value)
        if(!terms.length){out.textContent='Masukkan satu atau beberapa nama bahan.';return}
        let flagged=0,seeking=0,unknown=0
        const lines=terms.map(term=>{
            const {key,item}=dict.resolve(term)
            const mark=avoid.has(key),want=prefer.has(key)
            if(mark)flagged++
            if(want)seeking++
            if(!item)unknown++
            return {mark,want,html:`<div class="item row ps-term ${mark?'ps-hit':''}">
                <span class="flex"><strong>${esc(term)}</strong><small>${item?(norm(term)===norm(item.name)?'Nama katalog':'Sinonim · '+esc(item.name)):'Di luar katalog'}</small></span>
                ${mark?`<b>${icon('flag',16)} Perhatian</b>`:want?'<span class="pill">Dicari</span>':''}</div>`}
        }).sort((a,b)=>b.mark-a.mark||b.want-a.want)
        out.innerHTML=`<div class="ps-note"><strong>${terms.length} nama · ${flagged} perhatian · ${seeking} dicari</strong>
        <small>${unknown} di luar katalog. ${avoid.size||prefer.size?'Cocokkan ulang dengan kemasan. Nama yang berbeda atau daftar yang tidak lengkap bisa terlewat.':'Isi bahan yang dicari atau diperhatikan lewat kuis untuk menandai nama.'} Hasil ini tidak memastikan keamanan.</small></div>
        ${lines.map(row=>row.html).join('')}`
    }
    form.onsubmit=e=>{e.preventDefault();inspect()}
    form.elements.terms.oninput=()=>{out.textContent=''}
    if(product)inspect()
}

const sourceScope=p=>p.local?'local':p.reviewed===false?'community':p.scope
export function smartEntry(){
    const p=profile()
    return `<a class="ps-entry-smart" href="#cerdas"><span class="ps-avatar">${icon('sparkles',23)}</span>
    <span class="flex"><strong>${p.quiz?'Pilihan berdasarkan profilmu':'Temukan pilihan sesuai preferensimu'}</strong>
    <small>${p.quiz?'Tinjau alasan, cek label, lalu susun rutinitas.':'Coba kuis singkat, cek bahan, dan susun rutinitas.'}</small></span>${icon('arrow-right',20)}</a>`
}

function rankProducts(p){
    const {avoid=[],prefer=[],quiz:{categories:chosen=[]}={}}=p
    const dict=dictionary()
    return state.products.map(product=>{
        const names=dict.index(product.ingredients)
        const wanted=dict.matches(prefer,names)
        const flagged=dict.matches(avoid,names)
        const categoryMatch=chosen.includes(product.category)
        const scope=sourceScope(product)
        const quality=scope==='full'?2:scope==='highlights'?1:0
        return {product,scope,wanted,flagged,categoryMatch,quality,included:!!(categoryMatch||wanted.length||(!prefer.length&&!chosen.length))}
    }).sort((a,b)=>b.wanted.length-a.wanted.length||Number(b.categoryMatch)-Number(a.categoryMatch)||b.quality-a.quality||
        (a.product.brand+a.product.name).localeCompare(b.product.brand+b.product.name,'id'))
}
const priceText=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n)
function resultCard({product:p,wanted,flagged,categoryMatch,scope,cost}){
    return `<article class="ps-match">
        <div class="row">${art(p.category)}<div class="flex"><small>${esc(p.brand)} · ${esc(p.category)}</small>
        <strong>${esc(p.name)}</strong></div>${favoriteButton(p.slug,p.name)}</div>
        <div class="ps-reasons">
        ${flagged.length?`<div class="ps-hit">${icon('flag',15)} Perhatian · ${esc(flagged.join(', '))}</div>`:''}
        ${wanted.length?`<div>${icon('scan-search',16)} Dicari · ${esc(wanted.join(', '))}</div>`:''}
        ${categoryMatch?`<div>${icon('list-checks',16)} Kategori pilihan · ${esc(p.category)}</div>`:''}
        <small>${esc(scopeText(scope))} · ${p.ingredients.length} nama</small></div>
        <div class="row between u-price-action">${cost?`<b>${priceText(cost)} / 30 hari</b>`:'<small>Belum ada harga</small>'}
        <button class="link" type="button" data-smart-price="${esc(p.slug)}">${icon('pencil',14)} ${cost?'Ubah harga':'Catat harga'}</button></div>
        <div class="row between">${tools('smart-check','Cek label','scan-text',p.slug,'link')}
        ${tools('smart-plan','Susun rutin','list-plus',p.slug,'link')}</div>
    </article>`
}
export function renderSmart(){
    const p=profile(),chosen=p.quiz?.categories||[],avoid=p.avoid||[],prefer=p.prefer||[]
    const rows=rankProducts(p),active=chosen.length||prefer.length
    const flags=rows.filter(r=>r.flagged.length)
    const costs=()=>read('budget',{limit:0,items:[]})
    const data=costs()
    root.innerHTML=`<section class="ps ps-smart">
    <div class="page-title row between"><div><h1>Pilihan untukmu</h1><p>Telusuri produk sesuai preferensimu dan periksa label sebelum menyusun jadwal.</p></div>
    ${tools('smart-quiz',p.quiz?'Ulangi kuis':'Mulai kuis','sparkles','','btn')}</div>
    <div class="ps-smart-layout">
    <aside class="stack">
    <section class="panel ps-pref"><div class="row between"><h2>Profil kulit</h2><a href="#profil" class="link">Edit ${icon('pencil',14)}</a></div>
    ${p.skin?`<p><strong>${esc(p.skin)}</strong> · ${esc(p.focus?.join(', ')||'Tanpa fokus khusus')}</p>`:
        '<p>Mulai dari tiga pertanyaan singkat. Kamu bisa meninjau dan mengubah jawaban sebelum menyimpan.</p>'}
    ${chosen.length?`<div class="tags">${chosen.map(v=>`<span>${esc(v)}</span>`).join('')}</div>`:''}
    ${prefer.length?`<small><strong>Dicari</strong><br>${esc(prefer.join(', '))}</small>`:''}
    ${avoid.length?`<small><strong>Perhatian</strong><br>${esc(avoid.join(', '))}</small>`:''}
    <div class="stack">${tools('smart-check','Cek daftar bahan','scan-text')}
    ${tools('smart-plan','Susun rutinitas','list-plus')}</div></section>
    <section class="panel"><h2>Cara memilih</h2>
    <p>Rona mencari kategori pilihan atau nama bahan yang dicari, termasuk sinonim di katalog. Produk yang memuat bahan perhatian dipisahkan.</p>
    <small>Urutan mengikuti jumlah nama yang dicari, kesesuaian kategori, kelengkapan sumber merek, lalu abjad. Jenis kulit dan fokus hanya untuk catatan pribadi.</small></section>
    </aside>
    <div class="stack">
    <section class="panel ps-filters">
    <div class="row between"><h2>${active?'Rekomendasi produk':'Jelajahi katalog'}</h2>
    <span class="pill" id="ps-results-count"></span></div>
    <div class="two">
    ${field('Cari produk',`<input type="search" id="ps-search" placeholder="Merek atau produk">`)}
    ${field('Kategori',`<select id="ps-category">${option('','Semua kategori','')}${categories().map(v=>option(v,v)).join('')}</select>`)}
    </div>
    <div class="row ps-tabs"><button class="btn secondary" aria-pressed="true" data-filter="match">${active?'Sesuai pilihan':'Semua produk'}</button>
    ${avoid.length?`<button class="btn secondary" aria-pressed="false" data-filter="attention">${icon('flag',16)} Perhatian (${flags.length})</button>`:''}
    <label class="ps-check"><input type="checkbox" id="ps-full"> Daftar lengkap dari merek</label></div>
    <div class="u-price-filters">
        ${field('Biaya per produk untuk 30 hari',`<select id="ps-cost">
        <option value="any">Semua produk</option><option value="listed">Harga tercatat · termurah dulu</option>
        <option value="within">Dalam batas anggaran</option></select>`)}
        <div><a href="#anggaran" class="link">${icon('wallet',16)} Atur anggaran</a>
        <small>${data.limit?priceText(data.limit)+' / 30 hari':'Batas belum diatur'}</small></div>
    </div>
    <small>${active?'Pencocokan preferensi tidak menjamin keamanan atau manfaat.':'Isi kuis untuk mendapatkan rekomendasi pribadi.'} Periksa kembali formula pada kemasan, terutama data komunitas atau sebagian.</small>
    </section>
    <div class="ps-matches" id="ps-results"></div>
    <button class="btn secondary" id="ps-more">Tampilkan lagi</button>
    </div></div></section>`
    const find=s=>root.querySelector('#ps-'+s)
    let limit=8,marked=false
    function filter(){
        const q=norm(find('search').value),category=find('category').value,full=find('full').checked
        const filterCost=find('cost').value,budget=costs(),pricing=new Map(budget.items.map(i=>[i.id,30*i.price/i.days]))
        for(const row of rows)row.cost=pricing.get(row.product.slug)
        const shown=(marked?flags:rows).filter(r=>(marked||(!r.flagged.length&&r.included))&&(!full||r.scope==='full')&&
            (!category||category===r.product.category)&&norm(r.product.brand+' '+r.product.name).includes(q)&&
            (filterCost==='any'||(r.cost&&(filterCost==='listed'||r.cost<=budget.limit))))
        if(filterCost!=='any')shown.sort((a,b)=>a.cost-b.cost)
        find('results-count').textContent=shown.length.toLocaleString('id-ID')+' produk'
        find('results').innerHTML=shown.slice(0,limit).map(resultCard).join('')||
            (filterCost==='any'?'<div class="ps-note">Tidak ada yang memenuhi filter. Coba ubah kata pencarian atau preferensi kuis.</div>':
            `<div class="ps-note">${filterCost==='within'&&!budget.limit?'Tentukan batas anggaran terlebih dahulu.':'Belum ada produk dengan harga tercatat yang memenuhi filter.'}
            <br><a class="link" href="#anggaran">Atur batas dan harga</a></div>`)
        find('more').hidden=shown.length<=limit
    }
    const reset=()=>{limit=8;filter()}
    find('search').oninput=reset
    find('category').onchange=reset
    find('full').onchange=reset
    find('cost').onchange=reset
    find('results').onclick=async e=>{
        const button=e.target.closest('[data-smart-price]')
        if(!button)return
        try{
            const {pricing}=await import('./shop.js')
            if(button.isConnected)pricing(button.dataset.smartPrice,filter)
        }catch{toast('Formulir harga belum dapat dimuat.')}
    }
    find('more').onclick=()=>{limit+=8;filter()}
    const tabs=root.querySelectorAll('[data-filter]')
    tabs.forEach(button=>button.onclick=()=>{
        marked=button.dataset.filter==='attention'
        tabs.forEach(b=>b.setAttribute('aria-pressed',String(b===button)))
        reset()
    })
    filter()
}

export function smartAction(action,key){
    if(action==='smart-quiz')return quiz()
    if(action==='smart-check')return checker(key)
    if(action==='smart-plan')return builder(key)
}

const sequence=p=>({'Pembersih wajah':0,'Pelembap':2,'Tabir surya':3})[p.category]??1
const steps=['Pembersih','Ikuti petunjuk label','Pelembap','Tabir surya']
const days=[1,2,3,4,5,6,0]
const weekday=['Min','Sen','Sel','Rab','Kam','Jum','Sab']
const times=['07:00','12:00','20:00']
const signalLabel={info:'Informasi',supported:'Didukung',caution:'Perhatian',avoid:'Hindari'}
async function preview(picks,session){
    const shelf=cards()
    const selected=picks.map(p=>p.custom?shelf.find(c=>c.id===p.id):productCard(state.products.find(c=>c.slug===p.id)))
    if(selected.some(c=>!c))throw Error('Produk berubah di tab lain. Buka kembali penyusun rutinitas.')
    const request=selected.map(({entries},i)=>({
        id:'p'+i,sessions:[session],ingredients:[...new Set(entries.filter(v=>v.id).map(v=>v.id))],unknown:entries.filter(v=>!v.id).length
    }))
    const outside=selected.reduce((n,p)=>n+(p.label?.outside?.length||0),0)
    let html=`<h3>Tinjauan sesi ${esc(session)}</h3>${ingredientWatch(selected)}`
    const incomplete=selected.filter(p=>p.label&&p.label.scope!=='full').length
    if(incomplete||outside)html+=`<small>${incomplete} daftar parsial atau belum diverifikasi. ${outside} istilah label di luar katalog dan tidak ikut dalam aturan.</small>`
    if(request.some(c=>!c.ingredients.length||c.ingredients.length+c.unknown>30)){
        return html+'<p>Analisis belum dapat dijalankan. Periksa produk yang tidak memiliki bahan terpetakan atau memiliki lebih dari 30 entri. Kamu tetap bisa menyimpan jadwal pribadi.</p>'
    }
    let result
    try{
        result=await api('/analyze',{cards:request})
        if(!result?.stats||!Array.isArray(result.pairs))throw Error('Respons analisis tidak tersedia.')
    }catch(e){return html+`<p>Analisis tidak tersedia. ${esc(e.message)} Kamu tetap bisa menyimpan jadwal pribadi.</p>`}
    const matched=result.pairs.filter(r=>r.status==='matched'&&r.version)
    html+=`<p>${result.stats.published?`${result.stats.published} aturan terbit · ${matched.length} temuan sesuai kondisi. ${result.pairs.filter(r=>r.status==='uncovered').length} pasangan belum tercakup.`:'Belum ada aturan terbit. Rona hanya meninjau cakupan bahan dan pengulangan.'}</p>`
    if(result.repeats?.length)html+=`<p>Berulang · ${esc(result.repeats.map(x=>x.name).join(', '))}</p>`
    for(const {nameA,nameB,version:v} of matched){
        html+=`<article class="item">
        <strong>${esc(signalLabel[v.signal]||'Informasi')} · ${esc(nameA)} + ${esc(nameB)}</strong>
        <p>${esc(v.finding)}</p><small>Batas penerapan · ${esc(v.limits)}</small>
        <details><summary>Rujukan aturan ${esc(v.ruleId)} versi ${esc(v.number)}</summary>${(v.references||[]).map(reference).join('')}</details></article>`
    }
    if(matched.some(row=>['caution','avoid'].includes(row.version.signal)))html+='<strong>Periksa kembali temuan dan batas penerapan. Ubah pilihan atau sesi sebelum melanjutkan.</strong>'
    return html
}
function builder(initial){
    const favorites=new Set(favoriteIds())
    const pool=allProducts().sort((a,b)=>Number(favorites.has(b.id))-Number(favorites.has(a.id))||Number(b.custom===true)-Number(a.custom===true))
    const picks=pool.filter(p=>p.id===initial)
    const box=dialog('Susun rutinitas',`<form class="stack ps-form ps-builder">
    <small>Pilih 2–5 produk dalam satu sesi. Periksa urutan dan temuan sebelum menambahkan ke jadwal yang sudah ada.</small>
    <div class="two">
    ${field('Sesi',`<select name="session">${sessions.map(s=>option(s,s,'Pagi')).join('')}</select>`)}
    ${field('Mulai pukul',`<input name="at" type="time" required value="${times[0]}">`)}
    </div><fieldset><legend>Ulangi setiap</legend>
    <div class="ps-days">${days.map(n=>`<label><input type="checkbox" name="days" value="${n}" checked><span>${weekday[n]}</span></label>`).join('')}</div></fieldset>
    <div class="two">
    ${field('Cari nama produk atau merek','<input name="query" type="search" autocomplete="off" placeholder="Ketik untuk mencari">')}
    ${field('Filter kategori',`<select name="category">${option('','Semua kategori','')}${categories().map(c=>option(c,c)).join('')}</select>`)}
    </div>
    <div class="ps-picker" id="ps-pick"></div>
    <div class="row between"><h3 id="ps-picked-count"></h3>
    <button type="button" class="link" id="ps-sort">${icon('list-ordered',16)} Urutkan kategori</button></div>
    <div id="ps-picked"></div>
    <small>Acuan umum ${aad('apply-skin-care-certain-order','American Academy of Dermatology')} untuk pembersih, perawatan, lalu pelembap atau tabir surya. Rona menaruh tabir surya terakhir sebagai contoh. Urutan antarproduk perawatan mengikuti pilihanmu. Sesuaikan dengan label dan arahan profesional.</small>
    <label class="ps-check"><input name="remind" type="checkbox"> Ingatkan saat sesi dimulai</label>
    <section class="ps-note" id="ps-preview-rules" hidden></section>
    <span role="alert" class="error"></span>
    <div class="row end"><button type="button" class="btn secondary" data-act="close">Batal</button>
    <button type="submit" class="btn">Tinjau kombinasi</button></div>
    </form>`)
    box.classList.add('wide')
    const form=box.querySelector('form'),el=form.elements
    const lookup=form.querySelector('#ps-pick'),chosen=form.querySelector('#ps-picked')
    const error=form.querySelector('[role=alert]'),review=form.querySelector('#ps-preview-rules'),submit=form.querySelector('[type=submit]')
    let reviewed=false,ticket=0
    function reset(){
        ticket++
        reviewed=false
        review.hidden=true
        error.textContent=''
        submit.disabled=false
        submit.textContent='Tinjau kombinasi'
    }
    function lookupProducts(){
        const query=norm(el.query.value),category=el.category.value
        const results=pool.filter(p=>(!category||category===p.category)&&!picks.includes(p)&&norm(p.name).includes(query))
        const max=30
        lookup.innerHTML=results.slice(0,max).map((p,i)=>`<button type="button" data-add="${i}" class="row">
            <span class="flex">${esc(p.name)}<small>${p.custom?'Produk saya · ':favorites.has(p.id)?'Favorit · ':''}${esc(p.category)}</small></span>${icon('plus',16)}</button>`).join('')
            +(results.length>max?'<small>30 pilihan pertama. Perjelas pencarian untuk melihat produk lain.</small>':results.length?'':'<small>Tidak ada produk yang cocok.</small>')
        lookup.onclick=e=>{
            const b=e.target.closest('[data-add]')
            if(!b)return
            if(picks.length>=5){error.textContent='Pilih hingga lima produk.';error.scrollIntoView({block:'nearest'});return}
            picks.push(results[Number(b.dataset.add)])
            picks.sort((a,b)=>sequence(a)-sequence(b))
            el.query.value=''
            draw()
        }
    }
    function draw(){
        reset()
        lookupProducts()
        form.querySelector('#ps-picked-count').textContent=`Urutan produk · ${picks.length} dari 5`
        const control=(label,symbol,i,move)=>`<button type="button" class="square" title="${label}" aria-label="${label}" data-i="${i}" data-move="${move}">${icon(symbol,17)}</button>`
        chosen.innerHTML=picks.map((p,i)=>`<div class="item row">
            <span class="pill">${i+1}</span><div class="flex"><strong>${esc(p.name)}</strong>
            <small>${esc(p.category)} · ${steps[sequence(p)]}</small></div>
            <div class="ps-actions">${i?control('Naikkan','arrow-up',i,-1):''}
            ${i<picks.length-1?control('Turunkan','arrow-down',i,1):''}
            ${control('Keluarkan','x',i,0)}</div></div>`).join('')||'<small>Pilih produk dari daftar di atas.</small>'
    }
    chosen.onclick=e=>{
        const b=e.target.closest('[data-move]')
        if(!b)return
        const i=Number(b.dataset.i),move=Number(b.dataset.move)
        if(move)[picks[i],picks[i+move]]=[picks[i+move],picks[i]]
        else picks.splice(i,1)
        draw()
    }
    form.querySelector('#ps-sort').onclick=()=>{picks.sort((a,b)=>sequence(a)-sequence(b));draw()}
    el.query.oninput=el.category.onchange=lookupProducts
    el.query.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()}
    form.onchange=e=>{
        if(e.target===el.session)el.at.value=times[sessions.indexOf(el.session.value)]
        if(e.target!==el.query&&e.target!==el.category&&e.target!==el.remind&&e.target.name!=='accept')reset()
    }
    form.onsubmit=async e=>{
        e.preventDefault()
        const data=new FormData(form),days=data.getAll('days').map(Number),session=el.session.value
        const r=activities()
        try{
            error.textContent=''
            if(picks.length<2)throw Error('Pilih minimal dua produk berbeda.')
            if(!days.length)throw Error('Pilih hari untuk jadwal ini.')
            const conflict=r.plan.find(v=>v.session===session&&days.some(d=>v.days.includes(d))&&picks.some(p=>p.id===v.item))
            if(conflict)throw Error('Salah satu produk sudah dijadwalkan di sesi dan hari yang sama. Ubah pilihan atau hari.')
            if(!reviewed){
                const current=++ticket
                submit.disabled=true
                submit.textContent='Meninjau…'
                const html=await preview(picks,session)
                if(!form.isConnected||current!==ticket)return
                review.innerHTML=html+`<p>Hanya produk yang baru dipilih yang dibandingkan. Tidak adanya temuan tidak menjamin keamanan. Periksa jadwal lengkap dari halaman Rutinitas.</p>
                    <label class="ps-check"><input type="checkbox" name="accept" required> Saya sudah meninjau pilihan, urutan, dan batas analisis.</label>`
                review.hidden=false
                reviewed=true
                submit.textContent='Tambahkan ke jadwal'
                submit.disabled=false
                review.scrollIntoView({block:'start'})
                return
            }
            if(!data.has('accept'))throw Error('Tinjau pilihanmu sebelum menyimpan.')
            r.plan.push(...picks.map(p=>({id:crypto.randomUUID(),item:p.id,session,days,at:data.get('at'),remind:data.has('remind'),notes:''})))
            save('routine',r)
            close()
            if(location.hash==='#rutinitas')(await import('./personal-routine.js')).routineAction('day',today())
            else location.hash='rutinitas'
            toast('Urutan tersimpan. Buka tanggal yang dipilih untuk melihat jadwal.')
        }catch(err){error.textContent=err.message;submit.disabled=false;error.scrollIntoView({block:'nearest'})}
    }
    draw()
}

