import { tab } from '../../components/tab';
import { router, useLocalSearchParams } from 'expo-router';
import { dur } from '../../data/dur';
import { Children, ComponentRef, Fragment, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Keyboard, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, View } from 'react-native';
import { Text } from '../../components/Text';
import { PullScroll } from '../../components/PullScroll';
import { Near, pageScrolled } from '../../components/Near';
import { Header, headerRoom } from '../../components/Header';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CoverTile, Dish, StripDish } from '../../components/Cover';
import { PeekHost, Pop } from '../../components/HomeParts';
import { hasFish, isVeg } from '../../data/diet';
import { Screen } from '../../components/Screen';
import { useStore } from '../../components/store';
import { useScale } from '../../components/scale';
import { MEALS, Recipe, recipes } from '../../data';
import { haveOf, needsOf } from '../../data/pantry';
import { cuisineOf, passes, searchByName, searchByProducts } from '../../data/find';
import { hashtagsOf } from '../../data/labels';
import { dislikedIn } from '../../data/recommend';
import { FilterChips } from '../../components/FilterChips';
import { inSeason, offSeason } from '../../data/season';
import { ShelfPage } from '../../components/DishList';
import { font, fontMedium, shelf, useTheme, fontLight, fontBold } from '../../theme';
import { Enter, Tap } from '../../components/motion';

const CATS: [string, string][] = [
  ['Сніданок', 'Сніданки'],
  ['Обід', 'На обід'],
  ['Вечеря', 'На вечерю'],
  ['Перекус', 'Перекуси'],
  ['Гарнір', 'Гарніри'],
  ['Десерт', 'Десерти'],
];

