import {$,root,state,icon,esc,toast,sessions,read,persist} from './ui.js'
import {labelText,recognizeLabel,ocrLibrary,openScanner} from './scan.js'
import {mapTerms,parseLabel,productCard} from './mapping.js'
import {analyze} from './results.js'
import {loadShelf,shelf} from './products.js'

const assets=new URL('./scanner/',import.meta.url).href
let rows=[],running=false,cancel,serial=0
export async function recognizeFiles(files,didRead,progress,signal,preview){
    const library=await ocrLibrary()
    if(signal.aborted)return
    let worker
    let index=0,pass=0
    const stop=()=>worker?.terminate()
    signal.addEventListener('abort',stop,{once:true})
    try{
        worker=await library.createWorker('eng+ind',1,{workerPath:assets+'worker.min.js',workerBlobURL:false,corePath:assets,langPath:assets.slice(0,-1),cacheMethod:'none',errorHandler:()=>{},logger:m=>{if(m.status==='recognizing text'&&!signal.aborted)progress(index,(pass+m.progress)/2)}})
        if(signal.aborted)return
        for(;index<files.length;index++){
            if(signal.aborted)break
            const file=files[index]
            let image
            try{
                if(!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>12*1024**2)throw Error('Gunakan JPEG, PNG atau WebP hingga 12 MB.')
                image=await createImageBitmap(file)
                if(signal.aborted)break
                const scale=Math.min(1,2450/Math.max(image.width,image.height))
                const canvas=document.createElement('canvas')
                canvas.width=Math.round(image.width*scale);canvas.height=Math.round(image.height*scale)
                canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
                image.close();image=null
                if(preview)preview.replaceChildren(canvas)
                const data=await recognizeLabel(worker,canvas,n=>{pass=n},()=>signal.aborted)
                if(signal.aborted)break
                const text=labelText(data.text)
                if(text.length>12000)throw Error('Teks terlalu panjang. Potong area komposisi atau ketik secara manual.')
                progress(index,1)
                didRead(index,text,data.confidence,null,data.alternative?.length<=12000?data.alternative:'')
            }catch(e){if(!signal.aborted)didRead(index,'',null,e.message)}
            finally{image?.close()}
        }
    }finally{signal.removeEventListener('abort',stop);stop()}
}
const empty=()=>({name:'',category:'Lainnya',text:'',sessions:[],source:'Transkripsi label pengguna',id:crypto.randomUUID()})
function setScan(text,code,p){
    if(rows.length>=5)return toast('Batas lima kartu sudah tercapai.')
    const row=empty()
    Object.assign(row,{text,barcode:code})
    if(p)Object.assign(row,{name:p.brand+' '+p.name,text:p.ingredients.join('\n'),category:p.category,source:p.url,barcode:p.barcode,p})
    rows.push(row)
    render()
}
function info(row){
    const terms=parseLabel(row.text)
    const {entries,outside}=mapTerms(terms)
    return `<div class="tags">${entries.map(v=>`<span>${esc(v.name)}</span>`).join('')}</div><small>${entries.length} terpetakan · ${outside.length} istilah lain · ${terms.length} pada label</small>`
}
function render(){
    if(!$('#scan-rows'))return
    $('#scan-rows').innerHTML=rows.map((r,i)=>`<section class="panel stack">
        <div class="row between"><strong>Produk ${i+1}</strong><button class="square" data-drop="${i}" aria-label="Keluarkan produk ${i+1}">${icon('trash-2')}</button></div>
        ${r.problem?`<small class="error">${esc(r.problem)}</small>`:''}
        <label class="field">Nama produk<input data-n="${i}" value="${esc(r.name)}" maxlength="260" placeholder="Sesuai kemasan"></label>
        <label class="field">Teks komposisi<textarea rows="5" maxlength="12000" data-t="${i}">${esc(r.text)}</textarea></label>
        ${r.alternative?`<details class="batch-other"><summary>Bandingkan bacaan lain</summary><p>${esc(r.alternative)}</p><button class="link" data-swap="${i}">Pakai bacaan ini</button></details>`:''}
        <div id="map-${i}">${info(r)}</div>
        <div class="row session-options">${sessions.map(s=>`<label><input data-s="${i}" type="checkbox" value="${s}" ${r.sessions.includes(s)?'checked':''}>${s}</label>`).join('')}</div>
        <label class="reviewed"><input data-r="${i}" type="checkbox" ${r.checked?'checked':''}> Saya sudah mencocokkan teks dengan kemasan.</label></section>`).join('')||`<div class="panel v3-empty"><h2>Siapkan dua hingga lima label</h2><p>Ambil satu foto per produk. Potong gambar hingga hanya bagian komposisi yang terlihat dan gunakan pencahayaan merata.</p></div>`
    $('#batch-count').textContent=rows.length+' / 5 produk'
    document.querySelectorAll('[data-batch-add]').forEach(b=>b.disabled=rows.length>=5||running)
    $('#batch-go').disabled=$('#batch-save').disabled=rows.length<2||running
    $('#batch-error').textContent=''
}
function exitScan(){
    cancel?.abort()
    serial++;running=false
    if(!location.hash.startsWith('#pindai'))rows=[]
}
export function multi(){
    root.innerHTML=`<div class="page-title"><a href="#analisis">Beranda</a><h1>Pindai beberapa produk</h1><p>Pilih beberapa foto sekaligus, gunakan kamera satu per satu, atau tempel teks. Foto tetap di perangkat ini.</p></div>
    <div class="stack"><section class="panel v3-batch"><div class="row">
    <button class="btn" id="batch-file" data-batch-add>${icon('images')} Pilih foto label</button><input hidden type="file" id="batch-files" multiple accept="image/jpeg,image/png,image/webp">
    <button class="btn secondary" id="batch-camera" data-batch-add>${icon('camera')} Kamera / kode</button>
    <button class="btn secondary" id="batch-manual" data-batch-add>${icon('plus')} Ketik manual</button>
    <button class="link" id="batch-stop" hidden>Hentikan pemindaian</button></div>
    <div id="batch-process" hidden><div class="batch-meter" aria-hidden="true"></div><progress class="batch-progress" aria-label="Kemajuan pemindaian label" max="1" value="0"></progress></div>
    <div id="batch-status" role="status"></div></section>
    <div class="two" id="scan-rows"></div>
    <div class="panel"><div class="row between"><b id="batch-count"></b><div class="row">
        <button class="btn secondary" id="batch-save">Simpan ke produk saya</button><button class="btn" id="batch-go">${icon('sparkles')} Analisis kombinasi</button>
    </div></div><div role="alert" class="error" id="batch-error"></div></div>
    <p class="muted">Teks sementara dihapus saat meninggalkan halaman. Arsip hasil bisa disimpan setelah analisis. Nama di luar katalog tetap ditampilkan di komposisi.</p></div>`
    const area=$('#scan-rows'),status=$('#batch-status')
    const process=$('#batch-process'),preview=$('.batch-meter'),bar=$('.batch-progress')
    function clearProgress(){process.hidden=true;preview.replaceChildren();bar.value=0}
    window.addEventListener('hashchange',exitScan,{once:true})
    $('#batch-manual').onclick=()=>setScan('')
    $('#batch-camera').onclick=()=>openScanner({onLabel:(s,b)=>setScan(s,b),onProduct:p=>setScan('',p.barcode,p)})
    $('#batch-file').onclick=()=>$('#batch-files').click()
    $('#batch-files').onchange=async e=>{
        const files=Array.from(e.target.files)
        e.target.value=''
        if(!files.length)return
        if(files.length+rows.length>5){$('#batch-error').textContent='Pilih maksimal '+(5-rows.length)+' foto lagi.';return}
        const s=++serial
        running=true
        const controller=cancel=new AbortController()
        $('#batch-stop').hidden=false
        process.hidden=false
        render();area.inert=true
        status.textContent='Menyiapkan pembaca teks lokal…'
        const timer=setTimeout(()=>{if(s===serial)$('#batch-stop')?.click()},180000)
        try{
            await recognizeFiles(files,(i,text,confidence,error,alternative)=>{
                if(s!==serial)return
                rows.push({...empty(),text,alternative,problem:error||(!text?'Belum ada teks yang terbaca. Ketik manual.':'')})
                render()
            },(i,v)=>{if(s===serial){bar.value=(i+v)/files.length;status.textContent=`Membaca label ${i+1} dari ${files.length} · ${Math.round(v*100)}%`}},controller.signal,preview)
            if(s===serial)status.textContent='Periksa nama dan komposisi setiap produk sebelum melanjutkan.'
        }catch{if(s===serial)status.textContent='Pemindai belum siap. Coba foto lain atau tempel teks.'}
        finally{clearTimeout(timer);if(s===serial){clearProgress();running=false;$('#batch-stop').hidden=true;area.inert=false;render()}}
    }
    $('#batch-stop').onclick=()=>{exitScan();clearProgress();area.inert=false;$('#batch-stop').hidden=true;status.textContent='Pemindaian dihentikan.';render()}
    area.onclick=e=>{
        const b=e.target.closest('[data-drop]')
        if(b){rows.splice(Number(b.dataset.drop),1);render()}
        const swap=e.target.closest('[data-swap]')
        if(swap){
            const r=rows[Number(swap.dataset.swap)]
            const old=r.text
            r.text=r.alternative;r.alternative=old;r.checked=false
            render()
        }
    }
    area.oninput=e=>{
        const t=e.target,{n,s,r,t:i}=t.dataset
        if(n!=null)rows[n].name=t.value
        if(i!=null){
            const row=rows[i];row.text=t.value;row.checked=false;row.p=null
            $('[data-r="'+i+'"]').checked=false
            $('#map-'+i).innerHTML=info(row)
        }
        if(s!=null)rows[s].sessions=sessions.filter(x=>x===t.value?t.checked:rows[s].sessions.includes(x))
        if(r!=null)rows[r].checked=t.checked
    }
    async function submit(save){
        const msg=$('#batch-error')
        try{
            const cards=rows.map((r,i)=>{
                const terms=parseLabel(r.text),{entries,outside}=mapTerms(terms)
                if(!r.name.trim()||!r.checked||!terms.length||terms.length>300||terms.some(x=>x.length>300))throw Error(`Produk ${i+1} perlu nama, 1–300 istilah, dan konfirmasi label.`)
                if(!entries.length||entries.length>30)throw Error(`Produk ${i+1} memerlukan 1–30 bahan terpetakan. Periksa ejaan.`)
                return {id:r.id,name:r.name.trim(),category:r.category,sessions:r.sessions,barcode:r.barcode,source:r.source,entries,label:r.p?productCard(r.p).label:{scope:'user',ingredients:terms,outside}}
            })
            if(save){
                if(!persist('cards',[...cards,...read('cards',[])]))return
                loadShelf(false);shelf.selected=cards.map(c=>c.id)
                location.hash='analisis'
            }else await analyze(false,cards,'pindai')
        }catch(e){msg.textContent=e.message}
    }
    $('#batch-save').onclick=()=>submit(true)
    $('#batch-go').onclick=()=>submit(false)
    render()
}
