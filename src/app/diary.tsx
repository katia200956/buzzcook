import { headerTop } from '../components/Header';
import { addsNutrition } from '../data/addons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Text } from '../components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, Line, Path } from 'react-native-svg';
import { Amount, Pick } from '../components/Amount';
import { DishPhotoSheet } from '../components/DishPhoto';
import { EdgeFade } from '../components/EdgeFade';
import { Glass } from '../components/Glass';
import { CoverTile, Dish } from '../components/Cover';
import { Icon, IconName } from '../components/Icon';
import { Head } from '../components/FridgeStage';
import { haveOf, INGREDIENTS, needsOf } from '../data/pantry';
import { Scanner } from '../components/Scanner';
import { Lock } from '../components/Premium';
import { Screen } from '../components/Screen';
import { Sheet } from '../components/Sheet';
import { useScale } from '../components/scale';
import { Entry, useStore } from '../components/store';
import { allRecipes, byId, DAYS, DIARY_MEALS, dayKey, isShown, MONTHS, Recipe, weekKey } from '../data';
import { targetFor } from '../data/kbju';
import { searchByName } from '../data/find';
import { shortName } from '../data/shortName';
import { Food, searchFoods } from '../data/foods';
import { font, fontMedium, sage, useTheme, fontBold, fontLight } from '../theme';
import { Tap } from '../components/motion';

const white = '#FFFFFF';
const buzz = () => Haptics.selectionAsync().catch(() => {});
const r0 = (n: number) => Math.round(n);
const r1 = (n: number) => Math.round(n * 10) / 10;

const shift = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
const today = () => shift(new Date(), 0);
const mondayOf = (d: Date) => shift(d, -((d.getDay() + 6) % 7));
const same = (a: Date, b: Date) => a.getTime() === b.getTime();
const LETTERS = ['П', 'В', 'С', 'Ч', 'П', 'С', 'Н'];
const dayName = (d: Date) => {
  const diff = Math.round((d.getTime() - today().getTime()) / 86400000);
  if (diff === 0) return 'сьогодні';
  if (diff === -1) return 'вчора';
  if (diff === 1) return 'завтра';
  return DAYS[(d.getDay() + 6) % 7].toLowerCase();
};

const KCAL = '#FF9F45';
const GREEN = '#4ADE80';
const WATER = '#6CB6FF';
const MEAL_ICON: Record<string, IconName> = { Сніданок: 'bread', Обід: 'pot', Вечеря: 'fork', Перекус: 'carrot' };
// A day counts as "in the goal" within ten percent of it.
const inGoal = (kcal: number, goal: number) => kcal >= goal * 0.9 && kcal <= goal * 1.1;

