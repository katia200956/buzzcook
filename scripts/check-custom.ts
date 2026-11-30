// @ts-nocheck -- run with bun, outside the app bundle
// Sense check for "Своя страва": builds dishes from many product combinations and fails if a step
// asks to cut, fry or grate something that cannot be (juice, milk, salt, sauces, berries...).
// Run: bun scripts/check-custom.ts
import { plugin } from 'bun';
plugin({ name: 'assets', setup(b) { b.onLoad({ filter: /\.(webp|png|jpg|jpeg|ttf|otf|mp3|mp4|mov|gif)$/ }, () => ({ contents: 'export default 1', loader: 'js' })); } });
const { buildDish, prepOf } = await import('../src/data/custom');
const { INGREDIENTS } = await import('../src/data/pantry');

const keys = Object.keys(INGREDIENTS);
const name = (k: string) => INGREDIENTS[k].name;
const bad: string[] = [];
// Verb → kinds of product it may be used with.
const RULES: [RegExp, string[]][] = [
  [/(Наріж|наріж) ([^.]*)/g, ['cut', 'peel']],
  [/([^.]*) обсмаж/g, ['cut']],
  [/([^.]*) натри/g, ['grate']],
  [/([^.]*) розріж навпіл/g, ['halve']],
];
// every word of the name, allowing a changed ending ("стручкова квасоля" → "стручкову квасолю")
const nameRe = (k: string) =>
  new RegExp('(^|[\\s(])' + name(k).toLowerCase().split(' ').map((w) => (w.length > 3 ? w.slice(0, -1) : w).replace(/[.*+?^${}()|[\]\\%]/g, '\\$&') + '\\S*').join(' '));
let seed = 7;
const rnd = (n: number) => ((seed = (seed * 16807) % 2147483647), seed % n);
const combos: string[][] = keys.map((k) => [k]);
for (let i = 0; i < 4000; i++) combos.push([...new Set(Array.from({ length: 2 + rnd(5) }, () => keys[rnd(keys.length)]))]);
for (const c of combos) {
  const d = buildDish(c.map((k) => [k, 100]), 'Обід');
  for (const s of d.steps) {
    for (const [re, ok] of RULES) {
      for (const m of s.txt.matchAll(re)) {
        let span = (m[m.length - 1] ?? m[1]).toLowerCase();
        // remove the names of products the verb suits first, longest first ("помідори чері" before "помідор")
        for (const k of [...c].filter((x) => ok.includes(prepOf(x)) && INGREDIENTS[x].unit !== 'мл').sort((a, b) => name(b).length - name(a).length)) span = span.replace(nameRe(k), ' ');
        for (const k of c) {
          // liquids (мл) and pantry staples (є) can never be cut, fried or grated, whatever the rules say
          const never = INGREDIENTS[k].unit === 'мл' || (INGREDIENTS[k].unit === 'є' && k !== 'garlic');
          if (k === 'egg' || (ok.includes(prepOf(k)) && !never)) continue;
          if (nameRe(k).test(span)) bad.push(`${k} (${prepOf(k)}) in "${s.txt}"`);
        }
      }
    }
  }
}
const uniq = [...new Set(bad)];
if (uniq.length) {
  console.log(uniq.slice(0, 40).join('\n'));
  console.log(`\n${uniq.length} problems`);
  process.exit(1);
}
console.log(`ok: ${combos.length} dishes, no step cuts, fries or grates the wrong product`);
