import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { TOOLS } from '../../data/tools';
import { router } from 'expo-router';
import { useEffect, useMemo, useState, Fragment, ReactNode } from 'react';
import { Animated, ScrollView, View } from 'react-native';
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
import { enoughAtHome, fmtQty } from '../../data/pantry';
import { AddIngredient } from './AddIngredient';
import { Collapse, Enter, Fill, ND, Tap, tick, toast } from '../motion';
import { Like } from '../Like';
import { byId } from '../../data';
import { ALLERGENS, allergensOf } from '../../data/labels';
import { adviceFor } from '../../data/advice';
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

// The small badge on a product to buy: a plus that, one product after another, drops into the basket as a tick.
function Drop({ on, i, size }: { on: boolean; i: number; size: number }) {
  const [v] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    Animated.sequence([Animated.delay(on ? i * 70 : 0), Animated.spring(v, { toValue: on ? 1 : 0, useNativeDriver: ND, stiffness: 260, damping: 12, mass: 0.7 })]).start();
  }, [on, i, v]);
  const base = { position: 'absolute' as const, right: -5, bottom: -4, width: size, height: size, borderRadius: 100, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <>
      <Animated.View style={[base, { backgroundColor: '#5a5a5c', opacity: v.interpolate({ inputRange: [0, 0.4], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
        <Text style={{ fontFamily: body700, fontSize: size * 0.68, lineHeight: size * 0.9, color: FG }}>+</Text>
      </Animated.View>
      <Animated.View style={[base, { backgroundColor: FG, opacity: v.interpolate({ inputRange: [0, 0.3], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }] }]}>
        <Icon name="check" size={size * 0.6} color={INK} soft={0} />
      </Animated.View>
    </>
  );
}

export function SwipeCard({ r: raw }: { r: SwipeRecipe }) {
  const k = useScale();
  const { extras, setExtras, profile, fridge, addRecipeToShop } = useStore();
  const base = byId(raw.id);
  // A vegan sees the vegan version right away; anyone else can switch it on.
  const kind = base ? veganKind(base) : null;
  const [wantVegan, setVegan] = useState(profile.diets.includes('vegan'));
  const vegan = wantVegan && kind === 'swap';
  const r = useMemo(() => (vegan ? veganize(raw) : raw), [raw, vegan]);
  const insets = useSafeAreaInsets();
  const [picked, setMode] = useState<Equip>(r.modes[0].key);
  const [open, setOpen] = useState<number | null>(null); // all closed on entry (Петя, 2026-12-05)
  const [adding, setAdding] = useState(false);
  const [asked, setAsked] = useState<string | null>(null);
  const [listed, setListed] = useState<string | null>(null); // recipe whose products were just put on the list
  const allergens = (base ? allergensOf(base) : []).filter((a) => !vegan || (a !== 'milk' && a !== 'egg'));
  const diet = kind === 'vegan' || vegan ? '🌱 Веганське' : base && isVeg(base) ? '🥦 Вегетаріанське' : '';
  const mine = extras[r.id] ?? [];
  // The screen can be reused for another recipe; fall back to its first way of cooking.
  const m = r.modes.find((x) => x.key === picked) ?? r.modes[0];
  const mode = m.key;
  const steps = useMemo(() => swipeSteps(r, mode), [r, mode]);
  const atHome = r.ing.filter((x) => enoughAtHome(r.id, x.name, fridge)).length;
  const cook = () => router.push({ pathname: '/cook/[id]', params: { id: r.id, mode, ...(vegan ? { vegan: '1' } : {}) } });
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/'));
  const body = { fontFamily: body400, fontSize: 13.2 * k, lineHeight: 18.5 * k, color: '#d6d6d4' };
  const [sec, setSec] = useState<string | null>(null);
  const [full, setFull] = useState(false); // the products as a detailed list instead of pictures
  // The recipe page has no tab bar: the button sits at the bottom of the screen.
  const barBottom = Math.max(insets.bottom, 16 * k);
  const myAllergen = allergens.some((a) => !!ALLERGENS[a].profile && profile.allergies.includes(ALLERGENS[a].profile!));
  const total = r.ing.length + mine.length;
  type Bodies = { need: ReactNode; tools: ReactNode; warn: ReactNode; allergens: ReactNode };
  const qtyOf = (x: SwipeRecipe['ing'][number]) => (typeof x.qty === 'string' ? x.qty : x.qty[mode] ?? x.qty.pan ?? Object.values(x.qty)[0] ?? '');
  const missing = r.ing.filter((x) => !enoughAtHome(r.id, x.name, fridge)).length;
  const added = listed === r.id;
  const toList = () => (added ? router.navigate('/process') : (tick(), addRecipeToShop(r.id), setListed(r.id), toast('Продукти додано в список покупок')));
  // One calm row per thing; it opens on a tap. A small sign on the left tells the rows apart.
  const row = (id: string, title: string, icon: IconName, count: string, inside: ReactNode, tint?: string, peek?: ReactNode) => (
    <View key={id} style={{ borderRadius: 18 * k, backgroundColor: CARD, paddingHorizontal: 12 * k }}>
      <Tap to={0.99} onPress={() => (tick(), setSec(sec === id ? null : id))} accessibilityRole="button" accessibilityState={{ expanded: sec === id }}
        style={{ height: 56 * k, flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
        <View style={{ width: 32 * k, height: 32 * k, borderRadius: 100, backgroundColor: '#3A3A3C', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={19 * k} color={tint ?? FG} />
        </View>
        <Text style={{ fontFamily: body700, fontSize: 14 * k, color: FG }}>{title}</Text>
        <Text style={{ fontFamily: body400, fontSize: 12.5 * k, color: tint ?? MUTED }}>{count}</Text>
        <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'flex-end' }}>{sec === id ? null : peek}</View>
        <Text style={{ fontFamily: body400, fontSize: 18 * k, lineHeight: 20 * k, color: MUTED, width: 16 * k, textAlign: 'center' }}>{sec === id ? '−' : '+'}</Text>
      </Tap>
      <Collapse open={sec === id}>
        <View style={{ paddingBottom: 12 * k }}>{inside}</View>
      </Collapse>
    </View>
  );
  const panels = (b: Bodies) => (
    <View style={{ marginTop: 18 * k, gap: 8 * k }}>
      {row('need', 'Що треба', 'cart', atHome > 0 ? `${atHome} з ${total} вдома` : `${total}`, <>
        {full ? b.need : (
          <>
            {/* Two shelves: what already stands at home, and what goes into the basket. */}
            {atHome > 0 && (
              <View style={{ borderRadius: 16 * k, backgroundColor: 'rgba(74,222,128,0.10)', padding: 12 * k, marginTop: 2 * k }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k, marginBottom: 10 * k }}>
                  <Icon name="home" size={16 * k} color={HOME} />
                  <Text style={{ fontFamily: body700, fontSize: 12.5 * k, color: HOME }}>{missing ? `Вже є вдома · ${atHome}` : 'Усе є вдома, можна готувати'}</Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 * k }}>
                  {r.ing.filter((x) => enoughAtHome(r.id, x.name, fridge)).map((x) => (
                    <View key={x.name} style={{ width: '33.33%', alignItems: 'center' }}>
                      <View>
                        <ProductTile size={52 * k} name={x.name} />
                        <View style={{ position: 'absolute', right: -5 * k, bottom: -4 * k, width: 19 * k, height: 19 * k, borderRadius: 100, backgroundColor: HOME, borderWidth: 2, borderColor: '#283a2f', alignItems: 'center', justifyContent: 'center' }}>
                          <Icon name="check" size={11 * k} color={INK} soft={0} />
                        </View>
                      </View>
                      <Text numberOfLines={2} style={{ fontFamily: body400, fontSize: 12 * k, lineHeight: 15 * k, color: '#d9f5e3', marginTop: 5 * k, width: '94%', textAlign: 'center' }}>{x.name.toLowerCase()}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}
            {missing > 0 && (
              <View style={{ borderRadius: 16 * k, backgroundColor: '#343436', padding: 12 * k, marginTop: 8 * k }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k, marginBottom: 10 * k }}>
                  <Icon name="cart" size={16 * k} color={FG} />
                  <Text style={{ fontFamily: body700, fontSize: 12.5 * k, color: FG }}>{added ? `У кошику · ${missing}` : `Докупити · ${missing}`}</Text>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 * k }}>
                  {r.ing.filter((x) => !enoughAtHome(r.id, x.name, fridge)).map((x, i) => (
                    <View key={x.name} style={{ width: '33.33%', alignItems: 'center' }}>
                      <View>
                        <ProductTile size={52 * k} name={x.name} />
                        <Drop on={added} i={i} size={19 * k} />
                      </View>
                      <Text numberOfLines={2} style={{ fontFamily: body400, fontSize: 12 * k, lineHeight: 15 * k, height: 30 * k, color: '#e4e4e2', marginTop: 5 * k, width: '94%', textAlign: 'center' }}>{x.name.toLowerCase()}</Text>
                      <Text numberOfLines={1} style={{ fontFamily: body400, fontSize: 12 * k, lineHeight: 15 * k, color: MUTED, width: '94%', textAlign: 'center' }}>{qtyOf(x)}</Text>
                    </View>
                  ))}
                </View>
                <Tap onPress={toList} accessibilityRole="button" accessibilityLabel={added ? 'Додано. Відкрити список покупок' : 'Додати в список покупок те, чого бракує'}
                  style={({ pressed }) => ({ marginTop: 14 * k, height: 44 * k, borderRadius: 100, backgroundColor: added ? 'transparent' : FG, borderWidth: added ? 1 : 0, borderColor: '#5a5a5c', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 * k, opacity: pressed ? 0.8 : 1 })}>
                  <Icon name={added ? 'check' : 'cart'} size={18 * k} color={added ? FG : INK} />
                  <Text style={{ fontFamily: body700, fontSize: 13.5 * k, color: added ? FG : INK }}>{added ? 'Відкрити список покупок' : 'Усе в кошик'}</Text>
                </Tap>
              </View>
            )}
          </>
        )}
        <Tap onPress={() => setFull(!full)} accessibilityRole="button" hitSlop={8} style={{ alignSelf: 'center', marginTop: 12 * k }}>
          <Text style={{ fontFamily: body400, fontSize: 12.5 * k, color: MUTED }}>{full ? 'показати картинками' : 'списком: який брати, чим замінити і свій продукт'}</Text>
        </Tap>
      </>, atHome > 0 ? HOME : undefined, (
        <View style={{ flexDirection: 'row', gap: 4 * k, marginRight: 6 * k }}>
          {r.ing.slice(0, atHome > 0 ? 2 : 3).map((x) => <ProductTile key={x.name} size={30 * k} name={x.name} />)}
        </View>
      ))}
      {b.tools && row('tools', 'Обладнання', 'pot', `${TOOLS[r.id].length}`, b.tools)}
      {b.warn && row('warn', 'Що може піти не так', 'bulb', `${r.warn.length}`, b.warn)}
      {b.allergens && row('allergens', 'Алергени', 'alert', `${allergens.length}`, b.allergens, myAllergen ? '#E5484D' : undefined)}
    </View>
  );
  const label = { fontFamily: body700, fontSize: 9.7 * k, letterSpacing: 1.2 * k, color: MUTED, marginTop: 18 * k, marginBottom: 6 * k };

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8 * k, paddingHorizontal: 16 * k, paddingBottom: barBottom + 96 * k }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 2 }}>
          <Tap onPress={back} accessibilityLabel="До списку рецептів" hitSlop={8}
            style={{ width: 44 * k, height: 44 * k, borderRadius: 100, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: body700, fontSize: 19.4 * k, color: FG, marginTop: -3 * k }}>‹</Text>
          </Tap>
          {/* Top right, the two things to keep a dish for later: onto the shopping list, into the saved ones. */}
          <View style={{ flexDirection: 'row', gap: 8 * k }}>
          <Tap onPress={toList}
            accessibilityRole="button" accessibilityLabel={listed === r.id ? 'Додано. Відкрити список покупок' : 'Додати продукти в список покупок'}
            style={({ pressed }) => ({ width: 44 * k, height: 44 * k, borderRadius: 100, backgroundColor: listed === r.id ? FG : CARD, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}>
            <Icon name={listed === r.id ? 'check' : 'cart'} size={21 * k} color={listed === r.id ? INK : FG} />
          </Tap>
            <View style={{ width: 44 * k, height: 44 * k, borderRadius: 100, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center' }}>
              <Like id={r.id} size={21.6} color={FG} />
            </View>
          </View>
        </View>

        {/* The dish settles in first, the facts follow a beat later. */}
        <Enter on={r.id} y={14}>
          <View style={{ marginTop: -30 * k, width: '74%', alignSelf: 'center' }} pointerEvents="none">
            {/* A soft warm light under the plate, as if a lamp hangs over the table. */}
            <View style={{ position: 'absolute', left: '22%', right: '22%', top: '26%', bottom: '30%', borderRadius: 999, boxShadow: `0px 0px ${90 * k}px ${46 * k}px rgba(255,214,160,0.10)` }} />
            <Image source={r.hero} contentFit="cover" contentPosition={{ top: '45%' }} style={{ width: '100%', aspectRatio: 720 / 600 }} transition={200} />
            {/* The photo is cropped at the bottom: melt that cut into the page so the plate has no hard edge (Петя: bottom only). */}
            <LinearGradient pointerEvents="none" colors={['rgba(34,34,34,0)', 'rgba(34,34,34,0.75)', BG]} locations={[0, 0.65, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: -1, height: '24%' }} />
          </View>
        </Enter>
        <Enter on={r.id} delay={110}>

        {/* The name sits under the dish, centred, in one line or two even ones. */}
        <Text balance numberOfLines={2} style={{ fontFamily: display, fontSize: 22 * k, lineHeight: 27 * k, color: FG, textAlign: 'center', marginTop: 4 * k, paddingHorizontal: 8 * k }}>{r.name}</Text>

        {/* Three facts to decide by, as three tiles with their signs (Петя likes these): how long, for how many, how much. */}
        <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 14 * k }}>
          {([
            [String(m.time), 'час', 'clock'],
            [r.portion.replace(/\s*порц.*$/i, ''), /^1\s*порц/i.test(r.portion) ? 'порція' : 'порції', 'people'],
            [dishCost(r.id) > 0 ? `≈${Math.round(dishCost(r.id) / 5) * 5} ₴` : r.price, 'за все', 'cart'],
          ] as const).map(([v, l, icon]) => (
            <View key={l} style={{ flex: 1, height: 60 * k, borderRadius: 18 * k, backgroundColor: CARD, alignItems: 'center', justifyContent: 'center', gap: 2 * k }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k }}>
                <Icon name={icon} size={17 * k} color={MUTED} />
                <Text numberOfLines={1} style={{ fontFamily: body700, fontSize: 15 * k, color: FG }}>{v}</Text>
              </View>
              <Text style={{ fontFamily: body400, fontSize: 12 * k, color: MUTED }}>{l}</Text>
            </View>
          ))}
        </View>

        {/* The whole cooking at a glance: every step as its photo, in order. Any of them starts cooking. */}
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 * k, marginTop: 18 * k, marginBottom: 8 * k }}>
          <Text style={{ fontFamily: body700, fontSize: 14 * k, color: FG }}>Як готувати</Text>
          <Text style={{ fontFamily: body400, fontSize: 12.5 * k, color: MUTED }}>{steps.length} {steps.length < 5 ? 'кроки' : 'кроків'}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 * k }} contentContainerStyle={{ paddingHorizontal: 16 * k, gap: 8 * k }}>
          {steps.map((x, i) => (
            <Tap key={i} to={0.97} onPress={cook} accessibilityRole="button" accessibilityLabel={`Крок ${i + 1}: ${x.t}`} style={{ width: 104 * k }}>
              <View style={{ width: 104 * k, height: 104 * k, borderRadius: 16 * k, overflow: 'hidden', backgroundColor: CARD }}>
                {r.frames[x.f] && <Image source={r.frames[x.f].src} contentFit="cover" style={{ width: '100%', height: '100%' }} />}
                <View style={{ position: 'absolute', left: 6 * k, top: 6 * k, minWidth: 22 * k, height: 22 * k, borderRadius: 100, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ fontFamily: body700, fontSize: 12 * k, color: FG }}>{i + 1}</Text>
                </View>
              </View>
              <Text numberOfLines={2} style={{ fontFamily: body400, fontSize: 12 * k, lineHeight: 15 * k, color: '#d6d6d4', marginTop: 5 * k }}>{x.t}</Text>
            </Tap>
          ))}
        </ScrollView>
        {!!diet && (
          <View style={{ marginTop: 12 * k, gap: 8 * k }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k, flexWrap: 'wrap' }}>
              <View style={{ paddingVertical: 5 * k, paddingHorizontal: 10 * k, borderRadius: 100, borderWidth: 1, borderColor: LINE }}>
                <Text style={{ fontFamily: body700, fontSize: 12 * k, color: FG }}>{diet}</Text>
              </View>
              {kind === 'swap' && (
                <Tap onPress={() => setVegan(!wantVegan)} role="switch" aria-checked={vegan} accessibilityLabel="Веганська версія рецепта"
                  style={{ paddingVertical: 5 * k, paddingHorizontal: 10 * k, borderRadius: 100, borderWidth: 1, borderColor: vegan ? FG : LINE, backgroundColor: vegan ? FG : 'transparent' }}>
                  <Text style={{ fontFamily: body700, fontSize: 12 * k, color: vegan ? INK : FG }}>{vegan ? 'Веганська версія ✓' : '🌱 Веганська версія'}</Text>
                </Tap>
              )}
            </View>
            {vegan && base && (
              <View style={{ borderRadius: 14 * k, borderWidth: 1, borderColor: LINE, padding: 10 * k, gap: 8 * k }}>
                <Text style={{ fontFamily: body700, fontSize: 9.7 * k, letterSpacing: 1.2 * k, color: MUTED }}>ЩО ЗАМІНЕНО</Text>
                {veganNotes(base).map(([a, b]) => (
                  <View key={a}>
                    <Text style={[body, { color: FG, fontFamily: body700 }]}>{a}</Text>
                    <Text style={[body, { fontSize: 12 * k, lineHeight: 16.5 * k }]}>{b}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}

        {r.modes.length > 1 && <>
        <Text style={label}>ЧИМ ГОТУЄШ</Text>
        {/* All ways of cooking in one strip, split by a slash: tap one to see its steps. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 16 * k, backgroundColor: CARD, padding: 4 * k }}>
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
                      <EquipIcon kind={u} fill={on ? INK : MUTED} face={on ? FG : '#2a2a2b'} size={30 * k} />
                    </Fragment>
                  ))}
                  <Text style={{ fontFamily: body700, fontSize: 12.3 * k, color: on ? INK : MUTED }}>{x.label}</Text>
                </Tap>
              </Fragment>
            );
          })}
        </View>
        </>}

        {/* Everything else is folded: the whole page fits on one screen, a plus opens a list and closes it again. */}
        {/* What you need, the equipment, what can go wrong, allergens. */}
        {panels({
          need: <>
        {/* Tap a product: which kind the recipe means, what can replace it and what changes then. */}
        {r.ing.map((x) => {
          // A swapped product has its own note above; the dairy advice would no longer be about it.
          const a = vegan && !raw.ing.some((y) => y.name === x.name) ? undefined : adviceFor(r.id, x.name);
          const on = asked === x.name;
          // Already in the fridge in the amount needed: the name and amount turn green.
          const home = enoughAtHome(r.id, x.name, fridge);
          const row = (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 * k }}>
              <ProductTile size={40 * k} name={x.name} />
              <View style={{ flex: 1 }}>
                <Text style={[body, { color: home ? HOME : FG }]}>{x.name}</Text>
                {home ? <Text style={{ fontFamily: body400, fontSize: 12 * k, lineHeight: 13 * k, color: HOME }}>є в холодильнику</Text> : null}
                {a ? <Text style={{ fontFamily: body400, fontSize: 12 * k, lineHeight: 13 * k, color: MUTED }}>{a.swaps?.length ? 'який брати, чим замінити' : 'який брати'} {on ? '−' : '+'}</Text> : null}
              </View>
              <Text style={[body, { color: home ? HOME : MUTED, textAlign: 'right', maxWidth: '50%' }]}>{typeof x.qty === 'string' ? x.qty : x.qty[mode] ?? x.qty.pan ?? Object.values(x.qty)[0]}</Text>
            </View>
          );
          if (!a) return <View key={x.name} style={{ paddingVertical: 7 * k, borderBottomWidth: 1, borderBottomColor: LINE }}>{row}</View>;
          return (
            <Tap key={x.name} to={0.99} onPress={() => (tick(), setAsked(on ? null : x.name))} accessibilityRole="button" accessibilityState={{ expanded: on }}
              accessibilityLabel={`${x.name}: який брати і чим замінити`} style={{ paddingVertical: 7 * k, borderBottomWidth: 1, borderBottomColor: LINE }}>
              {row}
              <Collapse open={on}>
                <View style={{ marginTop: 8 * k, marginBottom: 2 * k, borderRadius: 12 * k, backgroundColor: '#2c2c2e', padding: 10 * k, gap: 8 * k }}>
                  {a.pick ? (
                    <View>
                      <Text style={{ fontFamily: body700, fontSize: 9.2 * k, letterSpacing: 1.1 * k, color: MUTED, marginBottom: 2 * k }}>ЯКИЙ БРАТИ</Text>
                      <Text style={[body, { color: '#e4e4e2' }]}>{a.pick}</Text>
                    </View>
                  ) : null}
                  {a.swaps?.length ? (
                    <View style={{ gap: 6 * k }}>
                      <Text style={{ fontFamily: body700, fontSize: 9.2 * k, letterSpacing: 1.1 * k, color: MUTED }}>{a.pick ? 'ЯКЩО В ТЕБЕ ІНШЕ' : 'ЧИМ ЗАМІНИТИ'}</Text>
                      {a.swaps.map(([what, then]) => (
                        <View key={what}>
                          <Text style={[body, { color: FG, fontFamily: body700, fontSize: 12.4 * k }]}>{what}</Text>
                          <Text style={[body, { color: '#c9c9c7' }]}>Що зміниться: {then}.</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              </Collapse>
            </Tap>
          );
        })}
        {mine.map((x, i) => (
          <View key={x.name} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 * k, paddingVertical: 7 * k, borderBottomWidth: 1, borderBottomColor: LINE }}>
            <ProductTile size={40 * k} name={x.name} />
            <Text style={[body, { color: FG, flex: 1 }]}>{x.name.charAt(0).toUpperCase() + x.name.slice(1)}</Text>
            <Text style={[body, { color: MUTED }]}>{fmtQty(x.qty, x.unit).trim() || 'за смаком'}</Text>
            <Tap onPress={() => setExtras(r.id, mine.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel={`Прибрати ${x.name}`}>
              <Text style={[body, { color: MUTED, fontSize: 18 * k }]}>×</Text>
            </Tap>
          </View>
        ))}
        <Tap onPress={() => setAdding(true)} accessibilityRole="button" accessibilityLabel="Додати свій інгредієнт"
          style={({ pressed }) => ({ marginTop: 10 * k, borderRadius: 14 * k, borderWidth: 1, borderColor: LINE, borderStyle: 'dashed', paddingVertical: 12 * k, alignItems: 'center', opacity: pressed ? 0.7 : 1 })}>
          <Text style={{ fontFamily: body700, fontSize: 13.2 * k, color: FG }}>+ Додати свій інгредієнт</Text>
        </Tap>

          </>,
          tools: TOOLS[r.id]?.length ? <>
            {TOOLS[r.id].map((x) => (
              <View key={x} style={{ paddingVertical: 9 * k, borderBottomWidth: 1, borderBottomColor: LINE }}>
                <Text style={[body, { color: FG }]}>{x}</Text>
              </View>
            ))}
          </> : null,
          warn: r.warn.length > 0 ? <>
            {r.warn.map(([q, a], i) => (
              <Tap key={q} to={0.99} onPress={() => setOpen(open === i ? null : i)} accessibilityRole="button" accessibilityState={{ expanded: open === i }}
                style={{ paddingVertical: 9 * k, borderTopWidth: i ? 1 : 0, borderTopColor: LINE }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 * k }}>
                  <Text style={[body, { color: FG, flex: 1 }]}>{q}</Text>
                  <Text style={[body, { color: MUTED }]}>{open === i ? '−' : '+'}</Text>
                </View>
                <Collapse open={open === i}>
                  <Text style={[body, { color: '#c9c9c7', paddingTop: 6 * k }]}>{a}</Text>
                </Collapse>
              </Tap>
            ))}
          </> : null,
          allergens: allergens.length > 0 ? <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * k, marginTop: 2 * k }}>
              {allergens.map((a) => {
                // An allergen the person marked in their profile stands out in red.
                const mine = !!ALLERGENS[a].profile && profile.allergies.includes(ALLERGENS[a].profile!);
                return (
                  <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 * k, paddingVertical: 5 * k, paddingHorizontal: 10 * k, borderRadius: 100, backgroundColor: mine ? '#E5484D' : 'rgba(245,181,68,0.16)', borderWidth: 1, borderColor: mine ? '#E5484D' : 'rgba(245,181,68,0.6)' }}>
                    <Text style={{ fontSize: 12 * k }}>{ALLERGENS[a].emoji}</Text>
                    <Text style={{ fontFamily: body700, fontSize: 12 * k, color: mine ? '#FFFFFF' : WARN }}>{ALLERGENS[a].label}</Text>
                  </View>
                );
              })}
            </View>
          </> : null,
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

      <AddIngredient open={adding} onClose={() => setAdding(false)} skip={[...r.ing.map((x) => x.name), ...mine.map((x) => x.name)]}
        onAdd={(x) => (setExtras(r.id, [...mine.filter((y) => y.name !== x.name), x]), toast('Додано до рецепта'))} />
    </View>
  );
}
