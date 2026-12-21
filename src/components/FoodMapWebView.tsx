import { useState } from 'react';
import { WebView } from 'react-native-webview';
import { MARKETS_HTML } from '../data/marketsMap';

// The iPhone app shows the same food map as the website (all places with names, menus, shops),
// so it always has the latest data. Without internet it falls back to the old built-in map.
const FOOD_MAP_URL = 'https://buzzcook.vercel.app/food-map/';

export function FoodMapWebView({ onBack, query = '', home = [], onRecipe }: { onBack: () => void; query?: string; home?: [string, string, number][]; onRecipe?: (msg: string) => boolean }) {
  const [offline, setOffline] = useState(false);
  if (offline) {
    return <WebView source={{ html: MARKETS_HTML }} originWhitelist={['*']} style={{ flex: 1, backgroundColor: '#111111' }} />;
  }
  return (
    <WebView
      source={{ uri: FOOD_MAP_URL + query }}
      style={{ flex: 1, backgroundColor: '#0d0e10' }}
      geolocationEnabled
      injectedJavaScriptBeforeContentLoaded={`window.__buzzcookHome=${JSON.stringify(home)};true;`}
      onMessage={(e) => (e.nativeEvent.data === 'buzzcook:back' ? onBack() : onRecipe?.(e.nativeEvent.data))}
      onError={() => setOffline(true)}
    />
  );
}
