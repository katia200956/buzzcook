import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { RefObject, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Animated, Easing, KeyboardAvoidingView, ScrollView, LayoutAnimation, PanResponder, Platform, Share, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { Text } from '../../components/Text';
import { FridgeStage, MODEL_IMG, MODEL_NAMES } from '../../components/FridgeStage';
import { Page } from '../../components/Page';
import { ReceiptSheet } from '../../components/Receipt';
import { Scanner } from '../../components/Scanner';
import { Sheet } from '../../components/Sheet';
import { Measurable, Popover } from '../../components/Popover';
import { useScale } from '../../components/scale';
import { useStore } from '../../components/store';
import { byId, dayKey, DAYS, recipes, sortPlan, weekKey } from '../../data';
import { expiryLabel, FridgeItem, fmtQty, guessKey, haveOf, INGREDIENTS, needsOf, Section, SECTIONS, ShopItem, slotId, Unit } from '../../data/pantry';
import { uah } from '../../data/prices';
import { buyOf } from '../../data/packs';
import { itemKcal, itemPrice, shareMessage, storeLine, storeSum, storeTotals, unpackList } from '../../data/shoplist';
import { Store, STORE_DATE, STORES } from '../../data/storePrices';
import { Icon } from '../../components/Icon';
import { Dish } from '../../components/Cover';
import { cap, font, fontLight, fontMedium, sage, useTheme, fontBold } from '../../theme';
import { ProductTile } from '../../components/ProductTile';
import { CheckPop, Confetti, EASE, ND, Tap, toast } from '../../components/motion';

const white = '#FFFFFF';
const NOTE = '#FFB86B'; // a person's own note on a product
const warn = '#E0803C';
const buzz = () => Haptics.selectionAsync().catch(() => {});
const ease = () => LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
// 1 продукт, 3 продукти, 5 продуктів, 21 продукт.
const plural = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'продукт' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'продукти' : 'продуктів');

// "Холодильник" tab: what is at home, and the shopping list counted from the week plan minus the fridge.
// "Холодильник" tab: what is at home. The shopping list has its own tab now.
export default function Fridge() {
  return (
    <Page>
      <FridgeList />
    </Page>
  );
}

function FridgeList() {
  const k = useScale();
  const t = useTheme();
  const { fridge, addFridge, premium, showPaywall } = useStore();
  const [edit, setEdit] = useState<FridgeItem | 'new' | null>(null);
  const [models, setModels] = useState(false);
  const [menu, setMenu] = useState(false);
  const plusBtn = useRef<Measurable>(null);
  const modelsBtn = useRef<Measurable>(null);
  const [ask, setAsk] = useState(0);
  const [scan, setScan] = useState(false);
  const [receipt, setReceipt] = useState(false);
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 17.3 * k, color: t.text };

  const byExpiry = (a: FridgeItem, b: FridgeItem) => (a.expires ?? '9999').localeCompare(b.expires ?? '9999') || a.name.localeCompare(b.name, 'uk');
  // The shelves of the picture are mirrored into the store (ids 'stage:'); they are drawn above, not listed here.
  const mine = fridge.filter((x) => !x.id.startsWith('stage:'));
  const soon = mine.filter((x) => expiryLabel(x.expires)?.soon).sort(byExpiry);
  const rest = mine.filter((x) => !soon.includes(x));
  // «Можна приготувати»: dishes that need at most two more products, those that use up what spoils soon first.
  const ideas = useMemo(() => {
    if (fridge.length < 3) return [];
    const spoils = new Set(fridge.filter((x) => expiryLabel(x.expires)?.soon).map((x) => x.key));
    return recipes
      .map((r) => {
        const needs = needsOf(r.id).filter(([key]) => INGREDIENTS[key] && INGREDIENTS[key].unit !== 'є');
        const missing = needs.filter(([key, n]) => haveOf(fridge, key) < n - 0.01).map(([key]) => INGREDIENTS[key].name);
        const saves = needs.find(([key]) => spoils.has(key));
        return { r, needs: needs.length, missing, saves: saves ? INGREDIENTS[saves[0]].name : '' };
      })
      .filter((x) => x.needs >= 2 && x.missing.length <= 2 && x.needs - x.missing.length >= 2)
      .sort((a, b) => Number(!!b.saves) - Number(!!a.saves) || a.missing.length - b.missing.length || b.needs - a.needs)
      .slice(0, 8);
  }, [fridge]);
  // The fridge picture above already shows what spoils soon and the list of everything in it; here
  // only what came from the shopping list, receipts or the scanner, in one list by expiry.
  const groups: [string, FridgeItem[]][] = [['з покупок і чеків', [...soon, ...rest.sort(byExpiry)]]];

  return (
    <>
      {/* Unbounded is a wide font: on most phones the title and the button don't fit on one line,
          so the button moves under the title instead of running off the screen. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 * k }}>
        <Text style={[txt, { fontFamily: fontBold, fontSize: 22 * k, lineHeight: 28 * k }]}>Холодильник</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k }}>
          <Tap
            ref={modelsBtn as any}
            onPress={() => setModels(true)}
            accessibilityRole="button"
            style={({ pressed }) => ({ backgroundColor: t.glass, borderRadius: 100, paddingHorizontal: 14 * k, height: 36 * k, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
          >
            <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k }]}>Змінити</Text>
          </Tap>
          {/* One plus for every way to add: by hand, onto a shelf, by barcode, from a receipt. */}
          <Tap ref={plusBtn as any} onPress={() => setMenu(true)} accessibilityRole="button" accessibilityLabel="Додати продукт" style={{ width: 44 * k, height: 44 * k, borderRadius: 100, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fontLight, fontSize: 26 * k, lineHeight: 30 * k, marginTop: -2 * k, color: t.bg[0] }}>+</Text>
          </Tap>
        </View>
      </View>
      <Popover open={menu} onClose={() => setMenu(false)} anchor={plusBtn}>
        {(
          [
            ['Поставити на полицю', 'обрати зі списку з картинками', false, () => setAsk((n) => n + 1)],
            ['Вписати вручну', 'назва, кількість і термін', false, () => setEdit('new')],
            ['Сканувати штрихкод', 'Buzzcook+', true, () => (premium ? setScan(true) : showPaywall(true))],
            ['Сфотографувати чек', 'Buzzcook+', true, () => (premium ? setReceipt(true) : showPaywall(true))],
          ] as [string, string, boolean, () => void][]
        ).map(([label, sub, plus, go]) => (
          <Tap
            key={label}
            onPress={() => {
              setMenu(false);
              setTimeout(go, 120);
            }}
            accessibilityRole="button"
            style={({ pressed }) => ({ minHeight: 52 * k, justifyContent: 'center', borderTopWidth: label === 'Поставити на полицю' ? 0 : StyleSheet.hairlineWidth, borderTopColor: t.textSoft, opacity: pressed ? 0.5 : 1 })}
          >
            <Text style={[txt, { fontFamily: fontMedium, fontSize: 15 * k }]}>{label}</Text>
            <Text style={[txt, { fontSize: 12 * k, lineHeight: 14 * k, opacity: plus && !premium ? 1 : 0.6 }]}>{sub}</Text>
          </Tap>
        ))}
      </Popover>
      <ModelSheet open={models} onClose={() => setModels(false)} anchor={modelsBtn} />
      {mine.length > 0 && (
        <Text style={[txt, { opacity: 0.6, fontSize: 12.2 * k, marginTop: 2 * k }]}>
          {`${mine.length} ${plural(mine.length)} з покупок${soon.length ? ` · ${soon.length} скоро зіпсується` : ''}`}
        </Text>
      )}
      <FridgeStage ask={ask}>
      {ideas.length > 0 && (
        <View style={{ marginTop: 22 * k }}>
          <Text style={[txt, { fontFamily: fontMedium }]}>Можна приготувати</Text>
          <Text style={[txt, { fontSize: 12 * k, lineHeight: 16 * k, opacity: 0.6 }]}>з того, що вже є вдома</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 * k, marginTop: 10 * k }} contentContainerStyle={{ paddingHorizontal: 20 * k, gap: 14 * k }}>
            {ideas.map(({ r, missing, saves }) => (
              <Tap key={r.id} onPress={() => router.push(`/recipe/${r.id}`)} accessibilityRole="button" accessibilityLabel={r.name} style={{ width: 120 * k, gap: 4 * k }}>
                <Dish recipe={r} size={96 * k} />
                <Text style={[txt, { fontSize: 12 * k, lineHeight: 15 * k }]}>{r.name}</Text>
                <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: missing.length ? t.textSoft : '#4ADE80' }}>{missing.length ? `докупити: ${missing.join(', ')}` : 'усе є вдома'}</Text>
                {!!saves && <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: warn }}>врятує: {saves}</Text>}
              </Tap>
            ))}
          </ScrollView>
        </View>
      )}
      </FridgeStage>

      {groups.map(([title, list]) =>
        list.length ? (
          <View key={title} style={{ marginTop: 18 * k }}>
            <Text style={[txt, { opacity: 0.6, marginBottom: 2 * k }]}>{cap(title)}</Text>
            {list.map((x) => {
              const exp = expiryLabel(x.expires);
              return (
                <Tap
                  key={x.id}
                  onPress={() => setEdit(x)}
                  accessibilityRole="button"
                  accessibilityLabel={`${x.name}, змінити`}
                  style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10 * k, paddingVertical: 4 * k, opacity: pressed ? 0.5 : 1 })}
                >
                  <ProductTile size={40 * k} name={x.name} k={x.key} />
                  <View style={{ flex: 1 }}>
                    <Text style={txt}>{x.name.toLowerCase()}</Text>
                    {exp && <Text style={[txt, { fontSize: 12 * k, lineHeight: 13 * k }, exp.soon ? { color: warn } : { opacity: 0.6 }]}>{exp.text}</Text>}
                  </View>
                  <Text style={[txt, { opacity: 0.8 }]}>{fmtQty(x.qty, x.unit) || 'є'}</Text>
                </Tap>
              );
            })}
          </View>
        ) : null,
      )}

      <ItemSheet item={edit} onClose={() => setEdit(null)} />
      <ReceiptSheet open={receipt} onClose={() => setReceipt(false)} />
      <Scanner
        open={scan}
        onClose={() => setScan(false)}
        onAdd={(x, grams) => {
          setScan(false);
          const item = { key: guessKey(x.name), name: x.name, qty: grams, unit: 'г' as Unit };
          const id = addFridge(item);
          // Ask for the expiry date right away; iOS can't show the sheet while the camera is sliding away.
          setTimeout(() => setEdit({ ...item, id }), 450);
        }}
      />
    </>
  );
}

