import { INGREDIENTS, Unit } from './pantry';

// Photos read by Claude through our Supabase function (supabase/functions/vision). The Anthropic key
// lives only in Supabase; the app sends the photo with the publishable key, like the products table.
const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
export const hasVision = url !== '' && key !== '';

export type ReceiptLine = { line: string; name: string; match: string; qty: number; unit: Exclude<Unit, 'є'>; food: boolean };
export type DishGuess = { food: boolean; name: string; grams: number; kcal: number; p: number; f: number; c: number; sure: 'low' | 'medium' | 'high'; note: string };

async function call<T>(body: object): Promise<T> {
  if (!hasVision) throw new Error('no Supabase keys in .env.local');
  const res = await fetch(`${url}/functions/v1/vision`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`vision ${res.status}`);
  return res.json();
}

export const readReceipt = (image: string) =>
  call<{ items: ReceiptLine[] }>({ kind: 'receipt', image, known: Object.values(INGREDIENTS).map((x) => x.name) }).then((r) => r.items ?? []);

export const readDish = (image: string) => call<DishGuess>({ kind: 'dish', image });

// Eating out: a rough estimate for dishes from a menu (no photo), and what a photo of the bill lists.
export type MealLine = { name: string; match: string; qty?: number; grams: number; kcal: number; p: number; f: number; c: number; price: number };
export const estimateMenu = (dishes: string[]) => call<{ items: MealLine[] }>({ kind: 'menu', known: dishes }).then((r) => r.items ?? []);
export const readBill = (image: string, menu: string[]) => call<{ items: MealLine[] }>({ kind: 'bill', image, known: menu }).then((r) => r.items ?? []);

// Is this photo really the dish just cooked? Only a yes counts the dish. Until the Supabase keys are
// set for the app (`hasVision`), nothing can be checked: the photo is taken on trust and `checked` is false.
export type DishCheck = { food: boolean; match: boolean; note: string; checked: boolean };
export async function verifyDish(image: string, dish: string): Promise<DishCheck> {
  if (!hasVision) return { food: true, match: true, note: '', checked: false };
  const r = await call<Omit<DishCheck, 'checked'>>({ kind: 'verify', image, dish });
  return { ...r, checked: true };
}
