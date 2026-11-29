import type { Recipe } from '.';

// Search by name: dishes whose name starts with the typed letters come first, then dishes with a
// word that starts with them, then dishes that contain them anywhere in the name.
export function searchByName(list: Recipe[], query: string): Recipe[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  const rankOf = (name: string) => {
    const n = name.toLowerCase();
    if (n.startsWith(q)) return 0;
    if (n.split(/[\s,.«»"'’()-]+/).some((w) => w.startsWith(q))) return 1;
    if (n.includes(q)) return 2;
    return -1;
  };
  return list
    .map((r) => ({ r, rank: rankOf(r.name) }))
    .filter((x) => x.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.r.name.localeCompare(b.r.name, 'uk'))
    .map((x) => x.r);
}

// Search by products: "яйця, сир" → dishes that use them, the ones that use all of them first.
// Word stems, so "яйця" also finds "яйце", "сир" finds "сиру".
const stem = (w: string) => w.trim().toLowerCase().replace(/[аяиіїоуюєь]+$/u, '').slice(0, 6);
export function searchByProducts(list: Recipe[], query: string): { r: Recipe; hit: number; of: number }[] {
  const words = query.split(/[,;]+| і | та /).map(stem).filter((w) => w.length >= 2);
  if (!words.length) return [];
  return list
    .map((r) => {
      const ing = r.ing.map(([, name]) => name.toLowerCase());
      const hit = words.filter((w) => ing.some((x) => x.split(/\s+/).some((part) => part.startsWith(w)))).length;
      return { r, hit, of: words.length };
    })
    .filter((x) => x.hit > 0)
    .sort((a, b) => b.hit - a.hit || a.r.ing.length - b.r.ing.length);
}

// Food filters: taste (sweet or savoury) and what it is made of (meat, fish, no meat).
export type Filter = 'sweet' | 'savory' | 'meat' | 'fish' | 'veg';
export const FILTERS: [Filter, string][] = [
  ['sweet', 'Солодке'],
  ['savory', 'Солоне'],
  ['meat', 'М’ясне'],
  ['fish', 'Рибне'],
  ['veg', 'Без м’яса'],
];
const GROUP: Record<Filter, 'taste' | 'base'> = { sweet: 'taste', savory: 'taste', meat: 'base', fish: 'base', veg: 'base' };

const MEAT = /курк|кур’|куряч|яловичин|свинин|фарш|бекон|ребр|індич|шинк|ковбас|сосиск|м['’]яс|телятин|качк/;
const FISH = /лосос|тунц|тунець|форел|хек|риб|кревет|сьомг|скумбр|оселед|мідії|кальмар|філадельф/;
const SWEET = /солодк|десерт|випічк|шоколад|ягод|банан|панкейк|мочі|печиво|татен|млинц|чізкейк|ванільн|фісташк|карамел/;

export function traits(r: Recipe) {
  const text = `${r.name} ${r.tags.join(' ')} ${r.ing.map(([, n]) => n).join(' ')}`.toLowerCase();
  const tags = `${r.name} ${r.tags.join(' ')}`.toLowerCase();
  const fish = FISH.test(text);
  const meat = !fish && MEAT.test(text);
  const sweet = SWEET.test(tags) || r.tags.includes('солодке');
  return { sweet, meat, fish: FISH.test(text), veg: !meat && !fish };
}

// Within a group any picked filter may match (sweet OR savoury); across groups all must (sweet AND fish).
export function passes(r: Recipe, picked: Filter[]) {
  if (!picked.length) return true;
  const t = traits(r);
  const ok = (f: Filter) => (f === 'savory' ? !t.sweet : t[f]);
  const groups = new Set(picked.map((f) => GROUP[f]));
  return [...groups].every((g) => picked.filter((f) => GROUP[f] === g).some(ok));
}
