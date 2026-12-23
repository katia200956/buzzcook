import { startTransition, useRef, useState } from 'react';
import { View } from 'react-native';
import { DAYS, MEALS, Recipe, weekDates, weekKey } from '../data';
import { fontMedium, useTheme } from '../theme';
import { Icon } from './Icon';
import { Measurable, Popover } from './Popover';
import { Tap, toast } from './motion';
import { useScale } from './scale';
import { storeNow } from './store';
import { Text } from './Text';

const SHORT = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'нд'];
const mealOf = (r: Recipe) => (MEALS.includes(r.cat) ? r.cat : r.cat === 'Перекус' || r.cat === 'Десерт' ? 'Сніданок' : 'Вечеря');

// The small plus on a dish card: it opens the days of this week (or the next one) right at the
// button, and a tap on a day puts the dish into the plan for that meal.
export function PlanAdd({ recipe, size = 28 }: { recipe: Recipe; size?: number }) {
  const k = useScale();
  const t = useTheme();
  const btn = useRef<Measurable>(null);
  const [open, setOpen] = useState(false);
  const [offset, setOffset] = useState<0 | 1>(0);
  const [meal, setMealName] = useState(() => mealOf(recipe));
  const [now] = useState(() => new Date());
  const today = (now.getDay() + 6) % 7;
  const dates = weekDates(offset, now);
  const chip = (on: boolean) => ({ height: 36 * k, paddingHorizontal: 12 * k, borderRadius: 100, backgroundColor: on ? '#FFFFFF' : t.glass, alignItems: 'center' as const, justifyContent: 'center' as const });
  const label = (on: boolean) => ({ fontFamily: fontMedium, fontSize: 12 * k, color: on ? '#1C1C1E' : t.text });
  const add = (d: number) => {
    startTransition(() => storeNow().setMeal({ week: weekKey(offset, now), day: DAYS[d], meal }, recipe.id));
    setOpen(false);
    toast(`У плані: ${SHORT[d]}, ${meal.toLowerCase()}`);
  };
  return (
    <>
      <Tap ref={btn as any} onPress={() => setOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Додати в план: ${recipe.name}`}
        style={({ pressed }) => ({ width: size * k, height: size * k, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}>
        <Icon name="plus" size={size * 0.56 * k} color="#FFFFFF" soft={0} />
      </Tap>
      <Popover open={open} onClose={() => setOpen(false)} anchor={btn} width={316} est={200}>
        <View style={{ paddingVertical: 8 * k, gap: 12 * k }}>
          <View style={{ flexDirection: 'row', gap: 8 * k }}>
            {(['Цей тиждень', 'Наступний'] as const).map((name, i) => (
              <Tap key={name} onPress={() => setOffset(i as 0 | 1)} accessibilityRole="button" accessibilityState={{ selected: offset === i }} style={chip(offset === i)}>
                <Text style={label(offset === i)}>{name}</Text>
              </Tap>
            ))}
          </View>
          <Text style={{ fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft }}>натисни день, коли хочеш це з’їсти</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {dates.map((d, i) => {
              const past = offset === 0 && i < today;
              const isToday = offset === 0 && i === today;
              return (
                <Tap key={i} disabled={past} onPress={() => add(i)} accessibilityRole="button" accessibilityLabel={`${DAYS[i]}, ${d.getDate()}`}
                  style={({ pressed }) => ({ width: 36 * k, height: 48 * k, borderRadius: 14 * k, backgroundColor: isToday ? '#FFFFFF' : t.glass, alignItems: 'center', justifyContent: 'center', opacity: past ? 0.3 : pressed ? 0.6 : 1 })}>
                  <Text style={{ fontSize: 12 * k, lineHeight: 14 * k, color: isToday ? '#1C1C1E' : t.textSoft }}>{SHORT[i]}</Text>
                  <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, lineHeight: 18 * k, color: isToday ? '#1C1C1E' : t.text }}>{d.getDate()}</Text>
                </Tap>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', gap: 8 * k }}>
            {MEALS.map((m) => (
              <Tap key={m} onPress={() => setMealName(m)} accessibilityRole="button" accessibilityState={{ selected: meal === m }} style={[chip(meal === m), { flex: 1, paddingHorizontal: 0 }]}>
                <Text style={label(meal === m)}>{m}</Text>
              </Tap>
            ))}
          </View>
        </View>
      </Popover>
    </>
  );
}
