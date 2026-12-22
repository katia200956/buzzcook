// A dish name short enough to sit in two lines under a small plate in the week plan.
// Whole words only, never cut with three dots; the full name is one tap away.
// Most names are shortened by rule; the ones the rule makes clumsy have their own short name here.
const OWN: Record<string, string> = {
  salat: 'Креветки й авокадо',
  lentilsoup: 'Сочевичний суп',
  salmonmango: 'Лосось і манго',
  eggplanttofu: 'Баклажани з тофу',
  shortribs: 'Ребра в карі',
  syrvanilla: 'Ванільні сирники',
  syrlemon: 'Лимонні сирники',
  udon: 'Удон з яловичиною',
  pita: 'Піта з куркою',
  pizzaphila: 'Піца Філадельфія',
  kotlety: 'Котлети з пюре',
  meatballsoup: 'Фрикадельки в супі',
  solyanka: 'Солянка',
  frenchmeat: 'М’ясо по-французьки',
  marinatedfish: 'Минтай під маринадом',
  herringpotato: 'Оселедець з картоплею',
  pastaside: 'Макарони',
  beansegg: 'Квасоля з яйцем',
  tacos: 'Тако з фаршем',
  sweetsourpork: 'Кисло-солодка свинина',
  eggtomato: 'Яйця з помідорами',
  mangorice: 'Манго з рисом',
  dal: 'Дал із сочевиці',
  crepecomplete: 'Креп з шинкою',
  vereshchaka: 'Верещака з реберцями',
  mushroomgravy: 'Картопля з підливою',
  fishchips: 'Риба з фрі',
  bratwurst: 'Ковбаски з капустою',
  lemongrasschicken: 'Курка лемонграс',
  pbtoast: 'Арахісовий тост',
  mussels: 'Мідії у вершках',
  spicedpunch: 'Глінтвейн без алкоголю',
  tokan: 'Токан з бринзою',
};

// Short words stay glued to the next one on screen (Text.tsx), so they are counted together.
const TAIL = new Set(['з', 'із', 'зі', 'і', 'й', 'та', 'у', 'в', 'на', 'по', 'до', 'під', 'для', 'без']);
const PER_LINE = 12;
function fits(ws: string[]) {
  const tok: string[] = [];
  for (let i = 0; i < ws.length; i++) {
    if (TAIL.has(ws[i].toLowerCase()) && i < ws.length - 1) tok.push(`${ws[i]} ${ws[++i]}`);
    else tok.push(ws[i]);
  }
  let lines = 1, len = 0;
  for (const x of tok) {
    if (len && len + 1 + x.length > PER_LINE) {
      lines++;
      len = x.length;
    } else len += (len ? 1 : 0) + x.length;
  }
  return lines <= 2 && tok.every((x) => x.length <= PER_LINE);
}

