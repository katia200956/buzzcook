import { BlurView } from 'expo-blur';
import { ReactNode } from 'react';
import { Platform, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { useTheme } from '../theme';

// Frosted panel used for every card, pill and button in the Figma file:
// a flat soft fill with a light backdrop blur, no rim and no shadow.
export function Glass({
  children,
  style,
  radius = 15,
  strong,
  ink,
}: {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  radius?: number;
  strong?: boolean;
  ink?: boolean; // always a near-black capsule, for white icons (tab bar, header buttons)
}) {
  const t = useTheme();
  // On the web a backdrop blur repaints on every scroll frame and makes the site lag,
  // so there the panel is a solid fill instead (it looks the same over a flat background).
  const fill = ink ? (strong || WEB ? 'rgba(17,17,17,0.95)' : 'rgba(17,17,17,0.82)') : strong ? t.glassStrong : t.glass;
  return (
    <View style={[{ borderRadius: radius }, style]}>
      {!WEB && <BlurView intensity={18} tint={ink ? 'dark' : t.blurTint} style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]} />}
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { borderRadius: radius, backgroundColor: fill },
        ]}
      />
      {children}
    </View>
  );
}

const WEB = Platform.OS === 'web';
