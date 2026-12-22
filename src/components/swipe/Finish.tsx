import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { Text } from '../Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { byId } from '../../data';
import { Equip, SwipeRecipe } from '../../data/swipe';
import { DAYS, daysWord, proofTimes, streakOf } from '../../data/streak';
import { verifyDish } from '../../data/vision';
import { pickPhoto } from '../photo';
import { useScale } from '../scale';
import { useStore } from '../store';
import { CardInfo, CardView, PRESETS, shareCard, Target } from './ShareCard';
import { Steam } from './Steam';
import { BG } from './SwipeCard';
import { cheer, Confetti, Dots, EASE, Enter, ND, Tap, thud, tick, toast } from '../motion';
import { Like } from '../Like';
import { useAwards } from '../Awards';

const BOLD = 'Unbounded_600SemiBold';
const REG = 'Unbounded_300Light';
const FG = '#f5f5f4';
const MUTED = '#a3a3a1';
const INK = '#1f1f20';
// The streak flame: the oranges of the hummingbird logo.
const FIRE = '#F08A1F';
const FIRE2 = '#F7C531';
const WEB = Platform.OS === 'web';
const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const uah = (n: number) => `${Math.round(n).toLocaleString('uk-UA').replace(/,/g, ' ')} ₴`;

type Stage = 'done' | 'checking' | 'no' | 'ok' | 'plain' | 'card' | 'streak';

// The end of a recipe. "Смачного!" with the dish landing on the screen (Петя's option A), then the
// person photographs what they cooked. A photo that passes the check counts the dish, and so does
// "Зарахувати без фото" (2026-12-05 review: cooking without a photo earned nothing, which felt unfair):
// the cooked-dishes number, the fridge, the plan and the savings move then. The photo stays for the story card.
// After that the photo becomes a story card with a swipeable sticker of numbers (the photo can be
// retaken there), and on the way out a streak screen shows up when it is the third day in a row or more.
const clock = () => Date.now();

