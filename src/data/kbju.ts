import { DAYS, MEALS, PlanItem, Recipe, recipes } from '.';
import { macroNorm, Profile } from './profile';
import { allowed } from './recommend';
import { dishCost } from './prices';

// A random week built around the day's calories and macros (КБЖУ): every day gets a breakfast,
// a lunch and a dinner whose sum lands close to the norm, and the same dish rarely repeats.
// Desserts and baking stay out of the plan; they live on the home screen.
const DESSERTS = new Set(['cookies', 'mochi', 'chococheese', 'tatin', 'poppybuns']);

const NOT_DAILY = new Set(['десерт', 'свято', 'випічка', 'солодке', 'великдень', 'різдво']);
const notDaily = (r: Recipe) => r.cat === 'Десерт' || (r.cat !== 'Сніданок' && r.tags.some((t) => NOT_DAILY.has(t))) || r.tags.some((t) => t === 'свято' || t === 'великдень' || t === 'різдво');
// Everyday food people here grew up with or cook without thinking.
const FAMILIAR = new Set(['українська кухня', 'класика', 'бюджетно']);
const isFamiliar = (r: Recipe) => r.tags.some((t) => FAMILIAR.has(t));

export type Target = { kcal: number; p: number; c: number; f: number };
export type DayTotal = Target & { day: string };
export type KbjuWeek = { plan: PlanItem[]; days: DayTotal[]; target: Target };

export const targetFor = (p: Profile, kcal: number): Target => ({ kcal, ...macroNorm(p, kcal) });

// Small seeded random, so the same seed gives the same week (the default plan) and a new seed a new one.
function rnd(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// `pref`: how much this person likes each dish (recommend.ts: liked, saved, cooked, eaten, bought, at home,
// minus what they took out of plans). `dayBudget`: what a day of food may cost; `maxTime`: minutes per dish.
export function makeKbjuWeek(
  target: Target,
  o: { profile?: Profile; seed?: number; list?: Recipe[]; pref?: Record<string, number>; dayBudget?: number; maxTime?: number; familiar?: boolean } = {},
): KbjuWeek {
  const rand = rnd(o.seed ?? Date.now());
  // Desserts, baking and festive dishes are not everyday meals: they stay on the home screen.
  const fits = (o.list ?? recipes).filter((r) => !DESSERTS.has(r.id) && !notDaily(r) && (!o.profile || allowed(r, o.profile)));
  // Too slow dishes go, unless that leaves too few to build a week from.
  const quick = o.maxTime ? fits.filter((r) => r.total <= o.maxTime!) : fits;
  const ok = quick.filter((r) => r.cat === 'Сніданок').length >= 2 && quick.filter((r) => r.cat !== 'Сніданок').length >= 4 ? quick : fits;
  const portion = (r: Recipe) => dishCost(r.id) / Math.max(1, r.serv);
  // Breakfast has to be quick: at most 20 minutes (30 if the filters leave too few).
  const anyBreakfast = ok.filter((r) => r.cat === 'Сніданок');
  const fast = (max: number) => anyBreakfast.filter((r) => r.total <= max);
  const allBreakfasts = fast(20).length >= 5 ? fast(20) : fast(30).length >= 3 ? fast(30) : anyBreakfast;
  const anyMain = ok.filter((r) => r.cat === 'Обід' || r.cat === 'Вечеря');
  const homeMains = anyMain.filter((r) => isFamiliar(r));
  const allMains = o.familiar && homeMains.length >= 14 ? homeMains : anyMain;
  // How much this person would want a dish: their own signals, plus a nudge to familiar home food.
  const want = (r: Recipe) => (o.pref?.[r.id] ?? 0) + (isFamiliar(r) ? (o.familiar ? 3 : o.profile?.cuisines?.length ? 0.8 : 2) : 0);
  // Every day draws a fresh random pool from ALL the dishes (liked ones a bit more often), then
  // finds the best fit inside it. Trying every breakfast × lunch × dinner of 300+ dishes took
  // seconds and froze the buttons; a pool keeps it instant and still reaches every recipe.
  const pool = (list: Recipe[], n: number) =>
    list
      .map((r) => ({ r, w: rand() + want(r) * 0.25 - (uses[r.id] ?? 0) * 0.5 }))
      .sort((a, b) => b.w - a.w)
      .slice(0, n)
      .map((x) => x.r);
  const breakfasts = allBreakfasts;
  const mains = allMains;
  const plan: PlanItem[] = [];
  const days: DayTotal[] = [];
  const uses: Record<string, number> = {};
  if (!breakfasts.length || mains.length < 2) return { plan, days, target };

  const off = (v: number, want: number) => Math.abs(v - want) / Math.max(1, want);
  let prev: string[] = [];
  for (const day of DAYS) {
    const options: { meals: Recipe[]; score: number }[] = [];
    // No dish twice in one week (Петя, 2026-12-21), as long as there are enough others to choose from.
    const fresh = (list: Recipe[], min: number) => {
      const f = list.filter((r) => !uses[r.id]);
      return f.length >= min ? f : list;
    };
    const dayMains = pool(fresh(mains, 2), 40);
    for (const b of pool(fresh(breakfasts, 1), 16))
      for (const l of dayMains)
        for (const d of dayMains) {
          if (l.id === d.id) continue;
          const meals = [b, l, d];
          const sum = meals.reduce((a, r) => ({ kcal: a.kcal + r.kcal, p: a.p + r.p, c: a.c + r.c, f: a.f + r.f }), { kcal: 0, p: 0, c: 0, f: 0 });
          // Calories matter most, then protein; carbs and fat follow.
          let score = off(sum.kcal, target.kcal) * 8 + off(sum.p, target.p) * 1.5 + off(sum.c, target.c) + off(sum.f, target.f);
          for (const r of meals) score += (uses[r.id] ?? 0) * 1.2 + (prev.includes(r.id) ? 0.4 : 0) - want(r) * 0.12;
          if (o.dayBudget) {
            const cost = meals.reduce((a, r) => a + portion(r), 0);
            if (cost > o.dayBudget) score += ((cost - o.dayBudget) / o.dayBudget) * 2;
          }
          options.push({ meals, score });
        }
    options.sort((a, b) => a.score - b.score);
    // Any of the few best fits, so pressing the button again gives another week.
    const pick = options[Math.floor(rand() * Math.min(4, options.length))];
    pick.meals.forEach((r, i) => {
      plan.push({ day, meal: MEALS[i], recipe: r.id });
      uses[r.id] = (uses[r.id] ?? 0) + 1;
    });
    prev = pick.meals.map((r) => r.id);
    days.push({
      day,
      kcal: pick.meals.reduce((a, r) => a + r.kcal, 0),
      p: pick.meals.reduce((a, r) => a + r.p, 0),
      c: pick.meals.reduce((a, r) => a + r.c, 0),
      f: pick.meals.reduce((a, r) => a + r.f, 0),
    });
  }
  return { plan, days, target };
}

// The week everyone starts with, until they build their own: 2000 kcal, always the same dishes.
// Familiar dishes first, so a new person sees borshch and buckwheat, not something exotic; and at most
// an hour per dish (2026-12-05 review: 2-hour dumplings on a Tuesday put people off).
export const defaultPlan = makeKbjuWeek({ kcal: 2000, p: 90, c: 250, f: 67 }, { seed: 7, familiar: true, maxTime: 60 }).plan;
