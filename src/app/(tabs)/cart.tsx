import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { RefObject, useEffect, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, LayoutAnimation, PanResponder, Platform, Share, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { FridgeStage, MODEL_IMG, MODEL_NAMES } from '../../components/FridgeStage';
import { Glass } from '../../components/Glass';
import { Page } from '../../components/Page';
import { ReceiptSheet } from '../../components/Receipt';
import { Scanner } from '../../components/Scanner';
import { Sheet } from '../../components/Sheet';
import { Measurable, Popover } from '../../components/Popover';
import { useScale } from '../../components/scale';
import { useStore } from '../../components/store';
import { byId, dayKey, DAYS, sortPlan, weekKey } from '../../data';
import { Dish } from '../../components/Cover';
import { expiryLabel, FridgeItem, fmtQty, guessKey, haveOf, INGREDIENTS, needsOf, Section, SECTIONS, ShopItem, slotId, Unit } from '../../data/pantry';
import { uah } from '../../data/prices';
import { cheapest, itemKcal, itemPrice, shareText, storeTotals, totals } from '../../data/shoplist';
import { STORE_DATE } from '../../data/storePrices';
import { cap, font, fontLight, fontMedium, sage, shelf, useTheme, fontBold } from '../../theme';
import { ProductTile } from '../../components/ProductTile';
import { CheckPop, EASE, ND, Tap, toast } from '../../components/motion';

const white = '#FFFFFF';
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

// One filled pill for the main action of a screen; `ghost` is the outlined pill for the rest.
function Button({ label, onPress, ghost }: { label: string; onPress: () => void; ghost?: boolean }) {
  const k = useScale();
  const t = useTheme();
  const body = { height: (ghost ? 36 : 44) * k, paddingHorizontal: (ghost ? 16 : 20) * k, alignItems: 'center' as const, justifyContent: 'center' as const };
  const text = <Text style={{ fontFamily: fontMedium, fontSize: (ghost ? 13 : 15) * k, color: ghost ? t.text : white }}>{label}</Text>;
  return (
    <Tap onPress={onPress} accessibilityRole="button" style={({ pressed }) => ({ })}>
      {ghost ? (
        // The second action is an outline, the same as every other secondary button in the app.
        <View style={[s.pill, body, { borderWidth: 1, borderColor: t.textSoft }]}>{text}</View>
      ) : (
        <View style={[s.pill, body, { backgroundColor: sage }]}>{text}</View>
      )}
    </Tap>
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
  const soon = fridge.filter((x) => expiryLabel(x.expires)?.soon).sort(byExpiry);
  const rest = fridge.filter((x) => !soon.includes(x));
  // The fridge picture above already shows what spoils soon and the list of everything in it; here
  // only what came from the shopping list, receipts or the scanner, in one list by expiry.
  const groups: [string, FridgeItem[]][] = [['з покупок і чеків', [...soon, ...rest.sort(byExpiry)]]];

  return (
    <>
      {/* Unbounded is a wide font: on most phones the title and the button don't fit on one line,
          so the button moves under the title instead of running off the screen. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 * k }}>
        <Text style={[txt, { fontFamily: fontBold, fontSize: 24.5 * k, lineHeight: 28 * k }]}>Холодильник</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k }}>
          <Tap
            ref={modelsBtn as any}
            onPress={() => setModels(true)}
            accessibilityRole="button"
            style={({ pressed }) => ({ borderWidth: 1, borderColor: t.text, borderRadius: 100, paddingHorizontal: 14 * k, height: 36 * k, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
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
            <Text style={[txt, { fontSize: 11.5 * k, lineHeight: 14 * k, opacity: plus && !premium ? 1 : 0.6 }]}>{sub}</Text>
          </Tap>
        ))}
      </Popover>
      <ModelSheet open={models} onClose={() => setModels(false)} anchor={modelsBtn} />
      {fridge.length > 0 && (
        <Text style={[txt, { opacity: 0.6, fontSize: 12.2 * k, marginTop: 2 * k }]}>
          {`${fridge.length} ${plural(fridge.length)} з покупок${soon.length ? ` · ${soon.length} скоро зіпсується` : ''}`}
        </Text>
      )}
      <FridgeStage ask={ask} />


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
                    {exp && <Text style={[txt, { fontSize: 11.5 * k, lineHeight: 13 * k }, exp.soon ? { color: warn } : { opacity: 0.6 }]}>{exp.text}</Text>}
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
  const { addFridge, updateFridge, removeFridge } = useStore();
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
  const chip = (on: boolean) => [s.chip, { height: 34 * k, paddingHorizontal: 14 * k, backgroundColor: on ? sage : 'transparent', borderColor: on ? sage : t.textSoft }];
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
          <Tap
            onPress={() => {
              ease();
              removeFridge(cur.id);
              onClose();
            }}
            accessibilityRole="button"
            hitSlop={8}
            style={{ alignSelf: 'center', marginTop: 14 * k }}
          >
            <Text style={[txt, { color: t.textSoft }]}>закінчилось, прибрати</Text>
          </Tap>
        )}
      </KeyboardAvoidingView>
    </Sheet>
  );
}

export function ShopList() {
  const k = useScale();
  const t = useTheme();
  const { shop, makeList, toggleShop, addShop, removeShop, restoreShop, premium, showPaywall, plan, cooked, fridge } = useStore();
  // For the empty list: the dishes still ahead this week and how many products they need beyond the fridge.
  const [now] = useState(() => new Date());
  const todayIdx = (now.getDay() + 6) % 7;
  const ahead = sortPlan(plan).filter((p) => DAYS.indexOf(p.day) >= todayIdx && !(cooked[weekKey(0)] ?? []).includes(slotId(p)) && byId(p.recipe));
  const need = new Map<string, number>();
  for (const p of ahead) for (const [key, qty] of needsOf(p.recipe)) need.set(key, (need.get(key) ?? 0) + qty);
  const toBuy = [...need].filter(([key, qty]) => INGREDIENTS[key] && haveOf(fridge, key) < qty).length;
  const [week, setWeek] = useState<0 | 1>(0);
  const [typed, setTyped] = useState('');
  const [receipt, setReceipt] = useState(false);
  // `wave` is on for a moment after the list is counted (and when the tab opens): rows drop in one
  // after another. `fresh` is the name just typed in by hand: that row flies in from below.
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
  const sum = totals(shop);
  const recount = (w: 0 | 1 = week) => {
    ease();
    makeList(w);
    setWave((n) => n + 1);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };
  const share = () => {
    buzz();
    // The system share sheet lists Telegram, Viber, WhatsApp, Messages and the rest.
    Share.share({ message: shareText(shop) }).catch(() => {});
  };
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 18.7 * k, color: t.text };
  const left = shop.filter((x) => !x.done).length;
  const bought = shop.length - left;
  // Swiped away: the item leaves, and the toast offers to put it back.
  const remove = (id: string) => {
    const index = shop.findIndex((x) => x.id === id);
    if (index < 0) return;
    const item = shop[index];
    ease();
    removeShop(id);
    toast(`Видалено: ${item.name.toLowerCase()}`, 'ok', { label: 'Скасувати', run: () => (ease(), restoreShop(item, index)) });
  };

  const groups = SECTIONS.map((sec): [Section, ShopItem[]] => [sec, shop.filter((x) => x.sec === sec)]).filter(([, l]) => l.length);
  const chip = (on: boolean) => [s.chip, { height: 36 * k, paddingHorizontal: 14 * k, backgroundColor: on ? sage : 'transparent', borderColor: on ? sage : t.textSoft }];

  return (
    <>
      <Text style={[txt, { fontFamily: fontBold, fontSize: 24.5 * k, lineHeight: 28 * k }]}>Список покупок</Text>
      <Text style={[txt, { opacity: 0.6 }]}>{shop.length ? `купити ${left}${bought ? ` · куплено ${bought}` : ''}` : 'порахую все для плану тижня'}</Text>
      {shop.length > 0 && <Progress done={bought} all={shop.length} />}

      <View style={{ flexDirection: 'row', gap: 6 * k, marginTop: 12 * k }}>
        {(
          [
            [0, 'Цей тиждень'],
            [1, 'Наступний'],
          ] as const
        ).map(([w, label]) => (
          <Tap key={w} onPress={() => (setWeek(w), shop.length > 0 && w !== week && recount(w))} accessibilityRole="radio" accessibilityState={{ selected: week === w }} style={chip(week === w)}>
            <Text style={[txt, { fontSize: 13 * k }, week === w && { color: white, fontFamily: fontMedium }]}>{label}</Text>
          </Tap>
        ))}
      </View>
      {shop.length === 0 && (
        <>
          {/* Not an empty page: what is planned next and how much there is to buy for it. */}
          {week === 0 && ahead.length > 0 && (
            <View style={{ marginTop: 16 * k, borderRadius: 20 * k, backgroundColor: shelf, padding: 14 * k, gap: 10 * k }}>
              <Text style={{ fontFamily: fontLight, fontSize: 12 * k, color: 'rgba(255,255,255,0.6)' }}>
                попереду {ahead.length} {ahead.length % 10 === 1 && ahead.length % 100 !== 11 ? 'страва' : [2, 3, 4].includes(ahead.length % 10) && ![12, 13, 14].includes(ahead.length % 100) ? 'страви' : 'страв'} · докупити {toBuy} {plural(toBuy)}
              </Text>
              {ahead.slice(0, 3).map((p) => (
                <View key={slotId(p)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
                  <Dish recipe={byId(p.recipe)!} size={44 * k} />
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ fontFamily: fontMedium, fontSize: 14 * k, color: white }}>{byId(p.recipe)!.name}</Text>
                    <Text style={{ fontFamily: fontLight, fontSize: 11.5 * k, color: 'rgba(255,255,255,0.6)' }}>{DAYS.indexOf(p.day) === todayIdx ? 'сьогодні' : p.day.toLowerCase()} · {p.meal.toLowerCase()}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
          <View style={{ flexDirection: 'row', marginTop: 12 * k }}>
            <Button label="Скласти список" onPress={() => recount()} />
          </View>
          <Text style={[txt, { fontSize: 11.5 * k, lineHeight: 13.7 * k, opacity: 0.6, marginTop: 6 * k }]}>
            усі страви, які ще попереду, мінус те, що вже є в холодильнику
          </Text>
        </>
      )}

      {groups.length > 0 && (
        // Categories one under another; the products of each category in two columns, like a Notes checklist.
        <View style={{ gap: 18 * k, marginTop: 16 * k }}>
          {groups.map(([sec, list], i) => (
            <ShopSection key={sec} title={cap(sec)} list={list} premium={premium} onToggle={toggleShop} onRemove={remove} wave={wave} from={groups.slice(0, i).reduce((n, g) => n + g[1].length, 0)} fresh={fresh} />
          ))}
        </View>
      )}

      <TextInput
        value={typed}
        onChangeText={setTyped}
        placeholder="+ додати своє"
        placeholderTextColor={t.textSoft}
        returnKeyType="done"
        accessibilityLabel="Додати в список"
        onSubmitEditing={() => {
          if (!typed.trim()) return;
          ease();
          addShop(typed.trim());
          setFresh(typed.trim());
          toast('Додано до списку');
          setTyped('');
        }}
        style={[txt, { marginTop: 18 * k, height: 40 * k, outlineStyle: 'none' } as any]}
      />
      {bought > 0 && <Text style={[txt, { fontSize: 11.5 * k, opacity: 0.6, marginTop: 6 * k }]}>куплене вже в холодильнику</Text>}

      {shop.length > 0 && (
        <Glass radius={22} style={{ marginTop: 16 * k, padding: 16 * k, gap: 4 * k }}>
          <Text style={[txt, { opacity: 0.6, fontSize: 13 * k }]}>{sum.left < sum.all ? 'залишилось купити' : 'тиждень обійдеться'}</Text>
          <Roll value={sum.left} style={[txt, { fontFamily: fontBold, fontSize: 24.5 * k, lineHeight: 27.4 * k, fontVariant: ['tabular-nums'] }]} />
          {sum.left < sum.all && <Text style={[txt, { fontSize: 11.5 * k, opacity: 0.6 }]}>увесь список ~{uah(sum.all)}</Text>}
          {premium ? (
            sum.kcal > 0 && <Text style={[txt, { fontSize: 11.5 * k, opacity: 0.6 }]}>у списку ~{Math.round(sum.kcal).toLocaleString('uk-UA')} ккал</Text>
          ) : (
            <Tap onPress={() => showPaywall(true)} accessibilityRole="button" hitSlop={6}>
              <Text style={[txt, { fontSize: 11.5 * k, color: t.textSoft }]}>калорійність продуктів · Buzzcook+</Text>
            </Tap>
          )}
          {sum.unpriced > 0 && (
            <Text style={[txt, { fontSize: 10.1 * k, lineHeight: 12.2 * k, opacity: 0.5 }]}>без спецій, олії й того, що дописано вручну</Text>
          )}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 * k, marginTop: 8 * k }}>
            <Button label="Перерахувати" onPress={() => recount()} />
            <Button label="Поділитися" ghost onPress={share} />
            <Button label={premium ? 'Сфоткати чек' : 'Чек · Buzzcook+'} ghost onPress={() => (premium ? setReceipt(true) : showPaywall(true))} />
          </View>
        </Glass>
      )}

      {shop.length > 0 && <WhereToBuy />}
      <ReceiptSheet open={receipt} onClose={() => setReceipt(false)} />
    </>
  );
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
        <Animated.View style={{ height: 4 * k, borderRadius: 4, backgroundColor: t.text, width: v.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
      </View>
      {done === all && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 * k, marginTop: 10 * k }}>
          <CheckPop size={20 * k} color={t.bg[0]} bg={t.text} />
          <Text style={{ fontFamily: fontMedium, fontSize: 14.4 * k, color: t.text }}>Усе куплено</Text>
        </View>
      )}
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
function NoteCheck({ on, size }: { on: boolean; size: number }) {
  const t = useTheme();
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: on ? 0 : 1.5,
        borderColor: t.textSoft,
        backgroundColor: on ? t.text : 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {on && <Text style={{ color: t.bg[0], fontSize: size * 0.62, lineHeight: size * 0.8, fontFamily: fontBold }}>✓</Text>}
    </View>
  );
}

// One category: its name in grey, then its products in two columns. What is still to buy comes first;
// bought items sink to the bottom of the same category, greyed.
function ShopSection({
  title,
  list,
  premium,
  onToggle,
  onRemove,
  wave,
  from,
  fresh,
}: {
  title: string;
  list: ShopItem[];
  premium: boolean;
  onToggle: (id: string) => void;
  onRemove: (id: string) => void;
  wave: number;
  from: number;
  fresh: string;
}) {
  const k = useScale();
  const t = useTheme();
  const sorted = [...list.filter((x) => !x.done), ...list.filter((x) => x.done)];
  const rows: ShopItem[][] = [];
  for (let i = 0; i < sorted.length; i += 2) rows.push(sorted.slice(i, i + 2));
  return (
    <View>
      <Text style={{ fontFamily: font, fontSize: 13 * k, lineHeight: 17 * k, color: t.textSoft, marginBottom: 4 * k }}>{title}</Text>
      {rows.map((row, i) => (
        <View key={`${wave}:${row.map((x) => x.id).join('|')}`} style={{ flexDirection: 'row', gap: 10 * k }}>
          {row.map((x) => (
            <ShopRow key={x.id} x={x} premium={premium} onToggle={onToggle} onRemove={onRemove} wait={wave ? Math.min(900, (from / 2 + i) * 45) : -1} fresh={!x.done && x.name === fresh} />
          ))}
          {row.length === 1 && <View style={{ flex: 1 }} />}
        </View>
      ))}
    </View>
  );
}

// One product. Tapping it pops the tick in, a line runs through the name, the row fades, then the
// item moves to the bottom of its category and fades back in there. A swipe to the left removes it.
// `wait` >= 0 means the list was just counted: the row drops in after that many ms. `fresh` is an
// item just typed in by hand: it flies in from below.
function ShopRow({ x, premium, onToggle, onRemove, wait, fresh }: { x: ShopItem; premium: boolean; onToggle: (id: string) => void; onRemove: (id: string) => void; wait: number; fresh: boolean }) {
  const k = useScale();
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

  const txt = { fontFamily: font, fontSize: 11.5 * k, lineHeight: 14.4 * k, color: t.text };
  const small = { fontFamily: font, fontSize: 9.4 * k, lineHeight: 11.5 * k, color: t.textSoft };
  const best = cheapest(x);
  const price = itemPrice(x);
  // Short lines that don't wrap in a half-width column: amount (and calories), then store and price.
  const meta = [fmtQty(x.qty, x.unit), premium && itemKcal(x) !== null ? `${itemKcal(x)} ккал` : ''].filter(Boolean).join(' · ');
  const cost = best ? `${best.store} ~${uah(best.cost)}` : price !== null ? `~${uah(price)}` : '';
  const slide = fade.interpolate({ inputRange: [0, 1], outputRange: [6 * k, 0] });
  return (
    <Animated.View
      {...pan.panHandlers}
      style={[
        { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 4 * k, opacity: Animated.multiply(fade, dx.interpolate({ inputRange: [-160, 0], outputRange: [0.2, 1], extrapolate: 'clamp' })) },
        { transform: [{ translateX: dx }, { translateY: Animated.add(slide, fly.interpolate({ inputRange: [0, 1], outputRange: [36 * k, 0] })) }, { scale: fly.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }] },
        Platform.OS === 'web' && ({ touchAction: 'pan-y' } as any),
      ]}
    >
      <Tap
        to={0.985}
        onPress={press}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: x.done }}
        accessibilityLabel={x.name}
        style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 7 * k, paddingVertical: 5 * k }}
      >
        <Animated.View style={{ transform: [{ scale: pop }] }}>
          <NoteCheck on={x.done !== flip} size={19 * k} />
        </Animated.View>
        <View style={{ opacity: x.done ? 0.4 : 1 }}>
          <ProductTile size={26 * k} name={x.name} k={x.key} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <View style={{ alignSelf: 'flex-start', maxWidth: '100%' }}>
            <Text style={[txt, x.done && { color: t.textSoft, textDecorationLine: 'line-through' }]}>{cap(x.name.toLowerCase())}</Text>
            {!x.done && <Animated.View style={{ position: 'absolute', left: 0, right: 0, top: 7 * k, height: 1.2, backgroundColor: t.text, transformOrigin: 'left', opacity: strike.interpolate({ inputRange: [0, 0.05], outputRange: [0, 1], extrapolate: 'clamp' }), transform: [{ scaleX: strike }] }} />}
          </View>
          {!!meta && <Text style={[small, x.done && { opacity: 0.6 }]}>{meta}</Text>}
          {!!cost && <Text style={[small, x.done && { opacity: 0.6 }]}>{cost}</Text>}
        </View>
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
function WhereToBuy() {
  const k = useScale();
  const t = useTheme();
  const { shop } = useStore();
  const st = storeTotals(shop);
  if (!st.count) return null;
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 18.7 * k, color: t.text };
  const small = [txt, { fontSize: 11.5 * k, lineHeight: 14 * k, opacity: 0.6 }];
  const [best, other] = st.bothSums;
  const splitText = Object.entries(st.split)
    .map(([store, n]) => `${store}: ${n} ${plural(n!)}`)
    .join(' · ');
  return (
    <Glass radius={22} style={{ marginTop: 12 * k, padding: 16 * k, gap: 6 * k }}>
      <Text style={[txt, { fontFamily: fontBold, fontSize: 16.6 * k }]}>Де купити найдешевше</Text>
      {st.both > 0 && best && other && (
        <Text style={txt}>
          {best.store} дешевше на ~{uah(other.sum - best.sum)}: {uah(best.sum)} проти {uah(other.sum)} за {st.both} {plural(st.both)}, які є в обох
        </Text>
      )}
      {st.per.map((p) => (
        <View key={p.store} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 * k }}>
          <Text style={[txt, { fontFamily: fontMedium }]}>{p.store}</Text>
          <Text style={[txt, { opacity: 0.8 }]}>
            ~{uah(p.sum)} · є {p.have} з {st.count}
          </Text>
        </View>
      ))}
      <Text style={[txt, { marginTop: 4 * k }]}>Найвигідніше розділити: ~{uah(st.splitSum)}</Text>
      {!!splitText && <Text style={small}>{splitText}. Біля кожного продукту написано, де він дешевший.</Text>}
      <Text style={[...small, { fontSize: 10.1 * k }]}>ціни з каталогів АТБ і Varus у Києві на {STORE_DATE.split('-').reverse().join('.')}</Text>
    </Glass>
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