export function Finish({ r, mode, startedAt, onClose }: { r: SwipeRecipe; mode: Equip; startedAt: number; onClose: () => void }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { cookLog, savings, cookedDish } = useStore();
  const { worn } = useAwards();
  const [stage, setStage] = useState<Stage>('done');
  const [photo, setPhoto] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [pending, setPending] = useState<number | null>(null); // cookLog length before counting
  // The finish screen settles over the last step instead of cutting to it.
  const [veil] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(veil, { toValue: 1, duration: 260, easing: EASE, useNativeDriver: ND }).start();
  }, [veil]);
  const info: CardInfo = useMemo(() => {
    const rec = byId(r.id);
    return { name: r.name, time: r.modes.find((m) => m.key === mode)?.time, kcal: rec?.kcal, diff: rec?.diff, title: worn?.title, accent: worn?.color };
  }, [r, mode, worn]);

  // The dish counts once cookedDish has landed in the store (the next render); its saving comes with it.
  const isIn = pending !== null && cookLog.length > pending;
  const counted = useMemo(() => {
    if (!isIn) return null;
    const last = savings[savings.length - 1];
    const mine = last && last.recipe === r.id ? last : null;
    return { n: (pending ?? 0) + 1, saved: mine ? Math.max(0, mine.delivery - mine.home) : 0, home: mine ? mine.home : 0, streak: streakOf(proofTimes(cookLog)) };
  }, [isIn, pending, savings, r.id, cookLog]);
  const view: Stage = stage === 'card' || stage === 'streak' ? stage : isIn ? (photo ? 'ok' : 'plain') : stage;
  const run = counted?.streak.run ?? 0;
  const leave = () => (run >= 3 && stage !== 'streak' ? setStage('streak') : onClose());
  // Close the cooking screen first, then open the profile, so "back" from there doesn't return to this screen.
  const toStreak = () => {
    onClose();
    setTimeout(() => router.navigate('/profile'), 80);
  };
  // A new photo for the card only: the dish is already counted.
  const retake = async () => {
    const img = await pickPhoto('camera').catch(() => null);
    if (img) setPhoto(`data:image/jpeg;base64,${img}`);
  };

  // Counts the dish without a photo; a photo for the story can still be taken afterwards.
  const plain = () => {
    if (pending !== null) return;
    setPhoto(null);
    setPending(cookLog.length);
    cookedDish(r.id, false); // into the history and the savings, but not a streak day
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };
  const storyPhoto = async () => {
    const img = await pickPhoto('camera').catch(() => null);
    if (!img) return;
    setPhoto(`data:image/jpeg;base64,${img}`);
    setStage('card');
  };

  const shoot = async () => {
    let img: string | null = null;
    try {
      img = await pickPhoto('camera');
    } catch {
      img = null;
    }
    if (!img) return;
    setPhoto(`data:image/jpeg;base64,${img}`);
    setStage('checking');
    // The streak counts days, so only the first photo of a day goes to the AI check; later ones
    // the same day are taken on trust (they cannot add a day anyway) and cost nothing.
    const day = new Date(clock()).toDateString();
    const provenToday = cookLog.some((x) => x.photo === true && new Date(x.at).toDateString() === day);
    // Nobody cooks a dish in a fraction of its time: paged-through steps give no streak day.
    const need = Math.min(5 * 60, ((parseInt(String(info.time ?? ''), 10) || 15) * 60) / 3) * 1000;
    const rushed = clock() - startedAt < need;
    try {
      const res = provenToday ? { food: true, match: true, note: '' } : await verifyDish(img, r.name);
      if (res.food && res.match) {
        setPending(cookLog.length);
        cookedDish(r.id, !rushed);
        if (rushed) toast('Страву зараховано, але для стріку зашвидко: рецепт пройдено за лічені хвилини');
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      } else {
        setNote(res.note || `не бачимо на фото страви «${r.name.toLowerCase()}». спробуй ще раз, щоб було видно всю тарілку.`);
        setStage('no');
      }
    } catch {
      setNote('не вдалося перевірити фото. перевір інтернет і спробуй ще.');
      setStage('no');
    }
  };

  const btn = (label: string, onPress: () => void, light = true) => (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={label}
      style={({ pressed }) => ({ borderRadius: 14 * k, backgroundColor: light ? FG : 'transparent', borderWidth: light ? 0 : 1, borderColor: '#3a3a3c', paddingVertical: 14 * k, alignItems: 'center', opacity: pressed ? 0.85 : 1 })}>
      <Text style={{ fontFamily: BOLD, fontSize: 14.1 * k, color: light ? INK : FG }}>{label}</Text>
    </Tap>
  );
  const foot = (children: React.ReactNode) => (
    <View style={{ position: 'absolute', left: 16 * k, right: 16 * k, bottom: insets.bottom + 16 * k, gap: 8 * k }}>{children}</View>
  );

  return (
    <Animated.View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, backgroundColor: BG, opacity: veil }}>
      {view === 'done' && (
        <>
          <Landing r={r} n={cookLog.length + 1} time={info.time} />
          {foot(<>{btn('Сфотографувати страву', shoot)}{btn('Без фото (стрік не росте)', plain, false)}</>)}
        </>
      )}
      {view === 'plain' && counted && (
        <>
          <Landing r={r} n={counted.n} time={info.time} saved={counted.saved} />
          {foot(<><Enter delay={900}><Rate id={r.id} name={r.name} /></Enter>{btn('Фото для сторіс', storyPhoto)}{btn('На головну', leave, false)}</>)}
        </>
      )}
      {(view === 'checking' || view === 'no') && photo && (
        <>
          <Enter y={0} duration={300} style={{ flex: 1 }}>
            <Checking photo={photo} busy={view === 'checking'} note={view === 'no' ? note : ''} />
          </Enter>
          {view === 'no' && foot(<>{btn('Перезняти', shoot)}{btn('Без фото (стрік не росте)', plain, false)}</>)}
        </>
      )}
      {view === 'ok' && photo && counted && (
        <>
          <Counted photo={photo} name={r.name} time={info.time} n={counted.n} saved={counted.saved} home={counted.home} />
          {foot(<><Enter delay={2300}><Rate id={r.id} name={r.name} /></Enter>{btn('Поділитися', () => setStage('card'))}{btn('На головну', leave, false)}</>)}
        </>
      )}
      {view === 'card' && photo && (
        <Enter y={16} duration={360} style={{ flex: 1 }}>
          <Card photo={photo} info={info} onClose={leave} onRetake={retake} />
        </Enter>
      )}
      {view === 'streak' && counted && (
        <>
          <Streak {...counted.streak} />
          {foot(<>{btn('Подивитися свій стрік', toStreak)}{btn('На головну', onClose, false)}</>)}
        </>
      )}
    </Animated.View>
  );
}

