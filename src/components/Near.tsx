import { ReactNode, startTransition, useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

// A long page draws only what is near the screen. The page reports how far it is scrolled, and every
// `Near` block decides for itself whether to draw its children or keep an empty box of the same height.
const subs = new Set<(y: number) => void>();
let at = 0;
export const pageScrolled = (y: number) => {
  at = y;
  subs.forEach((f) => f(y));
};

export function Near({ est, children }: { est: number; children: ReactNode }) {
  const { height: H } = useWindowDimensions();
  const [box, setBox] = useState<{ y: number; h: number } | null>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!box) return;
    // Drawn as a transition: the new shelf is built between frames and never holds up the scroll.
    const check = (y: number) => startTransition(() => setOn(box.y < y + H * 2.5 && box.y + box.h > y - H * 1.5));
    check(at);
    subs.add(check);
    return () => void subs.delete(check);
  }, [box, H]);
  return (
    <View
      style={on ? undefined : { height: box?.h ?? est }}
      onLayout={(e) => {
        const { y, height } = e.nativeEvent.layout;
        if (!box || Math.abs(box.y - y) > 1 || (on && Math.abs(box.h - height) > 1)) setBox({ y, h: on ? height : box?.h ?? height });
      }}
    >
      {on ? children : null}
    </View>
  );
}
