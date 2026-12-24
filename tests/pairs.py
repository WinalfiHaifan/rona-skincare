"""Run from the skincare folder: python pairs.py D:/XAMPP/php/php.exe
No changes to staff, catalog, browser state or database.
"""
import itertools,json,sys,subprocess
from pathlib import Path
project=Path.cwd()
if not (project/'src/Engine.php').exists():raise SystemExit('Jalankan dari folder skincare.')
def read_json(key):return json.loads((project/'data'/f'{key}.json').read_text(encoding='utf-8-sig'))
products=read_json('products')
catalog=read_json('ingredients')
def norm(s):return ' '.join(s.strip().casefold().split())
labels={norm(word):item['id'] for item in catalog if item['active'] for word in [item['name']]+item['aliases']}
ids={p['slug']:{labels[norm(term)] for term in p['ingredients'] if norm(term) in labels} for p in products}
assert len(ids)==len(products) and all(1<=len(s)<=30 for s in ids.values())
entries=[{'slug':p['slug'],'brand':p['brand'],'product':p['name'],'market':p['market'],'scope':p['scope'],'checked':p['checked'],'url':p['url'],'sourceSection':p['sourceSection'],'terms':[{'term':s,'id':labels.get(norm(s))} for s in p['ingredients']]} for p in products]
terms=[q for e in entries for q in e['terms']]
assert all(t['sourceSection'] and t['url'].startswith('https://') and t['market'] and t['checked'] for t in entries)
assert len(entries)==30 and len(terms)==465 and all(q['term'].strip() for q in terms)
assert len(set(t['slug'] for t in entries))==len(entries)
assert len(set(norm(q['term']) for q in terms))==206
assert sum(q['id'] is not None for q in terms)==105
pairs=list(itertools.combinations(ids,2))
# Oracle: count the intersection and use the product of two set sizes.
def expected(a,b):
 common=sorted(ids[a] & ids[b]);raw=len(ids[a])*len(ids[b])
 return [raw,raw-len(common),common]
php=r"""
require 'src/Engine.php';
$catalog=json_decode(file_get_contents('data/ingredients.json'), true, flags:JSON_THROW_ON_ERROR);
$input=json_decode(stream_get_contents(STDIN),true,flags:JSON_THROW_ON_ERROR);
$data=[];
foreach($input as [$a,$b]){
 $r=\Rona\analyze([['id'=>'A','ingredients'=>$a,'sessions'=>[]],['id'=>'B','ingredients'=>$b,'sessions'=>[]]],$catalog,[]);
 $repeated=array_column($r['repeats'],'id');
 sort($repeated);
 $data[]=[$r['stats']['raw'],$r['stats']['candidates'],$repeated];
}
echo json_encode($data,JSON_THROW_ON_ERROR);
"""
payload=[[sorted(ids[a]),sorted(ids[b])] for a,b in pairs]
exe=sys.argv[1] if len(sys.argv)>1 else 'php'
out=json.loads(subprocess.run([exe,'-r',php],input=json.dumps(payload),text=True,capture_output=True,check=True).stdout)
assert len(out)==len(pairs)
reports=[]
for (left,right),got in zip(pairs,out):
 oracle=expected(left,right)
 if oracle!=got:raise AssertionError((left,right,oracle,got))
 reports.append({'first':left,'second':right,'raw':got[0],'candidates':got[1],'repeatedIds':got[2]})
print(json.dumps({'test':'P-ALL','products':len(ids),'tested':len(pairs),'passed':len(reports),
 'withRepetition':sum(bool(r['repeatedIds']) for r in reports),
 'distinctPairsOnly':sum(not r['repeatedIds'] for r in reports),
 'rawTotal':sum(r['raw'] for r in reports),'candidatesTotal':sum(r['candidates'] for r in reports),
 'terms':len(terms),'distinctTerms':len(set(norm(q['term']) for q in terms)),
 'mappedTerms':sum(q['id'] is not None for q in terms),
 'mappedIds':len({q['id'] for q in terms if q['id'] is not None}),
 'productsAndIngredients':entries,'cases':reports},indent=2))