// "Як вийшло?": five stars and the like heart, right above the buttons. A tap fills the stars one
// after another; the rating and the heart are remembered with the recipe.
function Rate({ id, name }: { id: string; name: string }) {
  const k = useScale();
  const { ratings, rate } = useStore();
  const n = ratings[id] ?? 0;
  const [pops] = useState(() => [0, 1, 2, 3, 4].map(() => new Animated.Value(1)));
  const pick = (stars: number) => {
    tick();
    rate(id, stars);
    Animated.stagger(45, pops.slice(0, stars).map((v) => {
      v.setValue(0.6);
      return Animated.spring(v, { toValue: 1, stiffness: 300, damping: 10, mass: 0.6, useNativeDriver: ND });
    })).start();
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4 * k, marginBottom: 4 * k }} accessibilityRole="adjustable" accessibilityLabel={`Оцінка страви: ${n} з 5`}>
      {pops.map((v, i) => (
        <Tap key={i} onPress={() => pick(i + 1)} hitSlop={4} to={0.85} accessibilityRole="button" accessibilityLabel={`${i + 1} з 5`} style={{ padding: 5 * k }}>
          <Animated.View style={{ transform: [{ scale: v }] }}>
            <Svg width={26 * k} height={26 * k} viewBox="0 0 24 24">
              <Path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6-4.5-4.2 6.1-.8z" fill={i < n ? FG : 'none'} stroke={i < n ? FG : '#6b6b6d'} strokeWidth={1.6} strokeLinejoin="round" />
            </Svg>
          </Animated.View>
        </Tap>
      ))}
      <View style={{ width: 1, height: 22 * k, backgroundColor: '#3a3a3c', marginHorizontal: 8 * k }} />
      <Like id={id} name={name} size={20} color={FG} />
    </View>
  );
}

