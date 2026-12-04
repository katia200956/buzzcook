import { View } from 'react-native';
import { useTheme } from '../theme';
import { useScale } from './scale';

// The first-launch slides (src/app/welcome.tsx) and the sign-in screen after them share one bar.
export const WELCOME_SLIDES = 4;
export const WELCOME_STEPS = WELCOME_SLIDES + 1;

export function Progress({ step }: { step: number }) {
  const k = useScale();
  const t = useTheme();
  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: 6 * k }}>
      {Array.from({ length: WELCOME_STEPS }, (_, i) => (
        <View key={i} style={{ height: 4 * k, flex: 1, borderRadius: 2, backgroundColor: i <= step ? t.text : t.textSoft, opacity: i <= step ? 1 : 0.3 }} />
      ))}
    </View>
  );
}
