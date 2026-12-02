import * as Notifications from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Text } from 'react-native';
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
const INK = '#1f1f20';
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

const unplan = () => {
  if (!WEB) void Notifications.cancelScheduledNotificationAsync(ID).catch(() => {});
};
async function plan(endAt: number, dish: string, step: string) {
  if (!(await allow()) || WEB) return;
  unplan();
  await Notifications.scheduleNotificationAsync({
    identifier: ID,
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

export function StepTimer({ dish, steps, idx, top, left: x0, right }: { dish: string; steps: SwipeStep[]; idx: number; top: number; left: number; right: number }) {
  const k = useScale();
  const [run, setRun] = useState<Run | null>(null);
  const [shut, setShut] = useState(-1); // the step whose offer the person closed
  const [y] = useState(() => new Animated.Value(0));
  const runRef = useRef<Run | null>(null);
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  // What the pill shows: the timer that is already going (or paused, or just rang), otherwise an
  // offer for the step on the screen.
  const offer = steps[idx]?.timer && shut !== idx ? { i: idx, total: steps[idx].timer!, left: steps[idx].timer!, endAt: null, done: false } : null;
  const show: Run | null = run ?? offer;
  const key = show ? `${show.i}` : '';

  useEffect(() => {
    if (!key) return;
    y.setValue(0);
    Animated.spring(y, { toValue: 1, stiffness: 260, damping: 20, mass: 0.7, useNativeDriver: ND }).start();
  }, [key, y]);

  const going = !!run?.endAt;
  useEffect(() => {
    if (!going) return;
    const id = setInterval(() => {
      const r = runRef.current;
      if (!r?.endAt) return;
      const l = Math.max(0, Math.ceil((r.endAt - Date.now()) / 1000));
      if (l === r.left) return;
      if (l) return setRun({ ...r, left: l });
      setRun({ ...r, left: 0, endAt: null, done: true });
      cheer();
      beep();
      if (WEB) {
        try {
          const N = (globalThis as any).Notification;
          if (N?.permission === 'granted') new N('Час вийшов', { body: `${dish}: ${steps[r.i]?.t ?? ''}` });
        } catch {}
      }
    }, 250);
    return () => clearInterval(id);
  }, [going, dish, steps]);
  useEffect(() => unplan, []);

  if (!show) return null;
  const start = () => {
    thud();
    const endAt = Date.now() + show.left * 1000;
    setRun({ ...show, endAt, done: false });
    void plan(endAt, dish, steps[show.i]?.t ?? '');
  };
  const pause = () => {
    thud();
    unplan();
    setRun({ ...show, endAt: null });
  };
  const close = () => {
    unplan();
    setRun(null);
    if (!run) setShut(idx);
  };

  const btn = { borderRadius: 100, paddingVertical: 7 * k, paddingHorizontal: 14 * k, backgroundColor: INK };
  const label = show.done ? 'Час вийшов' : steps[show.i]?.t ?? '';
  return (
    <Animated.View
      style={{
        position: 'absolute', top, left: x0, right, height: 40 * k, borderRadius: 100, backgroundColor: FG, flexDirection: 'row', alignItems: 'center', gap: 8 * k, paddingLeft: 14 * k, paddingRight: 5 * k,
        opacity: y, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-(top + 48 * k), 0] }) }],
        shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8,
      }}
    >
      <Text style={{ fontFamily: body700, fontSize: 15 * k, color: INK, fontVariant: ['tabular-nums'] }}>{clock(show.left)}</Text>
      <Text numberOfLines={1} style={{ flex: 1, fontFamily: body400, fontSize: 10.5 * k, color: '#55555a' }}>{label}</Text>
      {show.done ? (
        <Tap onPress={close} accessibilityLabel="Гаразд, закрити таймер" style={btn}>
          <Text style={{ fontFamily: body700, fontSize: 11.5 * k, color: FG }}>Гаразд</Text>
        </Tap>
      ) : (
        <>
          <Tap onPress={show.endAt ? pause : start} accessibilityLabel={show.endAt ? 'Пауза' : `Старт таймера на ${clock(show.left)}`} style={btn}>
            <Text style={{ fontFamily: body700, fontSize: 11.5 * k, color: FG }}>{show.endAt ? 'Пауза' : show.left < show.total ? 'Далі' : 'Старт'}</Text>
          </Tap>
          <Tap onPress={close} accessibilityLabel="Закрити таймер" hitSlop={6} style={{ width: 30 * k, height: 30 * k, borderRadius: 100, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: body700, fontSize: 13 * k, color: MUTED }}>✕</Text>
          </Tap>
        </>
      )}
    </Animated.View>
  );
}
