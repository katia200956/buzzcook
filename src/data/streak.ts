// Only a dish with a checked photo makes a streak day (Петя, 2026-12-20: tapping through the steps
// must not fake a streak). Entries from before that rule have no `photo` field and still count.
export const proofTimes = (log: { at: number; photo?: boolean }[]) => log.filter((x) => x.photo !== false).map((x) => x.at);

// Days in a row with a cooked dish. `run` ends today (or yesterday, while today is still open),
// `week` says which of this week's days (Mon..Sun) had a dish, `best` is the longest run ever.
// One missed day in any seven is forgiven (the "freeze"): it doesn't add to the run and doesn't break it.
// `frozen` counts the forgiven days inside the current run, `freeze` says whether one is still unused.
// `spare`: extra forgiven days won as rewards; each is used once, on a gap the weekly one cannot cover.
export function streakOf(times: number[], now = new Date(), spare = 0) {
  const key = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const days = new Set(times.map((t) => key(new Date(t))));
  const from = new Date(now);
  if (!days.has(key(from))) from.setDate(from.getDate() - 1);
  let run = 0;
  let frozen = 0;
  let since = 7; // days walked since the last forgiven one
  for (const d = new Date(from); ; d.setDate(d.getDate() - 1)) {
    if (days.has(key(d))) {
      run++;
      since++;
      continue;
    }
    const before = new Date(d);
    before.setDate(before.getDate() - 1);
    if (!days.has(key(before))) break;
    if (since < 7) {
      if (spare <= 0) break;
      spare--;
      frozen++;
      continue;
    }
    frozen++;
    since = 0;
  }
  const freeze = since >= 7;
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
  return { run, week, today, best: Math.max(best, run), frozen, freeze };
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
