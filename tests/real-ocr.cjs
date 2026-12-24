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
// First eight additional photos in the original OBF catalog with 12–18 terms,
// excluding the four above. Do not remove difficult images after measurement.
// Transcriptions were checked against the photos before testing. For curved packs
// the OBF transcript helps disambiguate names partly obscured at the edge.
if(process.env.RONA_EXTENDED_OCR==='1')cases.push(
['5410091614041',[.032,.025,.945,.995],'Aqua,Poloxamer 184,Glycerin,Sorbitol,Centaurea Cyanus Flower Extract,Panthenol,Propylene Glycol,Lactic Acid,PEG-40 Hydrogenated Castor Oil,Trideceth-9,Chitosan Glycolate,Tetrasodium EDTA,Pantolactone,BHT,Phenoxyethanol,Sodium Benzoate,Methylparaben,CI 42090'],
['3222472192787',[.055,.15,.97,.89],'Aqua,Propylene Glycol,Olive Oil PEG-7 Esters,Glycerin,Phenoxyethanol,Sodium PEG-7 Olive Oil Carboxylate,Caprylyl Glycol,Benzyl Alcohol,Potassium Sorbate,Tetrasodium EDTA,Panthenol,Centaurea Cyanus Flower Extract,CI 42090'],
['3250390320807',[.023,.17,.999,.999],'Aqua,Glycerin,Decyl Glucoside,PEG-7 Glyceryl Cocoate,Phenoxyethanol,Sodium Benzoate,Sodium Hydroxide,Centaurea Cyanus Flower Water,PPG-1-PEG-9 Lauryl Glycol Ether,Poloxamer 188,Sodium Bicarbonate,Parfum,Tetrasodium EDTA,Citric Acid,CI 42090'],
['3560070890637',[.022,.09,.971,.96],'Aqua,Paraffinum Liquidum,Ceteth-20,Stearic Acid,Sorbitan Stearate,Cetyl Alcohol,Propylene Glycol,Glycerin,Betaine,Phenoxyethanol,Parfum,Methylparaben,Carbomer,Tocopheryl Acetate,Tetrasodium EDTA,Sodium Hydroxide,Tocopherol,Gossypium Herbaceum Extract'],
['3770028605385',[.096,.342,.87,.65],'Aqua,Glycerin,Xanthan Gum,Ascorbyl Glucoside,Shikimic Acid,Alpha-Glucan Oligosaccharide,Sodium Benzoate,Citric Acid,Caprylyl/Capryl Glucoside,Potassium Sorbate,Parfum,Sodium Hyaluronate,Diisopropyl Adipate,Triethyl Citrate'],
['4066447215458',[.076,.846,.94,.969],'Aqua,Niacinamide,Glycerin,Pentylene Glycol,Aloe Barbadensis Leaf Juice,Zinc PCA,Panthenol,Phenoxyethanol,Cellulose Gum,Allantoin,Sodium Benzoate,Citric Acid,Xanthan Gum,Ethylhexylglycerin,Trisodium Ethylenediamine Disuccinate,Sodium Hyaluronate'],
['4066447985474',[.323,.37,.686,.862],'Aqua,Ethylhexyl Stearate,Dicaprylyl Ether,Glycerin,Arginine,Citric Acid,Sucrose Stearate,Phenoxyethanol,Xanthan Gum,Microcrystalline Cellulose,Ceramide NP,Sodium Stearoyl Glutamate,Ethylhexylglycerin,Cellulose Gum,Tocopherol'],
['8683608064227',[.098,.345,.946,.694],'Aqua,Sodium Polyacrylate,Hydrogenated Polydecene,Trideceth-6,Oryza Sativa Bran Oil,Oryza Sativa Bran Extract,Amaranthus Caudatus Seed Extract,Niacinamide,Glycerin,Panthenol,Allantoin,Ethylhexylglycerin,Phenoxyethanol,Tetrasodium EDTA,Sodium Hydroxide'])
const norm=t=>' '+t.toLowerCase().replace(/-\s*\n/g,'').replace(/[^a-z0-9]+/g,' ').trim()+' '
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({viewport:{width:1366,height:960},reducedMotion:'reduce'})
fs.mkdirSync(dest,{recursive:true})
if(process.env.RONA_OCR_BASELINE==='1'){
    // Freeze the 3.0 preprocessing and segmentation with a test-only browser override.
    // The scanner in the application has no test mode.
    await p.route('**/assets/scan.js*',async route=>{
        const response=await route.fetch()
        const js=(await response.text()).replace('await recognizeLabel(worker,canvas,','await legacyOCR(worker,canvas,')
        await route.fulfill({response,body:js+'\nasync function legacyOCR(worker,canvas){await worker.setParameters({tessedit_pageseg_mode:"6"});return (await worker.recognize(forOCR(canvas))).data}'})
    })
}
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
    if(!process.env.RONA_OCR_BASELINE && raw && !await p.locator('#scan-apply').isDisabled())throw Error('Verification required')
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
