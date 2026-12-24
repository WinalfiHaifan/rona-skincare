import {$,root,state,esc,icon,api,reference} from './ui.js'
import {norm} from './mapping.js'
// Each example is a labelled short document. The index never trains on visitors' messages.
const intents=[
['scan','Membaca label','pindai','Pilih satu foto per produk. Jika ada teks lain di sekitar komposisi, gunakan kamera satu produk, pilih Potong, tandai area bahan lalu Baca ulang. Koreksi hasil sebelum memetakan.',['cara memindai foto komposisi','tulisan label tidak terbaca','bagaimana pakai ocr','hasil scan kamera salah','pindai banyak produk']],
['repeat','Bahan berulang','jelajah','Rona mencocokkan nama dan alias katalog ke satu identitas bahan. Pengulangan berarti ID itu ada pada sedikitnya dua produk. Jumlah, kadar, dan efek gabungan tidak diketahui dari pengulangan.',['apa arti bahan berulang','apa maksud pengulangan bahan aktif','bahan sama di dua produk','kenapa ada garis biru','id bahan yang sama']],
['rules','Membaca hasil','analisis','Pilih 2–5 produk. Tekan Analisis kombinasi lalu pilih salah satu garis. Temuan muncul jika semua syarat pada versi yang disetujui dan diterbitkan terpenuhi. Tanpa temuan, kecocokan tetap belum diketahui.',['tidak ada temuan aturan','bagaimana membaca hasil analisis','apa arti belum tercakup','warna peta kombinasi','mengapa tidak ada rekomendasi aturan']],
['bpom','Memeriksa nomor registrasi','bpom','Cari nama atau nomor dari kemasan pada indeks lokal, salin nomornya, lalu cocokkan produk dan pendaftar di situs BPOM. Hasil indeks dapat berbeda dari status hari ini.',['cek nomor izin edar','dimana cari bpom','nomor registrasi kosmetik','produk terdaftar bpom']],
['cost','Menghitung biaya','anggaran','Catat harga satu kemasan dan berapa hari biasanya bertahan. Perkiraan 30 hari adalah 30 kali harga dibagi lama pemakaian. Batas anggaran dapat diubah.',['hitung anggaran bulanan','berapa biaya skincare saya','atur pengeluaran setiap bulan','harga kemasan berapa hari','budget 30 hari']],
['price','Membandingkan harga dan bahan','banding','Tambahkan dua hingga lima produk, lalu catat harga dan ukuran kemasan. Bandingkan harga per ml dengan per ml, atau per gram dengan per gram. Buka daftar komposisi untuk melihat semua bahan.',['bandingkan harga produk','perbandingan isi kemasan','cek harga per ml','beda dua produk','bandingkan produk']],
['plan','Menyusun jadwal','rutinitas','Tambahkan langkah pada hari dan sesi yang kamu pilih. Gunakan Periksa kombinasi tanggal ini untuk melihat pengulangan pada jadwal. Aktifkan pengingat saat mengatur langkah.',['atur jadwal pagi malam','buat rutinitas harian','cara mengaktifkan pengingat','jadwal penggunaan mingguan','susun langkah skincare']],
['record','Jurnal pribadi','jurnal','Pilih tanggal dan catat skor pribadi. Foto bersifat opsional. Gunakan kalender dan perbandingan untuk melihat perubahan catatan. Skor tersebut tidak menilai kondisi medis.',['catat perubahan kulit','cara membuka jurnal','grafik perkembangan kulit','bandingkan foto sebelum sesudah']],
['prefs','Profil dan preferensi','cerdas','Isi kuis, tentukan preferensi, lalu tinjau alasan yang ditampilkan. Tandai nama bahan untuk dicari pada label. Hasil ini membantu menyaring produk sesuai pilihanmu.',['rekomendasi sesuai profil','kuis jenis kulit','tandai bahan perhatian','preferensi bahan yang dihindari','cari produk sesuai pilihan']],
['archive','Menyimpan analisis','arsip','Di halaman hasil, pilih Simpan hasil. Gunakan Unduh PDF untuk membuat ringkasan di perangkat. Cetak / PDF juga dapat mencetak rincian semua kandidat.',['simpan hasil pdf','unduh laporan analisis','lihat arsip lama','cetak hasil perbandingan']],
['privacy','Penyimpanan data','profil','Kartu, jurnal dan preferensi disimpan pada profil peramban. Menghapus data situs dapat menghapus catatan. Orang yang memiliki akses ke profil peramban yang sama mungkin dapat membacanya.',['dimana data disimpan','privasi foto jurnal','akun dan sinkronisasi','penyimpanan lokal data pribadi']]
]
const words=text=>norm(text).replace(/\b(bulan|hari|minggu|tahun)an\b/g,'$1').replace(/[^\p{L}\p{N}]+/gu,' ').split(' ').filter(x=>x.length>1&&!['apa','itu','yang','saya','ini','bagaimana','cara','untuk','ada','di','dan','dari','bisa','tolong'].includes(x))
const docs=intents.flatMap(intent=>intent[4].map(s=>({intent,tokens:words(s)})))
const df=new Map()
for(const d of docs)for(const t of new Set(d.tokens))df.set(t,(df.get(t)||0)+1)
function vector(tokens){
    const m=new Map()
    for(const t of tokens)m.set(t,(m.get(t)||0)+Math.log((docs.length+1)/((df.get(t)||0)+1))+1)
    const mag=Math.hypot(...m.values())
    for(const [k,v] of m)m.set(k,v/mag)
    return m
}
for(const d of docs)d.vector=vector(d.tokens)
export function classify(query){
    const tokens=words(query),known=tokens.filter(t=>df.has(t))
    if(!known.length||known.length/tokens.length<.4)return null
    const v=vector(known)
    let near=null,score=0
    for(const d of docs){
        let sim=0
        for(const [w,x] of d.vector)sim+=x*(v.get(w)||0)
        if(sim>score){near=d.intent;score=sim}
    }
    return score>=.34?near:null
}
const answer=(title,body,extra='')=>`<h3>${esc(title)}</h3><p>${esc(body)}</p>${extra}`
const askLink=(url,name)=>`<a href="${url}">${name}</a>`
let glossary
export async function respond(question){
    const q=norm(question).replace(/[?!.]+$/,'')
    if(/(aman|reaksi|iritasi|obat|diagnos|alergi|hamil|menyusui|berbahaya|boleh|dicampur|mengobati|perih|bengkak|terbakar|dosis|sembuh|jerawat|efek samping|cocok tidak)/.test(q))
        return answer('Batas analisis','Saya tidak bisa menentukan keamanan, diagnosis, atau dosis pribadi. Untuk pertanyaan kesehatan, bicarakan dengan dokter atau apoteker. Kamu dapat meninjau kembali sumber dan cakupan hasil di Rona.',askLink('#analisis','Periksa cakupan bahan'))
    const name=q.replace(/^(?:apa(?:kah)?|fungsi|kegunaan|manfaat|itu|arti|bahan|dari|cek|tentang|jelaskan|kandungan|sebutkan)(?:\s+(?:itu|fungsi|bahan|dari|kandungan|aktif))*\s+/,'').replace(/ (itu|untuk apa|fungsinya)$/,'').trim()
    const active=state.ingredients.find(i=>[i.name,...i.aliases].some(t=>norm(t)===name))
    const term=!active&&classify(q)
    if(term&&!/^(fungsi|kegunaan|apa itu bahan)/.test(q)){
        const [,title,page,content]=term
        const link=page==='bpom'?' · <a href="https://cekbpom.pom.go.id/produk-kosmetika/" rel="noopener noreferrer" target="_blank">Cek BPOM</a>':''
        return answer(title,content,askLink('#'+page,'Buka panduan di Rona')+link)
    }
    glossary??=await api('/data/glossary')
    const i=glossary.find(g=>norm(g.name)===norm(active?.name||name))||glossary.find(g=>g.aliases.some(t=>norm(t)===name))
    if(i||active){
        const title=i?.name||active.name
        const roles=i?.functions?.join(', ')||'Fungsi belum tercatat'
        return answer(title,roles+'. Ini adalah daftar fungsi umum dalam inventaris. Peran dan kadar dalam suatu produk perlu diperiksa pada produsennya.',
            (i?`<small>${esc(i.limitation)}</small><p><a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${esc(i.source)}</a></p>`:'')+(active?reference(active.source):'<small>Istilah ini ditemukan di glosarium untuk penelusuran saja.</small>'))
    }
    const product=state.products.find(p=>p.barcode&&p.barcode===q||norm(p.name)===name||norm(p.brand+' '+p.name)===name)
    if(product){
        return answer(product.brand+' '+product.name,product.ingredients.length+' istilah pada sumber. '+product.ingredients.join(', ')+'. Periksa ulang pada kemasan.',`<a target="_blank" rel="noopener noreferrer" href="${esc(product.url)}">Sumber produk</a>`)
    }
    return answer('Belum ada rujukan yang cocok','Tulis satu nama INCI atau barcode, atau tanyakan cara memakai fitur Rona. Saya tidak akan menebak jawaban yang belum tercakup.',askLink('#katalog','Telusuri glosarium'))
}
export async function assistant(){
    if(location.hash!=='#asisten')return
    root.innerHTML=`<div class="v3-chat stack"><div class="page-title"><h1>Tanya Rona</h1><p>Asisten lokal untuk memahami bahan dan menggunakan fitur Rona.</p></div>
    <div id="messages" role="log" aria-live="polite"><div class="answer"><h3>${icon('sparkles')} Apa yang ingin kamu cari?</h3>Sebutkan nama bahan, barcode, atau pilih salah satu pertanyaan di bawah.</div></div>
    <div class="row">${['Apa fungsi Niacinamide?','Apa arti bahan berulang?','Cara menghitung anggaran bulanan','Cek nomor BPOM'].map(q=>`<button class="chip" data-ask="${q}">${q}</button>`).join('')}</div>
    <form><input type="text" required maxlength="300" autocomplete="off" placeholder="Tanya tentang bahan atau fitur…" aria-label="Pertanyaan"><button class="btn">${icon('send')} Kirim</button></form>
    <div class="row between"><small>Pertanyaan diproses di perangkat dan tidak disimpan.</small><button class="link" id="clear-chat">Bersihkan</button></div>
    <details class="intro"><summary>Cara kerja dan sumber</summary><p>Rona menggolongkan pertanyaan panduan dengan TF-IDF dan kesamaan kosinus terhadap contoh berlabel. Nama bahan dan produk dicari langsung di katalog. Jawaban terbatas pada teks panduan dan data yang tersedia. Rona tidak memberikan penilaian medis.</p></details></div>`
    const box=$('#messages'),form=$('form',root),input=$('input',form)
    form.onsubmit=async e=>{
        e.preventDefault()
        const q=input.value.trim()
        if(!q||input.disabled)return
        input.value='';input.disabled=true
        box.insertAdjacentHTML('beforeend',`<div class="question">${esc(q)}</div><div class="answer">Mencari rujukan…</div>`)
        const out=box.lastElementChild
        try{out.innerHTML=await respond(q)}catch{out.textContent='Rujukan tidak dapat dimuat. Coba lagi setelah terhubung.'}
        box.scrollTop=box.scrollHeight;input.disabled=false;input.focus({preventScroll:true})
    }
    root.querySelectorAll('[data-ask]').forEach(b=>b.onclick=()=>{input.value=b.dataset.ask;form.requestSubmit()})
    $('#clear-chat').onclick=()=>assistant()
}
