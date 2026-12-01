import type { Recipe, Step } from '.';
import { sumNutrition } from './nutrition';
import { fmtQty, INGREDIENTS } from './pantry';

// "Своя страва": the person picks products (usually from their fridge) and the app works out what
// dish that makes, gives it a name and writes simple steps with real times. Plain rules, no AI:
// what is the base (grain, pasta, potato, bread, oats, yogurt, eggs or only vegetables), what is the
// protein, what goes with it.

const PROTEIN: Record<string, { min: number; how: string }> = {
  chickenbreast: { min: 12, how: 'наріж смужками й обсмаж на розігрітій сковорідці з олією по 5–6 хвилин з кожного боку' },
  chicken: { min: 15, how: 'обсмаж шматочками на олії до золотистої скоринки, 12–15 хвилин' },
  chickenmince: { min: 10, how: 'обсмаж на олії, розбиваючи лопаткою, 8–10 хвилин' },
  turkey: { min: 12, how: 'наріж смужками й обсмаж на олії 10–12 хвилин' },
  beef: { min: 6, how: 'наріж тонкими смужками й швидко обсмаж на дуже гарячій сковорідці 4–6 хвилин' },
  salmon: { min: 8, how: 'посоли й смаж шкіркою донизу 5 хвилин, переверни ще на 2–3' },
  trout: { min: 7, how: 'посоли й смаж шкіркою донизу 4–5 хвилин, переверни ще на 2' },
  hake: { min: 10, how: 'посоли, обваляй у дрібці борошна й смаж по 4–5 хвилин з кожного боку' },
  shrimp: { min: 3, how: 'обсмаж на олії з часником 2–3 хвилини, до рожевого кольору' },
  tofu: { min: 8, how: 'наріж кубиками, обсуш рушником і обсмаж до хрусткої скоринки, 8 хвилин' },
  tunasteak: { min: 4, how: 'обсмаж по 1–2 хвилини з кожного боку, всередині лишиться рожевим' },
  tuna: { min: 0, how: 'злий рідину й розбери виделкою' },
  smokedtrout: { min: 0, how: 'наріж тонкими скибочками' },
  turkeyham: { min: 0, how: 'наріж смужками' },
  chickpeas: { min: 3, how: 'промий і прогрій на сковорідці зі спеціями 3 хвилини' },
  beans: { min: 3, how: 'промий і прогрій 3 хвилини' },
  lentils: { min: 15, how: 'промий і звари в підсоленій воді 12–15 хвилин' },
};
const GRAIN: Record<string, { min: number; how: string }> = {
  rice: { min: 15, how: 'промий рис і звари в підсоленій воді (1 : 2) під кришкою, 15 хвилин' },
  buckwheat: { min: 18, how: 'промий гречку й звари в підсоленій воді (1 : 2), 18 хвилин' },
  bulgur: { min: 12, how: 'залий булгур підсоленою водою (1 : 2) і вари 12 хвилин' },
  quinoa: { min: 15, how: 'промий кіноа й звари (1 : 2), 15 хвилин' },
  spaghetti: { min: 10, how: 'звари пасту в підсоленій воді до al dente, 9–10 хвилин' },
  ricenoodles: { min: 5, how: 'залий локшину окропом на 5 хвилин і відкинь' },
  udon: { min: 3, how: 'прогрій удон в окропі 2–3 хвилини' },
  lentils: { min: 15, how: 'промий і звари в підсоленій воді 12–15 хвилин' },
  macaroni: { min: 10, how: 'звари макарони в підсоленій воді до al dente, 8–10 хвилин' },
  eggnoodles: { min: 6, how: 'звари локшину в підсоленій воді 5–6 хвилин і відкинь' },
  millet: { min: 20, how: 'промий пшоно кілька разів і звари в підсоленій воді (1 : 2), 20 хвилин' },
  barley: { min: 40, how: 'промий перловку й звари в підсоленій воді (1 : 3), 40 хвилин' },
  couscous: { min: 5, how: 'залий кускус підсоленим окропом (1 : 1,5), накрий і дай постояти 5 хвилин, розпуш виделкою' },
  splitpeas: { min: 50, how: 'промий горох і звари в підсоленій воді до м’якості, 45–50 хвилин' },
  lasagnasheets: { min: 9, how: 'звари листи лазаньї в підсоленій воді 8–9 хвилин і наріж широкими стрічками' },
};
const POTATO = ['potato', 'sweetpotato', 'newpotato'];
const BREAD = ['bread', 'loaf', 'lavash', 'tortilla', 'wheattortilla'];
const SWEETBASE = ['yogurt', 'cottage', 'kefir'];
const FRUIT = ['banana', 'raspberry', 'blueberry', 'strawberry', 'mango', 'pear', 'orange'];
const CHEESE = ['feta', 'parmesan', 'mozzarella', 'hardcheese', 'creamcheese'];

