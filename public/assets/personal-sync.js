import {state,read,api,storageKey,esc} from './ui.js'
import {field,modal,notice,save} from './personal-data.js'

const keys=['cards','archives','routine','profile','favorites','journal','compare','budget']
const guestKey=key=>'rona.v1.'+key
const encoder=new TextEncoder()
const signal='rona.v1.switch'
const reload=()=>{
    try{localStorage.setItem(signal,crypto.randomUUID())}catch{}
    location.reload()
}
export function watchAccounts(){
    window.addEventListener('storage',e=>{
        if(e.key===signal||e.key===null)location.reload()
    })
    window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
}
function bytesTo64(bytes){
    const chunks=[]
    for(let i=0;i<bytes.length;i+=8192)chunks.push(String.fromCharCode(...bytes.subarray(i,i+8192)))
    return btoa(chunks.join(''))
}
const baseToBytes=str=>Uint8Array.from(atob(str),s=>s.charCodeAt(0))
async function syncKey(passphrase,salt){
    if(!globalThis.crypto?.subtle)throw Error('Sinkronisasi membutuhkan alamat lokal atau koneksi HTTPS.')
    const secret=await crypto.subtle.importKey('raw',encoder.encode(passphrase),'PBKDF2',false,['deriveKey'])
    return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:600000,hash:'SHA-256'},
        secret,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
}
const algorithm=(owner,iv)=>({name:'AES-GCM',iv,additionalData:encoder.encode('rona:1:'+owner)})
async function seal(data,passphrase,owner){
    const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12))
    const key=await syncKey(passphrase,salt)
    const bytes=encoder.encode(JSON.stringify(data))
    if(bytes.length>3050000)throw Error('Salinan melebihi 3 MB. Coba tanpa foto atau kurangi jumlah arsip.')
    const ciphertext=await crypto.subtle.encrypt(algorithm(owner,iv),key,bytes)
    return {format:1,salt:bytesTo64(salt),iv:bytesTo64(iv),data:bytesTo64(new Uint8Array(ciphertext))}
}
async function unseal(box,passphrase,owner){
    const key=await syncKey(passphrase,baseToBytes(box.salt))
    try{
        const plain=await crypto.subtle.decrypt(algorithm(owner,baseToBytes(box.iv)),key,baseToBytes(box.data))
        return JSON.parse(new TextDecoder().decode(plain))
    }catch{ throw Error('Frasa rahasia tidak cocok atau salinan rusak. Data perangkat belum diubah.') }
}

function snapshot(keyOf=storageKey){
    const out={}
    for(const key of keys){
        const value=localStorage.getItem(keyOf(key))
        if(value!==null)out[key]=JSON.parse(value)
    }
    return out
}
const size=data=>Object.keys(data).some(key=>Array.isArray(data[key])?data[key].length:Object.keys(data[key]||{}).length)
function replaceLocal(data,keyOf,revision){
    // Restore all old values if the quota is hit partway through replacing a snapshot.
    const before=new Map([...keys,'personalRevision'].map(key=>[keyOf(key),localStorage.getItem(keyOf(key))]))
    try{
        for(const key of before.keys())localStorage.removeItem(key)
        for(const key of keys)if(key in data)localStorage.setItem(keyOf(key),JSON.stringify(data[key]))
        if(revision!==null)localStorage.setItem(keyOf('personalRevision'),String(revision))
    }catch{
        for(const key of before.keys())localStorage.removeItem(key)
        for(const [key,value] of before)if(value!==null)localStorage.setItem(key,value)
        throw Error('Penyimpanan perangkat tidak mencukupi. Data semula dipertahankan.')
    }
}

