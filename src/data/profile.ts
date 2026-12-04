import type { Place } from './prices';
// The person behind the plan: body numbers for the calorie norm, and what they can't or won't eat.
export type Sex = 'f' | 'm';
export type Activity = 'rest' | 'light' | 'mid' | 'high' | 'max';
export type Aim = 'lose' | 'keep' | 'gain';
export type Diet = 'veg' | 'vegan' | 'pesc' | 'nogluten' | 'nolactose';
export type Allergy = 'nuts' | 'seafood' | 'fish' | 'egg' | 'milk' | 'sesame' | 'alcohol';

export type Profile = {
  sex?: Sex;
  age?: number;
  height?: number; // cm
  weight?: number; // kg
  activity: Activity;
  aim: Aim;
  diets: Diet[];
  allergies: Allergy[];
  budget: number; // hryvnias a week for all food (used by the plan only with Buzzcook+)
  maxTime: number; // minutes a dish may take, 0 = no limit
  eatOut: Place; // where they eat when they don't cook: what the savings are counted against
  mealTimes: Record<string, number>; // when each meal is eaten, minutes after midnight, keyed by MEALS
  lead: number; // minutes before a meal its reminder comes: 60 or 90
  // From the first-launch slides (src/app/welcome.tsx). Saved only on the phone for now; nothing uses them yet.
  cuisines?: Cuisine[]; // kitchens they like
  dislikes?: Dislike[]; // products they don't like
  cuisinesOwn?: string[]; // typed in by the person when the list didn't have it
  dislikesOwn?: string[];
  allergiesOwn?: string[];
  goals?: Goal[]; // why they downloaded the app
  heard?: Heard; // where they heard about Buzzcook
  heardNick?: string; // the account that told them (Instagram, TikTok, YouTube)
};

export type Cuisine = 'ua' | 'it' | 'asia' | 'georgia' | 'mexico' | 'usa' | 'france' | 'middle';
export type Dislike = 'onion' | 'garlic' | 'mushroom' | 'liver' | 'fish' | 'cilantro' | 'olives' | 'spicy' | 'cottage' | 'eggplant';
export type Goal = 'cook' | 'easy' | 'save' | 'healthy' | 'lose' | 'gain' | 'keep';
export type Heard = 'instagram' | 'tiktok' | 'youtube' | 'telegram' | 'friends' | 'store' | 'other';

export const CUISINES: [Cuisine, string][] = [
  ['ua', 'українська'],
  ['it', 'італійська'],
  ['asia', 'азійська'],
  ['georgia', 'грузинська'],
  ['mexico', 'мексиканська'],
  ['usa', 'американська'],
  ['france', 'французька'],
  ['middle', 'близькосхідна'],
];

export const DISLIKES: [Dislike, string][] = [
  ['onion', 'цибуля'],
  ['garlic', 'часник'],
  ['mushroom', 'гриби'],
  ['liver', 'печінка'],
  ['fish', 'риба'],
  ['cilantro', 'кінза'],
  ['olives', 'оливки'],
  ['spicy', 'гостре'],
  ['cottage', 'сир кисломолочний'],
  ['eggplant', 'баклажани'],
];

// Lose and gain are the goals Buzzcook+ helps with: calories and macros counted for them.
export const GOALS: [Goal, string, string][] = [
  ['cook', 'навчитися готувати', 'смачніше і впевненіше, крок за кроком'],
  ['easy', 'менше думати про їжу', 'що готувати і що купити, вирішено за мене'],
  ['save', 'витрачати менше', 'готувати вдома замість доставки'],
  ['healthy', 'їсти корисніше', 'більше домашньої їжі, менше випадкової'],
  ['lose', 'схуднути', 'страви і порції під мою норму'],
  ['gain', 'набрати масу', 'більше білка і калорій щодня'],
  ['keep', 'лишатися у своїй формі', 'нічого не міняти, просто тримати свою вагу і форму'],
];

export const HEARD: [Heard, string][] = [
  ['instagram', 'Instagram'],
  ['tiktok', 'TikTok'],
  ['youtube', 'YouTube'],
  ['telegram', 'Telegram'],
  ['friends', 'друзі порадили'],
  ['store', 'App Store / Google Play'],
  ['other', 'інше'],
];
// Where a nickname makes sense: we ask which account it was.
export const HEARD_NICK: Heard[] = ['instagram', 'tiktok', 'youtube'];

export const DEFAULT_MEAL_TIMES: Record<string, number> = { Сніданок: 8 * 60, Обід: 13 * 60, Вечеря: 19 * 60 };
export const LEADS: [number, string][] = [
  [60, 'за годину'],
  [90, 'за півтори'],
];
export const hhmm = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

export const emptyProfile: Profile = { activity: 'light', aim: 'keep', diets: [], allergies: [], budget: 1500, maxTime: 40, eatOut: 'delivery', mealTimes: DEFAULT_MEAL_TIMES, lead: 60 };

export const ACTIVITY: [Activity, string, string, number][] = [
  ['rest', 'мало руху', 'сидяча робота, без спорту', 1.2],
  ['light', 'легка', 'спорт 1–3 рази на тиждень', 1.375],
  ['mid', 'середня', 'спорт 3–5 разів на тиждень', 1.55],
  ['high', 'висока', 'спорт 6–7 разів на тиждень', 1.725],
  ['max', 'дуже висока', 'фізична робота або 2 тренування на день', 1.9],
];

export const AIMS: [Aim, string, number][] = [
  ['lose', 'схуднути', 0.85],
  ['keep', 'тримати вагу', 1],
  ['gain', 'набрати', 1.1],
];

export const DIETS: [Diet, string][] = [
  ['veg', 'вегетаріанська'],
  ['vegan', 'веганська'],
  ['pesc', 'пескетаріанська'],
  ['nogluten', 'без глютену'],
  ['nolactose', 'без лактози'],
];

export const ALLERGIES: [Allergy, string][] = [
  ['nuts', 'горіхи'],
  ['seafood', 'морепродукти'],
  ['fish', 'риба'],
  ['egg', 'яйця'],
  ['milk', 'молоко'],
  ['sesame', 'кунжут'],
  ['alcohol', 'алкоголь'],
];

export const hasBody = (p: Profile) => !!(p.sex && p.age && p.height && p.weight);

// Mifflin–St Jeor resting energy, times activity, times the aim; rounded to 10 kcal.
// Undefined until the four body numbers are in.
export function dailyNorm(p: Profile) {
  if (!hasBody(p)) return undefined;
  const bmr = 10 * p.weight! + 6.25 * p.height! - 5 * p.age! + (p.sex === 'm' ? 5 : -161);
  const act = ACTIVITY.find(([a]) => a === p.activity)?.[3] ?? 1.375;
  const aim = AIMS.find(([a]) => a === p.aim)?.[2] ?? 1;
  return Math.round((bmr * act * aim) / 10) * 10;
}

// Rough split of the norm: protein 1.6 g per kg when losing, 1.4 otherwise; fat 30% of energy; the rest carbs.
export function macroNorm(p: Profile, kcal: number) {
  const protein = Math.round((p.aim === 'lose' ? 1.6 : 1.4) * (p.weight ?? 60));
  const fat = Math.round((kcal * 0.3) / 9);
  const carbs = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  return { p: protein, f: fat, c: carbs };
}
