// «Моя колекція»: titles a person earns by really using the app, each with a reward.
// Everything is worked out from what the app already keeps. Nothing is handed out for a tap:
// dishes count at most three a day, the valuable rewards need dishes with a checked photo,
// visits need a bill, water needs a whole day rather than one press.
import { byId } from './index';

export type Reward =
  | { kind: 'hack'; n: number } // lifehack cards from hacks.ts, opened at once
  | { kind: 'daily'; days: number } // one new lifehack a day for so many days
  | { kind: 'recipe' } // a bonus recipe; the recipes themselves come later
  | { kind: 'frame'; color: string } // a ring around the avatar
  | { kind: 'freeze'; n: number } // spare streak days
  | { kind: 'plus'; days: number }; // days of Buzzcook+

export type Award = {
  id: string;
  group: string;
  title: string; // the funny title; it can be worn under the name
  task: string; // what has to be done
  now: number;
  goal: number;
  done: boolean;
  unit: [string, string, string];
  icon: string; // shown until the sticker picture is drawn
  color: string;
  points: number;
  reward: Reward;
  secret?: boolean; // hidden until earned
  season?: boolean; // can be earned only in its time of year; out of season it shows only if earned
};

export type Facts = {
  cookLog: { id: string; at: number; photo?: boolean }[];
  money: number;
  bestStreak: number;
  visits: { place: string; spent: number }[];
  menuFixes: Record<string, unknown[]>;
  fridge: unknown[];
  bought: Record<string, number>;
  cooked: Record<string, string[]>;
  water: Record<string, number>;
  waterAt: Record<string, [number, number]>;
  diary: Record<string, unknown[]>;
  weights: Record<string, number>;
  saved: string[];
  ratings: Record<string, number>;
  custom: unknown[];
  me: { nick: string; avatar?: string };
  now: number;
};

const DISH: Award['unit'] = ['страва', 'страви', 'страв'];
const PHOTO: Award['unit'] = ['фото', 'фото', 'фото'];
const DAY: Award['unit'] = ['день', 'дні', 'днів'];
const UAH: Award['unit'] = ['грн', 'грн', 'грн'];
const PLACE: Award['unit'] = ['заклад', 'заклади', 'закладів'];
const VISIT: Award['unit'] = ['візит', 'візити', 'візитів'];
const ITEM: Award['unit'] = ['продукт', 'продукти', 'продуктів'];
const KITCHEN: Award['unit'] = ['кухня', 'кухні', 'кухонь'];
const ONE: Award['unit'] = ['раз', 'рази', 'разів'];
const AWARD: Award['unit'] = ['нагорода', 'нагороди', 'нагород'];

const hack = (n = 2): Reward => ({ kind: 'hack', n });
const daily = (days: number): Reward => ({ kind: 'daily', days });
const RECIPE: Reward = { kind: 'recipe' };
const frame = (color: string): Reward => ({ kind: 'frame', color });
const freeze = (n: number): Reward => ({ kind: 'freeze', n });
const plus = (days: number): Reward => ({ kind: 'plus', days });

const dayKey = (at: number) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

// At most three dishes a day go into the count, so a hundred cannot be tapped through in an evening.
const capped = (log: { id: string; at: number }[]) => {
  const perDay = new Map<string, number>();
  return log.filter((x) => {
    const n = perDay.get(dayKey(x.at)) ?? 0;
    perDay.set(dayKey(x.at), n + 1);
    return n < 3;
  });
};

