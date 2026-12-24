"""Build the browser-only edition from public assets and approved datasets only."""
from pathlib import Path
import json,shutil,subprocess,sys,re
project=Path(__file__).resolve().parents[1]
out=Path(sys.argv[1]).resolve()
php=sys.argv[2] if len(sys.argv)>2 else 'php'
assert out.name=='dist'
assets=out/'assets'
data=out/'data'
for folder in (out,assets,data):folder.mkdir(exist_ok=True,parents=True)
for source in (project/'public/assets').rglob('*'):
    if not source.is_file() or source.name in ('evaluation.js','staff.js','admin.js','exceljs.min.js','exceljs-license.txt'):continue
    assert source.suffix in {'.js','.css','.png','.svg','.ttf','.woff2','.gz','.jpg','.txt'}
    dest=assets/source.relative_to(project/'public/assets')
    dest.parent.mkdir(exist_ok=True)
    shutil.copyfile(source,dest)
for f in ('sw.js','manifest.webmanifest'):
    shutil.copyfile(project/'public'/f,out/f)
for f in ('ingredients','products','glossary','extended-products','indonesia-index'):
    rows=json.loads((project/'data'/(f+'.json')).read_text('utf-8-sig'))
    (data/(f+'.json')).write_text(json.dumps(rows,ensure_ascii=False,separators=(',',':')),encoding='utf8')
example=subprocess.check_output([php,'-r',r'require "src/Engine.php"; echo json_encode(\Rona\demo());'],cwd=project)
assert json.loads(example)['demo']
(data/'example.json').write_bytes(example)
html=(project/'resources/index.html').read_text('utf8').replace('<a href="#evaluasi">Evaluasi</a><a href="#staf">Ruang staf</a>','')
html=html.replace('<head>','<head>\n<meta name="referrer" content="no-referrer">')
(out/'index.html').write_text(html,encoding='utf8')
shutil.copyfile(project/'tools/guest-api.js',assets/'guest-api.js')
ui=(assets/'ui.js').read_text('utf8')
ui=ui[:ui.index('export async function api(')]+"state.guestOnly=true\nexport {guestApi as api} from './guest-api.js'\n"+ui[ui.index('export const storageKey'):]
(assets/'ui.js').write_text(ui,encoding='utf8')
js=(assets/'app.js').read_text('utf8').replace('Di Profil kamu bisa mengatur penyimpanan dan sinkronisasi.','Catatan hanya tersimpan di peramban ini.').replace('Analisis mengirim ID sementara, ID bahan, jumlah istilah belum terpetakan, dan sesi.','Analisis berjalan di perangkat ini dengan katalog bawaan.')
js=js.replace('<div class="row"><a href="#evaluasi">Isi evaluasi</a><a href="#staf">Ruang staf</a></div>','')
js=js[:js.index("        if(page==='staf'){")]+'        if'+js[js.index("(['rutinitas','jurnal','profil','cerdas'].includes(page))"):]
(assets/'app.js').write_text(js,encoding='utf8')
for name in ('library','dictionary'):
    target=assets/(name+'.js')
    js=target.read_text('utf8')
    js=re.sub(r'href="/api/data/([\w-]+)"',r'href="/data/\1.json"',js)
    target.write_text(js,encoding='utf8')
sw=(out/'sw.js').read_text('utf8').replace('Jalankan Mulai Rona.cmd di komputer server, lalu sambungkan lagi.','Periksa sambungan internet, lalu coba lagi.')
(out/'sw.js').write_text(sw,encoding='utf8')
files=[f for f in out.rglob('*') if f.is_file()]
assert all(f.suffix not in {'.sqlite','.php','.xml','.env','.log','.cnf'} for f in files)
print('Guest build OK',len(files),'files',sum(f.stat().st_size for f in files),'bytes')
