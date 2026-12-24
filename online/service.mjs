import pairs from './pairs.json' with {type:'json'}

function requireThat(condition,status=422,message='Periksa kembali isianmu.'){
  if(!condition)throw Object.assign(new Error(message),{status})
}
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('')
const projection=m=>m?{id:m.id,name:m.nickname,email:'Profil Rona · ChatGPT',revision:m.revision,syncedAt:m.synced_at}:null
const valid=(s,min,max)=>typeof s==='string'&&s.trim().length>=min&&s.length<=max&&!/[\u0000-\u0008]/.test(s)
function binary(s,min,max){
  if(typeof s!=='string'||s.length>max||s.length<min||s.length%4||/[^a-zA-Z0-9+/=]/.test(s))return false
  try{return atob(s).length}catch{return false}
}
async function payload(request,limit){
  requireThat(+(request.headers.get('content-length')||0)<=limit,413)
  const stream=request.body?.getReader()
  requireThat(stream)
  let total=0,raw='',decoder=new TextDecoder()
  while(true){
    const {done,value}=await stream.read()
    if(done)break
    total+=value.byteLength
    if(total>limit){await stream.cancel();requireThat(false,413)}
    raw+=decoder.decode(value,{stream:true})
  }
  let data
  try{data=JSON.parse(raw+decoder.decode())}catch{requireThat(false,400)}
  requireThat(data&&typeof data==='object'&&!Array.isArray(data))
  return data
}
export async function handle(request,{db,identity,owner,signin,signout}){
  const headers=new Headers({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie'})
  const json=(body,status=200)=>Response.json(body,{headers,status})
  try{
    const url=new URL(request.url), action=url.pathname.split('/').at(-1)
    const post=request.method==='POST'
    requireThat(['GET','POST'].includes(request.method),405)
    if(post)requireThat(request.headers.get('origin')===url.origin&&request.headers.get('x-rona')==='3.1'&&
      request.headers.get('content-type')?.split(';')[0]==='application/json',403,'Permintaan tidak dikenali. Muat ulang Rona.')
    const readOnly=['session','staff'],writeOnly=['register','delete','clear','account','evaluation','control','invite','claim','revoke','submit']
    requireThat(post?!readOnly.includes(action):!writeOnly.includes(action),405)
    const staff=Boolean(owner?.trim()&&identity?.email?.trim().toLowerCase()===owner.trim().toLowerCase())
    if(['staff','control','invite','revoke'].includes(action))requireThat(staff,403,'Akses khusus pemilik situs.')
    const id=identity?.userId?await digest('rona-member-v1/'+identity.userId):null
    if(!['session','evaluation'].includes(action))requireThat(id,401,'Masuk melalui ChatGPT terlebih dahulu.')
    const q=(sql,...args)=>args.length?db.prepare(sql).bind(...args):db.prepare(sql)
    const member=()=>q('SELECT * FROM members WHERE id=?',id).first()
    const now=new Date().toISOString()
    const b=post?await payload(request,action==='sync'?4100000:12000):{}
    const voter=request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-ronaVote=([a-f0-9-]{36})(?:;|$)/)?.[1]
    const open=async()=> (await q("SELECT value FROM controls WHERE key='survey'").first())?.value==='open'
    if(action==='session'){
      const collecting=await open()
      if(collecting&&!voter)headers.append('Set-Cookie','__Host-ronaVote='+crypto.randomUUID()+'; Path=/; Max-Age=15552000; HttpOnly; Secure; SameSite=Lax')
      return json({signedIn:!!id,staff,member:id?projection(await member()):null,signin,signout,collecting})
    }
    if(action==='evaluation'){
      requireThat(voter,409,'Aktifkan kuki dan muat ulang sebelum mengisi.')
      requireThat(await open(),403,'Sesi evaluasi belum dibuka atau sudah berakhir.')
      const {consent,answers,tasks,language}=b
      requireThat(consent===true&&Array.isArray(answers)&&answers.length===10&&answers.every(n=>Number.isInteger(n)&&n>=1&&n<=5))
      requireThat(Array.isArray(tasks)&&tasks.length===5&&tasks.every(x=>typeof x==='boolean')&&['id','en'].includes(language))
      const score=answers.reduce((sum,n,i)=>sum+(i%2?5-n:n-1),0)*2.5
      const result=await q("INSERT OR IGNORE INTO feedback SELECT ?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM controls WHERE key='survey' AND value='open')",
        await digest('rona-survey-31/'+voter),now,JSON.stringify(answers),JSON.stringify(tasks),score,language,'3.1').run()
      requireThat(result.meta.changes,409,'Jawaban sudah diterima dari peramban ini atau sesi sudah ditutup.')
      return json({score,accepted:tasks.filter(Boolean).length})
    }
    if(action==='control'){
      requireThat(typeof b.collecting==='boolean')
      await q("INSERT INTO controls VALUES('survey',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at",b.collecting?'open':'closed',now).run()
      return json({ok:true})
    }
    if(action==='staff'){
      const [responses,assignments,reviews]=await db.batch([
        q('SELECT consent_at,answers,tasks,score,language,version FROM feedback ORDER BY consent_at'),
        q('SELECT id,issued_at,expires,status FROM assignments ORDER BY issued_at DESC'),
        q('SELECT * FROM reviews ORDER BY assignment_id,position')
      ])
      return json({collecting:await open(),feedback:responses.results,assignments:assignments.results,reviews:reviews.results})
    }
    if(action==='invite'){
      const code=crypto.randomUUID()
      const expires=new Date(Date.now()+30*86400000).toISOString()
      await q("INSERT INTO assignments VALUES(?,?,NULL,?,?,'pending')",crypto.randomUUID(),await digest(code),now,expires).run()
      return json({code,expires})
    }
    if(action==='revoke'){
      requireThat(valid(b.id,36,36))
      await q("UPDATE assignments SET status='revoked' WHERE id=?",b.id).run()
      return json({ok:true})
    }
    if(action==='claim'){
      requireThat(b.consent===true&&valid(b.code,36,36))
      const change=await q("UPDATE assignments SET reviewer=?,status='active' WHERE token_digest=? AND reviewer IS NULL AND expires>? AND status='pending' AND NOT EXISTS(SELECT 1 FROM assignments WHERE reviewer=? AND status='active' AND expires>?)",
        id,await digest(b.code),now,id,now).run()
      requireThat(change.meta.changes,409,'Periksa kode, masa berlaku, dan penugasan yang masih aktif.')
      return json({ok:true})
    }
    if(action==='review'||action==='submit'){
      requireThat((action==='submit')===post,405)
      const a=await q("SELECT id,expires FROM assignments WHERE reviewer=? AND status='active' AND expires>? LIMIT 1",id,now).first()
      if(!post){
        if(!a)return json({active:false})
        const {results}=await q('SELECT * FROM reviews WHERE assignment_id=? ORDER BY position',a.id).all()
        return json({active:true,expires:a.expires,items:pairs,reviews:results})
      }
      requireThat(a,403,'Penugasan tidak aktif.')
      const {position,decision,context,reference}=b
      requireThat(Number.isInteger(position)&&pairs[position-1]?.[0]===position)
      requireThat(['accept','revise','reject','insufficient'].includes(decision)&&valid(context,5,1200)&&valid(reference,3,800))
      const [,left,right]=pairs[position-1]
      const update=await q("INSERT INTO reviews SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM assignments WHERE id=? AND reviewer=? AND expires>? AND status='active') ON CONFLICT(assignment_id,position) DO UPDATE SET decision=excluded.decision,context=excluded.context,reference=excluded.reference,reviewed_at=excluded.reviewed_at",
        a.id,position,left,right,decision,context.trim(),reference.trim(),now,a.id,id,now).run()
      requireThat(update.meta.changes,409)
      return json({ok:true})
    }
    if(action==='register'){
      requireThat(b.consent===true&&valid(b.name,1,48))
      const added=await q('INSERT OR IGNORE INTO members(id,nickname,created_at) VALUES(?,?,?)',id,b.name.trim(),now).run()
      requireThat(added.meta.changes,409,'Profil sudah terdaftar. Muat ulang halaman.')
      return json({member:projection(await member())})
    }
    requireThat(['sync','delete','clear','account'].includes(action),404)
    if(!post){
      const [meta,chunks]=await db.batch([q('SELECT * FROM members WHERE id=?',id),q('SELECT payload FROM snapshot_parts WHERE member_id=? ORDER BY part',id)])
      const m=meta.results[0]
      requireThat(m?.synced_at&&chunks.results.length,404,'Belum ada salinan.')
      return json({member:projection(m),snapshotRevision:m.revision,snapshot:{format:1,salt:m.salt,iv:m.iv,data:chunks.results.map(c=>c.payload).join('')}})
    }
    requireThat(b.owner===id,403,'Akun aktif berubah. Muat ulang halaman.')
    const rev=b.revision
    requireThat(Number.isSafeInteger(rev)&&rev>=0)
    const changed=result=>requireThat(result.meta.changes===1,409,'Versi berubah. Muat ulang dan periksa salinan terbaru.')
    if(action==='account'){
      requireThat(valid(b.name,1,48))
      changed(await q('UPDATE members SET nickname=? WHERE id=? AND revision=?',b.name.trim(),id,rev).run())
    }else if(action==='delete'){
      changed(await q('DELETE FROM members WHERE id=? AND revision=?',id,rev).run())
      return json({ok:true})
    }else{
      const box=action==='sync'?b.snapshot:null
      if(action==='sync')requireThat(box?.format===1&&binary(box.salt,24,24)===16&&binary(box.iv,16,16)===12&&binary(box.data,24,4066688)>=17)
      // Batch is transactional. A losing writer cannot touch the winning revision's fragments.
      const ref=crypto.randomUUID()
      const match='EXISTS (SELECT 1 FROM members WHERE id=? AND write_ref=?)'
      const queries=[
        q('UPDATE members SET revision=revision+1,salt=?,iv=?,synced_at=?,write_ref=? WHERE id=? AND revision=?',box?.salt??null,box?.iv??null,box?now:null,ref,id,rev),
        q('DELETE FROM snapshot_parts WHERE member_id=? AND '+match,id,id,ref)]
      if(box)for(let i=0;i<box.data.length;i+=480000)queries.push(q('INSERT INTO snapshot_parts SELECT ?,?,? WHERE '+match,id,i/480000,box.data.slice(i,i+480000),id,ref))
      changed((await db.batch(queries))[0])
      return json({member:{id,revision:rev+1,syncedAt:box?now:null}})
    }
    return json({member:projection(await member())})
  }catch(e){
    return json({message:e.status?e.message:'Layanan akun belum tersedia. Coba lagi nanti.'},e.status||500)
  }
}
