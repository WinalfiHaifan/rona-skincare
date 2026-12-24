"""Prepare the supplementary Rona data, kept separate from the reviewed catalog.

Python 3.11+, standard library. See data/SOURCES.md for the attribution chain.
This importer never writes products.json, ingredients.json or the staff database.
"""
from __future__ import annotations

from zipfile import ZipFile
from io import TextIOWrapper, BytesIO
from datetime import date
from xml.etree import ElementTree
import argparse
import csv
import gzip
import hashlib
import html
import http.client
import json
import re
import time
import unicodedata
import urllib.request
from collections import Counter, defaultdict
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / 'data'
ASSETS = ROOT / 'public' / 'assets'
OBF = 'https://static.openbeautyfacts.org/data/en.openbeautyfacts.org.products.csv.gz'
EC = 'https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32025D1175'
COSING = ('https://raw.githubusercontent.com/openfoodfacts/openbeautyfacts/'
          '7497cea8a8a90687d2e5175e9ecb46b7ca75a60b/cosing/COSING_Ingredients-Fragrance.Inventory_v2.csv')
UA = 'Rona/3.0 (student project, skincare product catalog)'
IMAGE = 'https://images.openbeautyfacts.org'
MARKETS = {
    'United States': 'Amerika Serikat', 'United Kingdom': 'Britania Raya', 'France': 'Prancis',
    'Turkey': 'Turki', 'Türkiye': 'Turki', 'Germany': 'Jerman', 'Netherlands': 'Belanda',
    'Spain': 'Spanyol', 'Singapore': 'Singapura', 'Morocco': 'Maroko', 'Canada': 'Kanada',
    'Switzerland': 'Swiss', 'Colombia': 'Kolombia', 'Norway': 'Norwegia', 'Italy': 'Italia',
    'Belgium': 'Belgia', 'World': 'Internasional', 'Poland': 'Polandia',
    'Greece': 'Yunani', 'Thailand': 'Thailand', 'Ireland': 'Irlandia', 'Egypt': 'Mesir',
    'South Korea': 'Korea Selatan', 'Japan': 'Jepang', 'Sweden': 'Swedia',
    'Finland': 'Finlandia', 'Philippines': 'Filipina', 'Mexico': 'Meksiko', 'Brazil': 'Brasil',
    'New Zealand': 'Selandia Baru', 'United Arab Emirates': 'Uni Emirat Arab',
    'Russia': 'Rusia', 'China': 'Tiongkok', 'Portugal': 'Portugal', 'Denmark': 'Denmark',
}
BRANDS = {
    'larocheposay': 'La Roche-Posay', 'garnier': 'Garnier', 'nivea': 'NIVEA', 'niveasun': 'NIVEA Sun',
    'cerave': 'CeraVe', 'theordinary': 'The Ordinary', 'lorealparis': 'L’Oréal Paris',
    'loreal': 'L’Oréal', 'eucerin': 'Eucerin', 'lorealconsumerproducts': 'L’Oréal',
    'bioderma': 'Bioderma', 'aveeno': 'Aveeno', 'cetaphil': 'Cetaphil', 'ponds': "Pond’s",
    'ohmyglow': 'OMG', 'yvesrocher': 'Yves Rocher', 'biore': 'Bioré', 'elf': 'e.l.f.',
    'neutrogena': 'Neutrogena', 'unilever': 'Unilever', 'avene': 'Avène',
    'bioaqua': 'BIOAQUA', 'whitelab': 'Whitelab', 'thedermaco': 'The Derma Co',
    'cosrx': 'COSRX', 'mixa': 'Mixa', 'dm': 'dm', 'hema': 'HEMA', 'olay': 'Olay',
}
# Category selection is for browsing only. Exclude unrelated goods and ambiguous body formulations.
SKIP = re.compile(
    r'\b(?:baby|bebe|kids?|enfants?|bambini|hair|cheveu[x]?|shampo\w*|conditioner|curl\w*|braids?|scalp|'
    r'shower|body\w*|corps|hand\w*|mains?|feet|foot|pieds?|legs?|nails?|ongles?|mousse a raser|beard|rasage|'
    r'shaving|wax|barba|bain|l[ei]vres?|lip\w*|mascara|eye[- ]?liner|foundation|powder makeup|makeup primer|'
    r'bronzer|foun[d]? de teint|fragrance|perfume|razor|dental|oral|capillaire|elvital|cabelo|tanning|'
    r'after[- ]?sun|autobronzant|bodylotion|korper\w*|sun spray|spray solaire|famil\w*|infant|diaper|'
    r'tissues?|lingettes?|wipes?|hygiene intime|pain de savon|spulung|hairspray|shea butter raw)\b'
)
LABEL_JUNK = re.compile(
    r'(?i)(https?://|www\.|[<>_=|!?%{}\\]|[•·]|[0-9]{6,}|\. [A-Z]|'
    r'\b(?:ingredients?|ingredi[eé]nts|inci|contains?|may contain|directions|avoid|active|inactive|warning|'
    r'packaging|produit|use only|fil code|list of|origin|apply|external|free from|for the|suitable|product)\b)'
)


def clean(s):
    return ' '.join(s.replace('\u200b', '').split()).strip()


def fold(s):
    return ''.join(c for c in unicodedata.normalize('NFKD', s.lower()) if not unicodedata.combining(c))


def key(s):
    return re.sub(r'[\W_]+', '', fold(s))


def ean(code):
    if len(code) not in {8, 12, 13, 14} or not code.isascii() or not code.isdigit():
        return False
    return sum(int(d) * (1 if i % 2 == 0 else 3) for i, d in enumerate(reversed(code))) % 10 == 0


def classify(name, tags):
    """Return a conservative display category and a confidence tier, or no match."""
    name, tags = fold(name), fold(tags).replace('-', ' ').replace('en:', ' ')
    if SKIP.search(name) or re.search(r'body|hand cream|makeup$|nail|hair|douche|children|tooth|lip balm|deodorant', tags):
        return
    if re.search(r'\b(eye (cream|balm|gel|serum|contour)|under eye|contour (des )?yeux|soin yeux|augencreme|eye treatment|contorno de ojos)\b', name) or 'eye cream' in tags:
        return 'Krim mata', 3
    if re.search(r'\b(toner|tonique|face tonic|tonico facial|gesichtswasser)\b', name) or 'face toner' in tags:
        return 'Toner', 3
    if re.search(r'\b(mask|masque|gesichtsmaske|mascarilla facial|sheet mask)\b', name) or 'face mask' in tags:
        return 'Masker', 2
    if re.search(r'\b(exfoliat\w*|peeling|face scrub|facial scrub|gommage)\b', name) or 'face scrub' in tags:
        return 'Eksfolian', 3
    if re.search(r'\b(micell\w*|face wash|facewash|cleanser|cleansing (gel|foam|milk|balm|oil)|nettoyant|demaquillant\w*|'
                 r'limpiador facial|limpieza facial|face cleansing|gesichtsreinigung|facial (?:foam|wash|gel)|waschgel|'
                 r'mousse nettoyante|gel moussant|sabun muka|pembersih wajah)\b', name):
        return 'Pembersih wajah', 3
    if 'cleanser' in tags or 'cleansing water' in tags or 'gesichtsreinigung' in tags:
        return 'Pembersih wajah', 2
    if re.search(r'\b(sunscreen|sunblock|sun cream|suncare|sun protection|spf\s*\d+|fps\s*\d+|solaire|solar|'
                 r'sonnencreme|sonnenschutz|uv (guard|protection|aqua|shield))\b', name) or 'sunscreen' in tags:
        face = re.search(r'fac[ei]|visage|gesicht|rostro|viso|ansikte|face|acne|facial', name + ' ' + tags)
        return 'Tabir surya', 3 if face else 1
    if re.search(r'\b(serum|ampoule|ampul|essence|serumun|serumu)\b', name) or 'serum' in tags:
        return 'Serum', 3
    if re.search(r'face cream|facial (lotion|cream)|night cream|day cream|creme de (jour|nuit)|tagescreme|nachtcreme|'
                 r'gesichtscreme|crema viso|crema facial|moisturi[sz]er|moisturi[zs]ing (cream|gel)|face gel|creme visage|'
                 r'visage.*hydratant|hydratant.*visage|moisturi[zs]e cream|feuchtigkeitscreme', name):
        return 'Pelembap', 3
    if re.search(r'facial creams|face creams|day creams|night creams|face moisturizer|anti wrinkles creams|face lotions', tags):
        return 'Pelembap', 2
    return None