export function awards(f: Facts): Award[] {
  const all = capped(f.cookLog);
  const proven = capped(f.cookLog.filter((x) => x.photo === true));
  const tagsOf = (id: string) => byId(id)?.tags ?? [];
  // Different dishes with a tag: cooking the same omelette five times is one dish.
  const withTag = (...tags: string[]) => new Set(all.filter((x) => tagsOf(x.id).some((t) => tags.includes(t))).map((x) => x.id)).size;
  const different = new Set(all.map((x) => x.id)).size;
  const hard = new Set(all.filter((x) => byId(x.id)?.diff === 'Складно').map((x) => x.id)).size;
  const kitchens = new Set(all.flatMap((x) => tagsOf(x.id).filter((t) => t.endsWith(' кухня')))).size;
  const hour = (at: number) => new Date(at).getHours();
  const night = proven.filter((x) => hour(x.at) < 4).length;
  const early = proven.filter((x) => hour(x.at) >= 4 && hour(x.at) < 7).length;
  const weekend = new Set(proven.filter((x) => [0, 6].includes(new Date(x.at).getDay())).map((x) => dayKey(x.at))).size;

  const paid = f.visits.filter((v) => v.spent > 0);
  const byPlace = new Map<string, number>();
  for (const v of paid) byPlace.set(v.place, (byPlace.get(v.place) ?? 0) + 1);
  const places = byPlace.size;
  const regular = Math.max(0, ...byPlace.values());
  const menus = Object.values(f.menuFixes).filter((x) => x.length > 0).length;

  const boughtAll = Object.values(f.bought).reduce((a, n) => a + n, 0);
  const planBest = Math.max(0, ...Object.values(f.cooked).map((x) => x.length));
  const planAll = Object.values(f.cooked).reduce((a, x) => a + x.length, 0);
  // A water day: the norm of eight glasses, drunk over at least two hours.
  const waterDays = Object.entries(f.water).filter(([day, n]) => n >= 8 && (f.waterAt[day]?.[1] ?? 0) - (f.waterAt[day]?.[0] ?? 0) >= 2 * 3600e3).length;
  const diaryDays = Object.values(f.diary).filter((x) => x.length >= 2).length;
  const weighIns = Object.keys(f.weights).length;

  const list: Award[] = [];
  const a = (id: string, group: string, title: string, task: string, now: number, goal: number, unit: Award['unit'], icon: string, color: string, points: number, reward: Reward, secret?: boolean, season?: boolean) =>
    list.push({ id, group, title, task, now: Math.min(Math.floor(now), goal), goal, done: now >= goal, unit, icon, color, points, reward, secret, season });

  const COOK = 'Плита';
  a('dish1', COOK, 'Яєчня вже не згорить', 'Приготуй першу страву', all.length, 1, DISH, 'fork', '#FF9F45', 10, hack());
  a('dish5', COOK, 'Ложка в руці', 'Приготуй 5 страв', all.length, 5, DISH, 'pot', '#FFB86B', 20, daily(5));
  a('dish25', COOK, 'Шеф у капцях', 'Приготуй 25 страв', all.length, 25, DISH, 'chefHat', '#FFD166', 50, RECIPE);
  a('dish50', COOK, 'Гроза каструль', 'Приготуй 50 страв', all.length, 50, DISH, 'medal', '#FF8FA3', 80, frame('#FF8FA3'));
  a('dish100', COOK, 'Легенда плити', 'Приготуй 100 страв', all.length, 100, DISH, 'trophy', '#FFD166', 150, plus(7));
  a('diff10', COOK, 'Не їм одне й те саме', 'Приготуй 10 різних страв', different, 10, DISH, 'swap', '#9DB4FF', 30, hack());
  a('diff40', COOK, 'Меню на пів життя', 'Приготуй 40 різних страв', different, 40, DISH, 'book', '#9DB4FF', 80, RECIPE);
  a('hard3', COOK, 'Не боюсь складного', 'Приготуй 3 складні страви', hard, 3, DISH, 'bolt', '#C792EA', 50, hack());
  a('hard10', COOK, 'Гордон відпочиває', 'Приготуй 10 складних страв', hard, 10, DISH, 'crown', '#C792EA', 120, frame('#C792EA'));

  const PROOF = 'Фото';
  a('photo1', PROOF, 'Докази на стіл', 'Сфотографуй готову страву', proven.length, 1, PHOTO, 'camera', '#9DB4FF', 15, hack());
  a('photo10', PROOF, 'Фудфотограф', 'Сфотографуй 10 готових страв', proven.length, 10, PHOTO, 'star', '#9DB4FF', 50, freeze(1));
  a('photo50', PROOF, 'Обкладинка журналу', 'Сфотографуй 50 готових страв', proven.length, 50, PHOTO, 'camera', '#FFD166', 120, plus(3));

  const STREAK = 'Серія';
  a('streak3', STREAK, 'Розігрів', 'Готуй 3 дні поспіль', f.bestStreak, 3, DAY, 'flame', '#FF8A3D', 20, hack());
  a('streak7', STREAK, 'Плита не холоне', 'Готуй 7 днів поспіль', f.bestStreak, 7, DAY, 'flame', '#FF8A3D', 50, daily(7));
  a('streak14', STREAK, 'Два тижні без доставки', 'Готуй 14 днів поспіль', f.bestStreak, 14, DAY, 'bolt', '#FFD166', 80, RECIPE);
  a('streak30', STREAK, 'Залізна ложка', 'Готуй 30 днів поспіль', f.bestStreak, 30, DAY, 'crown', '#FFD166', 150, plus(7));
  a('weekend4', STREAK, 'Вихідні біля плити', 'Готуй у 4 різні вихідні дні', weekend, 4, DAY, 'home', '#FFB86B', 30, hack());

  const MONEY = 'Гаманець';
  a('save500', MONEY, 'Копійка до копійки', 'Зеконом 500 грн', f.money, 500, UAH, 'coins', '#4ADE80', 30, hack());
  a('save2000', MONEY, 'Гаманець дякує', 'Зеконом 2000 грн', f.money, 2000, UAH, 'piggy', '#4ADE80', 80, RECIPE);
  a('save5000', MONEY, 'Доставка плаче', 'Зеконом 5000 грн', f.money, 5000, UAH, 'piggy', '#4ADE80', 150, plus(7));

  const FRIDGE = 'Холодильник і покупки';
  a('fridge15', FRIDGE, 'Ревізор полиць', 'Тримай у холодильнику 15 продуктів', f.fridge.length, 15, ITEM, 'check', '#6CB6FF', 20, hack());
  a('fridge30', FRIDGE, 'Запаси на зиму', 'Тримай у холодильнику 30 продуктів', f.fridge.length, 30, ITEM, 'basket', '#6CB6FF', 40, frame('#6CB6FF'));
  a('buy20', FRIDGE, 'Без зайвого в кошику', 'Купи 20 продуктів за списком', boughtAll, 20, ITEM, 'cart', '#FFB86B', 30, hack());
  a('buy100', FRIDGE, 'Майстер списку', 'Купи 100 продуктів за списком', boughtAll, 100, ITEM, 'receipt', '#FFB86B', 80, RECIPE);

  const PLAN = 'План';
  a('plan7', PLAN, 'Тиждень за планом', 'Приготуй 7 страв із плану за один тиждень', planBest, 7, DISH, 'clock', '#9DB4FF', 60, freeze(1));
  a('plan30', PLAN, 'Все йде за планом', 'Приготуй 30 страв із плану', planAll, 30, DISH, 'wand', '#9DB4FF', 100, plus(3));

  const BODY = 'Калорії й вода';
  a('water3', BODY, 'Водохліб', 'Випий норму води 3 дні', waterDays, 3, DAY, 'drop', '#6CB6FF', 20, hack());
  a('water14', BODY, 'Людина-річка', 'Випий норму води 14 днів', waterDays, 14, DAY, 'drop', '#6CB6FF', 60, frame('#6CB6FF'));
  a('diary7', BODY, 'Чесний щоденник', 'Записуй їжу 7 днів', diaryDays, 7, DAY, 'pencil', '#FF9F45', 40, daily(7));
  a('diary30', BODY, 'Бухгалтер калорій', 'Записуй їжу 30 днів', diaryDays, 30, DAY, 'book', '#FF9F45', 100, RECIPE);
  a('weight4', BODY, 'Ваги не брешуть', 'Зважся 4 рази', weighIns, 4, ONE, 'scales', '#C792EA', 20, hack());

  const MAP = 'Карта';
  a('out3', MAP, 'Гурман на районі', 'Поїж у 3 різних закладах і додай чек', places, 3, PLACE, 'shop', '#6CB6FF', 30, daily(5));
  a('out10', MAP, 'Знаю всі столики', 'Поїж у 10 різних закладах і додай чек', places, 10, PLACE, 'shop', '#C792EA', 80, frame('#C792EA'));
  a('regular3', MAP, 'Мені як завжди', 'Поїж в одному закладі 3 рази', regular, 3, VISIT, 'heart', '#FF5A6E', 30, hack());
  a('menu1', MAP, 'Фотограф меню', 'Додай меню чи ціни одного закладу', menus, 1, PLACE, 'camera', '#FFD166', 30, freeze(1));
  a('menu5', MAP, 'Ревізор цін', 'Додай меню чи ціни 5 закладів', menus, 5, PLACE, 'receipt', '#FFD166', 100, plus(3));

  const WORLD = 'Смаки';
  a('ua5', WORLD, 'Борщова душа', 'Приготуй 5 українських страв', withTag('українська кухня'), 5, DISH, 'pot', '#FFD166', 40, hack());
  a('it4', WORLD, 'Італієць у душі', 'Приготуй 4 італійські страви', withTag('італійська кухня', 'паста', 'піца'), 4, DISH, 'cheese', '#FF7B54', 40, RECIPE);
  a('asia4', WORLD, 'Самурай вока', 'Приготуй 4 азійські страви', withTag('японська кухня', 'китайська кухня', 'тайська кухня', 'корейська кухня', 'в’єтнамська кухня', 'азійське'), 4, DISH, 'flame', '#FF5A6E', 40, RECIPE);
  a('world5', WORLD, 'Навколо світу', 'Приготуй страви 5 різних кухонь', kitchens, 5, KITCHEN, 'people', '#6CB6FF', 50, frame('#6CB6FF'));
  a('world12', WORLD, 'Паспорт у штампах', 'Приготуй страви 12 різних кухонь', kitchens, 12, KITCHEN, 'star', '#6CB6FF', 120, plus(3));
  a('soup5', WORLD, 'Суповий барон', 'Приготуй 5 різних супів', withTag('суп'), 5, DISH, 'pot', '#FF9F45', 40, hack());
  a('bake5', WORLD, 'Тісто слухається', 'Спечи 5 різних страв', withTag('випічка', 'тісто', 'хліб'), 5, DISH, 'bread', '#D4A373', 40, hack());
  a('sweet5', WORLD, 'Солодке життя', 'Приготуй 5 різних десертів', withTag('солодке', 'десерт'), 5, DISH, 'sweet', '#FF8FA3', 40, RECIPE);
  a('green5', WORLD, 'Трава теж їжа', 'Приготуй 5 веганських страв', withTag('веганське'), 5, DISH, 'vegan', '#4ADE80', 40, hack());
  a('fish4', WORLD, 'Морський вовк', 'Приготуй 4 рибні страви', withTag('риба', 'лосось', 'морепродукти', 'креветки'), 4, DISH, 'fish', '#6CB6FF', 40, hack());
  a('hot3', WORLD, 'Вогнедишний', 'Приготуй 3 гострі страви', withTag('гостре'), 3, DISH, 'pepper', '#FF5A6E', 30, hack());
  a('chicken8', WORLD, 'Курячий магнат', 'Приготуй 8 різних страв із куркою', withTag('курка'), 8, DISH, 'meat', '#FFB86B', 50, hack());
  a('morning8', WORLD, 'Сніданок чемпіона', 'Приготуй 8 різних сніданків', withTag('сніданок'), 8, DISH, 'bulb', '#FFD166', 50, hack());
  a('fast10', WORLD, 'Блискавка', 'Приготуй 10 різних швидких страв', withTag('швидко'), 10, DISH, 'bolt', '#FFD166', 50, freeze(1));
  a('game3', WORLD, 'Геймер із ложкою', 'Приготуй 3 страви з ігор', withTag('їжа з ігор'), 3, DISH, 'wand', '#C792EA', 40, frame('#C792EA'));
  a('feast3', WORLD, 'Святковий стіл', 'Приготуй 3 святкові страви', withTag('свято', 'різдво', 'великдень', 'новий рік', 'святкове'), 3, DISH, 'tree', '#4ADE80', 40, RECIPE);

  const MINE = 'Своє';
  a('face', MINE, 'Є обличчя', 'Додай фото й ім’я у профіль', (f.me.avatar ? 1 : 0) + (f.me.nick.trim() ? 1 : 0), 2, ONE, 'user', '#9DB4FF', 10, frame('#FFFFFF'));
  a('like10', MINE, 'Око шефа', 'Уподобай 10 рецептів', f.saved.length, 10, DISH, 'heart', '#FF8FA3', 15, hack());
  a('rate10', MINE, 'Суворий критик', 'Оціни 10 приготованих страв', Object.keys(f.ratings).length, 10, DISH, 'star', '#FFD166', 30, hack());
  a('own1', MINE, 'Сам собі шеф', 'Збери власну страву', f.custom.length, 1, DISH, 'pencil', '#FF9F45', 30, RECIPE);
  a('own5', MINE, 'Авторська кухня', 'Збери 5 власних страв', f.custom.length, 5, DISH, 'chefHat', '#FF9F45', 80, frame('#FF9F45'));

  const SECRET = 'Секретні';
  a('night', SECRET, 'Нічний дожор', 'Сфотографуй готову страву після півночі', night, 1, ONE, 'moon', '#9DB4FF', 40, frame('#3B4A8C'), true);
  a('night5', SECRET, 'Сова з ополоником', 'Сфотографуй готову страву після півночі 5 разів', night, 5, ONE, 'moon', '#9DB4FF', 80, RECIPE, true);
  a('early', SECRET, 'Рання пташка', 'Сфотографуй готову страву до сьомої ранку', early, 1, ONE, 'bell', '#FFD166', 40, frame('#FFD166'), true);

  // Seasonal: counted only for dishes cooked in that time of year, and shown only then (or once earned).
  const SEASON = 'Сезонні';
  const month = new Date(f.now).getMonth();
  const inMonths = (ms: number[], ...tags: string[]) => new Set(all.filter((x) => ms.includes(new Date(x.at).getMonth()) && tagsOf(x.id).some((t) => tags.includes(t))).map((x) => x.id)).size;
  const season = (ms: number[], id: string, title: string, task: string, n: number, goal: number, color: string, reward: Reward) => {
    if (ms.includes(month) || n >= goal) a(id, SEASON, title, task, n, goal, DISH, 'star', color, 60, reward, false, true);
  };
  season([11, 0], 'santa', 'Дід Мороз на кухні', 'Приготуй 3 святкові страви взимку', inMonths([11, 0], 'свято', 'різдво', 'новий рік', 'святкове', 'зима'), 3, '#FF5A6E', frame('#FF5A6E'));
  season([2, 3, 4], 'easter', 'Паска вдалась', 'Приготуй 2 великодні страви навесні', inMonths([2, 3, 4], 'великдень'), 2, '#FFD166', hack(3));
  season([8, 9, 10], 'pumpkin', 'Гарбузовий король', 'Приготуй 2 страви з гарбузом восени', inMonths([8, 9, 10], 'гарбуз'), 2, '#FF9F45', frame('#FF9F45'));

  // The collection itself.
  const got = list.filter((x) => x.done).length;
  a('ten', MINE, 'Колекціонер', 'Збери 10 нагород', got, 10, AWARD, 'medal', '#FFD166', 50, freeze(1));
  a('thirty', MINE, 'Музей на кухні', 'Збери 30 нагород', got, 30, AWARD, 'trophy', '#FFD166', 150, plus(7));
  return list;
}

