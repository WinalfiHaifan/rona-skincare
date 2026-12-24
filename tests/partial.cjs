// Acceptance evidence T-12 via a disposable browser profile and synthetic archive.
const {chromium}=require("playwright"),fs=require('node:fs'),assert=require('node:assert/strict')
const output=process.argv[2] || require('node:path').resolve(__dirname,'../storage/screens')
fs.mkdirSync(output,{recursive:true})
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true})
 try{
  const base='http://127.0.0.1:8751/'
  const page=await browser.newPage({viewport:{width:1366,height:850}})
  page.setDefaultTimeout(7000)
  await page.goto(base)
  await page.waitForSelector('#products')
  const result=await page.evaluate(async()=>{
   const {csrf}=await fetch('/api/catalog').then(r=>r.json())
   const cards=[
     {id:'A',name:'Kartu A',sessions:['Pagi'],entries:[{id:1,name:'X'},{id:3,name:'Z'}]},
     {id:'B',name:'Kartu B',sessions:['Pagi'],entries:[{id:2,name:'Y'},{id:null,name:'Campuran A'}]},
   ].map(c=>({...c,source:'Acuan sintetis T-12',category:'Simulasi'}))
   const payload={cards:cards.map(c=>({id:c.id,ingredients:c.entries.filter(e=>e.id).map(e=>e.id),sessions:c.sessions,unknown:c.entries.filter(e=>!e.id).length}))}
   const req=await fetch('/api/demo',{method:'POST',headers:{'X-CSRF-Token':csrf,'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify(payload)})
   if(!req.ok)throw Error('HTTP '+req.status)
   const result=await req.json(), id=crypto.randomUUID()
   localStorage.setItem('rona.v1.archives',JSON.stringify([{id,cards,time:new Date().toISOString(),result}]))
   return {id,payload,result}
  })
  assert.equal(result.result.stats.findings,1)
  assert.equal(result.result.stats.unknown,1)
  assert.equal(result.result.pairs[0].version.id,'R-X1-v1')
  await page.goto(base+'#arsip/'+result.id)
  await page.waitForSelector('.results-grid .evidence')
  const body=await page.locator('.result').innerText()
  for (const key of ['Campuran A','Kartu B','Kartu A','Belum Terpetakan','X + Y','Sesi Sama','terpenuhi','R-X1','Versi 1','Lampiran D','Batas penerapan'])assert(body.includes(key),key)
  await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo({top:250,behavior:'instant'})})
  await page.screenshot({path:output+'/partial.png',animations:'disabled'})
  fs.writeFileSync(output+'/partial.json',JSON.stringify({test:'T-12',browser:browser.version(),input:result.payload,stats:result.result.stats,ui:body},null,2))
  console.log('PASS T-12. Data parsial dan rincian syarat, versi, sumber, serta asal bahan tampil di arsip sintetis.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