def split_ingredients(text):
    text = clean(text).rstrip('. ')
    text = re.sub(r'^(?:ingredients?|ingrédients|inci)\s*:?\s*', '', text, flags=re.I)
    if LABEL_JUNK.search(text) or text.count('(') != text.count(')') or text.count(',') < 5:
        return []
    # Retain numeric commas in e.g. 1,2-Hexanediol. Reject ambiguous split parentheses.
    parts = re.split(r'(?<!\d),\s*|(?<=\d),\s+|(?<=\d),(?!\d)', text)
    items = {}
    for raw in parts:
        # Drop unmistakable package sizes, footnotes and manufacturer's formula codes.
        # Retain [nano], parenthesised names and ambiguous combined terms verbatim.
        term = re.sub(r'^\(50mL & 20mL\)\s*', '', raw.strip(' *†.-'), flags=re.I)
        term = re.sub(
            r"(?:\.\s*\*\s*(?:ingrédients issus de l'agriculture biologique|à base d'huiles essentielles naturelles)"
            r"|\.\s*(?:\[PI02427\]|\[BI 442\]|\(F\.I\.L B54894/2\))|\*biologique)$", '', term, flags=re.I
        ).strip()
        if (not 2 <= len(term) <= 95 or not re.search(r'[a-zA-Z]{2}', term)
                or term.count('(') != term.count(')') or ';' in term or ':' in term):
            return []
        if term[-1] in '/+' or term[0] in '/+':
            return []
        items[term.casefold()] = term
    # Entries are sets of label terms, never an indication of concentrations.
    return [items[k] for k in sorted(items)]


def parse_product(row, reference, active, checked):
    code, name = row['code'], clean(row['product_name'])
    brand = clean(row['brands_en'].split(',')[-1])
    if not ean(code) or not 4 <= len(name) <= 86 or not 2 <= len(brand) <= 42:
        return
    if ('en:ingredients-completed' not in row['states_tags'] or not row['image_ingredients_small_url']
            or not row['image_small_url'] or row['data_quality_errors_tags'] or not row['countries_en']):
        return
    if not re.search(r'[a-zA-Z]{3}', name) or re.search(r'[<>{}=\\@]|\bwww\.|https?:|[0-9]{9,}', name + brand):
        return
    category = classify(name, row['categories_tags'])
    if not category:
        return
    category, tier = category
    if tier < 2:
        return
    for url in (row['image_small_url'], row['image_ingredients_small_url']):
        if not re.fullmatch(r'https://images\.openbeautyfacts\.org/images/products/[\d/]+/(?:front|ingredients)_[a-z_-]+\.\d+\.200\.jpg', url):
            return
    terms = split_ingredients(row['ingredients_text'])
    if not 7 <= len(terms) <= 70:
        return
    hit = len({x.upper() for x in terms} & reference)
    nactive = len({x.upper() for x in terms} & active)
    if not nactive or hit / len(terms) < 0.60:
        return
    brand = BRANDS.get(key(brand), brand.replace('-', ' ').title() if brand.islower() else brand)
    if key(name).startswith(key(brand)) and name.casefold().startswith(brand.casefold() + ' '):
        name = name[len(brand):].strip()
    if len(name) < 4 or key(name) == key(brand):
        return
    markets = [clean(c) for c in row['countries_en'].split(',') if clean(c)]
    market = 'Indonesia' if 'Indonesia' in markets else markets[0]
    market = MARKETS.get(market, market)
    size = clean(row['quantity'])
    if not re.fullmatch(r'\d[\d,.]*\s*(?:ml|g|cl|l|oz|gr|fl\.?\s*oz\.?)', size, re.I):
        size = ''
    score = (tier + hit / len(terms) * 4 + min(nactive, 4) / 4 + (0.35 if size else 0)
             + (1 if 'en:photos-validated' in row['states_tags'] else 0)
             + (5 if market == 'Indonesia' else 0))
    return score, {
        'slug': f'obf-{code}', 'brand': brand, 'name': name, 'category': category,
        'url': f'https://world.openbeautyfacts.org/product/{code}', 'scope': 'full',
        'sourceSection': 'Ingredients text · Open Beauty Facts', 'market': market, 'checked': checked,
        'ingredients': terms, 'reviewed': False, 'barcode': code, 'size': size,
        'image': row['image_small_url'], 'ingredientImage': row['image_ingredients_small_url'],
        'source': 'Open Beauty Facts',
    }


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8'))


def write_json(path, content):
    path.write_text(json.dumps(content, ensure_ascii=False, indent=2) + '\n', encoding='utf-8', newline='\n')


def products(src, reference, checked):
    active = {i['name'].upper() for i in read_json(DATA / 'ingredients.json')}
    candidates = []
    with gzip.open(src, 'rt', encoding='utf-8') as f:
        for row in csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE):
            if row.get('image_ingredients_small_url'):
                item = parse_product(row, reference, active, checked)
                if item:
                    candidates.append(item)
    existing = {key(p['brand'] + p['name']) for p in read_json(DATA / 'products.json')}
    seen = set()
    records = []
    for score, p in sorted(candidates, key=lambda x: (-x[0], x[1]['barcode'])):
        identity = key(p['brand'] + p['name'])
        if identity in existing or p['barcode'] in seen:
            continue
        existing.add(identity)
        seen.add(p['barcode'])
        records.append(p)
    return records


# Translation of inventory function labels, not an evaluation of the finished product.
FUNCTIONS = {
    'SKIN CONDITIONING': 'Pengondisi kulit', 'SURFACTANT': 'Surfaktan', 'PERFUMING': 'Pewangi',
    'HAIR CONDITIONING': 'Pengondisi rambut', 'EMOLLIENT': 'Emolien', 'EMULSIFYING': 'Pengemulsi',
    'ANTIOXIDANT': 'Antioksidan', 'SKIN PROTECTING': 'Pelindung kulit', 'HUMECTANT': 'Humektan',
    'CLEANSING': 'Pembersih', 'VISCOSITY CONTROLLING': 'Pengatur kekentalan', 'MASKING': 'Penyamar bau',
    'ANTISTATIC': 'Antistatis', 'FILM FORMING': 'Pembentuk lapisan', 'ANTIMICROBIAL': 'Antimikroba',
    'SOLVENT': 'Pelarut', 'EMULSION STABILISING': 'Penstabil emulsi', 'ASTRINGENT': 'Astringen',
    'BINDING': 'Pengikat', 'FOAM BOOSTING': 'Penguat busa', 'ABRASIVE': 'Abrasif', 'TONIC': 'Tonik',
    'HAIR DYEING': 'Pewarna rambut', 'COSMETIC COLORANT': 'Pewarna kosmetik', 'HAIR FIXING': 'Penata rambut',
    'BLEACHING': 'Pemutih', 'OPACIFYING': 'Pemburam', 'FOAMING': 'Pembentuk busa', 'BUFFERING': 'Penyangga pH',
    'PRESERVATIVE': 'Pengawet', 'BULKING': 'Penambah volume', 'HYDROTROPE': 'Hidrotrop',
    'DEODORANT': 'Deodoran', 'UV ABSORBER': 'Penyerap UV', 'ABSORBENT': 'Penyerap',
    'CHELATING': 'Pengikat ion logam', 'ORAL CARE': 'Perawatan mulut', 'PLASTICISER': 'Pemlastis',
    'SOOTHING': 'Penenang kulit', 'ANTISEBORRHOEIC': 'Pengatur sebum', 'ANTICAKING': 'Antikempal',
    'FLAVOURING': 'Perisa', 'STABILISING': 'Penstabil', 'NAIL CONDITIONING': 'Pengondisi kuku',
    'ANTIDANDRUFF': 'Antiketombe', 'MOISTURISING': 'Pelembap', 'REDUCING': 'Pereduksi',
    'HAIR WAVING OR STRAIGHTENING': 'Pengeriting atau pelurus rambut', 'ANTIPLAQUE': 'Antiplak',
    'UV FILTER': 'Filter UV', 'REFRESHING': 'Penyegar', 'ANTIFOAMING': 'Antibusa',
    'DEPILATORY': 'Penghilang rambut', 'SMOOTHING': 'Penghalus kulit', 'DENATURANT': 'Denaturan',
    'ANTIPERSPIRANT': 'Antiperspiran', 'OXIDISING': 'Pengoksidasi', 'GEL FORMING': 'Pembentuk gel',
    'ANTICORROSIVE': 'Antikorosi', 'REFATTING': 'Pemulih lemak', 'KERATOLYTIC': 'Keratolitik',
    'PROPELLANT': 'Propelan', 'DETANGLING': 'Pengurai rambut kusut', 'TANNING': 'Pencokelat kulit',
    'PEARLESCENT': 'Pemberi kilau mutiara',
}
CATEGORIES = [
    ('Perlindungan UV', {'UV FILTER'}),
    ('Pelembap', {'HUMECTANT', 'MOISTURISING', 'EMOLLIENT'}),
    ('Antioksidan', {'ANTIOXIDANT'}),
    ('Pembersih', {'CLEANSING'}),
    ('Pengawet', {'PRESERVATIVE'}),
    ('Pengondisi kulit', {'SKIN CONDITIONING', 'SMOOTHING', 'SOOTHING', 'SKIN PROTECTING'}),
    ('Aroma', {'PERFUMING', 'MASKING'}),
    ('Pewarna', {'COSMETIC COLORANT'}),
]
# Conservative alternative names for text lookup, never automatic ingredient mapping.
NON_NAME = re.compile(
    r'(?i)\b(?:a|an|the|in|of|from|is|with|to|on|and|for|or|its|at|by|that|as|which|'
    r'product|compound|process|reaction|extract|oil|mixture|juice|leaf|cosmetic|'
    r'formula|containing|consisting|obtained|natural|polymer|copolymer|derivative|'
    r'produced|material|plant|version|group|vitamin|esters|alcohols|salts|acids|'
    r'egg|eggs|skin|seed|milk|flower|solution|oils|oiled|powder|seeds|derived|glycols|fraction|derivatives|'
    r'food|mammalian|tallow|ureas|alkyls|soy|corn|tree|animal|hydrocarbon|aliphatic|tissue|human|vegetable|'
    r'distillate|polymers|resin|hydrolysed|wool|eu|substances|other|based|products|colorant|composition|complex|origin|c[a-z]{1,3} no)\b'
)
BAD_ALIAS = {
    'acetate', 'alcohol', 'acid', 'acetone', 'tocopherolum', 'tocopherol', 'acidum ascoribicum',
    'retinoid', 'vitamin c', 'vitaminum a', 'vitaminum e', 'salicylate', 'coenzyme', 'bha', 'aha',
    'unknown', 'none', 'cresol', 'lacca', 'extract', 'oil', 'liquid', 'citric', 'acidum', 'propanol', 'colours',
}


