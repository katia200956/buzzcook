import { router } from 'expo-router';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Easing, NativeScrollEvent, NativeSyntheticEvent, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { DAYS, MEALS, Recipe, weekKey } from '../data';
import { dur } from '../data/dur';
import { CUISINES, cuisineOf, Filter, FILTERS, passes } from '../data/find';
import { portionCost, uah } from '../data/prices';
import { display, font, fontMedium, useTheme } from '../theme';
import { Dish } from './Cover';
import { Like } from './Like';
import { ND, Tap, tick, toast, useReduceMotion } from './motion';
import { peek, setPeekHost } from './peek';
import { useScale } from './scale';
import { Sheet } from './Sheet';
import { useStore } from './store';
import { Text } from './Text';

// The parts the home screen is put together from: the big carousel, the round picture filters,
// the way dishes arrive, and the quick look that a long press opens.

// A dish arrives: it grows from small with a soft spring, each one a little after the one before.
export function Pop({ i = 0, children, on }: { i?: number; children: ReactNode; on?: unknown }) {
  const [v] = useState(() => new Animated.Value(0));
  const still = useReduceMotion();
  useEffect(() => {
    v.setValue(0);
    const a = Animated.spring(v, { toValue: 1, delay: 60 + Math.min(i, 6) * 70, damping: 13, stiffness: 150, mass: 0.9, useNativeDriver: ND });
    a.start();
    return () => a.stop();
  }, [v, i, on]);
  return (
    <Animated.View style={{ opacity: v.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }), transform: still ? [] : [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }) }] }}>
      {children}
    </Animated.View>
  );
}

// Thin steam over a hot dish: three soft wisps that rise and fade, one after another, without end.
const COLD = /салат|смузі|йогурт|морозив|чизкейк|боул|рол|тост|суші|сендвіч|гранола|тартар|севіче|парфе|мус|желе|пудинг|гаспачо|окрошк|холодник|брускет|канапе|хумус|гуакамоле/i;
export const isHot = (r: Recipe) => r.cat !== 'Десерт' && r.cat !== 'Перекус' && !COLD.test(r.name);
function Wisp({ x, delay, size }: { x: number; delay: number; size: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([Animated.delay(delay), Animated.timing(v, { toValue: 1, duration: 3600, easing: Easing.out(Easing.quad), useNativeDriver: ND })]));
    a.start();
    return () => a.stop();
  }, [v, delay]);
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: x, bottom: 0, width: size * 0.07, height: size * 0.3, borderRadius: size, backgroundColor: '#FFFFFF' },
        { filter: `blur(${Math.round(size * 0.035)}px)` } as object,
        {
          opacity: v.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 0.3, 0] }),
          transform: [
            { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.3] }) },
            { translateX: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, size * 0.03, -size * 0.02] }) },
            { scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.9] }) },
          ],
        },
      ]}
    />
  );
}
export function Steam({ size }: { size: number }) {
  const still = useReduceMotion();
  if (still) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: size * 0.02, left: 0, width: size, height: size * 0.34 }}>
      <Wisp x={size * 0.36} delay={0} size={size} />
      <Wisp x={size * 0.49} delay={1300} size={size} />
      <Wisp x={size * 0.6} delay={2400} size={size} />
    </View>
  );
}

