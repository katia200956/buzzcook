import { addsNutrition } from '../data/addons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { ReactNode, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Text } from '../components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Ellipse, Line, Path } from 'react-native-svg';
import { Amount, Pick } from '../components/Amount';
import { DishPhotoSheet } from '../components/DishPhoto';
import { EdgeFade } from '../components/EdgeFade';
import { Glass } from '../components/Glass';
import { Dish } from '../components/Cover';
import { Scanner } from '../components/Scanner';
import { Lock } from '../components/Premium';
import { Screen } from '../components/Screen';
import { Sheet } from '../components/Sheet';
import { useScale } from '../components/scale';
import { Entry, useStore } from '../components/store';
import { allRecipes, byId, DAYS, DIARY_MEALS, dayKey, MONTHS, Recipe, weekKey } from '../data';
import { targetFor } from '../data/kbju';
import { searchByName } from '../data/find';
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
// The meal the + button adds to by default, from the time of day; the sheet lets you change it.
const mealNow = () => {
  const h = new Date().getHours();
  return h < 11 ? 'Сніданок' : h < 16 ? 'Обід' : h < 18 ? 'Перекус' : 'Вечеря';
};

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

// Empty day: a plate with a fork and a knife, in the text colour.
function PlateIcon({ size, color }: { size: number; color: string }) {
  return (
    <Svg width={size * 1.5} height={size} viewBox="0 0 48 32">
      <Circle cx={24} cy={16} r={13} stroke={color} strokeWidth={1.6} fill="none" />
      <Circle cx={24} cy={16} r={8.5} stroke={color} strokeWidth={1.2} fill="none" opacity={0.5} />
      <Path d="M5 4v8.5M3 4v6.5a2 2 0 0 0 4 0V4M5 12.5V28" stroke={color} strokeWidth={1.6} strokeLinecap="round" fill="none" />
      <Path d="M43 28V4c-2.6 1.6-3.6 5-3.6 9.5H43" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" fill="none" />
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
  const { premium, showPaywall, diary, goal, profile, planOf, addEntry, removeEntry, water, setWater } = useStore();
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
  const plus = () => (premium ? setAdding(mealNow()) : showPaywall(true));

  const txt = { fontFamily: font, color: t.text };
  const soft = t.textSoft;
  const track = t.glassStrong;
  const ink = t.text;
  const onInk = t.mode === 'dark' ? '#000000' : white;
  const top = Math.max(insets.top, 12 * k) + 8 * k; // the same line as SubPage's header
  const pageW = Math.min(width, 520);
  const dot = Math.min(42 * k, (pageW - 28 * k - 60 * k) / 7 - 6 * k);
  const big = Math.min(196 * k, pageW * 0.52);

  const macros = [
    { kind: 'c' as const, eaten: total.c, norm: target.c, word: 'вуглеводів' },
    { kind: 'f' as const, eaten: total.f, norm: target.f, word: 'жирів' },
    { kind: 'p' as const, eaten: total.p, norm: target.p, word: 'білків' },
  ];

  return (
    <Screen>
      <ScrollView contentContainerStyle={{ paddingTop: top + 52 * k, paddingBottom: insets.bottom + 110 * k, paddingHorizontal: 14 * k, maxWidth: 520, width: '100%', alignSelf: 'center' }} showsVerticalScrollIndicator={false}>
        <View style={{ paddingHorizontal: 6 * k, marginBottom: 8 * k }}>
          <Text style={{ fontFamily: fontLight, fontSize: 13 * k, color: soft }}>
            {date.getDate()} {MONTHS[date.getMonth()]} · {dayName(date)}
          </Text>
        </View>

        {/* The week: a small ring per day fills with that day's calories; tap a day to open it. */}
        <View style={[s.row, { alignItems: 'flex-start', justifyContent: 'space-between' }]}>
          <WeekArrow dir={-1} onPress={() => setDate(shift(date, -7))} />
          {LETTERS.map((letter, i) => {
            const d = shift(monday, i);
            const kc = sum(diary[dayKey(d)] ?? []).kcal;
            const sel = same(d, date);
            const isToday = same(d, now);
            const hit = kc >= goal * 0.9 && kc <= goal * 1.1;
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
                  {sel ? (
                    <View style={{ position: 'absolute', width: dot, height: dot, borderRadius: dot / 2, backgroundColor: ink }} />
                  ) : (
                    <View style={{ position: 'absolute', top: 0, left: 0, width: dot, height: dot }}>
                      <Arc size={dot} stroke={2.6 * k} value={kc / Math.max(goal, 1)} track={track} color={ink} />
                    </View>
                  )}
                  <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: sel ? onInk : t.text }}>{hit && !sel ? '✓' : d.getDate()}</Text>
                </View>
                <View style={{ minWidth: 20 * k, height: 18 * k, paddingHorizontal: 5 * k, borderRadius: 6 * k, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? ink : 'transparent' }}>
                  <Text style={{ fontFamily: isToday ? fontMedium : fontLight, fontSize: 12 * k, color: isToday ? onInk : soft }}>{letter}</Text>
                </View>
              </Tap>
            );
          })}
          <WeekArrow dir={1} onPress={() => setDate(shift(date, 7))} />
        </View>

        {/* The day: one big ring. Tap the middle to switch between "left" and "eaten". */}
        <View style={{ alignItems: 'center', marginTop: 12 * k }}>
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
              <Arc size={big} stroke={11 * k} value={total.kcal / Math.max(goal, 1)} track={track} color={ink} />
            </View>
            <Text style={[txt, { fontFamily: fontLight, fontSize: 13 * k, color: soft }]}>{showEaten ? 'З’їдено' : left >= 0 ? 'Залишилось' : 'Понад ціль'}</Text>
            <Text style={[txt, { fontFamily: fontBold, fontSize: 44 * k, lineHeight: 52 * k, letterSpacing: -1 * k }]} adjustsFontSizeToFit numberOfLines={1}>
              {showEaten ? total.kcal : Math.abs(left)}
            </Text>
            <Text style={[txt, { fontFamily: fontLight, fontSize: 13 * k, color: soft }]}>{showEaten ? `з ${goal} ккал` : 'ккал'}</Text>
          </Tap>
          <Tap onPress={() => setGoalOpen(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Змінити ціль на день" style={{ marginTop: 8 * k }}>
            <Text style={[txt, { fontFamily: fontLight, fontSize: 12.2 * k, color: soft }]}>
              з’їдено {total.kcal} · ціль {goal} ккал <Text style={{ textDecorationLine: 'underline' }}>змінити</Text>
            </Text>
          </Tap>
        </View>

        {/* What is left of each macro for the day. */}
        <View style={[s.row, { gap: 10 * k, marginTop: 14 * k }]}>
          {macros.map((m) => {
            const rest = m.norm - m.eaten;
            return (
              <View key={m.kind} style={{ flex: 1, gap: 7 * k }}>
                <View style={[s.row, { alignItems: 'center', gap: 5 * k }]}>
                  <MacroIcon kind={m.kind} size={14 * k} color={ink} />
                  <Text style={[txt, { fontFamily: fontMedium, fontSize: 15.8 * k }]}>{r0(Math.abs(rest))} г</Text>
                </View>
                <View style={{ height: 4 * k, borderRadius: 100, backgroundColor: track, overflow: 'hidden' }}>
                  <View style={{ width: `${Math.min(100, (m.eaten / Math.max(m.norm, 1)) * 100)}%`, height: '100%', borderRadius: 100, backgroundColor: ink }} />
                </View>
                <Text style={[txt, { fontFamily: fontLight, fontSize: 12 * k, lineHeight: 13.5 * k, color: soft }]}>
                  {m.word}
                  {'\n'}
                  {rest >= 0 ? 'залишилось' : 'понад норму'}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Two small cards under the calories: steps on the left (later, from the phone's health app), water on the right. */}
        <View style={[s.row, { gap: 10 * k, marginTop: 14 * k }]}>
          <StepsCard />
          <WaterCard glasses={water?.[key] ?? 0} goal={waterGoal(profile.weight)} onChange={(n) => {
              if (!premium) return showPaywall(true);
              setWater(key, n);
              buzz();
            }} />
        </View>

        {!premium && (
          <Tap onPress={() => showPaywall(true)} accessibilityRole="button" style={[s.row, { alignItems: 'center', gap: 8 * k, marginTop: 22 * k, padding: 14 * k, borderRadius: 18 * k, borderWidth: 1, borderColor: t.border }]}>
            <Lock still size={16} color={t.text} />
            <Text style={[txt, { flex: 1, fontSize: 12.2 * k, lineHeight: 15.8 * k }]}>записувати страви можна з Buzzcook+</Text>
          </Tap>
        )}

        {/* What was eaten, by meal. */}
        <View style={{ marginTop: 14 * k, gap: 10 * k }}>
          {entries.length === 0 ? (
            <View style={{ alignItems: 'center', paddingVertical: 4 * k, gap: 4 * k }}>
              <PlateIcon size={26 * k} color={ink} />
              <Text style={[txt, { fontFamily: fontMedium, fontSize: 14 * k, marginTop: 2 * k }]}>Страви ще не записані</Text>
              <Text style={[txt, { fontFamily: fontLight, fontSize: 12.2 * k, color: soft }]}>натисніть +, щоб додати першу</Text>
            </View>
          ) : (
            DIARY_MEALS.filter((meal) => entries.some((e) => e.meal === meal)).map((meal) => {
              const list = entries.filter((e) => e.meal === meal);
              return (
                <View key={meal} style={{ borderRadius: 20 * k, borderWidth: 1, borderColor: t.border, overflow: 'hidden' }}>
                  <View style={[s.row, { alignItems: 'center', paddingHorizontal: 14 * k, paddingTop: 12 * k, paddingBottom: 6 * k }]}>
                    <Text style={[txt, { flex: 1, fontFamily: fontMedium, fontSize: 14.4 * k }]}>{meal}</Text>
                    <Text style={[txt, { fontSize: 12.2 * k, color: soft }]}>{sum(list).kcal} ккал</Text>
                  </View>
                  {list.map((e) => (
                    <View key={e.id} style={[s.row, { alignItems: 'center', paddingHorizontal: 14 * k, paddingVertical: 9 * k, gap: 10 * k, borderTopWidth: StyleSheet.hairlineWidth, borderColor: t.border }]}>
                      <View style={{ flex: 1 }}>
                        <Text style={[txt, { fontSize: 13 * k, lineHeight: 15.8 * k }]} numberOfLines={2}>
                          {e.name.toLowerCase()}
                        </Text>
                        <Text style={[txt, { fontFamily: fontLight, fontSize: 12 * k, color: soft }]}>
                          {e.kind === 'recipe' ? `${e.amount} порц.` : `${e.amount} г`} · б {r0(e.p)} · ж {r0(e.f)} · в {r0(e.c)}
                        </Text>
                      </View>
                      <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k }]}>{e.kcal}</Text>
                      <Tap onPress={() => removeEntry(key, e.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Видалити: ${e.name}`}>
                        <Text style={[txt, { fontSize: 13 * k, color: soft }]}>✕</Text>
                      </Tap>
                    </View>
                  ))}
                </View>
              );
            })
          )}

          {/* Dishes from the week plan for this day that are not in the diary yet: one tap adds a portion. */}
          {planned.length > 0 && (
            <View style={{ gap: 8 * k, marginTop: 4 * k }}>
              <Text style={[txt, { fontFamily: fontLight, fontSize: 12.2 * k, color: soft, paddingHorizontal: 6 * k }]}>заплановано на цей день</Text>
              {planned.map(({ meal, label, r, add }) => (
                <Tap
                  key={label}
                  onPress={() => (premium ? addRecipe(meal, r, 1, add) : showPaywall(true))}
                  accessibilityRole="button"
                  accessibilityLabel={`Додати з плану: ${r.name}`}
                  style={[s.row, { alignItems: 'center', gap: 10 * k, padding: 8 * k, borderRadius: 18 * k, backgroundColor: t.glass }]}
                >
                  <View style={{ opacity: 0.5 }}>
                    <Dish recipe={r} size={44 * k} />
                  </View>
                  <View style={{ flex: 1, opacity: 0.6 }}>
                    <Text style={[txt, { fontFamily: fontLight, fontSize: 12 * k, color: soft }]}>{label.toLowerCase()}</Text>
                    <Text style={[txt, { fontSize: 13 * k, lineHeight: 15.8 * k }]} numberOfLines={2}>
                      {r.name.toLowerCase()}{premium ? ` · ${r0(r.kcal + addsNutrition(add).kcal)} ккал` : ''}
                    </Text>
                  </View>
                  <View style={{ width: 32 * k, height: 32 * k, borderRadius: 16 * k, backgroundColor: ink, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ fontFamily: fontMedium, fontSize: 18 * k, lineHeight: 21 * k, color: onInk }}>+</Text>
                  </View>
                </Tap>
              ))}
            </View>
          )}
        </View>

        <Text style={{ fontFamily: fontLight, fontSize: 12 * k, color: soft, textAlign: 'center', marginTop: 22 * k }}>калорії продуктів орієнтовні: USDA і Open Food Facts</Text>
      </ScrollView>

      {/* Content fades under the back button and the + instead of running into them (2026-12-05 review). */}
      <EdgeFade edge="top" height={top + 58 * k} />
      <EdgeFade edge="bottom" height={insets.bottom + 100 * k} />
      {/* Back to where the diary was opened from */}
      {/* Same header as the other screens opened from home (SubPage): round back button, title beside it. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', top, left: 20 * k, right: 20 * k, flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
        <Tap onPress={back} hitSlop={8} accessibilityRole="button" accessibilityLabel="Назад">
          <Glass radius={100} style={{ width: 40 * k, height: 40 * k, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 20 * k, lineHeight: 22 * k, color: t.text, marginTop: -2 * k }}>‹</Text>
          </Glass>
        </Tap>
        <Text style={{ flex: 1, fontFamily: fontBold, fontSize: 21.6 * k, lineHeight: 26 * k, color: t.text }}>Калорії</Text>
      </View>

      {/* The one way to add food: a big round + at the bottom. */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: insets.bottom + 22 * k, alignItems: 'center' }}>
        <Tap
          onPress={plus}
          accessibilityRole="button"
          accessibilityLabel="Додати страву"
          style={{ width: 64 * k, height: 64 * k, borderRadius: 32 * k, backgroundColor: sage, alignItems: 'center', justifyContent: 'center', borderWidth: t.mode === 'dark' ? 1 : 0, borderColor: 'rgba(255,255,255,0.35)', boxShadow: '0px 8px 20px rgba(0,0,0,0.3)' }}
        >
          <Text style={{ fontFamily: fontLight, fontSize: 34 * k, lineHeight: 38 * k, color: white, marginTop: -2 * k }}>+</Text>
        </Tap>
      </View>

      <AddSheet
        meal={adding}
        onClose={() => setAdding(null)}
        onRecipe={addRecipe}
        onFood={addFood}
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
    </Screen>
  );
}

// Water norm: about 30 ml per kg of body weight, in 250 ml glasses (8 glasses = 2 l without a weight).
const GLASS = 250;
const waterGoal = (weight?: number) => Math.max(6, Math.min(16, Math.round(((weight ?? 0) * 30 || 2000) / GLASS)));

function Card({ children }: { children: ReactNode }) {
  const k = useScale();
  const t = useTheme();
  return <View style={{ flex: 1, minHeight: 112 * k, padding: 12 * k, borderRadius: 20 * k, borderWidth: 1, borderColor: t.border, justifyContent: 'space-between' }}>{children}</View>;
}

// Steps: a place kept for the phone's health app (Apple Health / Health Connect), which needs the native app.
function StepsCard() {
  const k = useScale();
  const t = useTheme();
  return (
    <Card>
      <View style={[s.row, { alignItems: 'center', gap: 6 * k }]}>
        <Svg width={14 * k} height={14 * k} viewBox="0 0 16 16">
          <Ellipse cx={5} cy={5.5} rx={2.4} ry={3.6} fill={t.text} />
          <Ellipse cx={11} cy={9.5} rx={2.4} ry={3.6} fill={t.text} />
        </Svg>
        <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: t.text }}>Кроки</Text>
      </View>
      <Text style={{ fontFamily: fontBold, fontSize: 24 * k, color: t.textSoft }}>—</Text>
      <Text style={{ fontFamily: fontLight, fontSize: 12 * k, lineHeight: 13.5 * k, color: t.textSoft }}>скоро: кроки з програми «Здоров’я»</Text>
    </Card>
  );
}

// Water: glasses for the day, with − and +. Each filled drop is one glass of 250 ml.
function WaterCard({ glasses, goal, onChange }: { glasses: number; goal: number; onChange: (n: number) => void }) {
  const k = useScale();
  const t = useTheme();
  const onInk = t.mode === 'dark' ? '#000000' : white;
  const litres = (glasses * GLASS) / 1000;
  const btn = { width: 30 * k, height: 30 * k, borderRadius: 15 * k, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <Card>
      <View style={[s.row, { alignItems: 'center', gap: 6 * k }]}>
        {/* A glass, so it doesn't read as the fat drop above. */}
        <Svg width={14 * k} height={14 * k} viewBox="0 0 16 16">
          <Path d="M3 2h10l-1.3 12H4.3Z" stroke={t.text} strokeWidth={1.5} strokeLinejoin="round" fill="none" />
          <Path d="M3.9 7.5h8.2l-0.75 6.5H4.65Z" fill={t.text} />
        </Svg>
        <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: t.text, flex: 1 }}>Вода</Text>
        <Text style={{ fontFamily: fontLight, fontSize: 12 * k, color: t.textSoft }}>{litres.toLocaleString('uk-UA')} л</Text>
      </View>
      <View style={[s.row, { alignItems: 'center', justifyContent: 'space-between' }]}>
        <Tap onPress={() => glasses > 0 && onChange(glasses - 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Мінус склянка води" style={[btn, { borderWidth: 1, borderColor: t.border, opacity: glasses > 0 ? 1 : 0.35 }]}>
          <Text style={{ fontFamily: fontMedium, fontSize: 16 * k, lineHeight: 19 * k, color: t.text }}>−</Text>
        </Tap>
        <Text style={{ fontFamily: fontBold, fontSize: 24 * k, color: t.text }}>
          {glasses}
          <Text style={{ fontFamily: fontLight, fontSize: 12.2 * k, color: t.textSoft }}> / {goal}</Text>
        </Text>
        <Tap onPress={() => onChange(glasses + 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Плюс склянка води" style={[btn, { backgroundColor: t.text }]}>
          <Text style={{ fontFamily: fontMedium, fontSize: 16 * k, lineHeight: 19 * k, color: onInk }}>+</Text>
        </Tap>
      </View>
      <View style={[s.row, { gap: 3 * k }]}>
        {Array.from({ length: goal }, (_, i) => (
          <View key={i} style={{ flex: 1, height: 4 * k, borderRadius: 100, backgroundColor: i < glasses ? t.text : t.glassStrong }} />
        ))}
      </View>
      <Text style={{ fontFamily: fontLight, fontSize: 12 * k, color: t.textSoft }}>склянки по 250 мл</Text>
    </Card>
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
}: {
  meal: string | null;
  onClose: () => void;
  onRecipe: (meal: string, r: Recipe, portions: number) => void;
  onFood: (meal: string, x: Food, grams: number) => void;
  onScan: (meal: string) => void;
  onPhoto: (meal: string) => void;
}) {
  const k = useScale();
  const t = useTheme();
  const { products } = useStore();
  const [tab, setTab] = useState<'food' | 'recipe'>('food');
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
  }
  if (!meal && was) setWas(false);
  const cur = last ?? meal;
  if (!cur) return null;

  const txt = { fontFamily: font, fontSize: 15.1 * k, lineHeight: 18 * k, color: t.text };
  const group = { backgroundColor: t.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)', borderRadius: 16 * k, overflow: 'hidden' as const };
  const sep = { height: StyleSheet.hairlineWidth, backgroundColor: t.textSoft, marginLeft: 16 * k, opacity: 0.5 };
  const rowS = { paddingHorizontal: 16 * k, paddingVertical: 9 * k, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 * k };
  const input = [txt, group, { paddingHorizontal: 16 * k, height: 48 * k, outlineStyle: 'none' } as any];

  const choose = setPick;

  const mine = Object.values(products).reverse();
  const list = tab === 'food' ? searchFoods(query, mine) : searchByName(allRecipes, query);

  return (
    <Sheet open={!!meal} onClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Which meal it goes to: preset from the time of day, one tap to change. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 * k }}>
          {DIARY_MEALS.map((m) => (
            <Tap
              key={m}
              onPress={() => setLast(m)}
              accessibilityRole="tab"
              accessibilityState={{ selected: cur === m }}
              style={[s.seg, { height: 32 * k, paddingHorizontal: 14 * k, backgroundColor: cur === m ? t.text : 'transparent', borderColor: cur === m ? t.text : t.textSoft }]}
            >
              <Text style={[txt, { fontSize: 12.2 * k, color: cur === m ? (t.mode === 'dark' ? '#000000' : white) : t.text }, cur === m && { fontFamily: fontMedium }]}>{m.toLowerCase()}</Text>
            </Tap>
          ))}
        </ScrollView>

        {!pick ? (
          <>
            <View style={{ flexDirection: 'row', gap: 8 * k, marginVertical: 10 * k }}>
              {(
                [
                  ['food', 'продукти'],
                  ['recipe', 'страви'],
                ] as const
              ).map(([id, label]) => (
                <Tap
                  key={id}
                  onPress={() => setTab(id)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === id }}
                  style={[s.seg, { height: 38 * k, paddingHorizontal: 18 * k, backgroundColor: tab === id ? sage : 'transparent', borderColor: tab === id ? sage : t.textSoft }]}
                >
                  <Text style={[txt, tab === id && { color: white, fontFamily: fontMedium }]}>{label}</Text>
                </Tap>
              ))}
            </View>
            {tab === 'food' && (
              <View style={{ flexDirection: 'row', gap: 8 * k, marginBottom: 10 * k }}>
                <Tap
                  onPress={() => onScan(cur)}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.pill, { flex: 1, height: 48 * k }]}
                >
                  <Text style={{ fontFamily: fontMedium, fontSize: 15.8 * k, color: white }}>▥ штрихкод</Text>
                </Tap>
                <Tap
                  onPress={() => onPhoto(cur)}
                  accessibilityRole="button"
                  style={({ pressed }) => [s.pill, { flex: 1, height: 48 * k }]}
                >
                  <Text style={{ fontFamily: fontMedium, fontSize: 15.8 * k, color: white }}>Фото страви</Text>
                </Tap>
              </View>
            )}
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={tab === 'food' ? 'знайти продукт...' : 'знайти страву...'}
              placeholderTextColor={t.textSoft}
              style={input}
              autoCorrect={false}
              accessibilityLabel="Пошук"
            />
            <ScrollView style={{ maxHeight: 330 * k, marginTop: 10 * k }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={group}>
                {list.length === 0 && <Text style={[txt, { padding: 16 * k, color: t.textSoft }]}>нічого не знайшлося</Text>}
                {tab === 'food'
                  ? (list as Food[]).slice(0, 80).map((x, i) => (
                      <View key={x.id}>
                        {i > 0 && <View style={sep} />}
                        <Tap onPress={() => choose({ kind: 'food', x })} style={({ pressed }) => [rowS, pressed && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel={`вибрати: ${x.name}`}>
                          <View style={{ flex: 1 }}>
                            <Text style={txt} numberOfLines={2}>{x.name}</Text>
                            <Text style={[txt, { fontSize: 12 * k, lineHeight: 13 * k, color: t.textSoft }]}>{x.cat}</Text>
                          </View>
                          <Text style={[txt, { fontSize: 12.2 * k, color: t.textSoft }]}>{x.kcal} ккал / 100 г</Text>
                        </Tap>
                      </View>
                    ))
                  : (list as Recipe[]).map((r, i) => (
                      <View key={r.id}>
                        {i > 0 && <View style={sep} />}
                        <Tap onPress={() => choose({ kind: 'recipe', r })} style={({ pressed }) => [rowS, pressed && { opacity: 0.5 }]} accessibilityRole="button" accessibilityLabel={`вибрати: ${r.name}`}>
                          <Dish recipe={r} size={40 * k} />
                          <Text style={[txt, { flex: 1 }]} numberOfLines={2}>{r.name}</Text>
                          <Text style={[txt, { fontSize: 12.2 * k, color: t.textSoft }]}>{r.kcal} ккал</Text>
                        </Tap>
                      </View>
                    ))}
              </View>
              {tab === 'food' && list.length > 80 && (
                <Text style={[txt, { fontSize: 12.2 * k, color: t.textSoft, textAlign: 'center', marginTop: 8 * k }]}>ще {list.length - 80} · введіть назву, щоб знайти</Text>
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
  const txt = { fontFamily: font, fontSize: 15.1 * k, lineHeight: 18 * k, color: t.text };
  const group = { backgroundColor: t.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)', borderRadius: 16 * k };

  return (
    <Sheet open={open} onClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text style={[txt, { fontFamily: fontBold, fontSize: 20.2 * k, lineHeight: 23 * k }]}>Ціль на день</Text>
        <Text style={[txt, { color: t.textSoft, fontSize: 13 * k, marginBottom: 12 * k }]}>скільки ккал на день ти плануєш</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
          <TextInput
            value={value}
            onChangeText={setValue}
            keyboardType="number-pad"
            selectTextOnFocus
            accessibilityLabel="Ціль, ккал"
            style={[txt, group, { flex: 1, height: 52 * k, paddingHorizontal: 16 * k, fontSize: 20.2 * k, outlineStyle: 'none' } as any]}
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
          <Text style={{ fontFamily: fontMedium, fontSize: 18.7 * k, color: white }}>Зберегти</Text>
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
