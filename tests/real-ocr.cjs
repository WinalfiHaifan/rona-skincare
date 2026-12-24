// Label images © Open Beauty Facts contributors, CC BY-SA 3.0. Manual reference transcription.
// Each crop rectangle was selected by viewing the original label, before scoring.
// A hit is an entire normalized name present in order with word boundaries. Commas are not required.
const {chromium}=require('playwright'),fs=require('fs'),path=require('path')
const dir=process.argv[2],dest=process.argv[3]
const cases=[
['0062600621757',[.337,.25,.585,.385],'Water (eau),Niacinamide,Glycerin,Acetyl Glucosamine,Pentylene Glycol,Dimethicone,Phenoxyethanol,Carbomer,Disodium EDTA,Sodium Hydroxide,Ethylhexylglycerin,Dimethicone/Vinyl Dimethicone Crosspolymer,Amodimethicone'],
['3257984523521',[.01,.125,.99,.9],'Aqua,Poloxamer 184,Glycerin,Sodium Benzoate,Potassium Sorbate,Disodium EDTA,Citric Acid,Paeonia Officinalis Flower Extract,Sodium Hydroxyde'],
['3596710332571',[.033,.093,.995,.97],'Aqua,Poloxamer 184,Glycerin,PEG-40 Hydrogenated Castor Oil,Sodium Benzoate,Parfum,Potassium Sorbate,Citric Acid,Disodium EDTA,Paeonia Officinalis Flower Extract,Sodium Hydroxide'],
['4066447934434',[.052,.074,.945,.39],'Aqua,Glycerin,Cocamidopropyl Betaine,Decyl Glucoside,Coco-Glucoside,Xanthan Gum,Panthenol,Salicylic Acid,Phenoxyethanol,Sodium Chloride,Sodium Benzoate,Glycol Distearate,Potassium Sorbate,Citric Acid']
]
const norm=t=>' '+t.toLowerCase().replace(/-\s*\n/g,'').replace(/[^a-z0-9]+/g,' ').trim()+' '
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:1366,height:960},reducedMotion:'reduce'})
p.setDefaultTimeout(80000)
await p.goto(process.env.RONA_URL||'http://127.0.0.1:8751/')
const results=[]
const wait=async()=>{
    await p.waitForSelector('#scan-image')
    await p.waitForFunction(()=>!document.querySelector('#scan-run').disabled)
    return await p.inputValue('#scan-text')
}
for(const [gtin,rect,source] of cases){
    const names=source.split(',')
    await p.click('[data-act=scan]')
    await p.setInputFiles('#scan-file',path.join(dir,gtin+'.jpg'))
    const raw=await wait()
    await p.click('#scan-crop')
    const {x,y,width,height}=await p.locator('#scan-image').boundingBox()
    await p.mouse.move(x+width*rect[0],y+height*rect[1]);await p.mouse.down()
    await p.mouse.move(x+width*rect[2],y+height*rect[3],{steps:10});await p.mouse.up()
    await p.click('#scan-crop')
    if(!(await p.innerText('#scan-feedback')).includes('dipotong'))throw Error('Crop skipped')
    await p.click('#scan-run')
    const crop=await wait()
    if(gtin==='3257984523521')await p.screenshot({path:path.join(dest,'real-ocr.png')})
    await p.click('#scan-close')
    const score=text=>names.filter(name=>norm(text).includes(norm(name)))
    results.push({gtin,rect,names,raw,crop,before:score(raw),after:score(crop)})
    console.log(gtin,names.length,score(raw).length,score(crop).length)
}
const count=k=>results.reduce((sum,r)=>sum+r[k].length,0)
const report={browser:b.version(),total:count('names'),before:count('before'),after:count('after'),results}
fs.writeFileSync(path.join(dest,'real-ocr.json'),JSON.stringify(report,null,2))
console.log('Total',report.total,report.before,report.after)
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
