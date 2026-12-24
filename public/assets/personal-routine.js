import {root,esc,icon,sessions,sessionIcon,art,read,toast,confirmAction,state} from './ui.js'
import {productCard} from './mapping.js'
import {activities,today,iso,dayObject,offset,pretty,yearsAgo,field,tools,check,option,save,allProducts,productSelect,modal,notice} from './personal-data.js'

const weekdays=['Min','Sen','Sel','Rab','Kam','Jum','Sab']
const days=[1,2,3,4,5,6,0]
let viewedDate=''
const activeDate=()=>viewedDate||today()
const sessionsAt=['07:00','12:00','20:00']
const placeholder={name:'Produk sudah tidak tersedia',category:'Lainnya'}
const findItem=(items,entry)=>items.find(p=>p.id===entry.item)||placeholder
const dateDiff=(a,b)=>Math.round((dayObject(a)-dayObject(b))/86400000)

export function endDate(entry){
    const dates=[entry.expires]
    if(entry.opened&&entry.pao){
        const d=dayObject(entry.opened),day=d.getDate()
        d.setDate(1)
        d.setMonth(d.getMonth()+entry.pao)
        d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()))
        dates.push(iso(d))
    }
    return dates.filter(Boolean).sort()[0]
}
const pending=(r,day)=>r.plan.filter(step=>step.days.includes(dayObject(day).getDay()))
export function routineStats(day=today()){
    const r=activities(),rows=pending(r,day)
    const open=rows.filter(row=>!r.checks[day]?.includes(row.id)).sort((a,b)=>a.at.localeCompare(b.at))
    const due=r.inventory.filter(v=>endDate(v)&&dateDiff(endDate(v),day)<=30)
    return {count:rows.length,done:rows.length-open.length,next:open[0],expiring:due.length}
}

function dateStrip(day){
    const start=offset(day,-((dayObject(day).getDay()+6)%7))
    const r=activities()
    return `<div class="ps-week">${days.map((value,i)=>{
        const d=offset(start,i),count=pending(r,d).length
        return `<button type="button" data-self="day" data-key="${d}" aria-label="${pretty(d,true)}, ${count} langkah" aria-pressed="${d===day}" class="${d===today()?'today':''}">
            ${weekdays[value]}<b>${Number(d.slice(-2))}</b><span>${count||'–'}</span></button>`
    }).join('')}</div>`
}
function inventoryEntry(entry,items){
    const p=findItem(items,entry),end=endDate(entry),gap=end?dateDiff(end,today()):null
    const status=gap===null?'Tanpa tanggal batas':gap<0?'Lewat '+Math.abs(gap)+' hari':gap===0?'Hari ini':gap+' hari lagi'
    return `<div class="item ps-item">
        <div class="row between"><strong class="flex">${esc(p.name)}</strong>
        ${tools('stock-edit','Ubah catatan kemasan','pencil',entry.id,'square')}
        ${tools('stock-delete','Hapus catatan kemasan','trash-2',entry.id,'square')}</div>
        <small>${entry.opened?'Dibuka '+pretty(entry.opened):'Belum dicatat kapan dibuka'}${entry.pao?' · '+entry.pao+' bulan setelah dibuka':''}</small>
        ${entry.expires?`<small>Tertera di kemasan hingga ${pretty(entry.expires)}</small>`:''}
        <div class="row ps-stocktime"><span class="pill ${gap!==null&&gap<=30?'ps-soon':''}">${status}</span>
        ${end?`<small>${pretty(end)}</small>`:''}</div></div>`
}
function sessionPanel(s,r,items,day){
    const all=r.plan.filter(step=>step.session===s)
    const rows=all.filter(step=>step.days.includes(dayObject(day).getDay()))
    const done=r.checks[day]||[]
    return `<section class="panel ps-session">
        <div class="row between"><h2>${icon(sessionIcon(s),22)} ${s}</h2>
        ${tools('plan-add','Tambah langkah','plus',s,'link')}</div>
        ${rows.map((step,i)=>{
            const p=findItem(items,step),completed=done.includes(step.id)
            return `<div class="ps-step ${completed?'ps-done':''}">
            <label><input type="checkbox" data-check-step="${step.id}" ${check(completed)} ${day>today()?'disabled':''}>
            <span class="ps-box">${completed?icon('check'):i+1}</span>
            <span><strong>${esc(p.name)}</strong>
            <small>${esc(step.at)} · ${step.days.length===7?'Setiap hari':step.days.map(d=>weekdays[d]).join(', ')}${step.remind?' · Pengingat aktif':''}</small>
            ${step.notes?`<small>${esc(step.notes)}</small>`:''}</span></label>
            <div class="ps-actions">
            ${i>0?tools('move-up','Naikkan urutan','arrow-up',step.id,'square'):''}
            ${i<rows.length-1?tools('move-down','Turunkan urutan','arrow-down',step.id,'square'):''}
            ${tools('plan-edit','Ubah jadwal','pencil',step.id,'square')}
            ${tools('plan-delete','Hapus langkah','trash-2',step.id,'square')}</div></div>`
        }).join('')||'<small>Belum ada langkah untuk sesi ini.</small>'}</section>`
}

