import {state,esc,icon} from './ui.js'

export const norm=term=>term.trim().replace(/\s+/g,' ').toLowerCase()
// Literal matches supplement the ID-based analysis. They never enter rule evaluation.
export function sharedLabelTerms(labels) {
    const counts=new Map(),spellings=new Map()
    for(const label of labels){
        const unique=new Set()
        for(const term of label.ingredients){
            const key=norm(term)
            if(!spellings.has(key))spellings.set(key,term)
            unique.add(key)
        }
        for(const key of unique)counts.set(key,(counts.get(key)||0)+1)
    }
    return [...counts].filter(([,count])=>count>1).map(([k])=>spellings.get(k)).sort((a,b)=>a.localeCompare(b))
}
export const scopeText=s=>s==='full'?'Komposisi lengkap di sumber':s==='highlights'?'Bahan pilihan':s==='community'?'Daftar bahan komunitas, belum diverifikasi':s==='local'?'Data lokal, belum diverifikasi':'Komposisi dari pengguna'
export function parseLabel(input){
    const terms=[]
    let depth=0, term=''
    // Numeric locants such as 1,2-Hexanediol and parenthetic INCI groups
    // contain commas that are not separators between ingredients.
    const save=()=>{
        const v=term.trim().replace(/\.$/,'')
        if(v&&!terms.some(t=>norm(t)===norm(v)))terms.push(v)
        term=''
    }
    input=input.replace(/^\s*(ingredients?|komposisi|kandungan)\s*:\s*/i,'')
    for(let i=0;i<input.length;i++){
        const c=input[i]
        if(c==='(')depth++
        if(c===')')depth=Math.max(0,depth-1)
        if(!depth && (';\n•'.includes(c) || (c===','&&!(/\d/.test(input[i-1])&&/\d/.test(input[i+1])))))save()
        else term+=c
    }
    save()
    return terms
}
export function mapTerms(terms){
    const lookup=new Map()
    for(const i of state.ingredients)for(const name of [i.name,...i.aliases])lookup.set(norm(name),i)
    const matched=new Map(),outside=[]
    for(const term of terms){
        const item=lookup.get(norm(term))
        if(item) matched.set(item.id,{id:item.id,name:item.name})
        else outside.push(term)
    }
    return {entries:[...matched.values()],outside}
}
export function productCard(product){
    const {entries,outside}=mapTerms(product.ingredients)
    return {
        id:product.slug,name:product.brand+' '+product.name,category:product.category,source:product.url,
        sessions:[],entries,
        label:{slug:product.slug,ingredients:product.ingredients,outside,barcode:product.barcode,scope:product.local?'local':product.scope==='highlights'?'highlights':product.reviewed===false?'community':product.scope,partial:product.scope==='highlights',market:product.market,checked:product.checked,section:product.sourceSection,url:product.url}
    }
}
export function composition(label) {
    if(!label)return ''
    const link=/^https:\/\//i.test(label.url||'')?`<a class="link" href="${esc(label.url)}" target="_blank" rel="noopener noreferrer">Lihat sumber ${icon('external-link',14)}</a>`:''
    return `<div class="composition"><div class="row between"><strong>${scopeText(label.scope)}</strong>${link}</div>
    ${label.market?`<small>${esc(label.market)} · ${esc(label.section)} · Dicatat ${esc(label.checked)}</small>`:''}
    <p class="muted">${label.ingredients.length} istilah, ${label.outside.length} di luar katalog saat pemetaan. ${label.scope==='highlights'||label.partial?'Sumber hanya menampilkan sebagian bahan. ':''}Daftar ini diurutkan menurut abjad. Cocokkan dengan kemasan karena formula dapat berubah.</p>
    <div class="terms">${[...label.ingredients].sort((a,b)=>a.localeCompare(b)).map(s=>`<span class="${label.outside.includes(s)?'outside':'recognized'}">${esc(s)}</span>`).join('')}</div></div>`
}
