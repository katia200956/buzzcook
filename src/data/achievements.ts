// Small goals shown on the profile. Everything is worked out from what the app already keeps
// (cooked dishes, photos, savings, the longest streak), so nothing new is stored.
export type Badge = { id: string; mark: string; title: string; hint: string; done: boolean };

export function achievements(log: { at: number; photo?: boolean }[], saved: number, bestStreak: number): Badge[] {
  const dishes = log.length;
  const photos = log.filter((x) => x.photo === true).length;
  const b = (id: string, mark: string, title: string, hint: string, done: boolean): Badge => ({ id, mark, title, hint, done });
  return [
    b('dish1', '1', 'Перша страва', 'Приготуй першу страву', dishes >= 1),
    b('dish5', '5', '5 страв', 'Приготуй 5 страв', dishes >= 5),
    b('dish25', '25', '25 страв', 'Приготуй 25 страв', dishes >= 25),
    b('photo1', 'фото', 'Перше фото', 'Сфотографуй свою страву', photos >= 1),
    b('streak3', '3д', '3 дні поспіль', 'Готуй 3 дні поспіль', bestStreak >= 3),
    b('streak7', '7д', 'Тиждень поспіль', 'Готуй 7 днів поспіль', bestStreak >= 7),
    b('streak30', '30д', 'Місяць поспіль', 'Готуй 30 днів поспіль', bestStreak >= 30),
    b('save500', '500₴', '500 грн у кишені', 'Зеконом 500 грн', saved >= 500),
    b('save1000', '1к₴', '1000 грн у кишені', 'Зеконом 1000 грн', saved >= 1000),
    b('photo10', '10ф', '10 страв із фото', 'Сфотографуй 10 страв', photos >= 10),
    b('dish50', '50', '50 страв', 'Приготуй 50 страв', dishes >= 50),
    b('dish100', '100', '100 страв', 'Приготуй 100 страв', dishes >= 100),
  ];
}
