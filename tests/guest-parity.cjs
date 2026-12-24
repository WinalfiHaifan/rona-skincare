// Compare only read-only results on local demo instances without published rules.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const local=process.env.RONA_URL||'http://127.0.0.1:8751/'
const guest=process.env.RONA_GUEST_URL||'http://127.0.0.1:18873/'
for(const url of [local,guest])assert.match(url,/^http:\/\/127\.0\.0\.1:\d{4,5}\/$/)
const cases=[
    [{id:'c',ingredients:[3,1,1],sessions:['Malam','Pagi']},{id:'a',ingredients:[1,3,4],sessions:['Pagi','Malam']}],
    [{id:'A',ingredients:[1]},{id:'B',ingredients:[1]}],
    [{id:'A',ingredients:[2],unknown:2},{id:'B',ingredients:[],unknown:3}],
    ...[2,3,4,5].map(n=>Array.from({length:n},(_,i)=>({id:'card-'+(n-i),ingredients:[4,6,9-i,i+1],unknown:i%2,sessions:[[],['Pagi'],['Siang','Pagi'],['Malam'],['Siang']][i]})))
]
async function evaluate(browser,url){
    const p=await browser.newPage({serviceWorkers:'block'})
    try{
        await p.goto(url)
        await p.waitForSelector('.hero')
        return await p.evaluate(async tests=>{
            const {api,state}=await import('/assets/ui.js')
            const core=await api('/product-pairs')
            if(core.publishedCount)throw Error('Gunakan instalasi tanpa aturan terbit.')
            const results=[]
            for(const cards of tests)results.push(await api('/analyze',{cards}))
            return {pairs:core.pairs,results,guest:!!state.guestOnly}
        },cases)
    }finally{await p.close()}
}
;(async()=>{
    const browser=await chromium.launch({channel:'chrome'})
    try{
        const master=await evaluate(browser,local),copy=await evaluate(browser,guest)
        assert.equal(master.guest,false);assert.equal(copy.guest,true)
        assert.equal(copy.pairs.length,435)
        assert.deepEqual(copy.pairs,master.pairs)
        console.log('PASS 435 pasangan acuan identik, termasuk urutan ID dan nama bahan.')
        copy.results.forEach((result,i)=>{
            assert.deepEqual(result,master.results[i])
            console.log('PASS',i+1,cases[i].length,'produk',result.status,result.stats.candidates,'kandidat')
        })
    }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
