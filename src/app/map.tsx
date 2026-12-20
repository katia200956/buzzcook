import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FoodMapWebView } from '../components/FoodMapWebView';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

// Map of places nearby. On the website it is the approved map design (cream 3D buildings, parks
// with 3D trees, night mode with lit windows) running on MapLibre GL in public/food-map/;
// the iPhone app shows the same page in a WebView, so both always have the latest places.
export default function MapScreen() {
  if (Platform.OS === 'web') return <WebFoodMap />;
  return <NativeMap />;
}

function WebFoodMap() {
  // The page's own round "‹" button asks the app to go back.
  useEffect(() => {
    const on = (e: MessageEvent) => e.data === 'buzzcook:back' && back();
    window.addEventListener('message', on);
    return () => window.removeEventListener('message', on);
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: '#0d0e10' }}>
      <iframe src="/food-map/" title="Карта поруч" allow="geolocation" style={{ flex: 1, border: 0, width: '100%', height: '100%' }} />
    </View>
  );
}

function NativeMap() {
  const insets = useSafeAreaInsets();
  // The map page draws its own back button and search, so the screen is just the map.
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: '#0d0e10' }}>
      <FoodMapWebView onBack={back} />
    </View>
  );
}
