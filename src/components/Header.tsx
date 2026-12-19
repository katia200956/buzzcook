import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ComponentRef, useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, TextInput, View } from 'react-native';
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
import { EASE, ND, Tap } from './motion';

// Where the header row starts, and how much room the feed leaves above its first item.
export const headerTop = (inset: number, k: number) => Math.max(inset + 6, 14 * k);
export const headerRoom = (inset: number, k: number) => headerTop(inset, k) + 106 * k;

// Home screen only. Top row from the Figma frames: round calorie button (in place of the logo), search pill, square menu button.
export function Header({
  query,
  onQuery,
  compact = false,
}: {
  query?: string;
  onQuery?: (q: string) => void;
  compact?: boolean; // the feed is scrolled: only the search row stays
}) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const top = headerTop(insets.top, k);
  const { premium, showPaywall, diary, goal, cookLog } = useStore();
  const run = streakOf(proofTimes(cookLog)).run;
  const eaten = (diary[dayKey(new Date())] ?? []).reduce((a, e) => a + e.kcal, 0);
  const [row2] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.timing(row2, { toValue: compact ? 0 : 1, duration: 200, easing: EASE, useNativeDriver: ND }).start();
  }, [compact, row2]);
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
    <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: top, paddingHorizontal: 20 * k, zIndex: 10 }}>
      <EdgeFade edge="top" height={top + (compact ? 70 : 126) * k} />
      <View style={s.row}>
        {/* Premium calorie diary in the black ring circle (where the logo was). On free it carries a lock and opens the paywall. */}
        <Tap
          onPress={() => (premium ? router.push('/diary') : showPaywall(true))}
          accessibilityRole="button"
          accessibilityLabel={premium ? 'Щоденник калорій' : 'Щоденник калорій: доступно в Buzzcook+'}
          style={({ pressed }) => ({ })}
        >
          <View style={[s.kcal, { width: 44 * k, height: 44 * k }]}>
            {/* Just the ring: a light grey track that fills green as today's calories are added. */}
            <Ring size={34 * k} width={3 * k} value={eaten / Math.max(goal, 1)} />
            {/* Says what the ring is for, so it isn't a mystery black circle (2026-12-05 review). */}
            <Text pointerEvents="none" style={{ position: 'absolute', fontFamily: font, fontSize: 8 * k, color: '#FFFFFF', opacity: 0.85 }}>ккал</Text>
            {!premium && (
              <View style={[s.badge, { width: 18 * k, height: 18 * k, top: -4 * k, right: -4 * k }]}>
                <Image source={require('../../assets/icons/lock.svg')} style={{ width: 10 * k, height: 10 * k }} tintColor="#FFFFFF" />
              </View>
            )}
          </View>
        </Tap>
        {/* The search sits on the dark plaque so the white text reads on any background. */}
        <Plaque radius={100} style={{ flex: 1, marginHorizontal: 10 * k, height: 44 * k, flexDirection: 'row', alignItems: 'center' }}>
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
        <Tap onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Налаштування" style={({ pressed }) => ({ })}>
          <View style={[s.kcal, { width: 44 * k, height: 44 * k }]}>
            <Image source={require('../../assets/icons/settings.svg')} style={{ width: 22 * k, height: 22 * k }} />
          </View>
        </Tap>
      </View>
      <Animated.View pointerEvents={compact ? 'none' : 'box-none'} style={[s.row, { marginTop: 12 * k, opacity: row2, transform: [{ translateY: row2.interpolate({ inputRange: [0, 1], outputRange: [-14 * k, 0] }) }] }]}>
        {/* The map of places nearby, under the calorie button. */}
        <Tap
          onPress={() => router.push('/map')}
          accessibilityRole="button"
          accessibilityLabel="Карта закладів поруч"
          hitSlop={6}
        >
          <View style={[s.kcal, { width: 44 * k, height: 36 * k }]}>
            <Image source={require('../../assets/icons/map.svg')} style={{ width: 18 * k, height: 18 * k }} tintColor="#FFFFFF" />
          </View>
        </Tap>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k }}>
          {/* The streak, seen every day: days in a row with a photographed dish; tap for the profile. */}
          <Tap onPress={() => router.navigate('/profile')} accessibilityRole="button" accessibilityLabel={`Стрік: ${run} ${daysWord(run)} поспіль`} hitSlop={6}>
            <Plaque radius={100} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k, height: 36 * k, paddingHorizontal: 14 * k }}>
              <Text style={{ fontSize: 13 * k }}>🔥</Text>
              <Text style={{ fontFamily: font, fontSize: 13 * k, color: '#FFFFFF', opacity: run ? 1 : 0.7 }}>{run} {daysWord(run)}</Text>
            </Plaque>
          </Tap>
          {/* The money saved so far; tap for the savings screen. */}
          <SavedBadge />
        </View>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kcal: { borderRadius: 100, backgroundColor: '#000000', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.45)', boxShadow: '0px 2px 8px 2px rgba(0,0,0,0.15)' },
  badge: { position: 'absolute', borderRadius: 100, backgroundColor: sage, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, fontFamily: font, color: '#FFFFFF', paddingVertical: 0, position: 'relative', zIndex: 1, outlineStyle: 'none' } as any,
});
