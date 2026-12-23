import * as Haptics from 'expo-haptics';
import { ComponentProps, ReactNode, useEffect, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, Pressable, StyleProp, StyleSheet, TextStyle, View, ViewStyle } from 'react-native';
import { Text } from './Text';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontMedium } from '../theme';
import { useScale } from './scale';

// The app's motion in one place, so every screen moves the same way: one easing curve, three
// durations, one press spring. Nothing here changes how a screen looks at rest.
export const ND = Platform.OS !== 'web';
export const EASE = Easing.bezier(0.22, 1, 0.36, 1); // quick start, long soft landing
export const EASE_IN = Easing.bezier(0.4, 0, 1, 1);
export const FAST = 140;
export const BASE = 240;
export const SLOW = 420;

export const tick = () => void Haptics.selectionAsync().catch(() => {});
export const thud = () => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
export const cheer = () => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

// People who turned "reduce motion" on get fades only: no sliding, no confetti.
export function useReduceMotion() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => live && setOn(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOn);
    return () => {
      live = false;
      sub?.remove?.();
    };
  }, []);
  return on;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
type PressableProps = ComponentProps<typeof Pressable>;

// A Pressable that gives under the finger: it sinks a little at once and springs back on release.
// Takes the same props as Pressable (a style function with `pressed` works too), so it drops in
// anywhere. `to` is how small it gets; `haptic` adds the light selection click.
export function Tap({ style, onPressIn, onPressOut, onPress, to = 0.96, haptic, ...rest }: PressableProps & { to?: number; haptic?: boolean }) {
  const [v] = useState(() => new Animated.Value(0));
  const [pressed, setPressed] = useState(false);
  const flat = (StyleSheet.flatten(typeof style === 'function' ? style({ pressed, hovered: false } as any) : style) ?? {}) as ViewStyle;
  const { transform, ...box } = flat;
  // In a browser the press is a CSS transition: the browser moves it on its own thread, so it stays
  // smooth while the page is busy, and a button at rest costs nothing.
  if (!ND)
    return (
      <Pressable
        {...rest}
        onPress={(e) => {
          if (haptic) tick();
          onPress?.(e);
        }}
        onPressIn={(e) => {
          setPressed(true);
          onPressIn?.(e);
        }}
        onPressOut={(e) => {
          setPressed(false);
          onPressOut?.(e);
        }}
        style={[
          box,
          { transform: [...(Array.isArray(transform) ? transform : []), ...(pressed ? [{ scale: to }] : [])] as any, transitionProperty: 'transform', transitionDuration: pressed ? '90ms' : '260ms', transitionTimingFunction: pressed ? 'ease-out' : 'cubic-bezier(0.3, 1.5, 0.5, 1)' } as any,
        ]}
      />
    );
  const scale = v.interpolate({ inputRange: [0, 1], outputRange: [1, to] });
  return (
    <AnimatedPressable
      {...rest}
      onPress={(e) => {
        if (haptic) tick();
        onPress?.(e);
      }}
      onPressIn={(e) => {
        setPressed(true);
        Animated.timing(v, { toValue: 1, duration: 90, easing: Easing.out(Easing.quad), useNativeDriver: ND }).start();
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        setPressed(false);
        Animated.spring(v, { toValue: 0, stiffness: 320, damping: 20, mass: 0.6, useNativeDriver: ND }).start();
        onPressOut?.(e);
      }}
      style={[box, { transform: [...(Array.isArray(transform) ? transform : []), { scale }] as any }]}
    />
  );
}

