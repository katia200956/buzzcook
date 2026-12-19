import { Image } from 'expo-image';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, fontBold, useTheme } from '../theme';
import { EdgeFade } from './EdgeFade';
import { useScale } from './scale';
import { ND, tick } from './motion';

const icons: Record<string, number> = {
  index: require('../../assets/tabs/home.svg'),
  plan: require('../../assets/tabs/plan.svg'),
  process: require('../../assets/tabs/cart.svg'),
  cart: require('../../assets/tabs/fridge.svg'),
  profile: require('../../assets/tabs/user.svg'),
};
const labels: Record<string, string> = { index: 'Головна', plan: 'План', process: 'Покупки', cart: 'Холодильник', profile: 'Профіль' };
const TABS = ['index', 'plan', 'process', 'cart', 'profile'];

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

// One solid near-black capsule with all five tabs in equal slots (icon over label); a soft pill
// slides under the active one. Same icon set, size and stroke for every tab, so they line up.
export function TabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const k = useScale();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const t = useTheme();
  const focused = state.routes[state.index]?.name;
  const active = icons[focused] ? focused : 'index';
  const routeOf = (name: string) => state.routes.find((r) => r.name === name)!;

  const pad = 6 * k;
  const barW = Math.min(width - 24 * k, 380 * k);
  const slot = (barW - pad * 2) / TABS.length;
  const idx = Math.max(0, TABS.indexOf(active));
  const [pill] = useState(() => new Animated.Value(idx));
  useEffect(() => {
    Animated.spring(pill, { toValue: TABS.indexOf(active), useNativeDriver: Platform.OS !== 'web', damping: 20, stiffness: 260, mass: 0.7 }).start();
  }, [active, pill]);

  const press = (name: string) => {
    const route = routeOf(name);
    const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!e.defaultPrevented && focused !== name) navigateToTab(route.key);
  };

  const bottom = Math.max(insets.bottom - 4 * k, 16 * k);
  return (
    <>
    {/* Content scrolls under a see-through, slightly blurred edge around the bar. */}
    <EdgeFade edge="bottom" height={bottom + 64 * k + 40 * k} />
    <View
      pointerEvents="box-none"
      style={{ position: 'absolute', left: 0, right: 0, bottom, alignItems: 'center' }}
    >
      <View
        role="tablist"
        style={{
          width: barW,
          height: 64 * k,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: pad,
          borderRadius: 100,
          backgroundColor: t.mode === 'dark' ? 'rgba(30,30,32,0.94)' : 'rgba(255,255,255,0.94)',
          borderWidth: 1,
          borderColor: t.border,
          boxShadow: '0px 4px 18px rgba(0,0,0,0.08)',
        }}
      >
        {TABS.includes(active) && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: pad,
              top: 6 * k,
              width: slot,
              height: 50 * k,
              borderRadius: 100,
              backgroundColor: t.glass,
              transform: [{ translateX: Animated.multiply(pill, slot) }],
            }}
          />
        )}
        {TABS.map((name) => (
          <TabItem key={name} name={name} on={name === active} slot={slot} onPress={() => press(name)} />
        ))}
      </View>
    </View>
    </>
  );
}

// One tab: the icon dips under the finger, and lifts with a small spring when its tab becomes active.
function TabItem({ name, on, slot, onPress }: { name: string; on: boolean; slot: number; onPress: () => void }) {
  const k = useScale();
  const t = useTheme();
  const [down] = useState(() => new Animated.Value(0));
  const [lit] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    Animated.spring(lit, { toValue: on ? 1 : 0, useNativeDriver: ND, stiffness: 300, damping: 16, mass: 0.6 }).start();
  }, [on, lit]);
  const fade = lit.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1], extrapolate: 'clamp' });
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={labels[name]}
      onPress={() => {
        if (!on) tick();
        onPress();
      }}
      onPressIn={() => Animated.timing(down, { toValue: 1, duration: 90, useNativeDriver: ND }).start()}
      onPressOut={() => Animated.spring(down, { toValue: 0, useNativeDriver: ND, stiffness: 320, damping: 18, mass: 0.6 }).start()}
      style={{ width: slot, height: 50 * k, alignItems: 'center', justifyContent: 'center' }}
    >
      <Animated.View style={{ alignItems: 'center', gap: 3 * k, opacity: fade, transform: [{ scale: down.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) }] }}>
        <Animated.View style={{ transform: [{ scale: lit.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }, { translateY: lit.interpolate({ inputRange: [0, 1], outputRange: [1 * k, 0] }) }] }}>
          <Image source={icons[name]} style={{ width: 22 * k, height: 22 * k }} contentFit="contain" tintColor={t.text} />
        </Animated.View>
        <Text numberOfLines={1} style={{ fontFamily: on ? fontBold : font, fontSize: 9 * k, lineHeight: 11 * k, letterSpacing: -0.4 * k, color: t.text, textAlign: 'center' }}>
          {labels[name]}
        </Text>
      </Animated.View>
    </Pressable>
  );
}
