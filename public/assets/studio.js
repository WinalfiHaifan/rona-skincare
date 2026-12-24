import {$,icon,state,read} from './ui.js'
const tools=[['pindai','Pindai beberapa produk','scan-text'],['banding','Bandingkan','columns-2'],['anggaran','Anggaran','wallet'],['bpom','Cek BPOM','badge-check'],['asisten','Tanya Rona','messages-square']]
export function featureLinks(){
    return `<nav aria-label="Alat perawatan" class="v3-rail">${tools.map(([key,label,ic])=>`<a href="#${key}">${icon(ic,19)}${key==='pindai'?'Pindai 2–5 label':label}${key==='banding'&&read('compare',[]).length?' · '+read('compare',[]).length:''}</a>`).join('')}</nav>`
}
export function toolsNav(page){
    const account=$('#account')
    const m=document.createElement('details')
    m.className='v3-menu'
    m.innerHTML=`<summary class="square" aria-label="Semua alat" title="Semua alat">${icon('layout-grid',19)}</summary>
    <div class="panel stack">${[['cerdas','Kuis & rekomendasi','sparkles'],...tools,['jelajah','Semua pasangan','network'],['arsip','Arsip','bookmark']].map(([key,label,ic])=>`<a href="#${key}" ${page===key?'aria-current="page"':''}>${icon(ic)}${label}</a>`).join('')}</div>`
    account.prepend(m)
    m.onclick=e=>{if(e.target.closest('a'))m.open=false}
    if(state.guestOnly&&!$('#edition')){
        const div=document.createElement('div')
        div.id='edition'
        div.textContent='Edisi daring pribadi · Data tersimpan di peramban ini. Akun, sinkronisasi dan panel staf tersedia di aplikasi lokal.'
        $('header').append(div)
    }
}
document.addEventListener('click',e=>{const m=$('.v3-menu[open]');if(m&&!m.contains(e.target))m.open=false})
document.addEventListener('keydown',e=>{const m=$('.v3-menu[open]');if(m&&e.key==='Escape'){m.open=false;$('summary',m).focus()}})
export function displayArt(){
    return `<svg class="v3-art" viewBox="0 0 550 310" aria-hidden="true">
    <defs>
    <linearGradient id="vGlass"><stop stop-color="#7951ad"/><stop offset=".06" stop-color="#ad8cdc"/><stop offset=".19" stop-color="#e0cdf8"/><stop offset=".37" stop-color="#c7a9ea"/><stop offset=".8" stop-color="#9771cb"/><stop offset=".96" stop-color="#7043a8"/><stop offset="1" stop-color="#c5a8e5"/></linearGradient>
    <linearGradient id="vIvory"><stop stop-color="#d6c4da"/><stop offset=".14" stop-color="#fcf5fa"/><stop offset=".33" stop-color="#fffefa"/><stop offset=".78" stop-color="#f2e4ef"/><stop offset=".96" stop-color="#d5bdd7"/><stop offset="1" stop-color="#f7f1fa"/></linearGradient>
    <linearGradient id="vMetal"><stop stop-color="#836887"/><stop offset=".15" stop-color="#d2b7c6"/><stop offset=".24" stop-color="#fff"/><stop offset=".38" stop-color="#ead9dd"/><stop offset=".77" stop-color="#aa8b9a"/><stop offset=".88" stop-color="#e7d5d6"/><stop offset="1" stop-color="#947588"/></linearGradient>
    <radialGradient id="vGround"><stop stop-color="#573772" stop-opacity=".35"/><stop offset="1" stop-color="#764b8c" stop-opacity="0"/></radialGradient>
    <radialGradient id="vBubble" cx=".35" cy=".3" r=".73"><stop stop-color="white" stop-opacity=".6"/><stop offset=".72" stop-color="#fbf5ff" stop-opacity=".12"/><stop offset=".96" stop-color="#bca4d8" stop-opacity=".5"/><stop offset="1" stop-color="white"/></radialGradient>
    </defs>
    <circle cx="314" cy="200" r="192" fill="#fff" opacity=".28"/><ellipse cx="304" cy="270" rx="240" ry="28" fill="url(#vGround)"/>
    <g class="v3-moist"><g transform="translate(220 24) rotate(6 52 125)">
    <rect x="18" y="16" width="63" height="14" rx="6" fill="url(#vMetal)"/>
    <path d="M36 19V5Q34 0 43 0H100Q112 0 113 10L74 12V20" fill="url(#vIvory)"/>
    <rect x="16" y="26" width="67" height="35" rx="4" fill="url(#vIvory)"/>
    <rect x="0" y="60" width="101" height="182" rx="18" fill="url(#vIvory)"/>
    <rect y="103" width="101" height="74" fill="#f0e9f7" opacity=".5"/>
    <text text-anchor="middle" x="50" y="135" fill="#614281" font-family="Fraunces" font-size="24">Rona</text><text text-anchor="middle" x="50" y="154" fill="#785693" font-size="8" letter-spacing="1">PEMBERSIH</text>
    </g></g>
    <g class="v3-serum"><g transform="translate(111 100) rotate(-10 44 125)">
    <rect x="30" y="0" width="25" height="49" rx="13" fill="url(#vIvory)"/>
    <rect x="15" y="33" width="55" height="28" rx="4" fill="url(#vMetal)"/>
    <path d="M17 61H68Q68 72 76 75Q85 80 85 91V158Q85 169 75 169H10Q0 169 0 158V91Q0 80 9 75Q17 72 17 61Z" fill="url(#vGlass)"/>
    <path d="M11 92V146" stroke="white" stroke-width="3" opacity=".35" stroke-linecap="round"/>
    <text x="43" y="119" font-size="21" text-anchor="middle" font-family="Fraunces" fill="#4b2878">Rona</text><text x="43" y="135" font-size="7" text-anchor="middle" fill="#4b2878" letter-spacing="1.6">SERUM</text></g></g>
    <g class="v3-cream"><g transform="translate(313 171)">
    <rect y="19" width="150" height="83" rx="23" fill="url(#vGlass)"/>
    <rect x="-2" y="4" width="154" height="32" rx="7" fill="url(#vIvory)"/>
    <ellipse cx="75" cy="5" rx="75" ry="5" fill="#fff9fd"/>
    <rect x="3" y="35" width="144" height="4" rx="2" fill="url(#vMetal)"/>
    <text x="75" y="69" font-size="23" text-anchor="middle" font-family="Fraunces" fill="#452264">Rona</text><text x="75" y="84" font-size="8" text-anchor="middle" fill="#452264" letter-spacing="1">PELEMBAP</text></g></g>
    ${[[90,78,20],[424,103,34],[492,145,12],[54,219,11]].map(([cx,cy,r])=>`<g class="v3-dew"><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#vBubble)"/><circle cx="${cx-r*.32}" cy="${cy-r*.42}" r="${r*.15}" fill="white" opacity=".8"/></g>`).join('')}
    </svg>`
}
