"""Independent count of unordered product pairs from the shipped data, without publishing rules."""
from pathlib import Path
from itertools import combinations
import csv,json,sys
root=Path(__file__).resolve().parent.parent/'data'
def read(filename):
    return json.loads((root/filename).read_text(encoding='utf-8'))
def norm(s):
    return ' '.join(s.lower().split())
products=read('products.json')+read('extended-products.json')
dictionary=read('glossary.json')
lookup={norm(k):item['id'] for item in read('ingredients.json') for k in [item['name']]+item['aliases']}
ids=[{lookup[norm(t)] for t in p['ingredients'] if norm(t) in lookup} for p in products]
assert all(1<=len(s)<=30 for s in ids)
assert len(products)==len({p['slug'] for p in products})==2041
assert len({norm(i['name']) for i in dictionary})==5000
assert sum(len(i['aliases']) for i in dictionary)==2228
pairs=shared=candidates=0
for l,r in combinations(ids,2):
    pairs+=1
    overlap=len(l & r)
    shared+=int(overlap>0)
    candidates+=len(l)*len(r)-overlap
assert pairs==2081820
if len(sys.argv)>1:
    names={i['id']:i['name'] for i in read('ingredients.json')}
    def safe(name):
        return ("'" if name.strip().startswith(('=','+','@','-')) else '')+name
    with open(sys.argv[1],encoding='utf-8-sig',newline='') as f:
        reader=csv.reader(f,delimiter=';')
        assert len(next(reader))==6
        for a,b in combinations(range(len(products)),2):
            pa,pb=products[a],products[b]
            sa,na,sb,nb,repeated,count=next(reader)
            assert (sa,sb)==(pa['slug'],pb['slug'])
            assert na==safe(pa['brand']+' '+pa['name']) and nb==safe(pb['brand']+' '+pb['name'])
            overlap=ids[a] & ids[b]
            assert (set(repeated.split(' | ')) if repeated else set())=={names[i] for i in overlap}
            assert int(count)==len(ids[a])*len(ids[b])-len(overlap)
        assert next(reader,None) is None
    print('PASS · Seluruh baris CSV cocok dengan data sumber dan hitungan independen.',file=sys.stderr)
print(json.dumps(dict(products=len(products),brands=len({norm(p['brand']) for p in products}),
                      pairs=pairs,repeated=shared,without=pairs-shared,candidates=candidates,
                      max_mapped=max(map(len,ids)),entries=sum(map(len,ids))),indent=2))
