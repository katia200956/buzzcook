import { router } from 'expo-router';
import { ReactNode, useEffect, useState } from 'react';
import { Animated, View } from 'react-native';
import { DAYS, MEALS, Recipe, weekKey } from '../data';
import { dur } from '../data/dur';
import { display, font, fontMedium, useTheme } from '../theme';
import { Dish } from './Cover';
import { Like } from './Like';
import { ND, Tap, toast, useReduceMotion } from './motion';
import { setPeekHost } from './peek';
import { useScale } from './scale';
import { Sheet } from './Sheet';
import { useStore } from './store';
import { Text } from './Text';

// Parts of the home screen: the way dishes arrive, and the quick look that a long press opens.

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
            {dur(r.total)} · {r.diff.toLowerCase()}
            {premium && <Text style={{ fontFamily: fontMedium, color: '#FF9F45' }}> · {r.kcal} ккал</Text>}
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