def resolve_terms(path):
    data = path.read_text(encoding='utf8')
    names = {}
    for row in re.findall(r'<tr[^>]*>(.*?)</tr>', data, re.S):
        cells = [clean(html.unescape(re.sub(r'<[^>]*>', '', c)))
                 for c in re.findall(r'<td[^>]*>(.*?)</td>', row, re.S)]
        if len(cells) == 2 and cells[0].isdigit():
            names[cells[1].upper()] = int(cells[0])
    if len(names) < 30000 or names.get('RETINOL') != 24134:
        raise ValueError('Sumber tidak cocok dengan glosarium Komisi Eropa 2025/1175.')
    return names


def inventory(path):
    records = []
    with path.open(encoding='utf8', newline='') as f:
        for row in csv.reader(f):
            # Record 92513 in the pinned archive includes an extra empty column before the chemical name.
            if len(row) == 11 and row[:2] == ['92513', 'PALMITOYL TRIPEPTIDE-1'] and row[5:7] == ['', '']:
                del row[6]
            if len(row) == 10 and row[0].isdigit():
                records.append(tuple(clean(v) for v in row))
    return records


def cas_list(cell):
    valid = []
    for s in re.findall(r'\b\d{2,7}-\d{2}-\d\b', cell):
        digits = s.replace('-', '')
        if sum((i + 1) * int(n) for i, n in enumerate(digits[:-1][::-1])) % 10 == int(digits[-1]):
            valid.append(s)
    return list(dict.fromkeys(valid))


def alternative_names(row, official):
    # Require one good CAS number for alternatives from the mixed chemical/description field.
    cas = cas_list(row[4])
    for index, field in [(2, 'INN'), (3, 'Ph. Eur.'), (6, 'Chem/IUPAC')]:
        if index == 6 and (len(cas) != 1 or row[4] != cas[0] or ';' in row[index]):
            continue
        for part in row[index].split(';'):
            candidate = clean(re.sub(r'\s*\[[^\]]+\]$', '', part))
            if (not 4 <= len(candidate) <= 65 or len(candidate.split()) > 5
                    or candidate.upper() in official or key(candidate) == key(row[1])
                    or candidate.lower() in BAD_ALIAS or NON_NAME.search(candidate)
                    or not re.fullmatch(r"[A-Za-z0-9][-A-Za-z0-9 ,()']+[a-zA-Z0-9)]", candidate)
                    or not re.search(r'[A-Za-z]{4}', candidate)
                    or re.search(r'[a-zA-Z]{3},[a-zA-Z]{3}', candidate)
                    or candidate.count('(') != candidate.count(')')):
                continue
            yield candidate, field


def glossary(cache, source_rows, limit=2000):
    official = resolve_terms(cache / 'eu.html')
    core = {p['name'].upper(): p['name'] for p in read_json(DATA / 'ingredients.json')}
    seen_terms = Counter(t.upper() for p in source_rows for t in p['ingredients'])
    rows = inventory(cache / 'cosing.csv')
    assignment = defaultdict(set)
    options = {}
    for row in rows:
        name = row[1].upper()
        if name not in official:
            continue
        alternatives = list(alternative_names(row, official))
        for alias, field in alternatives:
            assignment[alias.casefold()].add(name)
        options[name] = row, alternatives
    records = []
    for name, (r, alternatives) in options.items():
        functions = [f.strip() for f in r[8].upper().split(',') if f.strip() in FUNCTIONS]
        if not functions or len(name) > 100:
            continue
        aliases = {}
        for alias, field in alternatives:
            if len(assignment[alias.casefold()]) == 1:
                aliases.setdefault(alias.casefold(), (alias, field))
        category = next((label for label, targets in CATEGORIES if targets.intersection(functions)), 'Pendukung formula')
        rank = (name in core, seen_terms[name], bool(aliases), category != 'Pendukung formula', -len(name))
        item = {
            'name': core.get(name, name), 'aliases': [v[0] for v in aliases.values()],
            'aliasFields': [v[1] for v in aliases.values()],
            'functions': [FUNCTIONS[f] for f in functions], 'category': category,
            'cas': ' / '.join(cas_list(r[4])),
            'source': f'CosIng 2016, ref. {r[0]} · EU 2025/1175, entri {official[name]}',
            'url': 'https://eur-lex.europa.eu/eli/dec_impl/2025/1175/oj/eng',
            'cosingId': int(r[0]), 'entry': official[name],
            'limitation': 'Fungsi dari inventaris 2016. Peran dalam formula dan kadar perlu dikonfirmasi pada produsen.',
            'reviewed': False,
        }
        records.append((rank, item))
    records.sort(key=lambda x: x[0], reverse=True)
    return [v for rank, v in records[:limit]]

def glossary3(cache, core, ext):
    base = glossary(cache, core + ext[:520])
    names = {p['name'].upper() for p in base}
    extra = [p for p in glossary(cache, core + ext, 5000) if p['name'].upper() not in names]
    return (base + extra)[:5000]


SNAPSHOT = '2026-12-24'
INDONESIA = DATA / 'id-label-facts.json'
ID_SITES = {'Wardah': 'www.wardahbeauty.com/id/product/skincare/',
            'Avoskin': 'www.avoskinbeauty.com/product/',
            'Kahf': 'www.kahfeveryday.com/product/',
            'Somethinc': 'www.somethinc.com/id/product/detail/'}
ID_SOURCE = 'Pilihan bahan dari halaman merek Indonesia'
SELECTION = DATA / 'obf-selection.tsv.gz'
OBF_DIGEST = 'e2679e89a8bee5b60a2ad24b2df5b5998b93fed2743f0e4c6a4c1b0da9b302d7'
COSING_DIGEST = '2e6dbe7a49555fa00fd90856283f5d90b6404c8a951c0bcc4ed5d313d1d5647a'
EU_DIGEST = '9ff6ec495ffc88ef9aadbab71a26e036d02a78e8c6b72e0a2ac727eec004ff21'
OBF_FIELDS = ('code', 'product_name', 'brands_en', 'quantity', 'categories_tags', 'countries_en',
              'ingredients_text', 'states_tags', 'data_quality_errors_tags', 'image_small_url',
              'image_ingredients_small_url')


