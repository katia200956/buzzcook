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
