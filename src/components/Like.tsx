import { startTransition, useOptimistic } from 'react';
import { StyleProp, ViewStyle } from 'react-native';
import { font } from '../theme';
import { Heart, toast } from './motion';
import { useScale } from './scale';
import { storeNow, usePick } from './store';
import { bumpLike } from '../data/shared';

// The "вподобати" heart every recipe carries: on its tile, in lists and on its page. One tap saves
// the dish to "Уподобане" (the heart pops and a ring flies off), another tap takes it back.
export function Like({ id, name, size = 18, color = '#FFFFFF', style }: { id: string; name?: string; size?: number; color?: string; style?: StyleProp<ViewStyle> }) {
  const k = useScale();
  // The heart fills at once; the rest of the app (shelves, ranking, other tabs) catches up between frames.
  const [on, setOn] = useOptimistic(usePick((s) => s.saved.includes(id)));
  return (
    <Heart
      on={on}
      label={on ? `Прибрати з уподобаних${name ? `: ${name}` : ''}` : `Вподобати${name ? `: ${name}` : ''}`}
      style={{ fontFamily: font, fontSize: size * k, lineHeight: size * 1.25 * k, color }}
      box={[{ width: size * 1.9 * k, height: size * 1.9 * k }, style]}
      hitSlop={6}
      onPress={() => {
        if (!on) toast('Уподобано');
        bumpLike(id, on ? -1 : 1); // everyone's count on the server; quiet when there is no server
        startTransition(() => {
          setOn(!on);
          storeNow().toggleSaved(id);
        });
      }}
    />
  );
}