def ensure(test, message):
    if not test:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def eu_digest(terms):
    return digest(json.dumps(terms, sort_keys=True, ensure_ascii=False).encode('utf8'))


def extract(dump, codes):
    """Extract only the 11 fields used for the published selection, in the original order."""
    ensure(digest(dump.read_bytes()) == OBF_DIGEST, 'Arsip OBF tidak sama dengan rilis 24 Desember 2026.')
    selected = set(codes)
    rows = ['\t'.join(OBF_FIELDS)]
    count = 0
    with gzip.open(dump, 'rt', encoding='utf-8') as f:
        for row in csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE):
            count += 1
            if row['code'] in selected:
                rows.append('\t'.join(row[k] for k in OBF_FIELDS))
    ensure(count == 84738 and len(rows) == len(selected) + 1, 'Periksa ulang jumlah baris ekspor OBF.')
    return ('\n'.join(rows) + '\n').encode('utf8')

SELECTION_DIGEST = 'a0232e94a530a214bd60f828ad83937f318a0159ce9a7ea29b6b0d051e09095d'


def reference_terms(path):
    # Preserve the raw 10-column reference vocabulary used to screen the 2026-12-24 sample.
    with path.open(encoding='utf8', newline='') as f:
        return {i[1].strip().upper() for i in csv.reader(f) if len(i) == 10 and i[0].isdigit()}


def photos(records, target, limit):
    """Download only unmodified front thumbnails, sequentially, respecting server responses."""
    target.mkdir(exist_ok=True, parents=True)
    connection = http.client.HTTPSConnection('images.openbeautyfacts.org', timeout=13)
    successes = failures = 0
    for p in records:
        if successes >= limit:
            break
        file = target / f"obf-{p['barcode']}.jpg"
        if file.is_file():
            successes += 1
            continue
        try:
            connection.request('GET', p['image'].removeprefix(IMAGE), headers={'User-Agent': UA})
            response = connection.getresponse()
            data = response.read(250000)
            if response.status in (429, 403):
                print('Photo hosting unavailable. Stopping at', response.status, flush=True)
                break
            if (response.status != 200 or not data.startswith(b'\xff\xd8')
                    or not data.rstrip().endswith(b'\xff\xd9') or len(data) < 1000):
                failures += 1
                continue
            file.write_bytes(data)
            successes += 1
            if successes % 20 == 0:
                print('Cached', successes, 'Unavailable', failures, flush=True)
            time.sleep(.16)
        except (OSError, http.client.HTTPException) as e:
            failures += 1
            connection.close()
            if failures > 20 and failures > successes // 2:
                print('Network unavailable:', e, flush=True)
                break
    connection.close()
    print('Cached', successes, 'Unavailable', failures, flush=True)




ID_INDEX = 'https://www.kaggle.com/datasets/israhabibi/bpom-indonesia-product-registry'
ID_LABEL = 'https://www.kaggle.com/datasets/rama87/indonesian-skincare-sample-dataset'
ID_OFFICIAL = 'https://cekbpom.pom.go.id/produk-kosmetika/'
REG_SHA = '3b1ce961cb9f01a4b0bcd585e6ee6ebe9ba1c1ab0171570c3e8dacb12fcab902'
INDO_SHA = 'feb890132f9ba85521cb610c8d019f5adbc16b2230c6129d04edda2d5efba518'
PROHIBITED = re.compile(
    r'(?i)\b(?:baby|anak|kids?|eyelash(?:es)?|lash(?:es)?|hair|rambut|body\w*|tubuh|tangan|kaki|'
    r'hand\w*|kuku|scalp|gigi|nail\w*|bulu|alis|shampoo|lip\w*|fragrance|perfume|parfum|deo\w*|'
    r'eyebrow\w*|brow\w*|heels?|knee\w*|hijab|bibir|intimate|underarm\w*|ketiak|private|intim|'
    r'foundation|mist rambut|make[- ]?up|cushion|maskara|mascara|concealer|eyeliner|tooth\w*)\b'
)


def registry_records(path):
    """Secondary CC0 export. Only the comparison fields, never identity or address data."""
    ensure(digest(path.read_bytes()) == REG_SHA, 'Arsip registrasi berbeda.')
    keep = []
    with ZipFile(path).open('bpom_data.csv') as stream:
        for row in csv.DictReader(TextIOWrapper(stream, encoding='utf8')):
            number, expiry = row['product_register'], row['product_expired']
            if not re.fullmatch(r'N[ABCDE]\d{11}', number) or not re.fullmatch(r'20\d\d-\d\d-\d\d', expiry):
                continue
            if row['status'] != 'Berlaku' or date.fromisoformat(expiry) < date.fromisoformat(SNAPSHOT):
                continue
            name, brand = [clean(html.unescape(row[f])) for f in ('product_name', 'product_brands')]
            if not (4 <= len(name) <= 100 and 2 <= len(brand) <= 50 and re.search('[a-zA-Z]', brand)):
                continue
            if PROHIBITED.search(name) or re.search(r'[@<>=\\{}]|https?:|www\.|[0-9]{8}', brand + name):
                continue
            kind = classify(name, '')
            if (not kind or re.search(r'(?i)\b(?:essence|spray|after.?shave|hair|deodorant|hijab|ear|mascara|pewangi|serum payudara|powder|lipstik|parfums?|brows?|shower|deospray|tato|breast|batuk|madu)\b', name)
                    or re.search(r'(?i)\b(?:parfums?|hair|deodorant|baby|kids|nail|fragrance)\b', brand)):
                continue
            keep.append({
                'brand': brand, 'name': name, 'category': kind[0],
                'registration': number, 'recordedExpiry': expiry,
                'source': 'Isra Nurul Habibi · BPOM Indonesia Product Registry v1 (2026-08-10)',
                'url': ID_OFFICIAL, 'market': 'Indonesia', 'checked': SNAPSHOT, 'reviewed': False,
            })
    # Keep the newest recorded expiry when archived names repeat under several registrations.
    keep.sort(key=lambda p: (p['recordedExpiry'], p['registration']), reverse=True)
    seen, unique = set(), {}
    for item in keep:
        identity = key(item['brand'] + item['name'])
        if identity in seen or item['registration'] in unique:
            continue
        seen.add(identity)
        unique[item['registration']] = item
    return sorted(unique.values(), key=lambda p: (key(p['brand']), key(p['name']), p['registration']))


def sample_rows(path):
    ensure(digest(path.read_bytes()) == INDO_SHA, 'Sampel Indonesia berbeda.')
    with ZipFile(path) as outer, ZipFile(BytesIO(outer.read('product.xlsx'))) as wb:
        shared = [''.join(i.itertext()) for i in ElementTree.fromstring(wb.read('xl/sharedStrings.xml'))]
        for row in ElementTree.fromstring(wb.read('xl/worksheets/sheet1.xml')).findall('.//{*}row'):
            values = {}
            for cell in row.findall('{*}c'):
                v = cell.findtext('{*}v') or ''
                if v and cell.get('t') == 's':
                    v = shared[int(v)]
                values[re.sub(r'\d+', '', cell.get('r'))] = v
            yield values