// Content that arrives: fades in and rises a few points. `delay` staggers a group.
// `on` replays it (a tab coming back into focus, a new stage of a flow).
export function Enter({ children, delay = 0, y = 10, on, style, duration = SLOW }: { children: ReactNode; delay?: number; y?: number; on?: unknown; style?: StyleProp<ViewStyle>; duration?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  const still = useReduceMotion();
  useEffect(() => {
    if (!ND) return;
    v.setValue(0);
    const a = Animated.timing(v, { toValue: 1, duration, delay, easing: EASE, useNativeDriver: ND });
    a.start();
    return () => a.stop();
  }, [v, delay, duration, on]);
  // In a browser the arrival is a CSS animation, run by the browser itself rather than frame by frame in code.
  if (!ND)
    return (
      <View
        key={String(on)}
        style={[
          style,
          { animationKeyframes: { from: { opacity: 0, transform: `translateY(${still ? 0 : y}px)` }, to: { opacity: 1, transform: 'translateY(0px)' } }, animationDuration: `${duration}ms`, animationDelay: `${delay}ms`, animationTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)', animationFillMode: 'both' } as any,
        ]}
      >
        {children}
      </View>
    );
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ translateY: still ? 0 : v.interpolate({ inputRange: [0, 1], outputRange: [y, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

// Where each small heart ends up (x, y), its size and its tilt.
const HEARTS: [number, number, number, number][] = [
  [-26, -34, 11, -18],
  [-10, -52, 14, -6],
  [12, -46, 10, 10],
  [28, -30, 13, 20],
  [-34, -8, 9, -24],
  [34, -6, 9, 24],
];

// The favourite heart keeps its glyph; saving makes it pop and sends one thin ring outwards.
export function Heart({ on, onPress, style, label, hitSlop = 10, box }: { on: boolean; onPress: () => void; style: StyleProp<TextStyle>; label: string; hitSlop?: number; box?: StyleProp<ViewStyle> }) {
  const [pop] = useState(() => new Animated.Value(1));
  const [ring] = useState(() => new Animated.Value(1));
  const [fly] = useState(() => new Animated.Value(1));
  const color = (StyleSheet.flatten(style) as TextStyle)?.color ?? '#FFFFFF';
  const glyph = ((StyleSheet.flatten(style) as TextStyle)?.fontSize ?? 18) * 1.2;
  // The ring and the small hearts exist only while they fly: a heart at rest is one drawing.
  const [burst, setBurst] = useState(false);
  const press = () => {
    if (!on) {
      cheer();
      setBurst(true);
      pop.setValue(0.6);
      Animated.spring(pop, { toValue: 1, stiffness: 300, damping: 9, mass: 0.6, useNativeDriver: ND }).start();
      ring.setValue(0);
      Animated.timing(ring, { toValue: 1, duration: 520, easing: EASE, useNativeDriver: ND }).start();
      fly.setValue(0);
      Animated.timing(fly, { toValue: 1, duration: 1100, easing: Easing.out(Easing.quad), useNativeDriver: ND }).start(() => setBurst(false));
    } else {
      tick();
      pop.setValue(0.85);
      Animated.spring(pop, { toValue: 1, stiffness: 320, damping: 18, mass: 0.6, useNativeDriver: ND }).start();
    }
    onPress();
  };
  return (
    <Pressable onPress={press} hitSlop={hitSlop} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={label} style={[{ alignItems: 'center', justifyContent: 'center' }, box]}>
      {burst && <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: color, opacity: ring.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.6, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.7] }) }] }}
      />}
      {/* Saving sends a few small hearts up and apart; they fade on the way. */}
      {burst && HEARTS.map(([dx, dy, size, turn], i) => (
        <Animated.Text
          key={i}
          pointerEvents="none"
          style={{
            position: 'absolute',
            fontSize: size,
            lineHeight: size * 1.25,
            color,
            opacity: fly.interpolate({ inputRange: [0, 0.08, 0.7, 1], outputRange: [0, 1, 1, 0] }),
            transform: [
              { translateX: fly.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
              { translateY: fly.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
              { scale: fly.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.3, 1.1, 0.8] }) },
              { rotate: `${turn}deg` },
            ],
          }}
        >
          ♥
        </Animated.Text>
      ))}
      {/* Drawn, not typed: the outline is thick enough to read on a photo, and looks the same on every phone. */}
      <Animated.View style={{ transform: [{ scale: pop }] }}>
        <Svg width={glyph} height={glyph} viewBox="0 0 24 24">
          <Path
            d="M12 20.5C7 16.6 3 13.2 3 8.9 3 6.2 5.1 4 7.8 4c1.6 0 3.2.8 4.2 2.2C13 4.8 14.6 4 16.2 4 18.9 4 21 6.2 21 8.9c0 4.3-4 7.7-9 11.6z"
            fill={on ? String(color) : 'none'}
            stroke={String(color)}
            strokeWidth={2.6}
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>
    </Pressable>
  );
}

// Opens and closes its content by height, with the content fading in behind.
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  const [v] = useState(() => new Animated.Value(open ? 1 : 0));
  const [h, setH] = useState(0);
  useEffect(() => {
    const a = Animated.timing(v, { toValue: open ? 1 : 0, duration: open ? 280 : 200, easing: open ? EASE : EASE_IN, useNativeDriver: false });
    a.start();
    return () => a.stop();
  }, [open, v]);
  return (
    <Animated.View pointerEvents={open ? 'auto' : 'none'} accessibilityElementsHidden={!open} importantForAccessibility={open ? 'auto' : 'no-hide-descendants'} aria-hidden={!open} style={{ overflow: 'hidden', opacity: v, height: h ? v.interpolate({ inputRange: [0, 1], outputRange: [0, h] }) : 0 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0 }} onLayout={(e) => setH(e.nativeEvent.layout.height)}>
        {children}
      </View>
    </Animated.View>
  );
}

