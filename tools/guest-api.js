// Standalone snapshot for the browser-only edition. This edition has no published clinical rules.
import {state} from './ui.js'
import {mapTerms} from './mapping.js'
const get=async name=>{
    const res=await fetch('/data/'+name+'.json')
    if(!res.ok)throw Error('Data katalog tidak tersedia.')
    return res.json()
}
export async function guestApi(path,body){
    if(path==='/catalog')return {ingredients:await get('ingredients'),member:null,user:null,publishedCount:0}
    if(path==='/products'){
        const [core,more]=await Promise.all([get('products'),get('extended-products')])
        return {coreCount:core.length,products:[...core,...more]}
    }
    if(path.startsWith('/data/'))return get(path.slice(6))
    if(path==='/demo')return get('example')
    if(path==='/analyze')return evaluate(body.cards)
    if(path==='/product-pairs'){
        const cards=state.products.slice(0,state.coreCount).map(p=>({id:p.slug,ingredients:mapTerms(p.ingredients).entries.map(e=>e.id),sessions:[]}))
        const pairs=[]
        cards.forEach((c,i)=>cards.slice(i+1).forEach(d=>{
            const r=evaluate([c,d])
            pairs.push({first:c.id,second:d.id,status:r.status,shared:r.repeats.map(x=>x.name),candidates:r.stats.candidates,findings:0})
        }))
        return {pairs,publishedCount:0}
    }
    throw Error('Fitur ini tersedia pada instalasi lokal Rona.')
}
function evaluate(cards){
    if(!Array.isArray(cards)||cards.length<2||cards.length>5||new Set(cards.map(c=>c.id)).size!==cards.length)throw Error('Pilih 2–5 kartu berbeda.')
    // Use the same canonical order as normalizeAnalysisCards in src/Engine.php.
    const names=new Map(state.ingredients.filter(i=>i.active).map(i=>[i.id,i.name]))
    const allowed=['Pagi','Siang','Malam']
    cards=cards.map(({id,ingredients,unknown=0,sessions=[]})=>{
        if(typeof id!=='string'||!/^[a-zA-Z0-9_-]{1,64}$/.test(id))throw Error('ID sementara kartu tidak valid.')
        if(!Array.isArray(ingredients)||!Number.isInteger(unknown)||unknown<0||ingredients.length+unknown<1||ingredients.length+unknown>30)throw Error('Setiap kartu memerlukan 1–30 bahan.')
        if(!Array.isArray(sessions)||sessions.length>3||sessions.some(s=>!allowed.includes(s)))throw Error('Pilih sesi Pagi, Siang, atau Malam.')
        return {id,unknown,ingredients:[...new Set(ingredients)].sort((a,b)=>a-b),sessions:allowed.filter(s=>sessions.includes(s))}
    }).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)
    const origins=new Map(),pairs=[],contexts=[],repeats=[],gaps=[]
    let mapped=0,known=0,unknown=0,raw=0,identical=0
    for(const c of cards){
        const entries=new Set(c.ingredients)
        if(entries.size)known++
        mapped+=entries.size
        unknown+=c.unknown||0
        if(c.unknown)gaps.push({card:c.id,mapped:entries.size,unknown:c.unknown})
        for(const id of entries){
            if(!names.has(id))throw Error('ID bahan tidak ada di katalog edisi ini.')
            if(!origins.has(id))origins.set(id,[])
            origins.get(id).push(c.id)
        }
    }
    for(const [id,ids] of origins)if(ids.length>1)repeats.push({id,name:names.get(id),cards:ids})
    repeats.sort((a,b)=>a.id-b.id)
    for(const [index,l] of cards.entries())for(const r of cards.slice(index+1)){
        const shared=l.sessions.filter(s=>r.sessions.includes(s))
        const relation=!l.sessions.length||!r.sessions.length?'unknown':shared.length?'same':'different'
        contexts.push({cards:[l.id,r.id],relation,shared})
        for(const a of new Set(l.ingredients))for(const b of new Set(r.ingredients)){
            raw++
            if(a===b){identical++;continue}
            pairs.push({a,b,cardA:l.id,cardB:r.id,nameA:names.get(a),nameB:names.get(b),status:'uncovered',version:null,checks:[],shared,relation})
        }
    }
    const context=contexts.filter(c=>c.relation!=='unknown').length
    const rounds=[{context,findings:0}]
    if(context)rounds.push({context:0,findings:0})
    return {demo:false,status:known<2?'insufficient':pairs.length?'ok':'repetition_only',repeats,pairs,contexts,gaps,rounds,
        stats:{products:cards.length,productPairs:contexts.length,mapped,unknown,raw,identical,candidates:raw-identical,published:0,evaluated:0,findings:0,rounds:rounds.length}}
}