function credentials(register){
    const f=modal(register?'Buat akun pengunjung':'Masuk ke Rona',`
        ${notice('Akun berlaku pada server Rona ini. Data tamu tetap terpisah dan tidak diunggah otomatis.')}
        ${register?field('Nama panggilan','<input name="name" maxlength="72" autocomplete="nickname" required>'):''}
        ${field('Email','<input type="email" name="email" maxlength="254" autocomplete="username" required>')}
        ${field('Kata sandi',`<input type="password" autocomplete="${register?'new-password':'current-password'}" name="password" minlength="10" maxlength="72" required><small>Minimal 10 karakter.</small>`)}
        ${register?field('Ulangi kata sandi','<input type="password" name="repeat" autocomplete="new-password" required>'):''}`,
        register?'Daftar':'Masuk',async fd=>{
            if(register&&fd.get('password')!==fd.get('repeat'))throw Error('Kata sandi belum sama.')
            await api('/personal/'+(register?'register':'login'),{email:fd.get('email'),name:fd.get('name'),password:fd.get('password')})
            reload()
        })
    f.querySelector('input').focus()
}
const currentPassword=()=>field('Kata sandi akun','<input type="password" name="password" autocomplete="current-password" required>')
function serverAction(op){
    const owner=state.member.id,base=storageKey(''),keyOf=k=>base+k
    const title={account:'Ubah akun',clear:'Hapus salinan server',delete:'Hapus akun',logout:'Keluar dari akun'}[op]
    const notes={
        clear:'Salinan terenkripsi di server akan dihapus. Data yang tersimpan di perangkat ini tetap ada.',
        delete:'Akun, salinan server, dan data lokal akun di peramban ini akan dihapus. Data tamu tetap ada. Bersihkan juga perangkat lain yang pernah digunakan.',
        logout:'Setelah keluar, Rona kembali ke koleksi tamu pada peramban ini.',
    }
    modal(title,`
        ${op==='account'?field('Nama panggilan',`<input name="name" maxlength="72" value="${esc(state.member.name)}" required>`):notice(notes[op])}
        ${op==='logout'?'<label class="ps-check"><input type="checkbox" name="purge">Hapus juga data lokal akun ini, termasuk perubahan yang belum diunggah</label>':currentPassword()}
        ${op==='account'?field('Kata sandi baru (opsional)','<input type="password" name="newPassword" minlength="10" maxlength="72" autocomplete="new-password">'):''}
        ${['delete','clear'].includes(op)?'<label class="ps-check"><input type="checkbox" required>Saya memahami penghapusan ini tidak bisa dibatalkan.</label>':''}`,
        op==='account'?'Simpan perubahan':title,async fd=>{
            const result=await api('/personal/'+op,{owner,password:fd.get('password'),name:fd.get('name'),newPassword:fd.get('newPassword')||''})
            if(op==='delete'||fd.has('purge'))replaceLocal({},keyOf,null)
            if(op==='clear')save('personalRevision',result.member.revision)
            reload()
        },op==='clear'||op==='delete')
}
function transfer(pushing){
    const m=state.member,owner=m.id
    const existing=read('personalRevision',0)
    if(pushing&&m.syncedAt&&existing!==m.revision)throw Error('Unduh salinan server terlebih dahulu. Versi itu belum ada di perangkat ini.')
    const title=pushing?'Unggah ke server':'Unduh dari server'
    modal(title,`
        ${notice(pushing?'Seluruh kartu, arsip, jadwal, profil, favorit dan isi jurnal akan menjadi satu salinan terenkripsi. Unggahan ini mengganti salinan server sebelumnya.':'Data akun di perangkat ini akan diganti dengan salinan dari server. Perubahan lokal yang belum diunggah akan hilang.')}
        ${field('Frasa rahasia sinkronisasi',`<input type="password" name="secret" autocomplete="off" minlength="12" required><small>Gunakan minimal 12 karakter. Simpan terpisah dari kata sandi akun. Rona tidak dapat memulihkannya.</small>`)}
        ${pushing?field('Ulangi frasa','<input type="password" name="repeat" autocomplete="off" required>')+
            '<label class="ps-check"><input name="photos" type="checkbox">Sertakan foto jurnal di salinan ini</label>':
            '<small>Foto yang sudah ada dipertahankan pada tanggal yang sama jika salinan tidak menyertakan foto.</small>'}
        <label class="ps-check"><input type="checkbox" required>Saya setuju mengganti ${pushing?'salinan server':'data lokal akun ini'}.</label>`,
        title,async fd=>{
            if(state.member?.id!==owner)throw Error('Akun aktif berubah. Muat ulang halaman.')
            const passphrase=fd.get('secret')
            if(pushing){
                if(passphrase!==fd.get('repeat'))throw Error('Frasa rahasia belum sama.')
                const data=snapshot()
                if(!size(data))throw Error('Belum ada catatan lokal untuk diunggah.')
                const photos=fd.has('photos')
                if(!photos&&data.journal)data.journal=data.journal.map(entry=>({...entry,photo:''}))
                const box=await seal({data,photos},passphrase,owner)
                const result=await api('/personal/sync',{owner,revision:m.syncedAt?existing:m.revision,snapshot:box})
                save('personalRevision',result.member.revision)
            }else{
                const {snapshot:box,snapshotRevision,member}=await api('/personal/sync')
                if(owner!==member.id)throw Error('Akun telah berubah. Muat ulang halaman.')
                const {data,photos}=await unseal(box,passphrase,owner)
                if(!data||typeof data!=='object'||Object.keys(data).some(k=>!keys.includes(k)))throw Error('Salinan tidak sesuai.')
                const previous=snapshot()
                if(!photos&&previous.journal){
                    const local=new Map(previous.journal.filter(v=>v.photo).map(v=>[v.day,v.photo]))
                    data.journal=(data.journal||[]).map(v=>({...v,photo:local.get(v.day)||''}))
                }
                replaceLocal(data,storageKey,snapshotRevision)
            }
            reload()
        })
}

export function accountAction(key){
    if(['login','register'].includes(key))return credentials(key==='register')
    if(key==='erase'){
        const keyOf=storageKey
        return modal('Hapus data perangkat',notice('Kartu, arsip, favorit, jadwal, catatan, dan foto pada profil aktif akan dihapus dari peramban ini.'+(state.guestOnly?'':' Data server tidak berubah.'))+
            '<label class="ps-check"><input type="checkbox" required>Saya memahami data lokal ini tidak dapat dipulihkan.</label>',
            'Hapus data lokal',()=>{replaceLocal({},keyOf,null);reload()},true)
    }
    if(!state.member)throw Error('Masuk untuk melanjutkan.')
    if(key==='import'){
        if(size(snapshot()))throw Error('Penyalinan hanya tersedia saat data lokal akun masih kosong.')
        return modal('Salin data tamu',notice('Salin kartu, arsip, favorit, profil, rutinitas dan jurnal tamu di peramban ini ke akun aktif. Data tamu asli tetap ada.')+
            '<label class="ps-check"><input type="checkbox" required>Saya berhak menggunakan data tamu pada peramban ini.</label>',
            'Salin ke akun',()=>{
                const data=snapshot(guestKey)
                if(!size(data))throw Error('Belum ada data tamu untuk disalin.')
                if(size(snapshot()))throw Error('Sudah ada data akun di perangkat ini.')
                replaceLocal(data,storageKey,null)
                reload()
            })
    }
    if(['push','pull'].includes(key))return transfer(key==='push')
    if(['logout','account','clear','delete'].includes(key))return serverAction(key)
}

