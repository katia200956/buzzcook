import { headerTop } from '../../components/Header';
import { Image } from 'expo-image';
import { dur } from '../../data/dur';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { ComponentRef, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Text } from '../../components/Text';
import { Directions, Gesture, GestureDetector, ScrollView } from 'react-native-gesture-handler';
import Animated, { FadeIn, FadeInDown, FadeInRight, ZoomIn, SharedValue, Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { Plaque } from '../../components/Plaque';
import { Dish } from '../../components/Cover';
import { Screen } from '../../components/Screen';
import { Sheet } from '../../components/Sheet';
import { useScale } from '../../components/scale';
import { Slot, useStore } from '../../components/store';
import { byId, DAYS, isShown, MEALS, Recipe, recipes, shortDate, weekDates, weekKey, weekLabel, dayKey } from '../../data';
import { font, fontMedium, useTheme, fontBold, fontLight, cookGreen } from '../../theme';
import { Ring } from '../../components/Ring';
import { shortName } from '../../data/shortName';
import { dishCost, lineCost, uah } from '../../data/prices';
import { KbjuWeek } from '../../data/kbju';
import { passes, searchByName, searchByProducts } from '../../data/find';
import { FilterChips } from '../../components/FilterChips';
import { ADDONS, addonOf } from '../../data/addons';
import { buildDish } from '../../data/custom';
import { fmtQty, INGREDIENTS } from '../../data/pantry';
import { hhmm } from '../../data/profile';
import { Tap, toast } from '../../components/motion';
import { Icon, IconName } from '../../components/Icon';
import { Popover } from '../../components/Popover';

const SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'];
const HEADS = ['сніданок', 'обід', 'вечеря'];
const WEEK_NAMES: Record<number, string> = { [-1]: 'минулий тиждень', 0: 'цей тиждень', 1: 'наступний тиждень' };
const today = (new Date().getDay() + 6) % 7;
// Another dish for a slot, close to the one that is there: same meal, not in this week yet, about as long to cook.
// One of the few best for this person, so asking again gives another.
function another(ranked: { r: Recipe }[], meal: string, cur: Recipe | undefined, inWeek: string[]) {
  const cat = MEALS.includes(meal) ? meal : 'Перекус';
  const same = ranked.map((x) => x.r).filter((r) => r.id !== cur?.id && !inWeek.includes(r.id) && (r.cat === cat || (cat !== 'Сніданок' && cat !== 'Перекус' && (r.cat === 'Обід' || r.cat === 'Вечеря'))));
  const near = cur ? same.filter((r) => Math.abs(r.total - cur.total) <= 20) : same;
  const from = (near.length >= 3 ? near : same).slice(0, 6);
  return from[Math.floor(Math.random() * from.length)];
}
const HOLD = 380; // ms to hold a dish before it is picked up
const icon = {
  heart: require('../../../assets/icons/heart.svg'),
  heartFill: require('../../../assets/icons/heart-fill.svg'),
  bookmark: require('../../../assets/icons/bookmark.svg'),
  bookmarkFill: require('../../../assets/icons/bookmark-fill.svg'),
  replace: require('../../../assets/icons/replace.svg'),
  trash: require('../../../assets/icons/trash.svg'),
  open: require('../../../assets/icons/open.svg'),
  chevron: require('../../../assets/icons/chevron.svg'),
};
const buzz = () => Haptics.selectionAsync().catch(() => {});
const sameSlot = (a: Slot | null, b: Slot) => !!a && a.week === b.week && a.day === b.day && a.meal === b.meal;

type Drag = { slot: Slot; recipe: Recipe } | null;
const avg = (w: KbjuWeek, key: 'kcal' | 'p' | 'c' | 'f') => Math.round(w.days.reduce((a, d) => a + d[key], 0) / w.days.length);

// The week as a table: a row per day (with its date), a column per meal; a skipped meal is an empty cell.
// Arrows or a horizontal swipe switch between last, this and next week.
// Tap a dish for its actions sheet. Hold a dish to select it: it lights up and a bar with five
// actions appears. Hold and drag to move it onto another cell (they swap; an empty cell takes it).
export default function Plan() {
  const k = useScale();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const { planOf, premium, swapMeals, resetPlan, setMeal, liked, saved, toggleSaved, kbjuWeek, cooked, addRecipeToShop, profile, rank, filters, shop } = useStore();
  const [gen, setGen] = useState(0); // a new made-for-me week: the plates come in again
  const [menu, setMenu] = useState(false);
  const wandBtn = useRef<ComponentRef<typeof View>>(null);
  const [fit, setFit] = useState<KbjuWeek | null>(null);
  const [offset, setOffset] = useState(0);
  const [open, setOpen] = useState<{ slot: Slot; pick: boolean } | null>(null);
  // The menu of one dish: the rest of the screen goes dark and the choices come out beside the plate.
  const [dishMenu, setDishMenu] = useState<MenuAt | null>(null);
  const [ownFor, setOwnFor] = useState<Slot | null>(null);
  const [swapFrom, setSwapFrom] = useState<Slot | null>(null);
  const [selected, setSelected] = useState<Slot | null>(null);
  const [drag, setDrag] = useState<Drag>(null);
  // The whole day with all its options drops out of the arrow beside the day (Петя, 2026-12-21).
  const [dayPanel, setDayPanel] = useState<DayAt | null>(null);
  const rowRefs = useRef<(ComponentRef<typeof View> | null)[]>([]);
  const openDay = (d: number) => {
    buzz();
    const el = rowRefs.current[d];
    if (!el) return setDayPanel({ d, y: winH / 3, h: 0, from: {} });
    // Where the day's plates lie now: they fly from here into the day's list.
    const size = offset === 0 && d === today ? bigDish : dish;
    const from: DayAt['from'] = {};
    let left = MEALS.length;
    const done = () => el.measureInWindow((_x: number, y: number, _w: number, h: number) => setDayPanel({ d, y, h, from }));
    MEALS.forEach((meal, i) => {
      const cell = cells.current[d * 3 + i];
      if (!cell) return --left || done();
      cell.measureInWindow((x: number, y: number, w: number, h: number) => {
        from[meal] = { cx: x + w / 2, cy: y + (h - (size + 29 * k)) / 2 + size / 2, size };
        if (!--left) done();
      });
    });
  };
  const [adding, setAdding] = useState<Slot | null>(null);

  const tabBarTop = Math.max(insets.bottom - 4 * k, 18 * k) + 62 * k;
  // The whole week fits on one screen: the seven rows share what is left between the header and the tab bar.
  const topPad = headerTop(insets.top, k);
  // Today is the main row: taller, with big plates and a line under them (time, or «Готувати» on the next dish).
  const room = winH - topPad - 54 * k - 46 * k - 24 * k - tabBarTop - 8 * k;
  const BIG = 44 * k, FOOT = 28 * k;
  const rowH = Math.max(72 * k, Math.min(100 * k, (room - (offset === 0 ? BIG + FOOT : 0)) / 7));
  const dish = Math.min(60 * k, rowH - 38 * k);
  const bigDish = Math.min(92 * k, rowH + BIG - 38 * k);
  const week = weekKey(offset);
  const dates = weekDates(offset);
  const plan = planOf(week);
  const at = (day: string, meal: string) => {
    const id = plan.find((p) => p.day === day && p.meal === meal)?.recipe;
    return id && isShown(id) ? byId(id) : undefined;
  };
  // What the week costs, and the dishes still ahead: those go to the shopping list in one tap.
  const doneSlots = cooked[week] ?? [];
  const ahead = DAYS.flatMap((day, d) => (offset < 0 || (offset === 0 && d < today) ? [] : MEALS.filter((m) => !doneSlots.includes(`${day}|${m}`)).map((m) => at(day, m)?.id))).filter((x): x is string => !!x);
  const weekCost = DAYS.reduce((sum, day) => sum + MEALS.reduce((a, m) => a + (at(day, m) ? dishCost(at(day, m)!.id) : 0), 0), 0);
  const allToShop = () => {
    if (!ahead.length) return;
    buzz();
    shopWas.current = shop.filter((x) => !x.done).length;
    [...new Set(ahead)].forEach((id) => addRecipeToShop(id));
  };
  // After «У покупки»: say how much really went onto the list (what is at home or already listed is not added).
  const shopWas = useRef<number | null>(null);
  useEffect(() => {
    if (shopWas.current === null) return;
    const n = shop.filter((x) => !x.done).length - shopWas.current;
    shopWas.current = null;
    toast(n > 0 ? `У список додано продуктів: ${n}. Решта вже є вдома або в списку` : 'Нічого докуповувати: усе вже є вдома або в списку');
  }, [shop]);
  const planned = DAYS.reduce((n, day) => n + MEALS.filter((m) => at(day, m)).length, 0);
  const cookedN = DAYS.reduce((n, day) => n + MEALS.filter((m) => at(day, m) && doneSlots.includes(`${day}|${m}`)).length, 0);
  // The dish to cook next today: the first one not cooked yet whose time has not passed long ago.
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const todo = offset === 0 ? MEALS.filter((m) => at(DAYS[today], m) && !doneSlots.includes(`${DAYS[today]}|${m}`)) : [];
  const nextMeal = todo.find((m) => (profile.mealTimes[m] ?? 0) >= nowMin - 120) ?? todo[todo.length - 1];
  const fromRecipe = swapFrom && at(swapFrom.day, swapFrom.meal);
  const selRecipe = selected && at(selected.day, selected.meal);

  // Drag state lives on the UI thread: finger position, cell rectangles (window coordinates,
  // measured when a hold starts) and the index of the cell under the finger.
  // An open day unfolds right under its row; when the row sits low, the whole week slides up to make room.
  const lift = useSharedValue(0);
  const lifted = useAnimatedStyle(() => ({ flex: 1, transform: [{ translateY: -lift.value }] }));
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const hover = useSharedValue(-1);
  const rects = useSharedValue<number[][]>([]);
  const cells = useRef<(ComponentRef<typeof View> | null)[]>([]);
  const scroller = useRef<any>(null);
  const scrollY = useRef(0);

  const measure = () => {
    const out: number[][] = [];
    let left = cells.current.length;
    cells.current.forEach((v, i) =>
      v?.measureInWindow((x, y, w, h) => {
        out[i] = [x, y, w, h];
        if (--left === 0) rects.set(out);
      }),
    );
  };

  const goWeek = (to: number) => {
    if (to < -1 || to > 1) return;
    setSelected(null);
    setSwapFrom(null);
    setOffset(to);
  };

  const tap = (slot: Slot) => {
    if (selected) return setSelected(null);
    if (swapFrom) {
      if (!sameSlot(swapFrom, slot)) swapMeals(swapFrom, slot);
      return setSwapFrom(null);
    }
    const idx = DAYS.indexOf(slot.day) * 3 + MEALS.indexOf(slot.meal);
    const cell = MEALS.includes(slot.meal) && at(slot.day, slot.meal) ? cells.current[idx] : null;
    if (!cell) return setOpen({ slot, pick: false });
    const big = offset === 0 && DAYS.indexOf(slot.day) === today;
    cell.measureInWindow((x, y, w, h) => setDishMenu({ slot, x, y, w, h, dish: big ? bigDish : dish }));
  };
  const hold = (slot: Slot) => {
    measure();
    setSwapFrom(null);
    setSelected(slot);
    buzz();
  };
  // When the hold ends without a drag, make sure the action bar does not cover the dish.
  const release = (slot: Slot) => {
    if (!sameSlot(selected, slot)) return;
    const idx = DAYS.indexOf(slot.day) * 3 + MEALS.indexOf(slot.meal);
    cells.current[idx]?.measureInWindow((_x, y, _w, h) => {
      const barTop = winH - (tabBarTop + 12 * k + 124 * k);
      const overlap = y + h + 8 * k - barTop;
      if (overlap > 0) scroller.current?.scrollTo({ y: scrollY.current + overlap, animated: true });
    });
  };
  const dragStart = (slot: Slot) => {
    const recipe = at(slot.day, slot.meal);
    if (!recipe) return;
    setSelected(null);
    setDrag({ slot, recipe });
  };
  const drop = (idx: number) => {
    if (drag && idx >= 0) {
      const to = { week, day: DAYS[Math.floor(idx / 3)], meal: MEALS[idx % 3] };
      if (!sameSlot(drag.slot, to)) {
        swapMeals(drag.slot, to);
        buzz();
      }
    }
    setDrag(null);
  };

  // A quick swipe up on a plate: another similar dish flies in.
  const swapOne = (slot: Slot) => {
    const next = another(rank(recipes.filter((x) => passes(x, filters))), slot.meal, at(slot.day, slot.meal), plan.map((x) => x.recipe));
    if (!next) return;
    buzz();
    setMeal(slot, next.id);
  };

  // Cells get stable handlers so their gestures are not rebuilt mid-drag; the latest logic sits in a ref.
  const latest = useRef({ tap, hold, release, dragStart, drop, swapOne });
  useEffect(() => {
    latest.current = { tap, hold, release, dragStart, drop, swapOne };
  });
  const api = useMemo(
    () => ({
      tap: (s: Slot) => latest.current.tap(s),
      hold: (s: Slot) => latest.current.hold(s),
      release: (s: Slot) => latest.current.release(s),
      dragStart: (s: Slot) => latest.current.dragStart(s),
      drop: (i: number) => latest.current.drop(i),
      swapOne: (s: Slot) => latest.current.swapOne(s),
    }),
    [],
  );

  const weekSwipe = useMemo(
    () =>
      Gesture.Simultaneous(
        Gesture.Fling().direction(Directions.LEFT).runOnJS(true).onEnd(() => goWeek(offset + 1)),
        Gesture.Fling().direction(Directions.RIGHT).runOnJS(true).onEnd(() => goWeek(offset - 1)),
      ),
    [offset],
  );

  const ghost = useAnimatedStyle(() => ({
    transform: [{ translateX: dragX.get() - 36 * k }, { translateY: dragY.get() - 36 * k }, { scale: 1.08 }],
  }));

  const txt = { fontFamily: font, color: '#FFFFFF' };

  const actions: { label: string; icon: number; run: () => void }[] = selRecipe
    ? [
        { label: 'Зберегти', icon: saved.includes(selRecipe.id) ? icon.bookmarkFill : icon.bookmark, run: () => toggleSaved(selRecipe.id) },
        {
          label: 'змінити',
          icon: icon.replace,
          run: () => {
            setOpen({ slot: selected!, pick: true });
            setSelected(null);
          },
        },
        {
          label: 'видалити',
          icon: icon.trash,
          run: () => {
            setMeal(selected!, null);
            setSelected(null);
          },
        },
        {
          label: 'відкрити',
          icon: icon.open,
          run: () => {
            setSelected(null);
            router.push(`/recipe/${selRecipe.id}`);
          },
        },
      ]
    : [];

  return (
    <Screen>
      <Animated.View style={lifted}>
      <ScrollView
        ref={scroller}
        onScroll={(e) => {
          scrollY.current = e.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={32}
        scrollEnabled={!drag}
        contentContainerStyle={{ paddingTop: topPad, paddingBottom: selected ? 260 * k : tabBarTop + 8 * k, paddingHorizontal: 8 * k }}
        showsVerticalScrollIndicator={false}
      >
        {/* Week switcher: only last, this and next week. */}
        <View style={[s.row, { alignItems: 'center', marginBottom: 10 * k, gap: 8 * k }]}>
          <WeekArrow dir={-1} disabled={offset <= -1} onPress={() => goWeek(offset - 1)} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontFamily: fontBold, fontSize: 22 * k, lineHeight: 26 * k, color: t.text }}>План тижня</Text>
            <Text style={{ fontFamily: fontLight, fontSize: 11.5 * k, lineHeight: 15 * k, color: t.textSoft }}>{weekLabel(offset)} · {offset === 0 && planned ? `приготовано ${cookedN} з ${planned}` : WEEK_NAMES[offset]}</Text>
          </View>
          <WeekArrow dir={1} disabled={offset >= 1} onPress={() => goWeek(offset + 1)} />
        </View>

        {/* Two things to do with the whole week: have it made for me, and buy for it. */}
        <View style={[s.row, { gap: 8 * k, marginBottom: 10 * k }]}>
          <Tap ref={wandBtn} onPress={() => (buzz(), setMenu(true))} accessibilityRole="button" accessibilityLabel="Скласти план під мене"
            style={({ pressed }) => ({ height: 36 * k, paddingHorizontal: 14 * k, borderRadius: 100, backgroundColor: '#3A3A3C', flexDirection: 'row', alignItems: 'center', gap: 6 * k, opacity: pressed ? 0.7 : 1 })}>
            <Icon name="wand" size={17 * k} color="#FFFFFF" />
            <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k }]}>Під мене</Text>
          </Tap>
          <Tap onPress={allToShop} disabled={!ahead.length} accessibilityRole="button" accessibilityLabel="Додати продукти на тиждень у список покупок"
            style={({ pressed }) => ({ flex: 1, height: 36 * k, paddingHorizontal: 14 * k, borderRadius: 100, backgroundColor: '#2C2C2E', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 * k, opacity: !ahead.length ? 0.5 : pressed ? 0.7 : 1 })}>
            <Icon name="cart" size={17 * k} color="#FFFFFF" />
            <Text numberOfLines={1} style={[txt, { fontSize: 13 * k }]}>У покупки{weekCost > 0 ? ` · ≈${uah(Math.round(weekCost / 10) * 10)}` : ''}</Text>
          </Tap>
        </View>

        {swapFrom && (
          <Plaque radius={16 * k} style={{ marginBottom: 10 * k, borderWidth: 1.5, borderColor: '#FFFFFF' }}>
            <View style={[s.row, { paddingHorizontal: 14 * k, paddingVertical: 10 * k, gap: 10 * k }]}>
              <Text style={[txt, { flex: 1, fontSize: 13 * k, lineHeight: 15.1 * k }]}>
                обери клітинку, з якою поміняти «{fromRecipe?.name.toLowerCase()}»
              </Text>
              <Tap onPress={() => setSwapFrom(null)} hitSlop={10} accessibilityRole="button">
                <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k, opacity: 0.8 }]}>Скасувати</Text>
              </Tap>
            </View>
          </Plaque>
        )}

        {/* touchAction pan-y: on the web the swipe and the cells must still let the page scroll up and down. */}
        <GestureDetector gesture={weekSwipe} touchAction="pan-y">
          <Animated.View key={`${week}:${gen}`} entering={FadeIn.duration(180)}>
            <View>
              <View style={[s.row, { height: 24 * k }]}>
                <View style={{ width: 36 * k }} />
                {HEADS.map((h) => (
                  <Text key={h} style={[txt, s.head, { fontSize: 12 * k, lineHeight: 16 * k }]}>
                    {h}
                  </Text>
                ))}
                <View style={{ width: 28 * k }} />
              </View>

              {DAYS.map((day, d) => {
                const isToday = offset === 0 && d === today;
                const past = offset < 0 || (offset === 0 && d < today);
                const unfolded = isToday;
                // The opened day unfolds right here, in the plan, and pushes the days below it down.
                if (dayPanel?.d === d)
                  return (
                    <DayPanel
                      key={day}
                      week={week}
                      at={dayPanel}
                      date={dates[d]}
                      isToday={isToday}
                      onClose={() => setDayPanel(null)}
                      onSwap={(slot) => (setDayPanel(null), setSwapFrom(slot))}
                      onGrow={(h) => {
                        const over = dayPanel.y + h - (winH - tabBarTop - 8 * k);
                        if (over > 0) setTimeout(() => scroller.current?.scrollTo({ y: scrollY.current + over, animated: true }), 400);
                      }}
                    />
                  );
                return (
                  <View key={day} ref={(v) => { rowRefs.current[d] = v; }} style={[{ borderRadius: 22 * k }, unfolded && { backgroundColor: '#2C2C2E' }, past && { opacity: 0.7 }]}>
                  <View style={[s.row, { height: unfolded ? rowH + BIG : rowH }]}>
                    <Tap
                      onPress={() => openDay(d)}
                      accessibilityRole="button"
                      accessibilityLabel={`Відкрити день: ${day}`}
                      style={({ pressed }) => ({ width: 36 * k, alignItems: 'center', justifyContent: 'center', gap: 3 * k, opacity: pressed ? 0.5 : 1 })}
                    >
                      {/* The ring around the day fills as its dishes get cooked. */}
                      <View style={{ width: 32 * k, height: 32 * k, alignItems: 'center', justifyContent: 'center' }}>
                        <View style={{ position: 'absolute' }}>
                          <Ring size={32 * k} width={2.5 * k} value={MEALS.filter((m) => doneSlots.includes(`${day}|${m}`)).length / 3} track="rgba(255,255,255,0.14)" color="#4ADE80" />
                        </View>
                        <View style={{ width: 24 * k, height: 24 * k, borderRadius: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: isToday ? '#FFFFFF' : 'transparent' }}>
                          <Text style={[txt, { fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k }, isToday && { color: '#1C1C1E' }]}>{SHORT[d]}</Text>
                        </View>
                      </View>
                      <Text style={[txt, { fontSize: 12 * k, lineHeight: 14 * k, opacity: 0.6 }]}>{shortDate(dates[d])}</Text>
                    </Tap>
                    {MEALS.map((meal, m) => {
                      const slot = { week, day, meal };
                      const idx = d * 3 + m;
                      return (
                        <PlanCell
                          key={meal}
                          slot={slot}
                          idx={idx}
                          recipe={at(day, meal)}
                          dish={unfolded ? bigDish : dish}
                          done={doneSlots.includes(`${day}|${meal}`)}
                          liked={!!at(day, meal) && liked.includes(at(day, meal)!.id)}
                          selected={sameSlot(selected, slot) || sameSlot(swapFrom, slot)}
                          dimmed={sameSlot(drag?.slot ?? null, slot)}
                          cellRef={(v) => {
                            cells.current[idx] = v;
                          }}
                          onTap={api.tap}
                          onHold={api.hold}
                          onRelease={api.release}
                          onDragStart={api.dragStart}
                          onDrop={api.drop}
                          onFling={api.swapOne}
                          dragX={dragX}
                          dragY={dragY}
                          hover={hover}
                          rects={rects}
                        />
                      );
                    })}
                    {/* More than three meals a day: extra ones sit here as small plates, the plus adds another (Петя, 2026-12-21). */}
                    {(() => {
                      const more = plan.filter((p) => p.day === day && !MEALS.includes(p.meal) && isShown(p.recipe));
                      return (
                        <View style={{ width: 28 * k, alignItems: 'center', justifyContent: 'center', gap: 4 * k }}>
                          {more.map((p) => (
                            <Tap key={p.meal} onPress={(e: any) => {
                              buzz();
                              const slot = { week, day, meal: p.meal };
                              const el = e?.currentTarget;
                              // The small plate says where it is, so its menu opens right beside it.
                              if (el?.measureInWindow) el.measureInWindow((x: number, y: number, w: number, h: number) => setDishMenu({ slot, x, y, w, h, dish: 56 * k, small: true }));
                              else if (el?.getBoundingClientRect) {
                                const b = el.getBoundingClientRect();
                                setDishMenu({ slot, x: b.left, y: b.top, w: b.width, h: b.height, dish: 56 * k, small: true });
                              } else setOpen({ slot, pick: false });
                            }} hitSlop={4} accessibilityRole="button" accessibilityLabel={`${day}, ${p.meal.toLowerCase()}: ${byId(p.recipe)?.name}`}>
                              <Dish recipe={byId(p.recipe)!} size={24 * k} />
                            </Tap>
                          ))}
                          {/* The arrow down: the whole day drops out of it. */}
                          <Tap onPress={() => openDay(d)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Показати весь день: ${day}`}
                            style={({ pressed }) => ({ width: 26 * k, height: 26 * k, borderRadius: 100, backgroundColor: '#3A3A3C', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                            <Image source={icon.chevron} style={{ width: 14 * k, height: 14 * k, transform: [{ rotate: '90deg' }] }} />
                          </Tap>
                        </View>
                      );
                    })()}
                  </View>
                  {unfolded && (
                    <View style={[s.row, { height: FOOT, alignItems: 'flex-start' }]}>
                      <View style={{ width: 36 * k }} />
                      {MEALS.map((meal) => {
                        const r = at(day, meal);
                        const isDone = doneSlots.includes(`${day}|${meal}`);
                        return (
                          <View key={meal} style={{ flex: 1, alignItems: 'center' }}>
                            {r && isToday && meal === nextMeal ? (
                              <Tap onPress={() => (buzz(), router.push(`/recipe/${r.id}`))} accessibilityRole="button" accessibilityLabel={`Готувати: ${r.name}`} hitSlop={6}
                                style={({ pressed }) => ({ height: 22 * k, paddingHorizontal: 12 * k, borderRadius: 100, backgroundColor: cookGreen, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
                                <Text style={[txt, { fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k }]}>Готувати</Text>
                              </Tap>
                            ) : r ? (
                              <Text style={[txt, { fontSize: 12 * k, lineHeight: 20 * k, color: isDone ? '#4ADE80' : '#FFFFFF', opacity: isDone ? 1 : 0.55 }]}>{isDone ? 'приготовано' : dur(r.total)}</Text>
                            ) : null}
                          </View>
                        );
                      })}
                      <View style={{ width: 28 * k }} />
                    </View>
                  )}
                </View>
                );
              })}
            </View>
          </Animated.View>
        </GestureDetector>

        {fit && fit.days.length > 0 && (
          <Animated.View entering={FadeIn.duration(200)} style={{ alignItems: 'center', marginTop: 10 * k, paddingHorizontal: 10 * k }}>
            <Text style={{ fontFamily: fontLight, fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft, textAlign: 'center' }}>
              {premium
                ? `Ціль на день ${fit.target.kcal} ккал · Б ${fit.target.p} · Ж ${fit.target.f} · В ${fit.target.c}\nвийшло в середньому ${avg(fit, 'kcal')} ккал · Б ${avg(fit, 'p')} · Ж ${avg(fit, 'f')} · В ${avg(fit, 'c')}`
                : 'План складено під твою норму. Калорії і БЖУ видно в Buzzcook+'}
            </Text>
          </Animated.View>
        )}
      </ScrollView>
      </Animated.View>

      {/* The held dish follows the finger. */}
      {drag && (
        <Animated.View pointerEvents="none" style={[s.ghost, ghost]}>
          <Dish recipe={drag.recipe} size={72 * k} />
        </Animated.View>
      )}

      {/* Actions for the held dish, just above the tab bar. */}
      {selected && selRecipe && (
        <Animated.View
          // No exit animation: a fading bar would keep catching taps meant for the cells under it.
          entering={FadeInDown.duration(200)}
          style={{ position: 'absolute', left: 14 * k, right: 14 * k, bottom: tabBarTop + 12 * k, zIndex: 20 }}
        >
          <Plaque radius={22 * k} style={{ borderWidth: 1.5, borderColor: '#FFFFFF' }}>
            <View style={[s.row, { alignItems: 'center', paddingHorizontal: 14 * k, paddingTop: 10 * k, gap: 8 * k }]}>
              <Text numberOfLines={1} style={[txt, { flex: 1, fontFamily: fontMedium, fontSize: 14 * k }]}>
                {selRecipe.name}
              </Text>
              <Tap onPress={() => setSelected(null)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Зняти виділення">
                <Text style={[txt, { fontSize: 14 * k, opacity: 0.7 }]}>✕</Text>
              </Tap>
            </View>
            <View style={[s.row, { paddingHorizontal: 6 * k, paddingVertical: 8 * k }]}>
              {actions.map((a) => (
                <Tap
                  key={a.label}
                  onPress={a.run}
                  accessibilityRole="button"
                  accessibilityLabel={a.label}
                  style={({ pressed }) => [s.action, { gap: 4 * k, paddingVertical: 6 * k }]}
                >
                  <Image source={a.icon} style={{ width: 24 * k, height: 24 * k }} />
                  <Text style={[txt, { fontSize: 10.1 * k, opacity: 0.85 }]}>{a.label}</Text>
                </Tap>
              ))}
            </View>
          </Plaque>
        </Animated.View>
      )}

      {/* The week's menu opens from its button at the top. */}
      <Popover open={menu} onClose={() => setMenu(false)} anchor={wandBtn}>
        {(
          [
            ['Скласти план під мене', 'під твою норму, алергії, бюджет і час; ще раз для іншого варіанту', 'wand', () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {}); setFit(kbjuWeek(week)); setGen((n) => n + 1); toast('План складено під тебе'); }],
            ['Повернути звичайний план', 'той, що був спочатку', 'replace', () => { setFit(null); resetPlan(week); }],
          ] as [string, string, IconName, () => void][]
        ).map(([label, sub, ic, go], i) => (
          <Tap key={label} onPress={() => { setMenu(false); setTimeout(go, 120); }} accessibilityRole="button"
            style={({ pressed }) => ({ minHeight: 56 * k, flexDirection: 'row', alignItems: 'center', gap: 10 * k, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: t.textSoft, opacity: pressed ? 0.5 : 1 })}>
            <Icon name={ic} size={20 * k} color={t.text} />
            <View style={{ flex: 1 }}>
              <Text style={{ fontFamily: fontMedium, fontSize: 15 * k, color: t.text }}>{label}</Text>
              <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft }}>{sub}</Text>
            </View>
          </Tap>
        ))}
      </Popover>

      <AddSheet slot={adding} onClose={() => setAdding(null)} />

      <CellMenu
        at={dishMenu}
        onClose={() => setDishMenu(null)}
        onPick={(slot) => {
          setDishMenu(null);
          setOpen({ slot, pick: true });
        }}
        onAdd={(slot) => {
          setDishMenu(null);
          setAdding(slot);
        }}
        onOwn={(slot) => {
          setDishMenu(null);
          setOwnFor(slot);
        }}
        onSwap={(slot) => {
          setDishMenu(null);
          setSwapFrom(slot);
        }}
      />

      <OwnDishSheet open={ownFor !== null} week={week} day={ownFor?.day ?? DAYS[0]} taken={DAY_MEALS.filter((m) => m !== ownFor?.meal)} onClose={() => setOwnFor(null)} />

      <CellSheet
        slot={open?.slot ?? null}
        pick={open?.pick ?? false}
        onClose={() => setOpen(null)}
        onSwap={(slot) => {
          setOpen(null);
          setSwapFrom(slot);
        }}
      />
    </Screen>
  );
}

// The order meals come in during a day; the first three are the plan table's columns.
const EXTRA_TIMES: Record<string, number> = { 'Другий сніданок': 10 * 60 + 30, Перекус: 16 * 60 };
const DAY_MEALS = ['Сніданок', 'Другий сніданок', 'Обід', 'Перекус', 'Вечеря'];

const TITLE = '#title';
type DayAt = { d: number; y: number; h: number; from: Record<string, { cx: number; cy: number; size: number }> };

// A plate of the day's list that starts where it lay in the week's row and flies to its place.
function FlyPlate({ p, d, span = [0, 1], children }: { p: SharedValue<number>; d?: { dx: number; dy: number; s: number }; span?: [number, number]; children: ReactNode }) {
  const [start, len] = span;
  const st = useAnimatedStyle(() => {
    const x = Math.min(1, Math.max(0, (p.value - start) / len));
    const q = (1 - x) * (1 - x) * (1 - x); // eases out: quick start, soft landing
    return d
      ? { opacity: 1, transform: [{ translateX: d.dx * q }, { translateY: d.dy * q }, { scale: 1 + (d.s - 1) * q }] }
      : { opacity: p.value > 0.99 ? 1 : 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
  });
  return <Animated.View style={[{ zIndex: 2 }, st]}>{children}</Animated.View>;
}

// One whole day, dropped out of the arrow beside it: totals, every meal with its photo and time,
// the pencil with its choices, and a plus for one more meal. The rest of the screen goes dark behind it.
function DayPanel({ week, at, date, isToday, onClose, onSwap, onGrow }: { onGrow: (h: number) => void; week: string; at: DayAt | null; date: Date | null; isToday: boolean; onClose: () => void; onSwap: (s: Slot) => void }) {
  const k = useScale();
  const t = useTheme();
  const { planOf, profile, cooked, visits } = useStore();
  // A meal eaten out that day shows in its row: where it was.
  const outAt = (meal: string) => (date ? visits.find((v) => v.day === dayKey(date) && v.meal === meal)?.name : undefined);
  const [cell, setCell] = useState<Slot | null>(null);
  const [adding, setAdding] = useState<Slot | null>(null);
  const [own, setOwn] = useState<string | null>(null); // the meal an own dish is made for
  const [pick, setPick] = useState(false);
  // The pencil beside a dish opens the same menu as a tap on the dish in the week.
  const [menu, setMenu] = useState<MenuAt | null>(null);
  const plates = useRef<Record<string, ComponentRef<typeof View> | null>>({});
  const [ph, setPh] = useState(0);
  // The day takes the place of its own row and grows down from it: the row's plates line up in a column.
  // Plates keep the size they have in the week (the big ones of today a little smaller, to fit three rows).
  const plate = (meal: string) => Math.min(at?.from[meal]?.size ?? 52 * k, 72 * k);
  const tall = useSharedValue(at?.h ?? 0);
  const grow = useAnimatedStyle(() => ({ height: tall.value }));
  const fly = useSharedValue(0);
  const [moves, setMoves] = useState<Record<string, { dx: number; dy: number; s: number }> | null>(null);
  useEffect(() => {
    if (!at || !ph) return;
    tall.set(withTiming(ph, { duration: 520 }));
    onGrow(ph);
    const out: Record<string, { dx: number; dy: number; s: number }> = {};
    // The day's name flies from its round sign at the left edge of the row to the middle of the title line.
    const src: DayAt['from'] = { ...at.from, [TITLE]: { cx: 30 * k, cy: at.y + at.h / 2, size: 0 } };
    const meals = Object.keys(src).filter((m) => plates.current[m]);
    let left = meals.length;
    const go = () => {
      setMoves(out);
      fly.value = 0;
      fly.value = withTiming(1, { duration: 900, easing: Easing.linear });
    };
    if (!left) return go();
    meals.forEach((m) =>
      plates.current[m]!.measureInWindow((x, y, w, h) => {
        const f = src[m];
        out[m] = { dx: f.cx - (x + w / 2), dy: f.cy - (y + h / 2), s: m === TITLE ? 0.5 : f.size / plate(m) };
        if (!--left) go();
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ph, at?.d]);
  if (!at) return null;
  const d = at.d;
  const day = DAYS[d];
  const items = planOf(week)
    .filter((p) => p.day === day && isShown(p.recipe))
    .map((p) => ({ meal: p.meal, r: byId(p.recipe)!, add: p.add ?? [] }))
    .filter((x) => x.r);
  const timeOf = (meal: string) => profile.mealTimes[meal] ?? EXTRA_TIMES[meal];
  const rows = DAY_MEALS.filter((m) => MEALS.includes(m) || items.some((x) => x.meal === m)).map((m) => ({ meal: m, r: items.find((x) => x.meal === m)?.r, add: items.find((x) => x.meal === m)?.add ?? [] }));
  const extras = DAY_MEALS.filter((m) => !rows.some((x) => x.meal === m));
  const got = items.map((x) => x.r);
  const total = (f: (r: Recipe, add: [string, number][]) => number) => Math.round(items.reduce((a, x) => a + f(x.r, x.add), 0));
  const addCost = (add: [string, number][]) => add.reduce((a, [key, n]) => a + lineCost(key, n), 0);
  const portion = (r: Recipe, add: [string, number][] = []) => dishCost(r.id) / Math.max(1, r.serv || 1) + addCost(add);
  const addText = (add: [string, number][]) => add.map(([key, n]) => `+ ${INGREDIENTS[key]?.name ?? key} ${fmtQty(n, INGREDIENTS[key]?.unit ?? 'г')}`.trim()).join(', ');
  const isDone = (meal: string) => (cooked[week] ?? []).includes(`${day}|${meal}`);
  // One green button a day: the next dish that is not cooked yet.
  const next = isToday ? rows.find((x) => x.r && !isDone(x.meal))?.meal : undefined;
  const dateText = date ? date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' }) : '';
  const txt = { fontFamily: font, color: t.text };

  return (
    <>
      <Animated.View style={[{ borderRadius: 22 * k, backgroundColor: '#2C2C2E', overflow: 'hidden' }, grow]}>
          <View onLayout={(e) => setPh(e.nativeEvent.layout.height)} style={{ position: 'absolute', left: 0, right: 0, top: 0, opacity: ph && moves ? 1 : 0 }}>
            <View style={{ padding: 12 * k, gap: 10 * k }}>
              <View style={{ height: 34 * k, alignItems: 'center', justifyContent: 'center' }}>
                <FlyPlate p={fly} d={moves?.[TITLE]} span={[0, 0.4]}>
                  <View ref={(el) => { plates.current[TITLE] = el; }} collapsable={false}>
                    <Text numberOfLines={1} style={[txt, { fontFamily: fontBold, fontSize: 18 * k, lineHeight: 24 * k }]}>{day}, {dateText}</Text>
                  </View>
                </FlyPlate>
                <Tap onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Згорнути день"
                  style={{ position: 'absolute', right: 0, width: 32 * k, height: 32 * k, borderRadius: 100, backgroundColor: '#3A3A3C', alignItems: 'center', justifyContent: 'center' }}>
                  <Image source={icon.chevron} style={{ width: 14 * k, height: 14 * k, transform: [{ rotate: '-90deg' }] }} />
                </Tap>
              </View>
      {/* Meals as one block of light rows: the plate, what and when, and one action on the right. */}
      <View style={{ borderRadius: 22 * k, backgroundColor: 'rgba(255,255,255,0.06)' }}>
        {rows.map(({ meal, r, add }, i) => {
          const when = timeOf(meal);
          const label = `${meal.toLowerCase()}${when !== undefined ? ` · ${hhmm(when)}` : ''}`;
          const line = { borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: 'rgba(255,255,255,0.14)' };
          return r ? (
            <View key={meal} style={line}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k, paddingVertical: 10 * k, paddingHorizontal: 12 * k }}>
              <Tap to={0.98} onPress={() => (onClose(), router.push(`/recipe/${r.id}`))} accessibilityRole="button" accessibilityLabel={`${label}: ${r.name}`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
                {/* Same signs as in the week: a cooked dish wears a green ring. */}
                <FlyPlate p={fly} d={moves?.[meal]} span={[0.28 + i * 0.12, 0.45]}>
                  <View ref={(el) => { plates.current[meal] = el; }} collapsable={false} style={{ borderRadius: 100, borderWidth: 2, borderColor: isDone(meal) ? '#4ADE80' : 'transparent', padding: 2 }}>
                    <Dish recipe={r} size={plate(meal)} />
                  </View>
                </FlyPlate>
                <Animated.View entering={FadeInRight.delay(520 + i * 110).duration(280)} style={{ flex: 1 }}>
                  <Text numberOfLines={1} style={[txt, { fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft }]}>{label}</Text>
                  <Text numberOfLines={2} style={[txt, { fontFamily: fontMedium, fontSize: 14 * k, lineHeight: 17 * k }]}>{shortName(r)}</Text>
                  <Text numberOfLines={1} style={[txt, { fontSize: 12 * k, lineHeight: 15 * k, color: isDone(meal) ? '#4ADE80' : outAt(meal) ? '#FF9F45' : t.textSoft }]}>
                    {isDone(meal) ? 'приготовано' : outAt(meal) ? `у закладі: ${outAt(meal)}` : add.length ? addText(add) : meal === next ? dur(r.total) : `${dur(r.total)} · ~${uah(portion(r, add))}`}
                  </Text>
                </Animated.View>
              </Tap>
              {/* The pencil: replace the dish, make an own one, or change this one. */}
              <Animated.View entering={FadeIn.delay(620 + i * 110).duration(260)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k }}>
              <Tap onPress={() => plates.current[meal]?.measureInWindow((x, y, w, h) => setMenu({ slot: { week, day, meal }, x: x + 4, y: y + 4, w, h, dish: plate(meal), bare: true }))} accessibilityRole="button" accessibilityLabel={`Редагувати: ${r.name}`} hitSlop={4}
                style={({ pressed }) => ({ width: 36 * k, height: 36 * k, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
                <Icon name="pencil" size={17 * k} color={t.text} />
              </Tap>
              {meal === next && (
                <Tap onPress={() => (onClose(), router.push(`/recipe/${r.id}`))} accessibilityRole="button" accessibilityLabel={`Готувати: ${r.name}`}
                  style={({ pressed }) => ({ height: 36 * k, paddingHorizontal: 14 * k, borderRadius: 100, backgroundColor: cookGreen, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
                  <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k, color: '#FFFFFF' }]}>Готувати</Text>
                </Tap>
              )}
              </Animated.View>
            </View>
            </View>
          ) : (
            <Tap
              key={meal}
              onPress={() => setCell({ week, day, meal })}
              accessibilityRole="button"
              style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10 * k, paddingHorizontal: 12 * k, gap: 10 * k, opacity: pressed ? 0.6 : 1 }, line]}
            >
              <View style={{ width: 56 * k, height: 56 * k, borderRadius: 100, backgroundColor: '#3A3A3C', alignItems: 'center', justifyContent: 'center' }}>
                <Text style={[txt, { fontSize: 20 * k, lineHeight: 22 * k }]}>+</Text>
              </View>
              <View>
                <Text style={[txt, { fontSize: 12 * k, color: t.textSoft }]}>{label}</Text>
                <Text style={[txt, { fontFamily: fontMedium, fontSize: 14 * k }]}>Додати страву</Text>
                {!!outAt(meal) && <Text style={[txt, { fontSize: 12 * k, lineHeight: 15 * k, color: '#FF9F45' }]}>у закладі: {outAt(meal)}</Text>}
              </View>
            </Tap>
          );
        })}
      </View>
      {/* One more meal in the day: a single plus. */}
      {extras.length > 0 && (
        <Tap
          onPress={() => (setPick(true), setCell({ week, day, meal: extras.includes('Перекус') ? 'Перекус' : extras[0] }))}
          accessibilityRole="button"
          accessibilityLabel="Додати ще один прийом їжі"
          style={({ pressed }) => ({ height: 44 * k, borderRadius: 100, backgroundColor: '#3A3A3C', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 * k, opacity: pressed ? 0.5 : 1 })}
        >
          <Text style={[txt, { fontSize: 18 * k, lineHeight: 20 * k, marginTop: -1 * k }]}>+</Text>
          <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k }]}>ще один прийом</Text>
        </Tap>
      )}
      {/* The day's numbers in one quiet strip, at the bottom. */}
      {got.length > 0 && (
        <Animated.View entering={FadeInDown.delay(900).duration(300)} style={{ flexDirection: 'row', borderRadius: 18 * k, backgroundColor: 'rgba(255,255,255,0.06)', paddingVertical: 10 * k, paddingHorizontal: 6 * k }}>
          {([
            ['fork', '#FFB86B', `${got.length}`, got.length === 1 ? 'страва' : got.length < 5 ? 'страви' : 'страв'],
            ['clock', '#8AB4FF', dur(got.reduce((a, r) => a + r.total, 0)), 'готувати'],
            ['coins', '#4ADE80', uah(total(portion)), 'продукти'],
          ] as [IconName, string, string, string][]).map(([ic, col, v, l]) => (
            <View key={l} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 * k }}>
              <View style={{ width: 32 * k, height: 32 * k, borderRadius: 100, backgroundColor: col + '26', alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={ic} size={18 * k} color={col} soft={0.35} />
              </View>
              <View>
                <Text numberOfLines={1} style={[txt, { fontFamily: fontMedium, fontSize: 14 * k, lineHeight: 17 * k }]}>{v}</Text>
                <Text numberOfLines={1} style={[txt, { fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft }]}>{l}</Text>
              </View>
            </View>
          ))}
        </Animated.View>
      )}
            </View>
          </View>
      </Animated.View>
      <CellMenu
        at={menu}
        onClose={() => setMenu(null)}
        onPick={(slot) => (setMenu(null), setPick(true), setCell(slot))}
        onAdd={(slot) => (setMenu(null), setAdding(slot))}
        onOwn={(slot) => (setMenu(null), setOwn(slot.meal))}
        onSwap={(slot) => (setMenu(null), onSwap(slot))}
      />
      <CellSheet slot={cell} pick={pick} onClose={() => setCell(null)} onSwap={() => setCell(null)} onLeave={onClose} />
      <AddSheet slot={adding} onClose={() => setAdding(null)} />
      <OwnDishSheet open={own !== null} week={week} day={day} taken={DAY_MEALS.filter((m) => m !== own)} onClose={() => setOwn(null)} />
    </>
  );
}

// "Своя страва": pick products (what is in the fridge comes first) and the app works out the dish,
// its name, steps and calories (custom.ts), then puts it into the chosen meal of the day.
function OwnDishSheet({ open, week, day, taken, onClose }: { open: boolean; week: string; day: string; taken: string[]; onClose: () => void }) {
  const k = useScale();
  const t = useTheme();
  const { fridge, addCustom } = useStore();
  const [items, setItems] = useState<[string, number][]>([]);
  const [q, setQ] = useState('');
  const [meal, setMealName] = useState<string | null>(null);
  const [was, setWas] = useState(false);
  if (open && !was) {
    setWas(true);
    setItems([]);
    setQ('');
    setMealName(DAY_MEALS.find((m) => !taken.includes(m)) ?? 'Перекус');
  }
  if (!open && was) setWas(false);
  const txt = { fontFamily: font, fontSize: 14 * k, lineHeight: 18 * k, color: t.text };
  const atHome = new Set(fridge.filter((f) => f.key && (f.unit === 'є' || f.qty > 0)).map((f) => f.key!));
  const stepOf = (key: string) => (INGREDIENTS[key].unit === 'шт' ? 1 : INGREDIENTS[key].unit === 'мл' ? 100 : 50);
  const amount = (key: string) => items.find(([x]) => x === key)?.[1] ?? 0;
  const change = (key: string, dir: 1 | -1) => {
    buzz();
    const n = Math.max(0, amount(key) + dir * stepOf(key) * (amount(key) === 0 && INGREDIENTS[key].unit === 'г' ? 2 : 1));
    setItems((list) => [...list.filter(([x]) => x !== key), ...(n > 0 ? ([[key, n]] as [string, number][]) : [])]);
  };
  const query = q.trim().toLowerCase();
  const all = Object.keys(INGREDIENTS)
    .filter((key) => INGREDIENTS[key].unit !== 'є')
    .filter((key) => !query || INGREDIENTS[key].name.toLowerCase().includes(query))
    .sort((a, b) => Number(amount(b) > 0) - Number(amount(a) > 0) || Number(atHome.has(b)) - Number(atHome.has(a)) || INGREDIENTS[a].name.localeCompare(INGREDIENTS[b].name, 'uk'));
  const dish = items.length ? buildDish(items, meal ?? 'Перекус') : null;
  return (
    <Sheet open={open} onClose={onClose}>
      <Text style={[txt, { fontFamily: fontBold, fontSize: 18 * k, lineHeight: 22 * k }]}>Своя страва</Text>
      <Text style={[txt, { fontSize: 12 * k, color: t.textSoft }]}>обери продукти, а застосунок складе страву, назву й кроки</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 * k, paddingVertical: 10 * k }}>
        {DAY_MEALS.map((m) => (
          <Tap key={m} onPress={() => setMealName(m)} accessibilityRole="radio" accessibilityState={{ selected: meal === m }} style={{ paddingHorizontal: 12 * k, height: 32 * k, borderRadius: 100, borderWidth: 1, borderColor: meal === m ? t.text : t.textSoft, backgroundColor: meal === m ? t.text : 'transparent', justifyContent: 'center' }}>
            <Text style={[txt, { fontSize: 12 * k, color: meal === m ? t.bg[0] : t.text }]}>{m.toLowerCase()}</Text>
          </Tap>
        ))}
      </ScrollView>
      {dish && (
        <View style={{ padding: 12 * k, borderRadius: 16 * k, borderWidth: 1, borderColor: t.text, gap: 2 * k, marginBottom: 8 * k }}>
          <Text style={[txt, { fontFamily: fontMedium, fontSize: 15 * k }]}>{dish.name}</Text>
          <Text style={[txt, { fontSize: 12 * k, color: t.textSoft }]}>
            {dish.total} хв · {dish.steps?.length} кроки
          </Text>
          <Text numberOfLines={2} style={[txt, { fontSize: 12 * k, color: t.textSoft }]}>{dish.steps?.map((x) => x.title).join(' → ')}</Text>
        </View>
      )}
      <TextInput value={q} onChangeText={setQ} placeholder="пошук продукту" placeholderTextColor={t.textSoft} autoCorrect={false} style={[txt, { height: 40 * k, borderBottomWidth: 1, borderColor: t.textSoft, outlineStyle: 'none' } as any]} />
      <ScrollView style={{ maxHeight: 300 * k }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {all.map((key) => {
          const have = amount(key);
          const ing = INGREDIENTS[key];
          return (
            <View key={key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k, paddingVertical: 6 * k }}>
              <View style={{ flex: 1 }}>
                <Text style={[txt, have > 0 && { fontFamily: fontMedium }]}>{ing.name}</Text>
                {atHome.has(key) && <Text style={[txt, { fontSize: 10.8 * k, lineHeight: 12 * k, color: t.textSoft }]}>є в холодильнику</Text>}
              </View>
              {have > 0 && (
                <>
                  <Tap onPress={() => change(key, -1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Менше: ${ing.name}`} style={[s.step, { width: 32 * k, height: 32 * k, borderColor: t.text }]}>
                    <Text style={txt}>−</Text>
                  </Tap>
                  <Text style={[txt, { minWidth: 56 * k, textAlign: 'center' }]}>{fmtQty(have, ing.unit)}</Text>
                </>
              )}
              <Tap onPress={() => change(key, 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Додати: ${ing.name}`} style={[s.step, { width: 32 * k, height: 32 * k, borderColor: t.text, backgroundColor: have > 0 ? 'transparent' : t.text }]}>
                <Text style={[txt, { color: have > 0 ? t.text : t.bg[0] }]}>+</Text>
              </Tap>
            </View>
          );
        })}
      </ScrollView>
      <Tap
        disabled={!dish}
        onPress={() => {
          if (!dish) return;
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          addCustom({ week, day, meal: meal ?? 'Перекус' }, dish);
          onClose();
        }}
        accessibilityRole="button"
        style={({ pressed }) => ({ marginTop: 12 * k, height: 50 * k, borderRadius: 100, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center', opacity: dish ? 1 : 0.35 })}
      >
        <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.bg[0] }}>{dish ? `Додати В ${(meal ?? '').toLowerCase()}` : 'Обери хоча б один продукт'}</Text>
      </Tap>
    </Sheet>
  );
}

// Make a planned dish your own: add an egg, tomatoes, cheese… Each add-on goes into the shopping list,
// comes out of the fridge when the dish is cooked and, with Buzzcook+, counts in the day's calories.
function AddSheet({ slot, onClose }: { slot: Slot | null; onClose: () => void }) {
  const k = useScale();
  const t = useTheme();
  const { planOf, setAdd } = useStore();
  const [last, setLast] = useState<Slot | null>(null);
  if (slot && slot !== last) setLast(slot);
  const cur = slot ?? last;
  if (!cur) return null;
  const item = planOf(cur.week).find((p) => p.day === cur.day && p.meal === cur.meal);
  const r = item && byId(item.recipe);
  if (!r) return null;
  const add = item.add ?? [];
  const amount = (key: string) => add.find(([x]) => x === key)?.[1] ?? 0;
  const change = (key: string, dir: 1 | -1) => {
    buzz();
    const step = addonOf(key)?.step ?? 1;
    const n = Math.max(0, Math.round((amount(key) + dir * step) * 100) / 100);
    setAdd(cur, [...add.filter(([x]) => x !== key), ...(n > 0 ? ([[key, n]] as [string, number][]) : [])]);
  };
  const txt = { fontFamily: font, fontSize: 14 * k, lineHeight: 18 * k, color: t.text };
  const sorted = [...ADDONS].sort((a, b) => Number(amount(b.key) > 0) - Number(amount(a.key) > 0));
  return (
    <Sheet open={!!slot} onClose={onClose}>
      <Text style={[txt, { fontFamily: fontBold, fontSize: 18 * k, lineHeight: 22 * k }]}>Змінити під себе</Text>
      <Text style={[txt, { fontSize: 12 * k, color: t.textSoft, marginBottom: 10 * k }]} numberOfLines={2}>
        {r.name} · додане піде в список покупок і спишеться з холодильника
      </Text>
      <ScrollView style={{ maxHeight: 420 * k }} showsVerticalScrollIndicator={false}>
        {sorted.map((a) => {
          const ing = INGREDIENTS[a.key];
          if (!ing) return null;
          const have = amount(a.key);
          return (
            <View key={a.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k, paddingVertical: 7 * k }}>
              <Text style={[txt, { flex: 1 }, have > 0 && { fontFamily: fontMedium }]}>{ing.name}</Text>
              {have > 0 && (
                <>
                  <Tap onPress={() => change(a.key, -1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Менше: ${ing.name}`} style={[s.step, { width: 32 * k, height: 32 * k, borderColor: t.text }]}>
                    <Text style={txt}>−</Text>
                  </Tap>
                  <Text style={[txt, { minWidth: 52 * k, textAlign: 'center' }]}>{fmtQty(have, ing.unit)}</Text>
                </>
              )}
              <Tap onPress={() => change(a.key, 1)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Додати: ${ing.name}`} style={[s.step, { width: 32 * k, height: 32 * k, borderColor: t.text, backgroundColor: have > 0 ? 'transparent' : t.text }]}>
                <Text style={[txt, { color: have > 0 ? t.text : t.bg[0] }]}>+</Text>
              </Tap>
            </View>
          );
        })}
      </ScrollView>
    </Sheet>
  );
}

function WeekArrow({ dir, disabled, onPress }: { dir: 1 | -1; disabled: boolean; onPress: () => void }) {
  const k = useScale();
  return (
    <Tap
      onPress={onPress}
      disabled={disabled}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? 'Попередній тиждень' : 'Наступний тиждень'}
      accessibilityState={{ disabled }}
      style={({ pressed }) => ({ opacity: disabled ? 0.3 : 1 })}
    >
      <Plaque radius={100} style={{ width: 44 * k, height: 44 * k, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={icon.chevron} style={{ width: 22 * k, height: 22 * k, transform: [{ rotate: dir < 0 ? '180deg' : '0deg' }] }} />
      </Plaque>
    </Tap>
  );
}

// One meal cell. Tap → actions sheet. Hold → select. Hold and move → drag; the cell under the
// finger is found on the UI thread from the rectangles measured when the hold began.
function PlanCell(props: {
  slot: Slot;
  idx: number;
  recipe?: Recipe;
  dish: number;
  done: boolean;
  liked: boolean;
  selected: boolean;
  dimmed: boolean;
  cellRef: (v: ComponentRef<typeof View> | null) => void;
  onTap: (s: Slot) => void;
  onHold: (s: Slot) => void;
  onRelease: (s: Slot) => void;
  onDragStart: (s: Slot) => void;
  onDrop: (idx: number) => void;
  onFling: (s: Slot) => void;
  dragX: SharedValue<number>;
  dragY: SharedValue<number>;
  hover: SharedValue<number>;
  rects: SharedValue<number[][]>;
}) {
  const { slot, idx, recipe: r, dish, done, liked, selected, dimmed, cellRef, onTap, onHold, onRelease, onDragStart, onDrop, onFling, dragX, dragY, hover, rects } = props;
  const k = useScale();
  const has = !!r;
  const { week, day, meal } = slot;
  const ox = useSharedValue(0);
  const oy = useSharedValue(0);
  const moving = useSharedValue(false);

  const gesture = useMemo(() => {
    const slot = { week, day, meal };
    const tap = Gesture.Tap().runOnJS(true).onEnd(() => onTap(slot));
    // An empty cell can only be tapped (to add a dish); a disabled hold would keep the tap waiting.
    if (!has) return tap;
    const press = Gesture.LongPress()
      .minDuration(HOLD)
      .runOnJS(true)
      .onStart(() => onHold(slot))
      .onEnd(() => onRelease(slot));
    // Pan wakes up with the hold even if the finger stays put, so it only counts as a drag
    // once the finger has moved a few points; a still hold just selects the dish.
    const pan = Gesture.Pan()
      .activateAfterLongPress(HOLD)
      .onStart((e) => {
        ox.set(e.absoluteX);
        oy.set(e.absoluteY);
        moving.set(false);
      })
      .onUpdate((e) => {
        if (!moving.get()) {
          if (Math.hypot(e.absoluteX - ox.get(), e.absoluteY - oy.get()) < 8) return;
          moving.set(true);
          scheduleOnRN(onDragStart, slot);
        }
        dragX.set(e.absoluteX);
        dragY.set(e.absoluteY);
        const rs = rects.get();
        let found = -1;
        for (let i = 0; i < rs.length; i++) {
          const q = rs[i];
          if (q && e.absoluteX >= q[0] && e.absoluteX <= q[0] + q[2] && e.absoluteY >= q[1] && e.absoluteY <= q[1] + q[3]) found = i;
        }
        hover.set(found);
      })
      .onFinalize(() => {
        if (moving.get()) scheduleOnRN(onDrop, hover.get());
        moving.set(false);
        hover.set(-1);
      });
    // A short pull up on the plate: another dish of the same kind takes its place.
    const fling = Gesture.Pan()
      .activeOffsetY(-14)
      .failOffsetY(10)
      .failOffsetX([-24, 24])
      .runOnJS(true)
      .onStart(() => onFling(slot));
    return Gesture.Race(fling, Gesture.Exclusive(Gesture.Simultaneous(pan, press), tap));
  }, [week, day, meal, has, onTap, onHold, onRelease, onDragStart, onDrop, onFling, dragX, dragY, hover, rects, ox, oy, moving]);

  // The drop target lights up while a dish hovers over it.
  const target = useAnimatedStyle(() => ({
    backgroundColor: hover.get() === idx ? 'rgba(91,107,69,0.55)' : selected ? 'rgba(91,107,69,0.45)' : 'transparent',
  }));

  return (
    <GestureDetector gesture={gesture} touchAction="pan-y">
      <Animated.View
        ref={cellRef as any}
        accessible
        role="button"
        aria-label={`${slot.day}, ${slot.meal.toLowerCase()}: ${r ? r.name : 'пропуск'}`}
        style={[
          s.cell,
          { paddingHorizontal: 1 * k, borderRadius: 18 * k },
          selected && { borderWidth: 2, borderColor: '#FFFFFF', transform: [{ scale: 1.04 }], zIndex: 2 },
          dimmed && { opacity: 0.3 },
          target,
        ]}
      >
        {r ? (
          <>
            {/* A cooked dish wears a green ring. */}
            {/* The plates come in one after another and lie on the page with a soft shadow. */}
            <Animated.View key={r.id} entering={ZoomIn.delay(idx * 22).duration(260)} style={{ borderRadius: 100, borderWidth: 2, borderColor: done ? '#4ADE80' : 'transparent', padding: 2 }}>
              <View style={{ borderRadius: 100, boxShadow: `0px ${dish * 0.1}px ${dish * 0.22}px rgba(0,0,0,0.5)` }}>
                <Dish recipe={r} size={dish - 8} />
              </View>
            </Animated.View>
            {/* A single very long word gets a slightly smaller size so it is not broken in the middle. */}
            <Text numberOfLines={2} style={[s.name, { fontSize: (shortName(r).split(' ').some((x) => x.length > 12) ? 10 : 11.2) * k, lineHeight: 13.5 * k, height: 27 * k, marginTop: 2 * k }]}>
              {shortName(r)}
            </Text>
            {liked && <Image source={icon.heartFill} style={{ position: 'absolute', top: 6 * k, right: 6 * k, width: 13 * k, height: 13 * k }} />}
          </>
        ) : (
          <>
            <View style={[s.empty, { width: dish - 4, height: dish - 4, borderRadius: dish / 2 }]}>
              <Text style={[s.name, { fontSize: 17 * k, opacity: 0.45 }]}>+</Text>
            </View>
            <Text style={[s.name, { fontSize: 12 * k, lineHeight: 14 * k, height: 28 * k, opacity: 0.55, marginTop: 6 * k }]}>пропуск</Text>
          </>
        )}
      </Animated.View>
    </GestureDetector>
  );
}

// Tap on a dish in the week: everything else goes dark, the plate stays bright and grows a little,
// and its choices come out right beside it (Петя, 2026-12-21).
// Where the dish menu opens: the cell (or just the plate, `bare`) it belongs to.
type MenuAt = { slot: Slot; x: number; y: number; w: number; h: number; dish: number; small?: boolean; bare?: boolean };

// One menu for a dish, the same from the week table and from the day: nothing is edited in two ways.
function CellMenu({ at, onClose, onPick, onSwap, onAdd, onOwn }: { at: MenuAt | null; onClose: () => void; onPick: (s: Slot) => void; onSwap: (s: Slot) => void; onAdd: (s: Slot) => void; onOwn: (s: Slot) => void }) {
  const k = useScale();
  const t = useTheme();
  const { width: winW, height: winH } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { planOf, setMeal, rank, filters } = useStore();
  if (!at) return null;
  const { slot } = at;
  const r = byId(planOf(slot.week).find((p) => p.day === slot.day && p.meal === slot.meal)?.recipe ?? '');
  if (!r) return null;

  const rows = [
    ['відкрити рецепт', () => {
      onClose();
      router.push(`/recipe/${r.id}`);
    }, 'book'],
    ['інша схожа страва', () => {
      const next = another(rank(recipes.filter((x) => passes(x, filters))), slot.meal, r, planOf(slot.week).map((x) => x.recipe));
      if (next) setMeal(slot, next.id);
    }, 'wand'],
    ['замінити страву', () => onPick(slot), 'replace'],
    ['своя страва', () => onOwn(slot), 'pot'],
    ['редагувати страву', () => onAdd(slot), 'pencil'],
    ['поміняти місцями', () => onSwap(slot), 'swap'],
    [at.small ? 'прибрати прийом' : 'пропустити прийом', () => {
      setMeal(slot, null);
      onClose();
    }, 'skip'],
  ].filter((x) => !(at.small && x[2] === 'swap')) as [string, () => void, IconName][];

  // The bright copy of the plate lies exactly over the one in the table.
  const size = at.dish;
  // An extra meal is a small plate at the edge: its bright copy is bigger and moves in from the side.
  const boxW = at.small ? 120 * k : at.w;
  const cx = at.small ? Math.min(at.x + at.w / 2, winW - boxW / 2 - 8 * k) : at.x + at.w / 2;
  const plateTop = at.bare ? at.y : at.small ? at.y + at.h / 2 - size / 2 : at.y + (at.h - (size + 29 * k)) / 2;
  const ROW = 44 * k;
  const mw = 268 * k;
  const mh = rows.length * ROW;
  const under = plateTop + size + (at.bare ? 10 : at.small ? 50 : 37) * k;
  // Under the dish when there is room, above it otherwise; never off the sides.
  const below = under + mh + 12 * k <= winH - insets.bottom;
  const top = below ? under : Math.max(insets.top + 8 * k, plateTop - 10 * k - mh);
  const left = Math.min(Math.max(12 * k, cx - mw / 2), winW - mw - 12 * k);

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View entering={FadeIn.duration(160)} style={{ flex: 1 }}>
        <Pressable onPress={onClose} accessibilityLabel="Закрити меню страви" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.72)' }}>
          <Animated.View key={r.id} entering={ZoomIn.duration(200)} pointerEvents="none" style={{ position: 'absolute', left: cx - boxW / 2, top: plateTop, width: boxW, alignItems: 'center' }}>
            <View style={{ transform: [{ scale: 1.08 }], borderRadius: 100, boxShadow: '0px 10px 26px rgba(0,0,0,0.6)' }}>
              <Dish recipe={r} size={size} />
            </View>
            {!at.bare && <Text numberOfLines={2} style={[s.name, { fontSize: (shortName(r).split(' ').some((x) => x.length > 12) ? 10 : 11.2) * k, lineHeight: 13.5 * k, height: 27 * k, marginTop: (at.small ? 6 : 2) * k }]}>{shortName(r)}</Text>}
            {at.small && <Text style={[s.name, { fontSize: 12 * k, lineHeight: 14 * k, opacity: 0.6 }]}>{slot.meal.toLowerCase()}</Text>}
          </Animated.View>
          <Animated.View
            entering={(below ? FadeInDown : FadeIn).duration(200)}
            style={{ position: 'absolute', top, left, width: mw, borderRadius: 20 * k, backgroundColor: '#2C2C2E', overflow: 'hidden', boxShadow: '0px 14px 34px rgba(0,0,0,0.5)' }}
          >
            {rows.map(([label, run, ic], i) => (
              <Tap key={label} onPress={run} accessibilityRole="button" style={({ pressed }) => [{ height: ROW, paddingHorizontal: 16 * k, flexDirection: 'row', alignItems: 'center', gap: 12 * k, borderTopWidth: i ? StyleSheet.hairlineWidth : 0, borderTopColor: 'rgba(255,255,255,0.14)' }, pressed && { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                <Icon name={ic} size={20 * k} color={t.text} />
                <Text style={{ fontFamily: font, fontSize: 15 * k, color: t.text, flex: 1 }}>{label}</Text>
              </Tap>
            ))}
          </Animated.View>
        </Pressable>
      </Animated.View>
    </Modal>
  );
}

// Actions for one cell. "замінити" and an empty cell show the dish picker in the same sheet;
// "змінити" on the hold bar opens it straight on the picker.
const PAGE = 40;

function CellSheet({ slot, pick, onClose, onSwap, onLeave }: { slot: Slot | null; pick: boolean; onClose: () => void; onSwap: (s: Slot) => void; onLeave?: () => void }) {
  const k = useScale();
  const t = useTheme();
  const { planOf, setMeal, rank, filters } = useStore();
  const [q, setQ] = useState('');
  const [picking, setPicking] = useState(false);
  const [quick, setQuick] = useState(false); // only dishes of up to 20 minutes
  const [last, setLast] = useState<Slot | null>(null);
  const [shown, setShown] = useState(PAGE);
  // Keep the last slot so the content stays put while the sheet slides away.
  if (slot && slot !== last) {
    setLast(slot);
    setPicking(pick);
    setQ('');
    setShown(PAGE);
  }
  const cur = slot ?? last;
  if (!cur) return null;
  const r = byId(planOf(cur.week).find((p) => p.day === cur.day && p.meal === cur.meal)?.recipe ?? '');
  const showPicker = picking || !r;

  const txt = { fontFamily: font, fontSize: 15 * k, lineHeight: 18 * k, color: t.text };
  const group = { backgroundColor: t.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)', borderRadius: 16 * k, overflow: 'hidden' as const };
  const sep = { height: StyleSheet.hairlineWidth, backgroundColor: t.textSoft, marginLeft: 16 * k, opacity: 0.5 };
  const rowS = { paddingHorizontal: 16 * k, paddingVertical: 12 * k, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 12 * k };

  // Same-meal dishes first (breakfast ideas for breakfast), each group in this person's order; unsuitable ones are left out.
  const ranked = rank(recipes.filter((x) => passes(x, filters)))
    .sort((a, b) => Number(b.r.cat === cur.meal) - Number(a.r.cat === cur.meal))
    .filter((x) => x.r.id !== r?.id);
  // The search field on top: by name first (starting letters, then anywhere), then by products.
  const named = searchByName(ranked.map((x) => x.r), q);
  const byProducts = q.trim() && (q.includes(',') || !named.length) ? searchByProducts(ranked.map((x) => x.r), q).map((x) => x.r).filter((x) => !named.includes(x)) : [];
  const whyOf = new Map(ranked.map((x) => [x.r.id, x.why]));
  const options = [...named, ...byProducts].filter((o) => !quick || o.total <= 20).map((o) => ({ r: o, why: whyOf.get(o.id) }));

  const actions: [string, () => void, IconName][] = r
    ? [
        ['відкрити рецепт', () => {
          onClose();
          onLeave?.();
          router.push(`/recipe/${r.id}`);
        }, 'book'],
        ['інша схожа страва', () => {
          const next = another(ranked, cur.meal, r, planOf(cur.week).map((x) => x.recipe));
          if (next) setMeal(cur, next.id);
        }, 'wand'],
        ['вибрати з усіх страв', () => setPicking(true), 'replace'],
        ['поміняти місцями з іншою', () => onSwap(cur), 'swap'],
        ['пропустити цей прийом', () => {
          setMeal(cur, null);
          onClose();
        }, 'skip'],
      ]
    : [];

  return (
    <Sheet open={!!slot} onClose={onClose}>
      <Text style={[txt, { color: t.textSoft, fontSize: 13 * k }]}>
        {cur.day.toLowerCase()} · {cur.meal.toLowerCase()}
      </Text>
      {r && !showPicker && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k, marginTop: 6 * k, marginBottom: 14 * k }}>
          <Dish recipe={r} size={64 * k} />
          <View style={{ flex: 1 }}>
            <Text style={[txt, { fontFamily: fontMedium, fontSize: 18 * k, lineHeight: 20.2 * k }]}>{r.name}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k }}>
              <Text style={[txt, { color: t.textSoft, fontSize: 13 * k }]}>{dur(r.total)}</Text>
            </View>
          </View>
        </View>
      )}

      {!showPicker && (
        <View style={group}>
          {actions.map(([label, run, ic], i) => (
            <View key={label}>
              {i > 0 && <View style={sep} />}
              <Tap onPress={run} style={({ pressed }) => [rowS, pressed && { opacity: 0.5 }]} accessibilityRole="button">
                <Icon name={ic} size={20 * k} color={t.text} />
                <Text style={[txt, { flex: 1 }]}>{label}</Text>
                <Text style={[txt, { color: t.textSoft }]}>›</Text>
              </Tap>
            </View>
          ))}
        </View>
      )}

      {showPicker && (
        <>
          <Text style={[txt, { fontFamily: fontBold, fontSize: 20 * k, lineHeight: 23 * k, marginTop: 4 * k, marginBottom: 10 * k }]}>
            {r ? 'На що замінити?' : 'Додати страву'}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', height: 42 * k, borderRadius: 100, paddingHorizontal: 14 * k, marginBottom: 10 * k, backgroundColor: t.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)' }}>
            <TextInput
              value={q}
              onChangeText={(v) => (setQ(v), setShown(PAGE))}
              placeholder="Пошук: назва або продукти через кому"
              placeholderTextColor={t.textSoft}
              autoCorrect={false}
              style={{ flex: 1, fontFamily: font, fontSize: 14 * k, color: t.text, paddingVertical: 0, outlineStyle: 'none' } as any}
            />
            {!!q && (
              <Tap onPress={() => setQ('')} hitSlop={10} accessibilityRole="button" accessibilityLabel="Очистити пошук">
                <Text style={{ fontFamily: font, fontSize: 14 * k, color: t.textSoft }}>✕</Text>
              </Tap>
            )}
          </View>
          <View style={{ marginHorizontal: -20 * k, marginBottom: 8 * k }}>
            <FilterChips />
          </View>
          <Tap onPress={() => (setQuick(!quick), setShown(PAGE))} role="switch" aria-checked={quick} accessibilityLabel="Тільки швидкі страви, до 20 хвилин"
            style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6 * k, height: 36 * k, paddingHorizontal: 12 * k, borderRadius: 100, marginBottom: 10 * k, backgroundColor: quick ? t.text : 'rgba(255,255,255,0.08)' }}>
            <Icon name="clock" size={16 * k} color={quick ? t.bg[0] : t.text} />
            <Text style={[txt, { fontSize: 13 * k, color: quick ? t.bg[0] : t.text }]}>до 20 хв</Text>
          </Tap>
          <ScrollView style={{ maxHeight: 340 * k }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {!options.length && <Text style={[txt, { color: t.textSoft, textAlign: 'center', paddingVertical: 20 * k }]}>Нічого не знайшлося</Text>}
            {/* The dishes are chosen by their look: plates two in a row. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 * k }}>
              {options.slice(0, shown).map(({ r: o, why }) => (
                <Tap
                  key={o.id}
                  to={0.97}
                  onPress={() => {
                    setMeal(cur, o.id);
                    onClose();
                  }}
                  style={{ width: '48.6%', borderRadius: 18 * k, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', paddingVertical: 10 * k, paddingHorizontal: 8 * k }}
                  accessibilityRole="button"
                  accessibilityLabel={`вибрати: ${o.name}`}
                >
                  <Dish recipe={o} size={84 * k} />
                  <Text numberOfLines={2} style={[txt, { fontSize: 13 * k, lineHeight: 16 * k, height: 32 * k, textAlign: 'center', marginTop: 6 * k }]}>{shortName(o)}</Text>
                  <Text numberOfLines={1} style={[txt, { fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft, textAlign: 'center' }]}>
                    {dur(o.total)}{why ? ` · ${why}` : ''}
                  </Text>
                </Tap>
              ))}
            </View>
            {/* All the recipes are here; they come in pages so the sheet opens instantly. */}
            {options.length > shown && (
              <Tap onPress={() => setShown((n) => n + PAGE)} accessibilityRole="button" style={{ alignSelf: 'center', paddingVertical: 12 * k }} hitSlop={8}>
                <Text style={[txt, { fontFamily: fontMedium }]}>Показати ще ({options.length - shown})</Text>
              </Tap>
            )}
          </ScrollView>
          {r && (
            <Tap onPress={() => setPicking(false)} style={{ alignSelf: 'center', marginTop: 12 * k }} hitSlop={8}>
              <Text style={[txt, { color: t.textSoft }]}>назад</Text>
            </Tap>
          )}
        </>
      )}
    </Sheet>
  );
}

const s = StyleSheet.create({
  step: { borderRadius: 100, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'stretch' },
  head: { flex: 1, textAlign: 'center', opacity: 0.55 },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: font, color: '#FFFFFF', textAlign: 'center' },
  action: { flex: 1, alignItems: 'center' },
  ghost: { position: 'absolute', left: 0, top: 0, zIndex: 50, boxShadow: '0px 14px 28px rgba(0,0,0,0.45)', borderRadius: 100 },
  empty: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
});
