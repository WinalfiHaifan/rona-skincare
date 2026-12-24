from pathlib import Path
import json,csv,sys
here=Path(__file__).resolve().parent
catalog=json.loads((Path.cwd()/'data/ingredients.json').read_text('utf-8-sig'))
lookup={i['id']:i['name'] for i in catalog}
path=Path(sys.argv[2]) if len(sys.argv)>2 else here.parent.parent/'Bukti Uji'/'pairs.json'
pairs=json.loads(path.read_text("utf-8-sig"))
source={p['slug']:p for p in pairs['productsAndIngredients']}
expected={(source[p['first']]['url'],source[p['second']]['url']):p for p in pairs['cases']}
assert len(expected)==435
with Path(sys.argv[1]).open(encoding='utf-8-sig',newline='') as f:
 rows=list(csv.DictReader(f,delimiter=';'))
assert len(rows)==435
def label_terms(p):
 return {' '.join(e['term'].casefold().split()) for e in source[p]['terms']}
eligible=0
for row in rows:
 p=expected.pop((row['Sumber A'],row['Sumber B']))
 same=label_terms(p['first'])&label_terms(p['second'])
 text=row['Nama sama pada label termasuk di luar katalog (teks saja)']
 assert int(row['Jumlah nama sama pada label (teks saja)'])==len(same)
 assert {' '.join(t.casefold().split()) for t in text.split(' | ') if t}==same
 eligible+=bool(same)
 assert int(row['Pasangan bahan berbeda'])==p['candidates']
 assert set(row['Bahan berulang'].split(', ') if row['Bahan berulang'] else [])=={lookup[id] for id in p['repeatedIds']}
 assert row['Temuan']=='0' and row['Aturan terbit']=='0' and row['Sesi']=='Belum ditentukan'
 assert row['Status']=='Diperiksa'
 for side,key in [('A','first'),('B','second')]:
  scope=source[p[key]]['scope']
  assert row['Cakupan '+side]==('Komposisi lengkap di sumber' if scope=='full' else 'Bahan pilihan')
assert not expected
assert eligible==318
print(f"Nama sama secara tekstual pada {eligible} pasangan. Hasil terpisah dari pengulangan berdasarkan ID bahan.")
print(f"PASS P-ALL 435 baris CSV sesuai data uji. Setiap baris mencantumkan dua alamat sumber, dua cakupan, daftar bahan berulang dan jumlah kandidat berbeda yang sesuai. Tidak ada aturan atau temuan publik.")