// A fill that fades in behind a control when it is chosen (chips, segments), instead of snapping.
export function Fill({ on, color, radius = 100, style }: { on: boolean; color: string; radius?: number; style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    Animated.timing(v, { toValue: on ? 1 : 0, duration: on ? 200 : 160, easing: EASE, useNativeDriver: ND }).start();
  }, [on, v]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, backgroundColor: color, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) }] }, style]} />;
}

// A quiet placeholder while something loads: the block breathes between two greys.
export function Skeleton({ width, height, radius = 8, color = 'rgba(128,128,128,0.22)', style }: { width?: number | `${number}%`; height: number; radius?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
        Animated.timing(v, { toValue: 0, duration: 800, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
      ]),
    );
    a.start();
    return () => a.stop();
  }, [v]);
  return <Animated.View style={[{ width, height, borderRadius: radius, backgroundColor: color, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] }) }, style]} />;
}

// Rows of skeleton lines standing in for a list that is being read (a receipt, a product, a dish).
export function SkeletonRows({ n = 4, color }: { n?: number; color?: string }) {
  const k = useScale();
  return (
    <View style={{ alignSelf: 'stretch', gap: 12 * k }} accessibilityRole="progressbar" accessibilityLabel="Завантаження">
      {Array.from({ length: n }, (_, i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
          <Skeleton width={36 * k} height={36 * k} radius={10 * k} color={color} />
          <View style={{ flex: 1, gap: 6 * k }}>
            <Skeleton width={`${[72, 54, 64, 46][i % 4]}%`} height={11 * k} color={color} />
            <Skeleton width={`${[38, 30, 44, 26][i % 4]}%`} height={9 * k} color={color} />
          </View>
        </View>
      ))}
    </View>
  );
}

// Three dots that take turns: a calmer "working on it" than a spinner.
export function Dots({ color, size = 6 }: { color: string; size?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const a = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.linear, useNativeDriver: ND }));
    a.start();
    return () => a.stop();
  }, [v]);
  return (
    <View style={{ flexDirection: 'row', gap: size * 0.7, alignItems: 'center' }} accessibilityRole="progressbar">
      {[0, 1, 2].map((i) => {
        const a = i * 0.18;
        const opacity = v.interpolate({ inputRange: [0, a, a + 0.2, a + 0.45, 1], outputRange: [0.3, 0.3, 1, 0.3, 0.3] });
        const translateY = v.interpolate({ inputRange: [0, a, a + 0.2, a + 0.45, 1], outputRange: [0, 0, -size * 0.5, 0, 0] });
        return <Animated.View key={i} style={{ width: size, height: size, borderRadius: size, backgroundColor: color, opacity, transform: [{ translateY }] }} />;
      })}
    </View>
  );
}