// Before the photo: the dish drops into the same ring, which stops at 75%. The photo finishes it;
// counted without a photo (saved is set), the ring closes and the line says what was counted.
function Landing({ r, n, time, saved }: { r: SwipeRecipe; n: number; time?: string; saved?: number }) {
  const done = saved !== undefined;
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [drop] = useState(() => new Animated.Value(0));
  const [txt] = useState(() => new Animated.Value(0));
  const [ring] = useState(() => new Animated.Value(0));
  const S = Math.max(150 * k, Math.min(230 * k, height - insets.top - insets.bottom - 400 * k));
  useEffect(() => {
    const land = setTimeout(thud, 380); // the plate touches down
    Animated.sequence([
      Animated.spring(drop, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
      Animated.timing(txt, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
    Animated.timing(ring, { toValue: 1, duration: 1300, delay: 700, easing: Easing.bezier(0.5, 0, 0.2, 1), useNativeDriver: false }).start();
    return () => clearTimeout(land);
  }, [drop, txt, ring]);
  const R = 92;
  const C = 2 * Math.PI * R;
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: insets.top + 48 * k }}>
      <View style={{ width: S, height: S }}>
        <Svg width={S} height={S} viewBox="0 0 200 200" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
          <Circle cx={100} cy={100} r={R} stroke="rgba(255,255,255,0.14)" strokeWidth={5} fill="none" />
          <AnimatedCircle cx={100} cy={100} r={R} stroke={FG} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={`${C}`}
            strokeDashoffset={ring.interpolate({ inputRange: [0, 1], outputRange: [C, done ? 0 : C * 0.25] })} />
        </Svg>
        <Animated.View style={{ position: 'absolute', left: S * 0.11, top: S * 0.11, width: S * 0.78, height: S * 0.78, transform: [
          { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-height * 0.7, 0] }) },
          { rotate: drop.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '0deg'] }) },
          { scale: drop.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
        ] }}>
          <View style={{ width: S * 0.78, height: S * 0.78, borderRadius: S, overflow: 'hidden' }}>
            <Image source={r.hero} style={{ width: S * 0.78, height: S * 0.78, transform: [{ scale: 1.12 }] }} contentFit="cover" />
          </View>
          <Steam width={S * 0.78} height={S * 0.78} heat={0.7} active cy={0.4} />
        </Animated.View>
      </View>
      <Animated.View style={{ alignItems: 'center', gap: 8 * k, marginTop: 22 * k, opacity: txt, transform: [{ translateY: txt.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
        <Text style={{ fontFamily: BOLD, fontSize: 38 * k, color: FG }}>Смачного!</Text>
        <Text style={{ fontFamily: REG, fontSize: 12 * k, color: MUTED }}>{r.name}{time ? ` · ${time}` : ''}</Text>
        <Text style={{ fontFamily: REG, fontSize: 11 * k, color: done ? FG : MUTED, textAlign: 'center', marginTop: 6 * k, paddingHorizontal: 24 * k }}>
          {done ? `страва №${n} зарахована${saved ? ` · +${uah(saved)} у твоїй кишені` : ''}` : `зроби фото, і страва №${n} зарахується, або зарахуй без фото`}
        </Text>
      </Animated.View>
    </View>
  );
}

// The photo with a light line running over it while the check runs; on a "no" the reason under it.
function Checking({ photo, busy, note }: { photo: string; busy: boolean; note: string }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [scan] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!busy) return;
    const a = Animated.loop(Animated.sequence([
      Animated.timing(scan, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(scan, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, [busy, scan]);
  const top = insets.top + 50 * k;
  const boxH = height - top - insets.bottom - 200 * k;
  const boxW = width - 48 * k;
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: top }}>
      <View style={{ width: boxW, height: boxH, borderRadius: 24 * k, overflow: 'hidden', opacity: busy ? 1 : 0.5 }}>
        <Image source={{ uri: photo }} style={{ width: boxW, height: boxH }} contentFit="cover" />
        {busy && (
          <Animated.View style={{ position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: '#fff', shadowColor: '#fff', shadowOpacity: 0.9, shadowRadius: 12,
            transform: [{ translateY: scan.interpolate({ inputRange: [0, 1], outputRange: [0, boxH - 2] }) }] }} />
        )}
      </View>
      {busy ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k, marginTop: 18 * k, backgroundColor: FG, borderRadius: 100, paddingHorizontal: 16 * k, paddingVertical: 10 * k }}>
          <Dots color={INK} size={5 * k} />
          <Text style={{ fontFamily: BOLD, fontSize: 12 * k, color: INK }}>Перевіряємо…</Text>
        </View>
      ) : (
        <Text style={{ fontFamily: REG, fontSize: 13 * k, lineHeight: 18 * k, color: FG, textAlign: 'center', marginTop: 16 * k, paddingHorizontal: 24 * k }}>{note}</Text>
      )}
    </View>
  );
}

