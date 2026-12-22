import { router } from 'expo-router';
import { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from './Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fontBold, fontMedium, useTheme } from '../theme';
import { headerTop } from './Header';
import { Screen } from './Screen';
import { useScale } from './scale';
import { Enter, Tap } from './motion';

// A screen opened from home (settings, savings): a round back button, a title, then the content.
export function SubPage({ title, children }: { title: string; children: ReactNode }) {
  const k = useScale();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <Screen>
      <View style={{ paddingTop: headerTop(insets.top, k), paddingHorizontal: 20 * k, paddingBottom: 8 * k, flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
        <Tap
          onPress={back}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Назад"
          style={({ pressed }) => ({ width: 44 * k, height: 44 * k, borderRadius: 100, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
        >
          <Text style={{ fontFamily: fontMedium, fontSize: 20 * k, lineHeight: 22 * k, color: t.text, marginTop: -2 * k }}>‹</Text>
        </Tap>
        <Text style={{ flex: 1, fontFamily: fontBold, fontSize: 22 * k, lineHeight: 28 * k, color: t.text }}>{title}</Text>
      </View>
      <ScrollView contentContainerStyle={{ paddingTop: 12 * k, paddingBottom: 60 * k, paddingHorizontal: 20 * k }} showsVerticalScrollIndicator={false}>
        <Enter y={12}>{children}</Enter>
      </ScrollView>
    </Screen>
  );
}
