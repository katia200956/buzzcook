import { Image } from 'expo-image';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';
import { BlurView } from 'expo-blur';
import { Animated, PanResponder, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { Text } from './Text';
import { useStore } from './store';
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
  const here = state.routes[state.index];
  const routeOf = (name: string) => state.routes.find((r) => r.name === name)!;

  const pad = 6 * k;
  const barW = Math.min(width - 24 * k, 380 * k);
  const slot = (barW - pad * 2) / TABS.length;
  const idx = Math.max(0, TABS.indexOf(active));
  const [pill] = useState(() => new Animated.Value(idx));
  useEffect(() => {
    Animated.spring(pill, { toValue: TABS.indexOf(active), useNativeDriver: Platform.OS !== 'web', damping: 20, stiffness: 260, mass: 0.7 }).start();
  }, [active, pill]);

  const dark = t.mode === 'dark';
  // The pill can be dragged along the bar like a drop of glass; where it is let go, that tab opens.
  const [held] = useState(() => new Animated.Value(0));
  const press = (name: string) => {
    const route = routeOf(name);
    const e = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
    if (!e.defaultPrevented && focused !== name) navigateToTab(route.key);
  };
  const settle = (to: number) => {
    Animated.spring(held, { toValue: 0, useNativeDriver: ND, stiffness: 300, damping: 18 }).start();
    Animated.spring(pill, { toValue: to, useNativeDriver: Platform.OS !== 'web', damping: 20, stiffness: 260, mass: 0.7 }).start();
  };
  // Where the finger is along the bar, in tabs (0 = the first one).
  const at = (pageX: number) => (pageX - (width - barW) / 2 - pad) / slot;
  const last = TABS.length - 1;
  const drag = PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
    onPanResponderGrant: () => Animated.spring(held, { toValue: 1, useNativeDriver: ND, stiffness: 300, damping: 18 }).start(),
    onPanResponderMove: (e) => pill.setValue(Math.max(0, Math.min(last, at(e.nativeEvent.pageX) - 0.5))),
    onPanResponderRelease: (e) => {
      const i = Math.max(0, Math.min(last, Math.floor(at(e.nativeEvent.pageX))));
      settle(i);
      tick();
      press(TABS[i]);
    },
    onPanResponderTerminate: () => settle(TABS.indexOf(active)),
  });

  const bottom = Math.max(insets.bottom - 4 * k, 16 * k);
  // A page about one dish has no tab bar: a back arrow on top and its own button below.
  if (here?.name === 'recipe/[id]') return null;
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
          // Glass: what scrolls behind shows through, blurred and a touch brighter, with a lit upper edge.
          backgroundColor: dark ? 'rgba(44,44,46,0.62)' : 'rgba(255,255,255,0.62)',
          boxShadow: `0px 6px 24px rgba(0,0,0,0.12), inset 0px 1px 0px ${dark ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.9)'}, inset 0px 0px 0px 1px ${dark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)'}`,
          ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(22px) saturate(180%)', WebkitBackdropFilter: 'blur(22px) saturate(180%)' } as object) : null),
        }}
        {...drag.panHandlers}
      >
        {Platform.OS !== 'web' && <BlurView intensity={40} tint={dark ? 'dark' : 'light'} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderRadius: 100, overflow: 'hidden' }} />}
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
              // The drop of glass under the finger: brighter than the bar, and it swells a little while it is dragged.
              backgroundColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.85)',
              boxShadow: `0px 2px 10px rgba(0,0,0,0.10), inset 0px 1px 0px ${dark ? 'rgba(255,255,255,0.25)' : '#FFFFFF'}`,
              transform: [{ translateX: Animated.multiply(pill, slot) }, { scaleX: held.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }, { scaleY: held.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) }],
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
// The red dot with a number, like an unread message: it pops in when products land on the list.
function Badge({ n, k, at }: { n: number; k: number; at: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    v.setValue(0.4);
    Animated.spring(v, { toValue: 1, useNativeDriver: ND, stiffness: 320, damping: 10, mass: 0.6 }).start();
  }, [n, v]);
  return (
    <Animated.View style={{ position: 'absolute', top: 4 * k, right: at, minWidth: 16 * k, height: 16 * k, paddingHorizontal: 4 * k, borderRadius: 100, backgroundColor: '#FF3B30', alignItems: 'center', justifyContent: 'center', transform: [{ scale: v }] }}>
      <Text style={{ fontFamily: fontBold, fontSize: 9.5 * k, lineHeight: 12 * k, color: '#FFFFFF' }}>{n > 9 ? '9+' : n}</Text>
    </Animated.View>
  );
}

function TabItem({ name, on, slot, onPress }: { name: string; on: boolean; slot: number; onPress: () => void }) {
  const k = useScale();
  const { shopNew } = useStore();
  const badge = name === 'process' && !on ? shopNew || 0 : 0;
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
      {badge > 0 && <Badge n={badge} k={k} at={slot / 2 - 22 * k} />}
    </Pressable>
  );
}
