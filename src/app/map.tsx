import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { EatOut } from '../components/EatOut';
import { FoodMapWebView } from '../components/FoodMapWebView';
import { useStore } from '../components/store';
import { DAYS, weekKey } from '../data';
import { foodHints, OutPlace } from '../data/eatout';
import { hasShared, SHARED_KEY, SHARED_URL } from '../data/shared';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

// What the map page gets about the person: words to watch for in dish names (allergies and
// "I don't eat this" from the profile) and how many times they have eaten in each place.
function useMe() {
  const { profile, visits, menuFixes } = useStore();
  return useMemo(() => {
    const n: Record<string, number> = {};
    for (const v of visits) n[v.place] = (n[v.place] ?? 0) + 1;
    return { hints: foodHints(profile), visits: n, fixes: menuFixes ?? {} };
  }, [profile, visits, menuFixes]);
}

// The page talks to the app in short messages: «Я тут їм» with the place and its menu, and a route opened to a place.
function useMapTalk() {
  const { setRoute } = useStore();
  const [eat, setEat] = useState<OutPlace | null>(null);
  const hear = (msg: unknown) => {
    if (typeof msg !== 'string') return;
    try {
      if (msg.startsWith('buzzcook:eat:')) {
        const p = JSON.parse(msg.slice('buzzcook:eat:'.length));
        if (typeof p?.id === 'string' && typeof p?.name === 'string') setEat({ id: p.id, name: p.name, dishes: Array.isArray(p.dishes) ? p.dishes.filter((d: any) => typeof d?.name === 'string') : [] });
      } else if (msg.startsWith('buzzcook:route:')) {
        const p = JSON.parse(msg.slice('buzzcook:route:'.length));
        if (typeof p?.id === 'string' && typeof p?.name === 'string') setRoute({ place: p.id, name: p.name, at: Date.now() });
      }
    } catch {}
  };
  return { eat, setEat, hear };
}

// What the page should start with: a place to eat on a day with nothing left to cook, the storage
// for menu photos, and (from the calorie page) choosing where the person is eating.
function useMapQuery() {
  const { planOf, cooked } = useStore();
  const { eat, place } = useLocalSearchParams<{ eat?: string; place?: string }>();
  const week = weekKey(0);
  const day = DAYS[(new Date().getDay() + 6) % 7];
  const done = cooked[week] ?? [];
  const left = planOf(week).filter((p) => p.day === day && !done.includes(`${p.day}|${p.meal}`));
  const q = new URLSearchParams();
  if (!left.length && !eat && !place) q.set('plan', 'free');
  // Where menu photos from people go: our Supabase storage and its public key (see supabase/menus.sql).
  if (hasShared) { q.set('sb', SHARED_URL); q.set('sk', SHARED_KEY); }
  if (eat) q.set('eat', '1');
  if (place) q.set('place', place);
  const text = q.toString();
  return text ? `?${text}` : '';
}

// Map of places nearby. On the website it is the approved map design (cream 3D buildings, parks
// with 3D trees, night mode with lit windows) running on MapLibre GL in public/food-map/;
// the iPhone app shows the same page in a WebView, so both always have the latest places.
export default function MapScreen() {
  if (Platform.OS === 'web') return <WebFoodMap />;
  return <NativeMap />;
}

function WebFoodMap() {
  const query = useMapQuery();
  const me = useMe();
  const { eat, setEat, hear } = useMapTalk();
  const frame = useRef<HTMLIFrameElement>(null);
  const ready = useRef(false);
  const send = () => frame.current?.contentWindow?.postMessage({ buzzcookMe: me }, '*');
  // The page's own round "‹" button asks the app to go back; when it is ready it gets what we know about the person.
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data === 'buzzcook:back') back();
      else if (e.data === 'buzzcook:ready') { ready.current = true; send(); }
      else hear(e.data);
    };
    window.addEventListener('message', on);
    if (ready.current) send();
    return () => window.removeEventListener('message', on);
  });
  return (
    <View style={{ flex: 1, backgroundColor: '#0d0e10' }}>
      <iframe ref={frame} src={`/food-map/${query}`} title="Карта поруч" allow="geolocation" style={{ flex: 1, border: 0, width: '100%', height: '100%' }} />
      <EatOut place={eat} onClose={() => setEat(null)} />
    </View>
  );
}

function NativeMap() {
  const insets = useSafeAreaInsets();
  const query = useMapQuery();
  const me = useMe();
  const { eat, setEat, hear } = useMapTalk();
  // The map page draws its own back button and search, so the screen is just the map.
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: '#0d0e10' }}>
      <FoodMapWebView onBack={back} query={query} me={me} onMessage={hear} />
      <EatOut place={eat} onClose={() => setEat(null)} />
    </View>
  );
}
