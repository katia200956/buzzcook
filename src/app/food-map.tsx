// Екран "Карта поруч": нативна карта закладів (29 міст України; нові міста додаються як *-slim.json).
import { Stack } from 'expo-router';

import { FoodMap } from '../components/foodmap/FoodMap';
import type { ChainPrices, Place, Store } from '../components/foodmap/geo';

// Усі міста з map-export; нове місто = новий рядок тут.
const PLACES: Place[] = [
  ...(require('../data/map/bila-tserkva-slim.json') as Place[]),
  ...(require('../data/map/brovary-slim.json') as Place[]),
  ...(require('../data/map/cherkasy-slim.json') as Place[]),
  ...(require('../data/map/chernihiv-slim.json') as Place[]),
  ...(require('../data/map/chernivtsi-slim.json') as Place[]),
  ...(require('../data/map/dnipro-slim.json') as Place[]),
  ...(require('../data/map/ivano-frankivsk-slim.json') as Place[]),
  ...(require('../data/map/kamianets-podilskyi-slim.json') as Place[]),
  ...(require('../data/map/kamianske-slim.json') as Place[]),
  ...(require('../data/map/kharkiv-slim.json') as Place[]),
  ...(require('../data/map/kherson-slim.json') as Place[]),
  ...(require('../data/map/khmelnytskyi-slim.json') as Place[]),
  ...(require('../data/map/kremenchuk-slim.json') as Place[]),
  ...(require('../data/map/kropyvnytskyi-slim.json') as Place[]),
  ...(require('../data/map/kryvyi-rih-slim.json') as Place[]),
  ...(require('../data/map/kyiv-slim.json') as Place[]),
  ...(require('../data/map/lutsk-slim.json') as Place[]),
  ...(require('../data/map/lviv-slim.json') as Place[]),
  ...(require('../data/map/mykolaiv-slim.json') as Place[]),
  ...(require('../data/map/nikopol-slim.json') as Place[]),
  ...(require('../data/map/odesa-slim.json') as Place[]),
  ...(require('../data/map/poltava-slim.json') as Place[]),
  ...(require('../data/map/rivne-slim.json') as Place[]),
  ...(require('../data/map/sumy-slim.json') as Place[]),
  ...(require('../data/map/ternopil-slim.json') as Place[]),
  ...(require('../data/map/uzhhorod-slim.json') as Place[]),
  ...(require('../data/map/vinnytsia-slim.json') as Place[]),
  ...(require('../data/map/zaporizhzhia-slim.json') as Place[]),
  ...(require('../data/map/zhytomyr-slim.json') as Place[]),
];

// Магазини (уся Україна) і ціни кошика: оновлюються скриптом scripts/slim-stores.py.
const RAW = require('../data/map/stores-slim.json') as { chains: string[]; s: [number, number, string, number, number][] };
const STORES: Store[] = RAW.s.map(([lat, lon, name, c, sup], i) => ({
  id: 's' + i, lat, lon,
  chain: c >= 0 ? RAW.chains[c] : null,
  name: name || (c >= 0 ? RAW.chains[c] : sup ? 'Супермаркет' : 'Магазин'),
  kind: sup ? 'supermarket' : 'convenience',
}));
const PRICES = require('../data/map/prices.json') as Record<string, ChainPrices>;

export default function FoodMapScreen() {
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <FoodMap places={PLACES} stores={STORES} chainPrices={PRICES} />
    </>
  );
}
