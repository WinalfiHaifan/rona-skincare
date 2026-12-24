/*
 * Controlled OCR comparison on the same twelve packs, Chrome and viewport.
 * Image credits © Open Beauty Facts contributors, CC BY-SA 3.0
 * https://creativecommons.org/licenses/by-sa/3.0/
 * Per-image attribution, full URL and SHA-256 in real-ocr-sources.json.
 * From skincare with Playwright installed and a clean local Rona running:
 * node tests/real-ocr31.cjs ../evidence/ocr
 * Add --summarize to verify existing results, without browser or image download.
 * Temporary source photos are kept outside the webroot. No upload takes place.
 */
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const crypto=require('node:crypto'),{spawnSync}=require('node:child_process')
const root=path.resolve(process.argv[2]||'../evidence/ocr')
const labels=path.join(root,'labels')
const manifest=require('./real-ocr-sources.json')
const input=require('../data/extended-products.json').slice(0,520)
const existing=['0062600621757','3257984523521','3596710332571','4066447934434']
const additions=input.filter(p=>!existing.includes(p.barcode)&&p.ingredients.length>=12&&p.ingredients.length<=18).slice(0,8).map(p=>p.barcode)
const totals=(rows,key)=>rows.reduce((t,r)=>t+r[key].length,0)
const checksum=bytes=>crypto.createHash('sha256').update(bytes).digest('hex')
const summarize=process.argv.includes('--summarize')
async function main(){
    const order=[...existing,...additions]
    assert.deepEqual(manifest.map(p=>p.gtin).sort(),[...order].sort())
    fs.mkdirSync(labels,{recursive:true})
    for(const p of manifest){
        const source=input.find(it=>it.barcode===p.gtin)
        assert.equal(source.url,p.source)
        assert.equal(source.ingredientImage.replace('.200.jpg','.full.jpg'),p.image)
        assert.equal(new URL(p.image).origin,'https://images.openbeautyfacts.org')
        const file=path.join(labels,p.gtin+'.jpg')
        if(!fs.existsSync(file)&&!summarize){
            const resp=await fetch(p.image,{headers:{'User-Agent':'Rona/3.1 (student label OCR evaluation)'},signal:AbortSignal.timeout(30000)})
            assert.equal(resp.status,200,'Foto tidak dapat diambil. Hentikan tanpa mengganti sampel.')
            const body=Buffer.from(await resp.arrayBuffer())
            assert.equal(checksum(body),p.sha256,'Foto berubah sejak pengujian')
            fs.writeFileSync(file,body,{flag:'wx'})
            await new Promise(resolve=>setTimeout(resolve,400))
        }
        assert.equal(checksum(fs.readFileSync(file)),p.sha256)
    }
    const report={sample:'4 awal dan 8 tambahan berurutan, tanpa penggantian',measure:'Nama acuan utuh yang ada dalam teks OCR ternormalisasi sebelum pemetaan',records:[]}
    for(const mode of ['baseline','actual']){
        const dest=path.join(root,mode)
        if(!summarize){
            const env={...process.env,RONA_EXTENDED_OCR:'1'}
            if(mode==='baseline')env.RONA_OCR_BASELINE='1'
            else delete env.RONA_OCR_BASELINE
            const child=spawnSync(process.execPath,[path.join(__dirname,'real-ocr.cjs'),labels,dest],{env,stdio:'inherit'})
            assert.equal(child.status,0,mode)
        }
        const data=JSON.parse(fs.readFileSync(path.join(dest,'real-ocr.json'),'utf8'))
        assert.deepEqual(data.results.map(r=>r.gtin),order)
        if(mode==='baseline'){
            report.browser=data.browser
            report.records=data.results.map(({gtin,rect,names})=>({gtin,rect,names}))
        }else assert.equal(data.browser,report.browser)
        for(const [i,r] of data.results.entries()){
            const row=report.records[i]
            assert.deepEqual([r.names,r.rect],[row.names,row.rect])
            row[mode]=[r.before.length,r.after.length]
        }
        for(const key of ['names','before','after'])assert.equal(totals(data.results,key),data[key==='names'?'total':key])
        const summary=rows=>({names:totals(rows,'names'),raw:totals(rows,'before'),cropped:totals(rows,'after')})
        report[mode]={all:summary(data.results),original:summary(data.results.slice(0,4)),additional:summary(data.results.slice(4))}
        console.log(mode,report[mode])
    }
    fs.writeFileSync(path.join(root,'ocr-comparison.json'),JSON.stringify(report,null,2)+'\n')
}
main().catch(error=>{console.error(error);process.exitCode=1})
