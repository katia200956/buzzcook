import { router, useLocalSearchParams } from 'expo-router';
import { dur } from '../../data/dur';
import { ComponentRef, Fragment, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, Text, View } from 'react-native';
import { PullScroll } from '../../components/PullScroll';
import { Header, headerRoom } from '../../components/Header';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CoverTile, Dish, StripDish } from '../../components/Cover';
import { Screen } from '../../components/Screen';
import { useStore } from '../../components/store';
import { useScale } from '../../components/scale';
import { byId, DAYS, MEALS, Recipe, recipes, sortPlan, weekKey } from '../../data';
import { haveOf, needsOf, slotId } from '../../data/pantry';
import { passes, searchByName, searchByProducts } from '../../data/find';
import { hashtagsOf } from '../../data/labels';
import { dislikedIn } from '../../data/recommend';
import { FilterChips } from '../../components/FilterChips';
import { inSeason, offSeason } from '../../data/season';
import { ShelfPage } from '../../components/DishList';
import { cookGreen, fontMedium, shelf, useTheme, fontLight, fontBold } from '../../theme';
import { Enter, Tap } from '../../components/motion';

const CATS: [string, string][] = [
  ['Сніданок', '🍳 Сніданки'],
  ['Обід', '🍲 На обід'],
  ['Вечеря', '🌙 На вечерю'],
  ['Перекус', '🥪 Перекуси'],
  ['Гарнір', '🥔 Гарніри'],
  ['Десерт', '🍰 Десерти'],
];