// "з куркою", "з рисом": the instrumental case for the names that go into a dish's title.
const WITH: Record<string, string> = {
  chickenbreast: 'куркою', chicken: 'куркою', chickenmince: 'курячим фаршем', turkey: 'індичкою', beef: 'яловичиною', salmon: 'лососем',
  trout: 'фореллю', hake: 'хеком', shrimp: 'креветками', tofu: 'тофу', tunasteak: 'тунцем', tuna: 'тунцем', smokedtrout: 'фореллю',
  turkeyham: 'шинкою', chickpeas: 'нутом', beans: 'квасолею', lentils: 'сочевицею', egg: 'яйцем', rice: 'рисом', buckwheat: 'гречкою',
  bulgur: 'булгуром', quinoa: 'кіноа', spaghetti: 'пастою', ricenoodles: 'рисовою локшиною', udon: 'удоном', potato: 'картоплею',
  sweetpotato: 'бататом', newpotato: 'молодою картоплею', macaroni: 'макаронами', eggnoodles: 'яєчною локшиною', millet: 'пшоном', barley: 'перловкою', couscous: 'кускусом', splitpeas: 'горохом', lasagnasheets: 'пастою', avocado: 'авокадо', tomato: 'помідорами', cherry: 'черрі', cucumber: 'огірком', bellpepper: 'перцем',
  broccoli: 'броколі', spinach: 'шпинатом', zucchini: 'цукіні', eggplant: 'баклажаном', carrot: 'морквою', mushrooms: 'грибами',
  cabbage: 'капустою', pumpkin: 'гарбузом', greenbeans: 'стручковою квасолею', lettuce: 'салатом', onion: 'цибулею', feta: 'фетою',
  parmesan: 'пармезаном', mozzarella: 'моцарелою', hardcheese: 'сиром', creamcheese: 'вершковим сиром', banana: 'бананом',
  raspberry: 'малиною', blueberry: 'чорницею', strawberry: 'полуницею', mango: 'манго', pear: 'грушею', orange: 'апельсином',
  redonion: 'червоною цибулею', meltcheese: 'плавленим сиром', croutons: 'сухариками', crabsticks: 'крабовими паличками', ham: 'шинкою', bacon: 'беконом',
  pickles: 'солоними огірками', apple: 'яблуком', greenpeas: 'горошком', cannedpeas: 'горошком', sauerkraut: 'квашеною капустою', pork: 'свининою',
  porkbeefmince: 'фаршем', chickenliver: 'печінкою', pollock: 'минтаєм', carp: 'коропом', mackerel: 'скумбрією', herring: 'оселедцем', wings: 'крильцями',
  radish: 'редискою', beet: 'буряком', garlic: 'часником', shallot: 'шалотом', raisins: 'родзинками', sorrel: 'щавлем', smokedsausage: 'ковбасою',
  boiledsausage: 'ковбасою', huntsausage: 'ковбасками', smokedribs: 'ребрами', beefribs: 'ребрами', porkloin: 'корейкою', loaf: 'батоном', lime: 'лаймом',
  walnut: 'горіхами', granola: 'гранолою', honey: 'медом', milk: 'молоком', kefir: 'кефіром', yogurt: 'йогуртом', olives: 'маслинами', edamame: 'едамаме', corn: 'кукурудзою',
};
// "наріж моркву", "посип фету": the accusative, word by word (-а → -у, -я → -ю; plurals stay).
const KEEP = new Set(['яйця', 'кіноа', 'зубчики', 'листя']);
const accWord = (w: string) => (KEEP.has(w) ? w : w.endsWith('а') ? w.slice(0, -1) + 'у' : w.endsWith('я') && !w.endsWith('ія') ? w.slice(0, -1) + 'ю' : w);
// Only the leading words that change: "червону цибулю", but "філе лосося", "хліб на заквасці".
const acc = (key: string) => {
  const words = (INGREDIENTS[key]?.name ?? key).split(' ');
  let on = true;
  return words
    .map((w) => {
      if (!on) return w;
      const a = accWord(w);
      if (a === w) on = false;
      return a;
    })
    .join(' ');
};
// How each product is really prepared, so a step never says "наріж апельсиновий сік" or "наріж сіль".
// Anything not listed is a solid that can be cut. scripts/check-custom.ts checks every rule.
export type Prep = 'cut' | 'liquid' | 'spoon' | 'grate' | 'crumble' | 'tear' | 'halve' | 'wash' | 'drain' | 'sprinkle' | 'herb' | 'mince' | 'peel' | 'season';
const PREP_OF: Record<string, Prep> = {
  milk: 'liquid', kefir: 'liquid', cream: 'liquid', cream33: 'liquid', plantcream: 'liquid', broth: 'liquid', coconutmilk: 'liquid', orangejuice: 'liquid', tomatocan: 'liquid',
  yogurt: 'spoon', sourcream: 'spoon', mayo: 'spoon', creamcheese: 'spoon', mascarpone: 'spoon', cottage: 'spoon', peanutbutter: 'spoon', pistachiopaste: 'spoon', tahini: 'spoon', honey: 'spoon',
  parmesan: 'grate', hardcheese: 'grate', chocolate: 'grate',
  feta: 'crumble', tofu: 'cut',
  mozzarella: 'tear', lettuce: 'tear', spinach: 'tear',
  cherry: 'halve', strawberry: 'halve',
  raspberry: 'wash', blueberry: 'wash', edamame: 'wash', microgreens: 'wash', driedraspberry: 'sprinkle',
  beans: 'drain', chickpeas: 'drain', tuna: 'drain', olives: 'drain', corn: 'drain',
  granola: 'sprinkle', walnut: 'sprinkle', oats: 'sprinkle', pumpkinseeds: 'sprinkle', sesame: 'sprinkle', poppy: 'sprinkle', coconutflakes: 'sprinkle', cornflakes: 'sprinkle', breadcrumbs: 'sprinkle',
  dill: 'herb', parsley: 'herb', basil: 'herb', cilantro: 'herb', chives: 'herb', greenonion: 'herb', mint: 'herb', thyme: 'herb',
  garlic: 'mince', ginger: 'mince', shallot: 'cut',
  butter: 'season', croutons: 'sprinkle', raisins: 'wash', greenpeas: 'wash', cannedpeas: 'drain', sauerkraut: 'drain', meltcheese: 'grate',
  orange: 'peel', mango: 'peel', avocado: 'peel', lime: 'season', lemon: 'season',
  grapejuice: 'liquid', whitewine: 'liquid', ricotta: 'spoon', candied: 'sprinkle', marshmallow: 'sprinkle', prunes: 'wash', driedapples: 'wash', driedmushrooms: 'wash', horseradish: 'grate',
};
const DRY = new Set(['macaroni', 'eggnoodles', 'wheat', 'millet', 'barley', 'couscous', 'splitpeas', 'lasagnasheets', 'loaf', 'wheattortilla', 'rice', 'quinoa', 'spaghetti', 'buckwheat', 'bulgur', 'lentils', 'ricenoodles', 'udon', 'flour', 'semolina', 'cocoa', 'pistachioflour', 'tapioca', 'ricefloursticky', 'riceflour', 'stirfry', 'puffpastry', 'bread', 'lavash', 'tortilla']);
export const prepOf = (k: string): Prep => PREP_OF[k] ?? (INGREDIENTS[k]?.unit === 'є' ? 'season' : DRY.has(k) ? 'season' : 'cut');
// Firm vegetables that are worth frying; leaves, cucumbers, tomatoes, avocado and fruit stay fresh.
const FRESH = new Set(['lettuce', 'spinach', 'cucumber', 'cherry', 'tomato', 'avocado', 'radish', 'feta', 'mozzarella', 'banana', 'mango', 'orange', 'pear', 'strawberry', 'raspberry', 'blueberry', 'microgreens', 'redonion', 'olives', 'beans', 'chickpeas', 'tuna', 'smokedtrout', 'turkeyham']);
export const canFry = (k: string) => prepOf(k) === 'cut' && !FRESH.has(k);
const solid = (list: string[]) => list.filter((k) => !['liquid', 'spoon', 'season'].includes(prepOf(k)));
const withName = (key: string) => WITH[key] ?? INGREDIENTS[key]?.name ?? key;
const joinAnd = (list: string[]) => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} і ${list[list.length - 1]}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const step = (title: string, min: number, txt: string, uses: string[], tip = ''): Step => ({ title, still: '', min, txt, uses, tip });

