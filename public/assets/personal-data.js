import {state,read,persist,icon,esc,dialog,close,toast} from './ui.js'

export const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
export const today=()=>iso(new Date())
export const dayObject=day=>new Date(day+'T12:00:00')
export const offset=(day,n)=>{const d=dayObject(day);d.setDate(d.getDate()+n);return iso(d)}
export const pretty=(day,weekday=false)=>dayObject(day).toLocaleDateString('id-ID',{weekday:weekday?'long':undefined,day:'numeric',month:'long',year:'numeric'})
export const yearsAgo=years=>String(new Date().getFullYear()-years)+'-01-01'
export const check=(test)=>test?'checked':''
export const selected=(test)=>test?'selected':''
export const field=(title,body)=>`<label class="field">${title}${body}</label>`
export const tools=(action,title,symbol,id='',style='btn secondary')=>`<button type="button" class="${style}" data-self="${action}" data-key="${esc(id)}" aria-label="${esc(title)}" title="${esc(title)}">${symbol?icon(symbol,17):''}${style==='square'?'':esc(title)}</button>`
export const option=(value,label,current)=>`<option value="${esc(value)}" ${selected(value===current)}>${esc(label)}</option>`
export const save=(key,value)=>{if(!persist(key,value))throw Error('Data gagal disimpan. Periksa ruang penyimpanan peramban.')}
export const cards=()=>read('cards',[])
export const favoriteIds=()=>read('favorites',[])
export const profile=()=>read('profile',{})
export const activities=()=>({plan:[],inventory:[],checks:{},...read('routine',{})})
export const journal=()=>read('journal',[])
export const isFavorite=id=>favoriteIds().includes(id)
export const favoriteButton=(id,label)=> {
    const active=isFavorite(id)
    const text=(active?'Hapus dari favorit':'Tambahkan ke favorit')+' '+label
    return `<button type="button" data-fav="${esc(id)}" data-label="${esc(label)}" aria-label="${esc(text)}" title="${esc(text)}" class="square ps-favorite" aria-pressed="${active}">${icon('heart',18)}</button>`
}
export const allProducts=()=>[
    ...cards().map(c=>({id:c.id,name:c.name,category:c.category,custom:true})),
    ...(state.products||[]).map(p=>({id:p.slug,name:p.brand+' '+p.name,category:p.category}))
]
export function productSelect(current='',optional=false){
    const products=allProducts(),favorites=favoriteIds()
    const list=products.filter(p=>favorites.includes(p.id))
    function group(name,entries){
        return entries.length?`<optgroup label="${name}">${entries.map(p=>option(p.id,p.name+' · '+p.category,current)).join('')}</optgroup>`:''
    }
    return `<select name="item" ${optional?'':'required'}>${option('',optional?'Tanpa produk terkait':'Pilih produk','')}
        ${group('Favorit',list)}${group('Produk saya',products.filter(p=>p.custom&&!favorites.includes(p.id)))}
        ${group('Katalog produk',products.filter(p=>!p.custom&&!favorites.includes(p.id)))}</select>`
}
export function modal(title,fields,submit,onSubmit,destructive=false){
    const box=dialog(title,`<form class="stack ps-form">
        ${fields}<span role="alert" class="error"></span>
        <div class="row end"><button type="button" data-act="close" class="btn secondary">Batal</button>
        <button type="submit" class="btn ${destructive?'danger':''}">${esc(submit)}</button></div></form>`)
    const form=box.querySelector('form'),error=form.querySelector('[role=alert]')
    form.onsubmit=async e=>{
        e.preventDefault()
        const button=form.querySelector('[type=submit]')
        button.disabled=true
        error.textContent=''
        try{
            await onSubmit(new FormData(form),form)
            if(form.isConnected&&box.open)close()
        }catch(e){
            error.textContent=e.message
            error.scrollIntoView({block:'nearest'})
            if(!form.isConnected)toast(e.message)
        }finally{button.disabled=false}
    }
    return form
}
export const notice=msg=>`<div class="ps-note">${esc(msg)}</div>`