const UNITS: [Unit, string][] = [
  ['г', 'г'],
  ['мл', 'мл'],
  ['шт', 'шт'],
  ['є', 'без кількості'],
];
const EXPIRY: [number | null, string][] = [
  [null, 'без дати'],
  [1, 'завтра'],
  [3, '3 дні'],
  [7, 'тиждень'],
  [14, '2 тижні'],
  [30, 'місяць'],
];
const inDays = (n: number) => {
  const d = new Date();
  return dayKey(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
};

// Add a product by hand, or change one: amount, unit and when it goes off.
function ItemSheet({ item, onClose }: { item: FridgeItem | 'new' | null; onClose: () => void }) {
  const k = useScale();
  const t = useTheme();
  const { addFridge, updateFridge, removeFridge, ranOut } = useStore();
  const [v, setV] = useState({ name: '', qty: '', unit: 'г' as Unit, expires: undefined as string | undefined, key: undefined as string | undefined });
  const [last, setLast] = useState<FridgeItem | 'new' | null>(null);
  const [was, setWas] = useState(false);
  if (item && !was) {
    setWas(true);
    setLast(item);
    setV(item === 'new' ? { name: '', qty: '', unit: 'г', expires: undefined, key: undefined } : { name: item.name, qty: item.unit === 'є' ? '' : String(Math.round(item.qty * 10) / 10), unit: item.unit, expires: item.expires, key: item.key });
  }
  if (!item && was) setWas(false);
  const cur = item ?? last;
  if (!cur) return null;
  const isNew = cur === 'new';

  const txt = { fontFamily: font, fontSize: 15.1 * k, lineHeight: 18 * k, color: t.text };
  const group = { backgroundColor: t.mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.7)', borderRadius: 16 * k };
  const input = [txt, group, { paddingHorizontal: 16 * k, height: 48 * k, outlineStyle: 'none' } as any];
  const chip = (on: boolean) => [s.chip, { height: 34 * k, paddingHorizontal: 14 * k, backgroundColor: on ? sage : t.glass, borderColor: 'transparent' }];
  const chipT = (on: boolean) => [txt, { fontSize: 13 * k }, on && { color: white, fontFamily: fontMedium }];

  const qty = Number(v.qty.replace(',', '.'));
  const valid = v.name.trim() !== '' && (v.unit === 'є' || (Number.isFinite(qty) && qty > 0));
  const q = v.name.trim().toLowerCase();
  const hints = isNew && q && !v.key ? Object.entries(INGREDIENTS).filter(([, x]) => x.name.includes(q) && x.name !== q).slice(0, 4) : [];
  const exp = expiryLabel(v.expires);

  const save = () => {
    const data = { key: v.key ?? guessKey(v.name), name: v.name.trim(), qty: v.unit === 'є' ? 1 : qty, unit: v.unit, expires: v.expires };
    ease();
    if (isNew) {
      addFridge(data);
      toast('Додано в холодильник');
    }
    else updateFridge(cur.id, data);
    buzz();
    onClose();
  };

  return (
    <Sheet open={!!item} onClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text style={[txt, { fontFamily: fontBold, fontSize: 20.2 * k, lineHeight: 23 * k, marginBottom: 10 * k }]}>{isNew ? 'додати в холодильник' : v.name.toLowerCase()}</Text>

        {isNew && (
          <>
            <TextInput
              value={v.name}
              onChangeText={(name) => setV({ ...v, name, key: undefined })}
              placeholder="що це? напр. авокадо"
              placeholderTextColor={t.textSoft}
              autoCorrect={false}
              accessibilityLabel="Назва продукту"
              style={input}
            />
            {hints.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * k, marginTop: 8 * k }}>
                {hints.map(([key, x]) => (
                  <Tap key={key} onPress={() => setV({ ...v, name: x.name, key, unit: x.unit })} accessibilityRole="button" style={chip(false)}>
                    <Text style={chipT(false)}>{x.name}</Text>
                  </Tap>
                ))}
              </View>
            )}
          </>
        )}

        <Text style={[txt, { color: t.textSoft, fontSize: 13 * k, marginTop: 14 * k, marginBottom: 6 * k }]}>скільки</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 * k }}>
          {v.unit !== 'є' && (
            <TextInput
              value={v.qty}
              onChangeText={(x) => setV({ ...v, qty: x })}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={t.textSoft}
              selectTextOnFocus
              accessibilityLabel="Кількість"
              style={[...input, { width: 96 * k, height: 40 * k }]}
            />
          )}
          {UNITS.map(([u, label]) => (
            <Tap key={u} onPress={() => setV({ ...v, unit: u })} accessibilityRole="radio" accessibilityState={{ selected: v.unit === u }} style={chip(v.unit === u)}>
              <Text style={chipT(v.unit === u)}>{label}</Text>
            </Tap>
          ))}
        </View>

        <Text style={[txt, { color: t.textSoft, fontSize: 13 * k, marginTop: 14 * k, marginBottom: 6 * k }]}>
          придатний {exp ? `· ${exp.text}` : ''}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * k }}>
          {EXPIRY.map(([n, label]) => {
            const on = n === null ? !v.expires : v.expires === inDays(n);
            return (
              <Tap key={label} onPress={() => setV({ ...v, expires: n === null ? undefined : inDays(n) })} accessibilityRole="radio" accessibilityState={{ selected: on }} style={chip(on)}>
                <Text style={chipT(on)}>{label}</Text>
              </Tap>
            );
          })}
        </View>

        <Tap
          onPress={save}
          disabled={!valid}
          accessibilityRole="button"
          style={({ pressed }) => [s.pill, { height: 54 * k, marginTop: 18 * k, backgroundColor: sage, opacity: valid ? 1 : 0.4 }]}
        >
          <Text style={{ fontFamily: fontMedium, fontSize: 18.7 * k, color: white }}>{isNew ? 'додати' : 'зберегти'}</Text>
        </Tap>
        {!isNew && (
          <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 10 * k }}>
            {/* Finished: one tap takes it out of the fridge and puts it on the shopping list. */}
            <Tap
              onPress={() => {
                ease();
                ranOut(cur.id);
                toast('Закінчилось: додано в список покупок');
                onClose();
              }}
              accessibilityRole="button"
              style={[s.pill, { flex: 1, height: 44 * k, flexDirection: 'row', gap: 6 * k, backgroundColor: t.glass }]}
            >
              <Icon name="cart" size={16 * k} color={t.text} />
              <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: t.text }}>Закінчилось, у список</Text>
            </Tap>
            <Tap
              onPress={() => {
                ease();
                removeFridge(cur.id);
                onClose();
              }}
              accessibilityRole="button"
              style={[s.pill, { height: 44 * k, paddingHorizontal: 16 * k, backgroundColor: t.glass }]}
            >
              <Text style={{ fontFamily: font, fontSize: 13 * k, color: t.textSoft }}>Прибрати</Text>
            </Tap>
          </View>
        )}
      </KeyboardAvoidingView>
    </Sheet>
  );
}