// One sentence per kind of preparation, only for the products that need it.
export function prepText(keys: string[]): string {
  const by = (p: Prep) => keys.filter((k) => prepOf(k) === p);
  const name = (k: string) => INGREDIENTS[k]?.name ?? k;
  const out: string[] = [];
  const cut = by('cut');
  if (cut.length) out.push(`Наріж ${joinAnd(cut.map(acc))} невеликими шматочками.`);
  const peel = by('peel');
  for (const k of peel) out.push(k === 'avocado' ? 'Авокадо розріж, вийми кісточку й наріж м’якоть.' : k === 'orange' ? 'Апельсин почисть і розбери на часточки.' : `${cap(acc(k))} почисть і наріж кубиками.`);
  const halve = by('halve');
  if (halve.length) out.push(`${cap(joinAnd(halve.map(acc)))} розріж навпіл.`);
  const grate = by('grate');
  if (grate.length) out.push(`${cap(joinAnd(grate.map(acc)))} натри на тертці.`);
  const crumble = by('crumble');
  if (crumble.length) out.push(`${cap(joinAnd(crumble.map(acc)))} покриши руками.`);
  const tear = by('tear');
  const leaves = tear.filter((k) => k !== 'mozzarella');
  if (leaves.length) out.push(`${cap(joinAnd(leaves.map(acc)))} промий, обсуш і порви руками.`);
  if (tear.includes('mozzarella')) out.push('Моцарелу порви руками.');
  const wash = by('wash');
  if (wash.length) out.push(`${cap(joinAnd(wash.map(acc)))} промий і обсуш.`);
  const drain = by('drain');
  if (drain.length) out.push(`${cap(joinAnd(drain.map(name)))}: злий рідину.`);
  const mince = by('mince');
  if (mince.length) out.push(`${cap(joinAnd(mince.map(acc)))} дрібно подрібни.`);
  const herb = by('herb');
  if (herb.length) out.push(`Зелень (${joinAnd(herb.map(name))}) дрібно посічи.`);
  return out.join(' ');
}
const liquids = (keys: string[]) => keys.filter((k) => prepOf(k) === 'liquid' || prepOf(k) === 'spoon');
// The "everything else" step of a hot dish: prepare, fry only what can be fried, pour liquids in at the end.
function restText(rest: string[]): string {
  const fry = rest.filter(canFry);
  const wet = rest.filter((k) => prepOf(k) === 'liquid');
  const spoon = rest.filter((k) => prepOf(k) === 'spoon');
  const parts = [prepText(rest)];
  if (fry.length) parts.push(`${cap(joinAnd(fry.map(acc)))} обсмаж на тій самій сковорідці 4–6 хвилин.`);
  if (wet.length) parts.push(`Влий ${joinAnd(wet.map(acc))} і прогрій 2–3 хвилини.`);
  if (spoon.length) parts.push(`${cap(joinAnd(spoon.map(acc)))} додай ложкою перед подачею.`);
  if (rest.some((k) => !canFry(k) && ['cut', 'tear', 'halve', 'peel', 'crumble', 'wash', 'drain'].includes(prepOf(k)))) parts.push('Решту додай свіжим.');
  return parts.filter(Boolean).join(' ');
}

