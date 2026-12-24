// No private data, API, HTML shell with active session or photos in Cache Storage.
const name='rona-static-3.1.2'
const saved=['/assets/upgrade.css','/assets/mark.svg','/assets/icon-192.png','/assets/icon-512.png','/assets/rona.png',
    '/assets/dm-sans-latin-wght-normal.woff2','/assets/fraunces-latin-wght-normal.woff2','/assets/fraunces-latin-wght-italic.woff2']
self.addEventListener('install',e=>e.waitUntil(caches.open(name).then(c=>c.addAll(saved)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('rona-static-')&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener('fetch',e=>{
    const url=new URL(e.request.url)
    if(url.origin!==location.origin||e.request.method!=='GET')return
    if(saved.includes(url.pathname))e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request)))
    else if(e.request.mode==='navigate'&&url.pathname==='/')e.respondWith(fetch(e.request).catch(()=>new Response(`<!doctype html><html lang="id"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Rona · Luring</title><body style="margin:10%;font:18px/1.6 system-ui;background:#f6f1fb;color:#39274c"><img src="/assets/mark.svg" width="72" alt=""><h1>Rona belum terhubung</h1><p>Jalankan Mulai Rona.cmd di komputer server, lalu sambungkan lagi. Data peramban tetap tersimpan.</p><a href="/">Coba lagi</a></body></html>`,{headers:{'Content-Type':'text/html; charset=utf-8'}})))
})