// A fresh order for every visit: the same seed keeps tiles still while the person is on the page,
// a new seed (app opened again, or brought back from the background) deals other dishes.
const newSeed = () => (Math.random() * 0x7fffffff) | 0;
function mix(seed: number, id: string) {
  let h = seed ^ 0x9e3779b9;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 0x45d9f3b);
  return (h ^ (h >>> 15)) >>> 0;
}
function deal<T>(list: T[], seed: number, id: (x: T) => string): T[] {
  return list.map((x) => [mix(seed, id(x)), x] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}

// Home in the Apple Music layout: a big bold title with round buttons, a search field, then
// shelves of album-style recipe covers that scroll sideways. Search turns it into a plain result list.
export default function Home() {
  const k = useScale();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [more, setMore] = useState<{ title: string; list: Recipe[] } | null>(null);
  const open = (title: string, list: Recipe[]) => () => setMore({ title, list });
  const { rank, fridge, saved, filters, profile } = useStore();
  // A hashtag tapped on a recipe page arrives here as ?tag=курка and becomes the search.
  // `at` differs on every tap, so tapping the same hashtag again after clearing the search still works.
  const { tag, at } = useLocalSearchParams<{ tag?: string; at?: string }>();
  const [seenTag, setSeenTag] = useState('');
  if (tag && `${tag}:${at}` !== seenTag) {
    setSeenTag(`${tag}:${at}`);
    setQ(`#${tag}`);
  }
  const [seed, setSeed] = useState(newSeed);
  const away = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') away.current = true;
      else if (away.current) {
        away.current = false;
        setSeed(newSeed());
      }
    });
    return () => sub.remove();
  }, []);

  // Search looks through everything; the shelves leave out holiday dishes whose holiday is far away
  // and dishes with a product the person said they don't eat, so no reshuffle can bring those up.
  const all = rank(recipes.filter((r) => passes(r, filters)));
  const ranked = all.filter(({ r }) => !offSeason(r) && !dislikedIn(r, profile));
  const n = q.trim().toLowerCase();
  // By name: names starting with the letters first, then names containing them. Then by products.
  // "#курка" (typed, or tapped on a recipe page) lists the dishes that carry this hashtag.
  const tagQ = n.startsWith('#') ? n.slice(1).replace(/\s+/g, '_') : '';
  const found = n.startsWith('#')
    ? all.map(({ r }) => r).filter((r) => !!tagQ && hashtagsOf(r).some((x) => x.startsWith(tagQ)))
    : searchByName(all.map(({ r }) => r), n);
  // Products only when asked for ("яйця, сир") or when no name matches, so "бор" shows only борщ.
  const byProducts = n && !n.startsWith('#') && (n.includes(',') || !found.length) ? searchByProducts(all.map(({ r }) => r), n).filter((x) => !found.includes(x.r)) : [];
  const meta = (r: Recipe) => `${dur(r.total)} · ${r.diff.toLowerCase()}`;

  // Shelves, each from the ranked feed so the best match always comes first.
  // The best matches stay the pool for the top shelf, but which six of them show changes every visit.
  const top = deal(ranked.slice(0, 30), seed, (x) => x.r.id).slice(0, 6);
  const photo = deal(ranked.map(({ r }) => r), seed + 1, (r) => r.id);
    const WINTER = /різдво|новий рік|зима/;
  const winterNames = /олів|під шубою|мімоза|медовик|глінтвейн/i;
  const winter = deal(ranked.map(({ r }) => r).filter((r) => r.tags.some((x) => WINTER.test(x)) || winterNames.test(r.name)), seed + 4, (r) => r.id);
  const easter = deal(ranked.map(({ r }) => r).filter((r) => r.tags.includes('великдень')), seed + 5, (r) => r.id);
  // A holiday shelf appears only when its holiday is near.
  const holidays: [string, string, Recipe[]][] = [];
  if (inSeason('easter')) holidays.push(['🐣 Великдень', 'святковий стіл різних країн', easter]);
  if (inSeason('winter')) holidays.push(['🎄 Зимові свята', 'Різдво, Новий рік і те, що гріє взимку', winter]);
  const quick = deal(ranked.filter(({ r }) => r.total <= 20).map(({ r }) => r), seed + 2, (r) => r.id);
  const fromHome = ranked
    .map(({ r }) => {
      const needs = needsOf(r.id);
      const have = needs.filter(([key]) => haveOf(fridge, key) > 0).length;
      return { r, have, all: needs.length };
    })
    .filter((x) => x.have > 0)
    .sort((a, b) => b.have / b.all - a.have / a.all)
    .slice(0, 10);
  const liked = ranked.map(({ r }) => r).filter((r) => saved.includes(r.id));
  // Pulling the feed down from the top deals a new set of dishes, the same way a new visit does.
  const reshuffle = useCallback(() => setSeed(newSeed()), []);
  // Leaving the search (a tap on any empty spot of the results) puts the home back where it was.
  const feed = useRef<ComponentRef<typeof ScrollView>>(null);
  const homeY = useRef(0);
  const searchingNow = !!n;
  const onFeedScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!searchingNow) homeY.current = Math.max(0, e.nativeEvent.contentOffset.y);
  };
  const wasSearching = useRef(false);
  useEffect(() => {
    if (wasSearching.current && !searchingNow) {
      const y = homeY.current;
      requestAnimationFrame(() => feed.current?.scrollTo({ y, animated: false }));
    } else if (!wasSearching.current && searchingNow) {
      feed.current?.scrollTo({ y: 0, animated: false });
    }
    wasSearching.current = searchingNow;
  }, [searchingNow]);
  const leaveSearch = () => {
    Keyboard.dismiss();
    setQ('');
  };
  const side = 20 * k;
  const big = 250 * k;
  const tile = 150 * k;

  return (
    <Screen>
      <PullScroll
        ref={feed}
        top={headerRoom(insets.top, k)}
        onRefresh={reshuffle}
        enabled={!n}
        onScroll={onFeedScroll}
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1, paddingTop: headerRoom(insets.top, k), paddingBottom: 160 * k }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <FilterChips />
        {n ? (
          // The empty space around the results is one big "back" button: dishes keep their own taps.
          <Pressable onPress={leaveSearch} accessible={false} style={{ flexGrow: 1, paddingHorizontal: side, paddingTop: 14 * k, cursor: 'auto' } as object}>
            {found.map((r, i) => (
              <Enter key={r.id} delay={Math.min(i, 6) * 35} y={8} duration={300}>
                <Row r={r} sub={`${r.cat.toLowerCase()} · ${meta(r)}`} />
              </Enter>
            ))}
            {byProducts.length > 0 && (
              <Text style={{ fontFamily: fontBold, fontSize: 17 * k, color: t.text, marginTop: found.length ? 22 * k : 4 * k, marginBottom: 4 * k }}>Можна Приготувати З Цих Продуктів</Text>
            )}
            {byProducts.map(({ r, hit, of }) => (
              <Row key={r.id} r={r} sub={of > 1 ? `є ${hit} з ${of} продуктів · ${meta(r)}` : `${r.cat.toLowerCase()} · ${meta(r)}`} />
            ))}
            {!found.length && !byProducts.length && <Text style={{ fontFamily: fontLight, fontSize: 14.4 * k, color: t.textSoft, marginTop: 20 * k, textAlign: 'center' }}>Нічого не знайшлося</Text>}
            <Text style={{ fontFamily: fontLight, fontSize: 11.5 * k, color: t.textSoft, marginTop: 16 * k, textAlign: 'center' }}>Шукай за назвою або за продуктами через кому: «яйця, сир»</Text>
          </Pressable>
        ) : (
          // Keyed by the deal, so after a pull the shelves come in again with the new dishes from their start.
          <Fragment key={seed}>
            <Today />
            <Shelf title="Найкраще для тебе" sub="за твоїм профілем і холодильником" band first onMore={open('Найкраще для тебе', ranked.map(({ r }) => r))}>
              {top.map(({ r }) => (
                <StripDish key={r.id} recipe={r} width={big} />
              ))}
            </Shelf>
            {holidays.map(([title, sub, list]) =>
              list.length ? (
                <Shelf key={title} title={title} sub={sub} onMore={open(title, list)}>
                  {list.map((r) => (
                    <CoverTile key={r.id} recipe={r} size={tile} sub={meta(r)} />
                  ))}
                </Shelf>
              ) : null,
            )}
            {!!photo.length && (
              <Shelf title="Нове: фото-рецепти" sub="кожен крок як на фото, з таймерами" onMore={open('Нове: фото-рецепти', photo)}>
                {photo.map((r) => (
                  <CoverTile key={r.id} recipe={r} size={tile} sub={meta(r)} />
                ))}
              </Shelf>
            )}
            <Tap onPress={() => router.push('/map')} accessibilityRole="button" style={({ pressed }) => ({ marginTop: 26 * k, marginHorizontal: 20 * k, padding: 16 * k, borderRadius: 14 * k, backgroundColor: shelf, opacity: pressed ? 0.7 : 1 })}>
              <Text style={{ fontFamily: fontMedium, fontSize: 17.3 * k, lineHeight: 18.7 * k, color: '#FFFFFF' }}>Карта поруч ›</Text>
              <Text style={{ fontFamily: fontLight, fontSize: 11.5 * k, color: 'rgba(255,255,255,0.6)' }}>заклади 29 міст з меню і цінами, плюс АТБ, Varus, METRO</Text>
            </Tap>
            {!!fromHome.length && (
              <Shelf title="З того, що вдома" sub="більшість продуктів уже є" onMore={open('З того, що вдома', fromHome.map((x) => x.r))}>
                {fromHome.map(({ r, have, all }) => (
                  <CoverTile key={r.id} recipe={r} size={tile} sub={`вдома ${have} з ${all}`} />
                ))}
              </Shelf>
            )}
            <Shelf title="⚡ Швидко, до 20 хв" onMore={open('Швидко, до 20 хв', quick)}>
              {quick.map((r) => (
                <CoverTile key={r.id} recipe={r} size={tile} sub={meta(r)} />
              ))}
            </Shelf>
            {CATS.map(([cat, title]) => {
              const list = deal(ranked.filter(({ r }) => r.cat === cat).map(({ r }) => r), seed + 3, (r) => r.id);
              return list.length ? (
                <Shelf key={cat} title={title} onMore={open(title, list)}>
                  {list.map((r) => (
                    <CoverTile key={r.id} recipe={r} size={tile} sub={meta(r)} />
                  ))}
                </Shelf>
              ) : null;
            })}
            {!!liked.length && (
              <Shelf title="Збережене" onMore={open('Збережене', liked)}>
                {liked.map((r) => (
                  <CoverTile key={r.id} recipe={r} size={tile} sub={meta(r)} />
                ))}
              </Shelf>
            )}
          </Fragment>
        )}
      </PullScroll>
      <Header query={q} onQuery={setQ} />
      <ShelfPage shelfOf={more} onClose={() => setMore(null)} />
    </Screen>
  );
}