type Where = 'all' | Store;

// The shopping list tab. The list counts itself from the plan and the fridge every time the tab opens,
// so there is nothing to press: products by category, the sum pinned above the tab bar.
export function ShopScreen() {
  const k = useScale();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { shop, makeList, toggleShop, addShop, removeShop, restoreShop, premium, planOf, cooked, addShared, noteShop, often, secOrder, setSecOrder, budget, setBudget } = useStore();
  const { width: winW } = useWindowDimensions();
  const [week, setWeek] = useState<0 | 1>(0);
  const [where, setWhere] = useState<Where>('all');
  const [pick, setPick] = useState(false); // the store menu
  const [compare, setCompare] = useState(false);
  const [typed, setTyped] = useState('');
  const [staples, setStaples] = useState(false);
  const [info, setInfo] = useState('');
  const [forDish, setForDish] = useState(''); // the dish whose products are lit
  const whereRef = useRef<any>(null);
  const shareRef = useRef<any>(null);
  const [order, setOrder] = useState(false); // the sheet where the sections are put in the shop's order
  // Choosing what to send: the ids picked so far, or null when nobody is choosing.
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [typing, setTyping] = useState(false);
  // A list that came by a link from another person waits here until it is accepted.
  const { add: code } = useLocalSearchParams<{ add?: string }>();
  const incoming = useMemo(() => (typeof code === 'string' && code ? unpackList(code) : []), [code]);
  // `wave` is on for a moment when the tab opens: rows drop in one after another.
  // `fresh` is the name just typed in by hand: that row flies in from below.
  const [wave, setWave] = useState(1);
  const [fresh, setFresh] = useState('');
  useEffect(() => {
    if (!wave) return;
    const id = setTimeout(() => setWave(0), 1200);
    return () => clearTimeout(id);
  }, [wave]);
  useEffect(() => {
    if (!fresh) return;
    const id = setTimeout(() => setFresh(''), 900);
    return () => clearTimeout(id);
  }, [fresh]);
  // The list is always up to date with the plan and the fridge: recounted whenever the tab is opened.
  const make = useRef(makeList);
  useEffect(() => {
    make.current = makeList;
  });
  useFocusEffect(useCallback(() => make.current(week), [week]));

  // The system share sheet lists Telegram, Viber, WhatsApp, Messages and the rest. The message is the
  // list as text plus a link that puts the same products into the other person's Buzzcook.
  const send = (list: ShopItem[]) => {
    buzz();
    Share.share({ message: shareMessage(list) }).catch(() => {});
  };
  const pickOne = (id: string) =>
    setPicked((cur) => {
      const next = new Set(cur ?? []);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const txt = { fontFamily: font, fontSize: 14 * k, lineHeight: 18 * k, color: t.text };
  // Salt, oil, spices: most kitchens have them, so they wait folded in one row.
  const isStaple = (x: ShopItem) => !!x.key && x.unit === 'є';
  const main = shop.filter((x) => !isStaple(x));
  const spice = shop.filter(isStaple);
  const left = main.filter((x) => !x.done);
  const bought = main.length - left.length;
  const priceOf = (x: ShopItem) => (where === 'all' ? itemPrice(x) : storeLine(x, where));
  const toPay = left.reduce((a, x) => a + (priceOf(x) ?? 0), 0);
  const missing = where === 'all' ? 0 : storeSum(left, where).missing;

  // Which dishes of the week a product is for, and how much each takes.
  const wk = weekKey(week);
  const [now] = useState(() => new Date());
  const todayIdx = (now.getDay() + 6) % 7;
  const ahead = sortPlan(planOf(wk)).filter((p) => (week === 1 || DAYS.indexOf(p.day) >= todayIdx) && !(cooked[wk] ?? []).includes(slotId(p)) && byId(p.recipe));
  const usesOf = (x: ShopItem) => {
    const out: string[] = [];
    for (const p of ahead) {
      const n = [...needsOf(p.recipe), ...(p.add ?? [])].filter(([key]) => key === x.key).reduce((a, [, q]) => a + q, 0);
      if (!n && !needsOf(p.recipe).some(([key]) => key === x.key)) continue;
      const name = byId(p.recipe)!.name.toLowerCase();
      const line = `${name}${x.unit === 'є' ? '' : ` ${fmtQty(n, x.unit)}`}`;
      if (!out.includes(line)) out.push(line);
    }
    if (x.from && byId(x.from)) out.push(byId(x.from)!.name.toLowerCase());
    return out;
  };

  // The dishes this list is for, each once, in the order they are planned.
  const dishes = ahead.map((p) => byId(p.recipe)!).filter((r, i, a) => a.findIndex((o) => o.id === r.id) === i);
  const shown = dishes.some((r) => r.id === forDish) ? forDish : '';
  const lit = shown ? new Set(ahead.filter((p) => p.recipe === shown).flatMap((p) => [...needsOf(p.recipe), ...(p.add ?? [])].map(([key]) => key))) : null;
  const litLeft = lit ? left.filter((x) => x.key && lit.has(x.key)).length : 0;
  // A line of advice only when one supermarket really is cheaper on the products both sell.
  const st = where === 'all' && left.length ? storeTotals(left) : null;
  const tip = st && st.both >= 5 && st.bothSums.length > 1 && st.bothSums[1].sum - st.bothSums[0].sum >= 20 ? { store: st.bothSums[0].store, save: Math.round(st.bothSums[1].sum - st.bothSums[0].sum), n: st.both } : null;

  // Swiped away: the item leaves, and the toast offers to put it back.
  const remove = (id: string) => {
    const index = shop.findIndex((x) => x.id === id);
    if (index < 0) return;
    const item = shop[index];
    ease();
    removeShop(id);
    toast(`Видалено: ${item.name.toLowerCase()}`, 'ok', { label: 'Скасувати', run: () => (ease(), restoreShop(item, index)) });
  };
  const add = (name = typed) => {
    if (!name.trim()) return;
    ease();
    addShop(name.trim());
    setFresh(name.trim());
    toast('Додано до списку');
    setTyped('');
  };

  // Sections go in the person's own order (the way their shop is laid out), ours until they change it.
  const sections = [...(secOrder ?? []).filter((x): x is Section => (SECTIONS as readonly string[]).includes(x)), ...SECTIONS.filter((x) => !(secOrder ?? []).includes(x))];
  const groups = sections.map((sec): [Section, ShopItem[]] => [sec, main.filter((x) => x.sec === sec)]).filter(([, l]) => l.length);
  // What is left of a pack after the planned dishes, and dishes outside the plan it would be enough for.
  const planned = new Set(ahead.map((p) => p.recipe));
  const restOf = (x: ShopItem) => {
    const buy = buyOf(x);
    const rest = buy ? buy.total - x.qty : 0;
    if (!buy || !x.key || rest < buy.total * 0.2) return null;
    const ideas = recipes
      .filter((r) => !planned.has(r.id) && needsOf(r.id).some(([key, n]) => key === x.key && n > 0 && n <= rest))
      .slice(0, 2);
    return { rest, ideas };
  };
  const spent = main.filter((x) => x.done).reduce((a, x) => a + (itemPrice(x) ?? 0), 0);
  const over = budget > 0 ? Math.round(spent + toPay - budget) : 0;
  const chip = (on: boolean) => [s.chip, { height: 36 * k, paddingHorizontal: 12 * k, backgroundColor: on ? sage : t.glass, borderColor: 'transparent' }];
  // A tick can be taken back from the toast: a thumb in a shop misses often enough.
  const tick = (id: string) => {
    const x = shop.find((i) => i.id === id);
    toggleShop(id);
    if (x && !x.done) toast(`Куплено: ${x.name.toLowerCase()}`, 'ok', { label: 'Скасувати', run: () => toggleShop(id) });
  };
  const row = { premium, onToggle: tick, onRemove: remove, wave, fresh, priceOf, info, onInfo: (id: string) => (ease(), setInfo((v) => (v === id ? '' : id))), usesOf, picked, lit, onPick: pickOne, onNote: noteShop, restOf, onOrder: () => setOrder(true) };
  // «Купую часто»: what was typed in by hand at least twice and isn't on the list now.
  const onList = new Set(shop.filter((x) => !x.done).map((x) => x.name.toLowerCase()));
  const usual = Object.entries(often ?? {})
    .filter(([name, n]) => n >= 2 && !onList.has(name) && name.includes(typed.trim().toLowerCase()))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([name]) => name);
  const toSend = shop.filter((x) => !x.done && picked?.has(x.id));
  const sendable = left.map((x) => x.id);
  const tabBar = Math.max(insets.bottom - 4 * k, 16 * k) + 64 * k;

  return (
    <View style={{ flex: 1 }}>
      <Page bottom={210}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
          <Text style={[txt, { flex: 1, fontFamily: fontBold, fontSize: 22 * k, lineHeight: 28 * k }]}>Список покупок</Text>
          {shop.length > 0 && (
            <View ref={shareRef} collapsable={false}>
              <Tap onPress={() => (setInfo(''), setPicked(picked ? null : new Set()))} accessibilityRole="button" accessibilityLabel="Поділитися списком" style={{ width: 36 * k, height: 36 * k, borderRadius: 18 * k, backgroundColor: picked ? t.text : t.glass, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="share" size={18 * k} color={picked ? t.bg[0] : t.text} />
              </Tap>
            </View>
          )}
        </View>
        {picked || !main.length ? (
          <Text style={[txt, { opacity: 0.6 }]}>{picked ? 'познач продукти, які надіслати' : week === 0 ? 'для страв, які ще попереду цього тижня' : 'для страв наступного тижня'}</Text>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 * k, marginTop: 4 * k }}>
            <Text style={[txt, { fontFamily: fontBold, fontSize: 26 * k, lineHeight: 30 * k }]}>{left.length}</Text>
            <Text style={[txt, { fontSize: 13 * k }]}>{left.length ? 'лишилось купити' : 'усе куплено'}</Text>
            <View style={{ flex: 1 }} />
            {bought > 0 && <Text style={[txt, { fontSize: 12 * k, color: '#4ADE80' }]}>куплено {bought}</Text>}
          </View>
        )}
        {main.length > 0 && <Progress done={bought} all={main.length} />}
        {dishes.length > 0 && left.length > 0 && !picked && (
          // What all this is for: the planned dishes. A tap lights the products of one of them.
          <View style={{ marginTop: 14 * k }}>
            <Text style={[txt, { fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft }]}>
              {shown ? `${byId(shown)!.name}: ${litLeft ? `${litLeft} ${plural(litLeft)} зі списку` : 'усе вже є'}` : `на ${dishes.length} ${dishes.length === 1 ? 'страву' : dishes.length < 5 ? 'страви' : 'страв'} · торкнись, щоб побачити продукти`}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 * k, marginTop: 6 * k }} contentContainerStyle={{ paddingHorizontal: 20 * k, gap: 8 * k }}>
              {dishes.map((r) => (
                <Tap key={r.id} to={0.92} onPress={() => (buzz(), ease(), setInfo(''), setForDish(shown === r.id ? '' : r.id))} accessibilityRole="button" accessibilityLabel={`Продукти для: ${r.name}`} accessibilityState={{ selected: shown === r.id }} style={{ width: 56 * k, height: 56 * k, borderRadius: 28 * k, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: shown === r.id ? t.text : 'transparent', opacity: shown && shown !== r.id ? 0.4 : 1 }}>
                  <Dish recipe={r} size={48 * k} />
                </Tap>
              ))}
            </ScrollView>
          </View>
        )}
        {main.length > 0 && left.length === 0 && (
          // Everything is bought: a small celebration and what the trip came to.
          <View style={{ alignItems: 'center', gap: 6 * k, marginTop: 18 * k, marginBottom: 6 * k }}>
            <View pointerEvents="none" style={{ position: 'absolute', top: -20 * k, left: 0, right: 0, height: 180 * k }}>
              <Confetti width={winW - 40 * k} height={180 * k} />
            </View>
            <CheckPop size={44 * k} color="#12301F" bg="#4ADE80" />
            <Text style={[txt, { fontFamily: fontBold, fontSize: 20 * k, lineHeight: 26 * k }]}>Усе куплено</Text>
            <Text balance style={[txt, { fontSize: 13 * k, color: t.textSoft, textAlign: 'center' }]}>{spent > 0 ? `Приблизно ${uah(spent)}. ` : ''}Продукти вже в холодильнику, можна готувати.</Text>
          </View>
        )}

        {(<>
        <View style={{ flexDirection: 'row', gap: 6 * k, marginTop: 12 * k }}>
          {(
            [
              [0, 'Цей тиждень'],
              [1, 'Наступний'],
            ] as const
          ).map(([w, label]) => (
            <Tap key={w} onPress={() => w !== week && (ease(), setWeek(w), setWave((n) => n + 1), setInfo(''))} accessibilityRole="radio" accessibilityState={{ selected: week === w }} style={chip(week === w)}>
              <Text style={[txt, { fontSize: 12 * k }, week === w && { color: white, fontFamily: fontMedium }]}>{label}</Text>
            </Tap>
          ))}
          <View style={{ flex: 1 }} />
          {/* Whose prices the list shows: our estimate, or one supermarket's shelf prices. */}
          <View ref={whereRef} collapsable={false}>
            <Tap onPress={() => setPick(true)} accessibilityRole="button" accessibilityLabel={`Ціни: ${where === 'all' ? 'усі магазини' : where}`} style={[chip(false), { flexDirection: 'row', gap: 5 * k, paddingHorizontal: 10 * k }]}>
              <Icon name="shop" size={15 * k} color={t.text} />
              <Text style={[txt, { fontSize: 12 * k }]}>{where === 'all' ? 'Усі' : where}</Text>
              <Icon name="caretDown" size={11 * k} color={t.textSoft} soft={0} />
            </Tap>
          </View>
        </View>
        {tip && (
          <Tap onPress={() => (ease(), setWhere(tip.store))} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k, marginTop: 10 * k }}>
            <Icon name="coins" size={15 * k} color="#4ADE80" />
            <Text style={[txt, { flex: 1, fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft }]}>
              в {tip.store} дешевше на <Text style={{ color: '#4ADE80', fontFamily: fontMedium }}>~{uah(tip.save)}</Text> за {tip.n} {plural(tip.n)}, які є в обох магазинах
            </Text>
          </Tap>
        )}

        {/* Something of your own goes in first, like a new line in Notes. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 * k, marginTop: 14 * k }}>
          <Tap onPress={() => add()} accessibilityRole="button" accessibilityLabel="Додати" hitSlop={8} style={{ width: 19 * k, height: 19 * k, borderRadius: 10 * k, borderWidth: 1.5, borderColor: t.textSoft, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="plus" size={10 * k} color={t.textSoft} soft={0} />
          </Tap>
          <TextInput
            value={typed}
            onChangeText={setTyped}
            placeholder="Додати своє"
            placeholderTextColor={t.textSoft}
            returnKeyType="done"
            accessibilityLabel="Додати в список"
            onSubmitEditing={() => add()}
            onFocus={() => setTyping(true)}
            onBlur={() => setTimeout(() => setTyping(false), 200)}
            style={[txt, { flex: 1, height: 36 * k, outlineStyle: 'none' } as any]}
          />
        </View>
        {(typing || !!typed) && usual.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 * k, marginTop: 2 * k, marginBottom: 6 * k }}>
            {usual.map((name) => (
              <Tap key={name} onPress={() => add(name)} accessibilityRole="button" accessibilityLabel={`Додати: ${name}`} style={[chip(false), { flexDirection: 'row', gap: 5 * k }]}>
                <Icon name="plus" size={10 * k} color={t.textSoft} soft={0} />
                <Text style={[txt, { fontSize: 12 * k }]}>{name}</Text>
              </Tap>
            ))}
          </View>
        )}
        </>)}

        {incoming.length > 0 && (
          // Somebody sent their list: one tap puts the products into this one.
          <View style={{ marginTop: 8 * k, marginBottom: 6 * k, paddingLeft: 12 * k, borderLeftWidth: 2, borderLeftColor: '#4ADE80', gap: 6 * k }}>
            <Text style={[txt, { fontFamily: fontMedium }]}>Тобі надіслали {incoming.length} {plural(incoming.length)}</Text>
            <Text style={[txt, { fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft }]}>{incoming.map((x) => x.name.toLowerCase()).join(', ')}</Text>
            <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 2 * k }}>
              <Tap
                onPress={() => {
                  ease();
                  addShared(incoming);
                  setWave((n) => n + 1);
                  router.setParams({ add: '' });
                  toast('Додано до списку');
                }}
                accessibilityRole="button"
                style={[s.pill, { height: 44 * k, paddingHorizontal: 20 * k, backgroundColor: '#4ADE80' }]}
              >
                <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: '#12301F' }}>Додати в мій список</Text>
              </Tap>
              <Tap onPress={() => router.setParams({ add: '' })} accessibilityRole="button" style={[s.pill, { height: 44 * k, paddingHorizontal: 16 * k, backgroundColor: t.glass }]}>
                <Text style={[txt, { fontSize: 13 * k }]}>Не треба</Text>
              </Tap>
            </View>
          </View>
        )}

        {shop.length === 0 && (
          <View style={{ marginTop: 28 * k, alignItems: 'center', gap: 8 * k }}>
            <CheckPop size={34 * k} color={t.bg[0]} bg={ahead.length ? '#4ADE80' : t.glassStrong} />
            <Text balance style={[txt, { fontFamily: fontMedium, fontSize: 16 * k, lineHeight: 21 * k, textAlign: 'center' }]}>{ahead.length ? 'Усе для плану вже є вдома' : 'У плані немає страв попереду'}</Text>
            <Text balance style={[txt, { fontSize: 13 * k, opacity: 0.6, textAlign: 'center' }]}>
              {ahead.length ? 'Щойно в плані щось зміниться, продукти з’являться тут самі.' : 'Додай страви в план, і список складеться сам.'}
            </Text>
          </View>
        )}

        {groups.length > 0 && (
          // Categories one under another; the products of each category in two columns, like a Notes checklist.
          <View style={{ gap: 18 * k, marginTop: 10 * k }}>
            {groups.map(([sec, list], i) => (
              <ShopSection key={sec} title={cap(sec)} list={list} from={groups.slice(0, i).reduce((n, g) => n + g[1].length, 0)} {...row} />
            ))}
          </View>
        )}

        {spice.length > 0 && (
          <View style={{ marginTop: 18 * k }}>
            <Tap onPress={() => (ease(), setStaples((v) => !v))} accessibilityRole="button" accessibilityState={{ expanded: staples }} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k, minHeight: 44 * k }}>
              <View style={{ flex: 1 }}>
                <Text style={[txt, { fontSize: 13 * k, color: t.textSoft }]}>Мабуть, є вдома · {spice.filter((x) => !x.done).length}</Text>
                {!staples && <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft, opacity: 0.8 }}>{preview(spice)}</Text>}
              </View>
              <View style={{ transform: [{ rotate: staples ? '180deg' : '0deg' }] }}>
                <Icon name="caretDown" size={14 * k} color={t.textSoft} soft={0} />
              </View>
            </Tap>
            {staples && <ShopSection title="" list={spice} from={0} {...row} />}
          </View>
        )}
      </Page>

      {picked && (
        <View style={{ position: 'absolute', left: 20 * k, right: 20 * k, bottom: tabBar + 8 * k, flexDirection: 'row', gap: 6 * k }}>
          <Tap onPress={() => setPicked(null)} accessibilityRole="button" style={[s.pill, { height: 48 * k, paddingHorizontal: 14 * k, backgroundColor: 'rgba(58,58,60,0.96)' }]}>
            <Text style={{ fontFamily: font, fontSize: 12 * k, color: white }}>Скасувати</Text>
          </Tap>
          <Tap onPress={() => (buzz(), setPicked(new Set(sendable)))} accessibilityRole="button" style={[s.pill, { height: 48 * k, paddingHorizontal: 14 * k, backgroundColor: 'rgba(58,58,60,0.96)' }]}>
            <Text style={{ fontFamily: font, fontSize: 12 * k, color: white }}>Вибрати все</Text>
          </Tap>
          <Tap onPress={() => toSend.length && (send(toSend), setPicked(null))} accessibilityRole="button" accessibilityState={{ disabled: !toSend.length }} style={[s.pill, { flex: 1, height: 48 * k, backgroundColor: toSend.length ? '#4ADE80' : 'rgba(58,58,60,0.96)' }]}>
            <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: toSend.length ? '#12301F' : 'rgba(255,255,255,0.6)' }}>{toSend.length ? `Надіслати · ${toSend.length}` : 'Надіслати'}</Text>
          </Tap>
        </View>
      )}
      {!picked && main.length > 0 && (
        // The sum is always in sight; a tap opens the comparison of the supermarkets.
        <View pointerEvents="box-none" style={{ position: 'absolute', left: 20 * k, right: 20 * k, bottom: tabBar + 8 * k }}>
          <Tap
            to={0.98}
            onPress={() => setCompare(true)}
            accessibilityRole="button"
            accessibilityLabel="Сума і де купити дешевше"
            style={{
              height: 48 * k,
              borderRadius: 24 * k,
              paddingHorizontal: 18 * k,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8 * k,
              backgroundColor: 'rgba(58,58,60,0.96)',
              boxShadow: '0px 6px 20px rgba(0,0,0,0.35)',
              ...(Platform.OS === 'web' ? ({ backdropFilter: 'blur(22px)', WebkitBackdropFilter: 'blur(22px)' } as object) : null),
            }}
          >
            <View style={{ flex: 1 }}>
              {left.length ? (
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 * k }}>
                  {over <= 0 && <Text style={{ fontFamily: font, fontSize: 12 * k, color: 'rgba(255,255,255,0.6)' }}>{bought ? 'лишилось' : where === 'all' ? 'разом' : `у ${where}`}</Text>}
                  <Roll value={toPay} style={{ fontFamily: fontBold, fontSize: 16 * k, color: over > 0 ? NOTE : white, fontVariant: ['tabular-nums'] }} />
                </View>
              ) : (
                <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: white }}>Усе куплено</Text>
              )}
            </View>
            <Text style={{ fontFamily: font, fontSize: 12 * k, color: 'rgba(255,255,255,0.6)' }}>{over > 0 ? `бюджет +${uah(over)}` : missing ? `немає цін: ${missing}` : budget > 0 ? `бюджет ${uah(budget)}` : `куплено ${bought} з ${main.length}`}</Text>
            <View style={{ transform: [{ rotate: '180deg' }] }}>
              <Icon name="caretDown" size={12 * k} color="rgba(255,255,255,0.6)" soft={0} />
            </View>
          </Tap>
        </View>
      )}

      <Popover open={pick} onClose={() => setPick(false)} anchor={whereRef} width={250}>
        <Text style={{ fontFamily: font, fontSize: 12 * k, color: t.textSoft, marginTop: 6 * k, marginBottom: 2 * k }}>чиї ціни показати</Text>
        {(['all', ...STORES] as Where[]).map((w) => (
          <Tap key={w} onPress={() => (setWhere(w), setPick(false))} accessibilityRole="radio" accessibilityState={{ selected: where === w }} style={{ height: 44 * k, flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
            <Text style={[txt, { flex: 1, fontFamily: where === w ? fontMedium : font }]}>{w === 'all' ? 'Усі магазини' : w}</Text>
            {w !== 'all' && <Text style={[txt, { fontSize: 12 * k, color: t.textSoft }]}>~{uah(storeSum(left, w).sum)}</Text>}
            {where === w && <Icon name="check" size={16 * k} color="#4ADE80" />}
          </Tap>
        ))}
      </Popover>

      <Sheet open={order} onClose={() => setOrder(false)}>
        <Text style={[txt, { fontFamily: fontBold, fontSize: 18 * k, lineHeight: 24 * k }]}>Порядок відділів</Text>
        <Text style={[txt, { fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft, marginTop: 2 * k, marginBottom: 6 * k }]}>Перетягни відділи так, як ідеш своїм магазином. Список буде в цьому порядку.</Text>
        <DragOrder list={sections} onChange={setSecOrder} />
      </Sheet>

      <Sheet open={compare} onClose={() => setCompare(false)}>
        <View style={{ gap: 6 * k, paddingBottom: 8 * k }}>
          <Text style={[txt, { opacity: 0.6, fontSize: 13 * k }]}>{bought ? 'залишилось купити' : 'продукти на тиждень'}{where === 'all' ? '' : ` · ціни ${where}`}</Text>
          <Text style={[txt, { fontFamily: fontBold, fontSize: 24 * k, lineHeight: 28 * k }]}>~{uah(toPay)}</Text>
          {sumKcal(main) > 0 &&
            (premium ? (
              <Text style={[txt, { fontSize: 12 * k, opacity: 0.6 }]}>у списку ~{Math.round(sumKcal(main)).toLocaleString('uk-UA')} ккал</Text>
            ) : null)}
          <Text style={[txt, { fontSize: 12 * k, lineHeight: 16 * k, opacity: 0.6 }]}>Пачки й банки пораховано цілими. Спеції, олія і те, що дописано вручну, в суму не входять.</Text>
          {/* A weekly limit: the sum above the tab bar turns amber when the list goes over it. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k, marginTop: 6 * k, paddingTop: 10 * k, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border }}>
            <Text style={[txt, { flex: 1 }]}>Бюджет на тиждень</Text>
            <TextInput
              defaultValue={budget ? String(budget) : ''}
              onChangeText={(v) => setBudget(Number(v.replace(/\D/g, '')))}
              keyboardType="number-pad"
              placeholder="без ліміту"
              placeholderTextColor={t.textSoft}
              maxLength={6}
              accessibilityLabel="Бюджет на тиждень, грн"
              style={[txt, { width: 110 * k, height: 44 * k, borderRadius: 14 * k, backgroundColor: t.glass, textAlign: 'center', outlineStyle: 'none' } as any]}
            />
            <Text style={[txt, { color: t.textSoft }]}>грн</Text>
          </View>
          {over > 0 && <Text style={[txt, { fontSize: 12 * k, color: NOTE }]}>Список разом із купленим на {uah(over)} більший за бюджет.</Text>}
          <WhereToBuy list={left} />
          {bought > 0 && <Text style={[txt, { fontSize: 12 * k, opacity: 0.6, marginTop: 4 * k }]}>куплене вже в холодильнику</Text>}
        </View>
      </Sheet>
    </View>
  );
}

// The store sections as rows that are dragged up and down with a finger. The row under the finger
// follows it; the others step aside as it passes their middle.
function DragOrder({ list, onChange }: { list: string[]; onChange: (next: string[]) => void }) {
  const k = useScale();
  const t = useTheme();
  const H = 50 * k;
  const [drag, setDrag] = useState<{ sec: string; dy: number } | null>(null);
  const live = useRef({ list, from: 0, at: 0, onChange });
  useEffect(() => {
    live.current.list = list;
    live.current.onChange = onChange;
  });
  // One responder per section, made once; `live` is only read inside the gesture callbacks.
  // eslint-disable-next-line react-hooks/refs
  const [pans] = useState(() =>
    Object.fromEntries(
      SECTIONS.map((sec) => [
        sec,
        PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onPanResponderTerminationRequest: () => false,
          onPanResponderGrant: () => {
            const i = live.current.list.indexOf(sec);
            live.current.from = i;
            live.current.at = i;
            buzz();
            setDrag({ sec, dy: 0 });
          },
          onPanResponderMove: (_, g) => {
            const { from, list: cur } = live.current;
            let at = live.current.at;
            // The finger's offset from where the row sits now.
            let off = g.dy - (at - from) * H;
            while (off > H / 2 && at < cur.length - 1) {
              at++;
              off -= H;
            }
            while (off < -H / 2 && at > 0) {
              at--;
              off += H;
            }
            if (at !== live.current.at) {
              const next = cur.filter((x) => x !== sec);
              next.splice(at, 0, sec);
              live.current.at = at;
              live.current.list = next;
              ease();
              buzz();
              live.current.onChange(next);
            }
            setDrag({ sec, dy: off });
          },
          onPanResponderRelease: () => (ease(), setDrag(null)),
          onPanResponderTerminate: () => setDrag(null),
        }).panHandlers,
      ]),
    ),
  );
  return (
    <View>
      {list.map((sec) => {
        const on = drag?.sec === sec;
        return (
          <View
            key={sec}
            {...pans[sec]}
            accessibilityLabel={`${sec}: перетягни, щоб змінити порядок`}
            style={[
              { height: H - 6 * k, marginBottom: 6 * k, borderRadius: 14 * k, paddingHorizontal: 14 * k, flexDirection: 'row', alignItems: 'center', gap: 10 * k, backgroundColor: on ? t.glassStrong : t.glass, zIndex: on ? 2 : 0, transform: [{ translateY: on ? drag.dy : 0 }, { scale: on ? 1.02 : 1 }] },
              Platform.OS === 'web' && ({ touchAction: 'none', cursor: 'grab', userSelect: 'none' } as any),
            ]}
          >
            <Text style={{ flex: 1, fontFamily: on ? fontMedium : font, fontSize: 14 * k, color: t.text }}>{cap(sec)}</Text>
            {/* Three short lines: the usual sign of a row that can be dragged. */}
            <View style={{ gap: 3 * k }}>
              {[0, 1, 2].map((n) => (
                <View key={n} style={{ width: 16 * k, height: 1.5, borderRadius: 1, backgroundColor: t.textSoft }} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const sumKcal = (list: ShopItem[]) => list.reduce((a, x) => a + (itemKcal(x) ?? 0), 0);
// "сіль, олія, паприка і ще 5": as many names as fit a line.
function preview(list: ShopItem[]) {
  const names = list.filter((x) => !x.done).map((x) => x.name.toLowerCase());
  const shown: string[] = [];
  for (const n of names) {
    if ([...shown, n].join(', ').length > 30) break;
    shown.push(n);
  }
  const rest = names.length - shown.length;
  return shown.join(', ') + (rest > 0 ? ` і ще ${rest}` : '');
}

// How much of the list is bought: a thin bar that grows with every tick. When nothing is left to buy,
// "Усе куплено" pops in under it.
function Progress({ done, all }: { done: number; all: number }) {
  const k = useScale();
  const t = useTheme();
  const part = all ? done / all : 0;
  const [v] = useState(() => new Animated.Value(part));
  useEffect(() => {
    Animated.timing(v, { toValue: part, duration: 420, easing: EASE, useNativeDriver: false }).start();
  }, [part, v]);
  return (
    <View style={{ marginTop: 10 * k }}>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: all, now: done }} style={{ height: 4 * k, borderRadius: 4, backgroundColor: t.glassStrong, overflow: 'hidden' }}>
        <Animated.View style={{ height: 4 * k, borderRadius: 4, backgroundColor: '#4ADE80', width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </View>
    </View>
  );
}

// The sum rolls to its new value instead of jumping.
function Roll({ value, style }: { value: number; style: any }) {
  const [v] = useState(() => new Animated.Value(0));
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = v.addListener((x) => setShown(x.value));
    return () => v.removeListener(id);
  }, [v]);
  useEffect(() => {
    Animated.timing(v, { toValue: value, duration: 520, easing: EASE, useNativeDriver: false }).start();
  }, [value, v]);
  return <Text style={style}>~{uah(shown)}</Text>;
}

// Round checkbox as in Apple Notes: an empty ring, filled with a tick once bought.
function NoteCheck({ on, size, color }: { on: boolean; size: number; color?: string }) {
  const t = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: on ? 0 : 1.5,
        borderColor: t.textSoft,
        backgroundColor: on ? (color ?? t.text) : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {on && <Text style={{ color: t.bg[0], fontSize: size * 0.62, lineHeight: size * 0.8, fontFamily: fontBold }}>✓</Text>}
    </View>
  );
}

// One category: its name in grey, then its products in two columns. What is still to buy comes first;
// bought items sink to the bottom of the same category, greyed. A tap on a product's name opens a
// line under its row: which dishes it is for.
type RowProps = {
  premium: boolean;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  wave: number;
  fresh: string;
  priceOf: (x: ShopItem) => number | null;
  info: string;
  onInfo: (id: string) => void;
  usesOf: (x: ShopItem) => string[];
  picked: Set<string> | null;
  lit: Set<string> | null;
  onPick: (id: string) => void;
  onNote: (id: string, note: string) => void;
  restOf: (x: ShopItem) => { rest: number; ideas: { id: string; name: string }[] } | null;
  onOrder: () => void;
};
// Each section of the shop has its own sign and colour, so the eye finds it without reading.
const SEC_LOOK: Record<string, [Parameters<typeof Icon>[0]['name'], string]> = {
  'овочі й фрукти': ['carrot', '#FF9F45'],
  'м’ясо й риба': ['fish', '#FF8FA3'],
  'молочне й яйця': ['cheese', '#FFD166'],
  'крупи, хліб, бобові': ['bread', '#D9A066'],
  'зелень, соуси, спеції': ['pepper', '#4ADE80'],
  інше: ['basket', '#9DB4FF'],
};
function ShopSection({ title, list, from, ...p }: { title: string; list: ShopItem[]; from: number } & RowProps) {
  const k = useScale();
  const t = useTheme();
  const todo = list.filter((x) => !x.done);
  // In the shop only what is still to buy stays in sight.
  const sorted = [...todo, ...list.filter((x) => x.done)];
  if (!sorted.length) return null;
  const look = SEC_LOOK[title.toLowerCase()] ?? SEC_LOOK['інше'];
  const rows: ShopItem[][] = [];
  const cols = 2;
  for (let i = 0; i < sorted.length; i += cols) rows.push(sorted.slice(i, i + cols));
  return (
    <View>
      {!!title && (
        // A tap on a section's name opens the order of the sections.
        <Tap onPress={p.onOrder} accessibilityRole="button" accessibilityLabel={`${title}: змінити порядок відділів`} hitSlop={{ top: 8, bottom: 8 }} style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6 * k, marginBottom: 6 * k }}>
          <Icon name={look[0]} size={17 * k} color={look[1]} soft={0.35} />
          <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, lineHeight: 18 * k, color: t.text }}>{title}</Text>
          {todo.length > 0 && <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 18 * k, color: t.textSoft }}>{todo.length}</Text>}
        </Tap>
      )}
      {rows.map((row, i) => {
        const open = row.find((x) => x.id === p.info);
        const uses = open ? p.usesOf(open) : [];
        const buy = open ? buyOf(open) : null;
        const rest = open ? p.restOf(open) : null;
        return (
          <View key={`${p.wave}:${row.map((x) => x.id).join('|')}`}>
            <View style={{ flexDirection: 'row', gap: 10 * k }}>
              {row.map((x) => (
                <ShopRow key={x.id} x={x} onToggle={p.onToggle} onRemove={p.onRemove} wait={p.wave ? Math.min(900, (from / 2 + i) * 45) : -1} fresh={!x.done && x.name === p.fresh} price={p.priceOf(x)} open={x.id === p.info} onInfo={p.onInfo} pick={p.picked ? p.picked.has(x.id) : null} onPick={p.onPick} dim={!!p.lit && !(x.key && p.lit.has(x.key))} />
              ))}
              {row.length === 1 && cols === 2 && <View style={{ flex: 1 }} />}
            </View>
            {open && (
              <View style={{ marginTop: 2 * k, marginBottom: 8 * k, paddingLeft: 12 * k, borderLeftWidth: 2, borderLeftColor: t.glassStrong, gap: 2 * k }}>
                <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 16 * k, color: t.text }}>
                  {cap(open.name.toLowerCase())}
                  {open.unit !== 'є' ? `: треба ${fmtQty(open.qty, open.unit)}${buy && buy.total !== open.qty ? `, купуємо ${buy.label}${open.unit === 'шт' && buy.label.endsWith('шт') ? '' : ` (${fmtQty(buy.total, open.unit)})`}` : ''}` : ''}
                </Text>
                {uses.length > 0 ? (
                  uses.map((u) => (
                    <Text key={u} style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft }}>{u}</Text>
                  ))
                ) : (
                  <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft }}>{open.from === 'shared' ? 'надіслано тобі' : 'додано вручну'}</Text>
                )}
                {rest && (
                  <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft }}>
                    лишиться {fmtQty(rest.rest, open.unit)}
                    {rest.ideas.length > 0 ? ', вистачить на: ' : ''}
                    {rest.ideas.map((r, n) => (
                      <Text key={r.id} onPress={() => router.push(`/recipe/${r.id}`)} accessibilityRole="link" style={{ color: t.text, textDecorationLine: 'underline' }}>
                        {r.name.toLowerCase()}
                        {n < rest.ideas.length - 1 ? ', ' : ''}
                      </Text>
                    ))}
                  </Text>
                )}
                {/* A few words for yourself or for whoever goes shopping. */}
                <TextInput
                  key={open.id}
                  defaultValue={open.note ?? ''}
                  onChangeText={(v) => p.onNote(open.id, v)}
                  placeholder="Примітка: який саме брати"
                  placeholderTextColor={t.textSoft}
                  maxLength={60}
                  returnKeyType="done"
                  accessibilityLabel={`Примітка: ${open.name}`}
                  style={{ fontFamily: font, fontSize: 12 * k, color: NOTE, height: 36 * k, outlineStyle: 'none' } as any}
                />
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

