import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { TOOLS } from '../../data/tools';
import { router } from 'expo-router';
import { authorOf, AuthorDot } from '../Author';
import { useEffect, useMemo, useRef, useState, ComponentRef, Fragment, ReactNode } from 'react';
import { Animated, Platform, ScrollView, useWindowDimensions, View } from 'react-native';
import { Text } from '../Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Equip, SwipeRecipe, swipeSteps } from '../../data/swipe';
import { Icon, IconName } from '../Icon';
import { dishCost } from '../../data/prices';
import { cookGreen, display } from '../../theme';

import { useScale } from '../scale';
import { EquipIcon } from './EquipIcon';
import { ProductTile } from '../ProductTile';
import { useStore } from '../store';
import { enoughAtHome, guessKey } from '../../data/pantry';
import { Collapse, Enter, Fill, ND, Tap, tick, toast } from '../motion';
import { Like } from '../Like';
import { byId } from '../../data';
import { likesOf } from '../../data/shared';
import { ALLERGENS, allergensOf } from '../../data/labels';
import { isVeg, veganize, veganKind, veganNotes } from '../../data/diet';

// The recipe pages keep the look of the original recipe prototypes: everything in Unbounded, different weights.
const body400 = 'Unbounded_400Regular';
const body700 = 'Unbounded_600SemiBold';

// Recipe card for photo-swipe recipes: everything you decide before cooking lives here
// (time, portion, price, what you cook with, ingredients, what can go wrong). Cooking itself
// opens a separate screen. Dark grey #222222 is the same grey as the photos' background.
export const BG = '#222222';
const LINE = '#3a3a3c';
const CARD = '#2c2c2e'; // flat tiles and buttons on the dark page
const MUTED = '#bdbdbb';
const FG = '#f5f5f4';
const INK = '#1f1f20';
const WARN = '#F5B544';
const HOME = '#4ADE80'; // already at home in the right amount
const STEEL = '#A9BCD0'; // the sign of the equipment row

// One product in the recipe's grid. No ticks: light tells the state.
// home: full colour, warm light under it and a green ring that glows.
// none: greyed and dimmed inside a dashed ring. picked: the ring closes in white and the colour comes back.
// listed: the white ring stays and glows a little.
type PState = 'home' | 'none' | 'picked' | 'listed';
function Product({ name, qty, state, i, size, onPress }: { name: string; qty: string; state: PState; i: number; size: number; onPress?: () => void }) {
  const lit = state === 'none' ? 0 : 1;
  const [v] = useState(() => new Animated.Value(lit));
  const was = useRef(state);
  useEffect(() => {
    const wave = state === 'listed' && was.current !== 'listed'; // added together: one after another
    was.current = state;
    Animated.sequence([Animated.delay(wave ? i * 60 : 0), Animated.spring(v, { toValue: lit, useNativeDriver: ND, stiffness: 240, damping: 13, mass: 0.7 })]).start();
  }, [state, lit, i, v]);
  const ring = size + 10, rad = size * 0.2 + 5;
  const edge = { position: 'absolute' as const, left: -5, top: -5, width: ring, height: ring, borderRadius: rad, borderWidth: 1.5 };
  const tone = state === 'home' ? HOME : FG;
  const grey = Platform.OS === 'web' ? ({ filter: state === 'none' ? 'grayscale(0.85)' : 'none', transitionProperty: 'filter', transitionDuration: '260ms' } as object) : null;
  return (
    <Tap to={onPress ? 0.94 : 1} disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'checkbox' : undefined} accessibilityState={onPress ? { checked: state === 'picked' } : undefined}
      accessibilityLabel={`${name}, ${state === 'home' ? 'є вдома' : state === 'listed' ? 'у списку покупок' : state === 'picked' ? 'вибрано' : 'немає вдома'}`}
      style={{ width: '33.33%', alignItems: 'center' }}>
      <View style={{ width: size, height: size }}>
        {state === 'home' && <View style={{ position: 'absolute', left: size * 0.12, right: size * 0.12, bottom: -2, height: size * 0.3, borderRadius: size, boxShadow: `0 ${size * 0.16}px ${size * 0.34}px rgba(255,176,92,0.55)` } as object} />}
        <View style={[edge, { borderStyle: 'dashed', borderColor: '#6a6a6c' }]} />
        <Animated.View style={[edge, { borderColor: tone, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1.18, 1] }) }], boxShadow: state === 'picked' ? undefined : `0 0 ${size * 0.22}px ${state === 'home' ? 'rgba(74,222,128,0.5)' : 'rgba(255,255,255,0.32)'}` } as object]} />
        <Animated.View style={[{ opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.66, 1], extrapolate: 'clamp' }) }, grey]}>
          <ProductTile size={size} name={name} />
        </Animated.View>
      </View>
      <Text numberOfLines={2} style={{ fontFamily: body400, fontSize: 12 * (size / 52), lineHeight: 15 * (size / 52), height: 30 * (size / 52), color: state === 'none' ? '#9a9a98' : '#e8e8e6', marginTop: 9, width: '94%', textAlign: 'center' }}>{name.toLowerCase()}</Text>
      <Text numberOfLines={1} style={{ fontFamily: body400, fontSize: 12 * (size / 52), lineHeight: 15 * (size / 52), color: '#8e8e8c', width: '94%', textAlign: 'center' }}>{qty}</Text>
    </Tap>
  );
}