export function routine(){
    const r=activities(),day=activeDate(),items=allProducts(),stats=routineStats(day)
    const list=[...r.inventory].sort((a,b)=>(endDate(a)||'9999').localeCompare(endDate(b)||'9999'))
    const reminders=r.plan.filter(s=>s.remind)
    root.innerHTML=`<section class="ps">
        <div class="page-title row between"><div><h1>Rutinitas saya</h1><p>Susun jadwal mingguan dan centang setiap langkah yang sudah dilakukan.</p></div>
        <div class="row">${tools('smart-plan','Susun otomatis','list-ordered')}
        ${tools('plan-add','Atur rutinitas','plus','Pagi','btn')}</div></div>
        <div class="ps-layout">
        <div class="stack">
            <section class="panel ps-calendar">
            <div class="row between"><h2>${pretty(day,true)}</h2>
            <div class="row ps-tight">${tools('day','Minggu lalu','chevron-left',offset(day,-7),'square')}
            ${tools('day','Hari ini','',today(),'link')}${tools('day','Minggu depan','chevron-right',offset(day,7),'square')}</div></div>
            ${dateStrip(day)}
            <div class="row between"><strong>${stats.done} dari ${stats.count} langkah selesai</strong>
            <progress class="ps-progress" value="${stats.done}" max="${stats.count||1}"></progress></div>
            ${day>today()?'<small>Centang langkah saat harinya tiba.</small>':''}
            ${stats.count?tools('plan-check','Periksa kombinasi tanggal ini','scan-search',day,'btn secondary'):''}</section>
            ${sessions.map(s=>sessionPanel(s,r,items,day)).join('')}
        </div>
        <aside class="stack"><section class="panel">
            <div class="row between"><h2>Usia produk</h2>${tools('stock-add','Catat kemasan','package-plus','','link')}</div>
            <p class="muted">Catat tanggal dibuka dan batas pemakaian yang tercantum pada kemasan.</p>
            ${list.map(s=>inventoryEntry(s,items)).join('')||'<small>Belum ada kemasan yang dicatat.</small>'}
            ${list.length?'<small class="ps-note">Tanggal acuan memakai batas yang lebih awal. Keterangan ini hanya mengingatkan tanggal.</small>':''}</section>
            <section class="panel"><h2>${icon('bell',22)} Pengingat</h2>
            <p class="muted">Pengingat muncul di Rona saat halaman terbuka. Peramban dapat menundanya saat tab tidak aktif.</p>
            <div class="row">${tools('alarm','Atur pengingat','settings-2','','link')}
            ${reminders.length?tools('snooze','Tunda 10 menit','alarm-clock','','link'):''}</div>
            <small>${lead(r)?lead(r)+' menit sebelum jadwal':'Tepat saat jadwal'}${notifications?' · Notifikasi tab ini aktif':''}${pausedUntil>Date.now()?' · Ditunda hingga '+clock(pausedUntil):''}</small>
            <div class="stack">${reminders.map(v=>`<div><b>${esc(v.at)} · ${esc(findItem(items,v).name)}</b>
            <small>${v.days.map(d=>weekdays[d]).join(', ')}</small></div>`).join('')||'<small>Aktifkan pengingat saat menyusun jadwal.</small>'}
            ${reminders.length?tools('calendar','Unduh kalender (.ics)','calendar-arrow-down'):''}
            <a class="link" href="#jurnal">Buka jurnal ${icon('arrow-up-right',16)}</a></div></section>
        </aside></div></section>`
}

