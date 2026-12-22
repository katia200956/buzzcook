import { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { headerTop } from './Header';
import { Screen } from './Screen';
import { useScale } from './scale';
import { Enter } from './motion';

// Plain scrolling page for the tabs other than home. The header row (calories, search, map,
// settings, savings) lives only on the home screen, so here the content starts near the top.
export function Page({ children, bottom = 150 }: { children: ReactNode; bottom?: number }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  return (
    <Screen>
      <ScrollView
        contentContainerStyle={{ paddingTop: headerTop(insets.top, k), paddingBottom: bottom * k, paddingLeft: 20 * k, paddingRight: 20 * k }}
        showsVerticalScrollIndicator={false}
      >
        <Enter y={8} duration={320}>{children}</Enter>
      </ScrollView>
    </Screen>
  );
}
