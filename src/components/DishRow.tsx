import { router } from 'expo-router';
import { dur } from '../data/dur';
import { StyleSheet, Text, View } from 'react-native';
import { Recipe } from '../data';
import { font, fontMedium, fontLight } from '../theme';
import { Plaque } from './Plaque';
import { Lock } from './Premium';
import { Plate } from './Plate';
import { useScale } from './scale';
import { useStore } from './store';
import { Tap } from './motion';

export const ROW_H = 212;

const LEVELS: Record<string, number> = { легко: 1, середньо: 2, складно: 3 };

// One dish: the plate rides the belt on the left and a frosted nameplate sits to its right,
// where the Figma frame has its cards (Apple-style dark material: blur, hairline rim, soft
// shadow). Shows the name, minutes, difficulty and calories.
export function DishRow({ recipe, note }: { recipe: Recipe; note?: string }) {
  const k = useScale();
  const level = LEVELS[recipe.diff.toLowerCase()] ?? 1;
  const { premium } = useStore();

  return (
    <Tap
      onPress={() => router.push(`/recipe/${recipe.id}`)}
      accessibilityLabel={`${recipe.name}, ${recipe.total} хвилин, ${recipe.diff.toLowerCase()}`}
      style={({ pressed }) => ({ height: ROW_H * k })}
    >
      <View style={{ position: 'absolute', left: 30 * k, top: 0 }}>
        <Plate recipe={recipe} size={199 * k} />
      </View>

      <Plaque radius={20 * k} style={{ position: 'absolute', left: 246 * k, top: 42 * k, width: 144 * k }}>
        <View style={{ paddingHorizontal: 14 * k, paddingTop: 11 * k, paddingBottom: 12 * k }}>
          <Text style={[s.name, { fontSize: 17.3 * k, lineHeight: 18 * k }]} numberOfLines={3}>
            {recipe.name}
          </Text>
          <View style={[s.meta, { marginTop: 8 * k, gap: 8 * k }]}>
            <View style={[s.chip, { gap: 5 * k }]}>
              <View style={[s.clock, { width: 11 * k, height: 11 * k, borderRadius: 6 * k }]}>
                <View style={[s.hand, { height: 4 * k, top: 1.5 * k, left: 4 * k }]} />
              </View>
              <Text style={[s.metaT, { fontSize: 12.2 * k }]}>{dur(recipe.total)}</Text>
            </View>
            <View style={[s.dot, { width: 3 * k, height: 3 * k }]} />
            <View style={[s.chip, { gap: 5 * k }]}>
              <View style={{ flexDirection: 'row', gap: 2 * k, alignItems: 'flex-end' }}>
                {[1, 2, 3].map((n) => (
                  <View
                    key={n}
                    style={{ width: 3 * k, height: (4 + n * 2.5) * k, borderRadius: 1.5 * k, backgroundColor: n <= level ? '#FFFFFF' : 'rgba(255,255,255,0.28)' }}
                  />
                ))}
              </View>
              <Text style={[s.metaT, { fontSize: 12.2 * k }]}>{recipe.diff.toLowerCase()}</Text>
            </View>
          </View>
          {/* Calories are premium: a plain lock stands in for the number. */}
          <View style={{ marginTop: 4 * k }}>
            {premium ? <Text style={[s.kcal, { fontSize: 11.5 * k }]}>{recipe.kcal} ккал</Text> : <Lock label="ккал" size={13} color="rgba(255,255,255,0.6)" />}
          </View>
          {/* Why this dish is up here: what the person buys, cooks, has at home. */}
          {note && (
            <Text style={[s.note, { fontSize: 10.8 * k, lineHeight: 11.5 * k, marginTop: 4 * k }]} numberOfLines={2}>
              {note}
            </Text>
          )}
        </View>
      </Plaque>
    </Tap>
  );
}

const s = StyleSheet.create({
  name: { fontFamily: fontMedium, color: '#FFFFFF', letterSpacing: 0.2 },
  meta: { flexDirection: 'row', alignItems: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center' },
  metaT: { fontFamily: font, color: 'rgba(255,255,255,0.85)' },
  kcal: { fontFamily: fontLight, color: 'rgba(255,255,255,0.6)' },
  note: { fontFamily: font, color: '#B9CC98' },
  dot: { borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.4)' },
  clock: { borderWidth: 1.4, borderColor: 'rgba(255,255,255,0.72)' },
  hand: { position: 'absolute', width: 1.4, backgroundColor: 'rgba(255,255,255,0.72)' },
});
