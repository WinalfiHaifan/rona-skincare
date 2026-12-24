import {$,root,esc,icon,state,api,toast,close,dialog,confirmAction,reference,date} from './ui.js'
import {mapTerms,parseLabel,norm} from './mapping.js'
import {exportFile,readFile,download} from './catalog-xlsx.js'

const button=(id,text,ico='',primary=false)=>`<button type="button" id="${id}" class="btn ${primary?'':'secondary'}">${icon(ico)}${text}</button>`
const input=(key,label,p,optional=false)=>`<label class="field">${label}<input name="${key}" value="${esc(p[key])}" ${optional?'':'required'}></label>`
const json=backup=>download(new Blob([JSON.stringify(backup)],{type:'application/json'}),'Rona-produk-'+new Date().toISOString().slice(0,10)+'.json')
function inventory(){
    const outside=new Map(),pairs=new Map(),core=state.products.slice(0,state.coreCount)
    const sources=core.map(p=>({p,ids:mapTerms(p.ingredients).entries}))
    for(const product of state.products){
        const seen=new Set()
        for(const name of mapTerms(product.ingredients).outside){
            const key=norm(name)
            if(seen.has(key))continue
            seen.add(key)
            const row=outside.get(key)||{name,n:0,p:product}
            row.n++
            outside.set(key,row)
        }
    }
    for(const [index,first] of sources.entries())for(const second of sources.slice(index+1)){
        const seen=new Set()
        for(const a of first.ids)for(const b of second.ids){
            if(a.id===b.id)continue
            const key=[a.id,b.id].sort((x,y)=>x-y).join('-')
            if(seen.has(key))continue
            seen.add(key)
            const row=pairs.get(key)||{a,b,n:0,left:first.p,right:second.p}
            row.n++
            pairs.set(key,row)
        }
    }
    const byCount=rows=>[...rows.values()].sort((a,b)=>b.n-a.n)
    return {unknown:byCount(outside),queue:byCount(pairs)}
}
async function photo(file){
    if(!file)return undefined
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>8*1024**2)throw new Error('Gunakan JPG, PNG atau WebP maksimal 8 MB.')
    const bitmap=await createImageBitmap(file)
    const canvas=document.createElement('canvas')
    const ratio=Math.min(1,500/Math.max(bitmap.width,bitmap.height))
    canvas.width=Math.max(1,Math.round(bitmap.width*ratio))
    canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
    bitmap.close()
    return canvas.toDataURL('image/jpeg',.78)
}
function editor(p,save){
    const box=dialog(p.slug?'Edit produk lokal':'Tambah produk lokal',`<form id="product-editor" class="stack">
        <div class="two">${input('brand','Merek',p)}${input('name','Nama produk',p)}${input('category','Kategori',p)}${input('market','Pasar',p)}${input('size','Ukuran (opsional)',p,true)}${input('barcode','Barcode (opsional)',p,true)}</div>
        <label class="field">Cakupan<select name="scope"><option value="full">Daftar lengkap</option><option value="highlights" ${p.scope==='highlights'?'selected':''}>Bahan pilihan</option></select></label>
        <label class="field">Komposisi<textarea rows="4" name="ingredients" required>${esc(p.ingredients?.join('\n'))}</textarea></label>
        ${input('url','Tautan sumber HTTPS',p)}${input('sourceSection','Bagian sumber',p)}
        <label class="field">Foto produk (opsional)<input id="product-photo" type="file" accept="image/png,image/jpeg,image/webp"></label>
        ${p.image?'<label><input type="checkbox" name="clear"> Hapus foto lama</label>':''}
        <small>Unggah foto produk yang diizinkan untuk ditampilkan kepada pengunjung. Periksa label sebelum menyimpan.</small>
        <div role="alert" class="error"></div><button class="btn" type="submit">Simpan produk lokal</button></form>`)
    $('#product-editor').onsubmit=async e=>{
        e.preventDefault()
        const f=e.target,submit=$('[type=submit]',f)
        submit.disabled=true
        try{
            const obj=Object.fromEntries(new FormData(f))
            const product={...obj,slug:p.slug||'',ingredients:parseLabel(obj.ingredients),photo:obj.clear?'':await photo($('#product-photo').files[0])}
            await save('product',{product})
        }catch(error){$('.error',box).textContent=error.message}
        finally{submit.disabled=false}
    }
}
function preview(rows,backup,save){
    const box=dialog(backup?'Pulihkan katalog lokal':'Tinjau impor Excel',`<p>${rows.length} produk · ${backup?'Seluruh produk lokal dan foto akan diganti. Cadangan sebelum perubahan akan diunduh. Produk acuan, akun, serta aturan tetap.':'Kode kosong menambahkan produk. Kode lokal memperbarui data yang sama. Semua baris harus valid.'}</p>
        ${rows.slice(0,8).map(p=>`<div class="item">${esc(p.brand)} · ${esc(p.name)}<small>${esc(p.ingredients?.length)} bahan</small></div>`).join('')}
        ${rows.length>8?'<small>Dan '+(rows.length-8)+' produk lainnya.</small>':''}
        ${backup?'<label class="field">Ketik PULIHKAN untuk melanjutkan<input id="restore-confirm"></label>':''}
        <p class="error" role="alert"></p>${button('accept-import',backup?'Pulihkan':'Impor semua','check',true)}`)
    $('#accept-import').onclick=async e=>{
        const b=e.target.closest('button')
        b.disabled=true
        try{
            if(backup){
                if($('#restore-confirm').value!=='PULIHKAN')throw new Error('Ketik PULIHKAN persis seperti contoh.')
                json(await api('/admin/backup'))
                await save('restore',{products:rows,format:backup.format,confirm:'PULIHKAN'})
            }else await save('import',{products:rows})
        }catch(error){$('.error',box).textContent=error.message}
        finally{b.disabled=false}
    }
}
const source=p=>`<a href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.brand+' '+p.name)} ${icon('external-link',14)}</a>`
export async function manageProducts(refresh){
    root.innerHTML='<p role="status">Memuat katalog dan riwayat…</p>'
    await refresh()
    const [{revision,evaluations,events},staff]=await Promise.all([api('/admin/summary'),api('/staff')])
    if(location.hash!=='#kelola')return
    const locals=state.products.filter(p=>p.local)
    const {unknown,queue}=inventory()
    const refs=new Map()
    for(const r of [...staff.ingredients.map(i=>i.source),...staff.versions.flatMap(v=>v.references)])refs.set(r.doi||r.url||r.title,r)
    const mean=k=>evaluations.length?(evaluations.reduce((n,r)=>n+Number(r[k]),0)/evaluations.length).toLocaleString('id-ID',{maximumFractionDigits:2}):'—'
    root.innerHTML=`<div class="page-title row between"><div><a href="#staf" class="link">${icon('arrow-left')} Aturan dan bahan</a><h1>Produk & statistik</h1><p>Kelola data lokal dan tinjau cakupan katalog.</p></div>${button('create-product','Tambah produk','plus',true)}</div>
    <div id="admin-local" class="stack"><div class="metrics">${[[state.products.length,'Produk'],[new Set(state.products.map(p=>norm(p.brand))).size,'Merek berdasarkan nama'],[unknown.length,'Istilah di luar analisis'],[state.publishedCount,'Aturan terbit']].map(([n,t])=>`<div><b>${n.toLocaleString('id-ID')}</b>${t}</div>`).join('')}</div>
    <section class="panel"><h2>Katalog lokal · ${locals.length}</h2>
        <p>Data acuan TA dan komunitas dipertahankan sesuai sumber. Ekspor Excel juga menyediakan templat impor. Cadangan JSON memuat produk lokal beserta foto.</p>
        <div class="row">${button('xlsx','Ekspor Excel','file-spreadsheet')}>IMPORT<${button('backup','Cadangkan','download')}>RESTORE<</div>
        <input id="xlsx-file" type="file" accept=".xlsx" hidden><input id="backup-file" type="file" accept=".json" hidden>
        <div role="alert" id="admin-error" class="error"></div>
        <div class="tools"><label class="search">${icon('search')}<input id="find-local" type="search" placeholder="Cari produk lokal…" aria-label="Cari produk lokal"></label></div>
        <div id="local-items"></div>
    </section>
    <section class="panel"><h2>Prioritas penelaahan</h2><p>Daftar berikut dihitung dari label katalog, tanpa merekam riwayat pencarian pengunjung.</p>
    <details id="queue"><summary>${queue.length} kombinasi bahan untuk ditelaah</summary>
        <p>Diurutkan menurut jumlah pasangan produk acuan yang memuat kedua bahan pada produk berbeda. Dua tautan contoh menunjukkan asal data. Frekuensi tidak membuktikan interaksi. Telusuri literatur dan tinjau batas formulasi sebelum membuat aturan.</p><div id="queue-list"></div></details>
    <details><summary>${unknown.length} istilah belum terpetakan</summary>
        <p>Diurutkan berdasarkan jumlah produk dengan ejaan tersebut. Tinjau rujukan identitas sebelum memperbarui sinonim.</p>
        <label class="field">Cari istilah<input type="search" id="find-gap"></label><div id="gap-list"></div></details>
    <details><summary>Literatur awal untuk penelaah</summary><p>Ketiga publikasi ini meneliti formulasi tertentu. Temuannya tidak dapat langsung dipakai untuk menilai penggunaan dua produk terpisah. Periksa artikel, kadar, metode dan populasi sebelum mengusulkan aturan.</p>
    <div class="item"><a href="https://pubmed.ncbi.nlm.nih.gov/19845667/" target="_blank" rel="noopener noreferrer">Niacinamide dan N-acetyl glucosamine · PMID 19845667</a><small>Kimball dkk. (2010) membandingkan formulasi pelembap dalam uji terkontrol pada perempuan usia 40–60 tahun.</small></div>
    <div class="item"><a href="https://pubmed.ncbi.nlm.nih.gov/16185284/" target="_blank" rel="noopener noreferrer">Ascorbic Acid, Tocopherol dan Ferulic Acid · PMID 16185284</a><small>Lin dkk. (2005) meneliti stabilitas satu larutan tiga bahan dan respons pada model hewan. Batas bukti tersebut harus dipertahankan.</small></div>
    <div class="item"><a href="https://pubmed.ncbi.nlm.nih.gov/31141852/" target="_blank" rel="noopener noreferrer">Tranexamic Acid, Kojic Acid dan Niacinamide · PMID 31141852</a><small>Penelitian selama 12 minggu menggunakan satu serum tiga bahan. Efek pasangan secara tersendiri tidak diuji melalui rancangan tersebut.</small></div></details>
    <details><summary>${refs.size} sumber bahan dan aturan</summary><p>Kelola rujukan di formulir bahan atau buat versi aturan baru di ruang staf.</p>${[...refs.values()].map(reference).join('')}</details></section>
    <section class="panel"><div class="row between"><h2>Evaluasi pengguna</h2>${button('export-eval','Ekspor evaluasi','download')}</div>
        <p>${evaluations.length} kiriman · Rata-rata SUS adaptasi ${mean('score')} · Rata-rata tugas berhasil ${mean('accepted')} dari 5</p>
        <small>${evaluations.length?'Satu kiriman per sesi peramban. Verifikasi prosedur dan partisipan sebelum mengolah hasil penelitian.':'Belum ada respons. Tanpa data, skor tidak dihitung.'}</small></section>
    <section class="panel"><h2>Aktivitas produk terbaru</h2>${events.map(e=>`<div class="item">${esc(e.change_note)}<small>${esc(e.name)} · ${date(e.logged_at)}</small></div>`).join('')||'<small>Belum ada perubahan.</small>'}</section></div>`.replace('>IMPORT<',button('import','Impor Excel','upload')).replace('>RESTORE<',button('restore','Pulihkan','history'))
    async function save(action,data){
        const result=await api('/admin/'+action,{...data,revision})
        close();toast(result.message)
        if(location.hash==='#kelola')await manageProducts(refresh)
    }
    function guard(callback){
        return async e=>{
            const msg=$('#admin-error')
            msg.textContent=''
            try{await callback(e)}
            catch(err){msg.textContent=err.message;msg.scrollIntoView({block:'nearest'})}
        }
    }
    $('#create-product').onclick=()=>editor({},save)
    $('#xlsx').onclick=guard(()=>exportFile(locals))
    $('#export-eval').onclick=guard(()=>exportFile([],evaluations))
    $('#backup').onclick=guard(async()=>json(await api('/admin/backup')))
    for(const [b,input] of [['import','xlsx-file'],['restore','backup-file']]){
        $('#'+b).onclick=()=>$('#'+input).click()
        $('#'+input).onchange=guard(async e=>{
            const file=e.target.files[0]
            e.target.value=''
            if(!file)return
            if(b==='import')return preview(await readFile(file),null,save)
            if(file.size>4194304)throw new Error('Cadangan terlalu besar.')
            const backup=JSON.parse(await file.text())
            if(backup.format!=='rona.products.2'||!Array.isArray(backup.products))throw new Error('Cadangan tidak sesuai.')
            preview(backup.products,backup,save)
        })
    }
    function paged(id,items,row,input){
        const box=$(id)
        let size=50
        function render(){
            const q=input?norm($(input).value):''
            const rows=items.filter(p=>!q||norm([p.name,p.brand,p.barcode].join(' ')).includes(q))
            box.innerHTML=rows.slice(0,size).map(row).join('')||'<small>Belum ada data yang sesuai.</small>'
            if(rows.length>size){
                const next=document.createElement('button')
                next.className='link';next.textContent='Muat 50 lagi'
                next.onclick=()=>{size+=50;render()}
                box.append(next)
            }
        }
        if(input)$(input).oninput=()=>{size=50;render()}
        render()
    }
    paged('#local-items',locals,p=>`<div class="item adminrow"><div><strong>${esc(p.brand)} · ${esc(p.name)}</strong><small>${esc(p.category)} · ${p.ingredients.length} bahan · ${esc(p.size)} · ${esc(p.barcode)}</small></div>
        <div class="row"><button class="link" data-edit="${p.slug}">Edit</button><button class="link" data-delete="${p.slug}">Hapus</button></div></div>`,'#find-local')
    paged('#gap-list',unknown,x=>`<div class="item"><strong>${esc(x.name)}</strong> · ${x.n} produk<small>${source(x.p)}</small></div>`,'#find-gap')
    paged('#queue-list',queue,(x,i)=>`<div class="item"><b>${i+1}. ${esc(x.a.name)} × ${esc(x.b.name)}</b> · ${x.n} pasangan produk<small>${source(x.left)} + ${source(x.right)}</small><div class="row"><a class="link" href="https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(x.a.name+' AND '+x.b.name+' AND topical')}" rel="noopener noreferrer" target="_blank">Cari di PubMed</a><a class="link" href="#staf/${x.a.id}-${x.b.id}">Siapkan draf</a></div></div>`)
    $('#local-items').onclick=e=>{
        const {edit,delete:remove}=e.target.dataset
        const p=locals.find(i=>i.slug===(edit||remove))
        if(!p)return
        if(edit)editor(p,save)
        else confirmAction('Hapus produk lokal?',p.brand+' '+p.name+' akan dihapus dari katalog.','Hapus',guard(()=>save('delete',{slug:p.slug})))
    }
}
