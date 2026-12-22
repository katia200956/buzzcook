import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient as Fade } from 'expo-linear-gradient';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { Icon } from './Icon';
import { AWARD_IMG } from '../data/awardImg';
import { Award, awards, freezesOf, hackRange, hacksOpen, level, LOOKS, lookOpen, rewardLine, tier, titlesOf } from '../data/awards';
import { HACKS } from '../data/hacks';
import { proofTimes, streakOf } from '../data/streak';
import { fontBold, fontLight, fontMedium, useTheme } from '../theme';
import { cheer, Confetti, Tap } from './motion';
import { useScale } from './scale';
import { Sheet } from './Sheet';
import { useStore } from './store';
import { Text } from './Text';

// Everything «Моя колекція» shows, worked out from the store in one place.
export function useAwards() {
  const s = useStore();
  const [now] = useState(() => Date.now());
  const { cookLog, visits, menuFixes, fridge, bought, cooked, water, waterAt, diary, weights, saved, ratings, custom, me, claimed, savedSince } = s;
  return useMemo(() => {
    const times = proofTimes(cookLog);
    const facts = { cookLog, visits, menuFixes, fridge, bought, cooked, water, waterAt: waterAt ?? {}, diary, weights, saved, ratings, custom, me, money: Math.round(savedSince(0).saved), now };
    // The spare days come from awards, and one award comes from the streak: work the streak out
    // without them first, then once more with the days already won.
    const first = awards({ ...facts, bestStreak: streakOf(times).best });
    const spare = freezesOf(first, claimed ?? {});
    const streak = streakOf(times, new Date(), spare);
    const list = spare ? awards({ ...facts, bestStreak: streak.best }) : first;
    const got = list.filter((a) => a.done);
    const points = got.reduce((n, a) => n + a.points, 0);
    const open = Math.min(HACKS.length, hacksOpen(list, claimed ?? {}, now));
    const dishes = list.find((a) => a.id === 'dish100')?.now ?? 0;
    const lv = level(dishes);
    const titles = titlesOf(list);
    const looks = LOOKS.map((l) => ({ ...l, open: lookOpen(l, lv.n, list) }));
    const look = looks.find((l) => l.id === me.look && l.open) ?? looks[0];
    return { list, got, points, dishes, level: lv, hacks: HACKS.slice(0, open), streak, titles, worn: titles.find((x) => x.title === me.title), looks, look };
    // savedSince is rebuilt on every store change; the savings behind it are what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cookLog, visits, menuFixes, fridge, bought, cooked, water, waterAt, diary, weights, saved, ratings, custom, me, claimed, s.savings, now]);
}

export const metal = tier;

// An engraved metal disc. Not earned yet: the same disc, dark, with the engraving empty and a ring
// around it that fills as the goal gets closer.
export function Medal({ a, size, lit, ring }: { a: Award; size: number; lit?: boolean; ring?: boolean }) {
  const t = useTheme();
  const hidden = a.secret && !a.done;
  const src = AWARD_IMG[hidden ? 'secret' : a.id] ?? AWARD_IMG.secret;
  const img = <Image source={src[a.done || lit ? 0 : 1]} style={{ width: size, height: size }} contentFit="contain" />;
  if (!ring || a.done) return img;
  const w = Math.max(2.5, size * 0.045);
  const box = size + w * 4;
  const r = (box - w) / 2;
  const len = 2 * Math.PI * r;
  const part = hidden ? 0 : Math.min(1, a.now / a.goal);
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={box} height={box} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={box / 2} cy={box / 2} r={r} fill="none" stroke={t.glassStrong} strokeWidth={w} />
        {part > 0 && <Circle cx={box / 2} cy={box / 2} r={r} fill="none" stroke={metal(a)[1]} strokeWidth={w} strokeLinecap="round" strokeDasharray={`${Math.max(len * part, w)} ${len}`} />}
      </Svg>
      {img}
    </View>
  );
}

export const plural = (n: number, [one, few, many]: [string, string, string]) => {
  const a = n % 10;
  const b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};

// One award opened: the coin, its title, what it takes and what it gives.
export function AwardSheet({ a: shown, onClose, fresh }: { a: Award | null; onClose: () => void; fresh?: boolean }) {
  const k = useScale();
  const t = useTheme();
  const { width } = useWindowDimensions();
  const { claimed, claimAward, me, setMe } = useStore();
  const { list } = useAwards();
  const [now] = useState(() => Date.now());
  // The sheet keeps the last award while it slides away.
  const [last, setLast] = useState(shown);
  if (shown && shown !== last) setLast(shown);
  const open = !!shown;
  const a = shown ?? last;
  if (!a) return null;
  const taken = !!(claimed ?? {})[a.id];
  const hidden = a.secret && !a.done;
  const [hi] = metal(a);
  const worn = me.title === a.title;
  const r = a.reward;
  const framed = r.kind === 'frame' && me.frame === r.color;
  const soft = { fontFamily: fontLight, fontSize: 13 * k, lineHeight: 18 * k, color: t.textSoft };
  const cards = hackRange(list, a, (claimed ?? {})[a.id], now, HACKS.length).map((i) => HACKS[i]);
  const pill = (label: string, onPress: () => void, solid: boolean) => (
    <Tap onPress={onPress} haptic accessibilityRole="button" style={{ flexGrow: 1, flexBasis: '40%', height: 48 * k, borderRadius: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: solid ? t.text : 'transparent', borderWidth: solid ? 0 : 1, borderColor: t.border }}>
      <Text numberOfLines={1} style={{ fontFamily: fontMedium, fontSize: 14.4 * k, color: solid ? t.bg[0] : t.text }}>{label}</Text>
    </Tap>
  );
  return (
    <Sheet open={open} onClose={onClose}>
      {fresh && <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0 }}><Confetti width={width} height={260 * k} /></View>}
      <View style={{ alignItems: 'center', paddingHorizontal: 20 * k, paddingTop: 8 * k, paddingBottom: 8 * k, gap: 6 * k }}>
        <Medal a={a} size={132 * k} />
        <Text style={{ fontFamily: fontBold, fontSize: 21 * k, lineHeight: 27 * k, color: t.text, textAlign: 'center', marginTop: 8 * k }}>{hidden ? 'Секретна нагорода' : a.title}</Text>
        {!hidden && <Text style={[soft, { textAlign: 'center' }]}>{a.task}</Text>}
        {!a.done && !hidden && (
          <View style={{ alignSelf: 'stretch', marginTop: 8 * k, gap: 6 * k }}>
            <View style={{ height: 6 * k, borderRadius: 100, backgroundColor: t.glassStrong, overflow: 'hidden' }}>
              <View style={{ width: `${Math.max(3, Math.round((a.now / a.goal) * 100))}%`, height: '100%', borderRadius: 100, backgroundColor: hi }} />
            </View>
            <Text style={[soft, { textAlign: 'center' }]}>{a.now} з {a.goal} {plural(a.goal, a.unit)}</Text>
          </View>
        )}
        <View style={{ alignSelf: 'stretch', marginTop: 14 * k, borderRadius: 20 * k, backgroundColor: t.glass, padding: 16 * k, gap: 4 * k }}>
          <Text style={[soft, { fontSize: 12 * k, lineHeight: 15 * k }]}>нагорода</Text>
          <Text style={{ fontFamily: fontMedium, fontSize: 16 * k, lineHeight: 21 * k, color: a.done ? hi : t.text }}>{hidden ? 'Сюрприз' : rewardLine(r)}</Text>
          <Text style={soft}>{hidden ? '' : `і титул «${a.title}»`}</Text>
          {r.kind === 'recipe' && a.done && <Text style={soft}>Рецепт з’явиться тут найближчим часом.</Text>}
        </View>
        {a.done && (
          <View style={{ alignSelf: 'stretch', flexDirection: 'row', flexWrap: 'wrap', gap: 10 * k, marginTop: 14 * k }}>
            {!taken ? (
              pill('Забрати нагороду', () => { cheer(); claimAward(a.id, r.kind === 'plus' ? r.days : undefined); }, true)
            ) : (
              <>
                {pill(worn ? 'Зняти титул' : 'Носити титул', () => setMe({ title: worn ? undefined : a.title }), !worn)}
                {r.kind === 'frame' && pill(framed ? 'Зняти рамку' : 'Надіти рамку', () => setMe({ frame: framed ? undefined : r.color }), false)}
              </>
            )}
          </View>
        )}
        {/* The lifehacks this award gave, read right here; each can be sent to someone. */}
        {cards.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ alignSelf: 'stretch', marginHorizontal: -20 * k, marginTop: 14 * k }} contentContainerStyle={{ paddingHorizontal: 20 * k, gap: 10 * k }}>
            {cards.map((h) => (
              <View key={h.id} style={{ width: Math.min(300 * k, width - 72 * k), borderRadius: 20 * k, backgroundColor: t.glass, padding: 16 * k, gap: 8 * k }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
                  <Text style={{ flex: 1, fontFamily: fontMedium, fontSize: 15 * k, lineHeight: 20 * k, color: hi }}>{h.title}</Text>
                  <Tap onPress={() => Share.share({ message: `${h.title}\n\n${h.text}\n\nЛайфхак із Buzzcook` }).catch(() => {})} accessibilityRole="button" accessibilityLabel="Поділитися" hitSlop={8} style={{ width: 36 * k, height: 36 * k, borderRadius: 100, backgroundColor: t.glassStrong, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="share" size={17 * k} color={t.text} />
                  </Tap>
                </View>
                <Text style={{ fontFamily: fontLight, fontSize: 13 * k, lineHeight: 19 * k, color: t.text }}>{h.text}</Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>
    </Sheet>
  );
}

// A newly earned award shows itself once, wherever the person is in the tabs.
export function AwardHost() {
  const { ready, seenAwards, seeAwards } = useStore();
  const { got } = useAwards();
  const [show, setShow] = useState<Award | null>(null);
  useEffect(() => {
    if (!ready || show) return;
    const seen = new Set(seenAwards ?? []);
    const fresh = got.filter((a) => !seen.has(a.id));
    if (!fresh.length) return;
    const best = fresh.reduce((x, a) => (a.points > x.points ? a : x));
    const id = setTimeout(() => {
      cheer();
      setShow(best);
      seeAwards(fresh.map((a) => a.id));
    }, 600);
    return () => clearTimeout(id);
  }, [ready, got, seenAwards, seeAwards, show]);
  return <AwardSheet a={show} fresh onClose={() => setShow(null)} />;
}

// The avatar's ring: a polished metal rim in the colour of the frame won as a reward (steel without one).
// On the highest rank a glint runs across it every few seconds.
export function Rim({ size, color, shine }: { size: number; color?: string; shine?: boolean }) {
  const w = Math.max(3, size * 0.045);
  const c = color ?? '#9AA0A8';
  const [x] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!shine) return;
    const loop = Animated.loop(Animated.sequence([Animated.delay(2600), Animated.timing(x, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }), Animated.timing(x, { toValue: 0, duration: 0, useNativeDriver: true })]));
    loop.start();
    return () => loop.stop();
  }, [shine, x]);
  return (
    <View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" />
            <Stop offset="0.28" stopColor={c} />
            <Stop offset="0.62" stopColor="#2A2B2E" />
            <Stop offset="1" stopColor={c} />
          </LinearGradient>
        </Defs>
        <Circle cx={size / 2} cy={size / 2} r={(size - w) / 2} fill="none" stroke="url(#rim)" strokeWidth={w} />
      </Svg>
      {shine && (
        <Animated.View style={{ position: 'absolute', top: 0, bottom: 0, width: size * 0.5, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.6, size * 1.1] }) }, { skewX: '-20deg' }] }}>
          <Fade colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.45)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
        </Animated.View>
      )}
    </View>
  );
}

