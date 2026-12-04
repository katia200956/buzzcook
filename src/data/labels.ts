import { Recipe } from '.';
import { Allergy } from './profile';
import { Filter } from './find';

// Allergens and hashtags, worked out from what the recipe already says (its ingredient lines, tags and
// category), so a new recipe gets them without anyone filling in extra fields.

export type Allergen = 'milk' | 'egg' | 'gluten' | 'nuts' | 'peanut' | 'fish' | 'seafood' | 'sesame' | 'soy' | 'mustard' | 'celery' | 'alcohol';

// Order = how they are listed on the recipe page.
export const ALLERGENS: Record<Allergen, { label: string; emoji: string; profile?: Allergy }> = {
  gluten: { label: 'Глютен', emoji: '🌾' },
  milk: { label: 'Молоко', emoji: '🥛', profile: 'milk' },
  egg: { label: 'Яйця', emoji: '🥚', profile: 'egg' },
  nuts: { label: 'Горіхи', emoji: '🌰', profile: 'nuts' },
  peanut: { label: 'Арахіс', emoji: '🥜', profile: 'nuts' },
  fish: { label: 'Риба', emoji: '🐟', profile: 'fish' },
  seafood: { label: 'Морепродукти', emoji: '🦐', profile: 'seafood' },
  sesame: { label: 'Кунжут', emoji: '🥯', profile: 'sesame' },
  soy: { label: 'Соя', emoji: '🫘' },
  mustard: { label: 'Гірчиця', emoji: '🟡' },
  celery: { label: 'Селера', emoji: '🥬' },
  alcohol: { label: 'Алкоголь', emoji: '🍷', profile: 'alcohol' },
};

// Things that only sound like an allergen: plant "milk", nutmeg, rice noodles, tomato "paste".
const SAFE = /кокосов\S* молок\S*|рослинн\S* вершк\S*|мускатн\S* горіх\S*|рисов\S* (локшин\S*|борошн\S*|папір)|борошн\S* з клейкого рису|кукурудзян\S* (тортиль\S*|крупа|пластівц\S*)|кокосов\S* аміно|фунчоза/g;

// \b does not know Cyrillic, so word starts are spelled out: start of line or a non-letter before.
const w = (src: string) => new RegExp(`(^|[^а-яіїєґ’'])(${src})`);
const RULES: [Allergen, RegExp][] = [
  ['milk', w('молок|вершк|масл[оа]([^а-яіїєґ]|$)|йогурт|сметан|кефір|сир(у|ом)?([^а-яіїєґ]|$)|бринз|фет[аи]([^а-яіїєґ]|$)|моцарел|пармезан|маскарпоне|сулугуні|панір([^а-яіїєґ]|$)|згущен')],
  ['egg', w('яйц|яйце|яєць|яєчн|жовтк|майонез|савоярді')],
  ['gluten', w('борошн|хліб|батон|багет|чіабат|булочк|лаваш|піта([^а-яіїєґ]|$)|тортиль|макарон|спагеті|тальятеле|фетучіні|вермішел|лазань|локшин|удон|булгур|кускус|манк[аи]|перловк|сухар|листков\\S* тіст|савоярді|соєв\\S* соус|теріякі|гранол|вівсян|житн|закваск')],
  ['nuts', w('горіх|мигдал|фісташк|кеш’ю|фундук|гранол')],
  ['peanut', w('арахіс')],
  ['fish', w('лосос|тунц|тунець|форел|хек[аи]?([^а-яіїєґ]|$)|минта|скумбр|оселед|короп|карас|сайр|рибн')],
  ['seafood', w('кревет|міді[їй]|кальмар|крабов|устричн')],
  ['sesame', w('кунжут|тахіні')],
  ['soy', w('соєв|тофу|едамаме|місо|теріякі|доубаньцзян|гочуджан')],
  ['mustard', w('гірчиц')],
  ['celery', w('селер')],
  // Any kind of alcohol, even a spoonful in a sauce or dough. Wine vinegar and grape juice are not alcohol.
  ['alcohol', w('вин(о|а|у|ом|і)([^а-яіїєґ]|$)|ром(у|ом)?([^а-яіїєґ]|$)|коньяк|віскі|пив(о|а|у|ом)([^а-яіїєґ]|$)|горілк|лікер|куантро|бренді|вермут|портвейн|шампанськ|ігрист|сидр|текіл|джин(у|ом)?([^а-яіїєґ]|$)|саке([^а-яіїєґ]|$)|марсал|херес|мірин|амарет|кальвадос|граппа|настоянк|алкогол')],
];

const cache = new Map<string, Allergen[]>();
export function allergensOf(r: Recipe): Allergen[] {
  const hit = cache.get(r.id);
  if (hit) return hit;
  const lines = r.ing.map(([, n]) => n.toLowerCase().replace(/фісташков\S* борошн\S*/g, 'фісташки').replace(SAFE, ' '));
  const found = new Set<Allergen>();
  for (const [a, re] of RULES) if (lines.some((x) => re.test(x))) found.add(a);
  const out = (Object.keys(ALLERGENS) as Allergen[]).filter((a) => found.has(a));
  if (!r.own) cache.set(r.id, out);
  return out;
}

// Hashtags: the meal, then the recipe's own tags. "українська кухня" becomes #українська_кухня.
const SKIP = new Set(['пробний рецепт', 'їжа з ігор']);
export const hashtagsOf = (r: Recipe): string[] =>
  [...new Set([r.cat, ...r.tags.filter((x) => !SKIP.has(x))].map((x) => x.toLowerCase().trim().replace(/\s+/g, '_')))].filter(Boolean);

// A small picture for every meal, filter and cuisine, so the chips and shelves read at a glance.
export const CAT_EMOJI: Record<string, string> = { Сніданок: '🍳', Обід: '🍲', Вечеря: '🌙', Перекус: '🥪', Гарнір: '🥔', Десерт: '🍰' };
export const FILTER_EMOJI: Record<Filter, string> = {
  sweet: '🍰', savory: '🧂', meat: '🥩', fish: '🐟', veg: '🥦', vegan: '🌱',
  ua: '🇺🇦', it: '🇮🇹', mx: '🇲🇽', jp: '🇯🇵', cn: '🇨🇳', th: '🇹🇭', ge: '🇬🇪', in: '🇮🇳', fr: '🇫🇷', kr: '🇰🇷', pl: '🇵🇱', tr: '🇹🇷', gr: '🇬🇷',
  es: '🇪🇸', me: '🧆', us: '🇺🇸', gb: '🇬🇧', de: '🇩🇪', vn: '🇻🇳', uz: '🇺🇿', id: '🇮🇩', world: '🌍', game: '🎮',
};
