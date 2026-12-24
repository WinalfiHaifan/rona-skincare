// Keep translation local. Never send labels, form contents or journal entries to a translator.
const html=document.documentElement
try{html.lang=localStorage.getItem('rona.lang')==='en'?'en':'id'}catch{}
document.addEventListener('click',e=>{
    if(!e.target.closest('[data-language]'))return
    try{localStorage.setItem('rona.lang',html.lang==='en'?'id':'en');location.reload()}
    catch{e.target.title='Aktifkan penyimpanan peramban untuk mengganti bahasa.'}
})
if(html.lang==='en')import('./en.js').then(({default:labels})=>{
    document.title='Rona 3.1 · Skincare analysis and routines'
    const patterns=[
        [/^Jelajahi ([\d.]+) produk$/,'Explore $1 products'],
        [/^([\d.]+) produk dari (\d+) merek\. Pilih 2–5 produk untuk dibandingkan\.$/,'$1 products from $2 brands. Select 2–5 products to compare.'],
        [/^([\d.]+) hasil dari ([\d.]+) catatan · menampilkan hingga (\d+) hasil$/,'$1 of $2 entries · showing up to $3'],
        [/^([\d.]+) dari ([\d.]+) langkah selesai$/,'$1 of $2 steps complete'],
        [/^([\d.]+) bahan ditemukan$/,'$1 ingredients found'],
        [/^([\d.]+) bahan$/,'$1 ingredients'],
        [/^([\d.]+) catatan$/,'$1 entries'],
        [/^([\d. /]+) produk$/,'$1 products'],
        [/^Selamat (pagi|siang|sore|malam), /,'Hello, '],
        [/^Komposisi lengkap di sumber · (\d+) nama$/,'Full list at source · $1 names'],
        [/^Tambahkan ke favorit /,'Add to favorites '],[/^Hapus dari favorit /,'Remove from favorites '],
        [/^Pilih /,'Select '],[/^Salin dan edit /,'Copy and edit '],[/^Keluarkan /,'Remove '],[/^Komposisi /,'Ingredients for ']
    ]
    const calendar=Object.fromEntries('Senin Selasa Rabu Kamis Jumat Sabtu Minggu Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember'.split(' ').map((d,i)=>[d,'Monday Tuesday Wednesday Thursday Friday Saturday Sunday January February March April May June July August September October November December'.split(' ')[i]]))
    function translate(s){
        if(!s||s.length>800)return s
        const key=s.trim()
        if(!key)return s
        if(Object.hasOwn(labels,key))return s.replace(key,()=>labels[key])
        if(/\d{4}/.test(key)&&/\b(Januari|Februari|Maret|April|Mei|Juni|Juli|Agustus|September|Oktober|November|Desember)\b/.test(key)){
            return s.replace(/[A-Za-z]+/g,w=>Object.hasOwn(calendar,w)?calendar[w]:w).replace('belum dicatat','no entry').replace('langkah','steps')
        }
        for(const [pattern,value] of patterns)if(pattern.test(key))return s.replace(key,()=>key.replace(pattern,value))
        return s
    }
    const attrs=['aria-label','placeholder','title']
    const skip='[translate=no],script,style,code,pre,textarea,svg,.question,.answer,.pname,.ps-entry-text'
    function walk(n){
        if(n.nodeType===3){
            if(n.parentElement?.closest(skip)||!n.data.trim())return
            const t=translate(n.data)
            if(t!==n.data){
                if(n.parentElement?.matches('option:not([value])'))n.parentElement.value=n.parentElement.value
                n.data=t
            }
        }else if(n.nodeType===1&&!n.matches(skip)){
            for(const k of attrs)if(n.hasAttribute(k)){
                const s=n.getAttribute(k),v=translate(s)
                if(v!==s)n.setAttribute(k,v)
            }
            for(const child of n.childNodes)walk(child)
        }
    }
    walk(document.body)
    new MutationObserver(changes=>{
        for(const m of changes){
            if(m.type==='childList'){for(const n of m.addedNodes)if(n.isConnected)walk(n)}
            else if(m.target.isConnected)walk(m.target)
        }
    }).observe(document.body,{childList:true,subtree:true,characterData:true,attributeFilter:attrs})
})
