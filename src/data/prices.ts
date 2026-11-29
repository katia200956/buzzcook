import { byId } from '.';
import { FridgeItem, haveOf, INGREDIENTS, needsOf } from './pantry';
import { NEW_MENU, NEW_PRICE } from './newMeta';

// Store prices in Kyiv, late November 2026, checked against the АТБ and Varus catalogs (storePrices.ts)
// and set between the two. Per kilogram for 'г', per litre for 'мл', per piece for 'шт'. A staple ('є': salt, oil, spices, sauces) costs a few hryvnias per dish.
// These are estimates to be replaced by a weekly price table before launch.
export const PRICE_DATE = '2026-11';
const STAPLE = 3;

const PRICE: Record<string, number> = {
  ...NEW_PRICE,
  // Meat and fish, per kg.
  shrimp: 620, chicken: 190, salmon: 1000, chickenbreast: 200, chickenmince: 230, turkey: 350, hake: 240, tuna: 300,
  beef: 480, beefribs: 420, trout: 950, smokedtrout: 1100, tunasteak: 900, turkeyham: 420,
  // Vegetables and fruit: per piece for 'шт', per kg otherwise.
  avocado: 65, tomato: 16, cherry: 180, lettuce: 260, spinach: 450, pumpkin: 25, onion: 2, redonion: 3, garlic: 1.5,
  broccoli: 160, cucumber: 20, radish: 2, sweetpotato: 45, carrot: 2, zucchini: 35, raspberry: 650, blueberry: 850,
  strawberry: 7, edamame: 350, banana: 8, bellpepper: 28, beet: 3.5, cabbage: 18, potato: 2.5, eggplant: 55,
  olives: 200, greenbeans: 140, tomatocan: 110, mango: 85, orange: 16, lime: 15, pear: 12, shallot: 6, mushrooms: 120, stirfry: 125,
  // Dairy and eggs: per kg, per litre, per egg.
  egg: 6, feta: 400, yogurt: 150, cream: 125, parmesan: 1100, cottage: 220, sourcream: 120, milk: 45, tofu: 330, butter: 450,
  creamcheese: 450, cream33: 330, plantcream: 150, mascarpone: 550, mozzarella: 400, hardcheese: 420, kefir: 55,
  // Grains, bread, tins, baking: per kg or litre (a lavash or tortilla per piece).
  bread: 100, granola: 440, rice: 55, quinoa: 480, spaghetti: 95, chickpeas: 100, broth: 40, oats: 50, flour: 22,
  walnut: 350, buckwheat: 75, bulgur: 60, lentils: 100, beans: 100, lavash: 18, ricenoodles: 450, semolina: 40, poppy: 230,
  chocolate: 700, cocoa: 700, pistachiopaste: 1500, pistachioflour: 1200, driedraspberry: 3000, coconutflakes: 600,
  tapioca: 150, ricefloursticky: 250, riceflour: 120, puffpastry: 130, breadcrumbs: 120, cornflakes: 200, udon: 300,
  tortilla: 12, coconutmilk: 200, orangejuice: 90, mayo: 180,
};

// Where the person eats when they don't cook, and the prices they typed in themselves. The store
// pushes these in on every change (applyPrices), so every sum below already uses them.
export type Place = 'delivery' | 'cafe' | 'restaurant';
export const PLACES: { id: Place; label: string; at: string; instead: string }[] = [
  { id: 'delivery', label: 'доставка', at: 'у доставці', instead: 'замість доставки' },
  { id: 'cafe', label: 'кафе', at: 'у кафе', instead: 'замість кафе' },
  { id: 'restaurant', label: 'ресторан', at: 'у ресторані', instead: 'замість ресторану' },
];
export const placeOf = (p: Place) => PLACES.find((x) => x.id === p) ?? PLACES[0];

let place: Place = 'delivery';
let myIng: Record<string, number> = {};
let myOut: Record<string, number> = {};
export function applyPrices(p: Place, ing: Record<string, number>, out: Record<string, number>) {
  place = p;
  myIng = ing;
  myOut = out;
}
export const currentPlace = () => placeOf(place);