// The dish is counted (Петя's pick, 2026-12-01: the first variant plus confetti, set a little lower):
// the person's photo sits in a ring that runs to 100% and gets its tick, quiet confetti falls, then
// "Готово!", the dish with its number and three tiles (time, cost at home, money kept).
function Counted({ photo, name, n, saved, home, time }: { photo: string; name: string; n: number; saved: number; home: number; time?: string }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [ring] = useState(() => new Animated.Value(0));
  const [pic] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(0));
  const [tick] = useState(() => new Animated.Value(0));
  const [show] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  const [pct, setPct] = useState(0);
  const [money, setMoney] = useState(0);
  useEffect(() => {
    Animated.timing(pic, { toValue: 1, duration: 600, easing: EASE, useNativeDriver: true }).start();
    Animated.timing(ring, { toValue: 1, delay: 350, duration: 1500, easing: Easing.bezier(0.5, 0, 0.2, 1), useNativeDriver: false }).start();
    Animated.spring(pop, { toValue: 1, delay: 1850, friction: 5, tension: 140, useNativeDriver: true }).start();
    Animated.timing(tick, { toValue: 1, delay: 2050, duration: 300, useNativeDriver: false }).start();
    show.forEach((v, i) => Animated.timing(v, { toValue: 1, delay: [1900, 2050, 2250][i], duration: 480, easing: EASE, useNativeDriver: true }).start());
    const done = setTimeout(thud, 1850);
    const id = ring.addListener(({ value }) => setPct(Math.round(value * 100)));
    const t0 = Date.now() + 2300;
    const m = setInterval(() => {
      const p = Math.min(1, Math.max(0, (Date.now() - t0) / 850));
      setMoney(saved * (1 - Math.pow(1 - p, 3)));
      if (p >= 1) clearInterval(m);
    }, 30);
    return () => {
      clearTimeout(done);
      clearInterval(m);
      ring.removeListener(id);
    };
  }, [ring, pic, pop, tick, show, saved]);

  // Smaller phones get a smaller ring and sit higher, so the tiles and the buttons fit without scrolling.
  const room = height - insets.top - insets.bottom;
  const S = Math.max(130 * k, Math.min(200 * k, room - 450 * k));
  const top = Math.max(28 * k, Math.min(72 * k, (room - S - 410 * k) * 0.6));
  const R = 92;
  const C = 2 * Math.PI * R;
  const up = (v: Animated.Value) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] });
  const tiles: [string, string][] = [
    ...(time ? ([[time, 'час']] as [string, string][]) : []),
    ...(home > 0 ? ([[uah(home), 'вдома']] as [string, string][]) : []),
    ...(saved > 0 ? ([[`+${uah(money)}`, 'у кишені']] as [string, string][]) : []),
  ];
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: insets.top + top }}>
      <Confetti width={width} height={height * 0.8} delay={1850} />
      <View style={{ width: S, height: S }}>
        <Svg width={S} height={S} viewBox="0 0 200 200" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
          <Circle cx={100} cy={100} r={R} stroke="rgba(255,255,255,0.14)" strokeWidth={5} fill="none" />
          <AnimatedCircle cx={100} cy={100} r={R} stroke={FG} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={`${C}`}
            strokeDashoffset={ring.interpolate({ inputRange: [0, 1], outputRange: [C, 0] })} />
        </Svg>
        <Animated.View style={{ position: 'absolute', left: S * 0.13, top: S * 0.13, width: S * 0.74, height: S * 0.74, borderRadius: S, overflow: 'hidden', opacity: pic, transform: [{ scale: pic.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }}>
          <Image source={{ uri: photo }} style={{ width: S * 0.74, height: S * 0.74 }} contentFit="cover" />
        </Animated.View>
        <Animated.View style={{ position: 'absolute', right: S * 0.03, bottom: S * 0.03, width: 46 * k, height: 46 * k, borderRadius: 100, backgroundColor: '#fff', borderWidth: 4, borderColor: BG, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }] }}>
          <Svg width={26 * k} height={26 * k} viewBox="0 0 24 24">
            <AnimatedPath d="M5 12.5l4.5 4.5L19 7.5" stroke="#000" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="24"
              strokeDashoffset={tick.interpolate({ inputRange: [0, 1], outputRange: [24, 0] })} />
          </Svg>
        </Animated.View>
      </View>
      <Text style={{ fontFamily: BOLD, fontSize: 12.5 * k, color: MUTED, marginTop: 12 * k, fontVariant: ['tabular-nums'] }}>{pct}%</Text>

      <View style={{ alignSelf: 'stretch', alignItems: 'center', gap: 6 * k, marginTop: 20 * k, paddingHorizontal: 16 * k }}>
        <Animated.Text style={[{ fontFamily: BOLD, fontSize: 30 * k, color: FG }, up(show[0])]}>Готово!</Animated.Text>
        <Animated.Text numberOfLines={1} style={[{ fontFamily: REG, fontSize: 11.5 * k, color: MUTED }, up(show[1])]}>{name.toLowerCase()} · страва №{n}</Animated.Text>
        {tiles.length > 0 && (
          <Animated.View style={[{ flexDirection: 'row', justifyContent: 'center', alignSelf: 'stretch', gap: 6 * k, marginTop: 12 * k }, up(show[2])]}>
            {tiles.map(([v, label]) => (
              <View key={label} style={{ flex: 1, maxWidth: 100 * k, borderRadius: 12 * k, borderWidth: 1, borderColor: '#3a3a3c', paddingVertical: 9 * k, alignItems: 'center' }}>
                <Text numberOfLines={1} style={{ fontFamily: BOLD, fontSize: 13 * k, color: FG, fontVariant: ['tabular-nums'] }}>{v}</Text>
                <Text style={{ fontFamily: REG, fontSize: 9.5 * k, color: MUTED, marginTop: 2 * k }}>{label}</Text>
              </View>
            ))}
          </Animated.View>
        )}
      </View>
    </View>
  );
}

