import {$,icon,state,read,esc,dialog} from './ui.js'
import {activities,profile,today,offset,dayObject,pretty,journal,allProducts} from './personal-data.js'
import {routineStats} from './personal-routine.js'
const tools=[['pindai','Pindai beberapa produk','scan-text'],['banding','Bandingkan','columns-2'],['anggaran','Anggaran','wallet'],['bpom','Cek BPOM','badge-check'],['asisten','Tanya Rona','messages-square']]
export function featureLinks(){
    return `<nav aria-label="Alat perawatan" class="v3-rail">${tools.map(([key,label,ic])=>`<a href="#${key}"><span>${icon(ic,19)}</span><span>${key==='pindai'?'Pindai 2–5 label':label}${key==='banding'&&read('compare',[]).length?' · '+read('compare',[]).length:''}</span></a>`).join('')}</nav>${dailyHeader()}`
}
const amount=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n)
function dailyHeader(){
    const now=new Date(),n=profile().nickname||state.member?.name?.split(' ')[0]
    const period=now.getHours()<11?'pagi':now.getHours()<15?'siang':now.getHours()<18?'sore':'malam'
    const stats=routineStats(),pct=stats.count?Math.round(100*stats.done/stats.count):0
    const gauge=`<svg viewBox="0 0 48 48" class="u-ring" aria-hidden="true"><circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="19" pathLength="100" stroke-dasharray="${pct} 100"/></svg>`
    return `<section class="u-daily row between">
        <div class="row">${stats.count?`<span class="u-gauge">${gauge}<b>${pct}%</b></span>`:''}
        <h2>${n?'Selamat '+period+', '+esc(n):'Hari ini'}<small>${pretty(today(),true)}</small></h2></div>
        <button class="btn secondary" type="button" data-dashboard>${icon('chart-no-axes-combined',17)} Ringkasan saya</button></section>`
}
function dashboard(){
    const day=today(),r=activities(),notes=journal(),items=allProducts()
    const index=new Map(notes.map(row=>[row.day,row]))
    const week=Array.from({length:7},(_,i)=>offset(day,i-6))
    const done=r.checks[day]||[],steps=r.plan.filter(s=>s.days.includes(dayObject(day).getDay())).sort((a,b)=>a.at.localeCompare(b.at))
    const budget=read('budget',{items:[]}),active=budget.items.filter(v=>v.active!==false)
    const cost=active.reduce((n,v)=>n+v.price*30/v.days,0)
    const seen=week.filter(d=>index.has(d))
    const checks=week.reduce((n,d)=>n+(r.checks[d]?.length||0),0)
    const box=dialog('Ringkasan saya',`<div class="stack u-dashboard">
      <div class="ps-note"><strong>7 hari terakhir</strong>
      <div class="u-week">${week.map(d=>`<div class="${d===day?'u-current':''}"><small>${dayObject(d).toLocaleDateString('id-ID',{weekday:'short'})}</small><b>${Number(d.slice(-2))}</b><span aria-label="${index.has(d)?'Skor '+index.get(d).score:'Tanpa catatan'}">${index.has(d)?index.get(d).score+'/5':'–'}</span></div>`).join('')}</div>
      <div class="row between"><span>${seen.length} hari dicatat · ${checks} langkah selesai</span><a href="#jurnal" class="link">Jurnal ${icon('arrow-up-right',14)}</a></div></div>
      <section><div class="row between"><h3>Jadwal hari ini</h3><a class="link" href="#rutinitas">Buka jadwal ${icon('arrow-up-right',14)}</a></div>
        ${steps.map(step=>`<div class="item row">${icon(done.includes(step.id)?'circle-check':'clock',18)} <b>${esc(step.at)}</b>
        <span class="flex">${esc(items.find(x=>x.id===step.item)?.name||'Produk tidak tersedia')}</span>
        <small>${done.includes(step.id)?'Selesai':esc(step.session)}</small></div>`).join('')||'<p class="muted">Belum ada jadwal hari ini.</p>'}
      </section><section><div class="row between"><h3>Biaya 30 hari</h3><a class="link" href="#anggaran">Atur anggaran ${icon('arrow-up-right',14)}</a></div>
        <p>${active.length?amount(cost)+' · '+active.length+' produk':'Belum ada harga yang dihitung.'}${budget.limit?' <small>Batas '+amount(budget.limit)+'</small>':''}</p></section>
      <a class="btn secondary" href="#cerdas">${icon('sparkles',17)} Lihat rekomendasi</a></div>`)
    box.querySelectorAll('a').forEach(a=>a.onclick=()=>box.close())
}
document.addEventListener('click',e=>{if(e.target.closest('[data-dashboard]'))dashboard()})
export function toolsNav(page){
    const account=$('#account')
    const m=document.createElement('details')
    m.className='v3-menu'
    m.innerHTML=`<summary class="square" aria-label="Semua alat" title="Semua alat">${icon('layout-grid',19)}</summary>
    <div class="panel stack"><button class="link" type="button" data-dashboard>${icon('chart-no-axes-combined')} Ringkasan saya</button>${[['cerdas','Kuis & rekomendasi','sparkles'],...tools,['jelajah','Semua pasangan','network'],['arsip','Arsip','bookmark']].map(([key,label,ic])=>`<a href="#${key}" ${page===key?'aria-current="page"':''}>${icon(ic)}${label}</a>`).join('')}</div>`
    $('.v3-menu',account)?.remove()
    account.prepend(m)
    m.onclick=e=>{if(e.target.closest('a,button'))m.open=false}
    if(state.guestOnly&&!state.member&&!$('#edition')){
        const div=document.createElement('div')
        div.id='edition'
        div.innerHTML=`<span>${icon('shield-check',15)} Mode tamu · Catatan dan foto tersimpan di peramban ini.</span>${state.online?'<a href="#profil">Masuk</a>':''}`
        $('header').append(div)
    }
    if(!state.guestOnly||state.member)$('#edition')?.remove()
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
    <g class="u-halo"><circle cx="302" cy="186" r="175" fill="#fff" opacity=".3"/>
    <ellipse cx="288" cy="150" rx="251" ry="85" stroke="#ffffff" stroke-opacity=".66" fill="none" transform="rotate(-20 288 150)"/>
    <ellipse cx="288" cy="150" rx="244" ry="76" stroke="#ffffff" stroke-opacity=".32" fill="none" transform="rotate(-20 288 150)"/>
    ${[[83,142,7],[382,59,11],[489,172,5],[172,45,5]].map(([x,y,r])=>`<g transform="translate(${x} ${y}) scale(${r})"><path class="u-star" d="M0 -1.4Q.1 -.1 1.1 0Q.1 .1 0 1.4Q-.1 .1 -1.1 0Q-.1 -.1 0 -1.4Z" fill="#fff"/></g>`).join('')}</g>
    <ellipse class="u-shadow" cx="289" cy="280" rx="241" ry="28" fill="url(#vGround)"/>
    <g class="u-bottles">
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
    </g>
    ${[[90,78,20],[424,103,34],[492,145,12],[54,219,11]].map(([cx,cy,r])=>`<g class="v3-dew"><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#vBubble)"/><circle cx="${cx-r*.32}" cy="${cy-r*.42}" r="${r*.15}" fill="white" opacity=".8"/></g>`).join('')}
    </svg>`
}
const motion=matchMedia('(prefers-reduced-motion: no-preference) and (pointer:fine)')
function parallax(e){
    const hero=e.target.closest('.hero')
    if(!hero||!motion.matches||e.pointerType!=='mouse')return
    const bounds=hero.getBoundingClientRect(),exit=e.type==='pointerout'
    if(exit&&hero.contains(e.relatedTarget))return
    const x=exit?0:(e.clientX-bounds.left)/bounds.width-.5
    const y=exit?0:(e.clientY-bounds.top)/bounds.height-.5
    for(const [selector,d] of [['.u-halo',-12],['.u-bottles',15]]){
        const g=$(selector,hero)
        if(!g||!g.animate)continue
        const start=getComputedStyle(g).transform
        for(const animation of g.getAnimations())animation.cancel()
        g.animate([{transform:start},{transform:'translate('+x*d+'px,'+y*d+'px)'}],{duration:380,fill:'forwards',easing:'ease-out'})
    }
}
let frame
document.addEventListener('pointermove',e=>{
    if(!motion.matches||!e.target.closest('.hero'))return
    cancelAnimationFrame(frame)
    frame=requestAnimationFrame(()=>parallax(e))
},{passive:true})
document.addEventListener('pointerout',e=>{
    if(!e.target.closest('.hero'))return
    cancelAnimationFrame(frame);parallax(e)
},{passive:true})
