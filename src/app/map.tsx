import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';
import { Text } from '../components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MarketsWebView } from '../components/MarketsWebView';
import { fontMedium, fontLight } from '../theme';
import { useScale } from '../components/scale';
import { Tap } from '../components/motion';

const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

// Map of places nearby. On the website it is the approved map design (cream 3D buildings, parks
// with 3D trees, night mode with lit windows) running on MapLibre GL in public/food-map/;
// the native app keeps its own map until its build is ready.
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
  const k = useScale();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: '#111111' }}>
      <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 16 * k, paddingBottom: 10 * k, flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
        <Tap onPress={back} hitSlop={12} accessibilityRole="button" accessibilityLabel="назад">
          <Text style={{ fontFamily: fontMedium, fontSize: 18.7 * k, color: '#FFFFFF' }}>‹</Text>
        </Tap>
        <View>
          <Text style={{ fontFamily: fontMedium, fontSize: 17.3 * k, color: '#FFFFFF' }}>Карта поруч</Text>
          <Text style={{ fontFamily: fontLight, fontSize: 10.8 * k, color: 'rgba(255,255,255,0.6)' }}>заклади з меню й цінами · магазини</Text>
        </View>
      </View>
      <MarketsWebView />
    </View>
  );
}
