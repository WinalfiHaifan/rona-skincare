import {parseLabel} from './mapping.js'
const names=['Kode lokal','Merek','Produk','Kategori','Ukuran','Barcode','Pasar','Cakupan','Komposisi','Sumber HTTPS','Bagian sumber']
const keys=['slug','brand','name','category','size','barcode','market','scope','ingredients','url','sourceSection']
async function excel(){
    if(!window.ExcelJS)await new Promise((resolve,reject)=>{
        const script=document.createElement('script')
        script.src='/assets/exceljs.min.js'
        script.onload=resolve
        script.onerror=()=>reject(new Error('Pustaka Excel gagal dimuat.'))
        document.head.append(script)
    })
    return new window.ExcelJS.Workbook()
}
export function download(blob,name){
    const url=URL.createObjectURL(blob)
    const a=document.createElement('a')
    a.href=url;a.download=name;a.click()
    setTimeout(()=>URL.revokeObjectURL(url),4000)
}
function sheet(wb,title,header,rows,widths){
    const tab=wb.addWorksheet(title,{views:[{state:'frozen',ySplit:1}]})
    tab.addRow(header)
    for(const row of rows)tab.addRow(row)
    tab.columns.forEach((c,i)=>{c.width=widths[i]||16;c.alignment={vertical:'middle',wrapText:i!==8};c.numFmt='@'})
    tab.autoFilter={from:{row:1,column:1},to:{row:1,column:header.length}}
    tab.eachRow((r,n)=>{
        r.height=n===1?33:42
        r.eachCell(c=>{
            c.font={name:'Calibri',size:11,bold:n===1,color:{argb:n===1?'FFFFFFFF':'FF312844'}}
            c.fill={type:'pattern',pattern:'solid',fgColor:{argb:n===1?'FF664596':n%2?'FFF4F0FB':'FFFFFFFF'}}
        })
    })
    return tab
}
export async function exportFile(items,evaluations){
    const wb=await excel()
    if(evaluations){
        const labels=n=>Array.from({length:n},(_,i)=>i+1)
        const rows=evaluations.map(r=>{
            const [answers,tasks]=JSON.parse(r.answers)
            return [r.recorded_on,...answers,...tasks.map(x=>x?1:0),Number(r.score),Number(r.accepted)]
        })
        const t=sheet(wb,'Evaluasi',['Tanggal',...labels(10).map(i=>'SUS '+i),...labels(5).map(i=>'Tugas '+i),'Skor SUS','Tugas berhasil'],rows,[18])
        rows.forEach((v,i)=>{
            const n=i+2
            t.getCell('Q'+n).value={formula:`(SUM(B${n},D${n},F${n},H${n},J${n})-SUM(C${n},E${n},G${n},I${n},K${n})+20)*2.5`,result:v[16]}
            t.getCell('R'+n).value={formula:`SUM(L${n}:P${n})`,result:v[17]}
            t.getCell('Q'+n).numFmt='0.0'
            t.getCell('R'+n).numFmt='0'
        })
        sheet(wb,'Keterangan',['Indikator','Skala'],[['SUS adaptasi','1 sangat tidak setuju sampai 5 sangat setuju. Skor akhir 0–100.'],['Uji tugas','1 berarti berhasil. 0 berarti belum berhasil.'],['Sumber','Formulir evaluasi Rona. Rumus SUS mengikuti https://measuringu.com/sus/']],[22,95])
    }else{
        sheet(wb,'Produk',names,items.map(p=>keys.map(k=>k==='ingredients'?p[k].join('\n'):p[k]||'')),[30,24,40,22,16,20,18,16,54,54,32])
        sheet(wb,'Panduan',['Kolom','Petunjuk'],[
            ['Kode lokal','Kosongkan untuk produk baru. Pertahankan kode produk lokal untuk memperbarui baris yang sudah ada.'],
            ['Komposisi','Masukkan nama bahan satu per baris atau pisahkan dengan koma. Maksimal 300 nama per produk.'],
            ['Cakupan','Isi full untuk daftar lengkap atau highlights untuk bahan pilihan.'],
            ['Sumber HTTPS','Cantumkan tautan dokumen atau halaman produk. Isi bagian sumber dan pasar.'],
            ['Barcode & ukuran','Opsional. Simpan barcode sebagai teks agar nol di awal tetap ada.'],
            ['Foto','Ekspor ini memuat teks. Unduh cadangan JSON untuk menyertakan foto.']
        ],[25,108])
    }
    download(new Blob([await wb.xlsx.writeBuffer()],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),evaluations?'Evaluasi Rona.xlsx':'Katalog lokal Rona.xlsx')
}
export async function readFile(file){
    if(file.size>4194304||!/\.xlsx$/i.test(file.name))throw new Error('Pilih berkas .xlsx hingga 4 MB.')
    const wb=await excel()
    await wb.xlsx.load(await file.arrayBuffer())
    const tab=wb.getWorksheet('Produk')
    if(!tab||names.some((h,i)=>tab.getRow(1).getCell(i+1).value!==h))throw new Error('Susunan kolom berbeda. Gunakan format Ekspor Excel dari panel ini.')
    if(tab.rowCount>1001)throw new Error('Batas 1.000 produk per berkas.')
    const items=[]
    tab.eachRow((row,n)=>{
        if(n===1)return
        const obj={}
        keys.forEach((k,i)=>{
            const cell=row.getCell(i+1)
            if(cell.value!=null&&!['number','string'].includes(typeof cell.value))throw new Error('Baris '+n+' mengandung rumus atau objek. Gunakan teks biasa.')
            const text=String(cell.value??'').trim()
            obj[k]=k==='ingredients'?parseLabel(text):text
        })
        if(obj.name||obj.brand||obj.slug)items.push(obj)
    })
    if(!items.length)throw new Error('Lembar Produk masih kosong.')
    return items
}