// The one obvious place to start: today's next meal from the plan with a "Готувати" button.
// Before 11 it is breakfast, before 16 lunch, then dinner; a meal already cooked gives way to the next one.
function Today() {
  const k = useScale();
  const { plan, cooked } = useStore();
  const cookedSlots = cooked[weekKey(0)] ?? [];
  const [now] = useState(() => new Date());
  const day = DAYS[(now.getDay() + 6) % 7];
  const from = now.getHours() < 11 ? 0 : now.getHours() < 16 ? 1 : 2;
  const today = sortPlan(plan).filter((p) => p.day === day && !cookedSlots.includes(slotId(p)));
  const slot = today.find((p) => MEALS.indexOf(p.meal) >= from) ?? today[today.length - 1];
  const r = slot && byId(slot.recipe);
  if (!slot || !r) return null;
  const go = () => router.push(`/recipe/${r.id}`);
  return (
    <Enter y={8} style={{ marginTop: 16 * k, marginHorizontal: 20 * k }}>
      <Tap onPress={go} accessibilityRole="button" accessibilityLabel={`Сьогодні готуємо: ${r.name}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 14 * k, padding: 14 * k, borderRadius: 18 * k, backgroundColor: shelf }}>
        <Dish recipe={r} size={84 * k} />
        <View style={{ flex: 1, gap: 4 * k }}>
          <Text style={{ fontFamily: fontLight, fontSize: 11.5 * k, color: 'rgba(255,255,255,0.6)' }}>Сьогодні готуємо · {slot.meal.toLowerCase()}</Text>
          <Text numberOfLines={2} style={{ fontFamily: fontMedium, fontSize: 15.8 * k, lineHeight: 19 * k, color: '#FFFFFF' }}>{r.name}</Text>
          <View style={{ alignSelf: 'flex-start', marginTop: 4 * k, height: 34 * k, paddingHorizontal: 18 * k, borderRadius: 100, backgroundColor: cookGreen, justifyContent: 'center' }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: '#FFFFFF' }}>Готувати</Text>
          </View>
        </View>
      </Tap>
    </Enter>
  );
}

// A titled shelf that scrolls sideways, like Apple Music's rows.
// `band`: the shelf rides on a black strip across the whole screen width, so the dishes swipe along it.
function Shelf({ title, sub, band, first, onMore, children }: { title: string; sub?: string; band?: boolean; first?: boolean; onMore?: () => void; children: ReactNode }) {
  const k = useScale();
  const t = useTheme();
  return (
    <Enter delay={first ? 0 : 120} y={first ? 8 : 14} style={{ marginTop: (first ? 16 : band ? 10 : 26) * k }}>
      <Tap onPress={onMore} disabled={!onMore} accessibilityRole="button" accessibilityLabel={`${title}: усі страви`} style={({ pressed }) => ({ paddingHorizontal: 20 * k, marginBottom: 10 * k, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontFamily: fontBold, fontSize: 20.2 * k, lineHeight: 21.6 * k, color: t.text }}>
          {title} <Text style={{ color: t.textSoft }}>›</Text>
        </Text>
        {!!sub && <Text style={{ fontFamily: fontLight, fontSize: 12.2 * k, lineHeight: 13.7 * k, color: t.textSoft }}>{sub}</Text>}
      </Tap>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={band ? { backgroundColor: shelf } : undefined}
        contentContainerStyle={{ paddingHorizontal: 20 * k, gap: (band ? 28 : 12) * k, paddingVertical: band ? 18 * k : 0 }}
        decelerationRate="fast"
      >
        {children}
      </ScrollView>
    </Enter>
  );
}


// One search result: the dish, its name and a short grey line.
function Row({ r, sub }: { r: Recipe; sub: string }) {
  const k = useScale();
  const t = useTheme();
  return (
    <Tap onPress={() => router.push(`/recipe/${r.id}`)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12 * k, paddingVertical: 7 * k, opacity: pressed ? 0.6 : 1 })}>
      <Dish recipe={r} size={56 * k} />
      <View style={{ flex: 1, borderBottomWidth: 0.5, borderBottomColor: t.textSoft, paddingBottom: 8 * k }}>
        <Text numberOfLines={1} style={{ fontFamily: fontMedium, fontSize: 14.4 * k, color: t.text }}>{r.name}</Text>
        <Text style={{ fontFamily: fontLight, fontSize: 11.5 * k, color: t.textSoft }}>{sub}</Text>
      </View>
    </Tap>
  );
}
