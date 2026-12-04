import { ComponentRef, forwardRef, ReactNode, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Animated, Easing, NativeScrollEvent, NativeSyntheticEvent, Platform, RefreshControl, ScrollView, ScrollViewProps, View } from 'react-native';
import { useTheme } from '../theme';
import { EASE, ND, tick } from './motion';
import { useScale } from './scale';

// A ScrollView you can pull down from the top to get something new, like a feed.
// The page moves down under the finger, a ring under the header turns as it is pulled, and past
// the line it keeps spinning for a moment while `onRefresh` deals the new content.
//
// Each platform gets the pull its own way:
// - web (iPhone Safari and the home-screen app): our own touch handling on the scrolling element,
//   so Safari's page reload and rubber band never take over the gesture;
// - iOS app: the ScrollView's own bounce, read from the scroll offset;
// - Android app: the system RefreshControl (Android has no bounce to read).
// `top` is where the content starts under the fixed header: the ring shows just below it.
type SV = ComponentRef<typeof ScrollView>;
type Props = ScrollViewProps & { onRefresh: () => void; top: number; enabled?: boolean; children: ReactNode };

const WAIT = 650; // how long the ring spins before the new dishes come in

export const PullScroll = forwardRef<SV, Props>(function PullScroll({ onRefresh, top, enabled = true, children, onScroll, onScrollEndDrag, ...rest }, outer) {
  const k = useScale();
  const t = useTheme();
  const ref = useRef<SV>(null);
  useImperativeHandle(outer, () => ref.current as SV);
  const size = 26 * k;
  const gap = 20 * k; // clear of the header's soft edge
  const hold = gap + size + 14 * k; // how far the page stays down while the ring spins
  const trigger = hold + 18 * k; // pull this far to refresh

  const [reveal] = useState(() => new Animated.Value(0)); // how far the page is pulled (drives the ring)
  const [shift] = useState(() => new Animated.Value(0)); // how far our wrapper moves the page
  const [spin] = useState(() => new Animated.Value(0));
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const live = useRef(true);
  useEffect(() => () => void (live.current = false), []);
  const webPull = Platform.OS === 'web';
  const iosPull = Platform.OS === 'ios';

  const to = (v: Animated.Value, value: number, ms = 260) =>
    Animated.timing(v, { toValue: value, duration: ms, easing: EASE, useNativeDriver: ND });

  const refresh = useCallback(() => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    spin.setValue(0);
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 800, easing: Easing.linear, useNativeDriver: ND }));
    loop.start();
    Animated.parallel([to(reveal, hold, 200), to(shift, hold, 200)]).start();
    setTimeout(() => {
      if (!live.current) return;
      onRefresh();
      setTimeout(() => {
        if (!live.current) return;
        Animated.parallel([to(reveal, 0, 320), to(shift, 0, 320)]).start(() => {
          loop.stop();
          busyRef.current = false;
          if (live.current) setBusy(false);
        });
      }, 120);
    }, WAIT);
  }, [hold, onRefresh, reveal, shift, spin]);

  // Web: follow the finger ourselves while the list is at the very top and the drag goes down.
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;
  useEffect(() => {
    if (!webPull) return;
    const node = (ref.current as unknown as { getScrollableNode?: () => HTMLElement })?.getScrollableNode?.();
    if (!node || typeof node.addEventListener !== 'function') return;
    node.style.setProperty('overscroll-behavior-y', 'none');
    let y0 = -1;
    let x0 = 0;
    let decided = false;
    let dragging = false;
    let dist = 0;
    let armed = false;
    const start = (e: TouchEvent) => {
      y0 = -1;
      if (!enabledRef.current || busyRef.current || node.scrollTop > 0 || e.touches.length !== 1) return;
      y0 = e.touches[0].clientY;
      x0 = e.touches[0].clientX;
      decided = dragging = armed = false;
      dist = 0;
    };
    const move = (e: TouchEvent) => {
      if (y0 < 0) return;
      const dy = e.touches[0].clientY - y0;
      const dx = e.touches[0].clientX - x0;
      if (!decided) {
        if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
        decided = true;
        // Sideways (a shelf) or upwards (normal scrolling): not ours.
        if (Math.abs(dx) > Math.abs(dy) || dy < 0 || node.scrollTop > 0) {
          y0 = -1;
          return;
        }
        dragging = true;
      }
      if (!dragging) return;
      if (e.cancelable) e.preventDefault();
      // Rubbery: the page follows half the finger and slows down the further it goes.
      const d = Math.max(0, dy);
      dist = Math.min(d * 0.5, trigger * 1.7);
      reveal.setValue(dist);
      shift.setValue(dist);
      if (!armed && dist >= trigger) {
        armed = true;
        tick();
      } else if (armed && dist < trigger) armed = false;
    };
    const end = () => {
      const was = dragging;
      dragging = false;
      y0 = -1;
      if (!was) return;
      if (dist >= trigger) refresh();
      else Animated.parallel([to(reveal, 0, 220), to(shift, 0, 220)]).start();
    };
    node.addEventListener('touchstart', start, { passive: true });
    node.addEventListener('touchmove', move, { passive: false });
    node.addEventListener('touchend', end);
    node.addEventListener('touchcancel', end);
    return () => {
      node.removeEventListener('touchstart', start);
      node.removeEventListener('touchmove', move);
      node.removeEventListener('touchend', end);
      node.removeEventListener('touchcancel', end);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [webPull, trigger, refresh]);

  // iOS app: the bounce already moves the page; the ring just follows how far past the top it is.
  const armedIos = useRef(false);
  const scrolled = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    onScroll?.(e);
    if (!iosPull || busyRef.current || !enabled) return;
    const over = Math.max(0, -e.nativeEvent.contentOffset.y);
    reveal.setValue(over);
    if (!armedIos.current && over >= trigger) {
      armedIos.current = true;
      tick();
    } else if (armedIos.current && over < trigger) armedIos.current = false;
  };
  const released = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    onScrollEndDrag?.(e);
    if (!iosPull || !enabled) return;
    if (-e.nativeEvent.contentOffset.y >= trigger) refresh();
  };

  const ring = (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: top + gap,
        alignSelf: 'center',
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2.5 * k,
        borderColor: t.text,
        borderTopColor: 'transparent',
        opacity: reveal.interpolate({ inputRange: [gap * 0.6, hold], outputRange: [0, 1], extrapolate: 'clamp' }),
        transform: [
          { scale: reveal.interpolate({ inputRange: [0, hold], outputRange: [0.5, 1], extrapolate: 'clamp' }) },
          { rotate: reveal.interpolate({ inputRange: [0, trigger], outputRange: ['-90deg', '270deg'] }) },
          { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) },
        ],
      }}
    />
  );

  return (
    <View style={{ flex: 1 }}>
      {Platform.OS !== 'android' && ring}
      <ScrollView
        ref={ref}
        {...rest}
        onScroll={scrolled}
        onScrollEndDrag={released}
        scrollEventThrottle={16}
        refreshControl={
          Platform.OS === 'android' && enabled ? (
            <RefreshControl refreshing={busy} onRefresh={refresh} progressViewOffset={top} colors={[t.text]} />
          ) : undefined
        }
      >
        <Animated.View style={{ flexGrow: 1, transform: [{ translateY: shift }] }} accessibilityState={{ busy }}>
          {children}
        </Animated.View>
      </ScrollView>
    </View>
  );
});
