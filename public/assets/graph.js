import {$,esc,icon} from './ui.js'
export const signals={unknown:'Belum ada temuan',repeat:'Bahan berulang',info:'Informasi dari aturan',supported:'Didukung sesuai konteks',caution:'Perlu perhatian',avoid:'Perlu dihindari sesuai konteks'}
export function graph(result,cards,versionInfo){
    const rank=['avoid','caution','supported','info']
    const points=cards.map((c,i)=>{
        const angle=2*Math.PI*i/cards.length-(cards.length===2?Math.PI:Math.PI/2)
        return {x:180+128*Math.cos(angle),y:(cards.length===2?56:135)+95*Math.sin(angle),id:c.id,name:c.name}
    })
    const edges=result.contexts.map(ctx=>{
        const [a,b]=ctx.cards.map(id=>points.findIndex(c=>c.id===id)).sort((x,y)=>x-y)
        const matches=result.pairs.filter(p=>ctx.cards.includes(p.cardA)&&ctx.cards.includes(p.cardB))
        const shared=result.repeats.filter(r=>ctx.cards.every(id=>r.cards.includes(id))).map(r=>r.name)
        const hit=matches.filter(p=>p.status==='matched')
        const signal=rank.find(k=>hit.some(p=>(p.version?.signal||'info')===k))||(shared.length?'repeat':'unknown')
        return {a,b,ctx,shared,hit,matches,signal}
    })
    edges.sort((x,y)=>x.a-y.a||x.b-y.b)
    if(!edges.length)return
    const area=$('#graph')
    area.innerHTML=`<div class="graph-net"><h2>${icon('waypoints',21)} Peta kombinasi</h2><svg viewBox="0 0 360 ${cards.length===2?'112':'270'}" aria-label="Diagram pasangan produk" role="group">
        ${edges.map(({a,b,signal},i)=>`<g class="edge ${signal}" data-edge="${i}" role="button" tabindex="0" aria-label="Produk ${a+1} dan ${b+1}, ${signals[signal]}">
        ${['base','touch'].map(cls=>`<line class="${cls}" x1="${points[a].x}" y1="${points[a].y}" x2="${points[b].x}" y2="${points[b].y}"/>`).join('')}</g>`).join('')}
        ${points.map(({x,y,name},i)=>`<g class="node" transform="translate(${x} ${y})"><title>${esc(name)}</title><circle r="20"/><text text-anchor="middle" y="6">${i+1}</text></g>`).join('')}
        </svg><div class="graph-keys">${points.map(({name},i)=>`<div><b>${i+1}</b> ${esc(name)}</div>`).join('')}</div></div>
        <div class="graph-side"><div class="row">${edges.map(({a,b,signal},i)=>`<button class="edge-btn ${signal}" data-edge="${i}">${a+1} + ${b+1}</button>`).join('')}</div><div id="edge-details" aria-live="polite"></div></div>`
    function choose(i){
        const {a,b,ctx,shared,matches,hit,signal}=edges[i]
        area.querySelectorAll('[data-edge]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.edge===String(i))))
        const overlap=ctx.shared?.length?'Sesi bersama · '+ctx.shared.join(', '):ctx.relation==='different'?'Sesi berbeda':'Sesi belum lengkap'
        $('#edge-details').innerHTML=`<h3>${esc(points[a].name)} × ${esc(points[b].name)}</h3>
            <p class="graph-status ${signal}">${signals[signal]}</p>
            <small>${esc(overlap)} · ${hit.length} temuan aturan</small>
            <p>${shared.length?'Bahan berulang · '+esc(shared.join(', ')):'Tidak ditemukan pengulangan pada bahan yang terpetakan.'}</p>
            ${hit.map(p=>`<details><summary>${esc(p.nameA)} + ${esc(p.nameB)} · ${signals[p.version.signal]||signals.info}</summary>${versionInfo(p)}</details>`).join('')}
            ${!hit.length?`<p class="muted">${!matches.length?'Tidak tersedia pasangan bahan berbeda.':!matches.some(p=>p.version)?'Belum ada aturan terbit untuk pasangan bahan ini.':'Syarat aturan belum terpenuhi atau data belum cukup.'} Ketiadaan temuan tidak menjamin keamanan.</p>`:''}
            <details><summary>Cara membaca peta</summary><p>Nomor mewakili produk. Pilih garis atau tombol pasangan. Bila lebih dari satu aturan terpenuhi, warna mengutamakan kategori dihindari, perhatian, didukung, lalu informasi. Periksa semua batas penerapan.</p>
            ${Object.entries(signals).map(([s,t])=>`<div class="graph-status ${s}">${t}</div>`).join('')}</details>`
    }
    area.querySelectorAll('[data-edge]').forEach(el=>{
        el.onclick=()=>choose(el.dataset.edge)
        if(el.tagName==='g')el.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(el.dataset.edge)}}
    })
    choose(0)
}
