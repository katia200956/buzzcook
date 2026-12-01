import raw from './recipes.json';
import { swipeRecipe } from './swipe';

export type Step = {
  title: string;
  still: string;
  min: number;
  txt: string;
  uses: string[];
  tip: string;
};

export type Recipe = {
  id: string;
  cat: string;
  name: string;
  img: string;
  desc: string;
  total: number;
  prep: number;
  cook: number;
  kcal: number;
  serv: number;
  diff: string;
  p: number;
  c: number;
  f: number;
  tags: string[];
  ing: [string, string][];
  steps?: Step[];
  tools?: string[];
  needs?: [string, number][]; // only for a dish the person put together themselves (custom.ts)
  own?: boolean;
};

// `add`: what the person adds to the dish for themselves (an egg on the toast), as [ingredient, amount].
export type PlanItem = { day: string; meal: string; recipe: string; add?: [string, number][] };

const images: Record<string, number> = {
  'assets/plan-salat.jpg': require('../../assets/food/plan-salat.jpg'),
  'assets/plan-omlet.jpg': require('../../assets/food/plan-omlet.jpg'),
  'assets/plan-soup.jpg': require('../../assets/food/plan-soup.jpg'),
  'assets/plan-pasta.jpg': require('../../assets/food/plan-pasta.jpg'),
  'assets/dish-tost.jpg': require('../../assets/food/dish-tost.jpg'),
  'assets/dish-yogurt.jpg': require('../../assets/food/dish-yogurt.jpg'),
  'assets/dish-teriyaki.jpg': require('../../assets/food/dish-teriyaki.jpg'),
  'assets/dish-bowl.jpg': require('../../assets/food/dish-bowl.jpg'),
  'assets/dish-nut.jpg': require('../../assets/food/dish-nut.jpg'),
  'assets/step-1.jpg': require('../../assets/food/step-1.jpg'),
  'assets/step-2.jpg': require('../../assets/food/step-2.jpg'),
  'assets/step-3.jpg': require('../../assets/food/step-3.jpg'),
  'assets/step-4.jpg': require('../../assets/food/step-4.jpg'),
  'assets/step-5.jpg': require('../../assets/food/step-5.jpg'),
  'assets/syrnyky-plate.webp': require('../../assets/syrnyky/plate.webp'),
  'assets/syrnyky-1.webp': require('../../assets/syrnyky/s1.webp'),
  'assets/syrnyky-2.webp': require('../../assets/syrnyky/s2.webp'),
  'assets/syrnyky-3.webp': require('../../assets/syrnyky/s3.webp'),
  'assets/syrnyky-4.webp': require('../../assets/syrnyky/s4.webp'),
};

export const img = (path: string) => images[path];

// Background-free cutouts for the cooking steps, so each step looks like it sits right on the screen.
const cutouts: Record<string, number[]> = {
  salat: [
    require('../../assets/steps/c2.png'),
    require('../../assets/steps/c4.png'),
    require('../../assets/steps/c6.png'),
    require('../../assets/steps/c8.png'),
    require('../../assets/steps/c9.png'),
  ],
  syrnyky: [
    require('../../assets/syrnyky/s1.webp'),
    require('../../assets/syrnyky/s2.webp'),
    require('../../assets/syrnyky/s3.webp'),
    require('../../assets/syrnyky/s4.webp'),
    require('../../assets/syrnyky/plate.webp'),
  ],
};

export const stepCutout = (id: string, i: number) => cutouts[id]?.[i];

// Dishes that have a background-free photo of the finished plate; the belt shows it as is.
const plateCutouts: Record<string, number> = {
  salat: require('../../assets/steps/c9.png'),
  syrnyky: require('../../assets/syrnyky/plate.webp'),
};

export const plateCutout = (id: string) => plateCutouts[id];

// Generated clips for each cooking step; each one starts where the previous one ended.
const clips: Record<string, number[]> = {
  salat: [
    require('../../assets/video/v1.mp4'),
    require('../../assets/video/v2.mp4'),
    require('../../assets/video/v3.mp4'),
    require('../../assets/video/v4.mp4'),
    require('../../assets/video/v5.mp4'),
  ],
};

export const stepClip = (id: string, i: number) => clips[id]?.[i];

// Photo steps: one background-free photo per step, all shot with the same plate, bowl and pan,
// plus a small code-drawn effect so the step feels alive without paying for video.
export type Fx = 'mash' | 'sprinkle' | 'settle' | 'sizzle' | 'drizzle';
export type PhotoStep = { src: number; aspect: number; fx: Fx };

const photoSteps: Record<string, PhotoStep[]> = {
  syrnyky: [
    { src: require('../../assets/syrnyky/s1.webp'), aspect: 900 / 676, fx: 'mash' },
    { src: require('../../assets/syrnyky/s2.webp'), aspect: 900 / 765, fx: 'sprinkle' },
    { src: require('../../assets/syrnyky/s3.webp'), aspect: 900 / 450, fx: 'settle' },
    { src: require('../../assets/syrnyky/s4.webp'), aspect: 900 / 755, fx: 'sizzle' },
    { src: require('../../assets/syrnyky/plate.webp'), aspect: 896 / 883, fx: 'drizzle' },
  ],
};