// A number that runs to its value instead of jumping (the ring and the bars follow it).
function useRun(to: number, ms = 600) {
  const [v, setV] = useState(0);
  const from = useRef(0);
  useEffect(() => {
    const a = from.current;
    const t0 = Date.now();
    let raf = 0;
    const step = () => {
      const p = Math.min(1, (Date.now() - t0) / ms);
      const e = 1 - Math.pow(1 - p, 3);
      const cur = a + (to - a) * e;
      from.current = cur;
      setV(cur);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [to, ms]);
  return v;
}

const sum = (list: Entry[]) =>
  list.reduce((a, e) => ({ kcal: a.kcal + e.kcal, p: a.p + e.p, c: a.c + e.c, f: a.f + e.f }), { kcal: 0, p: 0, c: 0, f: 0 });

// A progress ring with round ends (SVG), drawn clockwise from the top.
function Arc({ size, stroke, value, track, color }: { size: number; stroke: number; value: number; track: string; color: string }) {
  const h = size / 2;
  const r = (size - stroke) / 2 - 0.5;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, value || 0));
  return (
    <Svg width={size} height={size}>
      <Circle cx={h} cy={h} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      {p > 0 && (
        <Circle cx={h} cy={h} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${c * p} ${c}`} transform={`rotate(-90 ${h} ${h})`} />
      )}
    </Svg>
  );
}

// Small one-colour icons for the three macros: grain for carbs, a drop for fat, an egg for protein.
function MacroIcon({ kind, size, color }: { kind: 'c' | 'f' | 'p'; size: number; color: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 16 16">
      {kind === 'c' && (
        <>
          <Line x1={8} y1={15} x2={8} y2={3} stroke={color} strokeWidth={1.3} strokeLinecap="round" />
          <Ellipse cx={8} cy={2.6} rx={1.3} ry={2} fill={color} />
          {[5.5, 8.5, 11.5].map((y) => (
            <Ellipse key={`l${y}`} cx={5.9} cy={y} rx={1.2} ry={2.1} fill={color} transform={`rotate(-35 5.9 ${y})`} />
          ))}
          {[5.5, 8.5, 11.5].map((y) => (
            <Ellipse key={`r${y}`} cx={10.1} cy={y} rx={1.2} ry={2.1} fill={color} transform={`rotate(35 10.1 ${y})`} />
          ))}
        </>
      )}
      {kind === 'f' && <Path d="M8 1.2C8 1.2 3 7.3 3 10.4a5 5 0 0 0 10 0C13 7.3 8 1.2 8 1.2Z" fill={color} />}
      {kind === 'p' && <Ellipse cx={8} cy={8.6} rx={4.9} ry={6.2} fill="none" stroke={color} strokeWidth={1.8} />}
    </Svg>
  );
}

// Calorie diary (Buzzcook+), one screen like a fitness ring: the week on top with a ring per day,
// one big ring with what is left of the day's goal, the three macros left, then what was eaten.
// The + at the bottom adds food; dishes from the week plan go in with one tap.
export default function Diary() {
  const k = useScale();
  const t = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { premium, showPaywall, diary, goal, profile, planOf, addEntry, removeEntry, water, setWater, fridge, weights, setWeight, route, setRoute, visits } = useStore();
  const [weighOpen, setWeighOpen] = useState(false);
  const [openMeal, setOpenMeal] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [adding, setAdding] = useState<string | null>(null);
  const [goalOpen, setGoalOpen] = useState(false);
  const [scanFor, setScanFor] = useState<string | null>(null);
  const [photoFor, setPhotoFor] = useState<string | null>(null);
  const [showEaten, setShowEaten] = useState(false);

  const key = dayKey(date);
  const entries = diary[key] ?? [];
  const total = sum(entries);
  const target = targetFor(profile, goal);
  const left = goal - total.kcal;
  const plan = planOf(weekKey(0, date));
  const weekday = DAYS[(date.getDay() + 6) % 7];
  // Every dish planned for this day that is not eaten yet, with what was added to it in the plan.
  const planned = plan.filter((p) => p.day === weekday)
    .map((p) => ({ meal: DIARY_MEALS.includes(p.meal) ? p.meal : 'Перекус', label: p.meal, r: byId(p.recipe), add: p.add ?? [] }))
    .filter((x): x is { meal: string; label: string; r: Recipe; add: [string, number][] } => !!x.r && !entries.some((e) => e.kind === 'recipe' && e.ref === x.r!.id));
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/plan'));
  const monday = mondayOf(date);
  const now = today();

  const addRecipe = (meal: string, r: Recipe, portions: number, add: [string, number][] = []) => {
    const plus = addsNutrition(add);
    addEntry(key, { meal, kind: 'recipe', ref: r.id, name: r.name, amount: portions, kcal: r0(r.kcal * portions + plus.kcal), p: r1(r.p * portions + plus.p), c: r1(r.c * portions + plus.c), f: r1(r.f * portions + plus.f) });
    buzz();
  };
  const addFood = (meal: string, x: Food, grams: number) => {
    const q = grams / 100;
    addEntry(key, { meal, kind: 'food', ref: x.id, name: x.name, amount: grams, kcal: r0(x.kcal * q), p: r1(x.p * q), c: r1(x.c * q), f: r1(x.f * q) });
    buzz();
  };

  // Everything on the page grows in once: the ring, the macro rings, the bars; the number runs with it.
  const eatenNow = useRun(total.kcal);
  const grow = useRun(1, 700);
  const done = inGoal(total.kcal, goal);
  const mood =
    total.kcal === 0
      ? 'День ще попереду'
      : done
        ? 'День у цілі, так тримати'
        : left >= 0
          ? `З’їдено ${total.kcal} з ${goal} ккал`
          : `На ${-left} ккал більше. Нічого, завтра вирівняємо`;
  // «Що з’їсти на залишок»: only for today, when the plan has nothing more for this day.
  const ideas = useMemo(() => {
    if (!same(date, today()) || left < 150 || planned.length > 0) return []; // the plan itself answers while it has dishes left
    const eatenIds = new Set(entries.map((e) => e.ref));
    const aim = Math.min(left, goal * 0.35);
    return allRecipes
      .filter((r) => isShown(r.id) && r.kcal <= left && r.kcal >= 120 && !eatenIds.has(r.id))
      .sort((a, b) => Math.abs(a.kcal - aim) - Math.abs(b.kcal - aim))
      .slice(0, 24)
      .map((r) => {
        const needs = needsOf(r.id).filter(([kk]) => INGREDIENTS[kk] && INGREDIENTS[kk].unit !== 'є');
        return { r, home: needs.length > 0 && needs.every(([kk, n]) => haveOf(fridge, kk) >= n - 0.01) };
      })
      .sort((a, b) => Number(b.home) - Number(a.home))
      .slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, left, planned.length, entries.length, fridge]);
  const weekKc = LETTERS.map((_, i) => sum(diary[dayKey(shift(monday, i))] ?? []).kcal).filter((x) => x > 0);
  const weekDays = weekKc.length;
  const weekSum = weekKc.reduce((a2, b2) => a2 + b2, 0);
  const weekHits = weekKc.filter((x) => inGoal(x, goal)).length;
  const marks = Object.entries(weights ?? {}).sort(([a2], [b2]) => a2.localeCompare(b2));
  const lastW = marks[marks.length - 1];
  const prevW = marks[marks.length - 2];
  const diffW = lastW && prevW ? Math.round((lastW[1] - prevW[1]) * 10) / 10 : 0;
  const trend = !lastW ? 'ще немає жодного запису' : !prevW ? 'перший запис є, наступний покаже зміну' : diffW === 0 ? 'без змін від минулого разу' : `${diffW > 0 ? '+' : '−'}${Math.abs(diffW).toLocaleString('uk-UA')} кг від минулого разу`;

  const txt = { fontFamily: font, color: t.text };
  const soft = t.textSoft;
  const track = t.glassStrong;
  const ink = t.text;
  const onInk = t.mode === 'dark' ? '#000000' : white;
  const top = headerTop(insets.top, k); // the same line as SubPage's header
  const pageW = Math.min(width, 520);
  const dot = Math.min(42 * k, (pageW - 28 * k - 60 * k) / 7 - 6 * k);
  const big = Math.min(176 * k, pageW * 0.48);

  const macros = [
    { kind: 'p' as const, eaten: total.p, norm: target.p, name: 'білки', color: '#9DB4FF' },
    { kind: 'f' as const, eaten: total.f, norm: target.f, name: 'жири', color: '#FF8FA3' },
    { kind: 'c' as const, eaten: total.c, norm: target.c, name: 'вуглеводи', color: '#FFD166' },
  ];

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: top + 56 * k, paddingBottom: insets.bottom + 40 * k, paddingHorizontal: 14 * k, maxWidth: 520, width: '100%', alignSelf: 'center' }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: 6 * k, marginBottom: 8 * k }}>
          <Text style={{ fontFamily: fontLight, fontSize: 13 * k, color: soft }}>
            {date.getDate()} {MONTHS[date.getMonth()]} · {dayName(date)}
          </Text>
        </View>

        {/* The week: a small ring per day fills with that day's calories; a day inside the goal turns into a green tick. */}
        <View style={[s.row, { alignItems: 'flex-start', justifyContent: 'space-between' }]}>
          <WeekArrow dir={-1} onPress={() => setDate(shift(date, -7))} />
          {LETTERS.map((letter, i) => {
            const d = shift(monday, i);
            const kc = sum(diary[dayKey(d)] ?? []).kcal;
            const sel = same(d, date);
            const isToday = same(d, now);
            const hit = inGoal(kc, goal);
            return (
              <Tap
                key={i}
                onPress={() => {
                  setDate(d);
                  buzz();
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: sel }}
                accessibilityLabel={`${DAYS[i]}, ${d.getDate()} ${MONTHS[d.getMonth()]}: ${kc} ккал`}
                style={{ alignItems: 'center', gap: 6 * k, opacity: d > now && !sel ? 0.45 : 1 }}
              >
                <View style={{ width: dot, height: dot, alignItems: 'center', justifyContent: 'center' }}>
                  {hit ? (
                    <View style={{ position: 'absolute', width: dot, height: dot, borderRadius: dot / 2, backgroundColor: GREEN, borderWidth: sel ? 2 : 0, borderColor: ink, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="check" size={18 * k} color="#0E3B1E" soft={0} />
                    </View>
                  ) : sel ? (
                    <View style={{ position: 'absolute', width: dot, height: dot, borderRadius: dot / 2, backgroundColor: ink }} />
                  ) : (
                    <View style={{ position: 'absolute', top: 0, left: 0, width: dot, height: dot }}>
                      <Arc size={dot} stroke={2.6 * k} value={kc / Math.max(goal, 1)} track={track} color={KCAL} />
                    </View>
                  )}
                  {hit ? null : <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: sel ? onInk : t.text }}>{d.getDate()}</Text>}
                </View>
                <View style={{ minWidth: 20 * k, height: 18 * k, paddingHorizontal: 5 * k, borderRadius: 6 * k, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? ink : 'transparent' }}>
                  <Text style={{ fontFamily: isToday ? fontMedium : fontLight, fontSize: 12 * k, color: isToday ? onInk : soft }}>{letter}</Text>
                </View>
              </Tap>
            );
          })}
          <WeekArrow dir={1} onPress={() => setDate(shift(date, 7))} />
        </View>

        {/* The day: one big warm ring that fills as the number runs. Tap the middle to switch "left" and "eaten". */}
        <View style={{ alignItems: 'center', marginTop: 14 * k }}>
          <Tap
            onPress={() => {
              setShowEaten(!showEaten);
              buzz();
            }}
            accessibilityRole="button"
            accessibilityLabel={left >= 0 ? `Залишилось ${left} ккал` : `Понад ціль на ${-left} ккал`}
            to={0.98}
            style={{ width: big, height: big, alignItems: 'center', justifyContent: 'center' }}
          >
            <View style={{ position: 'absolute', top: 0, left: 0, width: big, height: big }}>
              <Arc size={big} stroke={14 * k} value={eatenNow / Math.max(goal, 1)} track={track} color={done ? GREEN : KCAL} />
            </View>
            <Text style={[txt, { fontFamily: fontLight, fontSize: 13 * k, color: soft }]}>{showEaten ? 'з’їдено' : left >= 0 ? 'залишилось' : 'понад ціль'}</Text>
            <Text style={[txt, { fontFamily: fontBold, fontSize: 44 * k, lineHeight: 52 * k, letterSpacing: -1 * k }]} adjustsFontSizeToFit numberOfLines={1}>
              {showEaten ? r0(eatenNow) : Math.abs(goal - r0(eatenNow))}
            </Text>
            <Text style={[txt, { fontFamily: fontLight, fontSize: 13 * k, color: soft }]}>{showEaten ? `з ${goal} ккал` : 'ккал'}</Text>
          </Tap>
          {/* A calm word about the day, never a telling-off. */}
          <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k, lineHeight: 18 * k, color: done ? GREEN : t.text, textAlign: 'center', marginTop: 10 * k }]}>{mood}</Text>
          <Tap onPress={() => setGoalOpen(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Змінити ціль на день" style={{ marginTop: 2 * k, height: 28 * k, justifyContent: 'center' }}>
            <Text style={[txt, { fontFamily: fontLight, fontSize: 12 * k, color: soft }]}>
              ціль {goal} ккал · <Text style={{ textDecorationLine: 'underline' }}>змінити</Text>
            </Text>
          </Tap>
        </View>

        {/* Б, Ж, В: a small ring in its colour with its sign inside, the name and the grams under it. */}
        <View style={[s.row, { marginTop: 10 * k, borderRadius: 18 * k, backgroundColor: t.glass, paddingVertical: 10 * k }]}>
          {macros.map((m, i) => (
            <View key={m.kind} accessibilityLabel={`${m.name}: ${r0(m.eaten)} з ${r0(m.norm)} г`} style={{ flex: 1, alignItems: 'center', gap: 3 * k, borderLeftWidth: i ? StyleSheet.hairlineWidth : 0, borderColor: t.border }}>
              <View style={{ width: 38 * k, height: 38 * k, alignItems: 'center', justifyContent: 'center' }}>
                <View style={{ position: 'absolute', top: 0, left: 0 }}>
                  <Arc size={38 * k} stroke={4.5 * k} value={(m.eaten / Math.max(m.norm, 1)) * grow} track={track} color={m.color} />
                </View>
                <MacroIcon kind={m.kind} size={15 * k} color={m.color} />
              </View>
              <Text style={[txt, { fontSize: 12 * k, lineHeight: 14 * k, color: soft }]}>{m.name}</Text>
              <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k, lineHeight: 16 * k }]}>
                {r0(m.eaten)}
                <Text style={{ fontFamily: font, fontSize: 12 * k, color: soft }}> з {r0(m.norm)} г</Text>
              </Text>
            </View>
          ))}
        </View>

        {!premium && (
          <Tap onPress={() => showPaywall(true)} accessibilityRole="button" style={[s.row, { alignItems: 'center', gap: 8 * k, marginTop: 16 * k, padding: 14 * k, borderRadius: 18 * k, backgroundColor: t.glass }]}>
            <Lock still size={16} color={t.text} />
            <Text style={[txt, { flex: 1, fontSize: 12 * k, lineHeight: 15.8 * k }]}>записувати страви можна з Buzzcook+</Text>
          </Tap>
        )}

        {/* A route was opened to a place today and nothing from it is in the diary: one quiet line, no notification. */}
        {!!route && same(date, now) && dayKey(new Date(route.at)) === key && !visits.some((v) => v.place === route.place && v.day === key) && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k, marginTop: 14 * k, borderRadius: 18 * k, backgroundColor: t.glass, paddingVertical: 10 * k, paddingLeft: 14 * k, paddingRight: 8 * k }}>
            <Icon name="shop" size={22 * k} color={KCAL} />
            <Text style={[txt, { flex: 1, fontSize: 13 * k, lineHeight: 18 * k }]}>Сьогодні був маршрут до «{route.name}». Додати, що там було з’їдено?</Text>
            <Tap onPress={() => router.push(`/map?place=${encodeURIComponent(route.place)}`)} accessibilityRole="button" style={{ height: 36 * k, paddingHorizontal: 14 * k, borderRadius: 18 * k, backgroundColor: white, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, color: '#111' }}>Додати</Text>
            </Tap>
            <Tap onPress={() => setRoute(undefined)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Не питати" style={{ width: 36 * k, height: 36 * k, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={[txt, { color: soft }]}>✕</Text>
            </Tap>
          </View>
        )}

        {/* The day by meals, folded: a picture, what is there and its calories. A tap unfolds the meal. */}
        <View style={{ marginTop: 14 * k, gap: 8 * k }}>
          {DIARY_MEALS.map((meal) => {
            const list = entries.filter((e) => e.meal === meal);
            const todo = planned.filter((x) => x.meal === meal);
            const again = list.length || todo.length ? [] : (diary[dayKey(shift(date, -1))] ?? []).filter((e) => e.meal === meal);
            const on = openMeal === meal;
            const first = list.map((e) => (e.kind === 'recipe' ? byId(e.ref) : undefined)).find(Boolean) ?? (list.length ? undefined : todo[0]?.r);
            const line = list.length ? list.map((e) => e.name.toLowerCase()).join(', ') : todo.length ? `у плані: ${todo.map((x) => x.r.name.toLowerCase()).join(', ')}` : 'ще нічого';
            return (
              <View key={meal} style={{ borderRadius: 20 * k, backgroundColor: t.glass, paddingHorizontal: 12 * k }}>
                <Tap onPress={() => setOpenMeal(on ? null : meal)} to={0.99} accessibilityRole="button" accessibilityState={{ expanded: on }} accessibilityLabel={`${meal}: ${list.length ? `${sum(list).kcal} ккал` : line}`} style={[s.row, { alignItems: 'center', minHeight: 64 * k, gap: 10 * k, paddingVertical: 8 * k }]}>
                  {first ? (
                    <View style={{ opacity: list.length ? 1 : 0.55 }}>
                      <Dish recipe={first} size={44 * k} />
                    </View>
                  ) : (
                    <View style={{ width: 44 * k, height: 44 * k, borderRadius: 100, backgroundColor: t.glassStrong, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name={MEAL_ICON[meal] ?? 'fork'} size={20 * k} color={list.length ? KCAL : soft} />
                    </View>
                  )}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[txt, { fontFamily: fontMedium, fontSize: 14 * k, lineHeight: 18 * k }]}>{meal}</Text>
                    <Text numberOfLines={on ? 4 : 2} style={[txt, { fontSize: 12 * k, lineHeight: 15 * k, color: soft }]}>{line}</Text>
                  </View>
                  {list.length > 0 && (
                    <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k }]}>
                      {sum(list).kcal} <Text style={{ fontFamily: font, fontSize: 12 * k, color: soft }}>ккал</Text>
                    </Text>
                  )}
                  <Tap onPress={() => (premium ? setAdding(meal) : showPaywall(true))} hitSlop={6} accessibilityRole="button" accessibilityLabel={`Додати: ${meal}`} style={{ width: 40 * k, height: 40 * k, borderRadius: 100, backgroundColor: t.glassStrong, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="plus" size={18 * k} color={t.text} soft={0} />
                  </Tap>
                </Tap>
                {on && (
                  <View style={{ paddingBottom: 12 * k }}>
                    {list.map((e) => {
                      const r = e.kind === 'recipe' ? byId(e.ref) : undefined;
                      return (
                        <View key={e.id} style={[s.row, { alignItems: 'center', paddingVertical: 8 * k, gap: 10 * k, borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}>
                          {r ? (
                            <Dish recipe={r} size={36 * k} />
                          ) : (
                            <View style={{ width: 36 * k, height: 36 * k, borderRadius: 100, backgroundColor: t.glassStrong, alignItems: 'center', justifyContent: 'center' }}>
                              <Icon name={e.ref === 'photo' ? 'camera' : 'basket'} size={16 * k} color={soft} />
                            </View>
                          )}
                          <View style={{ flex: 1 }}>
                            <Text style={[txt, { fontSize: 13 * k, lineHeight: 16 * k }]}>{e.name.toLowerCase()}</Text>
                            <Text style={[txt, { fontFamily: fontLight, fontSize: 12 * k, lineHeight: 15 * k, color: soft }]}>
                              {e.kind === 'recipe' ? `${e.amount} порц.` : `${e.amount} г`} · б {r0(e.p)} · ж {r0(e.f)} · в {r0(e.c)}
                            </Text>
                          </View>
                          <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k }]}>{e.kcal}</Text>
                          <Tap onPress={() => removeEntry(key, e.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Видалити: ${e.name}`} style={{ width: 28 * k, height: 36 * k, alignItems: 'center', justifyContent: 'center' }}>
                            <Text style={[txt, { fontSize: 13 * k, color: soft }]}>✕</Text>
                          </Tap>
                        </View>
                      );
                    })}
                    {todo.map(({ label, r, add }) => (
                      <View key={label} style={[s.row, { alignItems: 'center', paddingVertical: 8 * k, gap: 10 * k, borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}>
                        <Dish recipe={r} size={36 * k} />
                        <View style={{ flex: 1 }}>
                          <Text style={[txt, { fontSize: 13 * k, lineHeight: 16 * k }]}>{r.name.toLowerCase()}</Text>
                          <Text style={[txt, { fontFamily: fontLight, fontSize: 12 * k, lineHeight: 15 * k, color: soft }]}>у плані{premium ? ` · ${r0(r.kcal + addsNutrition(add).kcal)} ккал` : ''}</Text>
                        </View>
                        <Tap onPress={() => (premium ? addRecipe(meal, r, 1, add) : showPaywall(true))} accessibilityRole="button" accessibilityLabel={`З’їдено: ${r.name}`} style={{ height: 36 * k, paddingHorizontal: 14 * k, borderRadius: 100, backgroundColor: t.text, justifyContent: 'center' }}>
                          <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: onInk }}>З’їдено</Text>
                        </Tap>
                      </View>
                    ))}
                    {again.length > 0 && (
                      <Tap
                        onPress={() => {
                          if (!premium) return showPaywall(true);
                          again.forEach(({ id: _id, ...e }) => addEntry(key, e));
                          buzz();
                        }}
                        accessibilityRole="button"
                        style={[s.row, { alignItems: 'center', gap: 8 * k, paddingVertical: 10 * k, borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}
                      >
                        <Icon name="replace" size={16 * k} color={soft} />
                        <Text style={[txt, { flex: 1, fontSize: 12 * k, lineHeight: 16 * k, color: soft }]}>як учора: {again.map((e) => e.name.toLowerCase()).join(', ')}</Text>
                        <Text style={[txt, { fontFamily: fontMedium, fontSize: 12 * k }]}>+{sum(again).kcal}</Text>
                      </Tap>
                    )}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* Our own: dishes that fit into what is left of the day, those cookable from the fridge first. */}
        {ideas.length > 0 && (
          <View style={{ marginTop: 24 * k }}>
            <Head icon="bulb" color="#FFD166" title="Що з’їсти на залишок" note={`вміщається в ${left} ккал, спершу те, на що є продукти`} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14 * k, marginTop: 10 * k }} contentContainerStyle={{ paddingHorizontal: 14 * k, gap: 12 * k }}>
              {ideas.map(({ r, home }) => (
                <CoverTile key={r.id} recipe={r} size={130 * k} sub={home ? `${r.kcal} ккал · є вдома` : `${r.kcal} ккал`} />
              ))}
            </ScrollView>
          </View>
        )}

        {/* Water: a glass that fills. */}
        <View style={{ marginTop: 24 * k }}>
          <WaterCard glasses={water?.[key] ?? 0} goal={waterGoal(profile.weight)} onChange={(n) => {
              if (!premium) return showPaywall(true);
              setWater(key, n);
              buzz();
            }} />
        </View>

        {/* The week in bars, with the goal as a line. */}
        <View style={{ marginTop: 24 * k }}>
          <Head icon="flame" color={KCAL} title="Тиждень" note={weekDays ? `у середньому ${r0(weekSum / weekDays)} ккал на день · у цілі ${weekHits} з ${weekDays}` : 'тут буде видно, як минає тиждень'} />
          <View style={[s.row, { alignItems: 'flex-end', gap: 8 * k, height: 96 * k, marginTop: 12 * k }]}>
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 20 * k + 56 * k, height: 1, backgroundColor: t.border }} />
            {LETTERS.map((letter, i) => {
              const d = shift(monday, i);
              const kc = sum(diary[dayKey(d)] ?? []).kcal;
              const h = Math.min(1.3, kc / Math.max(goal, 1)) * 56 * k * grow;
              return (
                <View key={i} style={{ flex: 1, alignItems: 'center', gap: 6 * k }}>
                  <View style={{ width: '100%', height: Math.max(4 * k, h), borderRadius: 8 * k, backgroundColor: kc === 0 ? track : inGoal(kc, goal) ? GREEN : KCAL }} />
                  <Text style={{ fontFamily: same(d, date) ? fontMedium : fontLight, fontSize: 12 * k, lineHeight: 14 * k, color: same(d, date) ? t.text : soft }}>{letter}</Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Weight: one weigh-in a week is enough; the norm follows it. */}
        <View style={{ marginTop: 24 * k }}>
          <Head icon="scales" color="#9DB4FF" title="Вага" note="зважуйся раз на тиждень, і норма калорій підлаштується" />
          <View style={[s.row, { alignItems: 'center', gap: 12 * k, marginTop: 10 * k, padding: 12 * k, borderRadius: 20 * k, backgroundColor: t.glass }]}>
            <View style={{ flex: 1 }}>
              <Text style={[txt, { fontFamily: fontBold, fontSize: 22 * k, lineHeight: 26 * k }]}>{lastW ? `${lastW[1].toLocaleString('uk-UA')} кг` : '—'}</Text>
              <Text style={[txt, { fontFamily: fontLight, fontSize: 12 * k, lineHeight: 15 * k, color: soft }]}>{trend}</Text>
            </View>
            <Tap onPress={() => (premium ? setWeighOpen(true) : showPaywall(true))} accessibilityRole="button" style={{ height: 36 * k, paddingHorizontal: 16 * k, borderRadius: 100, backgroundColor: t.glassStrong, justifyContent: 'center' }}>
              <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: t.text }}>Записати вагу</Text>
            </Tap>
          </View>
        </View>

      </ScrollView>

      {/* Content fades under the back button and the + instead of running into them (2026-12-05 review). */}
      <EdgeFade edge="top" height={top + 58 * k} />
      {/* Back to where the diary was opened from */}
      {/* Same header as the other screens opened from home (SubPage): round back button, title beside it. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top, left: 20 * k, right: 20 * k, flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
        <Tap onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel="Назад">
          <Glass radius={100} style={{ width: 44 * k, height: 44 * k, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 20 * k, lineHeight: 22 * k, color: t.text, marginTop: -2 * k }}>‹</Text>
          </Glass>
        </Tap>
        <Text style={{ flex: 1, fontFamily: fontBold, fontSize: 22 * k, lineHeight: 28 * k, color: t.text }}>Калорії</Text>
      </View>

      <AddSheet
        meal={adding}
        onClose={() => setAdding(null)}
        onRecipe={addRecipe}
        onFood={addFood}
        onRepeat={(meal, { id: _id, ...e }) => {
          addEntry(key, { ...e, meal });
          buzz();
        }}
        onScan={(meal) => {
          setAdding(null);
          // iOS can't show the camera while the sheet is still sliding away.
          setTimeout(() => setScanFor(meal), 350);
        }}
        onPhoto={(meal) => {
          setAdding(null);
          setTimeout(() => setPhotoFor(meal), 350);
        }}
      />
      <DishPhotoSheet
        meal={photoFor}
        onClose={() => setPhotoFor(null)}
        onAdd={(meal, x) => {
          addEntry(key, { meal, kind: 'food', ref: 'photo', name: x.name, amount: x.grams, kcal: x.kcal, p: r1(x.p), c: r1(x.c), f: r1(x.f) });
          buzz();
        }}
      />
      <Scanner
        open={!!scanFor}
        onClose={() => setScanFor(null)}
        onAdd={(x, grams) => {
          if (scanFor) addFood(scanFor, x, grams);
          setScanFor(null);
        }}
      />
      <GoalSheet open={goalOpen} onClose={() => setGoalOpen(false)} />
      <WeighSheet
        open={weighOpen}
        start={lastW?.[1] ?? profile.weight ?? 65}
        onClose={() => setWeighOpen(false)}
        onSave={(kg) => {
          setWeight(dayKey(today()), kg);
          setWeighOpen(false);
          buzz();
        }}
      />
    </Screen>
  );
}

// Water norm: about 30 ml per kg of body weight, in 250 ml glasses (8 glasses = 2 l without a weight).
const GLASS = 250;
const waterGoal = (weight?: number) => Math.max(6, Math.min(16, Math.round(((weight ?? 0) * 30 || 2000) / GLASS)));

// Water: a glass that fills with every 250 ml, − and + beside it.
function WaterCard({ glasses, goal, onChange }: { glasses: number; goal: number; onChange: (n: number) => void }) {
  const k = useScale();
  const t = useTheme();
  const level = useRun(Math.min(1, glasses / Math.max(goal, 1)), 500);
  const litres = (glasses * GLASS) / 1000;
  const btn = { width: 44 * k, height: 44 * k, borderRadius: 100, alignItems: 'center' as const, justifyContent: 'center' as const };
  // The glass is a trapezoid 40 wide at the top and 30 at the bottom; the water is the same shape cut at its level.
  const y = 46 - 40 * level;
  const half = 15 + ((46 - y) / 40) * 5;
  return (
    <View>
      <Head icon="drop" color={WATER} title="Вода" note={`склянки по 250 мл · норма ${((goal * GLASS) / 1000).toLocaleString('uk-UA')} л`} />
      <View style={[s.row, { alignItems: 'center', gap: 14 * k, marginTop: 10 * k, padding: 12 * k, borderRadius: 20 * k, backgroundColor: t.glass }]}>
        <Svg width={48 * k} height={56 * k} viewBox="0 0 48 52">
          {level > 0.01 && <Path d={`M${24 - half} ${y}H${24 + half}L39 46H9Z`} fill={WATER} opacity={0.85} />}
          <Path d="M4 6H44L39 46H9Z" stroke={t.textSoft} strokeWidth={2} strokeLinejoin="round" fill="none" />
        </Svg>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: fontBold, fontSize: 22 * k, lineHeight: 26 * k, color: t.text }}>
            {litres.toLocaleString('uk-UA')} л
          </Text>
          <Text style={{ fontFamily: fontLight, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft }}>
            {glasses >= goal ? 'норма на сьогодні є' : `${glasses} з ${goal} склянок`}
          </Text>
        </View>
        <Tap onPress={() => glasses > 0 && onChange(glasses - 1)} accessibilityRole="button" accessibilityLabel="Мінус склянка води" style={[btn, { backgroundColor: t.glassStrong, opacity: glasses > 0 ? 1 : 0.35 }]}>
          <Text style={{ fontFamily: fontMedium, fontSize: 18 * k, lineHeight: 21 * k, color: t.text }}>−</Text>
        </Tap>
        <Tap onPress={() => onChange(glasses + 1)} accessibilityRole="button" accessibilityLabel="Плюс склянка води" style={[btn, { backgroundColor: WATER }]}>
          <Icon name="plus" size={18 * k} color="#0B2A44" soft={0} />
        </Tap>
      </View>
    </View>
  );
}

// A weigh-in: the number moves by 0.1 kg; saving it also updates the weight in the profile.
function WeighSheet({ open, start, onClose, onSave }: { open: boolean; start: number; onClose: () => void; onSave: (kg: number) => void }) {
  const k = useScale();
  const t = useTheme();
  const [kg, setKg] = useState(start);
  const [was, setWas] = useState(open);
  if (open !== was) {
    setWas(open);
    if (open) setKg(start);
  }
  const btn = { width: 52 * k, height: 52 * k, borderRadius: 100, backgroundColor: t.glassStrong, alignItems: 'center' as const, justifyContent: 'center' as const };
  const move = (d: number) => setKg((v) => Math.max(30, Math.min(250, Math.round((v + d) * 10) / 10)));
  return (
    <Sheet open={open} onClose={onClose}>
      <Text style={{ fontFamily: fontMedium, fontSize: 17 * k, lineHeight: 22 * k, color: t.text, textAlign: 'center' }}>Вага сьогодні</Text>
      <View style={[s.row, { alignItems: 'center', justifyContent: 'center', gap: 18 * k, marginTop: 8 * k }]}>
        <Tap onPress={() => move(-0.1)} accessibilityRole="button" accessibilityLabel="Менше на 100 грамів" style={btn}>
          <Text style={{ fontFamily: fontMedium, fontSize: 22 * k, color: t.text }}>−</Text>
        </Tap>
        <Text style={{ fontFamily: fontBold, fontSize: 34 * k, lineHeight: 40 * k, color: t.text, minWidth: 150 * k, textAlign: 'center' }}>{kg.toLocaleString('uk-UA', { minimumFractionDigits: 1 })} кг</Text>
        <Tap onPress={() => move(0.1)} accessibilityRole="button" accessibilityLabel="Більше на 100 грамів" style={btn}>
          <Text style={{ fontFamily: fontMedium, fontSize: 22 * k, color: t.text }}>+</Text>
        </Tap>
      </View>
      <View style={[s.row, { justifyContent: 'center', gap: 8 * k, marginTop: 12 * k }]}>
        {[-1, 1].map((d) => (
          <Tap key={d} onPress={() => move(d)} accessibilityRole="button" style={{ height: 36 * k, paddingHorizontal: 16 * k, borderRadius: 100, backgroundColor: t.glass, justifyContent: 'center' }}>
            <Text style={{ fontFamily: font, fontSize: 13 * k, color: t.text }}>{d > 0 ? '+1 кг' : '−1 кг'}</Text>
          </Tap>
        ))}
      </View>
      <Tap onPress={() => onSave(kg)} accessibilityRole="button" style={{ height: 48 * k, borderRadius: 100, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center', marginTop: 18 * k }}>
        <Text style={{ fontFamily: fontMedium, fontSize: 15 * k, color: t.bg[0] }}>Зберегти</Text>
      </Tap>
    </Sheet>
  );
}

function WeekArrow({ dir, onPress }: { dir: 1 | -1; onPress: () => void }) {
  const k = useScale();
  const t = useTheme();
  return (
    <Tap onPress={onPress} hitSlop={10} accessibilityRole="button" accessibilityLabel={dir < 0 ? 'Попередній тиждень' : 'Наступний тиждень'} style={{ width: 22 * k, height: 42 * k, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fontLight, fontSize: 22 * k, lineHeight: 26 * k, color: t.textSoft }}>{dir < 0 ? '‹' : '›'}</Text>
    </Tap>
  );
}

// Add to one meal: pick a dish or a product, then set portions or grams and see the calories before adding.
function AddSheet({
  meal,
  onClose,
  onRecipe,
  onFood,
  onScan,
  onPhoto,
  onRepeat,
}: {
  meal: string | null;
  onClose: () => void;
  onRecipe: (meal: string, r: Recipe, portions: number) => void;
  onFood: (meal: string, x: Food, grams: number) => void;
  onScan: (meal: string) => void;
  onPhoto: (meal: string) => void;
  onRepeat: (meal: string, e: Entry) => void;
}) {
  const k = useScale();
  const t = useTheme();
  const { products, diary, saved } = useStore();
  const [put, setPut] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [pick, setPick] = useState<Pick | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [was, setWas] = useState(false);
  // Start fresh each time the sheet opens; keep the last meal so the content stays while it slides away.
  if (meal && !was) {
    setWas(true);
    setLast(meal);
    setQuery('');
    setPick(null);
    setPut([]);
  }
  if (!meal && was) setWas(false);
  const cur = last ?? meal;
  if (!cur) return null;

  const txt = { fontFamily: font, fontSize: 15 * k, lineHeight: 18 * k, color: t.text };
  const group = { backgroundColor: t.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)', borderRadius: 16 * k, overflow: 'hidden' as const };
  const sep = { height: StyleSheet.hairlineWidth, backgroundColor: t.textSoft, marginLeft: 16 * k, opacity: 0.5 };
  const rowS = { paddingHorizontal: 16 * k, paddingVertical: 9 * k, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 * k };

  const choose = setPick;

  const mine = Object.values(products).reverse();
  const q = query.trim();
  const foods = q ? searchFoods(query, mine).slice(0, 30) : [];
  const dishes = q ? searchByName(allRecipes, query).slice(0, 12) : [];
  // What was eaten lately, newest first, each thing once: one tap puts it in again.
  const recent: Entry[] = [];
  for (const day of Object.keys(diary).sort().reverse()) {
    for (const e of [...diary[day]].reverse()) if (recent.length < 6 && !recent.some((x) => x.ref === e.ref && x.name === e.name)) recent.push(e);
  }
  // Our dishes when nothing is typed: the liked ones first.
  const ours = [...allRecipes.filter((r) => saved.includes(r.id)), ...allRecipes.filter((r) => !saved.includes(r.id) && isShown(r.id))].slice(0, 14);
  const head = { fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 16 * k, letterSpacing: 1.2 * k, color: t.textSoft, textTransform: 'uppercase' as const, marginTop: 18 * k, marginBottom: 8 * k };
  const tile = { flex: 1, height: 76 * k, borderRadius: 18 * k, padding: 12 * k, justifyContent: 'space-between' as const };

  return (
    <Sheet open={!!meal} onClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {!pick ? (
          <>
            <Text style={{ fontFamily: fontBold, fontSize: 20 * k, lineHeight: 26 * k, color: t.text }}>Що ти їси?</Text>
            {/* First, which meal: four tiles, the one whose plus was pressed is lit. */}
            <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 12 * k }}>
              {DIARY_MEALS.map((m) => {
                const sel = cur === m;
                return (
                  <Tap key={m} onPress={() => setLast(m)} accessibilityRole="tab" accessibilityState={{ selected: sel }} accessibilityLabel={m} style={{ flex: 1, height: 64 * k, borderRadius: 16 * k, alignItems: 'center', justifyContent: 'center', gap: 5 * k, backgroundColor: sel ? t.text : t.glass }}>
                    <Icon name={MEAL_ICON[m] ?? 'fork'} size={20 * k} color={sel ? t.bg[0] : t.textSoft} />
                    <Text style={{ fontFamily: sel ? fontMedium : font, fontSize: 12 * k, lineHeight: 14 * k, color: sel ? t.bg[0] : t.text }}>{m.toLowerCase()}</Text>
                  </Tap>
                );
              })}
            </View>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="знайти страву чи продукт"
              placeholderTextColor={t.textSoft}
              style={[txt, { backgroundColor: t.glass, borderRadius: 16 * k, paddingHorizontal: 16 * k, height: 48 * k, marginTop: 12 * k, outlineStyle: 'none' } as any]}
              autoCorrect={false}
              accessibilityLabel="Пошук"
            />
            <ScrollView style={{ maxHeight: 430 * k, marginTop: 10 * k }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {!q && (
                <>
                  {/* The two quick ways, each with its name. */}
                  <View style={{ flexDirection: 'row', gap: 8 * k }}>
                    <Tap onPress={() => onPhoto(cur)} accessibilityRole="button" style={[tile, { backgroundColor: KCAL }]}>
                      <Icon name="camera" size={22 * k} color="#3B1F00" />
                      <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: '#3B1F00' }}>Фото тарілки</Text>
                    </Tap>
                    <Tap onPress={() => onScan(cur)} accessibilityRole="button" style={[tile, { backgroundColor: t.glassStrong }]}>
                      <Icon name="receipt" size={22 * k} color={t.text} />
                      <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: t.text }}>Штрихкод</Text>
                    </Tap>
                    <Tap onPress={() => (onClose(), router.push('/map?eat=1'))} accessibilityRole="button" style={[tile, { backgroundColor: t.glassStrong }]}>
                      <Icon name="shop" size={22 * k} color={t.text} />
                      <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: t.text }}>У закладі</Text>
                    </Tap>
                  </View>
                  {recent.length > 0 && (
                    <>
                      <Text style={head}>Нещодавно</Text>
                      <View style={group}>
                        {recent.map((e, i) => {
                          const r = e.kind === 'recipe' ? byId(e.ref) : undefined;
                          const ok = put.includes(e.id);
                          return (
                            <View key={e.id}>
                              {i > 0 && <View style={sep} />}
                              <Tap
                                onPress={() => {
                                  onRepeat(cur, e);
                                  setPut([...put, e.id]);
                                }}
                                style={rowS}
                                accessibilityRole="button"
                                accessibilityLabel={`ще раз: ${e.name}`}
                              >
                                {r ? (
                                  <Dish recipe={r} size={36 * k} />
                                ) : (
                                  <View style={{ width: 36 * k, height: 36 * k, borderRadius: 100, backgroundColor: t.glassStrong, alignItems: 'center', justifyContent: 'center' }}>
                                    <Icon name="basket" size={16 * k} color={t.textSoft} />
                                  </View>
                                )}
                                <View style={{ flex: 1 }}>
                                  <Text style={[txt, { fontSize: 13 * k, lineHeight: 16 * k }]}>{e.name.toLowerCase()}</Text>
                                  <Text style={[txt, { fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft }]}>
                                    {e.kind === 'recipe' ? `${e.amount} порц.` : `${e.amount} г`} · {e.kcal} ккал
                                  </Text>
                                </View>
                                <View style={{ width: 32 * k, height: 32 * k, borderRadius: 100, backgroundColor: ok ? GREEN : t.glassStrong, alignItems: 'center', justifyContent: 'center' }}>
                                  <Icon name={ok ? 'check' : 'plus'} size={15 * k} color={ok ? '#0E3B1E' : t.text} soft={0} />
                                </View>
                              </Tap>
                            </View>
                          );
                        })}
                      </View>
                    </>
                  )}
                  <Text style={head}>Наші страви</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 * k }}>
                    {ours.map((r) => (
                      <Tap key={r.id} onPress={() => choose({ kind: 'recipe', r })} accessibilityRole="button" accessibilityLabel={`вибрати: ${r.name}`} style={{ width: 92 * k, alignItems: 'center', gap: 6 * k }}>
                        <Dish recipe={r} size={76 * k} />
                        <Text numberOfLines={2} style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: t.text, textAlign: 'center' }}>{shortName(r)}</Text>
                        <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 14 * k, color: t.textSoft }}>{r.kcal} ккал</Text>
                      </Tap>
                    ))}
                  </ScrollView>
                </>
              )}
              {!!q && dishes.length + foods.length === 0 && <Text style={[txt, { padding: 16 * k, color: t.textSoft }]}>нічого не знайшлося</Text>}
              {dishes.length > 0 && (
                <>
                  <Text style={[head, { marginTop: 6 * k }]}>Страви</Text>
                  <View style={group}>
                    {dishes.map((r, i) => (
                      <View key={r.id}>
                        {i > 0 && <View style={sep} />}
                        <Tap onPress={() => choose({ kind: 'recipe', r })} style={rowS} accessibilityRole="button" accessibilityLabel={`вибрати: ${r.name}`}>
                          <Dish recipe={r} size={36 * k} />
                          <Text style={[txt, { flex: 1, fontSize: 13 * k, lineHeight: 16 * k }]}>{r.name}</Text>
                          <Text style={[txt, { fontSize: 12 * k, color: t.textSoft }]}>{r.kcal} ккал</Text>
                        </Tap>
                      </View>
                    ))}
                  </View>
                </>
              )}
              {foods.length > 0 && (
                <>
                  <Text style={head}>Продукти</Text>
                  <View style={group}>
                    {foods.map((x, i) => (
                      <View key={x.id}>
                        {i > 0 && <View style={sep} />}
                        <Tap onPress={() => choose({ kind: 'food', x })} style={rowS} accessibilityRole="button" accessibilityLabel={`вибрати: ${x.name}`}>
                          <View style={{ flex: 1 }}>
                            <Text style={[txt, { fontSize: 13 * k, lineHeight: 16 * k }]}>{x.name}</Text>
                            <Text style={[txt, { fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft }]}>{x.cat}</Text>
                          </View>
                          <Text style={[txt, { fontSize: 12 * k, color: t.textSoft }]}>{x.kcal} ккал / 100 г</Text>
                        </Tap>
                      </View>
                    ))}
                  </View>
                </>
              )}
            </ScrollView>
          </>
        ) : (
          <Amount
            key={pick.kind === 'recipe' ? pick.r.id : pick.x.id}
            pick={pick}
            onAdd={(n) => {
              if (pick.kind === 'recipe') onRecipe(cur, pick.r, n);
              else onFood(cur, pick.x, n);
              onClose();
            }}
            onBack={() => setPick(null)}
          />
        )}
      </KeyboardAvoidingView>
    </Sheet>
  );
}

function GoalSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const k = useScale();
  const t = useTheme();
  const { goal, setGoal } = useStore();
  const [value, setValue] = useState('');
  const [was, setWas] = useState(false);
  if (open && !was) {
    setWas(true);
    setValue(String(goal));
  }
  if (!open && was) setWas(false);

  const n = Math.round(Number(value));
  const valid = Number.isFinite(n) && n >= 500 && n <= 10000;
  const txt = { fontFamily: font, fontSize: 15 * k, lineHeight: 18 * k, color: t.text };
  const group = { backgroundColor: t.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)', borderRadius: 16 * k };

  return (
    <Sheet open={open} onClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text style={[txt, { fontFamily: fontBold, fontSize: 20 * k, lineHeight: 23 * k }]}>Ціль на день</Text>
        <Text style={[txt, { color: t.textSoft, fontSize: 13 * k, marginBottom: 12 * k }]}>скільки ккал на день ти плануєш</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
          <TextInput
            value={value}
            onChangeText={setValue}
            keyboardType="number-pad"
            selectTextOnFocus
            accessibilityLabel="Ціль, ккал"
            style={[txt, group, { flex: 1, height: 52 * k, paddingHorizontal: 16 * k, fontSize: 20 * k, outlineStyle: 'none' } as any]}
          />
          <Text style={txt}>ккал</Text>
        </View>
        {!valid && <Text style={[txt, { fontSize: 12 * k, color: t.textSoft, marginTop: 6 * k }]}>від 500 до 10000</Text>}
        <Tap
          onPress={() => {
            setGoal(n);
            onClose();
          }}
          disabled={!valid}
          accessibilityRole="button"
          style={({ pressed }) => [s.pill, { height: 54 * k, marginTop: 16 * k, opacity: valid ? 1 : 0.4 }]}
        >
          <Text style={{ fontFamily: fontMedium, fontSize: 18 * k, color: white }}>Зберегти</Text>
        </Tap>
      </KeyboardAvoidingView>
    </Sheet>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row' },
  pill: { borderRadius: 100, backgroundColor: sage, alignItems: 'center', justifyContent: 'center', alignSelf: 'stretch' },
  seg: { borderRadius: 100, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