// On the way out, from the third day in a row: a flame, the number of days and this week's dots.
// "Подивитися свій стрік" opens the profile, where the streak lives.
function Streak({ run, week, today }: { run: number; week: boolean[]; today: number }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [inn] = useState(() => new Animated.Value(0));
  const [flick] = useState(() => new Animated.Value(0));
  const [show] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  const [sparks] = useState(() => [0, 1, 2, 3, 4].map(() => new Animated.Value(0)));
  useEffect(() => {
    Animated.spring(inn, { toValue: 1, friction: 5, tension: 90, useNativeDriver: ND }).start();
    const land = setTimeout(cheer, 250);
    show.forEach((v, i) => Animated.timing(v, { toValue: 1, delay: 350 + i * 160, duration: 480, easing: EASE, useNativeDriver: ND }).start());
    const loops = [
      Animated.loop(Animated.sequence([
        Animated.timing(flick, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
        Animated.timing(flick, { toValue: 0, duration: 640, easing: Easing.inOut(Easing.quad), useNativeDriver: ND }),
      ])),
      ...sparks.map((v, i) => Animated.loop(Animated.sequence([
        Animated.delay(i * 330),
        Animated.timing(v, { toValue: 1, duration: 1500, easing: Easing.out(Easing.quad), useNativeDriver: ND }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: ND }),
      ]))),
    ];
    loops.forEach((a) => a.start());
    return () => {
      clearTimeout(land);
      loops.forEach((a) => a.stop());
    };
  }, [inn, flick, show, sparks]);
  const F = Math.max(96 * k, Math.min(150 * k, height - insets.top - insets.bottom - 470 * k));
  const up = (v: Animated.Value) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] });
  const dot = 30 * k;
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: insets.top + Math.max(36 * k, (height - insets.top - insets.bottom) * 0.11) }}>
      <View style={{ width: F, height: F * 1.2, alignItems: 'center' }}>
        {sparks.map((v, i) => (
          <Animated.View key={i} style={{ position: 'absolute', left: F * [0.18, 0.74, 0.4, 0.86, 0.08][i], top: F * 0.5, width: 5 * k, height: 5 * k, borderRadius: 5, backgroundColor: i % 2 ? FIRE2 : FIRE,
            opacity: v.interpolate({ inputRange: [0, 0.15, 0.8, 1], outputRange: [0, 1, 0.6, 0] }),
            transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -F * 0.75] }) }, { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, (i % 2 ? 1 : -1) * 10 * k] }) }] }} />
        ))}
        <Animated.View style={{ transformOrigin: 'bottom', transform: [{ scale: inn }, { scaleY: flick.interpolate({ inputRange: [0, 1], outputRange: [1, 1.07] }) }, { rotate: flick.interpolate({ inputRange: [0, 1], outputRange: ['-1.5deg', '1.5deg'] }) }] }}>
          <Svg width={F} height={F * 1.2} viewBox="0 0 100 120">
            <Defs>
              <LinearGradient id="fire" x1="0" y1="1" x2="0" y2="0">
                <Stop offset="0" stopColor={FIRE2} />
                <Stop offset="0.55" stopColor={FIRE} />
                <Stop offset="1" stopColor="#E4572E" />
              </LinearGradient>
            </Defs>
            <Path d="M50 4C56 26 82 40 82 74c0 24-14 42-32 42S18 98 18 74c0-16 8-26 14-36 2 12 8 16 12 12-4-16 0-34 6-46z" fill="url(#fire)" />
            <Path d="M50 62c4 12 16 18 16 31 0 12-7 20-16 20s-16-8-16-20c0-12 10-17 16-31z" fill="#FFE08A" />
          </Svg>
        </Animated.View>
      </View>
      <Animated.Text style={[{ fontFamily: BOLD, fontSize: 64 * k, lineHeight: 70 * k, color: FG, marginTop: 10 * k, fontVariant: ['tabular-nums'] }, up(show[0])]}>{run}</Animated.Text>
      <Animated.Text style={[{ fontFamily: BOLD, fontSize: 20 * k, color: FG }, up(show[0])]}>{daysWord(run)} поспіль</Animated.Text>
      <Animated.Text style={[{ fontFamily: REG, fontSize: 11.5 * k, lineHeight: 16 * k, color: MUTED, textAlign: 'center', marginTop: 8 * k, paddingHorizontal: 32 * k }, up(show[1])]}>ти готуєш щодня. приготуй щось завтра, щоб вогонь не згас.</Animated.Text>
      <Animated.View style={[{ flexDirection: 'row', gap: 6 * k, marginTop: 20 * k }, up(show[2])]}>
        {DAYS.map((d, i) => (
          <View key={d} style={{ alignItems: 'center', gap: 4 * k }}>
            <View style={{ width: dot, height: dot, borderRadius: dot, borderWidth: 1.5, borderColor: week[i] ? FIRE : i === today ? FG : '#3a3a3c', backgroundColor: week[i] ? FIRE : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              {week[i] && <View style={{ width: 6 * k, height: 11 * k, borderRightWidth: 2, borderBottomWidth: 2, borderColor: INK, transform: [{ rotate: '45deg' }, { translateY: -1 * k }] }} />}
            </View>
            <Text style={{ fontFamily: REG, fontSize: 8.5 * k, color: MUTED }}>{d}</Text>
          </View>
        ))}
      </Animated.View>
    </View>
  );
}

