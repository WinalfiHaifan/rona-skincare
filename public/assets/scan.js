import {icon,esc,state} from './ui.js'
import {parseLabel,mapTerms,norm} from './mapping.js'

const assets=new URL('./scanner/',import.meta.url).href
const MAX_TERMS=300, MAX_TEXT=12000
let tesseract,active

// Lazy, same-origin script. The WASM core and both dictionaries are local too.
export function ocrLibrary(){
    if(!tesseract)tesseract=new Promise((resolve,reject)=>{
        const script=document.createElement('script')
        script.src=assets+'tesseract.min.js'
        script.onload=()=>resolve(window.Tesseract)
        script.onerror=()=>{tesseract=null;script.remove();reject(new Error('OCR unavailable'))}
        document.head.append(script)
    })
    return tesseract
}

// OCR wraps names at the edge of the photo. Join only soft line breaks.
// Lists with one ingredient per line and no delimiters retain their line breaks.
export function labelText(raw){
    const text=raw.replace(/\r\n?/g,'\n').replace(/\u00ad/g,'').trim()
        .replace(/^(ingredients?|komposisi|kandungan|daftar bahan)\b\s*[:：.-]?\s*/i,'')
    if(!/[,;•]/.test(text))return text
    return text.replace(/-\s*\n\s*/g,'-').replace(/\s*\n\s*/g,' ')
}

function distance(a,b){
    let previous=Array.from({length:b.length+1},(_,i)=>i)
    for(let i=1;i<=a.length;i++){
        const row=[i]
        for(let j=1;j<=b.length;j++)row.push(Math.min(row[j-1]+1,previous[j]+1,previous[j-1]+Number(a[i-1]!==b[j-1])))
        previous=row
    }
    return previous[b.length]
}

// Suggestions never change the exact mapping. Only a deliberate user selection changes the text.
export function suggestions(word,catalog=state.ingredients){
    const key=norm(word)
    if(key.length<5||key.length>70)return []
    const tolerance=key.length>=10?2:1
    const options=[]
    for(const item of catalog){
        let best=tolerance+1
        for(const term of [item.name,...item.aliases]){
            const candidate=norm(term)
            if(Math.abs(candidate.length-key.length)>tolerance)continue
            const d=distance(candidate,key)
            if(!d)return []
            best=Math.min(best,d)
        }
        if(best<=tolerance)options.push({name:item.name,distance:best})
    }
    return options.sort((a,b)=>a.distance-b.distance||a.name.localeCompare(b.name)).slice(0,3)
}

