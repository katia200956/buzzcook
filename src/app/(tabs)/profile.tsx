import { Image } from 'expo-image';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Glass } from '../../components/Glass';
import { Page } from '../../components/Page';
import { useScale } from '../../components/scale';
import { useStore } from '../../components/store';
import { byId, isShown, Recipe, weekStart } from '../../data';
import { CoverTile } from '../../components/Cover';
import { font, fontBold, fontLight, fontMedium, useTheme } from '../../theme';

// Weeks in a row (this one or the last counting as the latest) with at least one dish cooked.
function weeksInRow(log: { at: number }[]) {
  if (!log.length) return 0;
  let n = 0;
  for (let w = 0; w > -104; w--) {
    const from = weekStart(w).getTime();
    const to = weekStart(w + 1).getTime();
    const any = log.some((x) => x.at >= from && x.at < to);
    if (any) n++;
    else if (w < 0) break; // this week may still be empty
  }
  return n;
}

// A square avatar from the gallery, shrunk to 320 px so it fits in the local save.
async function pickAvatar(): Promise<string | null> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return null;
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: 'images', allowsEditing: true, aspect: [1, 1], quality: 1 });
  const asset = res.canceled ? null : res.assets?.[0];
  if (!asset) return null;
  const ctx = ImageManipulator.manipulate(asset.uri);
  ctx.resize({ width: 320 });
  const img = await (await ctx.renderAsync()).saveAsync({ format: SaveFormat.JPEG, base64: true, compress: 0.8 });
  return img.base64 ? `data:image/jpeg;base64,${img.base64}` : null;
}

// The profile: avatar on the left, nickname on the right with three numbers under it
// (dishes cooked, streak, a third one still to come), then friends, liked and saved recipes and
// followed authors. Settings live behind the gear on the home screen.
export default function Profile() {
  const k = useScale();
  const t = useTheme();
  const { me, setMe, cookLog, liked, saved } = useStore();
  const [soon, setSoon] = useState(false);
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 18 * k, color: t.text };
  const soft = { fontFamily: fontLight, fontSize: 11.5 * k, lineHeight: 14 * k, color: t.textSoft };
  const stats: [string, string][] = [
    [String(cookLog.length), 'Страв'],
    [String(weeksInRow(cookLog)), 'Тижнів поспіль'],
    ['', ''],
  ];
  const size = 96 * k;

  return (
    <Page>
      <Text style={{ fontFamily: fontBold, fontSize: 24.5 * k, lineHeight: 30 * k, color: t.text, marginBottom: 18 * k }}>Профіль</Text>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 * k }}>
        <Pressable
          onPress={async () => {
            const uri = await pickAvatar().catch(() => null);
            if (uri) setMe({ avatar: uri });
          }}
          accessibilityRole="button"
          accessibilityLabel="Змінити аватарку"
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: t.glassStrong, alignItems: 'center', justifyContent: 'center' }}>
            {me.avatar ? (
              <Image source={{ uri: me.avatar }} style={{ width: size, height: size }} contentFit="cover" />
            ) : (
              <Image source={require('../../../assets/figma/user.svg')} style={{ width: 40 * k, height: 40 * k }} tintColor={t.textSoft} />
            )}
          </View>
          <View style={{ position: 'absolute', right: 0, bottom: 0, width: 28 * k, height: 28 * k, borderRadius: 100, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.bg[0] }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 16 * k, lineHeight: 18 * k, color: t.bg[0] }}>+</Text>
          </View>
        </Pressable>

        <View style={{ flex: 1 }}>
          <TextInput
            value={me.nick}
            onChangeText={(nick) => setMe({ nick: nick.replace(/\s/g, '').slice(0, 24) })}
            placeholder="@нікнейм"
            placeholderTextColor={t.textSoft}
            autoCapitalize="none"
            autoCorrect={false}
            accessibilityLabel="Нікнейм"
            style={{ fontFamily: fontMedium, fontSize: 19 * k, lineHeight: 24 * k, color: t.text, paddingVertical: 2 * k, outlineStyle: 'none' } as any}
          />
          <View style={{ flexDirection: 'row', marginTop: 10 * k }}>
            {stats.map(([n, label], i) => (
              <View key={i} style={{ flex: 1 }}>
                <Text style={{ fontFamily: fontBold, fontSize: 18 * k, lineHeight: 22 * k, color: t.text }}>{n}</Text>
                <Text style={soft}>{label}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <Text style={[txt, { fontFamily: fontMedium, fontSize: 17.3 * k, lineHeight: 22 * k, marginTop: 30 * k, marginBottom: 10 * k }]}>Друзі</Text>
      <Glass radius={16} style={{ padding: 16 * k, alignItems: 'center', gap: 10 * k }}>
        <Text style={[txt, { color: t.textSoft, textAlign: 'center' }]}>Тут будуть твої друзі: що вони готують і де їдять.</Text>
        <Pressable
          onPress={() => setSoon(true)}
          accessibilityRole="button"
          style={({ pressed }) => ({ backgroundColor: t.text, borderRadius: 100, paddingHorizontal: 20 * k, height: 40 * k, justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}
        >
          <Text style={{ fontFamily: fontMedium, fontSize: 14.4 * k, color: t.bg[0] }}>Додати друзів</Text>
        </Pressable>
        {soon && <Text style={soft}>Скоро: додавання друзів з’явиться в наступному оновленні.</Text>}
      </Glass>

      <Shelf title="Вподобані Рецепти" ids={liked} empty="Натисни ♡ на страві, і вона з’явиться тут." />
      <Shelf title="Збережені Рецепти" ids={saved} empty="Натисни «Зберегти» на страві, щоб готувати її пізніше." />

      <Text style={[txt, { fontFamily: fontMedium, fontSize: 17.3 * k, lineHeight: 22 * k, marginTop: 30 * k, marginBottom: 10 * k }]}>Автори, На Яких Ти Підписаний</Text>
      <Glass radius={16} style={{ padding: 16 * k, alignItems: 'center' }}>
        <Text style={[txt, { color: t.textSoft, textAlign: 'center' }]}>Поки нікого. Скоро тут будуть кухарі й блогери з їхніми рецептами.</Text>
      </Glass>
    </Page>
  );
}

// A row of dishes that scrolls sideways, or a short hint while it is empty.
function Shelf({ title, ids, empty }: { title: string; ids: string[]; empty: string }) {
  const k = useScale();
  const t = useTheme();
  const list = ids.filter(isShown).map(byId).filter(Boolean) as Recipe[];
  return (
    <View style={{ marginTop: 30 * k }}>
      <Text style={{ fontFamily: fontMedium, fontSize: 17.3 * k, lineHeight: 22 * k, color: t.text, marginBottom: 10 * k }}>
        {title} {list.length > 0 && <Text style={{ color: t.textSoft }}>{list.length}</Text>}
      </Text>
      {list.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 * k }} contentContainerStyle={{ paddingHorizontal: 20 * k, gap: 12 * k }}>
          {list.map((r) => (
            <CoverTile key={r.id} recipe={r} size={130 * k} sub={`${r.total} хв · ${r.kcal} ккал`} />
          ))}
        </ScrollView>
      ) : (
        <Glass radius={16} style={{ padding: 16 * k, alignItems: 'center' }}>
          <Text style={{ fontFamily: font, fontSize: 14.4 * k, lineHeight: 18 * k, color: t.textSoft, textAlign: 'center' }}>{empty}</Text>
        </Glass>
      )}
    </View>
  );
}
