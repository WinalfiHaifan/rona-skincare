"""Sensitivity analysis of matching by ingredient ID. Does not change Rona's catalog."""
from collections import Counter
from itertools import combinations
import json
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / 'data'


def load(name):
    return json.loads((DATA / name).read_text(encoding='utf8'))


def norm(text):
    return ' '.join(text.lower().split())


def counts():
    ingredients = load('ingredients.json')
    names = {i['id']: i['name'] for i in ingredients}
    lookup = {norm(t): i['id'] for i in ingredients for t in [i['name'], *i['aliases']]}
    products = load('products.json') + load('extended-products.json')
    sets = [{lookup[norm(t)] for t in p['ingredients'] if norm(t) in lookup} for p in products]
    prevalence = Counter(i for group in sets for i in group)
    top = min(prevalence, key=lambda i: (-prevalence[i], i))
    sizes = Counter()
    unique = Counter()
    for left, right in combinations(sets, 2):
        overlap = left & right
        sizes[len(overlap)] += 1
        if len(overlap) == 1:
            unique[next(iter(overlap))] += 1
    # Retain all product pairs in the denominator, even if omitting top empties a set.
    total = len(sets) * (len(sets) - 1) // 2
    shared = total - sizes[0]
    remaining = shared - unique[top]
    assert sum(sizes.values()) == total
    assert sum(bool((x - {top}) & y) for x, y in combinations(sets, 2)) == remaining
    return {
        'products': len(sets), 'pairs': total, 'withOverlap': shared,
        'overlapSizeDistribution': dict(sorted(sizes.items())),
        'mostFrequent': names[top], 'productsContainingIt': prevalence[top],
        'soleOverlap': unique[top], 'withOverlapOmittingIt': remaining,
        'pairsKeptInDenominator': total, 'emptyProductSetsAfterOmission': sets.count({top}),
    }


if __name__ == '__main__':
    print(json.dumps(counts(), ensure_ascii=False, indent=2))
