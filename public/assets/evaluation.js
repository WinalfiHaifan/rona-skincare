import {root,esc,$,api,icon} from './ui.js'
export const sus=[
  'Saya ingin memakai Rona secara rutin.',
  'Menurut saya, cara menggunakan Rona terlalu rumit.',
  'Saya merasa Rona mudah digunakan.',
  'Saya memerlukan bantuan orang yang memahami teknologi untuk menggunakan Rona.',
  'Berbagai fungsi di Rona bekerja dengan baik saat digunakan bersama.',
  'Saya menemukan banyak hal yang tidak konsisten di Rona.',
  'Menurut saya, kebanyakan orang bisa mempelajari Rona dengan cepat.',
  'Saya merasa kesulitan saat mengoperasikan Rona.',
  'Saya yakin dapat menggunakan Rona sendiri.',
  'Saya harus mempelajari banyak hal sebelum bisa mulai menggunakan Rona.'
]
export const tasks=['Menemukan produk dan memeriksa sumber komposisinya','Memetakan tulisan label dan mengoreksi hasilnya','Membandingkan dua produk dan membuka salah satu garis peta','Menyimpan dan membuka kembali hasil analisis','Menyusun jadwal dan menandai satu langkah selesai']
export function evaluate(){
    const group=(label,name,choices)=>`<fieldset class="item"><legend>${esc(label)}</legend><div class="row">${choices.map((c,i)=>`<label><input required type="radio" name="${name}" value="${i+1}"> ${c}</label>`).join('')}</div></fieldset>`
    root.innerHTML=`<div class="page-title"><h1>Evaluasi Rona</h1><p>Untuk partisipan dewasa yang telah mencoba semua tugas dalam sesi uji.</p></div>
    <form class="stack" id="eval-form"><section class="panel">
        <h2>Uji penerimaan pengguna</h2><p>Untuk tiap tugas yang sudah dicoba, pilih apakah kamu berhasil menyelesaikannya.</p>
        ${tasks.map((t,i)=>group(t,'t'+i,['Berhasil','Belum berhasil'])).join('')}
    </section><section class="panel"><h2>Kemudahan penggunaan</h2>
    <p>Adaptasi Rona dari System Usability Scale (SUS). Pilih satu angka untuk setiap pernyataan, dari 1 (sangat tidak setuju) hingga 5 (sangat setuju).</p>
        ${sus.map((t,i)=>group((i+1)+'. '+t,'s'+i,[1,2,3,4,5])).join('')}
    <small>Redaksi adaptasi perlu diuji sebelum penelitian. <a href="https://measuringu.com/sus/" rel="noopener noreferrer" target="_blank">Cara menghitung skor SUS</a></small></section>
    <div class="panel stack"><label><input type="checkbox" required name="consent"> Saya secara sukarela mengizinkan jawaban, tanggal, dan skor disimpan di server Rona untuk evaluasi TA. Admin dapat mengunduhnya tanpa nama atau email. Saya dapat membatalkan sebelum mengirim.</label>
    <div class="row"><button class="btn">${icon('send')} Kirim satu kali</button><a href="#analisis">Batal</a></div><p class="error" role="alert"></p></div></form>`
    $('#eval-form').onsubmit=async e=>{
        e.preventDefault()
        const form=e.target, f=new FormData(form)
        $('button',form).disabled=true
        try{
            const result=await api('/evaluation',{consent:f.has('consent'),answers:sus.map((_,i)=>Number(f.get('s'+i))),tasks:tasks.map((_,i)=>f.get('t'+i)==='1')})
            if(!form.isConnected)return
            form.innerHTML=`<section class="panel"><h2>Terima kasih</h2><p>Jawaban tersimpan. Skor SUS adaptasi ${result.score} dari 100. Berhasil menyelesaikan ${result.accepted} dari 5 tugas.</p><a href="#analisis">Kembali ke beranda</a></section>`
            window.scrollTo(0,0)
        }catch(e){$('.error',form).textContent=e.message;$('button',form).disabled=false}
    }
}
