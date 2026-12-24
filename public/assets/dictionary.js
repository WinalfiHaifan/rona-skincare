import {$,esc,api,dialog,icon,reference,state} from './ui.js'
import {norm} from './mapping.js'
let dictionary
const load=()=>dictionary??=api('/data/glossary').catch(e=>{dictionary=null;throw e})
const target=x=>[x.name,...(x.aliases||[])]
const line=x=>`<p>${esc(x.functions?.join(', ')||'Fungsi tidak tersedia di sumber.')}</p>
    <small>${esc([x.category,x.cas?'CAS '+x.cas:''].filter(Boolean).join(' · '))}</small>
    <div>Nama lain · ${esc(x.aliases?.join(', ')||'Belum tercatat')}</div>
    <small>${esc(x.limitation)}</small>
    ${/^https:\/\//.test(x.url)?`<a href="${esc(x.url)}" rel="noopener noreferrer" target="_blank">${esc(x.source)} ${icon('external-link',14)}</a>`:esc(x.source)}`
export async function listFunctions(box,terms){
    box.textContent='Memuat rujukan…'
    try {
        const data=await load()
        const byName=new Map(data.map(r=>[norm(r.name),r]))
        box.innerHTML='<p>Fungsi menurut inventaris bahan. Kadar dan efektivitas formula produk tidak dapat disimpulkan dari nama bahan saja.</p>'+terms.map(t=>{
            const v=byName.get(norm(t))
            const active=state.ingredients.find(x=>target(x).some(s=>norm(s)===norm(t)))
            return `<div class="item"><strong>${esc(t)}</strong>${v?line(v):'<small>Fungsi belum tercatat untuk ejaan ini.</small>'}${active?reference(active.source):''}</div>`
        }).join('')
    }catch(e){box.textContent=e.message}
}
export async function glossary(){
    const info=$('#glossary-info')
    info.textContent='Memuat glosarium…'
    try{
        const data=await load()
        if(!info.isConnected)return
        $('#active-tab').className='btn secondary'
        $('#glossary-tab').className='btn'
        info.innerHTML=`<p class="note">${data.length.toLocaleString('id-ID')} entri glosarium. Nama alternatif dan fungsi hanya untuk penelusuran. Analisis menggunakan katalog bahan aktif tersendiri. <a href="/api/data/glossary" download="glosarium-rona.json">Unduh glosarium</a><small>© European Union, CosIng (2016) · EU 2025/1175, diseleksi dan diterjemahkan Rona · <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a></small></p>`
        const input=$('#catalog-search')
        function render(limit=60){
            const q=norm(input.value)
            const items=data.filter(i=>!q||[...target(i),...(i.functions||[]),i.cas||''].some(t=>norm(t).includes(q)))
            $('#found').textContent=items.length+' entri glosarium'
            $('#catalog-list').innerHTML=items.slice(0,limit).map((i,n)=>`<button data-index="${n}" class="panel row"><span class="flex"><strong>${esc(i.name)}</strong><small>${esc(i.functions?.join(', ')||'Lihat rujukan')}</small></span>${icon('chevron-right')}</button>`).join('')+(items.length>limit?'<button class="btn secondary">Lihat lebih banyak</button>':'')
            $('#catalog-list').onclick=e=>{
                const t=e.target.closest('button')
                if(!t)return
                if(!t.hasAttribute('data-index'))return render(limit+60)
                const row=items[t.dataset.index]
                dialog(row.name,line(row))
            }
        }
        input.oninput=()=>render()
        render()
    }catch(e){info.textContent=e.message}
}
