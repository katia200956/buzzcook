import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { tileFor } from '../data/productTiles';

// A warm brown square under a product, like the dish cards on the home screen: a soft light from
// the top-left and a shadow under the product so it sits on the tile instead of floating.
// The same tile shows a product everywhere: the fridge, recipe ingredients, the shopping list.
export function BrownTile({ size, children }: { size: number; children: ReactNode }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.2, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <LinearGradient colors={['#9A6B47', '#6E4A31', '#553823']} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={StyleSheet.absoluteFill} />
      <View style={{ position: 'absolute', bottom: size * 0.12, width: size * 0.66, height: size * 0.1, borderRadius: size, backgroundColor: 'rgba(0,0,0,0.28)', filter: `blur(${Math.max(2, size * 0.06)}px)` } as object} />
      {children}
    </View>
  );
}

// The product's picture on its tile. `source` wins; otherwise it is found by name (and key, when known).
// With no picture at all the tile stays empty, so rows keep their alignment.
export function ProductTile({ size, name, k: key, source }: { size: number; name?: string; k?: string; source?: number }) {
  const src = source ?? (name ? tileFor(name, key) : undefined);
  return (
    <BrownTile size={size}>
      {src != null && <Image source={src} style={{ width: size * 0.8, height: size * 0.74 }} contentFit="contain" />}
    </BrownTile>
  );
}