// The cook's rank grows from the points of earned awards.
export const LEVELS: [number, string][] = [
  [0, 'Новачок'],
  [10, 'Помічник кухаря'],
  [50, 'Кухар'],
  [100, 'Су-шеф'],
  [200, 'Шеф'],
  [500, 'Шеф-легенда'],
];

// The rank counts cooked dishes only (the same count as the dish awards: at most three a day).
export function level(points: number) {
  let i = 0;
  while (i + 1 < LEVELS.length && points >= LEVELS[i + 1][0]) i++;
  const next = LEVELS[i + 1];
  return { n: i + 1, name: LEVELS[i][1], from: LEVELS[i][0], next: next?.[0], nextName: next?.[1] };
}

export const rewardLine = (r: Reward) =>
  r.kind === 'hack' ? `Лайфхаки: ${r.n}` : r.kind === 'daily' ? `Лайфхак щодня, ${r.days} днів` : r.kind === 'recipe' ? 'Бонусний рецепт' : r.kind === 'frame' ? 'Рамка для аватарки' : r.kind === 'freeze' ? (r.n === 1 ? 'Запасний день серії' : `Запасні дні серії: ${r.n}`) : `Buzzcook+ на ${r.days} ${r.days < 5 ? 'дні' : 'днів'}`;

