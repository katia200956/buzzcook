import { View } from 'react-native';

// A thin progress ring drawn with plain views (no SVG): a light grey track, and a green arc
// that grows clockwise from the top as `value` goes from 0 to 1. Each half of the circle is a
// clipped half-ring turned into place, so it is crisp on every platform.
export const RING_GREEN = '#34C759';

export function Ring({ size, width, value, track = 'rgba(255,255,255,0.28)', color = RING_GREEN }: { size: number; width: number; value: number; track?: string; color?: string }) {
  const p = Math.max(0, Math.min(1, value || 0));
  const deg = p * 360;
  const half = size / 2;
  const ring = { position: 'absolute' as const, top: 0, width: size, height: size, borderRadius: half, borderWidth: width, borderColor: 'transparent' };
  return (
    <View style={{ width: size, height: size }}>
      <View style={[ring, { left: 0, borderColor: track }]} />
      {deg > 0 && (
        // Right half: 0..180°.
        <View style={{ position: 'absolute', left: half, top: 0, width: half, height: size, overflow: 'hidden' }}>
          <View style={[ring, { left: -half, borderLeftColor: color, borderBottomColor: color, transform: [{ rotate: `${45 + Math.min(deg, 180)}deg` }] }]} />
        </View>
      )}
      {deg > 180 && (
        // Left half: 180..360°.
        <View style={{ position: 'absolute', left: 0, top: 0, width: half, height: size, overflow: 'hidden' }}>
          <View style={[ring, { left: 0, borderTopColor: color, borderRightColor: color, transform: [{ rotate: `${45 + deg - 180}deg` }] }]} />
        </View>
      )}
    </View>
  );
}