function editPlan(id,session){
    const r=activities(),step=r.plan.find(v=>v.id===id)
    const s=step?.session||session||'Pagi',week=step?.days||days
    const form=modal(step?'Ubah jadwal':'Tambah langkah',`
        ${field('Produk',productSelect(step?.item))}
        <div class="two">${field('Sesi',`<select name="session">${sessions.map(v=>option(v,v,s)).join('')}</select>`)}
        ${field('Jam',`<input type="time" name="at" value="${step?.at||sessionsAt[sessions.indexOf(s)]}" required>`)}</div>
        <fieldset><legend>Ulangi setiap</legend><div class="ps-days">${days.map(n=>`<label><input type="checkbox" name="days" value="${n}" ${check(week.includes(n))}><span>${weekdays[n]}</span></label>`).join('')}</div></fieldset>
        ${field('Catatan (opsional)',`<input name="notes" maxlength="140" placeholder="Misalnya satu langkah setelah toner" value="${esc(step?.notes)}">`)}
        <label class="ps-check"><input type="checkbox" name="remind" ${check(step?.remind)}>Aktifkan pengingat di Rona</label>`,
        'Simpan jadwal',fd=>{
            const chosen=fd.getAll('days').map(Number)
            if(!chosen.length)throw Error('Pilih setidaknya satu hari dalam seminggu.')
            const item=fd.get('item'),session=fd.get('session'),data=activities()
            if(data.plan.some(v=>v.id!==id&&v.item===item&&v.session===session&&chosen.some(n=>v.days.includes(n))))throw Error('Produk ini sudah dijadwalkan pada sesi dan hari yang sama.')
            const next={id:step?.id||crypto.randomUUID(),item,session,days:chosen,notes:fd.get('notes').trim(),at:fd.get('at'),remind:fd.has('remind')}
            if(step)data.plan=data.plan.map(v=>v.id===id?next:v)
            else data.plan.push(next)
            save('routine',data)
            for(let i=0;i<7;i++){
                const candidate=offset(activeDate(),i)
                if(chosen.includes(dayObject(candidate).getDay())){viewedDate=candidate;break}
            }
            routine()
            toast('Jadwal mingguan tersimpan.')
        })
    form.elements.session.onchange=()=>{form.elements.at.value=sessionsAt[sessions.indexOf(form.elements.session.value)]}
}

function editStock(id){
    const entry=activities().inventory.find(v=>v.id===id)
    modal(entry?'Ubah catatan kemasan':'Catat usia produk',`
        ${field('Produk',productSelect(entry?.item))}
        ${field('Tanggal dibuka',`<input type="date" name="opened" min="${yearsAgo(20)}" max="${today()}" value="${entry?.opened||''}">`)}
        ${field('Masa pakai setelah dibuka (bulan)',`<input type="number" name="pao" min="1" max="120" placeholder="Contoh 12 untuk simbol 12M" value="${entry?.pao||''}">`)}
        ${field('Tanggal kedaluwarsa pada kemasan',`<input type="date" name="expires" min="${yearsAgo(20)}" max="${new Date().getFullYear()+30}-12-31" value="${entry?.expires||''}">`)}
        ${notice('Tanggal yang sudah lewat atau tersisa 30 hari akan ditandai dalam daftar.') }`,
        'Simpan kemasan',fd=>{
            const opened=fd.get('opened'),pao=Number(fd.get('pao')),expires=fd.get('expires')
            if(!expires&&!opened)throw Error('Isi tanggal dibuka atau tanggal kedaluwarsa.')
            if(pao&&!opened)throw Error('Isi tanggal dibuka untuk menghitung masa pakai.')
            const r=activities()
            const next={item:fd.get('item'),opened,pao,expires,id:entry?.id||crypto.randomUUID()}
            if(entry)r.inventory=r.inventory.map(v=>v.id===id?next:v)
            else r.inventory.push(next)
            save('routine',r)
            routine()
        })
}

