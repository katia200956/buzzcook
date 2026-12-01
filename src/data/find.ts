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

// Food filters: taste (sweet or savoury), what it is made of (meat, fish, no meat) and the cuisine.
export type Filter = 'sweet' | 'savory' | 'meat' | 'fish' | 'veg' | Cuisine;
export type Cuisine = 'ua' | 'it' | 'mx' | 'jp' | 'cn' | 'th' | 'ge' | 'in' | 'fr' | 'kr' | 'pl' | 'tr' | 'gr' | 'es' | 'me' | 'us' | 'gb' | 'de' | 'vn' | 'uz' | 'id' | 'world' | 'game';
export const FILTERS: [Filter, string][] = [
  ['sweet', 'Солодке'],
  ['savory', 'Солоне'],
  ['meat', 'М’ясне'],
  ['fish', 'Рибне'],
  ['veg', 'Без м’яса'],
];
// Cuisines, shown after the food filters. A new recipe carries its cuisine as a tag ("італійська кухня");
// older recipes are recognised by name.
export const CUISINES: [Cuisine, string, RegExp][] = [
  ['ua', 'Українська', /українськ|борщ|вареник|голубц|деруни|сирник|капусняк|гречаник|юшк|холодник|пиріжк|медовик|шарлотк|оселед|олів|вінегрет|котлет|розсольник|пшонян|банош|зраз/],
  ['it', 'Італійська', /італійськ|карбонар|болоньєз|лазань|альфредо|фетучін|різото|піца|паст[аи] |мінестрон|тірамісу|брускет|ньокі/],
  ['mx', 'Мексиканська', /мексиканськ|буріто|тортиль|тако|кесадил|гуакамол|начос|фахітас|енчілад|чилі кон/],
  ['jp', 'Японська', /японськ|удон|моті|теріякі|рамен|макі|онігірі|місо|тонкацу|оякодон|суші/],
  ['cn', 'Китайська', /китайськ|гунбао|кисло-солодк|цзяоцзи|ло-мейн|мапо/],
  ['th', 'Тайська', /тайськ|пад тай|том ям|кра пао|кхао пад|клейким рисом/],
  ['ge', 'Грузинська', /грузинськ|хачапурі|харчо|чахохбілі|хінкалі|лобіо|пхалі/],
  ['in', 'Індійська', /індійськ|масала|тікка|біріяні|наан|палак|\bдал\b/],
  ['fr', 'Французька', /французька кухня|французькі тости|рататуй|кіш |крок-месьє|креп|крем-брюле|татен|цибулевий суп/],
  ['kr', 'Корейська', /корейськ|пібімпап|кімчі|токпокі|пулькогі|кімпаб|чапче/],
  ['pl', 'Польська', /польськ/],
  ['tr', 'Турецька', /турецьк/],
  ['gr', 'Грецька', /грецька кухня/],
  ['es', 'Іспанська', /іспанськ/],
  ['me', 'Близькосхідна', /близькосхідн/],
  ['us', 'Американська', /американськ/],
  ['gb', 'Британська', /британськ/],
  ['de', 'Німецька', /німецьк/],
  ['vn', 'В’єтнамська', /в['’]єтнамськ/],
  ['uz', 'Узбецька', /узбецьк/],
  ['id', 'Індонезійська', /індонезійськ/],
  ['world', 'Інші країни', /філіппінськ|ямайськ|марокканськ|єгипетськ|аргентинськ|бразильськ|гавайськ|шведськ/],
  ['game', 'Їжа з ігор', /їжа з ігор/],
];
const CUISINE_KEYS = new Set<string>(CUISINES.map(([c]) => c));
export const cuisineOf = (r: Recipe): Cuisine | undefined => {
  // The name plus only the cuisine tag: a plain "паста" tag must not make макарони по-флотськи Italian.
  const tag = r.tags.filter((x) => /кухня|їжа з ігор/.test(x)).join(' ').toLowerCase();
  // An explicit cuisine tag wins over a dish-name hint (польські копитка must not turn Ukrainian).
  const byTag = tag ? CUISINES.find(([, , re]) => re.test(tag))?.[0] : undefined;
  return byTag ?? CUISINES.find(([, , re]) => re.test(`${r.name} ${tag}`.toLowerCase()))?.[0];
};
const GROUP = (f: Filter): 'taste' | 'base' | 'cuisine' => (f === 'sweet' || f === 'savory' ? 'taste' : CUISINE_KEYS.has(f) ? 'cuisine' : 'base');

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
  const c = cuisineOf(r);
  const ok = (f: Filter) => (f === 'savory' ? !t.sweet : CUISINE_KEYS.has(f) ? c === f : t[f as 'sweet' | 'meat' | 'fish' | 'veg']);
  const groups = new Set(picked.map(GROUP));
  return [...groups].every((g) => picked.filter((f) => GROUP(f) === g).some(ok));
}
