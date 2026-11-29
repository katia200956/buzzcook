import { Recipe, Step } from '.';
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
};
const POTATO = ['potato', 'sweetpotato'];
const BREAD = ['bread', 'lavash', 'tortilla'];
const SWEETBASE = ['yogurt', 'cottage', 'kefir'];
const FRUIT = ['banana', 'raspberry', 'blueberry', 'strawberry', 'mango', 'pear', 'orange'];
const CHEESE = ['feta', 'parmesan', 'mozzarella', 'hardcheese', 'creamcheese'];

// "з куркою", "з рисом": the instrumental case for the names that go into a dish's title.
const WITH: Record<string, string> = {
  chickenbreast: 'куркою', chicken: 'куркою', chickenmince: 'курячим фаршем', turkey: 'індичкою', beef: 'яловичиною', salmon: 'лососем',
  trout: 'фореллю', hake: 'хеком', shrimp: 'креветками', tofu: 'тофу', tunasteak: 'тунцем', tuna: 'тунцем', smokedtrout: 'фореллю',
  turkeyham: 'шинкою', chickpeas: 'нутом', beans: 'квасолею', lentils: 'сочевицею', egg: 'яйцем', rice: 'рисом', buckwheat: 'гречкою',
  bulgur: 'булгуром', quinoa: 'кіноа', spaghetti: 'пастою', ricenoodles: 'рисовою локшиною', udon: 'удоном', potato: 'картоплею',
  sweetpotato: 'бататом', avocado: 'авокадо', tomato: 'помідорами', cherry: 'черрі', cucumber: 'огірком', bellpepper: 'перцем',
  broccoli: 'броколі', spinach: 'шпинатом', zucchini: 'цукіні', eggplant: 'баклажаном', carrot: 'морквою', mushrooms: 'грибами',
  cabbage: 'капустою', pumpkin: 'гарбузом', greenbeans: 'стручковою квасолею', lettuce: 'салатом', onion: 'цибулею', feta: 'фетою',
  parmesan: 'пармезаном', mozzarella: 'моцарелою', hardcheese: 'сиром', creamcheese: 'вершковим сиром', banana: 'бананом',
  raspberry: 'малиною', blueberry: 'чорницею', strawberry: 'полуницею', mango: 'манго', pear: 'грушею', orange: 'апельсином',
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
const withName = (key: string) => WITH[key] ?? INGREDIENTS[key]?.name ?? key;
const joinAnd = (list: string[]) => (list.length <= 1 ? list.join('') : `${list.slice(0, -1).join(', ')} і ${list[list.length - 1]}`);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const step = (title: string, min: number, txt: string, uses: string[], tip = ''): Step => ({ title, still: '', min, txt, uses, tip });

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
    steps.push(step('Збери миску', 5, `Виклади ${label(sweet)} у миску. Ягоди промий і обсуш, банан чи груші наріж кружальцями. Розклади зверху ${joinAnd(keys.filter((k) => k !== sweet).map(acc))}.`, keys));
    cat = 'Сніданок';
  } else if (bread) {
    const top = keys.filter((k) => k !== bread);
    const kind = bread === 'bread' ? 'Тост' : bread === 'lavash' ? 'Рол у лаваші' : 'Тортилья';
    name = `${kind}${top.length ? ` з ${joinAnd(top.slice(0, 2).map(withName))}` : ''}`;
    if (protein && PROTEIN[protein].min) steps.push(step('Приготуй начинку', PROTEIN[protein].min, `${cap(INGREDIENTS[protein].name)}: ${PROTEIN[protein].how}.`, [protein]));
    if (egg) steps.push(step('Яйце', 4, 'Засмаж яйце або звари пашот: 3 хвилини в киплячій воді з ложкою оцту.', ['egg']));
    steps.push(step(bread === 'bread' ? 'Підсмаж хліб' : 'Прогрій основу', 3, bread === 'bread' ? `Підсмаж ${label('bread')} на сухій сковорідці або в тостері до хрусту, 2–3 хвилини.` : `Прогрій ${INGREDIENTS[bread].name} на сухій сковорідці по 30 секунд з кожного боку.`, [bread]));
    steps.push(step('Збери', 3, `Виклади зверху ${joinAnd(top.filter((k) => k !== 'egg' && k !== protein).map(acc).concat(egg ? ['яйце'] : [], protein ? [acc(protein)] : []))}${has('avocado') ? '. Авокадо розімни виделкою з дрібкою солі й лимонним соком' : ''}.${bread !== 'bread' ? ' Щільно загорни.' : ''}`, top));
  } else if (egg && !grain && !potato && !protein) {
    const veg = rest.filter((k) => !CHEESE.includes(k));
    name = `Омлет${veg.length || cheese.length ? ` з ${joinAnd([...veg, ...cheese].slice(0, 2).map(withName))}` : ''}`;
    if (veg.length) steps.push(step('Підготуй овочі', 5, `Наріж ${joinAnd(veg.map(acc))} невеликими шматочками.`, veg));
    steps.push(step('Збий яйця', 2, `Збий ${amount('egg').replace(' шт', '')} яйця виделкою з дрібкою солі й перцю${has('milk') ? ' і ложкою молока' : ''}.`, ['egg']));
    steps.push(step('Смаж', 6, `На сковорідці з краплею олії ${veg.length ? 'обсмаж овочі 2–3 хвилини, ' : ''}влий яйця, накрий кришкою й готуй на середньому вогні 4–5 хвилин${cheese.length ? `, наприкінці посип ${joinAnd(cheese.map(acc))}` : ''}.`, ['egg', ...veg, ...cheese], 'Готово, коли верх уже не рідкий.'));
  } else if (grain || potato) {
    const base = (grain ?? potato)!;
    const parts = [base, ...(protein ? [protein] : []), ...rest];
    name = protein ? `${cap(INGREDIENTS[protein].name)} з ${joinAnd([base, ...rest.slice(0, 1)].map(withName))}` : `${cap(withName(base) === 'пастою' ? 'Паста' : INGREDIENTS[base].name)} з ${joinAnd(rest.slice(0, 2).map(withName)) || 'овочами'}`;
    if (grain) steps.push(step('Звари основу', GRAIN[grain].min, `${cap(GRAIN[grain].how)}.`, [grain]));
    else steps.push(step('Запечи картоплю', 35, `Наріж ${label(potato!)} часточками, полий олією, посоли і запікай при 200 °C 30–35 хвилин.`, [potato!]));
    if (protein && PROTEIN[protein].min) steps.push(step('Приготуй ' + INGREDIENTS[protein].name, PROTEIN[protein].min, `${cap(PROTEIN[protein].how)}.`, [protein]));
    else if (protein) steps.push(step('Підготуй ' + INGREDIENTS[protein].name, 2, `${cap(PROTEIN[protein].how)}.`, [protein]));
    if (rest.length) steps.push(step('Овочі', 6, `${joinAnd(rest.map((k) => INGREDIENTS[k].name)).replace(/^./, (c) => c.toUpperCase())}: наріж і ${rest.some((k) => ['lettuce', 'cucumber', 'cherry', 'tomato', 'avocado', 'feta'].includes(k)) ? 'додай свіжими або ' : ''}обсмаж на тій самій сковорідці 4–6 хвилин.`, rest));
    steps.push(step('Подавай', 2, `Виклади ${acc(base)}, поруч ${protein ? acc(protein) : 'овочі'}${rest.length && protein ? ' та овочі' : ''}. Посоли, поперчи, додай соус або зелень, якщо є.`, parts));
  } else if (protein) {
    name = `${cap(INGREDIENTS[protein].name)}${rest.length ? ` з ${joinAnd(rest.slice(0, 2).map(withName))}` : ' з овочами'}`;
    if (PROTEIN[protein].min) steps.push(step('Приготуй ' + INGREDIENTS[protein].name, PROTEIN[protein].min, `${cap(PROTEIN[protein].how)}.`, [protein]));
    if (rest.length) steps.push(step('Овочі', 6, `${cap(joinAnd(rest.map((k) => INGREDIENTS[k].name)))}: наріж; тверді обсмаж 4–6 хвилин, листя й огірки лиши свіжими.`, rest));
    steps.push(step('Подавай', 2, 'Виклади разом, посоли, поперчи, полий олією або лимонним соком.', keys));
  } else {
    name = `Салат з ${joinAnd(keys.filter((k) => INGREDIENTS[k].unit !== 'є').slice(0, 3).map(withName))}`;
    steps.push(step('Наріж', 6, `Наріж ${joinAnd(keys.map(acc))} невеликими шматочками.`, keys));
    steps.push(step('Заправ', 2, 'Посоли, поперчи, полий олією й краплею лимонного соку, перемішай.', keys));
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
