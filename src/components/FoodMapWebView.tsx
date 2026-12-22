import { useEffect, useRef, useState } from 'react';
import { WebView } from 'react-native-webview';
import { MARKETS_HTML } from '../data/marketsMap';

// The iPhone app shows the same food map as the website (all places with names, menus, shops),
// so it always has the latest data. Without internet it falls back to the old built-in map.
const FOOD_MAP_URL = 'https://buzzcook.vercel.app/food-map/';

export function FoodMapWebView({ onBack, query = '', me, onMessage }: { onBack: () => void; query?: string; me?: object; onMessage?: (msg: string) => void }) {
  const [offline, setOffline] = useState(false);
  const web = useRef<any>(null);
  // After a meal is logged the page learns the new visit count without reloading.
  useEffect(() => {
    web.current?.injectJavaScript(`window.postMessage(${JSON.stringify({ buzzcookMe: me ?? {} })}, '*');true;`);
  }, [me]);
  if (offline) {
    return <WebView source={{ html: MARKETS_HTML }} originWhitelist={['*']} style={{ flex: 1, backgroundColor: '#111111' }} />;
  }
  return (
    <WebView
      source={{ uri: FOOD_MAP_URL + query }}
      style={{ flex: 1, backgroundColor: '#0d0e10' }}
      geolocationEnabled
      ref={web}
      injectedJavaScriptBeforeContentLoaded={`window.__buzzcookMe=${JSON.stringify(me ?? {})};true;`}
      onMessage={(e) => (e.nativeEvent.data === 'buzzcook:back' ? onBack() : onMessage?.(e.nativeEvent.data))}
      onError={() => setOffline(true)}
    />
  );
}