// Spare streak days earned so far (they are spent by the streak itself, see streak.ts).
// How many lifehack cards the claimed awards have opened by now. A «daily» reward opens one on the
// day it is claimed and one more each following day.
export function hacksOpen(list: Award[], claimed: Record<string, number>, now: number) {
  let n = 0;
  for (const x of list) {
    const at = claimed[x.id];
    if (!x.done || !at) continue;
    if (x.reward.kind === 'hack') n += x.reward.n;
    if (x.reward.kind === 'daily') n += Math.min(x.reward.days, Math.floor((now - at) / 86400e3) + 1);
  }
  return n;
}

// The lifehack cards one award gives: each award owns a fixed run of cards, in the order of the list,
// so the same award always opens the same cards. A «daily» one opens them a day at a time.
export function hackRange(list: Award[], a: Award, claimedAt: number | undefined, now: number, total: number): number[] {
  let start = 0;
  for (const x of list) {
    const n = x.reward.kind === 'hack' ? x.reward.n : x.reward.kind === 'daily' ? x.reward.days : 0;
    if (x.id === a.id) {
      if (!n || !claimedAt) return [];
      const open = x.reward.kind === 'daily' ? Math.min(n, Math.floor((now - claimedAt) / 86400e3) + 1) : n;
      return Array.from({ length: open }, (_, i) => (start + i) % total);
    }
    start += n;
  }
  return [];
}

