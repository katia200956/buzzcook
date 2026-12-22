import type { Food } from './foods';

// Buzzcook's own shared product list in Supabase (table from supabase/products.sql).
// Talks to the Supabase REST API directly, no extra library. The publishable key is meant to sit
// in the app; the table's row-level security only lets the app read and add, never edit or delete.
const url = (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
export const hasShared = url !== '' && key !== '';
export const SHARED_URL = url;
export const SHARED_KEY = key;

const headers = { apikey: key, 'Content-Type': 'application/json' };
type Row = { barcode: string; name: string; kcal: number; protein: number; fat: number; carbs: number; portion: number };

// A product someone already added, or null. Throws on network trouble.
export async function lookupShared(code: string): Promise<Food | null> {
  if (!hasShared) return null;
  const res = await fetch(`${url}/rest/v1/products?barcode=eq.${encodeURIComponent(code)}&select=*`, { headers });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
  const [r] = (await res.json()) as Row[];
  if (!r) return null;
  return { id: `bc:${code}`, name: r.name, cat: 'спільна база buzzcook', kcal: Number(r.kcal), p: Number(r.protein), f: Number(r.fat), c: Number(r.carbs), portion: Number(r.portion) };
}

// Adds a typed-in product. If the barcode is already there, the existing one is kept.
export async function addShared(code: string, x: Food): Promise<void> {
  if (!hasShared) throw new Error('no Supabase keys in .env.local');
  const row: Row = { barcode: code, name: x.name, kcal: x.kcal, protein: x.p, fat: x.f, carbs: x.c, portion: x.portion };
  const res = await fetch(`${url}/rest/v1/products?on_conflict=barcode`, {
    method: 'POST',
    headers: { ...headers, Prefer: 'resolution=ignore-duplicates,return=minimal' },
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}`);
}

// How many people keep a recipe in "Уподобане" (table and function from supabase/likes.sql).
// null = no answer (no keys, no table yet, no network): the heart then shows no number at all.
export async function likesOf(recipe: string): Promise<number | null> {
  if (!hasShared) return null;
  try {
    const res = await fetch(`${url}/rest/v1/recipe_likes?recipe=eq.${encodeURIComponent(recipe)}&select=n`, { headers });
    if (!res.ok) return null;
    const [r] = (await res.json()) as { n: number }[];
    return r ? Number(r.n) : 0;
  } catch {
    return null;
  }
}

// The heart went on (+1) or off (-1). Returns the new count, or null when the server did not answer.
export async function bumpLike(recipe: string, d: 1 | -1): Promise<number | null> {
  if (!hasShared) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/bump_like`, { method: 'POST', headers, body: JSON.stringify({ r: recipe, d }) });
    if (!res.ok) return null;
    const n = await res.json();
    return typeof n === 'number' ? n : null;
  } catch {
    return null;
  }
}

// What a bill taught us about a place's menu: a dish we did not have, or a price that changed
// (table from supabase/menus.sql). The app can only add rows; we look at them before the shared menu changes.
export type MenuFix = { name: string; price: number };
export async function sendMenuFixes(place: string, placeName: string, fixes: (MenuFix & { was?: number })[]): Promise<void> {
  if (!hasShared || !fixes.length) return;
  try {
    await fetch(`${url}/rest/v1/menu_fixes`, {
      method: 'POST',
      headers: { ...headers, Authorization: `Bearer ${key}`, Prefer: 'return=minimal' },
      body: JSON.stringify(fixes.slice(0, 40).map((f) => ({ place_id: place.slice(0, 80), place_name: placeName.slice(0, 200), dish: f.name.slice(0, 200), price: Math.round(f.price), was: f.was ? Math.round(f.was) : null }))),
    });
  } catch {}
}
