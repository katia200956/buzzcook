import { useEffect, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { DAYS, DIARY_MEALS, dayKey, weekKey, byId } from '../data';
import { foodHints, mealByClock, OutGuess, OutPlace, rightNow, roughGuess } from '../data/eatout';
import { sendMenuFixes } from '../data/shared';
import { estimateMenu, hasVision, MealLine, readBill } from '../data/vision';
import { font, fontBold, fontMedium, useTheme } from '../theme';
import { Icon } from './Icon';
import { CheckPop, cheer, SkeletonRows, Tap, tick } from './motion';
import { pickPhoto } from './photo';
import { useScale } from './scale';
import { Sheet } from './Sheet';
import { Entry, useStore } from './store';
import { Text } from './Text';

const MONEY = '#FF9F45';
const GREEN = '#4ADE80';
const WARN = '#FFD166';
const r1 = (n: number) => Math.round(n * 10) / 10;
type Line = { key: string; name: string; weight?: string; price: number; guess: OutGuess };
type Stage = 'pick' | 'reading' | 'done';

// «Я тут їм»: the menu of a place with ticks. What is ticked goes into the calorie diary under the
// meal of the moment, with the place in the name, and the visit is kept for the place badges.
// Calories are always an estimate here (menus carry none), so every number has «≈».
export function EatOut({ place, onClose }: { place: OutPlace | null; onClose: () => void }) {
  const k = useScale();
  const t = useTheme();
  const { profile, addVisit, visits, planOf, cooked, moveMeal, learnMenu } = useStore();
  const [learnt, setLearnt] = useState(0);
  const [last, setLast] = useState<OutPlace | null>(null);
  const [meal, setMeal] = useState(mealByClock());
  const [on, setOn] = useState<string[]>([]);
  const [better, setBetter] = useState<Record<string, OutGuess>>({});
  const [extra, setExtra] = useState<Line[]>([]);
  const [stage, setStage] = useState<Stage>('pick');
  const [why, setWhy] = useState('');
  const [hidden, setHidden] = useState(false);
  const [moved, setMoved] = useState(false);
  const [day, setDay] = useState(rightNow);
  if (place && place !== last) {
    setLast(place);
    setDay(rightNow());
    setMeal(mealByClock());
    setOn([]);
    setBetter({});
    setExtra([]);
    setStage('pick');
    setWhy('');
    setMoved(false);
    setLearnt(0);
  }
  const cur = place ?? last;

  // A closer estimate from the server replaces the rough one when it arrives; without it the rough one stays.
  useEffect(() => {
    if (!place || !hasVision || !place.dishes.length) return;
    let live = true;
    const list = place.dishes.slice(0, 60);
    estimateMenu(list.map((d) => (d.weight ? `${d.name} (${d.weight})` : d.name)))
      .then((items) => {
        if (!live || items.length !== list.length) return;
        setBetter(Object.fromEntries(items.map((x, i) => [`m${i}`, { grams: Math.round(x.grams), kcal: Math.round(x.kcal), p: x.p, f: x.f, c: x.c }])));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, [place]);

  const lines = useMemo<Line[]>(
    () => [...(cur?.dishes ?? []).map((d, i) => ({ key: `m${i}`, name: d.name, weight: d.weight, price: d.price ?? 0, guess: better[`m${i}`] ?? roughGuess(d) })), ...extra],
    [cur, better, extra],
  );
  // Allergens and "I don't eat this" from the profile, as words to look for in dish names.
  const hints = useMemo(() => foodHints(profile).map(([w, re]) => [w, new RegExp(re, 'i')] as [string, RegExp]), [profile]);
  if (!cur) return null;

  const picked = lines.filter((l) => on.includes(l.key));
  const kcal = picked.reduce((a, l) => a + l.guess.kcal, 0);
  const spent = picked.reduce((a, l) => a + l.price, 0);
  const times = visits.filter((v) => v.place === cur.id).length;
  const txt = { fontFamily: font, fontSize: 13 * k, lineHeight: 18 * k, color: t.text };
  const soft = { color: t.textSoft };
  const flip = (key: string) => {
    tick();
    setOn((x) => (x.includes(key) ? x.filter((y) => y !== key) : [...x, key]));
  };

  const bill = async () => {
    // iOS can't show the camera over an open sheet: hide it while the photo is taken.
    setHidden(true);
    await new Promise((r) => setTimeout(r, 400));
    let image: string | null = null;
    try {
      image = await pickPhoto('camera');
    } catch {
      setWhy('Не вдалося відкрити камеру.');
    }
    setHidden(false);
    if (!image) return;
    setStage('reading');
    setWhy('');
    try {
      const items = await readBill(image, cur.dishes.map((d) => d.name));
      if (!items.length) throw new Error('empty');
      const add: Line[] = [];
      const keys: string[] = [];
      const fresh: Record<string, OutGuess> = {};
      // What the bill knows better than our menu: a dish we do not have, or another price for one serving.
      const fixes: { name: string; price: number; was?: number }[] = [];
      items.forEach((x: MealLine, n) => {
        const i = x.match ? cur.dishes.findIndex((d) => d.name === x.match) : -1;
        const guess = { grams: Math.round(x.grams), kcal: Math.round(x.kcal), p: x.p, f: x.f, c: x.c };
        const one = x.price > 0 ? Math.round(x.price / Math.max(1, Math.round(x.qty ?? 1))) : 0;
        if (i >= 0) {
          keys.push(`m${i}`);
          fresh[`m${i}`] = guess;
          const was = cur.dishes[i].price ?? 0;
          if (one > 0 && Math.abs(one - was) >= 2) fixes.push({ name: cur.dishes[i].name, price: one, ...(was ? { was } : {}) });
        } else {
          if (one > 0 && x.name.trim().length >= 3) fixes.push({ name: x.name.trim(), price: one });
          add.push({ key: `b${Date.now()}${n}`, name: x.name, price: Math.round(x.price), guess });
          keys.push(add[add.length - 1].key);
        }
      });
      setBetter((b) => ({ ...b, ...fresh }));
      setExtra((e) => [...e, ...add]);
      setOn((o) => [...new Set([...o, ...keys])]);
      if (fixes.length) {
        learnMenu(cur.id, fixes.map(({ name, price }) => ({ name, price })));
        sendMenuFixes(cur.id, cur.name, fixes);
        setLearnt(fixes.length);
      }
      cheer();
    } catch {
      setWhy('Не вдалося прочитати чек. Перевір інтернет або відміть страви вручну.');
    }
    setStage('pick');
  };

  const week = weekKey(0, day);
  const weekday = DAYS[(day.getDay() + 6) % 7];
  const planned = planOf(week).find((p) => p.day === weekday && p.meal === meal && !(cooked[week] ?? []).includes(`${p.day}|${p.meal}`));
  const tomorrow = DAYS[DAYS.indexOf(weekday) + 1];
  const canMove = !!planned && !!tomorrow && !planOf(week).some((p) => p.day === tomorrow && p.meal === meal);

  const save = () => {
    const entries: Omit<Entry, 'id'>[] = picked.map((l) => ({
      meal,
      kind: 'food',
      ref: `out:${cur.id}`,
      name: `${l.name} · ${cur.name}`,
      amount: l.guess.grams,
      kcal: l.guess.kcal,
      p: r1(l.guess.p),
      c: r1(l.guess.c),
      f: r1(l.guess.f),
    }));
    addVisit({ place: cur.id, name: cur.name, at: day.getTime(), day: dayKey(day), meal, kcal, spent }, entries);
    cheer();
    setStage('done');
  };

  return (
    <Sheet open={!!place && !hidden} onClose={onClose}>
      {stage === 'done' ? (
        <View style={{ alignItems: 'center', gap: 10 * k, paddingVertical: 8 * k }}>
          <CheckPop size={56 * k} color="#0B2A16" bg={GREEN} />
          <Text style={{ fontFamily: fontBold, fontSize: 20 * k, lineHeight: 26 * k, color: t.text, textAlign: 'center' }}>{picked.length ? 'Записано в калорії' : 'Візит відмічено'}</Text>
          <Text style={[txt, soft, { textAlign: 'center' }]}>
            {picked.length ? `${meal} · ≈ ${kcal} ккал${spent ? ` · ${spent} ₴` : ''}\n` : ''}
            {times > 1 ? `Ти в «${cur.name}» уже ${times}-й раз.` : `Перший раз у «${cur.name}».`}
          </Text>
          {!!planned && !moved && (
            <View style={{ alignSelf: 'stretch', backgroundColor: t.glass, borderRadius: 16 * k, padding: 14 * k, gap: 10 * k, marginTop: 4 * k }}>
              <Text style={txt}>
                У плані на {meal.toLowerCase()} була страва «{byId(planned.recipe)?.name ?? 'з плану'}».{canMove ? ' Перенести її на завтра, щоб продукти не пропали?' : ''}
              </Text>
              {canMove && (
                <Tap
                  onPress={() => {
                    moveMeal(week, weekday, meal, tomorrow);
                    setMoved(true);
                  }}
                  accessibilityRole="button"
                  style={{ height: 44 * k, borderRadius: 22 * k, backgroundColor: t.glassStrong, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: t.text }}>Перенести на завтра</Text>
                </Tap>
              )}
            </View>
          )}
          {moved && <Text style={[txt, { color: GREEN, textAlign: 'center' }]}>Перенесено на завтра.</Text>}
          <Tap onPress={onClose} accessibilityRole="button" style={{ alignSelf: 'stretch', height: 52 * k, borderRadius: 26 * k, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginTop: 6 * k }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 15 * k, color: '#111' }}>Готово</Text>
          </Tap>
        </View>
      ) : (
        <View>
          <Text style={{ fontFamily: fontBold, fontSize: 20 * k, lineHeight: 26 * k, color: t.text }}>Що ти їси?</Text>
          <Text style={[txt, soft, { marginTop: 2 * k }]}>{cur.name}</Text>

          <View style={{ flexDirection: 'row', gap: 6 * k, marginTop: 12 * k }}>
            {DIARY_MEALS.map((m) => (
              <Tap key={m} onPress={() => setMeal(m)} accessibilityRole="button" accessibilityState={{ selected: m === meal }} style={{ flex: 1, height: 36 * k, borderRadius: 18 * k, alignItems: 'center', justifyContent: 'center', backgroundColor: m === meal ? '#FFFFFF' : t.glass }}>
                <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, color: m === meal ? '#111' : t.text }}>{m}</Text>
              </Tap>
            ))}
          </View>

          {hasVision && (
            <Tap onPress={bill} disabled={stage === 'reading'} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k, backgroundColor: t.glass, borderRadius: 16 * k, padding: 12 * k, marginTop: 10 * k }}>
              <Icon name="camera" size={22 * k} color={MONEY} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, lineHeight: 18 * k, color: t.text }}>Фото чека</Text>
                <Text style={[txt, soft, { fontSize: 12 * k, lineHeight: 16 * k }]}>Сфотографуй чек, і страви відмітяться самі.</Text>
              </View>
            </Tap>
          )}
          {!!why && <Text style={[txt, { color: WARN, marginTop: 8 * k }]}>{why}</Text>}
          {learnt > 0 && <Text style={[txt, { color: GREEN, marginTop: 8 * k }]}>Дякуємо, чек оновив меню цього закладу: {learnt} {learnt === 1 ? 'зміна' : learnt < 5 ? 'зміни' : 'змін'}.</Text>}

          {stage === 'reading' ? (
            <View style={{ alignItems: 'center', gap: 12 * k, paddingVertical: 26 * k }}>
              <SkeletonRows n={3} />
              <Text style={[txt, soft]}>Читаю чек…</Text>
            </View>
          ) : (
            <ScrollView style={{ maxHeight: 330 * k, marginTop: 8 * k }} showsVerticalScrollIndicator={false}>
              {!lines.length && <Text style={[txt, soft, { paddingVertical: 14 * k }]}>Меню цього закладу в нас ще немає. Можна сфотографувати чек або просто відмітити візит.</Text>}
              {hints.length > 0 && lines.length > 0 && <Text style={[txt, soft, { fontSize: 12 * k, lineHeight: 16 * k, paddingVertical: 6 * k }]}>Підказки про алергени беремо лише з назв страв. Це не гарантія, уточнюй у закладі.</Text>}
              {lines.map((l) => {
                const ok = on.includes(l.key);
                const hit = hints.filter(([, re]) => re.test(l.name)).map(([w]) => w);
                return (
                  <Tap key={l.key} to={0.99} onPress={() => flip(l.key)} accessibilityRole="checkbox" accessibilityState={{ checked: ok }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k, paddingVertical: 9 * k, borderBottomWidth: 1, borderColor: t.border }}>
                    <View style={{ width: 24 * k, height: 24 * k, borderRadius: 12 * k, borderWidth: ok ? 0 : 1.5, borderColor: t.textSoft, backgroundColor: ok ? GREEN : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                      {ok && <Icon name="check" size={15 * k} color="#0B2A16" />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, lineHeight: 17 * k, color: t.text }}>
                        {l.name}
                        {!!l.weight && <Text style={[soft, { fontFamily: font, fontSize: 12 * k }]}> · {l.weight}</Text>}
                      </Text>
                      {hit.length > 0 && <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 16 * k, color: WARN }}>може містити: {hit.join(', ')}</Text>}
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 16 * k, color: t.text }}>≈ {l.guess.kcal} ккал</Text>
                      {l.price > 0 && <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 16 * k, color: MONEY }}>{Math.round(l.price)} ₴</Text>}
                    </View>
                  </Tap>
                );
              })}
            </ScrollView>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k, marginTop: 12 * k }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fontBold, fontSize: 17 * k, lineHeight: 22 * k, color: t.text }}>≈ {kcal} ккал</Text>
              <Text style={[txt, soft, { fontSize: 12 * k, lineHeight: 16 * k }]}>{spent ? `${spent} ₴ · ` : ''}калорії приблизні</Text>
            </View>
            <Tap onPress={save} disabled={stage === 'reading'} accessibilityRole="button" style={{ height: 52 * k, paddingHorizontal: 24 * k, borderRadius: 26 * k, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fontMedium, fontSize: 15 * k, color: '#111' }}>{picked.length ? 'Записати' : 'Лише відмітити візит'}</Text>
            </Tap>
          </View>
        </View>
      )}
    </Sheet>
  );
}