function calendar(){
    const wd=['SU','MO','TU','WE','TH','FR','SA']
    const stamp=new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z'
    const r=activities(),minutes=lead(r)
    const events=r.plan.filter(v=>v.remind).flatMap(step=>{
        let start=today()
        while(!step.days.includes(dayObject(start).getDay()))start=offset(start,1)
        const datetime=start.replaceAll('-','')+'T'+step.at.replace(':','')+'00'
        return ['BEGIN:VEVENT','UID:'+step.id+'@rona.local','DTSTAMP:'+stamp,'DTSTART:'+datetime,'DURATION:PT5M',
          'RRULE:FREQ=WEEKLY;BYDAY='+step.days.map(d=>wd[d]).join(','),'SUMMARY:Rona - Rutinitas '+step.session,
          'BEGIN:VALARM','TRIGGER:'+(minutes?'-':'')+'PT'+minutes+'M','ACTION:DISPLAY','DESCRIPTION:Buka rutinitas Rona','END:VALARM','END:VEVENT']
    })
    const out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Rona//Rutinitas//ID',...events,'END:VCALENDAR',''].join('\r\n')
    const a=document.createElement('a')
    a.download='pengingat-rona.ics'
    a.href=URL.createObjectURL(new Blob([out],{type:'text/calendar'}))
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
    toast('Impor berkas ke kalender untuk pengingat saat Rona ditutup.')
}

