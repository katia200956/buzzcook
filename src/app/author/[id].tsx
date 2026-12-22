import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { AuthorDot, BUZZCOOK } from '../../components/Author';
import { CoverTile } from '../../components/Cover';
import { Tap } from '../../components/motion';
import { useScale } from '../../components/scale';
import { SubPage } from '../../components/SubPage';
import { Text } from '../../components/Text';
import { allRecipes, isShown } from '../../data';
import { font, fontBold, fontMedium, useTheme } from '../../theme';

// An author's page: who they are and every recipe of theirs. For now the only author is Buzzcook.
export default function AuthorPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const k = useScale();
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [n, setN] = useState(24);
  if (id === 'me') return <Redirect href="/profile" />;
  const list = allRecipes.filter((r) => isShown(r.id));
  const size = (Math.min(width, 520) - 40 * k - 12 * k) / 2;
  return (
    <SubPage title="Автор">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 * k, borderRadius: 30 * k, backgroundColor: t.glass, padding: 20 * k }}>
        <AuthorDot id={BUZZCOOK.id} size={84 * k} />
        <View style={{ flex: 1, gap: 8 * k }}>
          <Text style={{ fontFamily: fontBold, fontSize: 24 * k, lineHeight: 30 * k, color: t.text }}>{BUZZCOOK.name}</Text>
          <View>
            <Text style={{ fontFamily: fontBold, fontSize: 17 * k, lineHeight: 21 * k, color: t.text }}>{list.length}</Text>
            <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft }}>рецептів</Text>
          </View>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 * k, rowGap: 18 * k, marginTop: 20 * k }}>
        {list.slice(0, n).map((r) => <CoverTile key={r.id} recipe={r} size={size} />)}
      </View>
      {n < list.length && (
        <Tap onPress={() => setN(n + 24)} accessibilityRole="button" style={{ alignSelf: 'center', marginTop: 20 * k, height: 44 * k, paddingHorizontal: 24 * k, borderRadius: 100, backgroundColor: t.glass, justifyContent: 'center' }}>
          <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.text }}>Показати ще</Text>
        </Tap>
      )}
    </SubPage>
  );
}