// One product. Tapping it pops the tick in, a line runs through the name, the row fades, then the
// item moves to the bottom of its category and fades back in there. A swipe to the left removes it.
// `wait` >= 0 means the list was just counted: the row drops in after that many ms. `fresh` is an
// item just typed in by hand: it flies in from below.
function ShopRow({ x, onToggle, onRemove, wait, fresh, price, open, onInfo, pick, onPick, dim }: { x: ShopItem; onToggle: (id: string) => void; onRemove: (id: string) => void; wait: number; fresh: boolean; price: number | null; open: boolean; onInfo: (id: string) => void; pick: boolean | null; onPick: (id: string) => void; dim: boolean }) {
  const k0 = useScale();
  const k = k0;
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [fade] = useState(() => new Animated.Value(wait >= 0 || fresh ? 0 : 1));
  const [fly] = useState(() => new Animated.Value(fresh ? 0 : 1));
  const [strike] = useState(() => new Animated.Value(0));
  const [dx] = useState(() => new Animated.Value(0));
  const [gone, setGone] = useState(false); // swiped off the screen
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
      onPanResponderMove: (_, g) => dx.setValue(Math.min(0, g.dx)),
      onPanResponderRelease: (_, g) => {
        if (g.dx < -64 || g.vx < -0.8) {
          buzz();
          Animated.timing(dx, { toValue: -width, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: ND }).start(() => setGone(true));
        } else Animated.spring(dx, { toValue: 0, friction: 7, tension: 120, useNativeDriver: ND }).start();
      },
      onPanResponderTerminate: () => Animated.spring(dx, { toValue: 0, friction: 7, tension: 120, useNativeDriver: ND }).start(),
    }),
  );
  useEffect(() => {
    if (gone) onRemove(x.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gone]);
  useEffect(() => {
    if (fresh) {
      Animated.parallel([
        Animated.timing(fade, { toValue: 1, duration: 200, useNativeDriver: ND }),
        Animated.spring(fly, { toValue: 1, friction: 6, tension: 90, useNativeDriver: ND }),
      ]).start();
    } else if (wait >= 0) Animated.timing(fade, { toValue: 1, duration: 320, delay: wait, easing: EASE, useNativeDriver: ND }).start();
    // Only on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [pop] = useState(() => new Animated.Value(1));
  const busy = useRef(false);
  const [flip, setFlip] = useState(false); // the tick changes right away, the row moves after the fade
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    // Arrived at its new place: slide in from a little lower and fade up.
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [x.done, fade]);

  const press = () => {
    // While choosing what to send, a tap picks the product instead of ticking it.
    if (pick !== null) return x.done ? undefined : (buzz(), onPick(x.id));
    if (busy.current) return;
    busy.current = true;
    setFlip(true);
    buzz();
    if (!x.done) Animated.timing(strike, { toValue: 1, duration: 200, easing: EASE, useNativeDriver: ND }).start();
    pop.setValue(0.5);
    // The pop runs on its own: a spring takes a while to settle and the move shouldn't wait for it.
    Animated.spring(pop, { toValue: 1, friction: 4, tension: 220, useNativeDriver: true }).start();
    Animated.timing(fade, { toValue: 0, duration: 220, delay: 160, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
      busy.current = false;
      setFlip(false);
      onToggle(x.id);
    });
  };

  const txt = { fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k, color: t.text };
  const small = { fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft };
  // One caption line: how much to buy (whole packs where the product is sold packed) and what it costs.
  const qty = buyOf(x)?.label ?? fmtQty(x.qty, x.unit);
  const cost = price !== null ? `${Math.round(price)} грн` : '';
  const slide = fade.interpolate({ inputRange: [0, 1], outputRange: [6 * k, 0] });
  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', opacity: Animated.multiply(Animated.multiply(fade, dim ? 0.22 : 1), dx.interpolate({ inputRange: [-160, 0], outputRange: [0.2, 1], extrapolate: 'clamp' })) },
        { transform: [{ translateX: dx }, { translateY: Animated.add(slide, fly.interpolate({ inputRange: [0, 1], outputRange: [36 * k, 0] })) }, { scale: fly.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] },
        Platform.OS === 'web' && ({ touchAction: 'pan-y' } as any),
      ]}
    >
      {/* The ring and the picture tick the product off; its name opens what it is for. */}
      <Tap
        to={0.94}
        onPress={press}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: x.done }}
        accessibilityLabel={x.name}
        hitSlop={{ top: 4, bottom: 4, left: 8 }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 7 * k, paddingVertical: 6 * k }}
      >
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          <NoteCheck on={pick !== null && !x.done ? pick : x.done !== flip} size={19 * k} color={pick ? '#4ADE80' : undefined} />
        </Animated.View>
        <View style={{ opacity: x.done ? 0.4 : 1 }}>
          <View style={{ borderRadius: 100, overflow: 'hidden' }}>
            <ProductTile size={30 * k} name={x.name} k={x.key} />
          </View>
        </View>
      </Tap>
      <Tap to={0.985} onPress={() => (!x.done && pick === null ? onInfo(x.id) : press())} accessibilityRole="button" accessibilityLabel={!x.done ? `Для чого: ${x.name}` : x.name} accessibilityState={{ expanded: open }} style={{ flex: 1, minWidth: 0, paddingVertical: 6 * k, paddingLeft: 3 * k }}>
        <View style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
          <Text style={[txt, open && { fontFamily: fontMedium }, x.done && { color: t.textSoft, textDecorationLine: 'line-through' }]}>{cap(x.name.toLowerCase())}</Text>
          {!x.done && <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 7 * k, height: 1.2, backgroundColor: t.text, transformOrigin: 'left', opacity: strike.interpolate({ inputRange: [0, 0.05], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scaleX: strike }] }} />}
        </View>
        {(!!qty || !!cost) && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 6 * k, opacity: x.done ? 0.6 : 1 }}>
            <Text style={small}>{qty}</Text>
            {!!cost && <Text style={[small, { color: t.text, opacity: 0.85 }]}>{cost}</Text>}
          </View>
        )}
        {!!x.note && !open && <Text style={[small, { color: NOTE }, x.done && { opacity: 0.6 }]}>{x.note}</Text>}
      </Tap>
      {!x.key && !x.done && (
        <Tap onPress={() => onRemove(x.id)} hitSlop={10} accessibilityRole="button" accessibilityLabel={`Видалити: ${x.name}`}>
          <Text style={small}>✕</Text>
        </Tap>
      )}
    </Animated.View>
  );
}

