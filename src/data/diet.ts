import { Recipe } from '.';
import type { SwipeRecipe, SwipeStep } from './swipe';

// Vegetarian and vegan, worked out from what the recipe already says. A vegetarian dish whose only
// animal products are ones a shop sells a plant twin of (milk, butter, cream, yoghurt, sour cream,
// honey, mayonnaise) gets a vegan version: the same recipe with those products swapped in the list
// and in every step. Eggs and cheese have no honest one-to-one twin, so such dishes stay vegetarian.

const L = 'а-яіїєґ’\'';
const MEAT = /курк(?!ум)|кур’|куряч|курин|яловичин|свинин|фарш(?!ир)|бекон|ребр|індич|шинк|ковбас|сосиск|м['’]яс|телятин|качк|баранин|ягнят|сало([^а-яіїєґ]|$)|печінк|салямі|прошуто|хамон|шлуночк|сердечк|рульк|холодець/;
const FISH = /лосос|тунц|тунець|форел|хек|(^|[^а-яіїєґ])риб|кревет|сьомг|скумбр|оселед|мідії|кальмар|філадельф|краб|анчоус|кільк|шпрот|(^|[^а-яіїєґ])ікр[аиоу]([^а-яіїєґ]|$)|устричн/;
const OTHER = /желатин/;

const textOf = (r: Recipe) => `${r.name} ${r.tags.join(' ')} ${r.ing.map(([, n]) => n).join(' ')}`.toLowerCase().replace(/кабачков\S* ікр\S*/g, ' ');
export const hasMeat = (r: Recipe) => MEAT.test(textOf(r));
export const hasFish = (r: Recipe) => FISH.test(textOf(r));
export const isVeg = (r: Recipe) => {
  const t = textOf(r);
  return !MEAT.test(t) && !FISH.test(t) && !OTHER.test(t);
};

// Animal products with no plain plant twin.
const BLOCK = new RegExp(
  `яйц|яйце|яєць|яєчн|жовтк|білк[иіа]|крашанк|(^|[^${L}])сир(у|ом|а|ів|и)?([^${L}]|$)|фет[аиу]([^${L}]|$)|моцарел|пармезан|маскарпоне|рікот|сулугуні|панір|бринз|морозив|згущен|савоярді|маршмелоу|кефір|ряжанк|печив|бульйон(?! або вода)`,
);
const VEG_STOCK = /овочев\S* бульйон|вода або бульйон|окріп або бульйон/;

type Forms = Record<string, string>;
// One swap: the noun's stem, its endings mapped to the new words, and neighbours that mean it is already plant-based.
type Rule = { key: string; re: RegExp; make: (end: string) => string; note: [string, string] };
const KEEP = /^(згущен|кокосов|рослинн|вівсян|соєв|мигдальн|рисов|арахісов|какао|пісн)/;
const adj = (forms: Forms, noun: string) => (end: string) => `${forms[end] ?? forms['']} ${noun}${end}`;
const noun = (stem: string, ends: string) => new RegExp(`(^|[^${L}])(${stem})(${ends})(?![${L}])`, 'gi');

const RULES: Rule[] = [
  {
    key: 'milk', re: noun('молок', 'о|а|ом|у|і'), make: (end) => (end === 'і' ? 'рослинному молоці' : adj({ о: 'рослинне', а: 'рослинного', ом: 'рослинним', у: 'рослинному' }, 'молок')(end)),
    note: ['Молоко → рослинне', 'Бери вівсяне або соєве без цукру: вони найближчі за смаком і не згортаються від нагрівання. Мигдальне і рисове рідші, страва вийде трохи менш ніжною.'],
  },
  {
    key: 'cream', re: noun('вершк', 'и|ів|ами|ах'), make: adj({ и: 'рослинні', ів: 'рослинних', ами: 'рослинними', ах: 'рослинних' }, 'вершк'),
    note: ['Вершки → рослинні', 'Для соусів і супів підійдуть вівсяні або соєві. Для збивання бери ті, де на пачці написано «для збивання», або жирну частину охолодженого кокосового молока: буде легкий кокосовий смак.'],
  },
  {
    key: 'butter', re: noun('масл', 'о|а|ом|у|і'), make: adj({ о: 'рослинне', а: 'рослинного', ом: 'рослинним', у: 'рослинному', і: 'рослинному' }, 'масл'),
    note: ['Вершкове масло → рослинне', 'Рослинне масло або маргарин без молока жирністю від 80% поводиться у тісті й на сковорідці так само. Спред із нижчою жирністю дає більше води: випічка розпливається.'],
  },
  {
    key: 'yogurt', re: noun('йогурт', 'ом|у|і|'), make: adj({ '': 'рослинний', у: 'рослинного', ом: 'рослинним', і: 'рослинному' }, 'йогурт'),
    note: ['Йогурт → рослинний', 'Соєвий або кокосовий без цукру. Він рідший за грецький, тому соус вийде трохи легшим.'],
  },
  {
    key: 'sourcream', re: noun('сметан', 'а|и|у|ою|і'), make: adj({ а: 'рослинна', и: 'рослинної', у: 'рослинну', ою: 'рослинною', і: 'рослинній' }, 'сметан'),
    note: ['Сметана → рослинна', 'Рослинна сметана або густий соєвий йогурт без цукру з кількома краплями лимонного соку.'],
  },
  {
    key: 'honey', re: noun('мед', 'ом|у|і|'), make: (end) => ({ '': 'кленовий сироп', у: 'кленового сиропу', ом: 'кленовим сиропом', і: 'кленовому сиропі' })[end] ?? 'кленовий сироп',
    note: ['Мед → кленовий сироп', 'Кленовий сироп або сироп агави, стільки ж. Вони рідші за мед, а смак виходить м’якший, без медової нотки.'],
  },
  {
    key: 'mayo', re: noun('майонез', 'ом|у|і|'), make: adj({ '': 'пісний', у: 'пісного', ом: 'пісним', і: 'пісному' }, 'майонез'),
    note: ['Майонез → пісний', 'Пісний майонез без яєць є майже в кожному супермаркеті, смак той самий.'],
  },
  {
    key: 'choc', re: noun('шоколад', 'ом|у|і|'), make: adj({ '': 'темний', у: 'темного', ом: 'темним', і: 'темному' }, 'шоколад'),
    note: ['Шоколад → темний без молока', 'Перевір склад: у темному шоколаді від 70% зазвичай немає молока, але буває.'],
  },
];

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
// "вершкове масло" and "масло вершкове" are one product, and "грецький йогурт" loses its "грецький".
const PRE: [RegExp, string][] = [
  [new RegExp(`вершков(е|ого|им|ому) (?=масл)`, 'gi'), ''],
  [new RegExp(`(масл(?:о|а|ом|у|і)) вершков(?:е|ого|им|ому)`, 'gi'), '$1'],
  [/грецьк(ий|ого|им|ому) (?=йогурт)/gi, ''],
  [/молоці(?![а-яіїєґ])/gi, 'молокі'],
  [/(темн|чорн)(ий|ого|им|ому) (?=шоколад)/gi, ''],
];

function swapText(s: string, used?: Set<string>): string {
  let out = s;
  for (const [re, to] of PRE) out = out.replace(re, (m, a) => { const x = to === '$1' ? String(a) : to; return /^[А-ЯІЇЄҐ]/.test(m) && !x ? '\u0001' : x; });
  for (const rule of RULES) {
    out = out.replace(rule.re, (m, pre: string, stem: string, end: string, at: number, all: string) => {
      const before = all.slice(0, at + pre.length).trimEnd().split(/[\s(]+/).pop() ?? '';
      if (KEEP.test(before.toLowerCase())) return m;
      used?.add(rule.key);
      const made = rule.make(end.toLowerCase());
      const up = /^[А-ЯІЇЄҐ]/.test(stem) || all[at + pre.length - 1] === '\u0001';
      return pre + (up ? cap(made) : made);
    });
  }
  return out.replace(/\u0001/g, '').replace(/(^|[^а-яіїєґ])([Зз])і (?=рослинн)/g, '$1$2 ');
}
export const veganText = (s: string) => swapText(s);

const cache = new Map<string, 'vegan' | 'swap' | null>();
// 'vegan': nothing to change. 'swap': becomes vegan after the swaps. null: no vegan version.
export function veganKind(r: Recipe): 'vegan' | 'swap' | null {
  const hit = cache.get(r.id);
  if (hit !== undefined) return hit;
  let kind: 'vegan' | 'swap' | null = null;
  if (isVeg(r)) {
    const names = r.ing.map(([, n]) => n.toLowerCase());
    if (!names.some((n) => BLOCK.test(n.replace(VEG_STOCK, 'вода')))) {
      const used = new Set<string>();
      names.forEach((n) => swapText(n, used));
      kind = used.size ? 'swap' : 'vegan';
    }
  }
  if (!r.own) cache.set(r.id, kind);
  return kind;
}

// What was swapped in this recipe and what changes because of it.
export function veganNotes(r: Recipe): [string, string][] {
  const used = new Set<string>();
  r.ing.forEach(([, n]) => swapText(n.toLowerCase(), used));
  return RULES.filter((x) => used.has(x.key)).map((x) => x.note);
}

const step = (s: SwipeStep): SwipeStep => ({ ...s, t: veganText(s.t), p: veganText(s.p), d: veganText(s.d), tip: veganText(s.tip) });
// The same recipe with the plant products in the list and in every step.
export function veganize(r: SwipeRecipe): SwipeRecipe {
  return {
    ...r,
    lead: veganText(r.lead),
    ing: r.ing.map((x) => ({ ...x, name: veganText(x.name) })),
    warn: r.warn.map(([a, b]) => [veganText(a), veganText(b)] as [string, string]),
    base: r.base.map(step),
    end: r.end.map(step),
    byMode: Object.fromEntries(Object.entries(r.byMode).map(([m, list]) => [m, (list ?? []).map(step)])),
  };
}