FACE_LABEL = [
    ('Krim mata', r'eye[ -]?(?:contour|balm|cream|serum|repair)|contour.*yeux|augenpflege|contorno occhi|creme yeux'),
    ('Pembersih wajah', r'cleansing (?:butter|water|lotion|cream|mousse|wash|fluid|face)|gel (?:limpiador|lavant visage)|(?:face|facial) .*wash|'
                        r'make[- ]?up remover|reinigungsgel|reinigungsmilch|gesichtswaschgel|gesichtsreinigung|eau nettoyante|mousse nettoyant|'
                        r'waschcreme|reinigungsschaum|reinigungsol|cleansing oil|gel purifiant|face cleansing|demaquillante|esfoliante viso|limpeza facial'),
    ('Pelembap', r'creme (?:de )?(?:jour|nuit|visage|faciale|hydratante|anti.?age)|soin (?:de )?(?:jour|nuit|visage|hydratant|anti.?age)|'
                 r'(?:visage|facial|face|viso|gesicht).{0,23}(?:lotion|cream|creme|balm|hydrat|balsam|moisturi|emulsion|gel)|'
                 r'(?:lotion|cream|creme|balm|hydrat|balsam|moisturi|emulsion|gel).{0,24}(?:visage|facial|face|viso|gesicht)|'
                 r'feuchtigkeitspflege|gesichtspflege|tagespflege|nachtpflege|moisturi[zs]ing lotion|anti.?wrinkle cream|crema hidratante|'
                 r'hydrating cream|face oil|facial oil|crema (?:giorno|notte)|acne gel|anti imperfections'),
    ('Toner', r'face mist|facial mist|toning lotion|eau florale|lotion tonique|tonic lotion|tonic facial'),
    ('Tabir surya', r'sun ?screen|u[vb] (?:fluid|gel|cream|protect|defense)|sun (?:gel|fluid|block|milk)|solschutz|sonnenmilch|protector solar|sunblock|sun protect'),
    ('Masker', r'maschera viso|mascara facial|gesichtsmaske|mascarilla|clay mask|masque visage'),
]
UNRELATED = re.compile(
    r'(?i)\b(?:tissu|capelli|maschera capelli|lippen|haar\w*|capill\w*|hair\w*|lash\w*|eyelash\w*|nail\w*|'
    r'brow\w*|back|butt|deo\w*|wipes|spray solaire|oral|douche|soap bar|intime|shave|lash|foot|heel|balayage|'
    r'knee|moustache|elbow|nipple|perspirant|rasier\w*|feet|facemask ffp|tan(?:ning)?|baby|sensitive skin deodorant|'
    r'creme pour les mains|bambin\w*|rambut|beard|tattoo|straighte\w*|locks?|curls?|styling|garnier fructis|fructis|'
    r'underarm|facial tissues|spray sunscreen|cushion|sulfate free shampoo|air dry|adoucissant|mascara|shaving|denture)\b'
)


def broader(row):
    name, tags = fold(row['product_name']), fold(row['categories_tags'])
    if not name or PROHIBITED.search(name) or SKIP.search(name) or UNRELATED.search(name):
        return
    if re.search('body|hand|hair|nail|lip-care|lip-balm|shampoo|children|toothpaste|deodorant|makeup|fragrance|after-sun|foot|shower', tags):
        return
    category = classify(name, tags)
    if category:
        return category
    for kind, pattern in FACE_LABEL:
        if re.search(pattern, name):
            return kind, 2
    if 'en:face' in tags.split(',') and re.search(r'cream|creme|gel|pflege|soin|moisture|hydrata|hydratant|anti.?age', name):
        return 'Pelembap', 1


def label3(text):
    # Also accept obvious bullets and semicolons, retaining locants and qualifiers.
    raw = clean(text)
    raw = re.sub(r'(?i)^(?:ingredients?|ingrédients|inci|composition)\s*:?\s*', '', raw)
    raw = re.sub(r'(?i)\s*(?:\(?f\.?i\.?l\.? ?[a-z]?\s*[0-9/ -]{4,}\)?|\*+\s*(?:ingr[eé]dients? issus? de|from organic).*)$', '', raw)
    raw = re.sub(r'\s*[•·;]\s*', ', ', raw)
    raw = re.sub(r'\s+\.\s+', ', ', raw)
    raw = re.sub(r',(?:\s*,)+', ',', raw)
    raw = raw.replace('®', '').strip(' ,.')
    raw = re.sub(r'(?i)\s*\*+(?=[,.]|$)', '', raw)
    return split_ingredients(raw)


def candidate3(row, reference, active):
    name = clean(row['product_name'])
    code = row['code']
    brand = clean(row['brands_en'].split(',')[-1])
    if not ean(code) or not 4 <= len(name) <= 95 or not 2 <= len(brand) <= 42 or not row['ingredients_text']:
        return
    if not re.search(r'[a-zA-Z]{3}', name) or re.search(r'[<>{}=\\@]|\bwww\.|https?:|[0-9]{9,}', name + brand):
        return
    kind = broader(row)
    if not kind:
        return
    category, tier = kind
    terms = label3(row['ingredients_text'])
    if not 6 <= len(terms) <= 85:
        return
    hits = {t.upper() for t in terms}
    match = len(hits & reference) / len(hits)
    if not hits.intersection(active) or match < .55:
        return
    brand = BRANDS.get(key(brand), brand.replace('-', ' ').title() if brand.islower() else brand)
    if name.casefold().startswith(brand.casefold() + ' '):
        name = name[len(brand):].strip()
    if len(name) < 4 or key(name) == key(brand):
        return
    markets = [clean(c) for c in row['countries_en'].split(',') if clean(c)]
    market = 'Indonesia' if 'Indonesia' in markets else (markets[0] if markets else 'Tidak tercatat')
    market = MARKETS.get(market, market)
    size = clean(row['quantity'])
    if not re.fullmatch(r'\d[\d,.]*\s*(?:ml|g|cl|l|oz|gr|fl\.?\s*oz\.?)', size, re.I):
        size = ''
    def image_url(field, kind):
        url = row[field]
        if (re.fullmatch(r'https://images\.openbeautyfacts\.org/images/products/[\d/]+/' + kind + r'_[a-z_-]+\.\d+\.200\.jpg', url)
                and ''.join(url.split('/')[5:-1]) == code.zfill(13)):
            return url
        return ''
    front = image_url('image_small_url','front')
    label = image_url('image_ingredients_small_url','ingredients')
    score = (tier + 4 * match + bool(front) + bool(label) + (0.2 if size else 0) + (8 if market == 'Indonesia' else 0))
    return score, {
        'slug': 'obf-' + code, 'name': name, 'brand': brand, 'category': category,
        'url': 'https://world.openbeautyfacts.org/product/' + code, 'market': market,
        'scope': 'full', 'sourceSection': 'Ingredients text · Open Beauty Facts', 'checked': SNAPSHOT,
        'ingredients': terms, 'reviewed': False, 'barcode': code, 'size': size, 'image': front,
        'ingredientImage': label, 'source': 'Open Beauty Facts',
    }


def extra_obf(dump, reference, active, legacy):
    candidates = []
    known = {p.get('barcode') for p in legacy}
    seen = {key(p['brand'] + p['name']) for p in legacy}
    with gzip.open(dump, 'rt', encoding='utf8') as stream:
        for row in csv.DictReader(stream, delimiter='\t', quoting=csv.QUOTE_NONE):
            if row['code'] in known or not row.get('ingredients_text') or not row.get('product_name') or not row.get('brands_en'):
                continue
            row = {f:row.get(f) or '' for f in OBF_FIELDS}
            match = candidate3(row, reference, active)
            if match:
                candidates.append((match[0], match[1], row))
    results = []
    for rank, item, raw in sorted(candidates, key=lambda v: (-v[0], v[1]['barcode'])):
        identifier = key(item['brand'] + item['name'])
        if identifier in seen:
            continue
        seen.add(identifier)
        results.append((item, raw))
    return results


def clean_obf(item, raw):
    if raw['data_quality_errors_tags'] or 'en:ingredients-completed' not in raw['states_tags']:
        return False
    name = fold(item['brand'] + ' ' + item['name'])
    if not item['image'] and not item['ingredientImage']:
        # Older records can still be useful if sufficient metadata is present.
        if not raw['countries_en'] or not raw['categories_tags']:
            return False
    if re.search(r'\b(?:lotion corps|after sun|frizz|haarmaske|maska do wlosow|hairtreatment|serum capilar|shampo\w*|'
                 r'children|waschmittel|bodylotion|sun spray|summer spray|brume solaire|parfum|huile seche|keratin|'
                 r'gluta.hya|gluta hya|tanning|kids|wet skin|sensitive sun spray|suntan|bebe|bambini|beach|'
                 r'junior|capilar|nourrissant cheveux|nappy|culotte|peeling corps|pedicure|mascarilla capilar|'
                 r'family|enfant|spray|sheet masks bundle|fb masque cheveux|universal cream|anti.?cellulite|'
                 r'handcreme|handcremes|cream for hands|shower|deo|douche|pour le corps|sun milk|spray cream)\b', name):
        return False
    if item['category'] == 'Tabir surya' and not re.search(
            r'face|facial|visage|gesicht|rostro|viso|ansikte|acne|uv clear|fac[eio]s?|fluide|fluid|daily defense|sun gel|sonnenfluid|'
            r'uv aqua|anthelios|spf.*gel|gel.*spf|day cream|creme de jour|facial', name + ' ' + raw['categories_tags']):
        return False
    if re.search(r'(?i)^[.,*/#_!?-]|^[0-9]+$|^creme$|^crem[eé] de jour$', item['name']):
        return False
    return True


