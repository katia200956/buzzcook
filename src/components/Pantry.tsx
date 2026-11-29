import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fontMedium } from '../theme';
import { useScale } from './scale';

// A pantry rack beside the fridge: black steel uprights, light board shelves, and what does not
// go in the fridge (bread, grains, pasta, tea, tins...). Tap an item to switch є → мало → немає.
export const RACK_W = 420;
export const RACK_H = 1168;
const RACK = require('../../assets/fridge/rack.webp');
const SHELVES = [390, 630, 870, 1090]; // shelf tops in the rack picture, items stand on them

type Thing = { id: string; e: string; n: string };
const LEFT: Thing[][] = [
  [{ id: 'bread', e: '🍞', n: 'хліб' }, { id: 'baguette', e: '🥖', n: 'багет' }, { id: 'crackers', e: '🥨', n: 'сухарі' }],
  [{ id: 'rice', e: '🍚', n: 'рис' }, { id: 'buckwheat', e: '🌾', n: 'гречка' }, { id: 'oats', e: '🥣', n: 'вівсянка' }],
  [{ id: 'pasta', e: '🍝', n: 'макарони' }, { id: 'flour', e: '🥡', n: 'борошно' }, { id: 'lentils', e: '🫘', n: 'сочевиця' }],
  [{ id: 'potato', e: '🥔', n: 'картопля' }, { id: 'onion', e: '🧅', n: 'цибуля' }, { id: 'garlic', e: '🧄', n: 'часник' }],
];
const RIGHT: Thing[][] = [
  [{ id: 'tea', e: '🫖', n: 'чай' }, { id: 'coffee', e: '☕', n: 'кава' }, { id: 'honey', e: '🍯', n: 'мед' }],
  [{ id: 'tins', e: '🥫', n: 'консерви' }, { id: 'nuts', e: '🥜', n: 'горіхи' }, { id: 'oil', e: '🫒', n: 'олія' }],
  [{ id: 'cookies', e: '🍪', n: 'печиво' }, { id: 'choco', e: '🍫', n: 'шоколад' }, { id: 'sugar', e: '🍬', n: 'цукор' }],
  [{ id: 'salt', e: '🧂', n: 'сіль' }, { id: 'spices', e: '🌶️', n: 'спеції' }, { id: 'water', e: '💧', n: 'вода' }],
];
type St = 'ok' | 'low' | 'none';
const NEXT: Record<St, St> = { ok: 'low', low: 'none', none: 'ok' };
const COLOR: Record<St, string> = { ok: '#4FC27A', low: '#F2C14E', none: '#EF5B52' };
const NAME: Record<St, string> = { ok: 'є', low: 'мало', none: 'немає' };
const KEY = 'buzzcook-pantry-v1';

export function Pantry({ side, height }: { side: 'left' | 'right'; height: number }) {
  const k = useScale();
  const [st, setSt] = useState<Record<string, St>>({});
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((s) => s && setSt(JSON.parse(s)))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);
  const flip = (id: string) => {
    Haptics.selectionAsync().catch(() => {});
    setSt((cur) => {
      const next = { ...cur, [id]: NEXT[cur[id] ?? 'ok'] };
      if (ready) AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };
  const sc = height / RACK_H;
  const width = RACK_W * sc;
  const rows = side === 'left' ? LEFT : RIGHT;
  const slotW = (RACK_W - 90) / 3;
  return (
    <View style={{ width, height }} accessibilityLabel={side === 'left' ? 'Полиці: хліб і крупи' : 'Полиці: чай, консерви, солодке'}>
      <Image source={RACK} style={{ position: 'absolute', width, height }} contentFit="cover" />
      <Text style={{ position: 'absolute', top: 70 * sc, left: 0, right: 0, textAlign: 'center', fontFamily: fontMedium, fontSize: 10.5 * k, color: 'rgba(255,255,255,0.6)' }}>
        {side === 'left' ? 'Хліб і крупи' : 'Чай, консерви, солодке'}
      </Text>
      {rows.map((row, r) =>
        row.map((th, i) => {
          const s = st[th.id] ?? 'ok';
          const left = (45 + i * slotW) * sc;
          const bottom = SHELVES[r] - 18;
          const h = 150 * sc;
          return (
            <Pressable
              key={th.id}
              onPress={() => flip(th.id)}
              accessibilityRole="button"
              accessibilityLabel={`${th.n}: ${NAME[s]}`}
              style={({ pressed }) => ({ position: 'absolute', left, top: bottom * sc - h, width: slotW * sc, height: h, alignItems: 'center', justifyContent: 'flex-end', opacity: s === 'none' ? 0.35 : pressed ? 0.7 : 1 })}
            >
              <Text style={{ fontSize: 84 * sc, lineHeight: 100 * sc }}>{th.e}</Text>
              <View style={{ position: 'absolute', top: 8 * sc, right: 10 * sc, width: 9 * k, height: 9 * k, borderRadius: 5 * k, backgroundColor: COLOR[s], borderWidth: 1.5, borderColor: '#fff' }} />
            </Pressable>
          );
        }),
      )}
    </View>
  );
}
