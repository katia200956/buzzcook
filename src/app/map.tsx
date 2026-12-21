import { router } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FoodMapWebView } from '../components/FoodMapWebView';
import { useStore } from '../components/store';
import { hasShared, SHARED_KEY, SHARED_URL } from '../data/shared';
import { allRecipes, DAYS, isShown, weekKey } from '../data';
import { portionCost } from '../data/prices';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

// Our recipes with what one portion costs at home: the map shows it next to the same dish on a menu.
const useHome = () => useMemo(() => allRecipes.filter((r) => isShown(r.id)).map((r) => [r.id, r.name, portionCost(r.id)] as [string, string, number]), []);
const openRecipe = (msg: unknown) => {
  if (typeof msg !== 'string' || !msg.startsWith('buzzcook:recipe:')) return false;
  router.push(`/recipe/${msg.slice('buzzcook:recipe:'.length)}`);
  return true;
};

// Map of places nearby. On the website it is the approved map design (cream 3D buildings, parks
// with 3D trees, night mode with lit windows) running on MapLibre GL in public/food-map/;
// the iPhone app shows the same page in a WebView, so both always have the latest places.
// Nothing left to cook today (no dishes in the plan, or all of them are cooked): the map then
// offers a place to eat nearby straight away.
function usePlanQuery() {
  const { planOf, cooked } = useStore();
  const week = weekKey(0);
  const day = DAYS[(new Date().getDay() + 6) % 7];
  const done = cooked[week] ?? [];
  const left = planOf(week).filter((p) => p.day === day && !done.includes(`${p.day}|${p.meal}`));
  const q = new URLSearchParams();
  if (!left.length) q.set('plan', 'free');
  // Where menu photos from people go: our Supabase storage and its public key (see supabase/menus.sql).
  if (hasShared) { q.set('sb', SHARED_URL); q.set('sk', SHARED_KEY); }
  const text = q.toString();
  return text ? `?${text}` : '';
}

export default function MapScreen() {
  if (Platform.OS === 'web') return <WebFoodMap />;
  return <NativeMap />;
}

function WebFoodMap() {
  const query = usePlanQuery();
  const home = useHome();
  const frame = useRef<HTMLIFrameElement>(null);
  // The page's own round "‹" button asks the app to go back; when it is ready it gets the recipe prices.
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.data === 'buzzcook:back') back();
      else if (e.data === 'buzzcook:ready') frame.current?.contentWindow?.postMessage({ buzzcookHome: home }, '*');
      else openRecipe(e.data);
    };
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, [home]);
  return (
    <View style={{ flex: 1, backgroundColor: '#0d0e10' }}>
      <iframe ref={frame} src={`/food-map/${query}`} title="Карта поруч" allow="geolocation" style={{ flex: 1, border: 0, width: '100%', height: '100%' }} />
    </View>
  );
}

function NativeMap() {
  const insets = useSafeAreaInsets();
  const query = usePlanQuery();
  const home = useHome();
  // The map page draws its own back button and search, so the screen is just the map.
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: '#0d0e10' }}>
      <FoodMapWebView onBack={back} query={query} home={home} onRecipe={openRecipe} />
    </View>
  );
}
