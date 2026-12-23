import { offSeason } from '../data/season';
import { veganText } from '../data/diet';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { byId, dayKey, DAYS, DIARY_MEALS, isShown, PlanItem, Recipe, recipes, setCustom, sortPlan, weekKey } from '../data';
import { addsNutrition } from '../data/addons';
import { defaultPlan, KbjuWeek, makeKbjuWeek, targetFor } from '../data/kbju';
import { Filter, passes } from '../data/find';
import { dailyNorm, emptyProfile, Profile } from '../data/profile';
import { dislikedIn, Pick, rank } from '../data/recommend';
import { buyOf } from '../data/packs';
import { buildList, FridgeItem, guessKey, haveOf, INGREDIENTS, mealsAhead, needOf, ShopItem, slotId, takeOut } from '../data/pantry';
import type { Food } from '../data/foods';
import { applyPrices, outPrice, Place, portionCost } from '../data/prices';
import { makeWeek, Week } from '../data/weekplan';

export type ThemeMode = 'system' | 'light' | 'dark';
export type Provider = 'apple' | 'google' | 'email';
export type Extra = { key?: string; name: string; qty: number; unit: FridgeItem['unit'] };
export type Slot = { week: string; day: string; meal: string };
// One line of the calorie diary. Calories and macros are stored with the entry, so a past day
// keeps its numbers even if a recipe or product is changed later.
// One dinner cooked at home instead of eating out: what it cost and what it would have cost where
// the person usually eats (the field is still called delivery so older saves keep working).
export type Saving = { at: number; recipe: string; portions: number; home: number; delivery: number; place?: Place };

// A meal eaten in a place from the map: where, when, and in which meal of the day.
export type Visit = { place: string; name: string; at: number; day: string; meal: string; kcal: number; spent: number };

export type Entry = {
  id: string;
  meal: string; // one of DIARY_MEALS
  kind: 'recipe' | 'food';
  ref: string; // recipe id or food id
  name: string;
  amount: number; // portions for a recipe, grams for a food
  kcal: number;
  p: number;
  c: number;
  f: number;
};

type State = {
  saved: string[];
  ratings: Record<string, number>; // stars (1-5) the person gave a dish after cooking it
  done: Record<string, number>; // cooking steps finished per recipe
  current?: string; // recipe being cooked right now
  themeMode: ThemeMode;
  plans: Record<string, PlanItem[]>; // per week (keyed by its Monday); a missing day+meal is a skipped meal
  liked: string[];
  fridgeModel: 'classic' | 'french' | 'side'; // which fridge the fridge tab shows
  custom: Recipe[]; // dishes the person put together themselves
  extras: Record<string, Extra[]>; // per recipe: ingredients the person added to it themselves
  filters: Filter[]; // food filters picked on the home screen (sweet, savoury, meat, fish, no meat)
  premium: boolean; // calories and audio; a local flag until real payments exist
  user?: { provider: Provider; name: string };
  guest: boolean; // chose "пізніше" on the sign-in screen
  diary: Record<string, Entry[]>; // calorie diary per day, keyed yyyy-mm-dd (premium)
  goal: number; // daily calorie goal the user typed in
  claimed: Record<string, number>; // awards whose reward was taken, and when
  seenAwards: string[]; // earned awards already shown with their little celebration
  plusUntil?: number; // Buzzcook+ days won as rewards run until this time
  waterAt: Record<string, [number, number]>; // first and last glass of each day: a water day has to last
  water: Record<string, number>; // glasses of water (250 ml) drunk per day, keyed yyyy-mm-dd
  weights: Record<string, number>; // body weight in kg by day (yyyy-mm-dd), for the trend on the calorie page
  products: Record<string, Food>; // scanned or typed-in products, by id ("bc:<barcode>" or "my:<time>")
  fridge: FridgeItem[]; // what is at home
  shop: ShopItem[]; // the shopping list; a ticked item has gone into the fridge
  secOrder: string[]; // the person's own order of the store sections on the shopping list (empty = ours)
  budget: number; // weekly limit for the shopping list in UAH, 0 = none
  often: Record<string, number>; // names typed into the list by hand and how many times: «купую часто»
  shopNew: number; // products put on the list since the list was last looked at: the red dot on its tab
  cooked: Record<string, string[]>; // per week, the plan slots ("day|meal") already cooked
  visits: Visit[]; // meals eaten out, newest last
  menuFixes: Record<string, { name: string; price: number }[]>; // per place: dishes and prices learnt from the person's own bills
  route?: { place: string; name: string; at: number }; // the last place a route was opened to, for a quiet "did you eat there?"
  profile: Profile;
  onboarded: boolean; // went through (or skipped) the first-launch questions
  // What the person does, for recommendations: dishes cooked, dishes taken out of the plan, ingredients bought.
  cookLog: { id: string; at: number; photo?: boolean }[]; // photo: false = counted without a photo (no streak day)
  skipped: Record<string, number>;
  bought: Record<string, number>;
  savings: Saving[];
  myPrices: Record<string, number>; // ingredient prices the person typed in, per kg / litre / piece
  myOut: Record<string, number>; // what one portion of a dish costs them out, typed in
  remind: boolean; // all reminders: before each meal, the evening shopping one and the Sunday summary
  me: { nick: string; avatar?: string; title?: string; frame?: string; look?: string; pins?: string[] }; // the profile page: nickname and avatar photo (a data/file uri)
};

