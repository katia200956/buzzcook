import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import Svg, { Circle } from 'react-native-svg';
import { AWARD_IMG } from '../data/awardImg';
import { Award, awards, freezesOf, hacksOpen, level, rewardLine } from '../data/awards';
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
    const facts = { cookLog, visits, menuFixes, fridge, bought, cooked, water, waterAt: waterAt ?? {}, diary, weights, saved, ratings, custom, me, money: Math.round(savedSince(0).saved) };
    // The spare days come from awards, and one award comes from the streak: work the streak out
    // without them first, then once more with the days already won.
    const first = awards({ ...facts, bestStreak: streakOf(times).best });
    const spare = freezesOf(first, claimed ?? {});
    const streak = streakOf(times, new Date(), spare);
    const list = spare ? awards({ ...facts, bestStreak: streak.best }) : first;
    const got = list.filter((a) => a.done);
    const points = got.reduce((n, a) => n + a.points, 0);
    const open = Math.min(HACKS.length, hacksOpen(list, claimed ?? {}, now));
    return { list, got, points, level: level(points), hacks: HACKS.slice(0, open), streak, toClaim: got.filter((a) => !(claimed ?? {})[a.id]) };
    // savedSince is rebuilt on every store change; the savings behind it are what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cookLog, visits, menuFixes, fridge, bought, cooked, water, waterAt, diary, weights, saved, ratings, custom, me, claimed, s.savings, now]);
}

// The line colour of a medal follows how hard the award is.
export const metal = (a: Award): [string, string] => (a.secret ? ['#C9D4FF', '#7F8FE6'] : a.points >= 100 ? ['#FFC58A', '#FF8A3D'] : a.points >= 40 ? ['#FFE9A8', '#D9A441'] : ['#FFFFFF', '#C9CDD3']);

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
  const pill = (label: string, onPress: () => void, solid: boolean) => (
    <Tap onPress={onPress} haptic accessibilityRole="button" style={{ flex: 1, height: 48 * k, borderRadius: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: solid ? t.text : 'transparent', borderWidth: solid ? 0 : 1, borderColor: t.border }}>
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
          <Text style={soft}>{hidden ? '' : `Титул «${a.title}» і ${a.points} балів шефа`}</Text>
          {r.kind === 'recipe' && a.done && <Text style={soft}>Рецепт з’явиться тут найближчим часом.</Text>}
        </View>
        {a.done && (
          <View style={{ alignSelf: 'stretch', flexDirection: 'row', gap: 10 * k, marginTop: 14 * k }}>
            {!taken ? (
              pill('Забрати нагороду', () => { cheer(); claimAward(a.id, r.kind === 'plus' ? r.days : undefined); }, true)
            ) : (
              <>
                {pill(worn ? 'Зняти титул' : 'Носити титул', () => setMe({ title: worn ? undefined : a.title }), !worn)}
                {r.kind === 'frame' && pill(framed ? 'Зняти рамку' : 'Надіти рамку', () => setMe({ frame: framed ? undefined : r.color }), false)}
                {(r.kind === 'hack' || r.kind === 'daily') && pill('Лайфхаки', () => { onClose(); router.push('/collection?tab=hacks' as any); }, false)}
              </>
            )}
          </View>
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
