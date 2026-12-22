import * as Notifications from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, View } from 'react-native';
import { Text } from '../Text';
import { SwipeStep } from '../../data/swipe';
import { cheer, ND, Tap, thud } from '../motion';
import { useScale } from '../scale';

// The step timer never starts by itself: a person first reads the step and does it, and only then
// the clock should run. When a step with a time opens, a small timer drops in from the top with
// the time already set; all that is left is to press "Старт". It keeps counting while the person
// swipes to other steps, and when the time is up the phone says so even if the screen is off
// (after the person allowed notifications on the first start).
const body700 = 'Unbounded_600SemiBold';
const body400 = 'Unbounded_300Light';
const FG = '#f5f5f4';
const ORANGE = '#FF9F0A';
const ORANGE_BG = '#4a2c05';
const MUTED = '#a3a3a1';
const WEB = Platform.OS === 'web';
const ID = 'cooktimer';

const two = (n: number) => String(n).padStart(2, '0');
const clock = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor((s % 3600) / 60))}:${two(s % 60)}` : `${Math.floor(s / 60)}:${two(s % 60)}`);

// Asked once, at the first "Старт": that is the moment the person sees why it is needed.
async function allow(): Promise<boolean> {
  try {
    if (WEB) {
      const N = (globalThis as any).Notification;
      if (!N) return false;
      if (N.permission === 'granted') return true;
      if (N.permission === 'denied') return false;
      return (await N.requestPermission()) === 'granted';
    }
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    if (!cur.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

// One scheduled notification per step, so several timers can ring on their own.
const unplan = (i: number) => {
  if (!WEB) void Notifications.cancelScheduledNotificationAsync(`${ID}-${i}`).catch(() => {});
};
async function plan(i: number, endAt: number, dish: string, step: string) {
  if (!(await allow()) || WEB) return;
  unplan(i);
  await Notifications.scheduleNotificationAsync({
    identifier: `${ID}-${i}`,
    content: { title: 'Час вийшов', body: `${dish}: ${step}`, sound: true },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(endAt) },
  }).catch(() => {});
}

// A short double beep in the browser, where there is no vibration to feel.
function beep() {
  if (!WEB) return;
  try {
    const AC = (globalThis as any).AudioContext || (globalThis as any).webkitAudioContext;
    const ac = new AC();
    [0, 0.28, 0.56].forEach((t) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.0001, ac.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.25, ac.currentTime + t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + t + 0.2);
      o.connect(g).connect(ac.destination);
      o.start(ac.currentTime + t);
      o.stop(ac.currentTime + t + 0.22);
    });
  } catch {}
}

type Run = { i: number; total: number; left: number; endAt: number | null; done: boolean };

// Several timers can run at once (2026-12-05 review: the sauce still simmers while the next step
// needs its own clock). The big pill belongs to the step on the screen; the other running timers
// sit under it as small pills until they ring and are dismissed.
export function StepTimer({ dish, steps, idx, top, left: x0, right }: { dish: string; steps: SwipeStep[]; idx: number; top: number; left: number; right: number }) {
  const k = useScale();
  const [runs, setRuns] = useState<Run[]>([]);
  const [shut, setShut] = useState(-1); // the step whose offer the person closed
  const [y] = useState(() => new Animated.Value(0));
  const runsRef = useRef<Run[]>([]);
  useEffect(() => {
    runsRef.current = runs;
  }, [runs]);

  // The big pill: this step's timer if it exists, otherwise an offer for this step, otherwise the
  // first timer that is going on from another step.
  const mine = runs.find((r) => r.i === idx);
  const offer = steps[idx]?.timer && shut !== idx ? { i: idx, total: steps[idx].timer!, left: steps[idx].timer!, endAt: null, done: false } : null;
  const show: Run | null = mine ?? offer ?? runs[0] ?? null;
  const others = runs.filter((r) => r.i !== show?.i);
  const key = show ? `${show.i}` : '';

  useEffect(() => {
    if (!key) return;
    y.setValue(0);
    Animated.spring(y, { toValue: 1, stiffness: 260, damping: 20, mass: 0.7, useNativeDriver: ND }).start();
  }, [key, y]);

  const going = runs.some((r) => r.endAt);
  useEffect(() => {
    if (!going) return;
    const id = setInterval(() => {
      let changed = false;
      const next = runsRef.current.map((r) => {
        if (!r.endAt) return r;
        const l = Math.max(0, Math.ceil((r.endAt - Date.now()) / 1000));
        if (l === r.left) return r;
        changed = true;
        if (l) return { ...r, left: l };
        cheer();
        beep();
        if (WEB) {
          try {
            const N = (globalThis as any).Notification;
            if (N?.permission === 'granted') new N('Час вийшов', { body: `${dish}: ${steps[r.i]?.t ?? ''}` });
          } catch {}
        }
        return { ...r, left: 0, endAt: null, done: true };
      });
      if (changed) setRuns(next);
    }, 250);
    return () => clearInterval(id);
  }, [going, dish, steps]);
  useEffect(() => () => runsRef.current.forEach((r) => unplan(r.i)), []);

  if (!show) return null;
  const put = (r: Run) => setRuns((xs) => (xs.some((x) => x.i === r.i) ? xs.map((x) => (x.i === r.i ? r : x)) : [...xs, r]));
  const drop = (i: number) => setRuns((xs) => xs.filter((x) => x.i !== i));
  const start = () => {
    thud();
    const endAt = Date.now() + show.left * 1000;
    put({ ...show, endAt, done: false });
    void plan(show.i, endAt, dish, steps[show.i]?.t ?? '');
  };
  const pause = () => {
    thud();
    unplan(show.i);
    put({ ...show, endAt: null });
  };
  const close = () => {
    unplan(show.i);
    if (runs.some((r) => r.i === show.i)) drop(show.i);
    if (show.i === idx) setShut(idx);
  };

  // Looks like the phone's own timer on the lock screen (Петя's reference): a black pill, the round
  // orange button and the grey cross on the left, the word and the big orange time on the right.
  const round = { width: 36 * k, height: 36 * k, borderRadius: 100, alignItems: 'center' as const, justifyContent: 'center' as const };
  const label = show.done ? 'Час вийшов' : steps[show.i]?.t ?? '';
  const state = show.done ? 'Готово' : show.endAt ? 'Таймер' : show.left < show.total ? 'Пауза' : 'Старт';
  return (
    <>
    <Animated.View
      style={{
        position: 'absolute', top, left: x0, right, height: 48 * k, borderRadius: 100, backgroundColor: '#000000', flexDirection: 'row', alignItems: 'center', gap: 6 * k, paddingLeft: 6 * k, paddingRight: 16 * k,
        opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-(top + 56 * k), 0] }) }],
        shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8,
      }}
    >
      {show.done ? (
        <Tap onPress={close} accessibilityLabel="Гаразд, закрити таймер" style={[round, { backgroundColor: ORANGE_BG }]}>
          <Text style={{ fontFamily: body700, fontSize: 14 * k, color: ORANGE }}>✓</Text>
        </Tap>
      ) : (
        <>
          <Tap onPress={show.endAt ? pause : start} accessibilityLabel={show.endAt ? 'Пауза' : `Старт таймера на ${clock(show.left)}`} style={[round, { backgroundColor: ORANGE_BG }]}>
            {show.endAt ? (
              <View style={{ flexDirection: 'row', gap: 4 * k }}>
                <View style={{ width: 4 * k, height: 13 * k, borderRadius: 1.5 * k, backgroundColor: ORANGE }} />
                <View style={{ width: 4 * k, height: 13 * k, borderRadius: 1.5 * k, backgroundColor: ORANGE }} />
              </View>
            ) : (
              <View style={{ marginLeft: 3 * k, width: 0, height: 0, borderTopWidth: 7 * k, borderBottomWidth: 7 * k, borderLeftWidth: 11 * k, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: ORANGE }} />
            )}
          </Tap>
          <Tap onPress={close} accessibilityLabel="Закрити таймер" hitSlop={4} style={[round, { backgroundColor: '#2c2c2e' }]}>
            <Text style={{ fontFamily: body700, fontSize: 13 * k, color: FG }}>✕</Text>
          </Tap>
        </>
      )}
      <View style={{ flex: 1, alignItems: 'flex-end' }}>
        <Text numberOfLines={1} style={{ fontFamily: body700, fontSize: 11 * k, color: ORANGE }}>{state}</Text>
        <Text numberOfLines={1} style={{ fontFamily: body400, fontSize: 8.5 * k, color: MUTED, maxWidth: '100%' }}>{label}</Text>
      </View>
      <Text style={{ fontFamily: body400, fontSize: 24 * k, color: ORANGE, fontVariant: ['tabular-nums'] }}>{clock(show.left)}</Text>
    </Animated.View>
    {others.length > 0 && (
      <View style={{ position: 'absolute', top: top + 54 * k, right, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 * k, maxWidth: '70%' }}>
        {others.map((r) => (
          <Tap
            key={r.i}
            onPress={() => (unplan(r.i), drop(r.i))}
            accessibilityRole="button"
            accessibilityLabel={r.done ? `Час вийшов: ${steps[r.i]?.t ?? ''}. Закрити` : `Таймер кроку ${r.i + 1}: ${clock(r.left)}. Скасувати`}
            style={{ height: 28 * k, borderRadius: 100, backgroundColor: '#000000', flexDirection: 'row', alignItems: 'center', gap: 6 * k, paddingHorizontal: 10 * k }}
          >
            <Text style={{ fontFamily: body700, fontSize: 9.5 * k, color: r.done ? ORANGE : MUTED }}>{r.done ? '✓' : '✕'}</Text>
            <Text style={{ fontFamily: body400, fontSize: 9.5 * k, color: MUTED }}>крок {r.i + 1}</Text>
            <Text style={{ fontFamily: body400, fontSize: 13 * k, color: ORANGE, fontVariant: ['tabular-nums'] }}>{r.done ? 'готово' : clock(r.left)}</Text>
          </Tap>
        ))}
      </View>
    )}
    </>
  );
}