type Store = State & {
  ready: boolean;
  paywall: boolean;
  plan: PlanItem[]; // this week's plan, for the shopping list and "далі в плані"
  planOf: (week: string) => PlanItem[];
  toggleLiked: (id: string) => void;
  toggleSaved: (id: string) => void;
  rate: (id: string, stars: number) => void;
  setDone: (id: string, n: number) => void;
  setThemeMode: (m: ThemeMode) => void;
  setMeal: (slot: Slot, recipe: string | null) => void;
  setAdd: (slot: Slot, add: [string, number][]) => void; // what the person adds to a planned dish
  custom: Recipe[]; // dishes the person put together from their own products
  addCustom: (slot: Slot, dish: Recipe) => void;
  swapMeals: (a: Slot, b: Slot) => void;
  resetPlan: (week: string) => void;
  setPremium: (on: boolean) => void;
  showPaywall: (open: boolean) => void;
  signIn: (provider: Provider) => void;
  signOut: () => void;
  continueAsGuest: () => void;
  addEntry: (day: string, e: Omit<Entry, 'id'>) => void;
  addVisit: (v: Visit, entries: Omit<Entry, 'id'>[]) => void;
  setRoute: (r?: { place: string; name: string; at: number }) => void;
  learnMenu: (place: string, fixes: { name: string; price: number }[]) => void;
  moveMeal: (week: string, day: string, meal: string, toDay: string) => void;
  removeEntry: (day: string, id: string) => void;
  setGoal: (kcal: number) => void;
  setWater: (day: string, glasses: number) => void;
  setWeight: (day: string, kg: number) => void;
  saveProduct: (x: Food) => void;
  addFridge: (x: Omit<FridgeItem, 'id'>) => string;
  updateFridge: (id: string, patch: Partial<FridgeItem>) => void;
  removeFridge: (id: string) => void;
  setShelf: (items: FridgeItem[]) => void; // what stands on the shelves of the fridge picture (ids start with 'stage:')
  makeList: (weekOffset: 0 | 1) => void;
  toggleShop: (id: string) => void;
  addShop: (name: string) => void;
  addShared: (items: Omit<ShopItem, 'id' | 'done' | 'from' | 'doneAt'>[]) => void;
  noteShop: (id: string, note: string) => void;
  setSecOrder: (order: string[]) => void;
  setBudget: (uah: number) => void;
  ranOut: (fridgeId: string) => void; // a product is finished: it leaves the fridge and goes on the shopping list
  seenShop: () => void; // the list is on screen: its red dot goes away
  addRecipeToShop: (recipe: string, only?: string[]) => void; // what the dish needs minus what is at home and already on the list; `only` keeps just these product keys
  removeShop: (id: string) => void;
  restoreShop: (item: ShopItem, index: number) => void;
  cookedDish: (recipe: string, photo?: boolean) => void;
  setProfile: (patch: Partial<Profile>) => void;
  finishOnboarding: () => void;
  rank: (list: Recipe[]) => Pick[];
  addBought: (items: Omit<FridgeItem, 'id'>[]) => void;
  previewWeek: () => Week; // dinners for this week from the profile's budget, time and the fridge
  planWeek: () => Week; // the same, written into this week's plan with a fresh shopping list
  kbjuWeek: (week: string) => KbjuWeek; // a random week of three meals a day that fits the calorie and macro norm
  setRemind: (on: boolean) => void;
  savedSince: (from: number) => { saved: number; dinners: number };
  setMyPrice: (key: string, price?: number) => void; // undefined goes back to our price
  setMyOut: (recipe: string, price?: number) => void;
  resetMyPrices: (recipe: string, keys: string[]) => void;
  setMe: (patch: Partial<State['me']>) => void;
  claimAward: (id: string, plusDays?: number) => void;
  seeAwards: (ids: string[]) => void;
  setFilters: (filters: Filter[]) => void;
  setFridgeModel: (m: State['fridgeModel']) => void;
  setExtras: (recipe: string, list: Extra[]) => void;
};

