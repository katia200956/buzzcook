import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { TOOLS } from '../../data/tools';
import { router } from 'expo-router';
import { useMemo, useState, Fragment } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Equip, SwipeRecipe } from '../../data/swipe';
import { dishCost } from '../../data/prices';
import { cookGreen, display } from '../../theme';

import { useScale } from '../scale';
import { EquipIcon } from './EquipIcon';
import { ProductTile } from '../ProductTile';
import { useStore } from '../store';
import { enoughAtHome, fmtQty } from '../../data/pantry';
import { AddIngredient } from './AddIngredient';
import { Collapse, Enter, Fill, Tap, tick, toast } from '../motion';
import { Like } from '../Like';
import { byId } from '../../data';
import { ALLERGENS, allergensOf } from '../../data/labels';
import { adviceFor } from '../../data/advice';
import { isVeg, veganize, veganKind, veganNotes } from '../../data/diet';

// The recipe pages keep the look of the original recipe prototypes: everything in Unbounded, different weights.
const body400 = 'Unbounded_300Light';
const body700 = 'Unbounded_600SemiBold';

// Recipe card for photo-swipe recipes: everything you decide before cooking lives here
// (time, portion, price, what you cook with, ingredients, what can go wrong). Cooking itself
// opens a separate screen. Dark grey #222222 is the same grey as the photos' background.
export const BG = '#222222';
const LINE = '#3a3a3c';
const MUTED = '#a3a3a1';
const FG = '#f5f5f4';
const INK = '#1f1f20';
const WARN = '#F5B544';
const HOME = '#4ADE80'; // already at home in the right amount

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
  const back = () => (router.canGoBack() ? router.back() : router.navigate('/'));
  const body = { fontFamily: body400, fontSize: 13.2 * k, lineHeight: 18.5 * k, color: '#d6d6d4' };
  const label = { fontFamily: body700, fontSize: 9.7 * k, letterSpacing: 1.2 * k, color: MUTED, marginTop: 18 * k, marginBottom: 6 * k };

  return (
    <View style={{ flex: 1, backgroundColor: BG }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8 * k, paddingHorizontal: 16 * k, paddingBottom: 230 * k }} showsVerticalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
          <Tap onPress={back} accessibilityLabel="До списку рецептів" hitSlop={8}
            style={{ width: 40 * k, height: 40 * k, borderRadius: 100, borderWidth: 1, borderColor: LINE, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: body700, fontSize: 19.4 * k, color: FG, marginTop: -3 * k }}>‹</Text>
          </Tap>
          <Text style={{ flex: 1, fontFamily: display, fontSize: 20 * k, lineHeight: 25 * k, color: FG }}>{r.name}</Text>
          <Like id={r.id} size={21.6} color={FG} />
        </View>

        {/* The dish settles in first, the facts follow a beat later. */}
        <Enter on={r.id} y={14}>
          <View style={{ marginTop: 8 * k }}>
            <Image source={r.hero} contentFit="cover" contentPosition={{ top: '45%' }} style={{ width: '100%', aspectRatio: 720 / 600 }} transition={200} />
            {/* The photo is cropped at the bottom: melt that cut into the page so the plate has no hard edge (Петя: bottom only). */}
            <LinearGradient pointerEvents="none" colors={['rgba(34,34,34,0)', 'rgba(34,34,34,0.75)', BG]} locations={[0, 0.65, 1]} style={{ position: 'absolute', left: 0, right: 0, bottom: -1, height: '24%' }} />
          </View>
        </Enter>
        <Enter on={r.id} delay={110}>

        <View style={{ flexDirection: 'row', gap: 18 * k, marginTop: 4 * k }}>
          <Text style={[body, { color: MUTED }]}><Text style={{ color: FG, fontFamily: body700 }}>{m.time}</Text> Всього</Text>
          <Text style={[body, { color: MUTED }]}>{r.portion}</Text>
          {/* Counted from the ingredients at current store prices, so it never drifts from the shopping list. */}
          <Text style={[body, { color: FG, fontFamily: body700 }]}>{dishCost(r.id) > 0 ? `≈${Math.round(dishCost(r.id) / 5) * 5} ₴ за все` : r.price}</Text>
        </View>
        {/* Where the description used to be: what can go wrong, in a bright frame so it is read before cooking. */}
        {r.warn.length > 0 && (
          <View style={{ marginTop: 12 * k, borderRadius: 14 * k, borderWidth: 1.5, borderColor: FG, backgroundColor: '#2c2c2e', paddingHorizontal: 12 * k, paddingTop: 10 * k, paddingBottom: 2 * k }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k, marginBottom: 2 * k }}>
              <View style={{ width: 20 * k, height: 20 * k, borderRadius: 100, backgroundColor: FG, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ fontFamily: display, fontSize: 12 * k, lineHeight: 16 * k, color: INK }}>!</Text>
              </View>
              <Text style={{ fontFamily: body700, fontSize: 11 * k, letterSpacing: 1.2 * k, color: FG }}>ЩО МОЖЕ ПІТИ НЕ ТАК</Text>
            </View>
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
          </View>
        )}

        {allergens.length > 0 && (
          <View accessibilityLabel={`Алергени: ${allergens.map((a) => ALLERGENS[a].label).join(', ')}`}
            style={{ marginTop: 12 * k, borderRadius: 14 * k, borderWidth: 1, borderColor: 'rgba(245,181,68,0.45)', backgroundColor: 'rgba(245,181,68,0.08)', padding: 10 * k }}>
            <Text style={{ fontFamily: body700, fontSize: 9.7 * k, letterSpacing: 1.2 * k, color: WARN }}>АЛЕРГЕНИ</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * k, marginTop: 8 * k }}>
              {allergens.map((a) => {
                // An allergen the person marked in their profile stands out in red.
                const mine = !!ALLERGENS[a].profile && profile.allergies.includes(ALLERGENS[a].profile!);
                return (
                  <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 * k, paddingVertical: 5 * k, paddingHorizontal: 10 * k, borderRadius: 100, backgroundColor: mine ? '#E5484D' : 'rgba(245,181,68,0.16)', borderWidth: 1, borderColor: mine ? '#E5484D' : 'rgba(245,181,68,0.6)' }}>
                    <Text style={{ fontSize: 12 * k }}>{ALLERGENS[a].emoji}</Text>
                    <Text style={{ fontFamily: body700, fontSize: 11.5 * k, color: mine ? '#FFFFFF' : WARN }}>{ALLERGENS[a].label}</Text>
                  </View>
                );
              })}
            </View>
          </View>
        )}

        {!!diet && (
          <View style={{ marginTop: 12 * k, gap: 8 * k }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k, flexWrap: 'wrap' }}>
              <View style={{ paddingVertical: 5 * k, paddingHorizontal: 10 * k, borderRadius: 100, borderWidth: 1, borderColor: LINE }}>
                <Text style={{ fontFamily: body700, fontSize: 11.5 * k, color: FG }}>{diet}</Text>
              </View>
              {kind === 'swap' && (
                <Tap onPress={() => setVegan(!wantVegan)} role="switch" aria-checked={vegan} accessibilityLabel="Веганська версія рецепта"
                  style={{ paddingVertical: 5 * k, paddingHorizontal: 10 * k, borderRadius: 100, borderWidth: 1, borderColor: vegan ? FG : LINE, backgroundColor: vegan ? FG : 'transparent' }}>
                  <Text style={{ fontFamily: body700, fontSize: 11.5 * k, color: vegan ? INK : FG }}>{vegan ? 'Веганська версія ✓' : '🌱 Веганська версія'}</Text>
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

        <Text style={label}>ЧИМ ГОТУЄШ</Text>
        {/* All ways of cooking in one strip, split by a slash: tap one to see its steps. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', borderRadius: 16 * k, borderWidth: 1, borderColor: LINE, padding: 4 * k }}>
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

        {/* Right under the choice of equipment, so the person can start without scrolling to the end. */}
        <Tap onPress={() => router.push({ pathname: '/cook/[id]', params: { id: r.id, mode, ...(vegan ? { vegan: '1' } : {}) } })} accessibilityLabel="Готувати"
          style={({ pressed }) => ({ marginTop: 12 * k, borderRadius: 14 * k, backgroundColor: cookGreen, paddingVertical: 14 * k, alignItems: 'center', opacity: pressed ? 0.85 : 1 })}>
          <Text style={{ fontFamily: body700, fontSize: 14.1 * k, color: '#FFFFFF' }}>Готувати</Text>
        </Tap>
        {/* What the dish needs minus what is at home goes on the shopping list; a second tap opens the list. */}
        <Tap onPress={() => (listed === r.id ? router.navigate('/process') : (addRecipeToShop(r.id), setListed(r.id)))}
          accessibilityRole="button" accessibilityLabel={listed === r.id ? 'Додано. Відкрити список покупок' : 'Додати продукти в список покупок'}
          style={({ pressed }) => ({ marginTop: 8 * k, borderRadius: 14 * k, borderWidth: 1, borderColor: '#4a4a4c', paddingVertical: 12 * k, alignItems: 'center', opacity: pressed ? 0.7 : 1 })}>
          <Text style={{ fontFamily: body700, fontSize: 13 * k, color: FG }}>{listed === r.id ? '✓ У списку · відкрити' : 'В список покупок'}</Text>
        </Tap>

        <Text style={label}>ЩО ТРЕБА</Text>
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
                {home ? <Text style={{ fontFamily: body400, fontSize: 10.2 * k, lineHeight: 13 * k, color: HOME }}>є в холодильнику</Text> : null}
                {a ? <Text style={{ fontFamily: body400, fontSize: 10.2 * k, lineHeight: 13 * k, color: MUTED }}>{a.swaps?.length ? 'який брати і чим замінити' : 'який брати'} {on ? '−' : '+'}</Text> : null}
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

        {!!TOOLS[r.id]?.length && (
          <>
            <Text style={label}>ОБЛАДНАННЯ</Text>
            {TOOLS[r.id].map((x) => (
              <View key={x} style={{ paddingVertical: 9 * k, borderBottomWidth: 1, borderBottomColor: LINE }}>
                <Text style={[body, { color: FG }]}>{x}</Text>
              </View>
            ))}
          </>
        )}

        </Enter>

      </ScrollView>
      <AddIngredient open={adding} onClose={() => setAdding(false)} skip={[...r.ing.map((x) => x.name), ...mine.map((x) => x.name)]}
        onAdd={(x) => (setExtras(r.id, [...mine.filter((y) => y.name !== x.name), x]), toast('Додано до рецепта'))} />
    </View>
  );
}
