import {date} from './ui.js'
import {download} from './catalog-xlsx.js'
import {signals} from './graph.js'
async function dependency(name,key){
    if(window[key])return
    await new Promise((resolve,reject)=>{
        const s=document.createElement('script')
        s.src='/assets/'+name
        s.onload=resolve;s.onerror=reject
        document.head.append(s)
    })
}
export async function exportResult(entry){
    const {cards,result:r}=entry
    await Promise.all([dependency('pdf-lib.min.js','PDFLib'),dependency('fontkit.umd.min.js','fontkit')])
    const {PDFDocument,rgb}=window.PDFLib
    const doc=await PDFDocument.create()
    doc.registerFontkit(window.fontkit)
    const font=await doc.embedFont(await (await fetch('/assets/dm-regular.ttf')).arrayBuffer(),{subset:true})
    const alphabet=new Set(font.getCharacterSet())
    const safe=s=>Array.from(String(s).normalize('NFC')).map(ch=>alphabet.has(ch.codePointAt(0))?ch:ch.trim()?'?':' ').join('')
    const ink=rgb(.17,.13,.22),purple=rgb(.37,.23,.60),muted=rgb(.37,.32,.42)
    let page,y
    const line=(text,x,y,size,color)=>page.drawText(safe(text),{font,x,y,size,color})
    const newPage=()=>{
        page=doc.addPage([595,842]);y=739
        page.drawRectangle({x:0,y:768,width:595,height:74,color:rgb(.94,.91,.99)})
        line('Rona',44,793,28,purple);line('LAPORAN ANALISIS    /    3.0',339,800,11,purple)
        page.drawLine({start:{x:44,y:55},end:{x:551,y:55},thickness:.7,color:rgb(.82,.79,.86)})
        line('Ringkasan pribadi  /  '+date(entry.time),44,35,9,muted)
        line('Halaman '+doc.getPageCount(),478,35,9,muted)
    }
    function para(text,size=11,color=ink,after=9){
        const flush=s=>{if(y<76)newPage();line(s,44,y,size,color);y-=size*1.46}
        let buffer=''
        for(let word of safe(text).split(/\s+/)){
            let joined=buffer?buffer+' '+word:word
            if(font.widthOfTextAtSize(joined,size)>500){
                if(buffer)flush(buffer)
                buffer=''
                for(const c of word){
                    if(font.widthOfTextAtSize(buffer+c,size)>500){flush(buffer);buffer=''}
                    buffer+=c
                }
            }else buffer=joined
        }
        if(buffer)flush(buffer)
        y-=after
    }
    function section(text){if(y<135)newPage();y-=6;para(text,16,purple,6)}
    newPage()
    doc.setTitle('Rona 3.0 · Ringkasan kombinasi')
    para(r.demo?'SIMULASI D-01 · BAHAN SINTETIS':'Kombinasi perawatan wajah',21,ink,12)
    para(`${cards.length} produk   /   ${r.stats.candidates} kandidat   /   ${r.repeats.length} bahan berulang   /   ${r.stats.findings} temuan`,11,purple)
    para('Ringkasan ini tidak menentukan keamanan, konsentrasi, dosis atau reaksi kulit. Cocokkan kembali dengan kemasan dan sumber yang dicatat.',10,muted)
    section('Produk dan sesi')
    for(const [i,c] of cards.entries()){
        if(y<125)newPage()
        para((i+1)+'. '+c.name+'  ·  '+(c.sessions.join(', ')||'Sesi belum ditentukan'),12,ink,3)
        para(c.entries.map(e=>e.name+(e.id?'':' (belum terpetakan)')).join(', '),10,muted,4)
        if(c.label)para(`Label memuat ${c.label.ingredients.length} istilah. ${c.label.outside.length} di luar katalog saat pemetaan.`,10,muted,4)
        if(c.source)para('Sumber · '+c.source,9,muted,8)
    }
    section('Pemeriksaan per pasangan produk')
    const number=id=>cards.findIndex(c=>c.id===id)+1
    for(const ctx of r.contexts){
        const matches=r.repeats.filter(v=>ctx.cards.every(id=>v.cards.includes(id)))
        const hits=r.pairs.filter(p=>p.status==='matched'&&ctx.cards.includes(p.cardA)&&ctx.cards.includes(p.cardB))
        para(`Produk ${ctx.cards.map(number).join(' dan ')} · ${ctx.shared.length?ctx.shared.join(', '):ctx.relation==='different'?'Sesi berbeda':'Sesi belum lengkap'}`,12,ink,3)
        para('Berulang · '+(matches.map(v=>v.name).join(', ')||'Tidak ada yang terpetakan'),10,muted,3)
        if(!hits.length)para('Belum ada temuan aturan untuk pasangan ini.',10,muted)
        for(const hit of hits){
            const v=hit.version
            para(`${hit.nameA} + ${hit.nameB} · ${signals[v.signal]||signals.info} · R${v.ruleId} versi ${v.number}`,11,purple,4)
            para(v.finding);para('Batas penerapan · '+v.limits,10,muted)
            for(const ref of v.references)para([ref.authors,ref.year,ref.title,ref.doi||ref.url,ref.location].filter(Boolean).join(' · '),9,muted)
        }
    }
    section('Cakupan')
    para(`${r.stats.published} aturan tersedia. ${r.stats.evaluated} evaluasi pada pasangan relevan. Untuk rincian kondisi dan jejak inferensi, buka hasil lengkap di Rona.`)
    download(new Blob([await doc.save()],{type:'application/pdf'}),'Rona-analisis-'+entry.time.slice(0,10)+'.pdf')
}