// Our suggested price for an ingredient (per kg, litre or piece), and the one actually used.
export const ourPrice = (key: string) => PRICE[key] ?? 0;
export const priceOf = (key: string) => myIng[key] ?? ourPrice(key);
export const isMyPrice = (key: string) => myIng[key] !== undefined;
export const priceUnit = (key: string) => {
  const u = INGREDIENTS[key]?.unit;
  return u === 'шт' ? 'грн/шт' : u === 'мл' ? 'грн/л' : 'грн/кг';
};

// Staples bought by the bottle or jar: what the grams a dish uses of them cost (per kg or litre).
// A pinch of salt or spice stays at the flat few hryvnias.
const STAPLE_KG: Record<string, number> = {
  oil: 150, honey: 280, sugar: 35, teriyaki: 150, soy: 70, tahini: 400, peanutbutter: 500, mustard: 120, curry: 800,
  doubanjiang: 400, oyster: 500, sesameoil: 600, chiliOil: 500, hotsauce: 400, caesar: 150, mushroomsauce: 150, maple: 900,
  sesame: 450, pumpkinseeds: 500, tomatopaste: 120,
};
const stapleCost = (key: string, n: number) => Math.max(STAPLE, STAPLE_KG[key] ? (n / 1000) * STAPLE_KG[key] : 0);

export const lineCost = (key: string, n: number) => {
  const ing = INGREDIENTS[key];
  if (!ing) return 0;
  if (ing.unit === 'є') return stapleCost(key, n);
  const p = priceOf(key);
  return ing.unit === 'шт' ? n * p : (n / 1000) * p;
};

// What the whole dish (all its portions) costs from the store.
export const dishCost = (recipe: string) => needsOf(recipe).reduce((a, [key, n]) => a + lineCost(key, n), 0);

// The same, minus what is already at home: the part you still have to buy.
export function dishCostLeft(recipe: string, fridge: FridgeItem[]) {
  return needsOf(recipe).reduce((a, [key, n]) => {
    const ing = INGREDIENTS[key];
    if (!ing) return a;
    const have = haveOf(fridge, key);
    if (ing.unit === 'є') return a + (have > 0 ? 0 : stapleCost(key, n));
    return a + lineCost(key, Math.max(0, n - have));
  }, 0);
}

export const portionCost = (recipe: string) => {
  const r = byId(recipe);
  return r ? Math.round(dishCost(recipe) / r.serv) : 0;
};

// One portion of a similar dish ordered from a mid-range place in Kyiv (menu price), plus the
// share of delivery and service fee that falls on one dish (≈70–90 грн an order, about two dishes).
// Estimates anchored on Пузата хата in Glovo (борщ 125 грн, солянка 140 грн); check before launch.
export const DELIVERY_FEE = 45;
const MENU: Record<string, number> = {
  ...NEW_MENU,
  salat: 260, tost: 190, omlet: 170, yogurt: 160, soup: 150, teriyaki: 260, bowl: 360, pasta: 220, nut: 210,
  syrnyky: 150, oatmeal: 110, shakshuka: 190, smoothie: 120, pancakes: 150, borshch: 125, lentilsoup: 130,
  greek: 190, tunasalad: 200, chickenbuck: 180, wrap: 170, bulgur: 150, hake: 220, turkey: 240, tofu: 220,
  peppers: 180, ragout: 160, meatballs: 190, salmonpotato: 380, noodles: 210, chickpeasalad: 180,
};

// One portion where the person usually eats. Delivery: menu price plus the fee share. Café: the
// menu price plus a 10% tip. Restaurant: about 1.8× a mid-range menu, plus a 10% tip.
export function ourOutPrice(recipe: string, p: Place = place) {
  const menu = MENU[recipe] ?? 180;
  if (p === 'cafe') return Math.round(menu * 1.1);
  if (p === 'restaurant') return Math.round(menu * 1.8 * 1.1);
  return menu + DELIVERY_FEE;
}
// The same, or the price the person typed in for this dish.
export const outPrice = (recipe: string) => myOut[recipe] ?? ourOutPrice(recipe);
export const isMyOut = (recipe: string) => myOut[recipe] !== undefined;

// What one portion saves against eating out; never negative.
export const savedPerPortion = (recipe: string) => Math.max(0, outPrice(recipe) - portionCost(recipe));

export const uah = (n: number) => `${Math.round(n).toLocaleString('uk-UA')} грн`;
