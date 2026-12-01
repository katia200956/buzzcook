// Days in a row with a cooked dish. `run` ends today (or yesterday, while today is still open),
// `week` says which of this week's days (Mon..Sun) had a dish, `best` is the longest run ever.
export function streakOf(times: number[], now = new Date()) {
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const days = new Set(times.map((t) => key(new Date(t))));
  const from = new Date(now);
  if (!days.has(key(from))) from.setDate(from.getDate() - 1);
  let run = 0;
  for (const d = new Date(from); days.has(key(d)); d.setDate(d.getDate() - 1)) run++;
  const today = (now.getDay() + 6) % 7;
  const mon = new Date(now);
  mon.setDate(now.getDate() - today);
  const week = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const d = new Date(mon);
    d.setDate(mon.getDate() + i);
    return days.has(key(d));
  });
  let best = 0;
  for (const t of times) {
    const d = new Date(t);
    d.setDate(d.getDate() + 1);
    if (days.has(key(d))) continue; // not the last day of its run
    let n = 0;
    for (const x = new Date(t); days.has(key(x)); x.setDate(x.getDate() - 1)) n++;
    best = Math.max(best, n);
  }
  return { run, week, today, best };
}

export const DAYS = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'];

// 1 день, 2 дні, 5 днів, 21 день.
export const daysWord = (n: number) => {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return 'день';
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return 'дні';
  return 'днів';
};
