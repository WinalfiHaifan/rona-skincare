// Local fixture only. Simulate identity in-process, with an isolated database.
import {createRequire} from 'node:module'
import {strict as assert} from 'node:assert'
import {db,sqlite} from './test-d1.mjs'
import {handle} from '../online/service.mjs'
import {mkdirSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)('playwright')
const addr='http://127.0.0.1:18873/'
const out=process.argv[2]
if(out)mkdirSync(out,{recursive:true})
const br=await chromium.launch({channel:'chrome'})
const errors=[]
async function page(actor,width=1370){
    const p=await br.newPage({viewport:{width,height:940},serviceWorkers:'block',reducedMotion:'reduce'})
    p.setDefaultTimeout(25000)
    p.on('pageerror',e=>errors.push(e.message))
    await p.route('**/cloud/*',async route=>{
        const r=route.request(), headers=await r.allHeaders()
        assert.equal(new URL(r.url()).origin,new URL(addr).origin)
        const req=new Request(r.url(),{headers,method:r.method(),body:r.postData()})
        const res=await handle(req,{db,owner:'owner@example.invalid',identity:actor?{userId:actor,email:actor+'@example.invalid'}:null,signin:'/signin-with-chatgpt',signout:'/signout-with-chatgpt'})
        await route.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()})
    })
    return p
}
const click=(p,k)=>p.click('[data-self="ac-'+k+'"]')
const submit=async p=>{
    await p.check('dialog[open] input[type=checkbox]:required')
    await Promise.all([p.waitForEvent('load'),p.click('dialog[open] button[type=submit]')])
}
const snap=async(p,key)=>{
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),key+' overflow')
    if(out)await p.screenshot({path:out+'/'+key+'.png',animations:'disabled'})
}
let current
try{
    const p=current=await page('member')
    await p.goto(addr+'#profil')
    await click(p,'activate')
    await p.fill('dialog[open] input[name=name]','Contoh')
    await submit(p)
    await p.waitForSelector('[data-self=ac-push]')
    console.log('PASS activation')
    await snap(p,'sample-member')
    const key=await p.evaluate(async()=> (await import('/assets/ui.js')).storageKey('profile'))
    await p.evaluate(k=>localStorage.setItem(k,JSON.stringify({nickname:'Catatan Contoh'})),key)
    await click(p,'push')
    const phrase='testing-only-'+crypto.randomUUID()
    for(const field of ['secret','repeat'])await p.fill('dialog[open] input[name='+field+']',phrase)
    await submit(p)
    assert(!JSON.stringify(sqlite.prepare('SELECT * FROM snapshot_parts').all()).includes('Catatan Contoh'))
    const q=current=await page('member',360)
    await q.goto(addr+'#profil')
    await click(q,'pull')
    await q.fill('dialog[open] input[name=secret]',phrase)
    await submit(q)
    await q.waitForSelector('[data-self=ac-push]')
    assert.equal(JSON.parse(await q.evaluate(k=>localStorage.getItem(k),key)).nickname,'Catatan Contoh')
    await snap(q,'sample-restore')
    console.log('PASS encrypted upload and download in two isolated browser contexts')
    const o=current=await page('owner')
    await o.goto(addr+'#staf')
    await o.click('#toggle-survey')
    await o.getByText('Tutup sesi',{exact:true}).waitFor()
    await o.click('#issue')
    const code=await o.textContent('#ticket code')
    const e=current=await page('reviewer')
    await e.goto(addr+'#telaah')
    await e.fill('#claim input[type=text]',code)
    await e.check('#claim input[type=checkbox]')
    await e.click('#claim button')
    await e.waitForSelector('#sheet')
    await snap(e,'sample-review')
    await e.selectOption('#sheet [name=decision]','insufficient')
    await e.fill('#sheet [name=context]','Isian uji antarmuka')
    await e.fill('#sheet [name=reference]','Contoh pengujian')
    await e.click('#sheet button')
    await e.getByText('1 dari 50 tersimpan').waitFor()
    console.log('PASS invitation and review')
    const g=current=await page(null,360)
    await g.goto(addr+'#evaluasi')
    await g.waitForSelector('#eval-form')
    await g.evaluate(()=>{for(const field of document.querySelectorAll('fieldset'))field.querySelector('input').click()})
    await g.check('#eval-form input[type=checkbox]')
    await g.click('#eval-form button')
    await g.getByText('Terima kasih').waitFor()
    await o.reload()
    current=o
    await o.waitForSelector('#csv-survey')
    await snap(o,'sample-staff')
    assert.deepEqual(await o.locator('.cloud-big').allTextContents(),['1','50.0'])
    for(const k of ['survey','review']){
        const [download]=await Promise.all([o.waitForEvent('download'),o.click('#csv-'+k)])
        assert(download.suggestedFilename().endsWith('.csv'))
    }
    console.log('PASS test survey, score, staff totals and two downloads')
    await g.goto(addr+'#analisis')
    await g.click('[data-language]')
    await g.getByText('Analyze combination').first().waitFor()
    await snap(g,'mobile-en')
    await g.getByText('Analyze combination').first().click()
    await g.getByText('Analysis results',{exact:true}).first().waitFor()
    await snap(g,'results-en')
    console.log('PASS English mobile navigation and results')
    assert.deepEqual(errors,[])
}catch(error){
    console.error(error.message,errors)
    if(current)console.log((await current.locator('body').innerText()).slice(-370))
    process.exitCode=1
}finally{sqlite.close();await br.close()}
