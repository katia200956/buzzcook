"""Стискає /mnt/project-files/stores.json і prices.json для застосунку.
Запуск: python3 scripts/slim-stores.py /mnt/project-files src/data/map
stores-slim.json = {"chains":[...], "s":[[lat, lon, name, chain_index|-1, 1 якщо supermarket інакше 0], ...]}"""
import json, sys, os
src, dst = sys.argv[1], sys.argv[2]
stores = json.load(open(os.path.join(src, 'stores.json')))
chains = sorted({s['chain'] for s in stores if s.get('chain')})
ci = {c: i for i, c in enumerate(chains)}
rows = [[round(s['lat'], 5), round(s['lon'], 5), s.get('name') or '', ci.get(s.get('chain'), -1), 1 if s.get('kind') == 'supermarket' else 0] for s in stores]
json.dump({'chains': chains, 's': rows}, open(os.path.join(dst, 'stores-slim.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
prices = json.load(open(os.path.join(src, 'prices.json')))
slim = {c: {'updated': v.get('updated'), 'source': v.get('source'), 'kind': v.get('kind'),
            'items': [{k: it[k] for k in ('basket_id', 'name', 'price_uah', 'promo', 'until', 'old_price_uah') if it.get(k) is not None} for it in v.get('items', [])]}
        for c, v in prices.items()}
json.dump(slim, open(os.path.join(dst, 'prices.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(rows), 'stores,', len(chains), 'chains,', {c: len(v['items']) for c, v in slim.items()})