// Where the list is cheapest: each supermarket's sum on the lines both have, and the cheapest split.
function WhereToBuy({ list }: { list: ShopItem[] }) {
  const k = useScale();
  const t = useTheme();
  const st = storeTotals(list);
  if (!st.count) return null;
  const txt = { fontFamily: font, fontSize: 14 * k, lineHeight: 18.7 * k, color: t.text };
  const small = { fontFamily: font, fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft };
  const [best, other] = st.bothSums;
  return (
    <View style={{ marginTop: 10 * k, paddingTop: 12 * k, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: t.border, gap: 6 * k }}>
      <Text style={[txt, { fontFamily: fontBold, fontSize: 16 * k }]}>Де купити дешевше</Text>
      {st.per.map((p) => (
        <View key={p.store} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 * k }}>
          <Text style={[txt, { fontFamily: fontMedium }]}>{p.store}</Text>
          <Text style={[txt, { opacity: 0.8 }]}>
            ~{uah(p.sum)} · є {p.have} з {st.count}
          </Text>
        </View>
      ))}
      {st.both > 0 && best && other && (
        <Text style={small}>
          За {st.both} {plural(st.both)}, які є в обох: {best.store} дешевше на ~{uah(other.sum - best.sum)}.
        </Text>
      )}
      <Text style={small}>Якщо брати кожен продукт там, де він дешевший: ~{uah(st.splitSum)}.</Text>
      <Text style={small}>Ціни з каталогів АТБ і Varus у Києві на {STORE_DATE.split('-').reverse().join('.')}.</Text>
    </View>
  );
}

