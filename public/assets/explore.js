import {$,root,state,esc,icon,btn} from './ui.js'
import {mapTerms,norm} from './mapping.js'
import {download} from './catalog-xlsx.js'

const fmt=n=>n.toLocaleString('id-ID')
const label=p=>p.brand+' '+p.name
const csv=row=>row.map(v=>'"'+String(v).replace(/^(\s*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(';')+'\r\n'
export function explore(){
    const products=state.products.map(p=>{
        const entries=mapTerms(p.ingredients).entries
        const known=new Set(entries.map(e=>e.id))
        return {...p,entries,known,search:norm([label(p),p.barcode||''].join(' ')),ok:entries.length>=1&&entries.length<=30}
    })
    const n=products.length,total=n*(n-1)/2
    const left=new Uint16Array(total),right=new Uint16Array(total),counts=new Uint8Array(total)
    let repeated=0,candidates=0,available=0
    for(let a=0;a<n;a++)for(let b=a+1;b<n;b++){
        const p=products[a],q=products[b]
        if(!p.ok||!q.ok)continue
        let hits=0
        for(const e of p.entries)if(q.known.has(e.id))hits++
        if(hits)repeated++
        candidates+=p.entries.length*q.entries.length-hits
        left[available]=a;right[available]=b;counts[available++]=hits
    }
    root.innerHTML=`<div class="page-title"><a class="link" href="#produk">${icon('arrow-left')} Katalog produk</a>
        <h1>Semua pasangan produk</h1><p>${n} produk, termasuk data komunitas yang belum diverifikasi. Pilih Analisis untuk memeriksa aturan pada satu pasangan dengan sesi kosong.</p></div>
        <section class="metrics" id="explore-stats">${[[available,'Pasangan produk'],[repeated,'Dengan pengulangan'],[available-repeated,'Tanpa pengulangan'],[candidates,'Kandidat bahan berbeda']].map(([v,t])=>`<div><b>${fmt(v)}</b>${t}</div>`).join('')}</section>
        <div class="note">Indeks ini menghitung irisan ID bahan, tanpa menentukan kecocokan atau keamanan produk. ${available<total?fmt(total-available)+' pasangan dilewati karena suatu produk tidak memiliki 1–30 bahan yang dikenali. ':''}<a href="#pasangan">Lihat pengujian 30 produk acuan</a></div>
        <div class="tools lib-tools"><label class="search">${icon('search')}<input type="search" id="explore-q" placeholder="Cari produk, merek, atau barcode…" aria-label="Cari pasangan"></label>
        <select class="compact" id="explore-hit" aria-label="Bahan yang berulang"><option value="">Semua pasangan</option><option value="yes">Ada pengulangan</option><option value="no">Tanpa pengulangan</option>
        ${state.ingredients.filter(i=>products.some(p=>p.known.has(i.id))).sort((a,b)=>a.name.localeCompare(b.name)).map(i=>`<option value="${i.id}">${esc(i.name)}</option>`).join('')}</select>
        <button class="btn secondary" id="explore-csv">${icon('download')} Unduh CSV</button></div>
        <div class="row between"><p class="muted" id="explore-count" role="status"></p><select class="compact" id="csv-part" aria-label="Bagian CSV"></select></div><div class="panel" id="explore-items"></div><div id="explore-pages" class="row between"></div>`
    const overlapping=(a,b)=>a.entries.filter(e=>b.known.has(e.id)).map(e=>e.name)
    let indices
    function render(page){
        const pages=Math.ceil(indices.length/20)
        $('#explore-count').textContent=fmt(indices.length)+' pasangan ditemukan'+(pages?' · Halaman '+fmt(page+1)+' dari '+fmt(pages):'')
        $('#explore-items').innerHTML=Array.from(indices.slice(20*page,20*page+20),i=>{
            const a=products[left[i]],b=products[right[i]]
            return `<article class="item row between"><div class="flex"><strong>${esc(label(a))} + ${esc(label(b))}</strong>
                <div class="tags">${overlapping(a,b).map(x=>`<span>${esc(x)}</span>`).join('')||'<small>Tanpa pengulangan terpetakan</small>'}</div>
                <small>${a.entries.length*b.entries.length-counts[i]} kandidat bahan berbeda</small></div>
                ${btn('lib-pair','Analisis','chevron-right','link',a.slug+'|'+b.slug)}</article>`
        }).join('')||'<p>Tidak ada pasangan yang cocok dengan filter ini.</p>'
        $('#explore-pages').innerHTML=pages<2?'':`<button class="btn secondary" ${page===0?'disabled':''}>Sebelumnya</button>
            <label>Halaman <input aria-label="Nomor halaman" type="number" value="${page+1}" min="1" max="${pages}"></label>
            <button class="btn secondary" ${page===pages-1?'disabled':''}>Berikutnya</button>`
        function move(n){render(n);$('#explore-count').scrollIntoView({block:'start'})}
        if(pages>=2){
            $('#explore-pages button').onclick=()=>move(page-1)
            $('#explore-pages button:last-child').onclick=()=>move(page+1)
            $('#explore-pages input').onchange=e=>move(Math.max(0,Math.min(pages-1,Math.trunc(+e.target.value)-1)))
        }
    }
    function filter(){
        const q=norm($('#explore-q').value),status=$('#explore-hit').value,id=Number(status)
        const found=products.map(p=>!q||p.search.includes(q))
        const buffer=new Uint32Array(available)
        let count=0
        for(let i=0;i<available;i++){
            const a=left[i],b=right[i]
            if(!found[a]&&!found[b])continue
            if(status==='yes'&&!counts[i]||status==='no'&&counts[i])continue
            if(id&&(!products[a].known.has(id)||!products[b].known.has(id)))continue
            buffer[count++]=i
        }
        indices=buffer.subarray(0,count)
        const part=$('#csv-part')
        part.hidden=count<=100000
        part.innerHTML=Array.from({length:Math.ceil(count/100000)},(_,i)=>`<option value="${i}">CSV · baris ${fmt(i*100000+1)}–${fmt(Math.min(count,(i+1)*100000))}</option>`).join('')
        $('#explore-csv').disabled=!count
        render(0)
    }
    $('#explore-q').oninput=$('#explore-hit').onchange=filter
    $('#explore-csv').onclick=async e=>{
        const start=Number($('#csv-part').value)*100000
        const button=e.currentTarget,rows=indices.subarray(start,start+100000)
        button.disabled=true
        const initial=button.innerHTML
        const chunks=['\uFEFF'+csv(['Kode A','Nama A','Kode B','Nama B','Bahan berulang (ID terpetakan)','Kandidat berbeda'])]
        try{
            for(let j=0;j<rows.length;j+=2000){
                let text=''
                for(const i of rows.subarray(j,j+2000)){
                    const a=products[left[i]],b=products[right[i]]
                    text+=csv([a.slug,label(a),b.slug,label(b),overlapping(a,b).join(' | '),a.entries.length*b.entries.length-counts[i]])
                }
                chunks.push(new Blob([text]))
                button.textContent='Menyiapkan '+fmt(Math.min(rows.length,j+2000))
                await new Promise(r=>setTimeout(r,0))
                if(!button.isConnected)return
            }
            download(new Blob(chunks,{type:'text/csv;charset=utf-8'}),'Rona-indeks-'+(start+1)+'-'+(start+rows.length)+'.csv')
        }finally{button.disabled=false;button.innerHTML=initial}
    }
    filter()
}