export function routineAction(action,id){
    if(action==='alarm')return editAlerts()
    if(action==='snooze'){
        pausedUntil=Date.now()+600000
        alerted.clear()
        routine()
        return toast('Pengingat yang belum selesai ditunda hingga '+clock(pausedUntil)+'.')
    }
    if(action==='plan-check'){
        const saved=read('cards',[]),unique=new Map()
        for(const row of pending(activities(),id)){
            const p=state.products.find(x=>x.slug===row.item)
            const c=saved.find(x=>x.id===row.item)||(p&&productCard(p))
            if(!c)continue
            if(!unique.has(row.item))unique.set(row.item,{...c,sessions:[]})
            const group=unique.get(row.item).sessions
            if(!group.includes(row.session))group.push(row.session)
        }
        const cards=[...unique.values()]
        const html=cards.map((c,i)=>`<label class="item"><input name="pick" type="checkbox" value="${i}" ${i<5?'checked':''}> ${esc(c.name)} · ${esc(c.sessions.join(', '))}</label>`).join('')
        return modal('Periksa rutinitas',`<p>${pretty(id,true)} · Pilih 2–5 produk berbeda yang tersedia di jadwal. Sesi berasal dari jadwal tanggal ini. Tanda selesai dan jam tidak memengaruhi penilaian.</p>${html}`,'Analisis kombinasi',async fd=>{
            const chosen=fd.getAll('pick').map(i=>cards[Number(i)])
            if(chosen.length<2||chosen.length>5)throw Error('Pilih 2–5 produk berbeda. Tambahkan produk ke jadwal jika perlu.')
            await (await import('./results.js')).analyze(false,chosen,'rutinitas')
        })
    }
    if(action==='day'){viewedDate=id;return routine()}
    if(action==='calendar')return calendar()
    if(action==='plan-add')return editPlan(null,id)
    if(action==='plan-edit')return editPlan(id)
    if(action==='stock-add'||action==='stock-edit')return editStock(id)
    if(action==='plan-delete'||action==='stock-delete'){
        const plan=action==='plan-delete'
        return confirmAction(plan?'Hapus langkah mingguan?':'Hapus catatan kemasan?',
            plan?'Langkah dan semua tanda selesainya akan dihapus. Produk tetap tersimpan.':'Kartu produk tidak berubah.','Hapus',()=>{
            const r=activities()
            if(plan){
                r.plan=r.plan.filter(v=>v.id!==id)
                for(const day of Object.keys(r.checks))r.checks[day]=r.checks[day].filter(v=>v!==id)
            }else r.inventory=r.inventory.filter(v=>v.id!==id)
            save('routine',r)
            routine()
        })
    }
    if(action==='move-up'||action==='move-down'){
        const r=activities(),index=r.plan.findIndex(v=>v.id===id),session=r.plan[index]?.session
        const slots=pending(r,activeDate()).filter(v=>v.session===session).map(v=>r.plan.indexOf(v))
        const other=slots[slots.indexOf(index)+(action==='move-up'?-1:1)]
        if(other==null)return
        ;[r.plan[index],r.plan[other]]=[r.plan[other],r.plan[index]]
        save('routine',r)
        routine()
    }
}
export function markStep(input){
    const r=activities(),day=activeDate(),id=input.dataset.checkStep
    if(day>today()||!pending(r,day).some(v=>v.id===id))return
    const done=new Set(r.checks[day]||[])
    input.checked?done.add(id):done.delete(id)
    r.checks[day]=[...done]
    save('routine',r)
    routine()
    root.querySelector('[data-check-step="'+id+'"]')?.focus({preventScroll:true})
}
const alerted=new Set()
let pausedUntil=0,notifications=false
const clock=t=>new Date(t).toTimeString().slice(0,5)
const lead=r=>[0,5,10,15,30,60].includes(r.alerts?.lead)?r.alerts.lead:0
function editAlerts(){
    const r=activities()
    const supported='Notification' in window&&window.isSecureContext
    modal('Atur pengingat',`
        ${field('Waktu pengingat',`<select name="lead">${[0,5,10,15,30,60].map(v=>option(v,v?v+' menit sebelumnya':'Saat jadwal dimulai',lead(r))).join('')}</select>`)}
        ${supported?`<label class="ps-check"><input type="checkbox" name="notify" ${check(notifications)}>Tampilkan notifikasi sistem dari tab ini</label>
        <small>Jika diaktifkan, peramban akan meminta izin bila diperlukan. Notifikasi hanya berisi jumlah langkah, tanpa nama produk. Aktifkan lagi setelah memuat ulang.</small>`:'<small>Notifikasi sistem tidak tersedia di peramban ini.</small>'}
        <small>Aktifkan pengingat di masing-masing langkah. Menunda berlaku untuk seluruh pengingat di tab ini. Berkas .ics mengikuti waktu pengingat tetapi terpisah dari centang dan penundaan di Rona.</small>
        ${pausedUntil>Date.now()?'<label class="ps-check"><input type="checkbox" name="resume">Akhiri jeda pengingat</label>':''}`,
        'Simpan pengingat',async fd=>{
            const requested=supported&&fd.has('notify')
            const granted=requested&&(await Notification.requestPermission().catch(()=>'denied'))==='granted'
            const data=activities()
            data.alerts={lead:Number(fd.get('lead'))}
            save('routine',data)
            notifications=!!granted
            if(fd.has('resume'))pausedUntil=0
            alerted.clear()
            routine()
            toast(requested&&!granted?'Izin notifikasi tidak tersedia. Pengingat di halaman tetap aktif.':'Pengaturan pengingat tersimpan.')
        })
}
export function checkClock(){
    if(Date.now()<pausedUntil)return
    const when=new Date(),day=iso(when)
    const r=activities()
    const due=[]
    for(const date of [day,offset(day,1)]){
        for(const step of pending(r,date)){
            const key=date+step.id+step.at
            if(!step.remind||r.checks[date]?.includes(step.id)||alerted.has(key))continue
            const time=new Date(date+'T'+step.at+':00').getTime()-lead(r)*60000
            if(time<=when.getTime()){due.push(key);alerted.add(key)}
        }
    }
    if(!due.length)return
    const msg=due.length+' langkah rutinitas perlu diingat. Buka jadwal untuk melihat waktunya.'
    toast(msg)
    if(notifications){
        try{
            const note=new Notification('Rona',{body:msg,tag:'rona-routine'})
            note.onclick=()=>{window.focus();location.hash='rutinitas';note.close()}
        }catch{notifications=false}
    }
}

