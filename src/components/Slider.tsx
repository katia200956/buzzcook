import { useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, Platform, View } from 'react-native';
import { Text } from './Text';
import { ND } from './motion';
import { fontMedium, fontLight, useTheme } from '../theme';
import { useScale } from './scale';

// A thin track with a round thumb: drag or tap anywhere on it. The value is shown above, and
// committed when the finger lifts (so a drag does not save on every pixel).
export function Slider({
  min,
  max,
  step,
  value,
  onChange,
  format,
  ends,
  label,
}: {
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
  ends?: [string, string];
  label?: string;
}) {
  const k = useScale();
  const t = useTheme();
  const [live, setLive] = useState<number | null>(null);
  const width = useRef(1);
  // The thumb swells a little while it is held, so the drag feels caught.
  const [grab] = useState(() => new Animated.Value(0));
  const held = live !== null;
  useEffect(() => {
    Animated.spring(grab, { toValue: held ? 1 : 0, stiffness: 320, damping: 20, mass: 0.6, useNativeDriver: ND }).start();
  }, [held, grab]);
  const startX = useRef(0);
  const shown = live ?? value;

  const clamp = (x: number) => {
    const v = min + (Math.max(0, Math.min(1, x / width.current)) * (max - min));
    return Math.max(min, Math.min(max, Math.round(v / step) * step));
  };
  const latest = useRef({ onChange, clamp });
  useEffect(() => {
    latest.current = { onChange, clamp };
  });

  // The refs are read only inside the touch handlers, never while rendering.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        startX.current = e.nativeEvent.locationX;
        setLive(latest.current.clamp(startX.current));
      },
      onPanResponderMove: (_e, g) => setLive(latest.current.clamp(startX.current + g.dx)),
      onPanResponderRelease: (_e, g) => {
        latest.current.onChange(latest.current.clamp(startX.current + g.dx));
        setLive(null);
      },
      onPanResponderTerminate: () => setLive(null),
    }),
  );

  const frac = (shown - min) / (max - min);
  const thumb = 26 * k;
  return (
    <View style={{ marginTop: 6 * k }}>
      <Text style={{ fontFamily: fontMedium, fontSize: 18 * k, lineHeight: 22 * k, color: t.text }}>{format(shown)}</Text>
      <View
        {...pan.panHandlers}
        onLayout={(e) => {
          width.current = Math.max(1, e.nativeEvent.layout.width);
        }}
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: format(shown) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onChange(Math.max(min, Math.min(max, value + (e.nativeEvent.actionName === 'increment' ? step : -step))))}
        style={[{ height: 40 * k, justifyContent: 'center', cursor: 'pointer' } as any, Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none' } as any) : null]}
      >
        <View pointerEvents="none" style={{ height: 4 * k, borderRadius: 4 * k, backgroundColor: t.textSoft, opacity: 0.35 }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, width: `${frac * 100}%`, height: 4 * k, borderRadius: 4 * k, backgroundColor: t.text }} />
        <Animated.View
          pointerEvents="none"
          style={{
            transform: [{ scale: grab.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }],
            position: 'absolute',
            left: `${frac * 100}%`,
            marginLeft: -thumb / 2,
            width: thumb,
            height: thumb,
            borderRadius: thumb / 2,
            backgroundColor: '#FFFFFF',
            borderWidth: 1,
            borderColor: 'rgba(0,0,0,0.15)',
            boxShadow: '0px 2px 6px rgba(0,0,0,0.35)',
          } as any}
        />
      </View>
      {ends && (
        <View pointerEvents="none" style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={{ fontFamily: fontLight, fontSize: 11 * k, color: t.textSoft }}>{ends[0]}</Text>
          <Text style={{ fontFamily: fontLight, fontSize: 11 * k, color: t.textSoft }}>{ends[1]}</Text>
        </View>
      )}
    </View>
  );
}