// A card that flies in from the right when its row opens; the cards follow one another.
function Fly({ on, i, children }: { on: boolean; i: number; children: ReactNode }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) return v.setValue(0);
    Animated.sequence([Animated.delay(90 + i * 70), Animated.spring(v, { toValue: 1, useNativeDriver: ND, stiffness: 190, damping: 17, mass: 0.8 })]).start();
  }, [on, i, v]);
  return <Animated.View style={{ opacity: v, transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [70, 0] }) }] }}>{children}</Animated.View>;
}

export function SwipeCard({ r: raw }: { r: SwipeRecipe }) {
  const k = useScale();
  const { profile, fridge, shop, saved, addShop, addRecipeToShop, me } = useStore();
  // Likes of everyone, from the server. null until it answers: then no number is shown.
  const [likes, setLikes] = useState<number | null>(null);
  const liked = saved.includes(raw.id);
  const wasLiked = useRef({ id: raw.id, liked });
  useEffect(() => {
    let live = true;
    likesOf(raw.id).then((n) => live && setLikes(n));
    return () => { live = false; };
  }, [raw.id]);
  // The heart itself tells the server (Like.tsx); here the number just follows the tap at once.
  useEffect(() => {
    const was = wasLiked.current;
    wasLiked.current = { id: raw.id, liked };
    if (was.id === raw.id && was.liked !== liked) setLikes((n) => (n === null ? n : Math.max(0, n + (liked ? 1 : -1))));
  }, [liked, raw.id]);
  const base = byId(raw.id);
  // A vegan sees the vegan version right away; anyone else can switch it on.
  const kind = base ? veganKind(base) : null;
  const [wantVegan, setVegan] = useState(profile.diets.includes('vegan'));
  const vegan = wantVegan && kind === 'swap';
  const r = useMemo(() => (vegan ? veganize(raw) : raw), [raw, vegan]);
  const insets = useSafeAreaInsets();
  const W = useWindowDimensions().width;
  const [picked, setMode] = useState<Equip>(r.modes[0].key);
  const [open, setOpen] = useState<number | null>(null); // all closed on entry (Петя, 2026-12-05)
  const allergens = (base ? allergensOf(base) : []).filter((a) => !vegan || (a !== 'milk' && a !== 'egg'));
  const diet = kind === 'vegan' || vegan ? 'веганське' : base && isVeg(base) ? 'вегетаріанське' : '';
  // The screen can be reused for another recipe; fall back to its first way of cooking.
  const m = r.modes.find((x) => x.key === picked) ?? r.modes[0];
  const mode = m.key;
  const steps = useMemo(() => swipeSteps(r, mode), [r, mode]);
  const atHome = r.ing.filter((x) => enoughAtHome(r.id, x.name, fridge)).length;
  const cook = () => router.push({ pathname: '/cook/[id]', params: { id: r.id, mode, ...(vegan ? { vegan: '1' } : {}) } });
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/'));
  const body = { fontFamily: body400, fontSize: 13.2 * k, lineHeight: 18.5 * k, color: '#d6d6d4' };
  const [sec, setSec] = useState<string | null>(null);
  // An opened row is brought fully into view, so nobody has to scroll to see the list.
  const pageRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const rowRefs = useRef<Record<string, ComponentRef<typeof View> | null>>({});
  const scrollY = useRef(0);
  const winH = useWindowDimensions().height;
  useEffect(() => {
    if (!sec) return;
    const t = setTimeout(() => {
      rowRefs.current[sec]?.measureInWindow((_x: number, y: number, _w: number, h: number) => {
        const top = insets.top + 8 * k, bottom = winH - (Math.max(insets.bottom, 16 * k) + 54 * k + 52 * k);
        const d = y + h > bottom ? Math.min(y + h - bottom, y - top) : y < top ? y - top : 0;
        if (Math.abs(d) > 4) pageRef.current?.scrollTo({ y: Math.max(0, scrollY.current + d), animated: true });
      });
    }, 330);
    return () => clearTimeout(t);
  }, [sec, insets.top, insets.bottom, k, winH]);
  const [sel, setSel] = useState<string[]>([]); // products to buy the person has touched
  // The recipe page has no tab bar: the button sits at the bottom of the screen.
  const barBottom = Math.max(insets.bottom, 16 * k);
  const total = r.ing.length;
  const mineA = allergens.filter((a) => !!ALLERGENS[a].profile && profile.allergies.includes(ALLERGENS[a].profile!));
  type Bodies = { tools: ReactNode; warn: ReactNode };
  // MAIN RULE (Петя, 2026-12-20): an opened recipe is seen whole on one screen, nothing is scrolled.
  // Everything below the photo has a known height; the photo takes what is left. On a short screen the
  // steps strip, the rows and the gaps tighten first (t goes 0..1), the photo gives way last.
  // Small marks of the dish live at the top between the buttons, drawn with our own icons.
  const marks: { key: string; text: string; icon?: IconName; red?: boolean }[] = [
    ...mineA.map((a) => ({ key: a, text: ALLERGENS[a].label.toLowerCase(), icon: 'alert' as IconName, red: true })),
    ...(diet ? [{ key: 'diet', text: diet, icon: 'vegan' as IconName }] : []),
    ...(base?.cat ? [{ key: 'cat', text: base.cat.toLowerCase() }] : []),
  ].slice(0, 2);
  const [nameH, setNameH] = useState(31 * k);
  const author = authorOf(base, me.nick);
  const rowsN = 1 + (TOOLS[r.id]?.length || r.modes.length > 1 ? 1 : 0) + (r.warn.length > 0 ? 1 : 0);
  const mix = (a: number, b: number, t: number) => (a + (b - a) * t) * k;
  const need = (t: number) => 52 * k + nameH + mix(74, 62, t) + mix(46, 40, t) + mix(182, 138, t) + mix(18, 12, t) + rowsN * mix(58, 48, t) + mix(70, 64, t);
  const room = winH - insets.top - barBottom - 2;
  const left = room - need(0);
  const tight = left >= 150 * k ? 0 : Math.min(1, (150 * k - left) / (need(0) - need(1)));
  const wide = W - 32 * k;
  // The plate starts right under the marks (or near the top edge when there are none); the name sits close under it.
  const over = (marks.length ? 20 : 38) * k; // how far the plate climbs into the row of buttons
  const seen = Math.max(96 * k, room - need(tight)); // the height the photo takes in the page
  const ph = Math.min((seen + over) / 0.868, wide * 0.86 * (700 / 720));
  const S = mix(104, 68, tight), R = mix(58, 48, tight);
  const qtyOf = (x: SwipeRecipe['ing'][number]) => (typeof x.qty === 'string' ? x.qty : x.qty[mode] ?? x.qty.pan ?? Object.values(x.qty)[0] ?? '');
  const home = (x: SwipeRecipe['ing'][number]) => enoughAtHome(r.id, x.name, fridge);
  const onList = (x: SwipeRecipe['ing'][number]) => { const key = guessKey(x.name); return shop.some((y) => !y.done && (key ? y.key === key : y.name === x.name)); };
  const toBuy = r.ing.filter((x) => !home(x));
  const rest = toBuy.filter((x) => !onList(x)); // not at home and not on the list yet
  const missing = toBuy.length;
  const added = missing > 0 && rest.length === 0;
  const chosen = rest.filter((x) => sel.includes(x.name));
  const put = (xs: typeof rest) => {
    if (!xs.length) return;
    tick();
    const keys = xs.map((x) => guessKey(x.name)).filter((x): x is string => !!x);
    if (keys.length) addRecipeToShop(r.id, keys);
    xs.filter((x) => !guessKey(x.name)).forEach((x) => addShop(x.name));
    setSel([]);
    toast(xs.length === 1 ? 'Додано в список покупок' : `Додано в список покупок: ${xs.length}`);
  };
  // One block holds the rows, thin lines between them. A closed row already shows what is inside; its sign has its own colour.
  const row = (id: string, title: string, icon: IconName, count: string, inside: ReactNode, tint: string, peek?: ReactNode, first?: boolean) => (
    <View key={id} ref={(el) => { rowRefs.current[id] = el; }} style={{ borderTopWidth: first ? 0 : 1, borderTopColor: LINE }}>
      <Tap to={0.99} onPress={() => (tick(), setSec(sec === id ? null : id))} accessibilityRole="button" accessibilityState={{ expanded: sec === id }}
        style={{ height: R, flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
        <View style={{ width: 34 * k, height: 34 * k, borderRadius: 100, backgroundColor: `${tint}26`, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={19 * k} color={tint} />
        </View>
        <Text style={{ fontFamily: body700, fontSize: 14 * k, color: FG }}>{title}</Text>
        {!!count && <Text style={{ fontFamily: body400, fontSize: 12.5 * k, color: tint === STEEL ? HOME : tint }}>{count}</Text>}
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end', minWidth: 0 }}>{sec === id ? null : peek}</View>
        <Text style={{ fontFamily: body400, fontSize: 18 * k, lineHeight: 20 * k, color: MUTED, width: 16 * k, textAlign: 'center' }}>{sec === id ? '−' : '+'}</Text>
      </Tap>
      <Collapse open={sec === id}>
        <View style={{ paddingBottom: 12 * k }}>{inside}</View>
      </Collapse>
    </View>
  );
  const panels = (b: Bodies) => (
    <>
    <View style={{ marginTop: mix(18, 12, tight), borderRadius: 22 * k, backgroundColor: CARD, paddingHorizontal: 12 * k, overflow: 'hidden' }}>
      {row('need', 'Що треба', 'cart', atHome > 0 ? `${atHome} з ${total} вдома` : `${total}`, <>
          <>
            {kind === 'swap' && (
              <View style={{ gap: 8 * k, marginBottom: 6 * k }}>
                <Tap onPress={() => (tick(), setVegan(!wantVegan))} role="switch" aria-checked={vegan} accessibilityLabel="Веганська версія рецепта"
                  style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6 * k, height: 36 * k, paddingHorizontal: 12 * k, borderRadius: 100, backgroundColor: vegan ? FG : '#3A3A3C' }}>
                  <Icon name="vegan" size={16 * k} color={vegan ? INK : FG} />
                  <Text style={{ fontFamily: body400, fontSize: 12.5 * k, color: vegan ? INK : FG }}>Веганська версія</Text>
                </Tap>
                {vegan && base && veganNotes(base).map(([a, b]) => (
                  <View key={a}>
                    <Text style={[body, { color: FG, fontFamily: body700 }]}>{a}</Text>
                    <Text style={[body, { fontSize: 12 * k, lineHeight: 16.5 * k }]}>{b}</Text>
                  </View>
                ))}
              </View>
            )}
            {/* One grid. What is at home is lit; what is missing is grey until it is touched or added. */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 * k, paddingTop: 8 * k }}>
              {[...r.ing.filter(home), ...toBuy].map((x, i) => {
                const st: PState = home(x) ? 'home' : onList(x) ? 'listed' : sel.includes(x.name) ? 'picked' : 'none';
                return <Product key={x.name} name={x.name} qty={qtyOf(x)} state={st} i={i} size={52 * k}
                  onPress={st === 'picked' || st === 'none' ? () => (tick(), setSel(st === 'picked' ? sel.filter((n) => n !== x.name) : [...sel, x.name])) : undefined} />;
              })}
            </View>
            {missing === 0 ? (
              <Text style={{ fontFamily: body700, fontSize: 12.5 * k, color: HOME, textAlign: 'center', marginTop: 14 * k }}>Усе є вдома, можна готувати</Text>
            ) : added ? (
              <Tap onPress={() => router.navigate('/process')} accessibilityRole="button"
                style={({ pressed }) => ({ marginTop: 16 * k, height: 44 * k, borderRadius: 100, backgroundColor: '#3A3A3C', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 * k, opacity: pressed ? 0.8 : 1 })}>
                <Icon name="cart" size={18 * k} color={FG} />
                <Text style={{ fontFamily: body700, fontSize: 13.5 * k, color: FG }}>Відкрити список покупок</Text>
              </Tap>
            ) : (
              <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 16 * k }}>
                <Tap onPress={() => (tick(), setSel(chosen.length === rest.length ? [] : rest.map((x) => x.name)))} accessibilityRole="button"
                  style={({ pressed }) => ({ flex: 1, height: 44 * k, borderRadius: 100, backgroundColor: '#3A3A3C', alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}>
                  <Text numberOfLines={1} style={{ fontFamily: body400, fontSize: 13 * k, color: FG }}>{chosen.length === rest.length ? 'Зняти вибір' : 'Вибрати все'}</Text>
                </Tap>
                <Tap onPress={() => put(chosen)} disabled={!chosen.length} accessibilityRole="button" accessibilityState={{ disabled: !chosen.length }}
                  style={({ pressed }) => ({ flex: 1.25, height: 44 * k, borderRadius: 100, backgroundColor: chosen.length ? FG : '#3A3A3C', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 * k, opacity: pressed ? 0.8 : 1 })}>
                  <Icon name="cart" size={18 * k} color={chosen.length ? INK : '#8e8e8c'} />
                  <Text numberOfLines={1} style={{ fontFamily: body700, fontSize: 13.5 * k, color: chosen.length ? INK : '#8e8e8c' }}>{chosen.length ? `Додати · ${chosen.length}` : 'Додати'}</Text>
                </Tap>
              </View>
            )}
          </>
      </>, HOME, (
        <View style={{ flexDirection: 'row', gap: 4 * k, marginRight: 6 * k }}>
          {r.ing.slice(0, atHome > 0 ? 2 : 3).map((x) => <ProductTile key={x.name} size={30 * k} name={x.name} />)}
        </View>
      ), true)}
      {b.tools && row('tools', 'Обладнання', 'pot', r.modes.length > 1 ? 'на вибір' : '', b.tools, STEEL, (
        <Text numberOfLines={1} style={{ fontFamily: body400, fontSize: 12.5 * k, color: MUTED, marginRight: 6 * k, flexShrink: 1 }}>{r.modes.length > 1 ? m.label.toLowerCase() : (TOOLS[r.id] ?? []).slice(0, 2).join(', ').toLowerCase()}</Text>
      ))}
      {b.warn && row('warn', 'Що може піти не так', 'bulb', '', b.warn, WARN, (
        <Text numberOfLines={1} style={{ fontFamily: body400, fontSize: 12.5 * k, color: MUTED, marginRight: 6 * k, flexShrink: 1 }}>{`${r.warn.length}`}</Text>
      ))}
    </View>
    </>
  );

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <ScrollView ref={pageRef} onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }} scrollEventThrottle={16} contentContainerStyle={{ paddingTop: insets.top + 8 * k, paddingHorizontal: 16 * k, paddingBottom: barBottom + mix(70, 64, tight) }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 2 }}>
          <Tap onPress={back} accessibilityLabel="До списку рецептів" hitSlop={8}
            style={{ width: 44 * k, height: 44 * k, borderRadius: 100, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: body700, fontSize: 19.4 * k, color: FG, marginTop: -3 * k }}>‹</Text>
          </Tap>
          <View style={{ flex: 1, minWidth: 0, alignSelf: 'flex-start', flexDirection: 'row', justifyContent: 'center', gap: 4 * k, paddingHorizontal: 6 * k }}>
            {marks.map((x) => (
              <View key={x.key} style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4 * k, height: 20 * k, paddingHorizontal: 8 * k, borderRadius: 100, backgroundColor: x.red ? '#E5484D' : CARD }}>
                {x.icon && <Icon name={x.icon} size={12 * k} color={x.red ? '#FFFFFF' : MUTED} />}
                <Text numberOfLines={1} style={{ fontFamily: body400, fontSize: 12 * k, lineHeight: 15 * k, color: x.red ? '#FFFFFF' : MUTED, flexShrink: 1 }}>{x.text}</Text>
              </View>
            ))}
          </View>
          {/* Top right, only the heart: products go to the shopping list from «Що треба» (Петя, 2026-12-20). */}
          <View style={{ flexDirection: 'row', gap: 8 * k }}>
            {/* The heart carries the number of people who keep this dish, once the server has answered. */}
            <View style={{ minWidth: 44 * k, height: 44 * k, borderRadius: 100, backgroundColor: CARD, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingRight: likes ? 12 * k : 0 }}>
              <Like id={r.id} size={21.6} color={FG} />
              {!!likes && <Text style={{ fontFamily: body700, fontSize: 13 * k, color: FG, marginLeft: -3 * k }}>{likes > 999 ? `${(likes / 1000).toFixed(1)} тис.` : likes}</Text>}
            </View>
          </View>
        </View>

        {/* The dish settles in first, the facts follow a beat later. */}
        <Enter on={r.id} y={14}>
          {/* The whole plate must be seen: plates take up to 0.9 of the photo's width in height, so the frame is almost square
              and centred on the plate. The empty top of the photo slides under the buttons. */}
          <View style={{ marginTop: -0.047 * ph - over, marginBottom: -0.085 * ph, width: ph * (720 / 700), alignSelf: 'center' }} pointerEvents="none">
            {/* No light behind the photo: the photo is not see-through, and a glow around it shows its rectangle (Петя, 2026-12-20). */}
            <Image source={r.hero} contentFit="cover" contentPosition="center" style={{ width: '100%', aspectRatio: 720 / 700 }} transition={200} />
          </View>
        </Enter>
        <Enter on={r.id} delay={110}>

        {/* The name sits under the dish, centred, in one line or two even ones. Its height is measured: the photo makes room for a second line. */}
        <View onLayout={(e) => { const h = e.nativeEvent.layout.height; if (Math.abs(h - nameH) > 1) setNameH(h); }}>
          <Text balance numberOfLines={2} style={{ fontFamily: display, fontSize: 22 * k, lineHeight: 27 * k, color: FG, textAlign: 'center', paddingTop: 4 * k, paddingHorizontal: 8 * k }}>{r.name}</Text>
        </View>

        {/* Three facts to decide by, as three tiles with their signs (Петя likes these): how long, for how many, how much. */}
        <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: mix(14, 10, tight) }}>
          {([
            [String(m.time), 'час', 'clock'],
            [r.portion.replace(/\s*порц.*$/i, ''), /^1\s*порц/i.test(r.portion) ? 'порція' : 'порції', 'people'],
            [dishCost(r.id) > 0 ? `≈${Math.round(dishCost(r.id) / 5) * 5} ₴` : r.price, 'за все', 'cart'],
          ] as const).map(([v, l, icon]) => (
            <View key={l} style={{ flex: 1, height: mix(60, 52, tight), borderRadius: 18 * k, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', gap: 2 * k }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k }}>
                <Icon name={icon} size={17 * k} color={MUTED} />
                <Text numberOfLines={1} style={{ fontFamily: body700, fontSize: (v.length > 8 ? 12.5 : 15) * k, color: FG }}>{v}</Text>
              </View>
              <Text style={{ fontFamily: body400, fontSize: 12 * k, color: MUTED }}>{l}</Text>
            </View>
          ))}
        </View>

        {/* Who wrote the recipe: their picture and name lead to their page with all their recipes. */}
        <Tap onPress={() => router.push(`/author/${author.id}` as any)} accessibilityRole="button" accessibilityLabel={`Автор: ${author.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k, height: mix(32, 30, tight), marginTop: mix(14, 10, tight) }}>
          <AuthorDot id={author.id} size={mix(28, 26, tight)} />
          <Text style={{ flex: 1, fontFamily: body700, fontSize: 13 * k, lineHeight: 17 * k, color: FG }}>{author.name}</Text>
          <Text style={{ fontFamily: body400, fontSize: 16 * k, color: MUTED }}>›</Text>
        </Tap>

        {/* The whole cooking at a glance: every step as its photo, in order. Any of them starts cooking. */}
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 * k, marginTop: mix(18, 12, tight), marginBottom: mix(8, 6, tight), height: 17 * k }}>
          <Text style={{ fontFamily: body700, fontSize: 14 * k, lineHeight: 17 * k, color: FG }}>Як готувати</Text>
          <Text style={{ fontFamily: body400, fontSize: 12.5 * k, color: MUTED }}>{steps.length} {steps.length < 5 ? 'кроки' : 'кроків'}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 * k }} contentContainerStyle={{ paddingHorizontal: 16 * k, gap: 8 * k }}>
          {steps.map((x, i) => (
            <Tap key={i} to={0.97} onPress={cook} accessibilityRole="button" accessibilityLabel={`Крок ${i + 1}: ${x.t}`} style={{ width: S }}>
              <View style={{ width: S, height: S, borderRadius: 16 * k, overflow: 'hidden', backgroundColor: CARD }}>
                {r.frames[x.f] && <Image source={r.frames[x.f].src} contentFit="cover" style={{ width: '100%', height: '100%' }} />}
                <View style={{ position: 'absolute', left: 6 * k, top: 6 * k, minWidth: 22 * k, height: 22 * k, borderRadius: 100, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: body700, fontSize: 12 * k, color: FG }}>{i + 1}</Text>
                </View>
              </View>
              <Text numberOfLines={2} style={{ fontFamily: body400, fontSize: 12 * k, lineHeight: 15 * k, height: 30 * k, color: '#d6d6d4', marginTop: 5 * k }}>{x.t}</Text>
            </Tap>
          ))}
        </ScrollView>
        {/* Everything else is folded: the whole page fits on one screen, a plus opens a list and closes it again. */}
        {/* What you need, the equipment, what can go wrong, allergens. */}
        {panels({
          tools: TOOLS[r.id]?.length || r.modes.length > 1 ? <>
            {/* What you cook with is chosen here, beside the equipment it changes. */}
            {r.modes.length > 1 && (
        <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 16 * k, backgroundColor: '#3A3A3C', padding: 4 * k, marginBottom: 6 * k }}>
          {r.modes.map((x, i) => {
            const on = x.key === mode;
            return (
              <Fragment key={x.key}>
                {i > 0 && <Text style={{ fontFamily: body400, fontSize: 22.9 * k, color: MUTED, marginHorizontal: 4 * k }}>/</Text>}
                <Tap onPress={() => (tick(), setMode(x.key))} accessibilityRole="button" accessibilityState={{ selected: on }}
                  style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 * k, paddingVertical: 8 * k, paddingHorizontal: 8 * k, borderRadius: 12 * k }}>
                  <Fill on={on} color={FG} radius={12 * k} />
                  {(x.uses ?? [x.key]).map((u, j) => (
                    <Fragment key={u}>
                      {j > 0 && <Text style={{ fontFamily: body400, fontSize: 19.4 * k, color: on ? INK : MUTED }}>/</Text>}
                      <EquipIcon kind={u} fill={on ? INK : MUTED} face={on ? FG : '#3A3A3C'} size={30 * k} />
                    </Fragment>
                  ))}
                  <Text style={{ fontFamily: body700, fontSize: 12.3 * k, color: on ? INK : MUTED }}>{x.label}</Text>
                </Tap>
              </Fragment>
            );
          })}
        </View>
            )}
            {(TOOLS[r.id] ?? []).map((x) => (
              <View key={x} style={{ paddingVertical: 9 * k, borderBottomWidth: 1, borderBottomColor: LINE }}>
                <Text style={[body, { color: FG }]}>{x}</Text>
              </View>
            ))}
          </> : null,
          warn: r.warn.length > 0 ? (
            // Opened, the cards fly in from the right one after another and are moved sideways with a finger.
            <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={W * 0.66 + 8 * k} decelerationRate="fast"
              style={{ marginHorizontal: -12 * k }} contentContainerStyle={{ paddingHorizontal: 12 * k, gap: 8 * k }}>
              {r.warn.map(([q, a], i) => (
                <Fly key={q} on={sec === 'warn'} i={i}>
                  <Tap to={0.99} onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button" accessibilityState={{ expanded: open === i }}
                    style={{ width: r.warn.length > 1 ? W * 0.66 : W - 56 * k, borderRadius: 18 * k, backgroundColor: 'rgba(245,181,68,0.11)', padding: 12 * k }}>
                    <Text style={{ fontFamily: body400, fontSize: 12 * k, color: WARN, marginBottom: 5 * k }}>{`${i + 1} з ${r.warn.length}`}</Text>
                    <Text style={{ fontFamily: body700, fontSize: 13 * k, lineHeight: 17.5 * k, color: FG }}>{q}</Text>
                    <Text numberOfLines={open === i ? undefined : 4} style={{ fontFamily: body400, fontSize: 12.5 * k, lineHeight: 17.5 * k, color: '#d2d2d0', marginTop: 4 * k }}>{a}</Text>
                  </Tap>
                </Fly>
              ))}
            </ScrollView>
          ) : null,
        })}

        </Enter>

      </ScrollView>
      {/* Always in reach: start cooking, or put what is missing on the shopping list. */}
      <LinearGradient pointerEvents="none" colors={['rgba(34,34,34,0)', BG]} style={{ position: 'absolute', left: 0, right: 0, bottom: barBottom + 54 * k, height: 40 * k }} />
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: barBottom + 54 * k, backgroundColor: BG }} />
      <View style={{ position: 'absolute', left: 16 * k, right: 16 * k, bottom: barBottom, flexDirection: 'row', gap: 8 * k }}>
        {/* One wide button, centred. */}
        <Tap onPress={cook} accessibilityLabel="Готувати"
          style={({ pressed }) => ({ flex: 1, height: 54 * k, borderRadius: 100, backgroundColor: cookGreen, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.85 : 1 })}>
          <Text style={{ fontFamily: body700, fontSize: 16 * k, color: '#FFFFFF' }}>Готувати</Text>
        </Tap>
      </View>

    </View>
  );
}
