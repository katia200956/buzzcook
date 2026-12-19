import { BlurView } from 'expo-blur';
import { ReactNode } from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

const WEB = Platform.OS === 'web';

// Dark frosted plate (Apple-style material: blur, hairline rim, soft shadow). White text on it
// stays readable over the belt and over the light background alike.
export function Plaque({ children, radius = 20, style }: { children?: ReactNode; radius?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.plaque, { borderRadius: radius }, style]}>
      {/* No backdrop blur on the web: it repaints on every scroll frame and makes the site lag. */}
      {!WEB && <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFill} />}
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, s.fill, WEB && { backgroundColor: '#1F1F21' }, { borderRadius: radius }]} />
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  plaque: {
    overflow: 'hidden',
  },
  fill: { backgroundColor: 'rgba(24,24,27,0.58)' },
});
