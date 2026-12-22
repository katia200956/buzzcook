import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ComponentRef, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { Text } from './Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dayKey } from '../data';
import { font, sage } from '../theme';
import { EdgeFade } from './EdgeFade';
import { Plaque } from './Plaque';
import { Ring } from './Ring';
import { useScale } from './scale';
import { useStore } from './store';
import { Tap } from './motion';

// Where the header row starts, and how much room the feed leaves above its first item.
export const headerTop = (inset: number, k: number) => Math.max(inset + 6, 14 * k);
export const headerRoom = (inset: number, k: number) => headerTop(inset, k) + 58 * k;

// Home screen only. One row: the search, the map and the round calorie button. Settings, the streak and the savings live in the profile.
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
  const { premium, showPaywall, diary, goal } = useStore();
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
    <View pointerEvents="box-none" style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: top, paddingHorizontal: 20 * k, zIndex: 10 }}>
      <EdgeFade edge="top" height={top + 70 * k} />
      <View style={s.row}>
        {/* The search sits on the dark plaque so the white text reads on any background. */}
        <Plaque radius={100} style={{ flex: 1, marginRight: 8 * k, height: 44 * k, flexDirection: 'row', alignItems: 'center' }}>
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
        {/* The map of places nearby. */}
        <Tap onPress={() => router.push('/map')} accessibilityRole="button" accessibilityLabel="Карта закладів поруч" style={{ marginRight: 8 * k }}>
          <View style={[s.kcal, { width: 44 * k, height: 44 * k }]}>
            <Image source={require('../../assets/icons/map.svg')} style={{ width: 20 * k, height: 20 * k }} tintColor="#FFFFFF" />
          </View>
        </Tap>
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
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  kcal: { borderRadius: 100, backgroundColor: '#3A3A3C', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', borderRadius: 100, backgroundColor: sage, alignItems: 'center', justifyContent: 'center' },
  input: { flex: 1, fontFamily: font, color: '#FFFFFF', paddingVertical: 0, position: 'relative', zIndex: 1, outlineStyle: 'none' } as any,
});