// «Мій вигляд»: the title to wear, the look of the profile, the avatar's frame.
export function LookSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const k = useScale();
  const t = useTheme();
  const { me, setMe, claimed } = useStore();
  const { titles, looks, look, list } = useAwards();
  const frames = [...new Set(list.filter((a) => a.done && (claimed ?? {})[a.id] && a.reward.kind === 'frame').map((a) => (a.reward.kind === 'frame' ? a.reward.color : '')))];
  const head = { fontFamily: fontMedium, fontSize: 15 * k, lineHeight: 20 * k, color: t.text, marginTop: 18 * k, marginBottom: 10 * k };
  const dot = (color: string, on: boolean, onPress: () => void, label: string, dim?: boolean) => (
    <Tap key={label + color} onPress={onPress} disabled={dim} accessibilityRole="button" accessibilityLabel={label} style={{ alignItems: 'center', gap: 6 * k, opacity: dim ? 0.35 : 1, width: 62 * k }}>
      <View style={{ width: 48 * k, height: 48 * k, borderRadius: 100, borderWidth: on ? 3 : 1, borderColor: on ? t.text : t.border, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 34 * k, height: 34 * k, borderRadius: 100, backgroundColor: color }} />
      </View>
      <Text numberOfLines={1} style={{ fontFamily: fontLight, fontSize: 12 * k, lineHeight: 15 * k, color: on ? t.text : t.textSoft }}>{label}</Text>
    </Tap>
  );
  return (
    <Sheet open={open} onClose={onClose}>
      <View style={{ paddingHorizontal: 20 * k, paddingBottom: 8 * k }}>
        <Text style={{ fontFamily: fontBold, fontSize: 21 * k, lineHeight: 27 * k, color: t.text }}>Редагувати профіль</Text>
        <Text style={head}>Титул</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 * k }} contentContainerStyle={{ paddingHorizontal: 20 * k }}>
          <View style={{ gap: 8 * k }}>
          {[0, 1].map((row) => (
          <View key={row} style={{ flexDirection: 'row', gap: 8 * k }}>
          {titles.filter((_, i) => i % 2 === row).map((x) => {
            const on = me.title === x.title;
            return (
              <Tap key={x.title} onPress={() => setMe({ title: on ? undefined : x.title })} accessibilityRole="button" style={{ height: 36 * k, paddingHorizontal: 14 * k, borderRadius: 100, justifyContent: 'center', backgroundColor: on ? t.text : t.glass }}>
                <Text style={{ fontFamily: fontMedium, fontSize: 12.5 * k, color: on ? t.bg[0] : x.color }}>{x.title}</Text>
              </Tap>
            );
          })}
          </View>
          ))}
          </View>
        </ScrollView>
        <Text style={head}>Колір</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 * k }}>
          {looks.map((l) => dot(l.accent, look.id === l.id, () => setMe({ look: l.id }), l.name, !l.open))}
        </View>
        {frames.length > 0 && (
          <>
            <Text style={head}>Рамка</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 * k }}>
              {dot('#9AA0A8', !me.frame, () => setMe({ frame: undefined }), 'Сталь')}
              {frames.map((c, i) => dot(c, me.frame === c, () => setMe({ frame: c }), `№ ${i + 1}`))}
            </View>
          </>
        )}
      </View>
    </Sheet>
  );
}
