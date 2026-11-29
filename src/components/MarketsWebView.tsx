import { WebView } from 'react-native-webview';
import { MARKETS_HTML } from '../data/marketsMap';

// The native app's current map (Leaflet page with places and supermarkets).
export function MarketsWebView() {
  return <WebView source={{ html: MARKETS_HTML }} originWhitelist={['*']} style={{ flex: 1, backgroundColor: '#111111' }} />;
}