export const freezesOf = (list: Award[], claimed: Record<string, number>) => list.reduce((n, x) => n + (x.done && claimed[x.id] && x.reward.kind === 'freeze' ? x.reward.n : 0), 0);

// The line colour of a medal and of its title: white, gold, orange by difficulty, blue for secrets.
export const tier = (a: { secret?: boolean; points: number }): [string, string] =>
  a.secret ? ['#C9D4FF', '#7F8FE6'] : a.points >= 100 ? ['#FFC58A', '#FF8A3D'] : a.points >= 40 ? ['#FFE9A8', '#D9A441'] : ['#FFFFFF', '#C9CDD3'];

// A whole theme collected gives a title of its own. They are not listed anywhere beforehand.
const SETS: Record<string, string> = {
  Плита: 'Володар плити',
  Фото: 'Око епохи',
  Серія: 'Вічний вогонь',
  Гаманець: 'Скарбник',
  'Холодильник і покупки': 'Господар запасів',
  План: 'Стратег',
  'Калорії й вода': 'Майстер рівноваги',
  Карта: 'Мер району',
  Смаки: 'Громадянин світу',
  Секретні: 'Той, хто знає',
};

export type Title = { title: string; color: string };
export function titlesOf(list: Award[]): Title[] {
  const own = list.filter((a) => a.done).map((a) => ({ title: a.title, color: tier(a)[0] }));
  const sets = Object.entries(SETS)
    .filter(([g]) => list.some((a) => a.group === g) && list.filter((a) => a.group === g).every((a) => a.done))
    .map(([, title]) => ({ title, color: '#FF8A3D' }));
  return [...sets, ...own];
}