// The top of the home screen: one big dish in the middle, its neighbours smaller and dimmed at the sides.
// The dishes grow and shrink under the finger; the name and the facts below belong to the one in the middle.
export function Carousel({ list }: { list: Recipe[] }) {
  const k = useScale();
  const t = useTheme();
  const { width: W } = useWindowDimensions();
  const { premium } = useStore();
  const iw = Math.round(Math.min(W * 0.62, 250 * k));
  const pad = (W - iw) / 2;
  const [x] = useState(() => new Animated.Value(0));
  const [at, setAt] = useState(0);
  const ref = useRef<{ scrollTo: (o: { x: number; animated: boolean }) => void } | null>(null);
  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x } } }], {
    useNativeDriver: ND,
    listener: (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const i = Math.max(0, Math.min(list.length - 1, Math.round(e.nativeEvent.contentOffset.x / iw)));
      if (i !== at) {
        setAt(i);
        tick();
      }
    },
  });
  const cur = list[at] ?? list[0];
  if (!cur) return null;
  return (
    <View>
      <Animated.ScrollView
        ref={ref as never}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={iw}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        style={Platform.OS === 'web' ? ({ scrollSnapType: 'x mandatory' } as object) : undefined}
        contentContainerStyle={{ paddingHorizontal: pad, paddingTop: 6 * k }}
      >
        {list.map((r, i) => {
          const range = [(i - 1) * iw, i * iw, (i + 1) * iw];
          return (
            <View key={r.id} style={[{ width: iw, zIndex: i === at ? 2 : 1 }, Platform.OS === 'web' ? ({ scrollSnapAlign: 'center' } as object) : null]}>
              <Pop i={i}>
                <Animated.View style={{ opacity: x.interpolate({ inputRange: range, outputRange: [0.45, 1, 0.45], extrapolate: 'clamp' }), transform: [{ translateX: x.interpolate({ inputRange: range, outputRange: [-iw * 0.3, 0, iw * 0.3], extrapolate: 'clamp' }) }, { scale: x.interpolate({ inputRange: range, outputRange: [0.62, 1, 0.62], extrapolate: 'clamp' }) }] }}>
                  <Tap
                    to={0.97}
                    onPress={() => (i === at ? router.push(`/recipe/${r.id}`) : ref.current?.scrollTo({ x: i * iw, animated: true }))}
                    onLongPress={() => peek(r)}
                    accessibilityRole="button"
                    accessibilityLabel={`${r.name}, ${r.total} хвилин, ${r.diff.toLowerCase()}`}
                  >
                    <Dish recipe={r} size={iw} />
                    {i === at && isHot(r) && <Steam size={iw} />}
                  </Tap>
                </Animated.View>
              </Pop>
            </View>
          );
        })}
      </Animated.ScrollView>
      <Tap onPress={() => router.push(`/recipe/${cur.id}`)} onLongPress={() => peek(cur)} accessibilityRole="button" accessibilityLabel={cur.name} style={{ paddingHorizontal: 20 * k, marginTop: 6 * k, alignItems: 'center', minHeight: 72 * k }}>
        <Text balance numberOfLines={2} style={{ fontFamily: display, fontSize: 20 * k, lineHeight: 25 * k, color: t.text, textAlign: 'center' }}>
          {cur.name}
        </Text>
        <Text numberOfLines={1} style={{ fontFamily: font, fontSize: 12.5 * k, lineHeight: 17 * k, color: t.textSoft, marginTop: 4 * k }}>
          {dur(cur.total)} · {cur.diff.toLowerCase()} · {premium ? `${cur.kcal} ккал · ` : ''}≈ {uah(portionCost(cur.id))}
        </Text>
      </Tap>
      <Like id={cur.id} name={cur.name} size={20} style={{ position: 'absolute', right: 14 * k, top: 0 }} />
    </View>
  );
}

// The food filters as round pictures: each shows a dish of its kind; a chosen one gets a white ring.
// They do what the text chips did (sweet, savoury, meat, fish, no meat, then the cuisines) and are saved the same way.
export function FilterCircles({ pool }: { pool: Recipe[] }) {
  const k = useScale();
  const t = useTheme();
  const { filters, setFilters } = useStore();
  const live = new Set(pool.map(cuisineOf));
  const all: [Filter, string][] = [...FILTERS, ...CUISINES.filter(([c]) => live.has(c)).map(([c, label]) => [c, label] as [Filter, string])];
  // A different dish for each circle: the first of its kind that no circle before it has taken.
  const used = new Set<string>();
  const face = (f: Filter) => {
    const r = pool.find((x) => !used.has(x.id) && passes(x, [f])) ?? pool.find((x) => passes(x, [f]));
    if (r) used.add(r.id);
    return r;
  };
  const size = 58 * k;
  const SHORT: Partial<Record<Filter, string>> = { veg: 'Без м’яса', vegan: 'Веганське' };
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 16 * k, gap: 4 * k }}>
      {all.map(([f, label]) => {
        const r = face(f);
        if (!r) return null;
        const on = filters.includes(f);
        return (
          <Tap
            key={f}
            onPress={() => (tick(), setFilters(on ? filters.filter((x) => x !== f) : [...filters, f]))}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={label}
            style={{ width: 78 * k, alignItems: 'center' }}
          >
            <View style={{ width: size + 8 * k, height: size + 8 * k, borderRadius: size, borderWidth: 2 * k, borderColor: on ? t.text : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              <Dish recipe={r} size={size} />
            </View>
            <Text numberOfLines={1} style={{ fontFamily: on ? fontMedium : font, fontSize: 12 * k, lineHeight: 16 * k, color: on ? t.text : t.textSoft, marginTop: 4 * k }}>
              {SHORT[f] ?? label}
            </Text>
          </Tap>
        );
      })}
    </ScrollView>
  );
}

