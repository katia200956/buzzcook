import { Allergy, ALLERGIES, Profile } from './profile';

// A place from the food map and its menu, as the map page hands them to the app.
export type OutDish = { name: string; price?: number; weight?: string };
export type OutPlace = { id: string; name: string; dishes: OutDish[] };
export type OutGuess = { grams: number; kcal: number; p: number; f: number; c: number };

// Menus of places carry no calories. Until a better estimate comes from the server, a dish gets a
// rough one from what kind of food its name says it is and its weight. It is always shown with «≈».
// Per 100 g: kcal, protein, fat, carbs; then the usual serving in grams when the menu gives no weight.
const KINDS: [RegExp, number, number, number, number, number][] = [
  [/салат|овоч|зелен/i, 110, 4, 7, 7, 200],
  [/суп|борщ|бульйон|солянк|юшк|окрошк|рамен/i, 65, 3.5, 3, 6, 300],
  [/піц|pizza/i, 260, 11, 10, 31, 400],
  [/бургер|burger|сендвіч|хот-?дог|шаурм|рол у лаваш/i, 250, 12, 13, 21, 280],
  [/суші|рол|нігірі|сашимі|гункан/i, 160, 6, 5, 23, 230],
  [/паста|спагет|карбонар|лазан|локшин|удон|різот|плов|каш|гречк|рис/i, 170, 7, 7, 20, 300],
  [/вареник|пельмен|хінкал|манти|млинц|налисник|дерун|сирник/i, 210, 8, 9, 25, 250],
  [/стейк|шашлик|котлет|відбивн|ребр|свинин|яловичин|телятин|курк|куряч|качк|індич|ковбас|печен/i, 230, 20, 15, 3, 250],
  [/лосос|тунец|тунц|риб|дорадо|сибас|форел|оселед|кревет|міді|кальмар/i, 180, 19, 10, 2, 220],
  [/торт|тістечк|чізкейк|десерт|морозив|тірамісу|штрудел|круасан|фондан|еклер|макарон|панакот/i, 330, 5, 17, 39, 140],
  [/пюре|картопл|фрі|гарнір/i, 150, 2.5, 7, 19, 180],
  [/омлет|яєчн|яйц|шакшук/i, 160, 11, 12, 2, 200],
  [/хліб|пампушк|лаваш|хачапур|чебурек|перепічк|пиріг|пиріжок/i, 280, 8, 11, 37, 180],
  [/вино|пиво|сидр|коктейл|віскі|горілк|лікер|шампан|ром\b|джин/i, 70, 0.2, 0, 5, 250],
  [/сік|лимонад|кола|узвар|компот|смузі|мілкшейк/i, 45, 0.3, 0, 11, 300],
  [/кава|капучин|лате|еспресо|американо|чай|какао/i, 35, 1.5, 1.5, 4, 250],
];
const OTHER: [number, number, number, number, number] = [190, 9, 10, 16, 250];

export const gramsOf = (weight?: string) => {
  const m = String(weight ?? '').match(/(\d+(?:[.,]\d+)?)\s*(кг|г|мл|л)/i);
  if (!m) return 0;
  const n = Number(m[1].replace(',', '.'));
  return Math.round(/кг|^л$/i.test(m[2]) ? n * 1000 : n);
};

export function roughGuess(d: OutDish): OutGuess {
  const [, kcal, p, f, c, serving] = KINDS.find(([re]) => re.test(d.name)) ?? [null, ...OTHER];
  const grams = gramsOf(d.weight) || serving;
  const q = grams / 100;
  return { grams, kcal: Math.round((kcal * q) / 5) * 5, p: Math.round(p * q), f: Math.round(f * q), c: Math.round(c * q) };
}

// Words in a dish name that hint at an allergen. Only a hint: a menu line rarely lists everything.
export const ALLERGEN_WORDS: Record<Allergy, string> = {
  nuts: 'горіх|мигдал|фундук|арахіс|кешʼю|кеш\'ю|фісташ|пекан|праліне|нутел',
  seafood: 'кревет|міді|кальмар|восьмин|краб|морепродукт|устриц|гребінц',
  fish: 'риб|лосос|тунец|тунц|оселед|форел|скумбр|дорадо|сибас|анчоус|ікр|судак|короп',
  egg: 'яйц|яєч|омлет|майонез|яйце|шакшук|карбонар',
  milk: 'молок|молоч|сир|вершк|сметан|йогурт|моцарел|пармезан|бринз|чізкейк|морозив|лате|капучин',
  sesame: 'кунжут|тахін|хумус',
  alcohol: 'вино|пиво|ром\\b|коньяк|лікер|віскі|горілк|шампан|сидр|коктейл',
};

// Which meal it is now, by the clock.
export const mealByClock = (now = new Date()) => {
  const h = now.getHours() + now.getMinutes() / 60;
  return h < 4 ? 'Вечеря' : h < 11 ? 'Сніданок' : h < 16 ? 'Обід' : h < 22 ? 'Вечеря' : 'Перекус';
};
export const rightNow = () => new Date();

// What to watch for in dish names for this person: [what to call it, pattern]. Allergies from the profile,
// plus their own typed allergies and "I don't eat this" words (matched by the stem of the word).
export function foodHints(profile: Profile): [string, string][] {
  const list: [string, string][] = profile.allergies.map((a) => [ALLERGIES.find(([id]) => id === a)?.[1] ?? a, ALLERGEN_WORDS[a]]);
  for (const w of [...(profile.allergiesOwn ?? []), ...(profile.dislikesOwn ?? [])]) {
    const word = w.trim().toLowerCase();
    if (word.length >= 3) list.push([word, word.slice(0, Math.max(3, word.length - 2)).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')]);
  }
  return list;
}