const s = StyleSheet.create({
  pill: { borderRadius: 100, alignItems: 'center', justifyContent: 'center' },
  chip: { borderRadius: 100, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});

// Pick one of three fridges: the photo of each, its name and one line on what it is.
function ModelSheet({ open, onClose, anchor }: { open: boolean; onClose: () => void; anchor: RefObject<Measurable | null> }) {
  const k = useScale();
  const t = useTheme();
  const { fridgeModel, setFridgeModel } = useStore();
  return (
    <Popover open={open} onClose={onClose} anchor={anchor} width={330}>
      <Text style={{ fontFamily: fontBold, fontSize: 17 * k, color: t.text, marginTop: 6 * k, marginBottom: 10 * k }}>Який у тебе холодильник?</Text>
      <View style={{ gap: 8 * k, marginBottom: 8 * k }}>
        {MODEL_NAMES.map(([m, name, line]) => {
          const on = fridgeModel === m;
          return (
            <Tap
              key={m}
              onPress={() => {
                setFridgeModel(m);
                onClose();
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12 * k, padding: 10 * k, borderRadius: 16 * k, borderWidth: 1.5, borderColor: on ? t.text : 'rgba(127,127,127,0.35)', opacity: pressed ? 0.7 : 1 })}
            >
              <Image source={MODEL_IMG[m]} style={{ width: 54 * k, height: 58 * k }} contentFit="contain" />
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: fontMedium, fontSize: 15.5 * k, color: t.text }}>{name}</Text>
                <Text style={{ fontFamily: font, fontSize: 12 * k, color: t.textSoft, marginTop: 2 * k }}>{line}</Text>
              </View>
              {on && <Text style={{ fontFamily: fontMedium, fontSize: 16 * k, color: t.text }}>✓</Text>}
            </Tap>
          );
        })}
      </View>
    </Popover>
  );
}