CC_LABEL = 'https://www.kaggle.com/datasets/venessagreen/comparing-cosmetics-by-ingredients'
CC_SHA = '7519c182ad3e1e81f072bf6b703bfa9efbf3ee587e4ffbcbb71c6efdf80a8f6f'


def other_labels(path, reference, active, indo=True):
    if indo:
        rows = list(sample_rows(path))[1:]
        categories = {'serum': 'Serum', 'toner': 'Toner', 'facial wash': 'Pembersih wajah'}
    else:
        ensure(digest(path.read_bytes()) == CC_SHA, 'Arsip perbandingan kosmetik berbeda.')
        with ZipFile(path) as z:
            stream = TextIOWrapper(z.open('Comparing Cosmetics by Ingredients/datasets/cosmetics.csv'), encoding='utf-8-sig')
            rows = list(csv.DictReader(stream))
        categories = {'Cleanser': 'Pembersih wajah', 'Moisturizer': 'Pelembap', 'Face Mask': 'Masker',
                      'Eye cream': 'Krim mata', 'Sun protect': 'Tabir surya', 'Treatment': 'Lainnya'}
    accepted = []
    for line, row in enumerate(rows, start=2):
        brand, name, cls, label = [clean(row.get(k, '')) for k in (('A', 'B', 'C', 'J') if indo else
                                                                  ('Brand', 'Name', 'Label', 'Ingredients'))]
        if cls not in categories or not 4 <= len(name) <= 110:
            continue
        if re.search(r'\b(?:set|twinpack|brow|lash|mist hair|beard|body|hair|tooth|kit|hand|foot|leg|brush|tools|lips?|tanning|baby|mascara|makeup palette)\b', name, re.I):
            continue
        if name.lower().startswith(brand.lower() + ' '):
            name = name[len(brand):].strip()
        if not name:
            continue
        category = categories[cls]
        if not indo:
            kind = classify(name, '')
            if kind:
                category = kind[0]
            elif cls == 'Treatment':
                continue
        terms = label3(label)
        if len(terms) < 6 or len(terms) > 90 or any(re.search(r'(?i)\b(?:visit|boutique|includes|may contain|online only|allergies|contact|directions|apply|can vary|is a|an organic|water based|this|other than|organic farming)\b', t) for t in terms):
            continue
        hits = {t.upper() for t in terms}
        score = len(hits & reference) / len(hits)
        if not hits.intersection(active) or score < (.45 if indo else .60):
            continue
        if indo:
            url = row['L']
            if not re.fullmatch(r'https://www\.sociolla\.com/[a-z0-9-]+/[A-Za-z0-9_.%+-]+', url):
                continue
            source = 'Rama Yuda · Indonesian Skincare Sample Dataset v4'
            section, market, slug = 'product.xlsx · baris ' + str(line), 'Indonesia', 'id-sample-'
        else:
            url = CC_LABEL
            source = 'Nessa Green · Comparing Cosmetics By Ingredients v1'
            section, market, slug = 'cosmetics.csv · baris ' + str(line), 'Tidak tercatat', 'compare-'
        accepted.append((score, {
            'slug': slug + str(line), 'brand': brand, 'name': name, 'category': category, 'url': url,
            'market': market, 'scope': 'full', 'sourceSection': section, 'checked': SNAPSHOT, 'ingredients': terms,
            'reviewed': False, 'barcode': '', 'size': clean(row.get('D','')) if indo else '',
            'image': '', 'ingredientImage': '', 'source': source,
        }))
    return [x for _, x in sorted(accepted, key=lambda e: -e[0])]


# Manual exclusions after screening names, categories and apparent off-topic or mini variants.
REJECTED = set("""
obf-3286010059857 obf-50096381 obf-8710908818875 obf-4088600162553 obf-7290105433985 obf-75062842
obf-0755003504009 obf-42424536 obf-0311701614237 obf-8906005274069 obf-4070765056495 obf-0009531112855
obf-8700216923330 obf-8715342031323 obf-0062600060402 obf-4800888196477 obf-8909106041868 obf-6902395982876
obf-4005900008442 obf-8909106007093 obf-0072140043193 obf-4059729338792 obf-6281006606104 obf-8859228800679
obf-8809525936298 obf-5901887054887 obf-3245678704431 obf-3574661214771 obf-3600524255763 obf-4005900666246
obf-4056489234692 obf-8006540417157 obf-8710198421410 obf-0744109218965 obf-3760255991092 obf-8002410067279
obf-5901501089059 obf-0079531003408 obf-0083180000060 obf-3133200053129 obf-8006540017166 obf-3600524246754
obf-8909106067318 obf-3600524135775 obf-8909106068537 obf-8908027247007 obf-5900017090344 obf-9314839014611
obf-3606000620841 obf-9556019301498 obf-3574661697345 obf-3760207112094 obf-3499320008174 obf-6281006618466
obf-0772618078008 obf-6192483101092 obf-3504105035778 obf-8015700166897 obf-0667888306824 obf-3600524000028
obf-0052800482319 obf-8056284453300 obf-0797776145676 obf-0111000000645 obf-0079400532329 obf-5407008640750
obf-9300607760057 obf-4064666329758 obf-4059729585509 obf-0628110305053 obf-1230000304061 obf-7709990444926
obf-0062600061577 obf-9300607761504 obf-0030772288542 obf-0302990530629 obf-0808829119954 obf-3616300099551
obf-3606000512153 obf-0062600959843 obf-3245678152577 obf-3245678152607 obf-8961014262674 obf-0666151010093
obf-3245678089651 obf-3245678152614 obf-0030772283813 obf-7500435259026 obf-7898212282924 obf-8710447442487
obf-3245678089644 obf-0010181035210 obf-0812154038248 obf-3700446411596 obf-3600524246815 obf-8809936743973
obf-8710447832035 obf-0850033229479 obf-4005900631701 obf-8431876238082 obf-7640183490279 obf-8901148272996
obf-9300666565730 obf-3504105035808 obf-8480000677952 obf-0810095593284 obf-0381371161058 obf-3337875698696
obf-0381370042679 obf-8710444215138 obf-5000167209013 obf-0813920016217 obf-0809280149078 obf-0846733031467
obf-5203069091056 obf-5060373524133 obf-0182289000985 obf-0809280138300 obf-0666151010734 obf-0020714821234
compare-145 compare-729 compare-1451 compare-116 compare-1324 compare-597
compare-1365 compare-137 compare-188 compare-170 compare-391 compare-311
compare-1081 compare-1422 compare-1458 compare-1446 compare-407 compare-1472
compare-22 compare-1394 compare-1471 compare-243 compare-99 compare-495
compare-1434
""".split())


def normalize_form(p):
    title = fold(html.unescape(p['name']))
    title = re.sub(r'\b(?:travel size|jumbo|mini|refill|recharge)\b|\b\d+(?:[.,]\d+)?\s*(?:ml|oz|g|fl oz|cl)\b', '', title)
    brand = key(p['brand'])
    title = key(title)
    if title.startswith(brand):
        title = title[len(brand):]
    return brand + title


def combine3(core, prior, sample, raw_rows, comparison):
    stay = core + prior
    seen = {key(p['brand'] + p['name']) for p in stay}
    forms = {normalize_form(p) for p in stay}
    terms = {(key(p['brand']), tuple(sorted(key(t) for t in p['ingredients']))) for p in stay}
    result = list(prior)
    pool = sample + [i for i, row in raw_rows if clean_obf(i, row)] + comparison
    for item in pool:
        if item['slug'] in REJECTED:
            continue
        name = key(item['brand'] + item['name'])
        ident = normalize_form(item)
        signature = (key(item['brand']), tuple(sorted(key(t) for t in item['ingredients'])))
        if name in seen or ident in forms or signature in terms:
            continue
        seen.add(name)
        forms.add(ident)
        terms.add(signature)
        result.append(item)
    return result


MORE = DATA / 'obf-more.tsv.gz'
MORE_DIGEST = '5b019e5bc6d42522c514550b9fee4892fc39bc9c7c958ce2229f66ab07c70ddd'
ARCHIVES = [
    ('reg.zip', ID_INDEX, REG_SHA, 1), ('indo.zip', ID_LABEL, INDO_SHA, 4), ('cc0.zip', CC_LABEL, CC_SHA, 1)
]


