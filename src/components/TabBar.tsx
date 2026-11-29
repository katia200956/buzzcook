import { Image } from 'expo-image';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font, fontMedium } from '../theme';
import { EdgeFade } from './EdgeFade';
import { useScale } from './scale';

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
          backgroundColor: '#141414',
          borderWidth: 1,
          borderColor: 'rgba(255,255,255,0.12)',
          boxShadow: '0px 8px 24px rgba(0,0,0,0.22)',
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
              backgroundColor: 'rgba(255,255,255,0.16)',
              transform: [{ translateX: Animated.multiply(pill, slot) }],
            }}
          />
        )}
        {TABS.map((name) => {
          const on = name === active;
          return (
            <Pressable
              key={name}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={labels[name]}
              onPress={() => press(name)}
              style={{ width: slot, height: 50 * k, alignItems: 'center', justifyContent: 'center', gap: 3 * k }}
            >
              <Image source={icons[name]} style={{ width: 22 * k, height: 22 * k, opacity: on ? 1 : 0.6 }} contentFit="contain" />
              <Text
                numberOfLines={1}
                style={{ fontFamily: on ? fontMedium : font, fontSize: 8.2 * k, lineHeight: 10 * k, letterSpacing: -0.2 * k, color: '#FFFFFF', opacity: on ? 1 : 0.6, textAlign: 'center' }}
              >
                {labels[name]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
    </>
  );
}
