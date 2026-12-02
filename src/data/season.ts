import { Recipe } from '.';

// Holiday dishes show up only when the holiday is near: nobody wants a paska on the home screen in
// December. Out of season they are still found by search and stay in "Збережене".
export type Holiday = 'easter' | 'winter';

const DAY = 86400000;
// Easter Sunday: the Orthodox one (Julian computus moved to the civil calendar) and the Western one.
function orthodoxEaster(y: number) {
  const a = y % 4, b = y % 7, c = y % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31);
  const day = ((d + e + 114) % 31) + 1;
  return new Date(y, month - 1, day + 13).getTime();
}
function westernEaster(y: number) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day).getTime();
}

// Easter: from three weeks before the earlier Easter to a week after the later one (the dishes come
// from different countries). Winter holidays: from the middle of November to the 20th of January.
export function inSeason(h: Holiday, now = Date.now()): boolean {
  const d = new Date(now);
  if (h === 'winter') {
    const m = d.getMonth(), day = d.getDate();
    return m === 11 || (m === 10 && day >= 15) || (m === 0 && day <= 20);
  }
  const o = orthodoxEaster(d.getFullYear()), w = westernEaster(d.getFullYear());
  return now >= Math.min(o, w) - 21 * DAY && now <= Math.max(o, w) + 8 * DAY;
}

// Only dishes made for the holiday itself. What is merely popular on a winter table and good on any
// cold day (холодець, качка з яблуками, гарячий шоколад, олів’є) stays all year.
const WINTER_ONLY = /кутя|штолен|різдвян|імбирне печиво|вушками|глінтвейн/i;
export const holidayOf = (r: Recipe): Holiday | undefined =>
  r.tags.includes('великдень') ? 'easter' : r.tags.includes('різдво') && WINTER_ONLY.test(r.name) ? 'winter' : undefined;

export const offSeason = (r: Recipe, now = Date.now()) => {
  const h = holidayOf(r);
  return !!h && !inSeason(h, now);
};