def public_archives(cache):
    cache.mkdir(parents=True, exist_ok=True)
    for name, page, checksum, version in ARCHIVES:
        path = cache / name
        if not path.is_file():
            url = page.replace('/datasets/', '/api/v1/datasets/download/')
            request = urllib.request.Request(url + '?datasetVersionNumber=' + str(version), headers={'User-Agent': UA})
            with urllib.request.urlopen(request, timeout=75) as response:
                data = response.read(18_000_000)
            ensure(digest(data) == checksum, f'Arsip {name} tidak cocok. Simpan versi {version} dari {page} di {cache}.')
            path.write_bytes(data)
        ensure(digest(path.read_bytes()) == checksum, 'Arsip berbeda: ' + name)


def validate_index(records):
    ensure(len(records) == len({r['registration'] for r in records}) == 19202, 'Periksa jumlah nomor registrasi.')
    ensure(len({key(i['brand'] + i['name']) for i in records}) == len(records), 'Periksa identitas produk Indonesia.')
    for record in records:
        ensure(re.fullmatch(r'N[ABCDE]\d{11}', record['registration']) and record['url'] == ID_OFFICIAL
               and record['recordedExpiry'] >= SNAPSHOT and record['market'] == 'Indonesia'
               and record['reviewed'] is False and 'ingredients' not in record, 'Periksa indeks: ' + record['name'])
    return {
        'recordsWithoutComposition': len(records),
        'uniqueBrandLabelsCasefolded': len({r['brand'].casefold() for r in records}),
        'categories': dict(sorted(Counter(r['category'] for r in records).items())),
        'excludedFromPairAnalysis': True,
        'officialVerification': ID_OFFICIAL,
        'limits': 'Arsip sekunder, bukan pemeriksaan izin edar langsung. Cek ulang nomor di portal BPOM.',
    }


def compact_dump(path, value):
    path.write_text(json.dumps(value, ensure_ascii=False, separators=(',',':')) + '\n', encoding='utf8', newline='\n')


def source_files(cache):
    """Use cached EU tables where possible. Do not fetch the rolling OBF export on replay."""
    cache.mkdir(parents=True, exist_ok=True)
    for name, url in [('cosing.csv', COSING), ('eu.html', EC)]:
        path = cache / name
        if not path.is_file():
            request = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(request, timeout=60) as response:
                data = response.read(25_000_000)
            path.write_bytes(data)
    ensure(digest((cache / 'cosing.csv').read_bytes()) == COSING_DIGEST, 'Arsip CosIng berbeda.')
    ensure(eu_digest(resolve_terms(cache / 'eu.html')) == EU_DIGEST, 'Entri EUR-Lex tidak sesuai.')


def brand_observations():
    """Replay a limited set of individual facts, without republishing brand pages."""
    result = []
    for row in read_json(INDONESIA):
        item = dict(row)
        brand = item['brand']
        ensure(item['url'].startswith('https://' + ID_SITES[brand]), 'Periksa merek dan URL asli.')
        item['slug'] = 'id-label-' + digest(item['url'].encode('utf8'))[:14]
        item['ingredients'] = sorted(set(row['ingredients']), key=str.casefold)
        item.update(reviewed=False, market='Indonesia', scope='highlights', source=ID_SOURCE,
                    checked=SNAPSHOT, barcode='', size='', image='', ingredientImage='')
        result.append(item)
    return result


def validate_products(core, rows):
    additions = brand_observations()
    ensure(rows[2011:] == additions and len(rows) == 2011 + len(additions), 'Periksa data tambahan Indonesia.')
    ensure(len({p['url'] for p in additions}) == len(additions), 'Duplikasi URL Indonesia.')
    ensure(not ({normalize_form(p) for p in core + rows[:2011]} & {normalize_form(p) for p in additions}),
           'Kemungkinan produk ganda.')
    brands = {p['brand'].casefold() for p in rows}
    ensure(len(brands) >= 500 and len({p['slug'] for p in core + rows}) == len(core + rows), 'Periksa merek dan slug.')
    active = {p['name'].upper() for p in read_json(DATA / 'ingredients.json')}
    code_set = set()
    photos_local = {}
    for p in rows:
        code = p['barcode']
        terms = {v.upper() for v in p['ingredients']}
        ensure(6 <= len(terms) == len(p['ingredients']) <= 90 and terms.intersection(active), 'Komposisi: ' + p['slug'])
        if p['source'] == ID_SOURCE:
            ensure(6 <= len(terms) <= 12 and p['scope'] == 'highlights', 'Periksa fakta bahan pilihan.')
            continue
        ensure(p['checked'] == SNAPSHOT and p['reviewed'] is False and p['scope'] == 'full', 'Status komunitas.')
        if p['source'] != 'Open Beauty Facts':
            ensure(not code and not p['image'] and not p['ingredientImage'] and (p['url'] == CC_LABEL or
                   p['url'].startswith('https://www.sociolla.com/')), 'Sumber eksternal: ' + p['slug'])
            continue
        ensure(code not in code_set and ean(code) and p['slug'] == 'obf-' + code, 'GTIN: ' + code)
        code_set.add(code)
        ensure(p['url'] == 'https://world.openbeautyfacts.org/product/' + code
               and p['source'] == 'Open Beauty Facts' and p['checked'] == SNAPSHOT
               and p['scope'] == 'full' and p['reviewed'] is False, 'Sumber OBF: ' + code)
        for field, kind in (('image', 'front'), ('ingredientImage', 'ingredients')):
            if not p[field]:
                continue
            parts = p[field].split('/')
            ensure(p[field].startswith(IMAGE + '/images/products/') and ''.join(parts[5:-1]) == code.zfill(13)
                   and re.fullmatch(kind + r'_[a-z_-]+\.\d+\.200\.jpg', parts[-1]), 'URL foto: ' + code)
        if p.get('localImage'):
            filename = 'obf-' + code + '.jpg'
            ensure(p['localImage'] == '/assets/' + filename, 'Nama berkas thumbnail: ' + code)
            image = (ASSETS / filename).read_bytes()
            ensure(1000 <= len(image) <= 250000 and image.startswith(b'\xff\xd8')
                   and image.rstrip().endswith(b'\xff\xd9'), 'Berkas bukan JPEG: ' + code)
            photos_local[code] = digest(image)
    return {
        'records': len(rows), 'uniqueBrandLabelsCasefolded': len(brands),
        'categories': dict(sorted(Counter(p['category'] for p in rows).items())),
        'checkedGtins': len(code_set),
        'gtinLengthCounts': dict(sorted(Counter(str(len(code)) for code in code_set).items())),
        'checkedPhotoUrlGtins': sum(bool(p[field]) for p in rows for field in ('image','ingredientImage')),
        'sources': dict(Counter(p['source'] for p in rows)),
        'recordedIndonesia': sum(p['market'] == 'Indonesia' for p in rows),
        'standardSizes': sum(bool(p['size']) for p in rows),
        'labelTerms': sum(len(p['ingredients']) for p in rows),
        'minimumLabelTerms': min(len(p['ingredients']) for p in rows),
        'maximumLabelTerms': max(len(p['ingredients']) for p in rows),
        'frontAndLabelUrlPairs': sum(bool(p['image'] and p['ingredientImage']) for p in rows), 'localFrontJpegs': len(photos_local),
        'sha256OfLocalPhotoIndex': digest(json.dumps(photos_local, sort_keys=True).encode('utf8')),
    }


def validate_glossary(items, rows):
    active = {p['name'].upper() for p in read_json(DATA / 'ingredients.json')}
    names = {i['name'].upper() for i in items}
    aliases = [s.upper() for i in items for s in i['aliases']]
    ensure(len(items) == len(names) == 5000 and active <= names, 'Nama ganda atau bahan inti hilang.')
    ensure(len(aliases) == len(set(aliases)) >= 500 and not names.intersection(aliases), 'Periksa nama alternatif.')
    ensure(len({i['entry'] for i in items}) == len(items), 'Periksa nomor entri EU.')
    for i in items:
        ensure(len(i['aliases']) == len(i['aliasFields']) and i['functions'] and i['category']
               and i['entry'] and i['cosingId'] and i['url'] and i['source'] and i['limitation']
               and i['reviewed'] is False, 'Periksa glosarium: ' + i['name'])
    terms = [s.upper() for p in rows for s in p['ingredients']]
    return {
        'records': len(names), 'includesCore': len(active & names),
        'distinctAliases': len(aliases), 'entriesWithAliases': sum(bool(i['aliases']) for i in items),
        'aliasFields': dict(sorted(Counter(f for i in items for f in i['aliasFields']).items())),
        'categories': dict(sorted(Counter(i['category'] for i in items).items())),
        'entriesWithCas': sum(bool(i['cas']) for i in items),
        'entriesMatchingCoreOrCommunityLabels': len(set(terms).intersection(names)),
        'coreAndCommunityTerms': len(terms), 'termsMatchingByName': sum(term in names for term in terms),
    }