// A fresh order for every visit: the same seed keeps tiles still while the person is on the page,
// a new seed (app opened again, or brought back from the background) deals other dishes.
const newSeed = () => (Math.random() * 0x7fffffff) | 0;
// Which of the three main meals this hour belongs to: 0 breakfast, 1 lunch, 2 dinner (the night counts as dinner).
const mealNow = () => ((h) => (h >= 4 && h < 11 ? 0 : h >= 11 && h < 16 ? 1 : 2))(new Date().getHours());
const HOME = 'З того, що вдома';
// Only «Найкраще для тебе» is dealt anew on a refresh; every other shelf keeps its dishes and their
// order for the whole day and gets a new deal at midnight (2026-12-22).
const daySeed = () => ((d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate())(new Date());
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
function Home() {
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
  const [day, setDay] = useState(daySeed);
  const [nowAt] = useState(mealNow);
  const away = useRef(false);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') away.current = true;
      else if (away.current) {
        away.current = false;
        setSeed(newSeed());
        setDay(daySeed());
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

  // The top shelf is for this hour: breakfasts in the morning, lunch dishes by day, dinners in the evening.
  // It takes the best matches of that meal, and which six of them show changes every visit.
  const list = ranked.map(({ r }) => r);
  const nowCat = MEALS[nowAt];
  const forNow = list.filter((r) => r.cat === nowCat);
  const top = deal((forNow.length >= 6 ? forNow : list).slice(0, 30), seed, (r) => r.id).slice(0, 6);
  const homeBadge: Record<string, string> = {};
  const fromHome = list
    .map((r) => {
      const needs = needsOf(r.id);
      const have = needs.filter(([key]) => haveOf(fridge, key) > 0).length;
      return { r, have, all: needs.length };
    })
    .filter((x) => x.have > 0)
    .sort((a, b) => b.have / b.all - a.have / a.all)
    .slice(0, 12);
  fromHome.forEach((x) => (homeBadge[x.r.id] = `є ${x.have} з ${x.all}`));
  // The catalogue: many shelves, each with its own idea. A shelf shows only when it has enough dishes,
  // each shelf keeps its order between visits, and the meals of the day come in the order of the clock.
  const pick = (test: (r: Recipe) => boolean, n: number) => deal(list.filter(test), day + n, (r) => r.id);
  const named = (re: RegExp) => (r: Recipe) => re.test(r.name.toLowerCase());
  const cuisine = (...c: string[]) => (r: Recipe) => c.includes(cuisineOf(r) ?? '');
  const WINTER = /різдво|новий рік|зима/;
  const winterNames = /олів|під шубою|мімоза|медовик|глінтвейн/i;
  const meal = (i: number): [string, Recipe[]] => [CATS[i][1], pick((r) => r.cat === CATS[i][0], 3)];
  const shelves: [string, Recipe[]][] = ([
    [HOME, fromHome.length >= 2 ? fromHome.map((x) => x.r) : []],
    inSeason('easter') ? ['Великдень', pick((r) => r.tags.includes('великдень'), 5)] : ['', []],
    inSeason('winter') ? ['Зимові свята', pick((r) => r.tags.some((x) => WINTER.test(x)) || winterNames.test(r.name), 4)] : ['', []],
    ['Швидко, до 20 хв', pick((r) => r.total <= 20, 2)],
    meal((nowAt + 1) % 3),
    ['Коли лінь готувати', pick((r) => r.diff.toLowerCase() === 'легко' && r.total <= 30 && r.cat !== 'Десерт', 6)],
    ['Італія на тарілці', pick(cuisine('it'), 7)],
    ['Суп дня', pick(named(/суп|борщ|бульйон|юшк|капусняк|солянк|харчо|рамен|том ям|мінестрон|розсольник|окрошк|холодник/), 8)],
    ['Азія вдома', pick(cuisine('jp', 'cn', 'th', 'kr', 'vn', 'id'), 9)],
    meal((nowAt + 2) % 3),
    ['З куркою', pick(named(/кур|індич/), 10)],
    ['Рідне українське', pick(cuisine('ua'), 11)],
    ['Паста й локшина', pick(named(/паста|спагет|локшин|лазань|фетучін|пене|удон|рамен|макарон|ньокі|карбонар/), 12)],
    ['Без м’яса', pick((r) => isVeg(r) && r.cat !== 'Десерт' && r.cat !== 'Сніданок', 13)],
    ['Риба й морепродукти', pick(hasFish, 14)],
    ['Солодке до чаю', pick((r) => r.cat === 'Десерт', 15)],
    ['Грузинський стіл', pick(cuisine('ge'), 16)],
    ['Мексиканський вечір', pick(cuisine('mx'), 17)],
    ['Салати', pick(named(/салат|боул|вінегрет|цезар/), 18)],
    ['Випічка', pick(named(/пиріг|пирі|хліб|булочк|печиво|кекс|мафін|тарт|круасан|штрудель|хачапурі|піца|кіш|бріош|бабка|паска/), 19)],
    ['Виклик для шефа', pick((r) => r.diff.toLowerCase() === 'складно', 20)],
    [CATS[3][1], pick((r) => r.cat === CATS[3][0], 21)],
    ['Світ на смак', pick(cuisine('in', 'fr', 'tr', 'gr', 'es', 'me', 'us', 'gb', 'de', 'uz', 'pl', 'world'), 22)],
    [CATS[4][1], pick((r) => r.cat === CATS[4][0], 23)],
    ['Їжа з ігор', pick(cuisine('game'), 24)],
    ['Уподобане', list.filter((r) => saved.includes(r.id))],
  ] as [string, Recipe[]][]).filter(([title, l]) => l.length >= (title === 'Уподобане' || title === HOME ? 1 : 4));
  // Pulling the feed down from the top deals a new set of dishes, the same way a new visit does.
  const reshuffle = useCallback(() => (setSeed(newSeed()), setDay(daySeed())), []);
  // Leaving the search (a tap on any empty spot of the results) puts the home back where it was.
  const feed = useRef<ComponentRef<typeof ScrollView>>(null);
  const homeY = useRef(0);
  const searchingNow = !!n;
  const onFeedScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!searchingNow) homeY.current = Math.max(0, e.nativeEvent.contentOffset.y);
    pageScrolled(Math.max(0, e.nativeEvent.contentOffset.y));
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
  const big = 230 * k;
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
            {!found.length && !byProducts.length && <Text style={{ fontFamily: fontLight, fontSize: 14 * k, color: t.textSoft, marginTop: 20 * k, textAlign: 'center' }}>Нічого не знайшлося</Text>}
            <Text style={{ fontFamily: fontLight, fontSize: 12 * k, color: t.textSoft, marginTop: 16 * k, textAlign: 'center' }}>Шукай за назвою або за продуктами через кому: «яйця, сир»</Text>
          </Pressable>
        ) : (
          // The top shelf is keyed by the deal: after a pull it comes in again with new dishes; the rest stay put.
          <Fragment>
            <Shelf key={seed} title="Найкраще для тебе" first onMore={open('Найкраще для тебе', ranked.map(({ r }) => r))}>
              {top.map((r, i) => (
                <Pop key={r.id} i={i}>
                  <StripDish recipe={r} width={big} />
                </Pop>
              ))}
            </Shelf>
            {shelves.map(([title, list]) => (
              <Near key={title} est={310 * k}>
                <Shelf title={title} onMore={open(title, list)}>
                  {list.slice(0, 12).map((r) => (
                    <CoverTile key={r.id} recipe={r} size={tile} badge={title === HOME ? homeBadge[r.id] : undefined} />
                  ))}
                </Shelf>
              </Near>
            ))}
          </Fragment>
        )}
      </PullScroll>
      <Header query={q} onQuery={setQ} />
      <PeekHost />
      <ShelfPage shelfOf={more} onClose={() => setMore(null)} />
    </Screen>
  );
}