const Ctx = createContext<Store | null>(null);
const KEY = 'buzzcook:v2';
const initial: State = { saved: [], ratings: {}, done: {}, themeMode: 'system', plans: {}, liked: [], premium: false, guest: false, diary: {}, goal: 2000, water: {}, waterAt: {}, claimed: {}, seenAwards: [], weights: {}, products: {}, fridge: [], shop: [], secOrder: [], budget: 0, often: {}, shopNew: 0, cooked: {}, visits: [], menuFixes: {}, profile: emptyProfile, onboarded: false, cookLog: [], skipped: {}, bought: {}, savings: [], myPrices: {}, myOut: {}, remind: false, me: { nick: '' }, filters: [], fridgeModel: 'classic', custom: [], extras: {} };

const names: Record<Provider, string> = { apple: 'Apple ID', google: 'Google', email: 'e-mail' };
const countBought = (bought: Record<string, number>, items: { key?: string }[]) => {
  const next = { ...bought };
  for (const x of items) if (x.key) next[x.key] = (next[x.key] ?? 0) + 1;
  return next;
};
// Sets or (with no price) removes one entry of a price table.
const without = (m: Record<string, number>, key: string, price?: number) => {
  const next = { ...m };
  if (price === undefined) delete next[key];
  else next[key] = price;
  return next;
};
const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const same = (p: PlanItem, s: Slot) => p.day === s.day && p.meal === s.meal;
// A week nobody has edited yet starts from the default plan.
const weekPlan = (s: State, week: string) => s.plans[week] ?? defaultPlan;

// Older saves kept one plan for "this week"; move it under this week's key and drop weeks
// that can no longer be shown (anything before last week).
function load(raw: any): State {
  const s = { ...initial, ...raw };
  if (raw.plan && !raw.plans) s.plans = { [weekKey(0)]: raw.plan };
  delete (s as any).plan;
  const oldest = weekKey(-1);
  s.custom = Array.isArray(raw.custom) ? raw.custom : [];
  setCustom(s.custom); // before the filter below, so the person's own dishes stay in the plan
  // Dishes in the old style are gone from the app: drop them from saved plans (a week left empty starts over).
  s.plans = Object.fromEntries(
    Object.entries(s.plans as Record<string, PlanItem[]>)
      .filter(([k]) => k >= oldest)
      .map(([k, plan]) => [k, plan.filter((p) => isShown(p.recipe))] as const)
      .filter(([, plan]) => plan.length),
  );
  s.cooked = Object.fromEntries(Object.entries(s.cooked).filter(([k]) => k >= oldest));
  delete (s as any).checked;
  s.profile = { ...emptyProfile, ...raw.profile };
  return s;
}

// Recounts the list from the plan and the fridge. Items typed in by hand stay; ticked ones are already at home.
function withList(s: State, offset: 0 | 1): State {
  const w0 = weekKey(0);
  const thisNeed = needOf(mealsAhead(weekPlan(s, w0), s.cooked[w0] ?? [], true));
  const have = (key: string) => haveOf(s.fridge, key);
  let list;
  if (offset === 0) list = buildList(thisNeed, have);
  else {
    // Next week gets what is left at home after this week's meals.
    const w1 = weekKey(1);
    const left = (key: string) => (INGREDIENTS[key].unit === 'є' ? have(key) : Math.max(0, have(key) - (thisNeed[key] ?? 0)));
    list = buildList(needOf(mealsAhead(weekPlan(s, w1), s.cooked[w1] ?? [], false)), left);
  }
  const mine = s.shop.filter((x) => (!x.key || x.from) && !x.done);
  // What was ticked this week stays on the list as bought (it is in the fridge, so it isn't counted again).
  const monday = new Date();
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const bought = s.shop.filter((x) => x.done && (x.doneAt ?? 0) >= monday.getTime());
  // A vegan cooks the vegan versions, so the list names the plant products they will actually buy.
  const vegan = s.profile.diets.includes('vegan');
  // A line that was already on the list keeps its id, so a recount doesn't redraw the whole list.
  const old = new Map(s.shop.filter((x) => x.key && !x.from && !x.done).map((x) => [x.key!, x]));
  return { ...s, shop: [...list.map((x) => ({ ...x, name: vegan ? veganText(x.name) : x.name, id: old.get(x.key!)?.id ?? newId(), note: old.get(x.key!)?.note, done: false })), ...mine, ...bought] };
}

