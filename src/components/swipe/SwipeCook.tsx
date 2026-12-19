import { Image } from 'expo-image';
import { useKeepAwake } from 'expo-keep-awake';
import { router } from 'expo-router';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Text } from '../Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Equip, SwipeFrame, SwipeRecipe, SwipeStep, swipeSteps } from '../../data/swipe';
import { display } from '../../theme';

import { useScale } from '../scale';
import { Finish } from './Finish';
import { Rich } from './Rich';
import { Steam } from './Steam';
import { StepTimer } from './StepTimer';
import { BG } from './SwipeCard';
import { CheckPop, EASE, Enter, ND, Tap, thud, tick } from '../motion';

// The recipe pages keep the look of the original recipe prototypes: everything in Unbounded, different weights.
const body400 = 'Unbounded_400Regular';
const body700 = 'Unbounded_600SemiBold';

const LINE = '#3a3a3c';
const MUTED = '#a3a3a1';
const FG = '#f5f5f4';
const INK = '#1f1f20';
const GAP = 8; // the tiny gap between steps while swiping (Петя's choice)
// Long waits (a night in the fridge) read as hours, not as 719 minutes.
const two = (n: number) => String(n).padStart(2, '0');
export const fmt = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`);

const WEB = Platform.OS === 'web';

// Cook mode: back arrow + dish name, then a carousel of steps. Picture and text move together,
// the next step follows the finger right behind the current one, "Далі" does the same.
export function SwipeCook({ r, mode }: { r: SwipeRecipe; mode: Equip }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const steps = useMemo(() => swipeSteps(r, mode), [r, mode]);
  const [idx, setIdx] = useState(0);
  const [arrived, setArrived] = useState(0);
  const [finished, setFinished] = useState(false); // the finish screen after the last step
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const [x] = useState(() => new Animated.Value(0));
  const idxRef = useRef(0);
  // The screen stays on while a recipe is open: hands are busy or dirty, nobody can wake the phone.
  useKeepAwake();
  const [startedAt] = useState(() => Date.now());
  const PW = width - 32 * k + GAP;
  const IW = width - 32 * k;
  // The picture shrinks so picture + text + "Далі" fit on one screen: only swipe sideways, never scroll down.
  const headH = insets.top + 8 * k + 40 * k + 10 * k + 3 + 14 * k;
  const footH = insets.bottom + 16 * k + 48 * k + 14 * k;
  // Fixed sizes, the same in every recipe and every step: the picture always has the same height
  // and the step text always starts at the same line. Longer text scrolls inside its own area.
  const room = height - headH - footH - 250 * k - 12 * k;
  const IH = Math.max(160 * k, Math.min(IW * (955 / 720), room));
  const TH = Math.max(120 * k, height - headH - footH - IH - 12 * k);
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/'));

  // The bar follows the finger: the scroll position drives it directly, frame by frame.
  const onScroll = useMemo(() => Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: false }), [x]);
  useEffect(() => {
    const id = x.addListener(({ value }) => {
      const n = Math.round(value / PW);
      if (n === idxRef.current) return;
      if (n > idxRef.current) setArrived((a) => a + 1);
      tick();
      idxRef.current = n;
      setIdx(n);
    });
    return () => x.removeListener(id);
  }, [x, PW]);
  // "Далі" answers the press: a tick flashes in the button for a moment, then the next step slides in.
  const [ok] = useState(() => new Animated.Value(0));
  const next = () => {
    thud();
    ok.setValue(0);
    Animated.sequence([
      Animated.spring(ok, { toValue: 1, stiffness: 320, damping: 16, mass: 0.6, useNativeDriver: ND }),
      Animated.timing(ok, { toValue: 0, duration: 220, delay: 160, easing: EASE, useNativeDriver: ND }),
    ]).start();
    if (idx >= steps.length - 1) return setFinished(true);
    go(idx + 1);
  };
  const go = (i: number) => pager.current?.scrollTo({ x: i * PW, animated: true });

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <Enter y={0} duration={260} style={{ flex: 1 }}>
      <View style={{ paddingTop: insets.top + 8 * k, paddingHorizontal: 16 * k, gap: 10 * k, paddingBottom: 14 * k }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
          <Tap onPress={back} accessibilityLabel="Назад до рецепта" hitSlop={8}
            style={{ width: 44 * k, height: 44 * k, borderRadius: 100, borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: body700, fontSize: 19.4 * k, color: FG, marginTop: -3 * k }}>‹</Text>
          </Tap>
          <Text numberOfLines={1} style={{ flex: 1, fontFamily: display, fontSize: 20 * k, lineHeight: 25 * k, color: FG }}>{r.name}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }}>
          {steps.map((_, i) => {
            // Segment i is full once step i is reached and fills smoothly while dragging towards it.
            const fill = i === 0 ? 1 : x.interpolate({ inputRange: [(i - 1) * PW, i * PW], outputRange: [0, 1], extrapolate: 'clamp' });
            // The step you are on stands out: its segment is a little thicker, the finished ones dim.
            const thick = x.interpolate({ inputRange: [(i - 1) * PW, i * PW, (i + 1) * PW], outputRange: [1, 1.8, 1], extrapolate: 'clamp' });
            const past = x.interpolate({ inputRange: [i * PW, (i + 1) * PW], outputRange: [1, 0.45], extrapolate: 'clamp' });
            return (
              <Pressable key={i} onPress={() => go(i)} hitSlop={{ top: 12, bottom: 12 }} accessibilityRole="button" accessibilityLabel={`Крок ${i + 1} з ${steps.length}`} style={{ flex: 1 }}>
                <Animated.View style={{ height: 5, borderRadius: 3, backgroundColor: LINE, overflow: 'hidden', transform: [{ scaleY: thick }] }}>
                  <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '100%', backgroundColor: FG, opacity: past, transformOrigin: 'left', transform: [{ scaleX: fill }] }} />
                </Animated.View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* The pager sits inside the screen margins and clips there, so at rest the next step is fully
          hidden (it used to peek as a cut-off sliver of text at the right edge); while swiping the
          steps still follow each other with the small gap. */}
      <View style={{ flex: 1, marginHorizontal: 16 * k, overflow: 'hidden' }}>
        <ScrollView
          ref={pager}
          horizontal
          // On the web snapToInterval does nothing, so the steps scrolled as one ribbon. CSS snapping with
          // snap-stop "always" lands every swipe on exactly the next (or previous) step, like on the phone.
          style={[{ flex: 1 }, WEB && ({ scrollSnapType: 'x mandatory' } as any)]}
          showsHorizontalScrollIndicator={false}
          snapToInterval={PW}
          decelerationRate="fast"
          disableIntervalMomentum
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {steps.map((s, i) => (
            <View key={i} style={[{ width: PW, paddingRight: GAP }, WEB && ({ scrollSnapAlign: 'start', scrollSnapStop: 'always' } as any)]}>
              <StepPane r={r} s={s} prev={steps[i - 1]} i={i} n={steps.length} w={IW} h={IH} cur={i === idx} arrived={i === idx ? arrived : -1} textH={TH}
                at={x.interpolate({ inputRange: [(i - 1) * PW, i * PW, (i + 1) * PW], outputRange: [-1, 0, 1], extrapolate: 'clamp' })} />
              {/* Tap the right part of the picture for the next step, the left part for the previous one:
                  a knuckle is enough, no need to aim at "Далі" with messy hands. */}
              {i > 0 && <Pressable onPress={() => go(i - 1)} accessibilityLabel="Попередній крок" style={{ position: 'absolute', left: 0, top: 0, width: IW * 0.3, height: IH }} />}
              <Pressable onPress={next} accessibilityLabel="Наступний крок" style={{ position: 'absolute', left: IW * 0.6, top: 0, width: IW * 0.4, height: IH }} />
            </View>
          ))}
        </ScrollView>
      </View>

      <View style={{ position: 'absolute', left: 16 * k, right: 16 * k, bottom: insets.bottom + 16 * k }}>
        <Tap onPress={next} accessibilityLabel={idx === steps.length - 1 ? 'Готово' : 'Далі'}
          style={({ pressed }) => ({ borderRadius: 14 * k, backgroundColor: FG, paddingVertical: 14 * k, alignItems: 'center', opacity: pressed ? 0.85 : 1 })}>
          <Animated.Text style={{ fontFamily: body700, fontSize: 14.1 * k, color: INK, opacity: ok.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' }) }}>{idx === steps.length - 1 ? 'Готово' : 'Далі'}</Animated.Text>
          <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, justifyContent: 'center', opacity: ok, transform: [{ scale: ok.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
            <CheckPop size={22 * k} color={FG} bg={INK} />
          </Animated.View>
        </Tap>
      </View>
      {!finished && <StepTimer dish={r.name} steps={steps} idx={idx} top={insets.top + 8 * k} left={16 * k + 40 * k + 12 * k} right={16 * k} />}
      </Enter>
      {finished && <Finish r={r} mode={mode} startedAt={startedAt} onClose={back} />}
    </View>
  );
}

function StepPane({ r, s, prev, i, n, w, h, cur, arrived, textH, at }: { at: Animated.AnimatedInterpolation<number>; r: SwipeRecipe; s: SwipeStep; prev?: SwipeStep; i: number; n: number; w: number; h: number; cur: boolean; arrived: number; textH: number }) {
  const k = useScale();
  const frame = r.frames[s.f];
  // Steps with `dur` (browning) start on the previous photo and slowly turn into the new one.
  const base = s.dur && prev ? r.frames[prev.f] : frame;
  const [top] = useState(() => new Animated.Value(s.dur ? 1 : 0));
  const [breathe] = useState(() => new Animated.Value(0));
  const [jolt] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!cur) return;
    const b = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breathe, { toValue: 0, duration: 9000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    b.start();
    return () => b.stop();
  }, [cur, breathe]);

  useEffect(() => {
    if (arrived < 1) return; // only when we move forward onto this step
    if (s.dur) {
      top.setValue(0);
      Animated.timing(top, { toValue: 1, duration: s.dur, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
    }
    if (s.jolt) {
      jolt.setValue(0);
      Animated.timing(jolt, { toValue: 1, duration: 450, useNativeDriver: true }).start();
    }
  }, [arrived, s.dur, s.jolt, top, jolt]);

  const body = { fontFamily: body400, fontSize: 15 * k, lineHeight: 21.5 * k, color: '#e4e4e2' };
  const scale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.035] });
  const ty = Animated.add(
    breathe.interpolate({ inputRange: [0, 1], outputRange: [0, -4] }),
    jolt.interpolate({ inputRange: [0, 0.3, 0.6, 1], outputRange: [0, -7, 2, 0] }),
  );
  const cy = s.f.startsWith('t') && !s.f.startsWith('tray') ? 0.34 : 0.45;

  // Every picture box has the same size. Inside it the photo is zoomed so its useful part (the
  // dish, pan or bowl with its shadow) fills the box; the empty grey around it may be cut, the dish
  // never. Photos without that measurement (already cropped ones) are shown whole.
  const place = (f: SwipeFrame) => {
    const span = f.v ?? 1;
    const c = f.c ?? 0.5;
    const sc = Math.min(w / 720, h / (span * 955));
    const iw = 720 * sc;
    const ih = 955 * sc;
    return { position: 'absolute' as const, width: iw, height: ih, left: (w - iw) / 2, top: h / 2 - c * ih };
  };
  return (
    <View style={{ gap: 12 * k }}>
      <View style={{ width: w, height: h, overflow: 'hidden', backgroundColor: BG }}>
        <Animated.View style={{ width: w, height: h, transform: [{ translateY: ty }, { scale }] }}>
          <Image source={base.src} style={place(base)} contentFit="cover" />
          {!!s.dur && (
            <Animated.View style={{ position: 'absolute', width: w, height: h, opacity: top }}>
              <Image source={frame.src} style={place(frame)} contentFit="cover" />
            </Animated.View>
          )}
        </Animated.View>
        <Steam width={w} height={h} heat={frame.heat ?? 0} glow={frame.glow} active={cur} cy={cy} />
      </View>
      <ScrollView style={{ height: textH, flexGrow: 0 }} contentContainerStyle={{ gap: 12 * k, paddingBottom: 8 * k }} showsVerticalScrollIndicator={false} nestedScrollEnabled>
      {/* The words trail the picture a little while swiping and settle as the step lands. */}
      <Animated.View style={{ gap: 4 * k, opacity: at.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.25, 1, 0.25] }), transform: [{ translateX: at.interpolate({ inputRange: [-1, 0, 1], outputRange: [18 * k, 0, -18 * k] }) }] }}>
        <Text style={{ fontFamily: body700, fontSize: 11.5 * k, letterSpacing: 1.2 * k, color: MUTED }}>{i + 1} / {n}</Text>
        <Text style={{ fontFamily: display, fontSize: 22 * k, lineHeight: 27 * k, color: FG }}>{s.t}</Text>
        <Text style={body}>{s.p}</Text>
        {!!s.d && (
          <Text style={[body, { color: MUTED }]}>
            <Rich text={s.d} style={{}} bold={{ color: FG, fontFamily: body700 }} />
          </Text>
        )}
      </Animated.View>
      <View style={{ borderTopWidth: 1, borderTopColor: LINE, paddingTop: 12 * k, flexDirection: 'row', gap: 10 * k }}>
        <Text style={{ fontSize: 16 * k, color: FG }}>💡</Text>
        <View style={{ flex: 1 }}>
          <Text style={{ fontFamily: body700, fontSize: 9.7 * k, letterSpacing: 1.2 * k, color: MUTED }}>НА ЩО ДИВИТИСЬ</Text>
          <Text style={[body, { color: FG }]}>{s.tip}</Text>
        </View>
      </View>
      </ScrollView>
    </View>
  );
}
