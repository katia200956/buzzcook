import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ComponentRef, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dayKey } from '../data';
import { daysWord, proofTimes, streakOf } from '../data/streak';
import { font, sage } from '../theme';
import { SavedBadge } from './Cost';
import { EdgeFade } from './EdgeFade';
import { Plaque } from './Plaque';
import { Ring } from './Ring';
import { useScale } from './scale';
import { useStore } from './store';
import { Tap } from './motion';

// Where the header row starts, and how much room the feed leaves above its first item.
export const headerTop = (inset: number, k: number) => Math.max(inset + 6, 14 * k);
export const headerRoom = (inset: number, k: number) => headerTop(inset, k) + 100 * k;

// Home screen only. Top row from the Figma frames: round calorie button (in place of the logo), search pill, square menu button.
export function Header({
  query,
  onQuery,
}: {
  query?: string;
  onQuery?: (q: string) => void;
}) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const top = headerTop(insets.top, k);
  const { premium, showPaywall, diary, goal, cookLog } = useStore();
  const run = streakOf(proofTimes(cookLog)).run;
  const cap = { height: 36 * k, flexDirection: 'row' as const, alignItems: 'center' as const, justifyContent: 'center' as const, gap: 5 * k, paddingHorizontal: 6 * k };
  const capT = { fontFamily: font, fontSize: 12 * k, color: '#FFFFFF', flexShrink: 1 };
  const eaten = (diary[dayKey(new Date())] ?? []).reduce((a, e) => a + e.kcal, 0);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [focused, setFocused] = useState(false);
  // While searching, the magnifier turns into a back arrow: one tap leaves the search, whatever is typed.
  const searching = focused || !!query;
  const leave = () => {
    onQuery?.('');
    input.current?.blur();
    setFocused(false);
  };

  // The header stays put over the feed; the feed scrolls under a see-through, slightly blurred edge.
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: top, paddingHorizontal: 18 * k, zIndex: 10 }}>
      <EdgeFade edge="top" height={top + 120 * k} />
      {/* Row 1: the search across the whole width and the settings gear. */}
      <View style={s.row}>
        {/* The search sits on the dark plaque so the white text reads on any background. */}
        <Plaque radius={100} style={{ flex: 1, marginRight: 10 * k, height: 44 * k, flexDirection: 'row', alignItems: 'center' }}>
          {searching ? (
            <Tap onPress={leave} hitSlop={10} accessibilityRole="button" accessibilityLabel="Вийти з пошуку"
              style={({ pressed }) => ({ width: 19 * k, marginLeft: 14 * k, alignItems: 'center', opacity: pressed ? 0.5 : 1 })}>
              <Text style={{ fontFamily: font, fontSize: 26 * k, lineHeight: 28 * k, marginTop: -3 * k, color: '#FFFFFF' }}>‹</Text>
            </Tap>
          ) : (
            <Image source={require('../../assets/figma/search.svg')} style={{ width: 19 * k, height: 19 * k, marginLeft: 14 * k }} />
          )}
          <TextInput
            ref={input}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            value={query}
            onChangeText={onQuery}
            placeholder="Пошук..."
            placeholderTextColor="rgba(255,255,255,0.7)"
            style={[s.input, { fontSize: 14.4 * k, marginLeft: 8 * k }]}
            returnKeyType="search"
          />
        </Plaque>
        {/* Gear = settings (meals, budget, time, reminders, account). */}
        <Tap onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Налаштування">
          <Plaque radius={100} style={{ width: 44 * k, height: 44 * k, alignItems: 'center', justifyContent: 'center' }}>
            <Image source={require('../../assets/icons/settings.svg')} style={{ width: 22 * k, height: 22 * k }} />
          </Plaque>
        </Tap>
      </View>
      {/* Row 2: four equal quiet capsules instead of round buttons of different sizes scattered over two rows
          (Петя, 2026-12-20: the top looked odd): calories, the map, the streak, the money saved. */}
      <View style={[s.row, { marginTop: 10 * k, gap: 8 * k }]}>
        <Tap
          onPress={() => (premium ? router.push('/diary') : showPaywall(true))}
          accessibilityRole="button"
          accessibilityLabel={premium ? 'Щоденник калорій' : 'Щоденник калорій: доступно в Buzzcook+'}
          style={{ flex: 1 }}
        >
          <Plaque radius={100} style={cap}>
            {premium ? <Ring size={18 * k} width={2.5 * k} value={eaten / Math.max(goal, 1)} /> : <Image source={require('../../assets/icons/lock.svg')} style={{ width: 12 * k, height: 12 * k }} tintColor="#FFFFFF" />}
            <Text numberOfLines={1} style={capT}>Ккал</Text>
          </Plaque>
        </Tap>
        <Tap onPress={() => router.push('/map')} accessibilityRole="button" accessibilityLabel="Карта закладів поруч" style={{ flex: 1 }}>
          <Plaque radius={100} style={cap}>
            <Image source={require('../../assets/icons/map.svg')} style={{ width: 14 * k, height: 14 * k }} tintColor="#FFFFFF" />
            <Text numberOfLines={1} style={capT}>Карта</Text>
          </Plaque>
        </Tap>
        {/* The streak, seen every day: days in a row with a photographed dish; tap for the profile. */}
        <Tap onPress={() => router.navigate('/profile')} accessibilityRole="button" accessibilityLabel={`Стрік: ${run} ${daysWord(run)} поспіль`} style={{ flex: 1 }}>
          <Plaque radius={100} style={cap}>
            <Text style={{ fontSize: 12 * k }}>🔥</Text>
            <Text numberOfLines={1} style={capT}>{run} {daysWord(run)}</Text>
          </Plaque>
        </Tap>
        {/* The money saved so far; tap for the savings screen. */}
        <SavedBadge flat />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kcal: { borderRadius: 100, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', boxShadow: '0px 2px 8px 2px rgba(0,0,0,0.15)' },
  ring: { borderRadius: 100, borderWidth: 2, borderColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', borderRadius: 100, backgroundColor: sage, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, fontFamily: font, color: '#FFFFFF', paddingVertical: 0, position: 'relative', zIndex: 1, outlineStyle: 'none' } as any,
});