// Looks for the profile, opened by the cook's rank (the last one by any secret award).
export type Look = { id: string; name: string; level: number; accent: string; top: string };
export const LOOKS: Look[] = [
  { id: 'graphite', name: 'Графіт', level: 1, accent: '#F1F1F1', top: 'rgba(255,255,255,0.06)' },
  { id: 'steel', name: 'Сталь', level: 1, accent: '#B9CCE8', top: 'rgba(120,150,200,0.34)' },
  { id: 'gold', name: 'Золото', level: 4, accent: '#FFD98A', top: 'rgba(217,164,65,0.30)' },
  { id: 'copper', name: 'Мідь', level: 5, accent: '#FFB07A', top: 'rgba(224,118,42,0.32)' },
  { id: 'night', name: 'Північ', level: 0, accent: '#C9D4FF', top: 'rgba(90,105,210,0.34)' },
];
// Graphite and steel are there from the start; the other colours come with awards: gold with any
// gold medal, copper with any of the rarest, night with a secret one.
export const lookOpen = (l: Look, _levelN: number, list: Award[]) =>
  l.level === 1 || list.some((a) => a.done && (l.id === 'night' ? !!a.secret : l.id === 'copper' ? !a.secret && a.points >= 100 : !a.secret && a.points >= 40));