// A small dish in the narrow «quick» row: the plate, its name and minutes.
export function MiniDish({ recipe }: { recipe: Recipe }) {
  const k = useScale();
  const t = useTheme();
  return (
    <Tap onPress={() => router.push(`/recipe/${recipe.id}`)} onLongPress={() => peek(recipe)} accessibilityRole="button" accessibilityLabel={`${recipe.name}, ${recipe.total} хвилин`} style={{ width: 104 * k, alignItems: 'center' }}>
      <Dish recipe={recipe} size={84 * k} />
      <Text numberOfLines={3} style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, minHeight: 45 * k, color: t.text, textAlign: 'center', marginTop: 6 * k }}>
        {recipe.name}
      </Text>
      <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft, marginTop: 1 * k }}>{dur(recipe.total)}</Text>
    </Tap>
  );
}

// ---- the quick look ----
// A long press on any dish opens it from wherever the dish is: no context to pass around.
const todayIndex = () => (new Date().getDay() + 6) % 7;

export function PeekHost() {
  const k = useScale();
  const t = useTheme();
  const [r, setR] = useState<Recipe | null>(null);
  const { premium, plan, setMeal } = useStore();
  useEffect(() => {
    setPeekHost(setR);
    return () => setPeekHost(null);
  }, []);
  // Into the plan: the first free meal of its kind from today to Sunday, so nothing planned is pushed out.
  const toPlan = (x: Recipe) => {
    const meal = MEALS.includes(x.cat) ? x.cat : 'Вечеря';
    const day = DAYS.slice(todayIndex()).find((d) => !plan.some((p) => p.day === d && p.meal === meal));
    if (!day) {
      toast('На цьому тижні всі такі прийоми вже зайняті');
      return;
    }
    setMeal({ week: weekKey(0), day, meal }, x.id);
    toast(`У плані: ${day.toLowerCase()}, ${meal.toLowerCase()}`);
    setR(null);
  };
  const btn = { flex: 1, height: 44 * k, borderRadius: 22 * k, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <Sheet open={!!r} onClose={() => setR(null)}>
      {!!r && (
        <View style={{ alignItems: 'center' }}>
          <Dish recipe={r} size={170 * k} />
          <Like id={r.id} name={r.name} size={20} style={{ position: 'absolute', right: -6 * k, top: -4 * k }} />
          <Text balance numberOfLines={2} style={{ fontFamily: display, fontSize: 19 * k, lineHeight: 24 * k, color: t.text, textAlign: 'center', marginTop: 8 * k }}>
            {r.name}
          </Text>
          <Text style={{ fontFamily: font, fontSize: 12.5 * k, lineHeight: 17 * k, color: t.textSoft, marginTop: 4 * k }}>
            {dur(r.total)} · {r.diff.toLowerCase()} · {premium ? `${r.kcal} ккал · ` : ''}≈ {uah(portionCost(r.id))}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 18 * k, alignSelf: 'stretch' }}>
            <Tap onPress={() => toPlan(r)} accessibilityRole="button" style={[btn, { backgroundColor: t.glass }]}>
              <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.text }}>У план</Text>
            </Tap>
            <Tap
              onPress={() => {
                const id = r.id;
                setR(null);
                router.push(`/recipe/${id}`);
              }}
              accessibilityRole="button"
              style={[btn, { backgroundColor: t.text }]}
            >
              <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.bg[0] }}>Відкрити</Text>
            </Tap>
          </View>
        </View>
      )}
    </Sheet>
  );
}
