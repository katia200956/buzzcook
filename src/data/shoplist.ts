import { INGREDIENTS, SECTIONS, ShopItem, fmtQty } from './pantry';
import { buyOf } from './packs';
import { lineCost, uah } from './prices';
import { Store, STORE_PRICES, STORES } from './storePrices';

// Calories per 100 g (per 100 ml for liquids), rounded, USDA FoodData Central level. Approximate.
// Pieces are counted through the ingredient's weight of one piece (`g`). Staples have no calories here.
const KCAL: Record<string, number> = {
  shrimp: 99, chicken: 177, salmon: 208, avocado: 160, tomato: 18, cherry: 18, lettuce: 15, spinach: 23,
  pumpkin: 26, onion: 40, redonion: 40, garlic: 149, broccoli: 34, cucumber: 15, radish: 16, sweetpotato: 86,
  carrot: 41, zucchini: 17, raspberry: 52, blueberry: 57, strawberry: 32, edamame: 121, egg: 143, feta: 264,
  yogurt: 97, cream: 118, parmesan: 431, bread: 270, granola: 470, rice: 360, quinoa: 368, spaghetti: 371,
  chickpeas: 139, broth: 6, cottage: 160, sourcream: 193, milk: 52, tofu: 76, chickenbreast: 120,
  chickenmince: 143, turkey: 114, hake: 90, tuna: 116, banana: 89, bellpepper: 26, beet: 43, cabbage: 25,
  potato: 77, eggplant: 25, olives: 115, greenbeans: 31, tomatocan: 32, oats: 379, flour: 364, walnut: 654,
  buckwheat: 343, bulgur: 342, lentils: 358, beans: 91, lavash: 275, ricenoodles: 364,
};
const PIECE_DEFAULT = 60; // a piece with no known weight (тонкий лаваш ≈ 60 г)

// The store price of one line, null when we don't know it (a typed item, or a staple bought by the pack).
export function itemPrice(x: Pick<ShopItem, 'key' | 'qty' | 'unit'>): number | null {
  if (!x.key || x.unit === 'є' || !INGREDIENTS[x.key]) return null;
  // Whole packs are paid for, not the grams the recipes take.
  const c = lineCost(x.key, buyOf(x)?.total ?? x.qty);
  return c > 0 ? c : null;
}

export function itemKcal(x: Pick<ShopItem, 'key' | 'qty' | 'unit'>): number | null {
  if (!x.key || x.unit === 'є') return null;
  const per100 = KCAL[x.key];
  if (per100 === undefined) return null;
  const grams = x.unit === 'шт' ? x.qty * (INGREDIENTS[x.key]?.g ?? PIECE_DEFAULT) : x.qty;
  return Math.round((grams / 100) * per100);
}

const sum = (list: ShopItem[], f: (x: ShopItem) => number | null) => list.reduce((a, x) => a + (f(x) ?? 0), 0);

export function totals(list: ShopItem[]) {
  const left = list.filter((x) => !x.done);
  return {
    all: sum(list, itemPrice),
    left: sum(left, itemPrice),
    kcal: sum(list, itemKcal),
    // Lines with no price (staples, typed items) aren't in the sum: the UI says so.
    unpriced: list.filter((x) => itemPrice(x) === null).length,
  };
}

// Plain text for Telegram, Viber, WhatsApp, SMS: only what is still to buy, grouped by store section.
export function shareText(list: ShopItem[]) {
  const left = list.filter((x) => !x.done);
  const lines = ['🛒 Список покупок · Buzzcook', ''];
  for (const sec of SECTIONS) {
    const items = left.filter((x) => x.sec === sec);
    if (!items.length) continue;
    lines.push(sec.toUpperCase());
    for (const x of items) {
      const qty = buyOf(x)?.label ?? fmtQty(x.qty, x.unit);
      const price = itemPrice(x);
      lines.push(`☐ ${x.name.toLowerCase()}${qty ? ` · ${qty}` : ''}${price ? ` · ~${uah(price)}` : ''}`);
    }
    lines.push('');
  }
  const t = totals(left);
  if (t.left > 0) lines.push(`Разом приблизно ${uah(t.left)}`);
  return lines.join('\n').trim();
}

// Where to buy: the same line at each supermarket's real shelf price (storePrices.ts).
export function storeLine(x: Pick<ShopItem, 'key' | 'qty' | 'unit'>, store: Store): number | null {
  if (!x.key || x.unit === 'є' || !INGREDIENTS[x.key]) return null;
  const p = STORE_PRICES[x.key]?.[store];
  if (p === undefined) return null;
  const qty = buyOf(x)?.total ?? x.qty;
  return x.unit === 'шт' ? qty * p : (qty / 1000) * p;
}

// The cheapest store for one line, when at least one store has a price for it.
export function cheapest(x: Pick<ShopItem, 'key' | 'qty' | 'unit'>): { store: Store; cost: number } | null {
  let best: { store: Store; cost: number } | null = null;
  for (const store of STORES) {
    const cost = storeLine(x, store);
    if (cost !== null && (!best || cost < best.cost)) best = { store, cost };
  }
  return best;
}

// The whole list per store (lines it has, and how many it lacks), and the cheapest way to split it.
// Lines no store has a price for keep our estimate in the split, so the sums stay comparable.
export function storeTotals(list: ShopItem[]) {
  const priced = list.filter((x) => !x.done && itemPrice(x) !== null);
  const per = STORES.map((store) => {
    const have = priced.filter((x) => storeLine(x, store) !== null);
    return { store, sum: sum(have, (x) => storeLine(x, store)), have: have.length, missing: priced.length - have.length };
  });
  const split: Partial<Record<Store, number>> = {};
  let splitSum = 0;
  for (const x of priced) {
    const c = cheapest(x);
    if (c) split[c.store] = (split[c.store] ?? 0) + 1;
    splitSum += c?.cost ?? itemPrice(x) ?? 0;
  }
  // Fair comparison on the lines both stores have.
  const both = priced.filter((x) => STORES.every((s) => storeLine(x, s) !== null));
  const bothSums = STORES.map((store) => ({ store, sum: sum(both, (x) => storeLine(x, store)) })).sort((a, b) => a.sum - b.sum);
  return { per, split, splitSum, both: both.length, bothSums, count: priced.length };
}

// The list at one supermarket: the sum of the lines it has a price for, and how many it lacks.
export function storeSum(list: ShopItem[], store: Store) {
  const priced = list.filter((x) => itemPrice(x) !== null);
  const have = priced.filter((x) => storeLine(x, store) !== null);
  return { sum: sum(have, (x) => storeLine(x, store)), missing: priced.length - have.length };
}
