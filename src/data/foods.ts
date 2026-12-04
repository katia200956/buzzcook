// Built-in product list for the calorie diary: works offline, no keys.
// Values are per 100 g, rounded (see foodbase.ts for the sources and the full list).
// `portion` is a usual serving in grams, used as the starting amount.
import { FOOD_BASE } from './foodbase';

export type Food = { id: string; name: string; cat: string; kcal: number; p: number; c: number; f: number; portion: number };

// Where a product lives at home: fridge, freezer or the pantry shelf.
export type Place = 'fridge' | 'freezer' | 'shelf';
export type Product = Food & { place: Place; days: number };

const PLACE: Record<string, Place> = { х: 'fridge', м: 'freezer', п: 'shelf' };
const LAT: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'h', ґ: 'g', д: 'd', е: 'e', є: 'ie', ж: 'zh', з: 'z', и: 'y', і: 'i', ї: 'i', й: 'i', к: 'k', л: 'l', м: 'm',
  н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f', х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ю: 'iu', я: 'ia', ь: '',
};
const slug = (name: string) =>
  [...name.toLowerCase()]
    .map((ch) => LAT[ch] ?? (/[a-z0-9]/.test(ch) ? ch : '-'))
    .join('')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

// Products renamed later keep their first id, so what people already put in the fridge stays.
const KEEP_ID: Record<string, string> = { 'вино червоне сухе': 'vyno-sukhe', 'вино біле напівсолодке': 'vyno-napivsolodke' };

// The base lives in foodbase.ts as plain text lines; parsed once here.
export const products: Product[] = (() => {
  const out: Product[] = [];
  const seen = new Set<string>();
  for (const [cat, text] of Object.entries(FOOD_BASE)) {
    for (const line of text.split('\n')) {
      const parts = line.split('|').map((x) => x.trim());
      if (parts.length !== 8) continue;
      const [name, kcal, p, c, f, portion, place, days] = parts;
      let id = KEEP_ID[name] ?? slug(name);
      if (seen.has(id)) id = `${id}-${slug(cat)}`;
      seen.add(id);
      out.push({ id, name, cat, kcal: +kcal, p: +p, c: +c, f: +f, portion: +portion, place: PLACE[place] ?? 'fridge', days: +days });
    }
  }
  return out;
})();

// Product groups measured in millilitres (per 100 ml in the base).
export const DRINK_CATS = new Set(['напої', 'алкоголь']);
export const isDrink = (x: { cat: string }) => DRINK_CATS.has(x.cat);

// The diary lists each name once (a dish sold frozen and cooked at home is the same food to count).
export const foods: Food[] = products.filter((x, i) => products.findIndex((y) => y.name === x.name) === i);

export const foodById = (id: string) => foods.find((x) => x.id === id);

// Matches every word of the query against the name or category, so "сир 5" finds "сир кисломолочний 5%".
// Names that start with the typed letters come first, then names with a word that starts with them.
// `mine` (scanned or typed-in products) come first within each rank.
export const searchFoods = (q: string, mine: Food[] = []) => {
  const all = [...mine, ...foods];
  const query = q.toLowerCase().trim();
  const words = query.split(/\s+/).filter(Boolean);
  if (!words.length) return all;
  const rank = (x: Food) => {
    const n = x.name.toLowerCase();
    return n.startsWith(query) ? 0 : n.split(/[\s,()-]+/).some((w) => w.startsWith(words[0])) ? 1 : 2;
  };
  return all
    .filter((x) => words.every((w) => x.name.toLowerCase().includes(w) || x.cat.includes(w)))
    .map((x, i) => ({ x, i, r: rank(x) }))
    .sort((a, b) => a.r - b.r || a.i - b.i)
    .map((y) => y.x);
};