// The story card: swipe sideways for another sticker, then share.
function Card({ photo, info, onClose, onRetake }: { photo: string; info: CardInfo; onClose: () => void; onRetake: () => void }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const [msg, setMsg] = useState('');
  const refs = useRef<(ComponentRef<typeof View> | null)[]>([]);
  // As big as fits between the top and the buttons, never wider than the screen.
  const w = Math.min(width - 48 * k, ((height - insets.top - insets.bottom - 250 * k) * 9) / 16);
  const share = async (to: Target) => {
    setMsg('');
    const res = await shareCard(refs.current[page], photo, info, PRESETS[page], to);
    if (res === 'saved') setMsg(WEB ? 'картку збережено в завантаження' : 'картку збережено в галерею');
    if (res === 'denied') setMsg('дозволь доступ до фото в налаштуваннях, щоб зберегти');
    if (res === 'failed') setMsg('не вдалося, спробуй ще раз');
  };
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: insets.top + 16 * k }}>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        style={[{ width, flexGrow: 0 }, WEB && ({ scrollSnapType: 'x mandatory' } as any)]}
        onScroll={(e) => setPage(Math.max(0, Math.min(PRESETS.length - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
        scrollEventThrottle={32}
      >
        {PRESETS.map((p, i) => (
          <View key={p.name} style={[{ width, alignItems: 'center' }, WEB && ({ scrollSnapAlign: 'start', scrollSnapStop: 'always' } as any)]}>
            <View style={{ borderRadius: 22 * k, overflow: 'hidden' }}>
              <Enter key={photo} y={0} duration={420}>
                <CardView ref={(v) => { refs.current[i] = v; }} w={w} photo={photo} info={info} p={p} />
              </Enter>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 12 * k }}>
        {PRESETS.map((p, i) => (
          <View key={p.name} style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: i === page ? FG : '#3a3a3c' }} />
        ))}
      </View>
      <Text style={{ fontFamily: REG, fontSize: 11 * k, color: MUTED, marginTop: 6 * k }}>{PRESETS[page].name} · свайпни для іншої наліпки</Text>
      {!!msg && <Text style={{ fontFamily: REG, fontSize: 11 * k, color: FG, marginTop: 6 * k }}>{msg}</Text>}
      <View style={{ position: 'absolute', left: 16 * k, right: 16 * k, bottom: insets.bottom + 16 * k, gap: 8 * k }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 8 * k, marginBottom: 6 * k }}>
          {TARGETS.map((x) => (
            <Tap key={x.to} onPress={() => share(x.to)} accessibilityRole="button" accessibilityLabel={x.label}
              style={({ pressed }) => ({ alignItems: 'center', gap: 6 * k, width: 70 * k, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ width: 54 * k, height: 54 * k, borderRadius: 100, backgroundColor: x.to === 'instagram' ? FG : '#2a2a2c', alignItems: 'center', justifyContent: 'center' }}>
                <Glyph to={x.to} size={24 * k} color={x.to === 'instagram' ? INK : FG} />
              </View>
              <Text style={{ fontFamily: REG, fontSize: 10.5 * k, color: FG }}>{x.label}</Text>
            </Tap>
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 * k }}>
          {([['Переробити фото', onRetake], ['Готово', onClose]] as [string, () => void][]).map(([label, go]) => (
            <Tap key={label} onPress={go} accessibilityRole="button" accessibilityLabel={label}
              style={({ pressed }) => ({ flex: 1, borderRadius: 14 * k, borderWidth: 1, borderColor: '#3a3a3c', paddingVertical: 14 * k, alignItems: 'center', opacity: pressed ? 0.85 : 1 })}>
              <Text numberOfLines={1} style={{ fontFamily: BOLD, fontSize: 12.5 * k, color: FG }}>{label}</Text>
            </Tap>
          ))}
        </View>
      </View>
    </View>
  );
}

const TARGETS: { to: Target; label: string }[] = [
  { to: 'instagram', label: 'Сторіс' },
  { to: 'tiktok', label: 'TikTok' },
  { to: 'save', label: 'Зберегти' },
  { to: 'more', label: 'Ще' },
];

// Simple one-colour icons for the share row.
function Glyph({ to, size, color }: { to: Target; size: number; color: string }) {
  const st = { stroke: color, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {to === 'instagram' && (
        <>
          <Rect x={3} y={3} width={18} height={18} rx={5} {...st} />
          <Circle cx={12} cy={12} r={4} {...st} />
          <Circle cx={17.3} cy={6.7} r={1.1} fill={color} />
        </>
      )}
      {to === 'tiktok' && <Path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5M14 3c.4 2.6 2.2 4.4 5 4.6" {...st} />}
      {to === 'save' && <Path d="M12 4v11m0 0l-4.5-4.5M12 15l4.5-4.5M5 20h14" {...st} />}
      {to === 'more' && <Path d="M12 15V4m0 0L7.5 8.5M12 4l4.5 4.5M7 11H5.5v9h13v-9H17" {...st} />}
    </Svg>
  );
}