export function shortName(r: { id: string; name: string }) {
  if (OWN[r.id]) return OWN[r.id];
  // «Цзяоцзи: китайські пельмені» is «Цзяоцзи»; a note in brackets goes too.
  let w = r.name.split(':')[0].replace(/\s*\(.*?\)/g, '').trim().split(' ');
  // First the trailing «з чимось» parts go, one at a time; then leading describing words.
  while (!fits(w)) {
    const at = w.map((x, i) => (i > 0 && TAIL.has(x.toLowerCase()) ? i : -1)).filter((i) => i > 0).pop();
    if (!at) break;
    w = w.slice(0, at);
  }
  while (w.length > 1 && !fits(w)) w = w.slice(1);
  const s = w.join(' ').replace(/,$/, '');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// The week plan wants the shortest name that still says what the dish is: «Карбонара з беконом» is
// «Карбонара», «Полтавські галушки» is «Галушки» (2026-12-22). Words that say little alone (суп,
// салат, паста) keep what makes them that dish.
const PLAIN = new Set(['суп', 'салат', 'паста', 'піца', 'каша', 'котлети', 'котлета', 'пиріг', 'тост', 'тости', 'рис', 'курка', 'риба', 'картопля', 'млинці', 'макарони', 'локшина', 'печиво', 'кекс', 'хліб', 'яйця', 'боул', 'рол', 'крем-суп', 'сендвіч', 'бутерброди', 'соус', 'напій', 'чай', 'торт', 'рулет', 'філе', 'стегна', 'крильця', 'відбивні', 'м’ясо', 'свинина', 'яловичина', 'індичка', 'качка', 'овочі', 'капуста', 'квасоля', 'гречка', 'сочевиця', 'буряк', 'морква', 'кабачки', 'баклажани', 'перці', 'печериці', 'гриби', 'пюре', 'рагу', 'карі', 'смузі', 'миска', 'юшка', 'пиріжки', 'булочки', 'запіканка', 'лосось', 'тунець', 'форель', 'хек', 'скумбрія', 'минтай', 'оселедець', 'креветки', 'печінка', 'ковбаски', 'ребра', 'тефтелі', 'фрикадельки', 'сирники', 'панкейки', 'вареники', 'пельмені', 'оладки', 'деруни']);
const KEEP_ALONE = new Set(['сирники', 'панкейки', 'вареники', 'пельмені', 'оладки', 'деруни', 'тефтелі', 'лосось', 'тунець', 'форель', 'хек', 'скумбрія', 'минтай', 'оселедець', 'індичка', 'качка', 'печериці', 'запіканка', 'пиріжки']);
const ADJ = /(ий|ій|на|не|ні|ва|ве|ві|ська|ське|ські|цька|цьке|цькі|ча|че|чі|та|те|ті|ла|ле|лі|ша|ше|ші|ря|рі|ра|ре|да|де|ді|жа|же|жі|ка|ке|кі|ова|ове|ові|яна|яне|яні)$/;
const TINY: Record<string, string> = {
  solyanka: 'Солянка', kyivcutlet: 'Котлета по-київськи', kupetska: 'Гречка по-купецьки', koreancarrot: 'Морква по-корейськи', khachapuri: 'Хачапурі',
  tikkamasala: 'Тікка масала', chanamasala: 'Чана масала', zucchinicaviar: 'Кабачкова ікра', cucumbertomato: 'Огірки й помідори', mangorice: 'Манго з рисом',
  carrotrings: 'Морквяні гудзики', teriyaki: 'Курка теріякі', kungpao: 'Курка гунбао', adobo: 'Курка адобо', jerkchicken: 'Курка джерк',
  paodequeijo: 'Сирні кульки', cottagecream: 'Сирний крем', jansson: 'Янсонова спокуса', hotchocolate: 'Гарячий шоколад', buche: 'Різдвяне поліно',
  granatbraslet: 'Гранатовий браслет', goldenapple: 'Золоте яблуко', chocomousse: 'Шоколадний мус', ricepudding: 'Рисовий пудинг', bakedfeta: 'Запечена фета',
  springrolls: 'Рисові роли', mackerel: 'Скумбрія', wrap: 'Рол з куркою', padthai: 'Пад тай', tomyum: 'Том ям', krapao: 'Пад кра пао', phobo: 'Фо бо',
  banhmi: 'Бань мі', crepes: 'Креп Сюзет', tatin: 'Тарт татен', naan: 'Наан', eggtomato: 'Яйця', chickenfillet: 'Куряче філе', porkchops: 'Відбивні',
  shuba: 'Шуба', greenborshch: 'Зелений борщ', vushka: 'Борщ з вушками', mimoza: 'Мімоза', pizzacaesar: 'Піца Цезар', eggtoast: 'Тост з яйцем',
  kholodnyk: 'Холодник', syrnapaska: 'Сирна паска', overnightoats: 'Лінива вівсянка', lazyvarenyky: 'Ліниві вареники', lazygolubtsi: 'Ліниві голубці',
  meatballsoup: 'Суп з фрикадельками', tokan: 'Токан', herringpotato: 'Оселедець', pbtoast: 'Арахісовий тост', pizzaphila: 'Піца Філадельфія',
};
export function tinyName(r: { id: string; name: string }) {
  if (TINY[r.id]) return TINY[r.id];
  const base = r.name.split(':')[0].replace(/\s*\(.*?\)/g, '').replace(/[«»,]/g, '').trim().split(' ');
  const cut = base.findIndex((x, i) => i > 0 && TAIL.has(x.toLowerCase()));
  const head = cut > 0 ? base.slice(0, cut) : base;
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const last = head[head.length - 1].toLowerCase();
  if (head.length === 1) return PLAIN.has(last) && !KEEP_ALONE.has(last) ? shortName(r) : cap(head[0]);
  const lead = head.slice(0, -1).every((x) => ADJ.test(x.toLowerCase()));
  if (lead && (!PLAIN.has(last) || KEEP_ALONE.has(last))) return cap(head[head.length - 1]);
  if (lead && head.length === 2 && fits(head)) return cap(head.join(' '));
  return shortName(r);
}