def verify_coverage(rows):
    """Only literal, case-insensitive matches. Shared composition alone cannot identify an SKU."""
    primary = read_json(DATA / 'ingredients.json')
    names = {clean(v['name']).lower() for v in primary}
    lookup = {clean(n).lower(): v['name'] for v in primary for n in (v['name'], *v['aliases'])}
    signatures = defaultdict(list)
    missing_names, missing_active = [], []
    hits, mapped_terms = set(), 0
    for p in rows:
        terms = {clean(t).lower() for t in p['ingredients']}
        signatures[tuple(sorted(key(t) for t in terms))].append(p['slug'])
        if not names.intersection(terms):
            missing_names.append(p['slug'])
        if not lookup.keys() & terms:
            missing_active.append(p['slug'])
        hits.update(terms & names)
        mapped_terms += len(lookup.keys() & terms)
    identities = {key(p['brand'] + p['name']) for p in rows}
    ensure(len(identities) == len(rows) and not missing_active, 'Periksa nama ganda atau tanpa bahan pokok.')
    return {
        'records': len(rows), 'uniqueSlugs': len({p['slug'] for p in rows}),
        'uniqueNormalizedBrandAndName': len(identities),
        'uniqueBrandLabelsCasefolded': len({p['brand'].casefold() for p in rows}),
        'uniqueNormalizedBrandLabels': len({key(p['brand']) for p in rows}),
        'sourceScope': dict(Counter(p['scope'] for p in rows)),
        'recordedIndonesia': sum(p['market'] == 'Indonesia' for p in rows),
        'coreNamesAppearingVerbatim': len(hits),
        'coreNamesMissing': [v['name'] for v in primary if v['name'].lower() not in hits],
        'termsMatchingActiveNamesOrAliases': mapped_terms,
        'withoutCoreName': missing_names, 'withoutCoreNameOrAlias': missing_active,
        'frontPhotoUrls': sum(bool(p.get('image')) for p in rows),
        'ingredientPhotoUrls': sum(bool(p.get('ingredientImage')) for p in rows),
        'uniqueNormalizedTermSets': len(signatures),
        'sharedNormalizedTermSets': [v for v in signatures.values() if len(v) > 1],
    }


def verify_or_write(path, expected, checking):
    if checking:
        ensure(read_json(path) == expected, 'Hasil berubah: ' + path.name)
    else:
        write_json(path, expected)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=Path(tempfile.gettempdir()) / 'rona-catalog-20261224',
                        help='Direktori arsip cosing.csv dan eu.html di luar webroot')
    parser.add_argument('--source-zips', type=Path, help='Folder reg.zip, cc0.zip, indo.zip. Bawaan mengikuti --cache')
    parser.add_argument('--refresh-evidence', action='store_true', help='Hitung kembali bukti tanpa mengubah katalog')
    parser.add_argument('--dump', type=Path, help='Verifikasi ekstrak dengan ekspor OBF asli 24 Desember 2026')
    parser.add_argument('--rebuild', action='store_true', help='Susun ulang 3 JSON dari arsip, ambil arsip bila perlu')
    parser.add_argument('--photos', type=int, default=0, help='Target total JPEG lokal (0 = tanpa unduhan)')
    parser.add_argument('--check', action='store_true', help='Bandingkan tanpa menulis JSON')
    args = parser.parse_args()
    if args.refresh_evidence and (args.check or args.rebuild or args.photos):
        parser.error('--refresh-evidence harus dijalankan terpisah')
    if args.check and args.photos:
        parser.error('--check tidak dipakai bersama --photos')
    if not 0 <= args.photos <= 1162:
        parser.error('--photos harus 0 sampai 1162')
    if not (args.check or args.rebuild or args.photos or args.refresh_evidence):
        args.check = True
    products_path = DATA / 'extended-products.json'
    glossary_path = DATA / 'glossary.json'
    evidence_path = DATA / 'catalog-evidence.json'
    index_path = DATA / 'indonesia-index.json'
    more = gzip.decompress(MORE.read_bytes())
    ensure(digest(more) == MORE_DIGEST, 'Ekstrak tambahan Open Beauty Facts berbeda.')
    core = read_json(DATA / 'products.json')
    selected = gzip.decompress(SELECTION.read_bytes())
    ensure(digest(selected) == SELECTION_DIGEST, 'Ekstrak OBF tidak sesuai rilis.')
    if args.rebuild:
        source_files(args.cache)
        archives = args.source_zips or args.cache
        public_archives(archives)
        reference = reference_terms(args.cache / 'cosing.csv')
        active = {r['name'].upper() for r in read_json(DATA / 'ingredients.json')}
        legacy = products(SELECTION, reference, SNAPSHOT)
        indonesia = other_labels(archives / 'indo.zip', reference, active)
        comparisons = other_labels(archives / 'cc0.zip', reference, active, False)
        new_obf = extra_obf(MORE, reference, active, core + legacy)
        rows = combine3(core, legacy, indonesia, new_obf, comparisons)
        registry = registry_records(archives / 'reg.zip')
        items = glossary3(args.cache, core, rows)
        rows.extend(brand_observations())
    else:
        rows = read_json(products_path)
        items = read_json(glossary_path)
        registry = read_json(index_path)
    if args.dump:
        ensure(extract(args.dump, [p['barcode'] for p in rows[:520]]) == selected, 'Ekstrak berbeda dari arsip OBF.')
        additional = extract(args.dump, [p['barcode'] for p in rows[520:] if p['barcode']])
        ensure(sorted(additional.splitlines()) == sorted(more.splitlines()), 'Ekstrak OBF tambahan berbeda.')
    if args.photos:
        for p in rows:
            p.pop('localImage', None)
        validate_products(core, rows)
        photos([p for p in rows if p['image']], ASSETS, args.photos)
    if args.rebuild or args.photos:
        for p in rows:
            p.pop('localImage', None)
            path = ASSETS / (p['slug'] + '.jpg')
            if path.is_file():
                p['localImage'] = '/assets/' + path.name
    evidence = {
        'snapshot': SNAPSHOT,
        'source': {
            'openBeautyFacts': OBF, 'exportRowsBeforeSelection': 84738,
            'exportLastModifiedUtc': '2026-12-24T01:24:13Z',
            'exportSha256': OBF_DIGEST, 'uncompressedSelectionSha256': SELECTION_DIGEST,
            'extraObfUncompressedSha256': MORE_DIGEST,
            'indonesiaHighlights': {'records':len(rows[2011:]), 'sha256': digest(INDONESIA.read_bytes()),
                                    'brands':dict(Counter(p['brand'] for p in rows[2011:]))},
            'kaggle': [{'file': n, 'url': u, 'sha256': d, 'version': v, 'license': 'CC0'} for n,u,d,v in ARCHIVES],
            'cosing': COSING, 'cosingSha256': COSING_DIGEST,
            'eu': EC, 'normalizedEuTermsSha256': EU_DIGEST,
        },
        'community': validate_products(core, rows),
        'indonesiaIndex': validate_index(registry),
        'combined': verify_coverage(core + rows),
        'glossary': validate_glossary(items, core + rows),
        'limits': 'Pemeriksaan struktur dan sumber data. Isi label, identitas bahan dan fungsi belum ditinjau ahli.',
    }
    if args.rebuild or args.photos:
        verify_or_write(products_path, rows, args.check)
    if args.rebuild:
        verify_or_write(glossary_path, items, args.check)
        if args.check:
            ensure(read_json(index_path) == registry, 'Hasil indeks registrasi berubah.')
        else:
            compact_dump(index_path, registry)
    evidence['jsonSha256'] = {
        path.name: digest(path.read_bytes()) for path in [products_path, glossary_path, index_path]
    }
    verify_or_write(evidence_path, evidence, args.check)
    print('OK', 'Produk:', len(core + rows), '| Indeks Indonesia:', len(registry), '| JPEG:', evidence['community']['localFrontJpegs'],
          '| EU/CosIng:', len(items), '| Nama alternatif:', evidence['glossary']['distinctAliases'])


if __name__ == '__main__':
    main()