export const photoStep = (id: string, i: number) => photoSteps[id]?.[i];
// The finished dish for the recipe card: the last photo step, if the recipe has them.
export const heroPhoto = (id: string) => photoSteps[id]?.[photoSteps[id].length - 1];

// Kitchen tools per dish, shown on the recipe card ("інструменти" in the Figma card).
const tools: Record<string, string[]> = {
  salat: ['дошка', 'ніж', 'сковорода', 'миска'],
  syrnyky: ['миска', 'виделка', 'сито', 'сковорода', 'лопатка', 'кришка'],
  tost: ['тостер', 'каструля', 'виделка'],
  omlet: ['сковорода', 'віничок', 'миска'],
  yogurt: ['миска', 'ложка'],
  soup: ['каструля', 'блендер', 'деко'],
  teriyaki: ['сковорода', 'каструля', 'ніж'],
  bowl: ['деко', 'каструля', 'ніж'],
  pasta: ['каструля', 'сковорода'],
  nut: ['деко', 'ніж', 'миска'],
};

// Every recipe ever shipped, so old saves (diary, cook log) still find their dish.
export const allRecipes = (raw.recipes as unknown as Recipe[]).map((r) => ({ ...r, tools: tools[r.id] ?? [] }));
// What the app shows: only dishes in the new photo style (step-by-step photos you swipe through).
// Game-food recipes are put away for now (Петя, 2026-12-01): they stay in the data so old saves and
// links still open, but no list, shelf, filter or week plan offers them. Empty the set to bring them back.
const HIDDEN_TAGS = new Set(['їжа з ігор']);
export const recipes = allRecipes.filter((r) => !!swipeRecipe(r.id) && !r.tags.some((x) => HIDDEN_TAGS.has(x)));
// Dishes the person put together from their own products. The store pushes them in on every change.
let custom: Record<string, Recipe> = {};
export function setCustom(list: Recipe[]) {
  custom = Object.fromEntries(list.map((r) => [r.id, r]));
}
export const isShown = (id: string) => !!swipeRecipe(id) || !!custom[id];

// The week grid: rows are days, columns are meals. A day may skip a meal, which leaves its cell empty.
export const DAYS = ['Понеділок', 'Вівторок', 'Середа', 'Четвер', "П'ятниця", 'Субота', 'Неділя'];
export const MEALS = ['Сніданок', 'Обід', 'Вечеря'];
export const byId = (id: string): Recipe | undefined => allRecipes.find((r) => r.id === id) ?? custom[id];

// Plan entries in day order, then meal order.
export const sortPlan = (plan: PlanItem[]) =>
  [...plan].sort((a, b) => DAYS.indexOf(a.day) - DAYS.indexOf(b.day) || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal));

// Next meal in the plan after the given recipe, used on the "Смачного" screen.
export const nextInPlan = (plan: PlanItem[], id: string) => {
  const list = sortPlan(plan);
  const i = list.findIndex((p) => p.recipe === id);
  if (i < 0) return undefined;
  return list[(i + 1) % list.length];
};

// Weeks start on Monday. A week is keyed by its Monday as yyyy-mm-dd in local time.
// The plan screen shows last week, this week and next week only.
export const WEEK_RANGE = [-1, 0, 1] as const;

export const weekStart = (offset = 0, now = new Date()) => {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + offset * 7);
  return d;
};

const pad = (n: number) => String(n).padStart(2, '0');
export const weekKey = (offset = 0, now = new Date()) => {
  const d = weekStart(offset, now);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const weekDates = (offset = 0, now = new Date()) =>
  DAYS.map((_, i) => {
    const d = weekStart(offset, now);
    d.setDate(d.getDate() + i);
    return d;
  });

// The calorie diary keys a day as yyyy-mm-dd in local time, like the plan keys a week.
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Diary sections: the plan's three meals plus snacks.
export const DIARY_MEALS = [...MEALS, 'Перекус'];

export const MONTHS = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
export const shortDate = (d: Date) => `${d.getDate()}.${pad(d.getMonth() + 1)}`;
// "6–12 жовтня", or "29 вересня – 5 жовтня" when the week spans two months.
export const weekLabel = (offset = 0, now = new Date()) => {
  const ds = weekDates(offset, now);
  const a = ds[0];
  const b = ds[6];
  return a.getMonth() === b.getMonth()
    ? `${a.getDate()}–${b.getDate()} ${MONTHS[b.getMonth()]}`
    : `${a.getDate()} ${MONTHS[a.getMonth()]} – ${b.getDate()} ${MONTHS[b.getMonth()]}`;
};
