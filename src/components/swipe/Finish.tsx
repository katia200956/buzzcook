import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { byId } from '../../data';
import { Equip, SwipeRecipe } from '../../data/swipe';
import { verifyDish } from '../../data/vision';
import { pickPhoto } from '../photo';
import { useScale } from '../scale';
import { useStore } from '../store';
import { CardInfo, CardView, PRESETS, shareCard, Target } from './ShareCard';
import { Steam } from './Steam';
import { BG } from './SwipeCard';
import { Confetti, Dots, EASE, Enter, ND, Tap, thud, tick } from '../motion';
import { Like } from '../Like';

const BOLD = 'Unbounded_600SemiBold';
const REG = 'Unbounded_300Light';
const FG = '#f5f5f4';
const MUTED = '#a3a3a1';
const INK = '#1f1f20';
const WEB = Platform.OS === 'web';
const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const uah = (n: number) => `${Math.round(n).toLocaleString('uk-UA').replace(/,/g, ' ')} ₴`;

type Stage = 'done' | 'checking' | 'no' | 'ok' | 'card';

// The end of a recipe. "Смачного!" with the dish landing on the screen (Петя's option A), then the
// person photographs what they cooked. Only a photo that passes the check counts the dish: the
// cooked-dishes number, the fridge, the plan and the savings all move on "Зараховано", never before.
// After that the photo becomes a story card with a swipeable sticker of numbers.
export function Finish({ r, mode, onClose }: { r: SwipeRecipe; mode: Equip; onClose: () => void }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { cookLog, savings, cookedDish } = useStore();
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
    return { name: r.name, time: r.modes.find((m) => m.key === mode)?.time, kcal: rec?.kcal, diff: rec?.diff };
  }, [r, mode]);

  // The dish counts once cookedDish has landed in the store (the next render); its saving comes with it.
  const isIn = pending !== null && cookLog.length > pending;
  const counted = useMemo(() => {
    if (!isIn) return null;
    const last = savings[savings.length - 1];
    return { n: (pending ?? 0) + 1, saved: last && last.recipe === r.id ? Math.max(0, last.delivery - last.home) : 0 };
  }, [isIn, pending, savings, r.id]);
  const view: Stage = stage === 'card' ? 'card' : isIn ? 'ok' : stage;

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
    try {
      const res = await verifyDish(img, r.name);
      if (res.food && res.match) {
        setPending(cookLog.length);
        cookedDish(r.id);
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
          {foot(<>{btn('Сфотографувати страву', shoot)}{btn('Пізніше', onClose, false)}</>)}
        </>
      )}
      {(view === 'checking' || view === 'no') && photo && (
        <>
          <Enter y={0} duration={300} style={{ flex: 1 }}>
            <Checking photo={photo} busy={view === 'checking'} note={view === 'no' ? note : ''} />
          </Enter>
          {view === 'no' && foot(<>{btn('Перезняти', shoot)}{btn('Пізніше', onClose, false)}</>)}
        </>
      )}
      {view === 'ok' && photo && counted && (
        <>
          <Counted photo={photo} {...counted} />
          {foot(<><Enter delay={2300}><Rate id={r.id} name={r.name} /></Enter>{btn('Поділитися', () => setStage('card'))}{btn('Готово', onClose, false)}</>)}
        </>
      )}
      {view === 'card' && photo && (
        <Enter y={16} duration={360} style={{ flex: 1 }}>
          <Card photo={photo} info={info} onClose={onClose} />
        </Enter>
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

// Option A: the dish drops in with a little bounce, steam rises, then the ring with the dish number.
function Landing({ r, n, time }: { r: SwipeRecipe; n: number; time?: string }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const [drop] = useState(() => new Animated.Value(0));
  const [txt] = useState(() => new Animated.Value(0));
  const [ring] = useState(() => new Animated.Value(0));
  const size = Math.min(width * 0.62, 260 * k);
  useEffect(() => {
    const land = setTimeout(thud, 380); // the plate touches down
    Animated.sequence([
      Animated.spring(drop, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }),
      Animated.timing(txt, { toValue: 1, duration: 420, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
    Animated.timing(ring, { toValue: 1, duration: 1200, delay: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => clearTimeout(land);
  }, [drop, txt, ring]);
  const R = 28;
  const C = 2 * Math.PI * R;
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: insets.top + 60 * k }}>
      <Animated.View style={{ width: size, height: size, transform: [
        { translateY: drop.interpolate({ inputRange: [0, 1], outputRange: [-height * 0.7, 0] }) },
        { rotate: drop.interpolate({ inputRange: [0, 1], outputRange: ['-12deg', '0deg'] }) },
        { scale: drop.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1] }) },
      ] }}>
        <Image source={r.hero} style={{ width: size, height: size }} contentFit="contain" />
        <Steam width={size} height={size} heat={0.7} active cy={0.4} />
      </Animated.View>
      <Animated.View style={{ alignItems: 'center', gap: 8 * k, marginTop: 14 * k, opacity: txt, transform: [{ translateY: txt.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
        <Text style={{ fontFamily: BOLD, fontSize: 38 * k, color: FG }}>Смачного!</Text>
        <Text style={{ fontFamily: REG, fontSize: 12 * k, color: MUTED }}>{r.name.toLowerCase()} готові{time ? ` · ${time}` : ''}</Text>
        <View style={{ width: 64 * k, height: 64 * k, alignItems: 'center', justifyContent: 'center', marginTop: 6 * k }}>
          <Svg width={64 * k} height={64 * k} viewBox="0 0 64 64" style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
            <Circle cx={32} cy={32} r={R} stroke="rgba(255,255,255,0.15)" strokeWidth={5} fill="none" />
            <AnimatedCircle cx={32} cy={32} r={R} stroke={FG} strokeWidth={5} fill="none" strokeLinecap="round" strokeDasharray={`${C}`}
              strokeDashoffset={ring.interpolate({ inputRange: [0, 1], outputRange: [C, C * 0.25] })} />
          </Svg>
          <Text style={{ fontFamily: BOLD, fontSize: 20 * k, color: FG }}>{n}</Text>
        </View>
        <Text style={{ fontFamily: REG, fontSize: 11 * k, color: MUTED, textAlign: 'center' }}>страва №{n} зарахується, коли зробиш фото</Text>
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

// "Зараховано": the photo shrinks into a tilted card, the tick draws itself and sparks fly from it,
// the dish number rolls to the new one, and the saving counts up: "+225 ₴ у твоїй кишені" (short on purpose, Петя's ask).
function Counted({ photo, n, saved }: { photo: string; n: number; saved: number }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const [t] = useState(() => new Animated.Value(0)); // 0..1 shrink
  const [pop] = useState(() => new Animated.Value(0));
  const [tick] = useState(() => new Animated.Value(0));
  const [spark] = useState(() => new Animated.Value(0));
  const [show] = useState(() => [0, 1, 2].map(() => new Animated.Value(0)));
  const [roll] = useState(() => new Animated.Value(0));
  const [money, setMoney] = useState(0);
  useEffect(() => {
    Animated.timing(t, { toValue: 1, duration: 700, easing: Easing.bezier(0.5, 0, 0.2, 1), useNativeDriver: true }).start();
    Animated.spring(pop, { toValue: 1, delay: 650, friction: 4, tension: 120, useNativeDriver: true }).start();
    Animated.timing(tick, { toValue: 1, delay: 1000, duration: 350, useNativeDriver: false }).start();
    Animated.timing(spark, { toValue: 1, delay: 1000, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
    show.forEach((v, i) => Animated.timing(v, { toValue: 1, delay: [1100, 1300, 1600][i], duration: 420, useNativeDriver: true }).start());
    Animated.spring(roll, { toValue: 1, delay: 1600, friction: 6, useNativeDriver: true }).start();
    const t0 = Date.now() + 1700;
    const id = setInterval(() => {
      const p = Math.min(1, Math.max(0, (Date.now() - t0) / 850));
      setMoney(saved * (1 - Math.pow(1 - p, 3)));
      if (p >= 1) clearInterval(id);
    }, 30);
    return () => clearInterval(id);
  }, [t, pop, tick, spark, show, roll, saved]);

  const cw = 170 * k;
  const ch = 214 * k;
  const up = (v: Animated.Value) => ({ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] });
  const rowH = 20 * k;
  const { width, height } = useWindowDimensions();
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingTop: insets.top + 50 * k }}>
      <Confetti width={width} height={height * 0.8} delay={1000} />
      <Animated.View style={{ width: cw, height: ch, backgroundColor: '#fff', borderRadius: 16 * k, padding: 9 * k, paddingBottom: 34 * k, transform: [
        { translateY: t.interpolate({ inputRange: [0, 1], outputRange: [140 * k, 0] }) },
        { scale: t.interpolate({ inputRange: [0, 1], outputRange: [1.8, 1] }) },
        { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-4deg'] }) },
      ] }}>
        <Image source={{ uri: photo }} style={{ flex: 1, borderRadius: 10 * k }} contentFit="cover" />
        <View style={{ position: 'absolute', right: -16 * k, bottom: -14 * k, width: 56 * k, height: 56 * k }}>
          {Array.from({ length: 14 }, (_, i) => (
            <Animated.View key={i} style={{ position: 'absolute', left: 26 * k, top: 26 * k - (i % 2 ? 4 : 7) * k, width: 4 * k, height: (i % 2 ? 8 : 14) * k, borderRadius: 3, backgroundColor: '#fff',
              opacity: spark.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 0] }),
              transform: [{ rotate: `${i * 26}deg` }, { translateY: spark.interpolate({ inputRange: [0, 1], outputRange: [-14 * k, -74 * k] }) }] }} />
          ))}
          <Animated.View style={{ width: 56 * k, height: 56 * k, borderRadius: 100, backgroundColor: '#fff', borderWidth: 4, borderColor: BG, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pop }] }}>
            <Svg width={32 * k} height={32 * k} viewBox="0 0 24 24">
              <AnimatedPath d="M5 12.5l4.5 4.5L19 7.5" stroke="#000" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="24"
                strokeDashoffset={tick.interpolate({ inputRange: [0, 1], outputRange: [24, 0] })} />
            </Svg>
          </Animated.View>
        </View>
      </Animated.View>

      <View style={{ alignItems: 'center', gap: 6 * k, marginTop: 30 * k }}>
        <Animated.Text style={[{ fontFamily: BOLD, fontSize: 26 * k, color: FG }, up(show[0])]}>Зараховано</Animated.Text>
        <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', gap: 4 * k }, up(show[1])]}>
          <Text style={{ fontFamily: REG, fontSize: 13 * k, color: MUTED }}>страва №</Text>
          <View style={{ height: rowH, overflow: 'hidden' }}>
            <Animated.View style={{ transform: [{ translateY: roll.interpolate({ inputRange: [0, 1], outputRange: [0, -rowH] }) }] }}>
              {[n - 1, n].map((x) => (
                <Text key={x} style={{ fontFamily: BOLD, fontSize: 16 * k, lineHeight: rowH, height: rowH, color: FG }}>{x}</Text>
              ))}
            </Animated.View>
          </View>
        </Animated.View>
        {saved > 0 && (
            <Animated.View style={[{ alignItems: 'center', marginTop: 8 * k }, up(show[2])]}>
              <Text style={{ fontFamily: BOLD, fontSize: 38 * k, color: FG, fontVariant: ['tabular-nums'] }}>+{uah(money)}</Text>
              <Text style={{ fontFamily: REG, fontSize: 11 * k, color: MUTED }}>у твоїй кишені</Text>
            </Animated.View>
        )}
      </View>
    </View>
  );
}

// The story card: swipe sideways for another sticker, then share.
function Card({ photo, info, onClose }: { photo: string; info: CardInfo; onClose: () => void }) {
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
              <CardView ref={(v) => { refs.current[i] = v; }} w={w} photo={photo} info={info} p={p} />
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
        <Tap onPress={onClose} accessibilityRole="button" accessibilityLabel="Готово"
          style={({ pressed }) => ({ borderRadius: 14 * k, borderWidth: 1, borderColor: '#3a3a3c', paddingVertical: 14 * k, alignItems: 'center', opacity: pressed ? 0.85 : 1 })}>
          <Text style={{ fontFamily: BOLD, fontSize: 14.1 * k, color: FG }}>Готово</Text>
        </Tap>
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