// The shelf lines: a step lighter than the page, so they read as part of it.
const LINE = '#2A2A2A';

// A titled shelf that scrolls sideways, like Apple Music's rows.
// `band`: the shelf rides on a black strip across the whole screen width, so the dishes swipe along it.
function Shelf({ title, sub, band, first, onMore, children }: { title: string; sub?: string; band?: boolean; first?: boolean; onMore?: () => void; children: ReactNode }) {
  const k = useScale();
  const t = useTheme();
  // Only the dishes that fit the screen are drawn until the shelf is first swiped.
  const [wide, setWide] = useState(false);
  const shown = wide ? children : Children.toArray(children).slice(0, 4);
  return (
    <Enter delay={first ? 0 : 120} y={first ? 8 : 14} style={{ marginTop: (first ? 16 : band ? 10 : 26) * k }}>
      <Tap onPress={onMore} disabled={!onMore} accessibilityRole="button" accessibilityLabel={`${title}: усі страви`} style={({ pressed }) => ({ paddingHorizontal: 20 * k, marginBottom: 8 * k, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ fontFamily: fontBold, fontSize: 18 * k, lineHeight: 22 * k, color: t.text }}>
          {title} <Text style={{ color: t.textSoft }}>›</Text>
        </Text>
        {!!sub && <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft }}>{sub}</Text>}
      </Tap>
      {/* Two quiet lines across the whole screen frame the dishes: one under the title, one under the row. */}
      <View style={{ height: 1, backgroundColor: LINE, marginBottom: 12 * k }} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={band ? { backgroundColor: shelf } : undefined}
        contentContainerStyle={{ paddingHorizontal: 20 * k, gap: (band ? 28 : 12) * k, paddingVertical: band ? 18 * k : 0 }}
        decelerationRate="fast"
        scrollEventThrottle={64}
        onScroll={wide ? undefined : () => setWide(true)}
      >
        {shown}
      </ScrollView>
      <View style={{ height: 1, backgroundColor: LINE, marginTop: 14 * k }} />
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
        <Text numberOfLines={1} style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.text }}>{r.name}</Text>
        <Text style={{ fontFamily: fontLight, fontSize: 12 * k, color: t.textSoft }}>{sub}</Text>
      </View>
    </Tap>
  );
}

export default tab(Home);
