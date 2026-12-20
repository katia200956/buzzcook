import { LinearGradient } from 'expo-linear-gradient';
import { Platform, View } from 'react-native';
import { useTheme } from '../theme';

// Page colour with an alpha, from the theme's hex.
const withAlpha = (hex: string, a: number) => {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, (c) => c + c) : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
};

// A soft see-through edge over scrolling content: the page colour fades in towards the screen
// edge, and on the web the content under it is blurred a little more the closer it gets to the edge.
export function EdgeFade({ edge, height, color }: { edge: 'top' | 'bottom'; height: number; color?: string }) {
  const t = useTheme();
  const bg = color ?? t.bg[0];
  const toEdge = edge === 'top' ? 'to top' : 'to bottom';
  const colors = [withAlpha(bg, 0), withAlpha(bg, 0.55), withAlpha(bg, 0.85)] as const;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, height, [edge]: 0 }}>
      {Platform.OS === 'web' && (
        <View
          style={{
            position: 'absolute',
            inset: 0,
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            maskImage: `linear-gradient(${toEdge}, transparent 0%, black 70%)`,
            WebkitMaskImage: `linear-gradient(${toEdge}, transparent 0%, black 70%)`,
          } as any}
        />
      )}
      <LinearGradient
        colors={edge === 'top' ? [...colors].reverse() as unknown as typeof colors : colors}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
      />
    </View>
  );
}
