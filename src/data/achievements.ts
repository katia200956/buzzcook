// Small goals shown on the profile. Everything is worked out from what the app already keeps
// (cooked dishes, photos, savings, the longest streak), so nothing new is stored.
export type Badge = { id: string; mark: string; title: string; hint: string; done: boolean; icon: string; color: string; now: number; goal: number; unit: [string, string, string] };

export function achievements(log: { at: number; photo?: boolean }[], saved: number, bestStreak: number, visits: { place: string }[] = []): Badge[] {
  const byPlace = new Map<string, number>();
  for (const v of visits) byPlace.set(v.place, (byPlace.get(v.place) ?? 0) + 1);
  const placesSeen = byPlace.size;
  const regular = Math.max(0, ...byPlace.values());
  const PLACE: [string, string, string] = ['заклад', 'заклади', 'закладів'];
  const VISIT: [string, string, string] = ['візит', 'візити', 'візитів'];
  const dishes = log.length;
  const photos = log.filter((x) => x.photo === true).length;
  const DISH: [string, string, string] = ['страва', 'страви', 'страв'];
  const PHOTO: [string, string, string] = ['фото', 'фото', 'фото'];
  const DAY: [string, string, string] = ['день', 'дні', 'днів'];
  const UAH: [string, string, string] = ['грн', 'грн', 'грн'];
  const b = (id: string, mark: string, title: string, hint: string, now: number, goal: number, unit: [string, string, string], icon: string, color: string): Badge => ({ id, mark, title, hint, done: now >= goal, now: Math.min(now, goal), goal, unit, icon, color });
  return [
    b('dish1', '1', 'Перша страва', 'Приготуй першу страву', dishes, 1, DISH, 'fork', '#FF9F45'),
    b('dish5', '5', '5 страв', 'Приготуй 5 страв', dishes, 5, DISH, 'pot', '#FFB86B'),
    b('dish25', '25', '25 страв', 'Приготуй 25 страв', dishes, 25, DISH, 'chefHat', '#FFD166'),
    b('photo1', 'фото', 'Перше фото', 'Сфотографуй свою страву', photos, 1, PHOTO, 'camera', '#9DB4FF'),
    b('streak3', '3д', '3 дні поспіль', 'Готуй 3 дні поспіль', bestStreak, 3, DAY, 'flame', '#FF8A3D'),
    b('streak7', '7д', 'Тиждень поспіль', 'Готуй 7 днів поспіль', bestStreak, 7, DAY, 'bolt', '#FFD166'),
    b('streak30', '30д', 'Місяць поспіль', 'Готуй 30 днів поспіль', bestStreak, 30, DAY, 'crown', '#FFD166'),
    b('save500', '500₴', '500 грн у кишені', 'Зеконом 500 грн', Math.floor(saved), 500, UAH, 'coins', '#4ADE80'),
    b('save1000', '1к₴', '1000 грн у кишені', 'Зеконом 1000 грн', Math.floor(saved), 1000, UAH, 'piggy', '#4ADE80'),
    b('photo10', '10ф', '10 страв із фото', 'Сфотографуй 10 страв', photos, 10, PHOTO, 'star', '#9DB4FF'),
    b('dish50', '50', '50 страв', 'Приготуй 50 страв', dishes, 50, DISH, 'medal', '#FF8FA3'),
    b('dish100', '100', '100 страв', 'Приготуй 100 страв', dishes, 100, DISH, 'trophy', '#FFD166'),
    b('out5', '5', '5 закладів', 'Відміть їжу в 5 різних закладах', placesSeen, 5, PLACE, 'shop', '#6CB6FF'),
    b('out10', '10', '10 закладів', 'Відміть їжу в 10 різних закладах', placesSeen, 10, PLACE, 'shop', '#C792EA'),
    b('regular3', '3', 'Свій у закладі', 'Побувай в одному закладі 3 рази', regular, 3, VISIT, 'heart', '#FF5A6E'),
  ];
}