// Preserve zeros. Only canonical UPC/EAN/GTIN widths may be padded to 14 digits.
export function barcodeKey(value){
    const text=String(value??'').trim()
    if(/^https?:\/\//i.test(text)){
        try{
            const url=new URL(text)
            return url.pathname.match(/\/01\/(\d{14})(?:\/|$)/)?.[1]||''
        }catch{return ''}
    }
    const gs1=text.match(/^\(01\)(\d{14})(?:\(|$)/)
    if(gs1)return gs1[1]
    const digits=text.replace(/[ -]/g,'')
    return /^\d{8,14}$/.test(digits)?digits:''
}
export function findCodes(text,products=state.products||[]){
    const code=barcodeKey(text)
    const gtin=v=>[8,12,13,14].includes(v.length)?v.padStart(14,'0'):v
    return products.filter(product=>{
        if(code&&product.barcode&&gtin(barcodeKey(product.barcode))===gtin(code))return true
        // A QR URL is data, never a request. Only an exact official source can match.
        return /^https:\/\//i.test(text)&&product.url===text
    })
}

function imageCanvas(image,max=2450){
    const w=image.videoWidth||image.width,h=image.videoHeight||image.height
    if(!w||!h)throw new Error('empty')
    const scale=Math.min(1,max/Math.max(w,h))
    const canvas=document.createElement('canvas')
    canvas.width=Math.max(1,Math.round(w*scale))
    canvas.height=Math.max(1,Math.round(h*scale))
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    ctx.fillStyle='white'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(image,0,0,canvas.width,canvas.height)
    return canvas
}

export function forOCR(canvas){
    const out=document.createElement('canvas')
    const scale=Math.min(2,Math.max(1,1500/Math.max(canvas.width,canvas.height)))
    out.width=Math.round(canvas.width*scale)+36
    out.height=Math.round(canvas.height*scale)+36
    const context=out.getContext('2d')
    context.fillStyle='white'
    context.fillRect(0,0,out.width,out.height)
    context.filter='grayscale(1) contrast(1.28)'
    context.drawImage(canvas,18,18,out.width-36,out.height-36)
    return out
}

// Normalize against local illumination, preserving the unprocessed preview for verification.
// A summed-area table keeps the cost linear even on a high-resolution phone camera.
export function localContrast(canvas){
    const out=document.createElement('canvas')
    const scale=Math.min(4,1800/Math.max(canvas.width,canvas.height))
    const w=Math.max(1,Math.round(canvas.width*scale)),h=Math.max(1,Math.round(canvas.height*scale))
    out.width=w+36;out.height=h+36
    const ctx=out.getContext('2d',{willReadFrequently:true})
    ctx.fillStyle='white';ctx.fillRect(0,0,out.width,out.height)
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(canvas,18,18,w,h)
    const frame=ctx.getImageData(18,18,w,h),pixels=frame.data
    const stride=w+1,sum=new Uint32Array(stride*(h+1))
    for(let y=0,i=0;y<h;y++){
        let s=0
        for(let x=0;x<w;x++,i+=4){
            const grey=(pixels[i]*77+pixels[i+1]*150+pixels[i+2]*29)>>8
            pixels[i]=grey
            s+=grey
            sum[(y+1)*stride+x+1]=s+sum[y*stride+x+1]
        }
    }
    const r=Math.min(44,Math.max(12,Math.round(Math.max(w,h)/49)))
    for(let y=0,i=0;y<h;y++){
        const top=Math.max(0,y-r),bottom=Math.min(h,y+r+1)
        for(let x=0;x<w;x++,i+=4){
            const a=Math.max(0,x-r),b=Math.min(w,x+r+1)
            const mean=(sum[bottom*stride+b]-sum[top*stride+b]-sum[bottom*stride+a]+sum[top*stride+a])/((b-a)*(bottom-top))
            const value=232+4.2*(pixels[i]-mean)
            pixels[i+2]=pixels[i+1]=pixels[i]=value
        }
    }
    ctx.putImageData(frame,18,18)
    return out
}

// Select one intact transcription. No strings from the dictionary are pasted into OCR output.
function textScore(data){
    const words=new Set((data.text.toLowerCase().match(/[a-z]{4,}/g)||[]))
    const known=new Set(state.ingredients.flatMap(it=>[it.name,...it.aliases]).join(' ').toLowerCase().match(/[a-z]{4,}/g)||[])
    const matches=[...words].filter(w=>known.has(w)).length
    return Math.min(words.size,45)*.25+Math.min(matches,18)*5+(data.confidence||0)*.34
}

export async function recognizeLabel(worker,canvas,progress=()=>{},cancelled=()=>false){
    await worker.setParameters({tessedit_pageseg_mode:'6'})
    progress(0)
    const normal=(await worker.recognize(forOCR(canvas))).data
    if(cancelled()||normal.confidence>=93&&normal.text.trim().length>30)return normal
    progress(1)
    let local
    try{local=(await worker.recognize(localContrast(canvas))).data}
    catch(error){if(cancelled()||!normal.text.trim())throw error;return normal}
    const [best,other]=textScore(local)>textScore(normal)?[local,normal]:[normal,local]
    const second=labelText(other.text)
    return {...best,alternative:second!==labelText(best.text)?second:''}
}

const control=(id,title,ico,cls='btn secondary')=>`<button type="button" id="scan-${id}" class="${cls}">${icon(ico,17)}${title}</button>`
const content=()=>`
<div class="row between dlghead"><h2 id="scan-title">Pindai kemasan</h2><button type="button" class="square" aria-label="Tutup pemindai" id="scan-close">${icon('x')}</button></div>
<div class="scan-switch" role="group" aria-label="Jenis pemindaian">
    ${control('mode-label','Komposisi','scan-text','')}${control('mode-code','Barcode & QR','scan-barcode','')}
</div>
<div class="scan-layout">
    <div class="scan-left">
        <div class="scan-stage" id="scan-stage">
            <div id="scan-guide">${icon('scan-line',42)}<strong id="scan-focus"></strong><small>Gunakan cahaya merata dan hindari pantulan.</small></div>
            <video id="scan-video" playsinline muted hidden></video>
            <canvas id="scan-image" aria-label="Pratinjau gambar kemasan" hidden></canvas>
        </div>
        <div class="scan-line" id="scan-source">
            ${control('camera','Buka kamera','camera')}${control('choose','Pilih foto','image-plus')}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif" id="scan-file" hidden>
        </div>
        <div class="scan-line" id="scan-live" hidden>
            ${control('capture','Ambil foto','camera','btn')}${control('stop','Matikan','camera-off')}
        </div>
        <div class="scan-line" id="scan-edit" hidden>
            ${control('rotate','Putar','rotate-cw','link')}${control('crop','Potong','crop','link')}${control('undo','Atur ulang','undo-2','link')}
        </div>
        <small id="scan-crop-tip" hidden>Seret di foto untuk memilih area, lalu tekan Terapkan.</small>
        <div class="scan-line" id="scan-read" hidden>${control('run','Baca ulang','scan-line','btn')}</div>
        <div id="scan-feedback" role="status"></div>
        <progress id="scan-progress" max="1" aria-label="Proses pemindaian" hidden></progress>
        <small class="scan-privacy">${icon('shield-check',17)}<span>Foto diproses di peramban ini. Rona tidak mengunggah atau menyimpan foto.</span></small>
    </div>
    <div class="scan-right">
        <div id="scan-label-pane">
            <label for="scan-text">Komposisi dari kemasan</label>
            <textarea id="scan-text" rows="5" spellcheck="false" maxlength="${MAX_TEXT}" placeholder="Hasil foto akan muncul di sini. Kamu juga bisa mengetik atau menempelkan daftar bahan."></textarea>
            <details id="scan-other" hidden><summary>Bandingkan bacaan lain</summary><p id="scan-variant"></p>${control('swap','Pakai bacaan ini','arrow-up','link')}</details>
            <small>Koreksi ejaan dan pisahkan nama dengan koma. Bandingkan kembali dengan label sebelum melanjutkan.</small>
            <div id="scan-summary" aria-live="polite"></div>
            <div id="scan-suggest"></div>
            <label id="scan-review" class="scan-review" hidden><input id="scan-verified" type="checkbox"><span>Saya sudah mencocokkan teks dengan kemasan.</span></label>
            ${control('apply','Gunakan komposisi','arrow-right','btn full')}
        </div>
        <div id="scan-code-pane" hidden>
            <label for="scan-number">Kode dari kemasan</label>
            <input id="scan-number" maxlength="2048" autocomplete="off" placeholder="Pindai atau ketik angka barcode">
            <small>Barcode mengenali varian jika kodenya tercatat di katalog. Periksa nama dan ukuran kemasan.</small>
            <div id="scan-match" aria-live="polite"></div>
            ${control('use-code','Lanjut ke komposisi','scan-text','btn full')}
        </div>
    </div>
</div>`

export function openScanner({mode='label',onLabel,onProduct}={}){
    active?.()
    const box=document.createElement('dialog')
    box.className='scan-dialog'
    box.setAttribute('aria-labelledby','scan-title')
    box.innerHTML=content()
    document.body.append(box)
    const get=name=>box.querySelector('#scan-'+name)
    const video=get('video'),canvas=get('image'),text=get('text'),number=get('number')
    const verified=get('verified'),review=get('review'),other=get('other')
    const ctx=canvas.getContext('2d',{willReadFrequently:true})
    let media,decoder,engine,photo,backup,region,anchor,timer,working=false,serial=0,ended=false
    let terms=[],matches=[],carried='',corrections=[]
    const valid=stamp=>!ended&&serial===stamp&&box.open
    const tell=(message='',error=false)=>{
        get('feedback').textContent=message
        get('feedback').classList.toggle('scan-error',error)
    }
    function stopVideo(){
        clearTimeout(timer)
        media?.getTracks().forEach(track=>track.stop())
        media=null
        video.srcObject=null
        video.hidden=true
        get('live').hidden=true
        get('source').hidden=false
        get('guide').hidden=!!photo
    }
    function stop(){
        serial++
        stopVideo()
        decoder?.terminate()
        decoder=null
        engine?.terminate()
        engine=null
        busy(false)
    }
    function dismiss(){
        if(ended)return
        ended=true
        stop()
        box.close()
        box.remove()
        window.removeEventListener('hashchange',dismiss)
        window.removeEventListener('pagehide',dismiss)
        document.removeEventListener('visibilitychange',onVisibility)
        if(active===dismiss)active=null
    }
    function onVisibility(){
        if(document.hidden&&!get('live').hidden){
            stop()
            tell('Kamera dimatikan saat berpindah halaman.')
        }
    }
    active=dismiss
    window.addEventListener('hashchange',dismiss)
    window.addEventListener('pagehide',dismiss)
    document.addEventListener('visibilitychange',onVisibility)
    box.addEventListener('close',dismiss)
    get('close').onclick=dismiss

    function busy(status){
        working=status
        box.classList.toggle('scanning',status)
        get('stage').setAttribute('aria-busy',String(status))
        verified.disabled=status
        other.inert=status
        get('progress').value=0
        get('progress').hidden=!status
        for(const name of ['run','rotate','crop','undo','apply','choose','camera','number','text','use-code'])get(name).disabled=status
        get('suggest').inert=status
        get('match').inert=status
        if(!status)refresh()
    }
    function refresh(){
        if(mode==='code'){
            const raw=number.value.trim()
            matches=findCodes(raw)
            const key=barcodeKey(raw)
            get('match').innerHTML=matches.map((p,i)=>`<div><strong>${esc(p.brand)} ${esc(p.name)}</strong><small>${esc(p.market||'')}</small>
                <button class="btn full" data-found="${i}">${icon('package',17)} Lihat produk</button></div>`).join('')||
                (!raw?'':key?'<p>Kode belum tercatat. Pindai komposisi untuk membuat kartu dari label.</p>':'<p>Isi QR tidak cocok dengan katalog. Tautan tidak dibuka.</p>')
            get('use-code').disabled=working||!raw
            return
        }
        const parsed=parseLabel(text.value)
        terms=parsed
        const mapped=mapTerms(terms)
        const invalid=terms.length>MAX_TERMS||terms.some(term=>term.length>300)
        const tooMany=mapped.entries.length>30
        get('apply').disabled=working||!terms.length||invalid||tooMany||(!review.hidden&&!verified.checked)
        get('summary').innerHTML=!terms.length?'':invalid?'<p class="scan-error">Gunakan hingga 300 nama, masing-masing paling panjang 300 karakter.</p>':
            tooMany?'<p class="scan-error">Pilih paling banyak 30 bahan yang dikenali untuk satu kartu.</p>':
            `<strong>${mapped.entries.length} bahan dikenali · ${mapped.outside.length} di luar katalog</strong><div class="scan-tags">${mapped.entries.map(item=>`<span>${esc(item.name)}</span>`).join('')}</div>`
        corrections=[]
        if(!invalid)for(const term of mapped.outside){
            const options=suggestions(term)
            if(options.length)corrections.push({term,options})
        }
        get('suggest').innerHTML=corrections.length?`<small>Periksa kemungkinan salah baca. Pilih hanya jika sesuai dengan kemasan.</small>`+corrections.map(({term,options},i)=>
            `<div class="scan-option"><span>${esc(term)}</span>${options.map((item,j)=>
            `<button class="chip" data-fix="${i}" data-choice="${j}" type="button">${icon('arrow-right',14)}${esc(item.name)}</button>`).join('')}</div>`).join(''):''
    }
    get('suggest').onclick=e=>{
        const el=e.target.closest('[data-fix]')
        if(!el||working)return
        const {term,options}=corrections[Number(el.dataset.fix)]
        const value=options[Number(el.dataset.choice)].name
        text.value=terms.map(t=>t===term?value:t).join(', ')
        verified.checked=false
        refresh()
        tell(term+' diganti dengan '+value+'.')
    }
    get('match').onclick=e=>{
        const el=e.target.closest('[data-found]')
        if(!el||working)return
        const product=matches[Number(el.dataset.found)]
        dismiss()
        if(onProduct)onProduct(product)
        else document.dispatchEvent(new CustomEvent('rona:scan-product',{detail:product}))
    }
    get('apply').onclick=()=>{
        if(working||!terms.length||get('apply').disabled)return
        const label=terms.join('\n')
        dismiss()
        if(onLabel)onLabel(label,carried)
        else document.dispatchEvent(new CustomEvent('rona:scan-label',{detail:{text:label,barcode:carried}}))
    }
    number.oninput=()=>{carried='';refresh()}
    verified.onchange=refresh
    text.oninput=()=>{verified.checked=false;refresh()}
    get('swap').onclick=()=>{
        const old=text.value
        text.value=get('variant').textContent
        get('variant').textContent=old
        other.open=false;other.hidden=!old
        verified.checked=false
        refresh()
        tell('Bacaan diganti. Cocokkan dengan kemasan sebelum digunakan.')
    }
    get('use-code').onclick=()=>{
        const raw=number.value.trim()
        carried=barcodeKey(raw)
        if(!carried&&/^(ingredients?|komposisi|kandungan)\b/i.test(raw))text.value=labelText(raw)
        change('label')
        if(carried)tell('Kode '+carried+' disertakan pada langkah berikutnya.')
    }


    function display(source){
        canvas.width=source.width
        canvas.height=source.height
        ctx.drawImage(source,0,0)
        photo=true
        get('guide').hidden=true
        canvas.hidden=false
        get('edit').hidden=false
        get('read').hidden=false
    }
    function clearSelection(){
        region=anchor=backup=null
        get('crop-tip').hidden=true
        canvas.classList.remove('scan-select')
        get('read').hidden=!photo
        get('rotate').disabled=false
        get('crop').innerHTML=icon('crop',17)+'Potong'
    }
    function resetImage(){
        photo=null
        clearSelection()
        get('guide').hidden=false
        get('edit').hidden=canvas.hidden=true
        canvas.width=canvas.height=1
    }
    function change(nextMode){
        stop()
        resetImage()
        mode=nextMode
        tell()
        const isCode=mode==='code'
        get('label-pane').hidden=isCode
        get('code-pane').hidden=!isCode
        get('mode-label').setAttribute('aria-pressed',String(!isCode))
        get('mode-code').setAttribute('aria-pressed',String(isCode))
        get('focus').textContent=isCode?'Tampilkan seluruh barcode atau QR':'Fokuskan pada daftar komposisi'
        refresh()
    }
    get('mode-label').onclick=()=>{if(mode!=='label')change('label')}
    get('mode-code').onclick=()=>{if(mode!=='code'){carried='';change('code')}}
    get('rotate').onclick=()=>{
        const old=imageCanvas(canvas)
        canvas.width=old.height
        canvas.height=old.width
        ctx.save()
        ctx.translate(old.height,0)
        ctx.rotate(Math.PI/2)
        ctx.drawImage(old,0,0)
        ctx.restore()
        tell('Pilih Baca ulang untuk memindai foto yang diputar.')
    }
    let initial
    get('undo').onclick=()=>{
        if(!initial)return
        clearSelection()
        display(initial)
        tell('Foto awal dipulihkan. Tekan Baca ulang untuk memindai kembali.')
    }
    get('crop').onclick=()=>{
        if(!backup){
            backup=imageCanvas(canvas)
            canvas.classList.add('scan-select')
            get('crop-tip').hidden=false
            get('read').hidden=true
            get('rotate').disabled=true
            get('crop').innerHTML=icon('check',17)+'Terapkan'
            return
        }
        if(region&&region.w>=35&&region.h>=24){
            const {x,y,w,h}=region
            canvas.width=w
            canvas.height=h
            ctx.drawImage(backup,x,y,w,h,0,0,w,h)
            tell('Area dipotong. Pilih Baca ulang untuk melanjutkan.')
        }else display(backup)
        clearSelection()
    }
    function point(e){
        const rect=canvas.getBoundingClientRect()
        const scaled=(coord,start,size,max)=>Math.max(0,Math.min(max,Math.round((coord-start)*max/size)))
        return {x:scaled(e.clientX,rect.left,rect.width,canvas.width),y:scaled(e.clientY,rect.top,rect.height,canvas.height)}
    }
    canvas.onpointerdown=e=>{
        if(!backup)return
        anchor=point(e)
        canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove=e=>{
        if(!anchor||!backup)return
        const pos=point(e)
        const x=Math.min(anchor.x,pos.x),y=Math.min(anchor.y,pos.y),w=Math.abs(pos.x-anchor.x),h=Math.abs(pos.y-anchor.y)
        region={x,y,w,h}
        ctx.drawImage(backup,0,0)
        ctx.fillStyle='#22152e88'
        ctx.fillRect(0,0,canvas.width,canvas.height)
        if(w&&h)ctx.drawImage(backup,x,y,w,h,x,y,w,h)
        ctx.lineWidth=Math.max(2,canvas.width/135)
        ctx.strokeStyle='#fff'
        ctx.strokeRect(x,y,w,h)
    }
    canvas.onpointercancel=canvas.onpointerup=()=>{anchor=null}
    function decode(source,live){
        return new Promise((resolve,reject)=>{
            const worker=decoder??=new Worker(assets+'decode.js')
            const {width,height}=source
            const rgba=source.getContext('2d').getImageData(0,0,width,height).data.buffer
            worker.onmessage=e=>resolve(e.data)
            worker.onerror=()=>reject(new Error('decoder'))
            worker.postMessage({width,height,rgba,live},[rgba])
        })
    }
    function showCode(result){
        if(!result?.value){
            number.value=''
            tell('Kode belum terbaca. Coba foto lebih dekat dengan seluruh tepi kode terlihat.',true)
        }else if(result.value.length>2048){
            number.value=''
            tell('Isi kode terlalu panjang untuk pencarian produk.',true)
        }else{
            number.value=result.value.trim()
            tell('Kode '+result.format.replaceAll('_','-')+' terbaca. Periksa isinya sebelum melanjutkan.')
        }
        refresh()
    }
    async function readPhoto(){
        if(!photo||working||backup)return
        const stamp=++serial
        if(mode==='code')number.value=''
        else{
            text.value=''
            verified.checked=false
            review.hidden=false
            other.hidden=true;other.open=false
            get('variant').textContent=''
        }
        refresh()
        busy(true)
        tell(mode==='code'?'Mencari kode pada foto…':'Menyiapkan pembaca teks lokal…')
        const timeout=setTimeout(()=>{
            if(!valid(stamp))return
            stop()
            tell('Waktu pemindaian habis. Coba foto yang lebih kecil atau isi secara manual.',true)
        },60000)
        try {
            if(mode==='code'){
                const result=await decode(imageCanvas(canvas,1750),false)
                if(valid(stamp))showCode(result)
            }else{
                const library=await ocrLibrary()
                if(!valid(stamp))return
                let pass=0
                const worker=await library.createWorker('eng+ind',1,{
                    workerPath:assets+'worker.min.js',workerBlobURL:false,
                    corePath:assets,langPath:assets.slice(0,-1),cacheMethod:'none',
                    errorHandler:()=>{},
                    logger:m=>{
                        if(!valid(stamp))return
                        if(m.status==='recognizing text'){
                            get('progress').value=(pass+m.progress)/2
                            tell((pass?'Memeriksa kontras… ':'Membaca komposisi… ')+Math.round(m.progress*100)+'%')
                        }
                    }
                })
                if(!valid(stamp)){worker.terminate();return}
                engine=worker
                const data=await recognizeLabel(worker,canvas,n=>{pass=n},()=>!valid(stamp))
                if(!valid(stamp))return
                const clean=labelText(data.text)
                if(!clean)tell('Teks belum terbaca. Coba potong area komposisi atau ketik daftar bahan.',true)
                else if(clean.length>MAX_TEXT)tell('Teks terlalu panjang. Potong area daftar bahan lalu pilih Baca ulang.',true)
                else{
                    text.value=clean
                    if(data.alternative&&data.alternative.length<=MAX_TEXT){
                        get('variant').textContent=data.alternative
                        other.hidden=false
                    }
                    tell('Teks terbaca. Periksa ejaan dan tanda pemisah sebelum menggunakan hasil.')
                }
            }
        }catch{
            if(valid(stamp))tell('Pemindaian gagal. Periksa foto dan berkas pembaca lokal, atau isi secara manual.',true)
        }finally{
            clearTimeout(timeout)
            if(valid(stamp)){
                engine?.terminate()
                decoder?.terminate()
                engine=decoder=null
                busy(false)
            }
        }
    }
    function scanPhoto(image){
        stop()
        clearSelection()
        initial=imageCanvas(image)
        display(initial)
        readPhoto()
    }
    get('run').onclick=readPhoto
    get('choose').onclick=()=>get('file').click()
    get('file').onchange=async e=>{
        const file=e.target.files[0]
        e.target.value=''
        if(!file)return
        if(!/^image\/(jpeg|png|webp|avif)$/.test(file.type)||file.size>16*1024*1024){
            tell('Gunakan foto JPG, PNG, WebP atau AVIF hingga 16 MB.',true)
            return
        }
        const stamp=++serial
        busy(true)
        let decoded
        try{
            decoded=await createImageBitmap(file)
            if(valid(stamp))scanPhoto(decoded)
        }catch{
            if(valid(stamp)){
                busy(false)
                tell('Foto tidak dapat dibuka. Coba ekspor ulang dalam format JPG atau PNG.',true)
            }
        }finally{decoded?.close()}
    }
    async function liveCode(stamp){
        if(!valid(stamp)||!media||mode!=='code')return
        try{
            const frame=imageCanvas(video,1080)
            const hit=await decode(frame,true)
            if(!valid(stamp))return
            if(hit?.value){
                stop()
                initial=frame
                display(frame)
                showCode(hit)
            }else timer=setTimeout(()=>liveCode(stamp),300)
        }catch{
            if(valid(stamp))tell('Ambil foto untuk mencoba membaca kode secara manual.',true)
        }
    }
    get('camera').onclick=async()=>{
        if(!navigator.mediaDevices?.getUserMedia){
            tell('Kamera memerlukan HTTPS atau alamat lokal komputer ini. Pilih foto sebagai alternatif.',true)
            return
        }
        stop()
        resetImage()
        const stamp=serial
        get('source').hidden=true
        get('live').hidden=false
        get('capture').disabled=true
        tell('Izinkan kamera di peramban, atau matikan untuk memilih foto.')
        try{
            const stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false})
            if(!valid(stamp)){stream.getTracks().forEach(track=>track.stop());return}
            media=stream
            get('guide').hidden=true
            video.srcObject=stream
            video.hidden=false
            await video.play()
            if(!valid(stamp))return
            get('capture').disabled=false
            tell(mode==='code'?'Arahkan kamera ke seluruh kode. Pembacaan berlangsung otomatis.':'Arahkan kamera ke daftar bahan, lalu ambil foto.')
            stream.getVideoTracks()[0]?.addEventListener('ended',()=>{
                if(valid(stamp)){stop();tell('Sambungan kamera terhenti. Pilih foto atau buka kembali kamera.',true)}
            })
            if(mode==='code')liveCode(stamp)
        }catch(error){
            if(valid(stamp)){
                stop()
                tell(error.name==='NotAllowedError'?'Izin kamera belum diberikan. Pilih foto atau ubah izin kamera untuk situs ini.':'Kamera tidak dapat digunakan. Periksa perangkat atau pilih foto.',true)
            }
        }
    }
    get('capture').onclick=()=>{if(media&&video.videoWidth)scanPhoto(imageCanvas(video))}
    get('stop').onclick=()=>{stop();tell('Kamera dimatikan.')}
    box.showModal()
    change(mode==='code'?'code':'label')
    return box
}
