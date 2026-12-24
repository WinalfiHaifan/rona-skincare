import {download} from './catalog-xlsx.js'
import {signals} from './graph.js'

const loading=new Map()
function dependency(name,key){
    if(window[key])return Promise.resolve()
    if(loading.has(key))return loading.get(key)
    const load=new Promise((resolve,reject)=>{
        const script=document.createElement('script')
        script.src='/assets/'+name
        script.onload=resolve
        script.onerror=()=>{loading.delete(key);reject(Error('PDF'))}
        document.head.append(script)
    })
    loading.set(key,load)
    return load
}

// Layout uses PDF points from the top left. Keep all data in this tab and embed
// fonts from the same origin. Wrap URLs even if a record contains no spaces.
export async function exportResult(entry){
    const {cards,result:r}=entry
    await Promise.all([dependency('pdf-lib.min.js','PDFLib'),dependency('fontkit.umd.min.js','fontkit')])
    const {PDFDocument,StandardFonts,rgb}=window.PDFLib
    const doc=await PDFDocument.create()
    doc.registerFontkit(window.fontkit)
    const font=await doc.embedFont(await (await fetch('/assets/dm-regular.ttf')).arrayBuffer(),{subset:true})
    const display=await doc.embedFont(StandardFonts.TimesRomanBold)
    const bold=await doc.embedFont(StandardFonts.HelveticaBold)
    const alphabet=new Set(font.getCharacterSet())
    const english=document.documentElement.lang==='en'
    const t=(id,en)=>english?en:id
    const sessions=names=>(names||[]).map(n=>english?({Pagi:'Morning',Siang:'Afternoon',Malam:'Evening'}[n]||n):n).join(', ')
    const stamp=new Date(entry.time).toLocaleString(t('id-ID','en-GB'),{day:'numeric',month:'long',year:'numeric',hour:'2-digit',minute:'2-digit'})
    const safe=s=>Array.from(String(s).normalize('NFC')).map(ch=>alphabet.has(ch.codePointAt(0))?ch:ch.trim()?'?':' ').join('')
    const ink=rgb(.14,.1,.21),plum=rgb(.23,.15,.35),purple=rgb(.38,.24,.62),muted=rgb(.33,.29,.4)
    const tint=rgb(.947,.928,.994),white=rgb(1,1,1),rule=rgb(.86,.83,.9)
    const W=595,H=842,M=42,usable=W-M*2,bottom=H-73
    let page,y
    const text=(s,x,baseline,size,color=ink,type=font)=>page.drawText(type===font?safe(s):s,{x,y:H-baseline,font:type,size,color})
    const right=(s,x,baseline,size,color=ink,type=font)=>text(s,x-type.widthOfTextAtSize(s,size),baseline,size,color,type)
    const block=(x,top,w,h,color)=>page.drawRectangle({x,y:H-top-h,width:w,height:h,color})
    const title=r.demo?t('Simulasi D-01','Simulation D-01'):t('Ringkasan kombinasi','Combination report')
    doc.setTitle('Rona 3.1 / '+title)
    doc.setCreator('Rona 3.1')
    const newPage=()=>{
        page=doc.addPage([W,H])
        block(0,0,W,74,plum)
        text('Rona',M,47,29,white,display)
        text('3.1',116,45,10,tint,bold)
        right(r.demo?t('SIMULASI  /  BAHAN SINTETIS','SIMULATION  /  SYNTHETIC INPUTS'):t('ANALISIS  /  PERAWATAN WAJAH','ANALYSIS  /  SKIN CARE'),W-M,34,10,white,bold)
        right(stamp,W-M,50,10,tint)
        y=95
    }
    const need=h=>{if(y+h>bottom)newPage()}
    function wrap(value,size,width){
        const lines=[]
        let s=''
        const starts=word=>{
            let token=''
            for(const ch of word){
                if(font.widthOfTextAtSize(token+ch,size)>width){lines.push(token);token=''}
                token+=ch
            }
            return token
        }
        for(const word of safe(value).split(/\s+/)){
            const next=s?s+' '+word:word
            if(font.widthOfTextAtSize(next,size)<=width){s=next;continue}
            if(s)lines.push(s)
            s=starts(word)
        }
        if(s)lines.push(s)
        return lines
    }
    function para(value,size=10.5,color=muted,gap=5,indent=0){
        const lines=wrap(value,size,usable-indent-2),lh=size*1.42
        if(lines.length>1)need(lh*2)
        for(const s of lines){need(lh);text(s,M+indent,y+size,size,color);y+=lh}
        y+=gap
    }
    function section(num,label){
        need(94)
        y+=8
        block(M,y,25,21,tint)
        text(num,M+7,y+14,9,purple,bold)
        text(label,M+35,y+16,17,plum,display)
        block(M,y+30,usable,.65,rule)
        y+=41
    }
    const record=(id,name)=>{
        need(43)
        block(M,y,2.4,15,purple)
        text(id,M+9,y+12,10,purple,bold)
        para(name,11.5,ink,4,33)
    }
    newPage()
    text(title,M,y+22,25,plum,display)
    y+=38
    block(M,y,usable,62,tint)
    const stats=[[cards.length,t('Produk','Products')],[r.stats.candidates,t('Kandidat pasangan','Candidate pairs')],[r.repeats.length,t('Bahan berulang','Repeated names')],[r.stats.findings,t('Temuan aturan','Rule findings')]]
    for(const [i,[value,caption]] of stats.entries()){
        const x=M+i*usable/4
        if(i)block(x,y+14,.65,35,rule)
        text(String(value),x+13,y+28,18,purple,bold)
        text(caption,x+13,y+46,10,muted)
    }
    y+=76
    para(t('Ringkasan ini tidak menentukan keamanan, konsentrasi, dosis atau reaksi kulit. Cocokkan kembali dengan label dan sumber yang tercantum.','This summary cannot determine safety, concentration, dose or skin response. Check the packaging and cited sources.'),10,muted)
    section('01',t('Produk dan sesi','Products and sessions'))
    for(const [i,c] of cards.entries()){
        record('P'+(i+1),c.name+'  ·  '+(sessions(c.sessions)||t('Sesi belum ditentukan','No session specified')))
        para(c.entries.map(e=>e.name+(e.id?'':t(' (belum terpetakan)',' (unmapped)'))).join(', ')||t('Belum ada bahan terpetakan.','No mapped ingredients.'),10.5,muted,4,33)
        if(c.label)para(t(`Label memuat ${c.label.ingredients.length} istilah. ${c.label.outside.length} di luar katalog saat pemetaan.`,`Label contains ${c.label.ingredients.length} terms. ${c.label.outside.length} outside the catalogue when mapped.`),10,muted,4,33)
        if(c.source)para(t('Sumber · ','Source · ')+c.source,9,muted,4,33)
        y+=7
    }
    section('02',t('Pemeriksaan per pasangan produk','Product pairs'))
    const code=id=>'P'+(cards.findIndex(c=>c.id===id)+1)
    for(const [idx,ctx] of r.contexts.entries()){
        const matches=r.repeats.filter(v=>ctx.cards.every(id=>v.cards.includes(id)))
        const hits=r.pairs.filter(p=>p.status==='matched'&&ctx.cards.includes(p.cardA)&&ctx.cards.includes(p.cardB))
        need(62)
        const when=sessions(ctx.shared)||(ctx.relation==='different'?t('Sesi berbeda','Different sessions'):t('Sesi belum lengkap','Incomplete sessions'))
        record(String(idx+1).padStart(2,'0'),ctx.cards.map(code).join(' + ')+'  ·  '+when)
        para(t('Berulang · ','Repeated · ')+(matches.map(v=>v.name).join(', ')||t('Tidak ada yang terpetakan','None mapped')),10.5,muted,4,33)
        if(!hits.length)para(t('Belum ada temuan aturan untuk pasangan ini.','No matching rule for this pair.'),10.5,muted,4,33)
        for(const hit of hits){
            const v=hit.version
            const kind=english?({caution:'Caution',supported:'Contextual support',avoid:'Avoid in context'}[v.signal]||'Information'):signals[v.signal]||signals.info
            need(64)
            para(`${hit.nameA} + ${hit.nameB} · ${kind} · R${v.ruleId} v${v.number}`,11,purple,4,33)
            para(v.finding,10.5,ink,5,33)
            para(t('Batas penerapan · ','Limits · ')+v.limits,10,muted,4,33)
            for(const ref of v.references)para([ref.authors,ref.year,ref.title,ref.doi||ref.url,ref.location].filter(Boolean).join(' · '),9.5,muted,5,33)
        }
        y+=7
    }
    section('03',t('Cakupan analisis','Scope of analysis'))
    para(t(`${r.stats.published} aturan tersedia. ${r.stats.evaluated} evaluasi pada pasangan relevan. Untuk rincian kondisi dan jejak inferensi, buka hasil lengkap di Rona.`,`Available rules: ${r.stats.published}. Evaluations on relevant pairs: ${r.stats.evaluated}. Open the full Rona result to review conditions and inference steps.`))
    const pages=doc.getPages()
    pages.forEach((p,i)=>{
        page=p
        block(M,788,usable,.75,rule)
        text(t('Rona  /  Catatan pribadi','Rona  /  Personal record'),M,809,9,muted)
        right((i+1)+'  /  '+pages.length,W-M,809,9,purple,bold)
    })
    download(new Blob([await doc.save()],{type:'application/pdf'}),'Rona-analisis-'+entry.time.slice(0,10)+'.pdf')
}
