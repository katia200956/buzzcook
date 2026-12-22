import { ReactNode, RefObject, useEffect, useState } from 'react';
import { Animated, Modal, Pressable, useWindowDimensions } from 'react-native';
import { EASE, ND } from './motion';
import { useScale } from './scale';
import { useTheme } from '../theme';

// Anything that can say where it is on the screen (a View, a Pressable).
export type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void };

// A menu that opens from the button that was pressed, not from the bottom of the screen: it grows
// out of the button's corner and sits right under it. A tap anywhere else closes it.
export function Popover({ open, onClose, anchor, width = 290, est = 0, children }: { open: boolean; onClose: () => void; anchor: RefObject<Measurable | null>; width?: number; est?: number; children: ReactNode }) {
  const k = useScale();
  const t = useTheme();
  const { width: winW, height: winH } = useWindowDimensions();
  const [at, setAt] = useState<{ top: number; right: number } | null>(null);
  const [v] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!open) return;
    anchor.current?.measureInWindow((x, y, w, h) => {
      // Opens under its button, right edges together; a button on the left must not push the menu off the screen.
      const pw = Math.min(width * k, winW - 24 * k);
      // Near the bottom of the screen there is no room under the button: the menu opens above it.
      const under = y + h + 8 * k;
      setAt({ top: est && under + est * k > winH - 16 * k ? Math.max(16 * k, y - est * k - 8 * k) : under, right: Math.min(Math.max(12 * k, winW - (x + w)), winW - pw - 12 * k) });
      v.setValue(0);
      Animated.timing(v, { toValue: 1, duration: 220, easing: EASE, useNativeDriver: ND }).start();
    });
  }, [open, anchor, k, winW, winH, v, width, est]);

  return (
    <Modal visible={open} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Pressable onPress={onClose} accessibilityLabel="Закрити меню" style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.25)' }}>
        {at && (
          <Animated.View
            style={{
              position: 'absolute',
              top: at.top,
              right: at.right,
              width: Math.min(width * k, winW - 24 * k),
              maxHeight: winH - at.top - 24 * k,
              borderRadius: 20 * k,
              backgroundColor: t.bg[0],
              borderWidth: 1,
              borderColor: t.border,
              paddingHorizontal: 16 * k,
              paddingVertical: 8 * k,
              boxShadow: '0px 12px 32px rgba(0,0,0,0.28)',
              opacity: v,
              transformOrigin: 'top right',
              transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.86, 1] }) }],
            }}
          >
            {/* Taps inside the menu must not close it. */}
            <Pressable onPress={() => {}} style={{ cursor: 'auto' } as object}>{children}</Pressable>
          </Animated.View>
        )}
      </Pressable>
    </Modal>
  );
}