// A tick that draws in a circle, for "done" moments that don't need a whole screen.
export function CheckPop({ size, color, bg, on = true }: { size: number; color: string; bg: string; on?: boolean }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) return void v.setValue(0);
    Animated.spring(v, { toValue: 1, stiffness: 260, damping: 14, mass: 0.7, useNativeDriver: ND }).start();
  }, [on, v]);
  return (
    <Animated.View style={{ width: size, height: size, borderRadius: size, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', opacity: v.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: v }] }}>
      <View style={{ width: size * 0.26, height: size * 0.46, borderRightWidth: Math.max(1.5, size * 0.1), borderBottomWidth: Math.max(1.5, size * 0.1), borderColor: color, transform: [{ rotate: '45deg' }, { translateY: -size * 0.04 }] }} />
    </Animated.View>
  );
}

// Monochrome confetti: a short, soft fall of white and grey paper, once. Stays inside the two colours.
export function Confetti({ width, height, delay = 0, count = 26 }: { width: number; height: number; delay?: number; count?: number }) {
  const [v] = useState(() => new Animated.Value(0));
  const still = useReduceMotion();
  // Positions come from the index, not from Math.random, so every render draws the same pieces.
  const [bits] = useState(() =>
    Array.from({ length: count }, (_, i) => {
      const r = (n: number) => ((Math.sin((i + 1) * 12.9898 * n) * 43758.5453) % 1 + 1) % 1;
      return { x: r(1), drift: (r(2) - 0.5) * 0.3, start: r(3) * 0.35, w: 4 + r(4) * 4, h: 7 + r(5) * 7, spin: (r(6) - 0.5) * 6, tone: ['#FFFFFF', '#D9D9D7', '#8E8E8C'][i % 3], fall: 0.55 + r(7) * 0.45 };
    }),
  );
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration: 2600, delay, easing: Easing.out(Easing.quad), useNativeDriver: ND });
    a.start();
    return () => a.stop();
  }, [v, delay]);
  if (still) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height, overflow: 'hidden' }}>
      {bits.map((b, i) => {
        const span = [b.start, Math.min(0.999, b.start + 0.65)];
        return (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: b.x * width,
              top: -20,
              width: b.w,
              height: b.h,
              borderRadius: 1.5,
              backgroundColor: b.tone,
              opacity: v.interpolate({ inputRange: [0, span[0], span[0] + 0.05, span[1] - 0.15, span[1], 1], outputRange: [0, 0, 0.9, 0.9, 0, 0] }),
              transform: [
                { translateY: v.interpolate({ inputRange: [0, span[0], span[1], 1], outputRange: [0, 0, height * b.fall, height * b.fall] }) },
                { translateX: v.interpolate({ inputRange: [0, span[0], span[1], 1], outputRange: [0, 0, width * b.drift, width * b.drift] }) },
                { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ['0rad', `${b.spin}rad`] }) },
                { rotateX: v.interpolate({ inputRange: [0, 1], outputRange: ['0rad', `${b.spin * 2}rad`] }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

// ---- Toast: one short line that confirms an action ("Додано до списку"), a failure or work in progress.
type ToastKind = 'ok' | 'fail' | 'busy';
type ToastAction = { label: string; run: () => void };
type ToastState = { id: number; text: string; kind: ToastKind; action?: ToastAction } | null;
let current: ToastState = null;
let seq = 0;
const subs = new Set<() => void>();
const emit = (next: ToastState) => {
  current = next;
  subs.forEach((f) => f());
};
// `action` adds one button to the line ("Скасувати"); such a toast stays a little longer.
export function toast(text: string, kind: ToastKind = 'ok', action?: ToastAction) {
  if (kind === 'fail') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  emit({ id: ++seq, text, kind, action });
}
export const hideToast = () => emit(null);

// Sits once at the root, above the tab bar. Near-black capsule with white text, like the tab bar.
export function ToastHost() {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const live = useSyncExternalStore(
    (f) => (subs.add(f), () => void subs.delete(f)),
    () => current,
    () => null,
  );
  // The last toast stays on screen while it fades out; `last` only changes when a new one arrives.
  const [last, setLast] = useState<ToastState>(null);
  if (live && live !== last) setLast(live);
  const shown = live ?? last;
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!live) {
      Animated.timing(v, { toValue: 0, duration: FAST, easing: EASE_IN, useNativeDriver: ND }).start();
      return;
    }
    Animated.spring(v, { toValue: 1, stiffness: 300, damping: 24, mass: 0.7, useNativeDriver: ND }).start();
    if (live.kind === 'busy') return;
    const id = setTimeout(() => current?.id === live.id && emit(null), live.action ? 4200 : live.kind === 'fail' ? 3200 : 1900);
    return () => clearTimeout(id);
  }, [live, v]);
  if (!shown) return null;
  return (
    <View pointerEvents={live?.action ? 'box-none' : 'none'} style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 16 * k) + 84 * k, alignItems: 'center', zIndex: 100 }}>
      <Animated.View
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={{ maxWidth: '86%', flexDirection: 'row', alignItems: 'center', gap: 8 * k, paddingHorizontal: 14 * k, paddingVertical: 10 * k, borderRadius: 100, backgroundColor: '#141414', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', boxShadow: '0px 8px 24px rgba(0,0,0,0.28)', opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) }] }}
      >
        {shown.kind === 'ok' && <CheckPop key={shown.id} size={18 * k} color="#141414" bg="#FFFFFF" />}
        {shown.kind === 'busy' && <Dots color="#FFFFFF" size={5 * k} />}
        {shown.kind === 'fail' && <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: '#FFFFFF' }}>!</Text>}
        <Text numberOfLines={2} style={{ flexShrink: 1, fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 16 * k, color: '#FFFFFF' }}>
          {shown.text}
        </Text>
        {shown.action && (
          <Tap onPress={() => (shown.action!.run(), hideToast())} hitSlop={10} accessibilityRole="button" accessibilityLabel={shown.action.label} style={{ marginLeft: 4 * k, paddingLeft: 10 * k, borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.25)' }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 16 * k, color: '#FFFFFF' }}>{shown.action.label}</Text>
          </Tap>
        )}
      </Animated.View>
    </View>
  );
}
