// How products are sold. The recipes need 160 g of pasta, but the shop sells a 400 g pack, so the
// shopping list says "1 пачка" and counts the price of the whole pack. Typical pack sizes of Kyiv
// supermarkets (АТБ, Varus, Сільпо), in the ingredient's own unit (г, мл or шт). Things sold by
// weight (meat, fish, vegetables, cheese from the counter) have no pack and stay in grams.
type Form = 'пачка' | 'банка' | 'пляшка' | 'плитка' | 'шт' | 'уп.';

const P = (size: number, form: Form) => ({ size, form });

export const PACKS: Record<string, { size: number; form: Form }> = {
  // Grains, pasta, baking.
  rice: P(1000, 'пачка'), buckwheat: P(1000, 'пачка'), bulgur: P(500, 'пачка'), lentils: P(500, 'пачка'), millet: P(800, 'пачка'),
  quinoa: P(250, 'пачка'), oats: P(500, 'пачка'), flour: P(1000, 'пачка'), semolina: P(500, 'пачка'), riceflour: P(500, 'пачка'),
  spaghetti: P(400, 'пачка'), macaroni: P(400, 'пачка'), eggnoodles: P(250, 'пачка'), ricenoodles: P(200, 'пачка'), udon: P(300, 'пачка'),
  granola: P(300, 'пачка'), cornflakes: P(300, 'пачка'), breadcrumbs: P(200, 'пачка'), cocoa: P(100, 'пачка'),
  walnut: P(100, 'уп.'), raisins: P(100, 'уп.'), poppy: P(100, 'уп.'), coconutflakes: P(100, 'уп.'),
  chocolate: P(90, 'плитка'), puffpastry: P(500, 'уп.'), bread: P(400, 'шт'), tortilla: P(8, 'уп.'),
  // Tins and jars.
  chickpeas: P(400, 'банка'), beans: P(400, 'банка'), tomatocan: P(400, 'банка'), tuna: P(160, 'банка'), olives: P(300, 'банка'),
  coconutmilk: P(400, 'банка'), mayo: P(300, 'пачка'),
  // Dairy and eggs.
  milk: P(900, 'пляшка'), kefir: P(900, 'пляшка'), orangejuice: P(1000, 'пляшка'),
  cream: P(200, 'уп.'), cream33: P(200, 'уп.'), plantcream: P(200, 'уп.'), sourcream: P(300, 'уп.'), yogurt: P(300, 'уп.'),
  cottage: P(350, 'пачка'), butter: P(180, 'пачка'), feta: P(200, 'уп.'), mozzarella: P(125, 'уп.'), mascarpone: P(250, 'уп.'),
  creamcheese: P(175, 'уп.'), tofu: P(300, 'уп.'), egg: P(10, 'шт'),
  // Packed greens, berries, frozen.
  spinach: P(125, 'уп.'), lettuce: P(125, 'уп.'), cherry: P(250, 'уп.'), blueberry: P(125, 'уп.'), raspberry: P(125, 'уп.'),
  mushrooms: P(400, 'уп.'), edamame: P(400, 'уп.'), stirfry: P(400, 'уп.'), greenbeans: P(400, 'уп.'),
};

const FORMS: Record<Form, [string, string, string]> = {
  пачка: ['пачка', 'пачки', 'пачок'],
  банка: ['банка', 'банки', 'банок'],
  пляшка: ['пляшка', 'пляшки', 'пляшок'],
  плитка: ['плитка', 'плитки', 'плиток'],
  шт: ['шт', 'шт', 'шт'],
  'уп.': ['уп.', 'уп.', 'уп.'],
};

// What is actually bought for a line of the list: whole packs when the product has one.
// `total` is how much that is in the line's own unit (what lands in the fridge and what is paid for).
export function buyOf(x: { key?: string; qty: number; unit: string }): { packs: number; total: number; label: string } | null {
  const p = x.key ? PACKS[x.key] : undefined;
  if (!p || x.unit === 'є' || x.qty <= 0) return null;
  const n = Math.max(1, Math.ceil(x.qty / p.size - 0.001));
  const f = FORMS[p.form];
  const word = n % 10 === 1 && n % 100 !== 11 ? f[0] : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? f[1] : f[2];
  // Eggs go by the ten: "10 шт". A loaf of bread is simply "1 шт".
  const count = x.unit === 'шт' && p.form === 'шт' ? n * p.size : n;
  return { packs: n, total: n * p.size, label: `${count} ${word}` };
}