export function buildDish(items: [string, number][], meal: string): Recipe {
  const keys = items.map(([k]) => k).filter((k) => INGREDIENTS[k]);
  const has = (k: string) => keys.includes(k);
  const amount = (k: string) => {
    const n = items.find(([x]) => x === k)?.[1] ?? 0;
    return fmtQty(n, INGREDIENTS[k]?.unit ?? 'г').trim();
  };
  const label = (k: string) => `${acc(k)}${amount(k) ? ` (${amount(k)})` : ''}`;
  const protein = keys.find((k) => PROTEIN[k]);
  const grain = keys.find((k) => GRAIN[k] && k !== protein);
  const potato = keys.find((k) => POTATO.includes(k));
  const bread = keys.find((k) => BREAD.includes(k));
  const sweet = keys.find((k) => SWEETBASE.includes(k));
  const fruits = keys.filter((k) => FRUIT.includes(k));
  const cheese = keys.filter((k) => CHEESE.includes(k));
  const egg = has('egg');
  const used = new Set([protein, grain, potato, bread, sweet].filter(Boolean) as string[]);
  const rest = keys.filter((k) => !used.has(k) && k !== 'egg' && INGREDIENTS[k].unit !== 'є');
  const steps: Step[] = [];
  let name: string;
  let cat = meal;

  if (has('oats')) {
    name = `Вівсянка${fruits.length ? ` з ${joinAnd(fruits.slice(0, 2).map(withName))}` : ''}`;
    const liquid = keys.find((k) => ['milk', 'kefir', 'yogurt'].includes(k));
    steps.push(step('Звари вівсянку', 7, `Залий ${label('oats')} ${liquid ? withName(liquid) : 'водою'} (на 1 частину пластівців 2–3 частини рідини), дрібка солі. Вари на слабкому вогні 5–7 хвилин, помішуючи.`, ['oats', ...(liquid ? [liquid] : [])]));
    if (fruits.length || rest.length) steps.push(step('Додай зверху', 2, `Виклади в миску, зверху ${joinAnd([...fruits, ...rest.filter((k) => !fruits.includes(k) && k !== liquid && k !== 'oats')].map(acc))}.`, [...fruits, ...rest]));
    cat = 'Сніданок';
  } else if (sweet && (fruits.length || has('granola') || has('honey')) && !protein) {
    name = `${sweet === 'cottage' ? 'Сирна' : 'Йогуртова'} миска з ${joinAnd([...fruits, ...keys.filter((k) => ['granola', 'walnut', 'honey'].includes(k))].slice(0, 2).map(withName))}`;
    steps.push(step('Збери миску', 5, [`Виклади ${label(sweet)} у миску.`, prepText(keys.filter((k) => k !== sweet)), `Розклади зверху ${joinAnd(keys.filter((k) => k !== sweet && k !== 'honey' && prepOf(k) !== 'season').map(acc)) || 'що є'}${keys.includes('honey') ? ' і полий медом' : ''}.`].filter(Boolean).join(' '), keys));
    cat = 'Сніданок';
  } else if (bread) {
    const top = keys.filter((k) => k !== bread);
    const kind = bread === 'bread' || bread === 'loaf' ? 'Тост' : bread === 'lavash' ? 'Рол у лаваші' : 'Тортилья';
    name = `${kind}${top.length ? ` з ${joinAnd(solid(top).slice(0, 2).map(withName))}` : ''}`;
    if (protein && PROTEIN[protein].min) steps.push(step('Приготуй начинку', PROTEIN[protein].min, `${cap(INGREDIENTS[protein].name)}: ${PROTEIN[protein].how}.`, [protein]));
    if (egg) steps.push(step('Яйце', 4, 'Засмаж яйце або звари пашот: 3 хвилини в киплячій воді з ложкою оцту.', ['egg']));
    steps.push(step(bread === 'bread' || bread === 'loaf' ? 'Підсмаж хліб' : 'Прогрій основу', 3, bread === 'bread' || bread === 'loaf' ? `Підсмаж ${label(bread)} на сухій сковорідці або в тостері до хрусту, 2–3 хвилини.` : `Прогрій ${INGREDIENTS[bread].name} на сухій сковорідці по 30 секунд з кожного боку.`, [bread]));
    const topPrep = prepText(top.filter((k) => k !== 'egg' && k !== protein && k !== 'avocado'));
    if (topPrep) steps.push(step('Підготуй начинку', 4, topPrep, top));
    steps.push(step('Збери', 3, `Виклади зверху ${joinAnd(top.filter((k) => k !== 'egg' && k !== protein).map(acc).concat(egg ? ['яйце'] : [], protein ? [acc(protein)] : []))}${has('avocado') ? '. Авокадо розімни виделкою з дрібкою солі й лимонним соком' : ''}.${bread !== 'bread' && bread !== 'loaf' ? ' Щільно загорни.' : ''}`, top));
  } else if (egg && !grain && !potato && !protein) {
    const veg = rest.filter((k) => !CHEESE.includes(k));
    name = `Омлет${veg.length || cheese.length ? ` з ${joinAnd(solid([...veg, ...cheese]).slice(0, 2).map(withName))}` : ''}`;
    const vegPrep = prepText(veg);
    if (vegPrep) steps.push(step('Підготуй овочі', 5, vegPrep, veg));
    steps.push(step('Збий яйця', 2, `Збий ${amount('egg').replace(' шт', '')} яйця виделкою з дрібкою солі й перцю${has('milk') ? ' і ложкою молока' : ''}.`, ['egg']));
    steps.push(step('Смаж', 6, `На сковорідці з краплею олії ${veg.length ? 'обсмаж овочі 2–3 хвилини, ' : ''}влий яйця${veg.some((k) => prepOf(k) === 'liquid') ? ` разом з ${veg.filter((k) => prepOf(k) === 'liquid').map((k) => withName(k)).join(' і ')}` : ''}, накрий кришкою й готуй на середньому вогні 4–5 хвилин${cheese.length ? `, наприкінці посип ${joinAnd(cheese.map(acc))}` : ''}.`, ['egg', ...veg, ...cheese], 'Готово, коли верх уже не рідкий.'));
  } else if (grain || potato) {
    const base = (grain ?? potato)!;
    const parts = [base, ...(protein ? [protein] : []), ...rest];
    name = protein ? `${cap(INGREDIENTS[protein].name)} з ${joinAnd([base, ...solid(rest).slice(0, 1)].map(withName))}` : `${cap(withName(base) === 'пастою' ? 'Паста' : INGREDIENTS[base].name)} з ${joinAnd(solid(rest).slice(0, 2).map(withName)) || 'овочами'}`;
    if (grain) steps.push(step('Звари основу', GRAIN[grain].min, `${cap(GRAIN[grain].how)}.`, [grain]));
    else steps.push(step('Запечи картоплю', 35, `Наріж ${label(potato!)} часточками, полий олією, посоли і запікай при 200 °C 30–35 хвилин.`, [potato!]));
    if (protein && PROTEIN[protein].min) steps.push(step('Приготуй ' + acc(protein), PROTEIN[protein].min, `${cap(PROTEIN[protein].how)}.`, [protein]));
    else if (protein) steps.push(step('Підготуй ' + acc(protein), 2, `${cap(PROTEIN[protein].how)}.`, [protein]));
    if (rest.length) steps.push(step(rest.some((k) => prepOf(k) === 'cut') ? 'Овочі' : 'Додай решту', 6, restText(rest), rest));
    steps.push(step('Подавай', 2, `Виклади ${acc(base)}${protein ? `, поруч ${acc(protein)}` : ''}${rest.length ? `${protein ? ' та' : ', зверху'} ${rest.some((k) => prepOf(k) === 'cut') ? 'овочі' : 'решту'}` : ''}. Посоли, поперчи, додай соус або зелень, якщо є.`, parts));
  } else if (protein) {
    name = `${cap(INGREDIENTS[protein].name)}${solid(rest).length ? ` з ${joinAnd(solid(rest).slice(0, 2).map(withName))}` : ' з овочами'}`;
    if (PROTEIN[protein].min) steps.push(step('Приготуй ' + acc(protein), PROTEIN[protein].min, `${cap(PROTEIN[protein].how)}.`, [protein]));
    if (rest.length) steps.push(step(rest.some((k) => prepOf(k) === 'cut') ? 'Овочі' : 'Додай решту', 6, restText(rest), rest));
    steps.push(step('Подавай', 2, 'Виклади разом, посоли, поперчи, полий олією або лимонним соком.', keys));
  } else {
    name = `Салат з ${joinAnd(solid(keys).slice(0, 3).map(withName))}`;
    const fresh = keys.filter((k) => INGREDIENTS[k].unit !== 'є');
    steps.push(step('Підготуй', 6, prepText(fresh) || `Виклади ${joinAnd(fresh.map(acc))} у миску.`, fresh));
    const wet = liquids(fresh);
    steps.push(step('Заправ', 2, `Склади все в миску. Посоли, поперчи${wet.length ? `, додай ${joinAnd(wet.map(acc))}` : ', полий олією й краплею лимонного соку'}, перемішай.`, keys));
  }

  const n = sumNutrition(items);
  const total = steps.reduce((a, s) => a + s.min, 0);
  return {
    id: `my-${Date.now().toString(36)}`,
    cat,
    name,
    img: '',
    desc: 'Своя страва з твоїх продуктів',
    total,
    prep: Math.min(10, total),
    cook: Math.max(0, total - 10),
    kcal: Math.round(n.kcal),
    serv: 1,
    diff: total > 30 ? 'Середньо' : 'Легко',
    p: Math.round(n.p),
    c: Math.round(n.c),
    f: Math.round(n.f),
    tags: ['своя страва'],
    ing: items.map(([k, q]) => [fmtQty(q, INGREDIENTS[k].unit).trim(), INGREDIENTS[k].name]),
    steps,
    needs: items,
    own: true,
  };
}
