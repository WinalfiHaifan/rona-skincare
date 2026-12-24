"""Prepare the public frontend + server adapter in an initialized Vinext starter."""
from pathlib import Path
import sys,subprocess,shutil,tempfile,json
project=Path(__file__).resolve().parents[1]
site=Path(sys.argv[1]).resolve()
php=sys.argv[2] if len(sys.argv)>2 else 'php'
assert (site/'app/chatgpt-auth.ts').is_file() and (site/'worker/index.ts').is_file()
src=project/'online'
public=site/'public'
assets=public/'assets'
with tempfile.TemporaryDirectory() as staging:
    dist=Path(staging)/'dist'
    subprocess.run([sys.executable, str(project/'tools/make_guest.py'),str(dist),php],check=True)
    shutil.copytree(dist,public,dirs_exist_ok=True)
def read(f):return f.read_text(encoding='utf-8-sig')
def write(f,s):f.write_text(s,encoding='utf8')
for f in ['evaluation.js']:
    shutil.copyfile(project/'public/assets'/f,assets/f)
shutil.copyfile(src/'cloud.js',assets/'cloud.js')
ui=assets/'ui.js'
write(ui,read(ui).replace('state.guestOnly=true','state.online=true'))
guest=assets/'guest-api.js'
s=read(guest)
s=s[:s.index("    if(path==='/catalog')")]+"""    if(path==='/catalog'){
        const [ingredients,account]=await Promise.all([get('ingredients'),session()])
        return {ingredients,member:null,user:null,publishedCount:0,...account}
    }
    if(path==='/personal/sync'||path==='/evaluation')return cloud(path,body)
"""+s[s.index("    if(path==='/products')"):]
write(guest,"import {cloud,session} from './cloud.js'\n"+s)
app=assets/'app.js'
s=read(app).replace("if(state.guestOnly&&['staf','kelola','evaluasi'].includes(page)){location.hash='analisis';return}",
"""if(['staf','telaah','evaluasi'].includes(page))return await (await import('./cloud.js')).cloudPage(page)""")
s=s.replace('Catatan hanya tersimpan di peramban ini.','Di Profil kamu bisa mengatur penyimpanan dan sinkronisasi.')
assert 'cloudPage(page)' in s
write(app,s)
personal=assets/'personal.js'
s=read(personal).replace('function accountPanel(){','function accountPanel(){\n    if(!state.member)return onlinePanel()')
s=s.replace("Masuk staf ","Ruang staf ")
write(personal,"import {onlinePanel} from './cloud.js'\n"+s)
sync=assets/'personal-sync.js'
s=read(sync)
s=s[:s.index('function credentials(')]+s[s.index('function transfer('):]
s=s.replace("if(['login','register'].includes(key))return credentials(key==='register')","if(key==='activate')return manageCloud(key,null,reload)").replace('return serverAction(key)','return manageCloud(key,()=>replaceLocal({},storageKey,null),reload)')
write(sync,"import {manageCloud} from './cloud.js'\n"+s)
html=read(public/'index.html').replace('<button id="install"','<a href="#evaluasi">Evaluasi</a><a href="#telaah">Telaah pakar</a><a href="#staf">Ruang staf</a><button id="install"')
write(public/'index.html',html)
write(site/'worker/shell.js','export default '+json.dumps(html,ensure_ascii=False))
entry=site/'worker/index.ts'
s=read(entry)
if 'import shell' not in s:
    write(entry,'import shell from "./shell.js";\n'+s.replace('    let binding =',"""    if (new URL(request.url).pathname === "/") {
      return new Response(request.method === "HEAD" ? null : shell, {headers:{
        "Content-Type":"text/html; charset=utf-8", "Cache-Control":"no-cache",
        "Referrer-Policy":"no-referrer", "X-Content-Type-Options":"nosniff"
      }});
    }
    let binding ="""))
cloud=site/'app/cloud'
(cloud/'[action]').mkdir(parents=True,exist_ok=True)
for f in ['service.mjs','pairs.json']:shutil.copyfile(src/f,cloud/f)
shutil.copyfile(src/'schema.ts',site/'db/schema.ts')
shutil.copyfile(src/'route.ts',cloud/'[action]/route.ts')
write(site/'app/page.tsx','export default function Page(){return <a href="/">Buka Rona</a>}\n')
write(site/'app/layout.tsx','''export const metadata={title:"Rona 3.1"}
export default function Layout({children}:{children:React.ReactNode}){return <html lang="id"><body>{children}</body></html>}''')
print('Online build prepared')
