import { Image } from 'expo-image';
import { dur } from '../../data/dur';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { Text } from '../../components/Text';
import { Glass } from '../../components/Glass';
import { Page } from '../../components/Page';
import { useScale } from '../../components/scale';
import { useStore } from '../../components/store';
import { byId, DAYS as WEEK, isShown, Recipe, weekKey } from '../../data';
import { DAYS, daysWord } from '../../data/streak';
import { AwardSheet, LookSheet, Medal, Rim, useAwards } from '../../components/Awards';
import { LinearGradient } from 'expo-linear-gradient';
import { Award } from '../../data/awards';
import { Icon, IconName } from '../../components/Icon';
import { Head } from '../../components/FridgeStage';
import { CoverTile } from '../../components/Cover';
import { font, fontBold, fontLight, fontMedium, useTheme } from '../../theme';
import { Tap } from '../../components/motion';

const GREEN = '#4ADE80';
const SPOIL = '#FF8A3D';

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

// The profile: photo and name, three numbers (dishes, money saved, liked), the streak,
// achievements and liked recipes. The gear at the top opens the settings.
// Friends and followed authors are empty promises until they exist: hidden for launch (2026-12-05 review).
const SOCIAL = false;

export default function Profile() {
  const k = useScale();
  const t = useTheme();
  const { me, setMe, cookLog, saved, savedSince, plan, cooked, claimed } = useStore();
  const [soon, setSoon] = useState(false);
  const [award, setAward] = useState<Award | null>(null);
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 18 * k, color: t.text };
  const soft = { fontFamily: fontLight, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft };
  const { list: badges, got, streak, level, worn, look, dishes } = useAwards();
  const [looks, setLooks] = useState(false);
  const money = Math.round(savedSince(0).saved);
  const waiting = got.filter((b) => !(claimed ?? {})[b.id]);
  const catalogue = [...waiting, ...got.filter((b) => (claimed ?? {})[b.id]), ...badges.filter((b) => !b.done).sort((x, y) => y.now / y.goal - x.now / x.goal)];
  // Today's dish from the plan that is not cooked yet: where «Приготувати сьогодні» leads.
  const day = WEEK[(new Date().getDay() + 6) % 7];
  const doneToday = cooked[weekKey(0)] ?? [];
  const todo = plan.find((p) => p.day === day && isShown(p.recipe) && !doneToday.includes(`${p.day}|${p.meal}`));
  const stats: { n: string; label: string; icon: IconName; color: string; to?: string }[] = [
    { n: String(cookLog.length), label: 'страв', icon: 'pot', color: '#FF9F45' },
    { n: `${money} грн`, label: 'економія', icon: 'coins', color: GREEN, to: '/savings' },
    { n: String(saved.filter(isShown).length), label: 'уподобано', icon: 'heart', color: '#FF8FA3' },
  ];
  const size = 92 * k;

  return (
    <Page>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 * k }}>
        <Text style={{ fontFamily: fontBold, fontSize: 22 * k, lineHeight: 28 * k, color: t.text }}>Профіль</Text>
        <Tap onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Налаштування">
          <Glass radius={100} style={{ width: 44 * k, height: 44 * k, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="gear" size={22 * k} color={t.text} />
          </Glass>
        </Tap>
      </View>

      {/* The cook's plate: one piece of brushed metal in the chosen colour, with the photo set into it,
          the rank for cooked dishes engraved large and the title from an award on a small plaque. */}
      <View style={{ borderRadius: 30 * k, overflow: 'hidden', backgroundColor: '#2A2A2C' }}>
        <Image source={require('../../../assets/awards/plate.webp')} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} contentFit="cover" />
        <LinearGradient pointerEvents="none" colors={[look.top, 'rgba(0,0,0,0.35)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <View pointerEvents="none" style={{ position: 'absolute', left: 6 * k, right: 6 * k, top: 6 * k, bottom: 6 * k, borderRadius: 24 * k, borderWidth: 1, borderColor: 'rgba(255,255,255,0.10)' }} />
        <View style={{ padding: 20 * k, gap: 18 * k }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 * k }}>
            <Tap
              onPress={async () => {
                const uri = await pickAvatar().catch(() => null);
                if (uri) setMe({ avatar: uri });
              }}
              accessibilityRole="button"
              accessibilityLabel="Змінити фото"
              style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
            >
              <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center' }}>
                {me.avatar ? <Image source={{ uri: me.avatar }} style={{ width: size, height: size }} contentFit="cover" /> : <Icon name="user" size={40 * k} color={t.textSoft} />}
              </View>
              <Rim size={size} color={me.frame ?? look.accent} shine={level.n >= 6} />
            </Tap>
            <View style={{ flex: 1, minWidth: 0, gap: 4 * k }}>
              <TextInput
                value={me.nick}
                onChangeText={(nick) => setMe({ nick: nick.replace(/\s+/g, ' ').trimStart().slice(0, 24) })}
                placeholder="Додай ім’я"
                placeholderTextColor={t.textSoft}
                autoCorrect={false}
                accessibilityLabel="Ім’я"
                style={{ fontFamily: fontMedium, fontSize: 14 * k, lineHeight: 18 * k, color: 'rgba(255,255,255,0.72)', paddingVertical: 0, minWidth: 0, outlineStyle: 'none' } as any}
              />
              <Text style={{ fontFamily: fontBold, fontSize: 24 * k, lineHeight: 28 * k, color: look.accent, textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: { width: 0, height: 1.5 }, textShadowRadius: 1 }}>{level.name}</Text>
              {worn && (
                <View style={{ alignSelf: 'flex-start', marginTop: 4 * k, borderRadius: 8 * k, borderWidth: 1, borderColor: worn.color, backgroundColor: 'rgba(0,0,0,0.38)', paddingHorizontal: 10 * k, paddingVertical: 5 * k }}>
                  <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k, color: worn.color }}>{worn.title}</Text>
                </View>
              )}
            </View>
          </View>
          {level.next !== undefined && (
            <View style={{ gap: 7 * k }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: 'rgba(255,255,255,0.72)' }}>{level.nextName}</Text>
                <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k, color: '#fff' }}>{dishes} / {level.next}</Text>
              </View>
              <View style={{ height: 6 * k, borderRadius: 100, backgroundColor: 'rgba(0,0,0,0.45)', overflow: 'hidden' }}>
                <View style={{ width: `${Math.max(3, Math.round(((dishes - level.from) / (level.next - level.from)) * 100))}%`, height: '100%', borderRadius: 100, backgroundColor: look.accent }} />
              </View>
            </View>
          )}
        </View>
      </View>
      <Tap onPress={() => setLooks(true)} accessibilityRole="button" style={{ alignSelf: 'center', marginTop: 12 * k, height: 36 * k, paddingHorizontal: 18 * k, borderRadius: 100, backgroundColor: t.glass, justifyContent: 'center' }}>
        <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: t.text }}>Редагувати профіль</Text>
      </Tap>

      {/* Three numbers as round dials: dishes, money, liked. */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 22 * k }}>
        {stats.map((s) => {
          const d = 100 * k;
          const body = (
            <View style={{ alignItems: 'center', gap: 8 * k }}>
              <View style={{ width: d, height: d, borderRadius: d / 2, borderWidth: 2, borderColor: s.color, backgroundColor: t.glass, alignItems: 'center', justifyContent: 'center', gap: 2 * k }}>
                <Icon name={s.icon} size={20 * k} color={s.color} soft={0.35} />
                <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fontBold, fontSize: (s.n.length > 7 ? 13 : 17) * k, lineHeight: 22 * k, color: t.text, maxWidth: d - 14 * k }}>{s.n}</Text>
              </View>
              <Text numberOfLines={1} style={[soft, { lineHeight: 14 * k }]}>{s.label}</Text>
            </View>
          );
          return s.to ? (
            <Tap key={s.label} onPress={() => router.push(s.to as any)} accessibilityRole="button" accessibilityLabel={`${s.n} ${s.label}`}>{body}</Tap>
          ) : (
            <View key={s.label}>{body}</View>
          );
        })}
      </View>

      {/* The streak: a big number in a flame-coloured dial, this week's days beside it. */}
      <Glass radius={28} style={{ padding: 16 * k, gap: 14 * k, marginTop: 24 * k }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 * k }}>
          <View style={{ width: 76 * k, height: 76 * k, borderRadius: 100, backgroundColor: streak.run ? SPOIL : t.glassStrong, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="flame" size={16 * k} color={streak.run ? '#222222' : t.textSoft} soft={0.3} />
            <Text style={{ fontFamily: fontBold, fontSize: 24 * k, lineHeight: 28 * k, color: streak.run ? '#222222' : t.text }}>{streak.run}</Text>
          </View>
          <View style={{ flex: 1, gap: 10 * k }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={{ fontFamily: fontMedium, fontSize: 15 * k, lineHeight: 20 * k, color: t.text }}>{daysWord(streak.run)} поспіль</Text>
              {streak.best > 0 && <Text style={soft}>рекорд {streak.best}</Text>}
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              {DAYS.map((d, i) => (
                <View key={d} style={{ alignItems: 'center', gap: 4 * k }}>
                  <View style={{ width: 26 * k, height: 26 * k, borderRadius: 100, borderWidth: 1.5, borderColor: streak.week[i] ? SPOIL : i === streak.today ? t.text : t.border, backgroundColor: streak.week[i] ? SPOIL : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                    {streak.week[i] && <Icon name="check" size={13 * k} color="#222222" soft={0} />}
                  </View>
                  <Text style={[soft, i === streak.today && { color: t.text, fontFamily: fontMedium }]}>{d}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
        {!streak.week[streak.today] && (
          <Tap
            onPress={() => router.push(todo ? (`/recipe/${todo.recipe}` as any) : '/plan')}
            accessibilityRole="button"
            style={({ pressed }) => ({ height: 44 * k, borderRadius: 100, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 * k, opacity: pressed ? 0.8 : 1 })}
          >
            <Text numberOfLines={1} style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.bg[0] }}>{todo ? `Приготувати: ${byId(todo.recipe)?.name}` : 'Обрати страву на сьогодні'}</Text>
          </Tap>
        )}
      </Glass>

      <Shelf ids={saved} />

      {/* The catalogue: every medal, earned ones first, the rest with a ring that fills. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28 * k, marginBottom: 14 * k }}>
        <Head icon="trophy" color="#F6D58A" title="Моя колекція" count={`${got.length} з ${badges.length}` as any} />
        <Tap onPress={() => router.push('/collection?tab=hacks' as any)} hitSlop={10} accessibilityRole="button" style={{ height: 36 * k, justifyContent: 'center' }}>
          <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k, color: t.textSoft }]}>Лайфхаки ›</Text>
        </Tap>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 * k }}>
        {catalogue.map((b) => (
          <Tap key={b.id} onPress={() => setAward(b)} accessibilityRole="button" accessibilityLabel={b.title} style={{ width: '25%', alignItems: 'center', gap: 6 * k }}>
            <View style={{ height: 68 * k, justifyContent: 'center' }}>
              <Medal a={b} size={b.done ? 66 * k : 56 * k} ring />
              {b.done && !(claimed ?? {})[b.id] && <View style={{ position: 'absolute', right: 0, top: 2 * k, width: 12 * k, height: 12 * k, borderRadius: 100, backgroundColor: SPOIL, borderWidth: 2, borderColor: t.bg[0] }} />}
            </View>
            <Text style={[soft, { textAlign: 'center', lineHeight: 14 * k, color: b.done ? t.text : t.textSoft, paddingHorizontal: 2 * k, alignSelf: 'stretch' }]}>{b.title}</Text>
          </Tap>
        ))}
      </View>
      <AwardSheet a={award && (badges.find((b) => b.id === award.id) ?? award)} onClose={() => setAward(null)} />
      <LookSheet open={looks} onClose={() => setLooks(false)} />

      {SOCIAL && (<>
      <Text style={[txt, { fontFamily: fontMedium, fontSize: 17.3 * k, lineHeight: 22 * k, marginTop: 30 * k, marginBottom: 10 * k }]}>Друзі</Text>
      <Glass radius={16} style={{ padding: 16 * k, alignItems: 'center', gap: 10 * k }}>
        <Text style={[txt, { color: t.textSoft, textAlign: 'center' }]}>Тут будуть твої друзі: що вони готують і де їдять.</Text>
        <Tap
          onPress={() => setSoon(true)}
          accessibilityRole="button"
          style={({ pressed }) => ({ backgroundColor: t.text, borderRadius: 100, paddingHorizontal: 20 * k, height: 40 * k, justifyContent: 'center' })}
        >
          <Text style={{ fontFamily: fontMedium, fontSize: 14.4 * k, color: t.bg[0] }}>Додати друзів</Text>
        </Tap>
        {soon && <Text style={soft}>Скоро: додавання друзів з’явиться в наступному оновленні.</Text>}
      </Glass>
      </>)}
    </Page>
  );
}

// A row of dishes that scrolls sideways, or a short hint while it is empty.
function Shelf({ ids }: { ids: string[] }) {
  const k = useScale();
  const t = useTheme();
  const { premium } = useStore();
  const list = ids.filter(isShown).map(byId).filter(Boolean) as Recipe[];
  return (
    <View style={{ marginTop: 28 * k }}>
      <View style={{ marginBottom: 10 * k }}>
        <Head icon="heart" color="#FF8FA3" title="Уподобані рецепти" count={list.length || undefined} />
      </View>
      {list.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 * k }} contentContainerStyle={{ paddingHorizontal: 20 * k, gap: 12 * k }}>
          {list.map((r) => (
            <CoverTile key={r.id} recipe={r} size={130 * k} sub={premium ? `${dur(r.total)} · ${r.kcal} ккал` : dur(r.total)} />
          ))}
        </ScrollView>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
          <Text style={{ flex: 1, fontFamily: font, fontSize: 13 * k, lineHeight: 18 * k, color: t.textSoft }}>Натисни сердечко на страві, і вона з’явиться тут.</Text>
          <Tap onPress={() => router.push('/')} accessibilityRole="button">
            <Glass radius={100} style={{ height: 36 * k, paddingHorizontal: 16 * k, justifyContent: 'center' }}>
              <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: t.text }}>Знайти страви</Text>
            </Glass>
          </Tap>
        </View>
      )}
    </View>
  );
}