const rankFor = (s: State, list: Recipe[]) =>
  rank(
    // The week is planned without holiday dishes whose holiday is far away.
    list.filter((r) => !offSeason(r)),
    {
      liked: s.liked,
      saved: s.saved,
      cookLog: s.cookLog,
      eaten: Object.values(s.diary).flatMap((d) => d.filter((e) => e.kind === 'recipe').map((e) => e.ref)),
      skipped: s.skipped,
      bought: s.bought,
      fridge: s.fridge,
      norm: dailyNorm(s.profile),
    },
    s.profile,
  );

// This week's dinners from today on.
const weekFor = (s: State) =>
  makeWeek(rankFor(s, recipes), { budget: s.profile.budget, maxTime: s.profile.maxTime, fridge: s.fridge, fromDay: (new Date().getDay() + 6) % 7 });

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [ready, setReady] = useState(false);
  const [paywall, setPaywall] = useState(false);
  const [opened] = useState(() => Date.now());

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((s) => s && setState(load(JSON.parse(s))))
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  // The price functions read where the person eats and their own prices from here, so every sum
  // on screen (recipe, week plan, savings) follows them. Same values every time: safe to repeat.
  applyPrices(state.profile.eatOut, state.myPrices, state.myOut);
  setCustom(state.custom);

  const store: Store = {
    ...state,
    ready,
    paywall,
    premium: state.premium || (state.plusUntil ?? 0) > opened, // paid, or days won as a reward
    plan: weekPlan(state, weekKey(0)),
    planOf: (week) => weekPlan(state, week),
    toggleLiked: (id) =>
      setState((s) => ({ ...s, liked: s.liked.includes(id) ? s.liked.filter((x) => x !== id) : [...s.liked, id] })),
    toggleSaved: (id) =>
      setState((s) => ({ ...s, saved: s.saved.includes(id) ? s.saved.filter((x) => x !== id) : [...s.saved, id] })),
    rate: (id, stars) => setState((s) => ({ ...s, ratings: { ...s.ratings, [id]: stars } })),
    setDone: (id, n) => setState((s) => ({ ...s, current: id, done: { ...s.done, [id]: Math.max(n, 0) } })),
    setThemeMode: (themeMode) => setState((s) => ({ ...s, themeMode })),
    setMeal: (slot, recipe) =>
      setState((s) => {
        const cur = weekPlan(s, slot.week);
        const old = cur.find((p) => same(p, slot))?.recipe;
        const rest = cur.filter((p) => !same(p, slot));
        const keep = cur.find((p) => same(p, slot) && p.recipe === recipe)?.add;
        const next = recipe ? [...rest, { day: slot.day, meal: slot.meal, recipe, ...(keep?.length ? { add: keep } : {}) }] : rest;
        // Taking a dish out of the plan is a quiet "not this one".
        const skipped = old && old !== recipe ? { ...s.skipped, [old]: (s.skipped[old] ?? 0) + 1 } : s.skipped;
        return { ...s, plans: { ...s.plans, [slot.week]: next }, skipped };
      }),
    setExtras: (recipe, list) => setState((s) => ({ ...s, extras: { ...s.extras, [recipe]: list } })),
    addCustom: (slot, dish) =>
      setState((s) => {
        const w = slot.week;
        const plan = [...weekPlan(s, w).filter((p) => !same(p, slot)), { day: slot.day, meal: slot.meal, recipe: dish.id }];
        setCustom([...s.custom, dish]);
        const next = { ...s, custom: [...s.custom, dish].slice(-200), plans: { ...s.plans, [w]: plan } };
        return w === weekKey(0) ? withList(next, 0) : w === weekKey(1) ? withList(next, 1) : next;
      }),
    setAdd: (slot, add) =>
      setState((s) => {
        const w = slot.week;
        const plan = weekPlan(s, w).map((p) => (same(p, slot) ? { ...p, add: add.filter(([, n]) => n > 0) } : p));
        const next = { ...s, plans: { ...s.plans, [w]: plan } };
        return w === weekKey(0) ? withList(next, 0) : w === weekKey(1) ? withList(next, 1) : next;
      }),
    // Swapping with an empty cell simply moves the dish there. Both slots are in the same week.
    swapMeals: (a, b) =>
      setState((s) => {
        const cur = weekPlan(s, a.week);
        const pa = cur.find((p) => same(p, a));
        const pb = cur.find((p) => same(p, b));
        const rest = cur.filter((p) => !same(p, a) && !same(p, b));
        if (pa) rest.push({ ...pa, day: b.day, meal: b.meal });
        if (pb) rest.push({ ...pb, day: a.day, meal: a.meal });
        return { ...s, plans: { ...s.plans, [a.week]: rest } };
      }),
    resetPlan: (week) =>
      setState((s) => {
        const { [week]: _, ...plans } = s.plans;
        return { ...s, plans };
      }),
    setPremium: (premium) => setState((s) => ({ ...s, premium })),
    // Taking an award's reward. Days of Buzzcook+ are added after the ones already won.
    claimAward: (id, plusDays) =>
      setState((s) => {
        if ((s.claimed ?? {})[id]) return s;
        const now = Date.now();
        return { ...s, claimed: { ...(s.claimed ?? {}), [id]: now }, plusUntil: plusDays ? Math.max(now, s.plusUntil ?? 0) + plusDays * 86400e3 : s.plusUntil };
      }),
    seeAwards: (ids) => setState((s) => ({ ...s, seenAwards: [...new Set([...(s.seenAwards ?? []), ...ids])] })),
    showPaywall: setPaywall,
    // Stub sign-in: no keys yet. Real auth plugs in here (expo-apple-authentication, Google via expo-auth-session).
    signIn: (provider) => setState((s) => ({ ...s, user: { provider, name: names[provider] }, guest: false })),
    signOut: () => setState((s) => ({ ...s, user: undefined, guest: false, premium: false })),
    continueAsGuest: () => setState((s) => ({ ...s, guest: true })),
    addEntry: (day, e) =>
      setState((s) => {
        const id = newId();
        return { ...s, diary: { ...s.diary, [day]: [...(s.diary[day] ?? []), { ...e, id }] } };
      }),
    // A meal out: its dishes go into the diary of that day and the visit is kept for badges.
    addVisit: (v, entries) =>
      setState((s) => ({
        ...s,
        visits: [...(s.visits ?? []), v].slice(-400),
        route: s.route?.place === v.place ? undefined : s.route,
        diary: entries.length ? { ...s.diary, [v.day]: [...(s.diary[v.day] ?? []), ...entries.map((e) => ({ ...e, id: newId() }))] } : s.diary,
      })),
    setRoute: (route) => setState((s) => ({ ...s, route })),
    // A bill showed a dish or a price the menu did not have: this person sees it on that place from now on.
    learnMenu: (place, fixes) =>
      setState((s) => {
        const old = (s.menuFixes ?? {})[place] ?? [];
        const next = [...old.filter((o) => !fixes.some((f) => f.name === o.name)), ...fixes].slice(-60);
        return { ...s, menuFixes: { ...(s.menuFixes ?? {}), [place]: next } };
      }),
    // The dish planned for a meal moves to the same meal of another day of that week (only if that slot is free).
    moveMeal: (week, day, meal, toDay) =>
      setState((s) => {
        const cur = weekPlan(s, week);
        const item = cur.find((p) => p.day === day && p.meal === meal);
        if (!item || cur.some((p) => p.day === toDay && p.meal === meal)) return s;
        return { ...s, plans: { ...s.plans, [week]: cur.map((p) => (p === item ? { ...p, day: toDay } : p)) } };
      }),
    removeEntry: (day, id) =>
      setState((s) => {
        const rest = (s.diary[day] ?? []).filter((x) => x.id !== id);
        const { [day]: _, ...diary } = s.diary;
        return { ...s, diary: rest.length ? { ...diary, [day]: rest } : diary };
      }),
    setGoal: (goal) => setState((s) => ({ ...s, goal })),
    setWater: (day, glasses) =>
      setState((s) => {
        const { [day]: _, ...water } = s.water ?? {};
        const at = (s.waterAt ?? {})[day];
        return { ...s, water: glasses > 0 ? { ...water, [day]: Math.min(30, glasses) } : water, waterAt: { ...(s.waterAt ?? {}), [day]: [at?.[0] ?? Date.now(), Date.now()] } };
      }),
    // A weigh-in also becomes the weight in the profile, so the day's norm follows it.
    setWeight: (day, kg) => setState((s) => ({ ...s, weights: { ...(s.weights ?? {}), [day]: kg }, profile: { ...s.profile, weight: kg } })),
    saveProduct: (x) => setState((s) => ({ ...s, products: { ...s.products, [x.id]: x } })),
    addFridge: (x) => {
      const id = newId();
      setState((s) => ({ ...s, fridge: [...s.fridge, { ...x, id }], bought: countBought(s.bought, [x]) }));
      return id;
    },
    updateFridge: (id, patch) => setState((s) => ({ ...s, fridge: s.fridge.map((f) => (f.id === id ? { ...f, ...patch } : f)) })),
    // The fridge picture keeps its own shelves; this mirrors them here so the shopping list and the
    // recipes count them as "at home". Nothing changes when the shelves are the same as before.
    setShelf: (items) =>
      setState((s) => {
        const old = s.fridge.filter((f) => f.id.startsWith('stage:'));
        const same = old.length === items.length && old.every((f, i) => f.id === items[i].id && f.qty === items[i].qty && f.expires === items[i].expires);
        return same ? s : { ...s, fridge: [...s.fridge.filter((f) => !f.id.startsWith('stage:')), ...items] };
      }),
    removeFridge: (id) => setState((s) => ({ ...s, fridge: s.fridge.filter((f) => f.id !== id) })),
    // Recounts the list from the plan and the fridge. Items typed in by hand stay; ticked ones are already at home.
    makeList: (offset) => setState((s) => withList(s, offset)),
    // A ticked item goes into the fridge; unticking takes it back out.
    toggleShop: (id) =>
      setState((s) => {
        const x = s.shop.find((i) => i.id === id);
        if (!x) return s;
        const shop = s.shop.map((i) => (i.id === id ? { ...i, done: !i.done, doneAt: i.done ? undefined : Date.now() } : i));
        const fid = `shop:${id}`;
        const fridge = x.done
          ? s.fridge.filter((f) => f.id !== fid)
          : [...s.fridge, { id: fid, key: x.key ?? guessKey(x.name), name: x.name, qty: x.unit === 'є' ? 1 : (buyOf(x)?.total ?? x.qty) || 1, unit: x.unit }];
        return { ...s, shop, fridge, bought: x.done ? s.bought : countBought(s.bought, [{ key: x.key ?? guessKey(x.name) }]) };
      }),
    addShop: (name) =>
      setState((s) => {
        const low = name.toLowerCase();
        return { ...s, often: { ...s.often, [low]: (s.often?.[low] ?? 0) + 1 }, shopNew: (s.shopNew || 0) + 1, shop: [...s.shop, { id: newId(), name, qty: 0, unit: 'є', sec: (INGREDIENTS[guessKey(name) ?? '']?.sec ?? 'інше'), done: false }] };
      }),
    // Products that came by a link from another person. They stay through recounts, like the ones added for a recipe.
    addShared: (items) =>
      setState((s) => {
        // What is on the list already without an amount (a staple, a typed name) isn't added twice.
        const have = new Set(s.shop.filter((x) => !x.done && x.unit === 'є').map((x) => x.key ?? x.name.toLowerCase()));
        const fresh = items.filter((x) => x.unit !== 'є' || !have.has(x.key ?? x.name.toLowerCase()));
        return { ...s, shop: [...s.shop, ...fresh.map((x) => ({ ...x, id: newId(), done: false, from: 'shared' }))] };
      }),
    setSecOrder: (order) => setState((s) => ({ ...s, secOrder: order })),
    setBudget: (uah) => setState((s) => ({ ...s, budget: Math.max(0, Math.round(uah) || 0) })),
    ranOut: (fridgeId) =>
      setState((s) => {
        const f = s.fridge.find((x) => x.id === fridgeId);
        if (!f) return s;
        const fridge = s.fridge.filter((x) => x.id !== fridgeId);
        const ing = f.key ? INGREDIENTS[f.key] : undefined;
        const onList = s.shop.some((x) => !x.done && (f.key ? x.key === f.key : x.name.toLowerCase() === f.name.toLowerCase()));
        if (onList) return { ...s, fridge };
        // One pack (or one piece) of it; `from` keeps it through recounts of the list.
        const unit = ing?.unit ?? 'є';
        const item: ShopItem = { id: newId(), key: ing ? f.key : undefined, name: ing?.name ?? f.name, qty: unit === 'є' ? 0 : unit === 'шт' ? 1 : 100, unit, sec: ing?.sec ?? 'інше', done: false, from: 'fridge' };
        return { ...s, fridge, shop: [...s.shop, item], shopNew: (s.shopNew || 0) + 1 };
      }),
    noteShop: (id, note) => setState((s) => ({ ...s, shop: s.shop.map((x) => (x.id === id ? { ...x, note: note.trim().slice(0, 60) || undefined } : x)) })),
    seenShop: () => setState((s) => (s.shopNew ? { ...s, shopNew: 0 } : s)),
    addRecipeToShop: (recipe, only) =>
      setState((s) => {
        const vegan = s.profile.diets.includes('vegan');
        const onList = (key: string) => s.shop.filter((x) => x.key === key && !x.done).reduce((a, x) => a + (x.qty || 0), 0);
        const lines = buildList(needOf([{ day: '', meal: '', recipe } as PlanItem]), (key) => haveOf(s.fridge, key) + onList(key));
        const fresh = lines.filter((x) => (!only || (!!x.key && only.includes(x.key))) && (x.unit !== 'є' || !s.shop.some((y) => y.key === x.key && !y.done)));
        return { ...s, shopNew: (s.shopNew || 0) + fresh.length, shop: [...s.shop, ...fresh.map((x) => ({ ...x, name: vegan ? veganText(x.name) : x.name, id: newId(), done: false, from: recipe }))] };
      }),
    removeShop: (id) => setState((s) => ({ ...s, shop: s.shop.filter((x) => x.id !== id) })),
    // "Скасувати" after a swipe: the item goes back where it was.
    restoreShop: (item, index) => setState((s) => (s.shop.some((x) => x.id === item.id) ? s : { ...s, shop: [...s.shop.slice(0, index), item, ...s.shop.slice(index)] })),
    // A finished dish uses its ingredients up and marks its next uncooked slot in this week's plan.
    // A dish that makes two portions also covers its next slot in the plan (tonight and tomorrow),
    // so both count as dinners not ordered.
    cookedDish: (recipe, photo = true) =>
      setState((s) => {
        const w = weekKey(0);
        const done = s.cooked[w] ?? [];
        const open = sortPlan(weekPlan(s, w)).filter((p) => p.recipe === recipe && !done.includes(slotId(p)));
        const serv = byId(recipe)?.serv ?? 1;
        const slots = open.slice(0, serv >= 2 ? 2 : 1);
        const portions = Math.max(1, slots.length);
        const saving: Saving = { at: Date.now(), recipe, portions, home: portionCost(recipe) * portions, delivery: outPrice(recipe) * portions, place: s.profile.eatOut };
        // Plan and calorie diary are one thing: a cooked dish goes into today's diary by itself, with
        // whatever was added to it in the plan. Nothing is entered twice.
        const r = byId(recipe);
        const day = dayKey(new Date());
        const had = s.diary[day] ?? [];
        const hour = new Date().getHours();
        const planned = slots[0]?.meal ?? (hour < 11 ? 'Сніданок' : hour < 16 ? 'Обід' : 'Вечеря');
        const meal = DIARY_MEALS.includes(planned) ? planned : 'Перекус';
        const plus = addsNutrition(slots[0]?.add ?? []);
        const r1 = (n: number) => Math.round(n * 10) / 10;
        const eaten: Entry[] = r && !had.some((e) => e.kind === 'recipe' && e.ref === recipe && e.meal === meal)
          ? [{ id: newId(), meal, kind: 'recipe', ref: recipe, name: r.name, amount: 1, kcal: Math.round(r.kcal + plus.kcal), p: r1(r.p + plus.p), c: r1(r.c + plus.c), f: r1(r.f + plus.f) }]
          : [];
        return {
          ...s,
          diary: eaten.length ? { ...s.diary, [day]: [...had, ...eaten] } : s.diary,
          fridge: takeOut(s.fridge, recipe, slots[0]?.add),
          cooked: slots.length ? { ...s.cooked, [w]: [...done, ...slots.map(slotId)] } : s.cooked,
          cookLog: [...s.cookLog, { id: recipe, at: Date.now(), photo }].slice(-400),
          savings: [...s.savings, saving].slice(-500),
        };
      }),
    // Body numbers set the diary's daily goal; the norm follows every change.
    setProfile: (patch) =>
      setState((s) => {
        const profile = { ...s.profile, ...patch };
        return { ...s, profile, goal: dailyNorm(profile) ?? s.goal };
      }),
    finishOnboarding: () => setState((s) => ({ ...s, onboarded: true })),
    rank: (list) => rankFor(state, list),
    // Products from a receipt: into the fridge, and anything on the shopping list is ticked off as bought.
    addBought: (items) =>
      setState((s) => {
        const keys = new Set(items.map((x) => x.key).filter(Boolean));
        return {
          ...s,
          fridge: [...s.fridge, ...items.map((x) => ({ ...x, id: newId() }))],
          shop: s.shop.map((i) => (!i.done && i.key && keys.has(i.key) ? { ...i, done: true } : i)),
          bought: countBought(s.bought, items),
        };
      }),
    previewWeek: () => weekFor(state),
    planWeek: () => {
      const week = weekFor(state);
      setState((s) => {
        // Days that have passed keep what was on them; from today on, the new dinners.
        const w = weekKey(0);
        const today = (new Date().getDay() + 6) % 7;
        const past = weekPlan(s, w).filter((p) => DAYS.indexOf(p.day) < today);
        return withList({ ...s, plans: { ...s.plans, [w]: [...past, ...week.plan] } }, 0);
      });
      return week;
    },
    kbjuWeek: (week) => {
      const kcal = dailyNorm(state.profile) ?? state.goal ?? 2000;
      const picked = recipes.filter((r) => passes(r, state.filters));
      // With too few dishes left after the filters, the week ignores them rather than repeating three dishes.
      const base = picked.length >= 6 ? picked : recipes;
      // Products the person said they don't eat stay out of the week, unless that leaves too little to choose from.
      const liked = base.filter((r) => !dislikedIn(r, state.profile));
      const list = liked.length >= 40 ? liked : base;
      // Personal: what this person likes, cooks and keeps at home pulls dishes up, the time limit
      // holds the week in. The weekly budget (all food for the week) counts only with Buzzcook+.
      const pref = Object.fromEntries(rankFor(state, list).map((x) => [x.r.id, x.score]));
      const result = makeKbjuWeek(targetFor(state.profile, kcal), {
        profile: state.profile,
        list,
        pref,
        dayBudget: state.premium && state.profile.budget ? state.profile.budget / 7 : undefined,
        maxTime: state.profile.maxTime || undefined,
      });
      setState((s) => {
        // The whole week is rebuilt, so every press shows a visibly new plan. Only meals already
        // cooked stay where they are (they happened); everything else gets new dishes.
        const done = new Set(s.cooked[week] ?? []);
        const kept = weekPlan(s, week).filter((p) => done.has(slotId(p)));
        const fresh = result.plan.filter((p) => !done.has(slotId(p)));
        const next = { ...s, plans: { ...s.plans, [week]: [...kept, ...fresh] } };
        return week === weekKey(0) ? withList(next, 0) : week === weekKey(1) ? withList(next, 1) : next;
      });
      return result;
    },
    setRemind: (remind) => setState((s) => ({ ...s, remind })),
    setMe: (patch) => setState((s) => ({ ...s, me: { ...s.me, ...patch } })),
    setFilters: (filters) => setState((s) => ({ ...s, filters })),
    setFridgeModel: (fridgeModel) => setState((s) => ({ ...s, fridgeModel })),
    savedSince: (from) => {
      const list = state.savings.filter((x) => x.at >= from);
      return { saved: list.reduce((a, x) => a + Math.max(0, x.delivery - x.home), 0), dinners: list.reduce((a, x) => a + x.portions, 0) };
    },
    setMyPrice: (key, price) => setState((s) => ({ ...s, myPrices: without(s.myPrices, key, price) })),
    setMyOut: (recipe, price) => setState((s) => ({ ...s, myOut: without(s.myOut, recipe, price) })),
    resetMyPrices: (recipe, keys) =>
      setState((s) => ({
        ...s,
        myOut: without(s.myOut, recipe),
        myPrices: Object.fromEntries(Object.entries(s.myPrices).filter(([key]) => !keys.includes(key))),
      })),
  };

  // Small parts that sit on the screen by the dozen (a heart, a dish tile) listen to one value each
  // through `usePick`, so a change elsewhere in the store does not redraw them.
  publish(store);
  useEffect(() => {
    watchers.forEach((f) => f());
  });

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export const useStore = () => useContext(Ctx)!;

let current = null as unknown as Store;
const publish = (s: Store) => void (current = s);
const watchers = new Set<() => void>();
const watch = (f: () => void) => {
  watchers.add(f);
  return () => void watchers.delete(f);
};
// One value out of the store: the part redraws only when that value changes. Return a plain value
// (a flag, a number, a string) or something kept in the state as it is, never a new object.
export function usePick<T>(pick: (s: Store) => T): T {
  return useSyncExternalStore(watch, () => pick(current), () => pick(current));
}
// The store as it is now, for handlers (a tap), never for what is drawn.
export const storeNow = () => current;
