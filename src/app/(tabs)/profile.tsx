import { tab } from '../../components/tab';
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
import { ShareProfile } from '../../components/ShareProfile';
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

function Profile() {
  const k = useScale();
  const t = useTheme();
  const { me, setMe, cookLog, saved, savedSince, plan, cooked, claimed } = useStore();
  const [soon, setSoon] = useState(false);
  const [award, setAward] = useState<Award | null>(null);
  const txt = { fontFamily: font, fontSize: 14 * k, lineHeight: 18 * k, color: t.text };
  const soft = { fontFamily: fontLight, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft };
  const { list: badges, got, streak, level, worn, look, dishes } = useAwards();
  const [looks, setLooks] = useState(false);
  const [sharing, setSharing] = useState(false);
  // «Очима гостя»: the profile as another person sees it (no editing, no money, earned medals only).
  const [guest, setGuest] = useState(false);
  const money = Math.round(savedSince(0).saved);
  // The streak medal being worked on now.
  const aim = badges.find((b) => /^streak\d/.test(b.id) && !b.done);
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
  const size = 108 * k;

  return (
    <Page>
      <View pointerEvents="none" style={{ position: 'absolute', left: -20 * k, right: -20 * k, top: -160 * k, height: 470 * k }}>
        <Image source={require('../../../assets/awards/plate.webp')} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.8 }} contentFit="cover" />
        <LinearGradient colors={[look.top, 'rgba(0,0,0,0)']} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
        <LinearGradient colors={['rgba(22,22,22,0)', t.bg[0]]} locations={[0.35, 1]} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 * k }}>
        <Text style={{ fontFamily: fontBold, fontSize: 22 * k, lineHeight: 28 * k, color: t.text }}>Профіль</Text>
        <View style={{ flexDirection: 'row', gap: 8 * k }}>
          {!guest && (
            <Tap onPress={() => setSharing(true)} accessibilityRole="button" accessibilityLabel="Поділитися профілем">
              <Glass radius={100} style={{ width: 44 * k, height: 44 * k, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="share" size={21 * k} color={t.text} />
              </Glass>
            </Tap>
          )}
          <Tap onPress={() => setGuest(!guest)} accessibilityRole="button" accessibilityLabel="Очима гостя">
            <View style={{ width: 44 * k, height: 44 * k, borderRadius: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: guest ? t.text : t.glass }}>
              <Icon name="eye" size={22 * k} color={guest ? t.bg[0] : t.text} />
            </View>
          </Tap>
          {!guest && (
            <Tap onPress={() => router.push('/settings')} accessibilityRole="button" accessibilityLabel="Налаштування">
              <Glass radius={100} style={{ width: 44 * k, height: 44 * k, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="gear" size={22 * k} color={t.text} />
              </Glass>
            </Tap>
          )}
        </View>
      </View>

      {/* The top, as on any social profile: the photo, the name, the rank with the title, who reads whom.
          Brushed metal in the chosen colour lies behind it and fades into the page. */}
      <View style={{ alignItems: 'center', gap: 10 * k }}>
        <Tap
          onPress={async () => {
            if (guest) return;
            const uri = await pickAvatar().catch(() => null);
            if (uri) setMe({ avatar: uri });
          }}
          accessibilityRole="button"
          accessibilityLabel="Змінити фото"
          style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
        >
          <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center' }}>
            {me.avatar ? <Image source={{ uri: me.avatar }} style={{ width: size, height: size }} contentFit="cover" /> : <Icon name="user" size={44 * k} color={t.textSoft} />}
          </View>
          <Rim size={size} color={me.frame ?? look.accent} shine={level.n >= 6} />
          {!guest && (
            <View style={{ position: 'absolute', right: -2 * k, bottom: -2 * k, width: 32 * k, height: 32 * k, borderRadius: 100, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.bg[0] }}>
              <Icon name="camera" size={16 * k} color={t.bg[0]} />
            </View>
          )}
        </Tap>
        <TextInput
          value={me.nick}
          editable={!guest}
          onChangeText={(nick) => setMe({ nick: nick.replace(/\s+/g, ' ').trimStart().slice(0, 24) })}
          placeholder="Додай ім’я"
          placeholderTextColor="rgba(255,255,255,0.5)"
          autoCorrect={false}
          accessibilityLabel="Ім’я"
          style={{ alignSelf: 'stretch', textAlign: 'center', fontFamily: fontBold, fontSize: 24 * k, lineHeight: 30 * k, color: '#fff', paddingVertical: 0, minWidth: 0, outlineStyle: 'none' } as any}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8 * k, marginTop: -4 * k }}>
          <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, lineHeight: 18 * k, color: look.accent }}>{level.name}</Text>
          {/* The title from an award: a soft fill in its own colour, so it reads apart from the plain rank. */}
          {worn && (
            <View style={{ borderRadius: 100, backgroundColor: '#FFFFFF', paddingHorizontal: 12 * k, paddingVertical: 5 * k }}>
              <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k, color: '#1C1C1E' }}>{worn.title}</Text>
            </View>
          )}
        </View>
        {/* Real counts: nobody follows anybody yet. */}
        <View style={{ flexDirection: 'row', alignSelf: 'stretch', marginTop: 6 * k }}>
          {([['0', 'читачів'], ['0', 'стежить'], [String(got.length), 'нагород']] as const).map(([n, l], i) => (
            <View key={l} style={{ flex: 1, alignItems: 'center', borderLeftWidth: i ? 1 : 0, borderColor: t.border }}>
              <Text style={{ fontFamily: fontBold, fontSize: 18 * k, lineHeight: 22 * k, color: '#fff' }}>{n}</Text>
              <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft }}>{l}</Text>
            </View>
          ))}
        </View>
        {guest ? (
          <View style={{ alignSelf: 'stretch', height: 44 * k, borderRadius: 100, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', marginTop: 6 * k }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: '#111' }}>Стежити</Text>
          </View>
        ) : (
          <View style={{ alignSelf: 'stretch', flexDirection: 'row', gap: 8 * k, marginTop: 6 * k }}>
            <Tap onPress={() => setLooks(true)} accessibilityRole="button" accessibilityLabel="Редагувати профіль" style={{ flex: 1, height: 44 * k, borderRadius: 100, backgroundColor: t.glassStrong, flexDirection: 'row', gap: 8 * k, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="pencil" size={16 * k} color={t.text} />
              <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.text }}>Редагувати профіль</Text>
            </Tap>
          </View>
        )}
        {level.next !== undefined && (
          <View style={{ alignSelf: 'stretch', gap: 7 * k, marginTop: 8 * k }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft }}>{level.nextName}</Text>
              <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k, color: t.text }}>{dishes} / {level.next}</Text>
            </View>
            <View style={{ height: 6 * k, borderRadius: 100, backgroundColor: t.glassStrong, overflow: 'hidden' }}>
              <View style={{ width: `${Math.max(3, Math.round(((dishes - level.from) / (level.next - level.from)) * 100))}%`, height: '100%', borderRadius: 100, backgroundColor: look.accent }} />
            </View>
          </View>
        )}
      </View>

      {/* Three numbers on rounded tiles, each washed with its own colour. */}
      <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 20 * k }}>
        {stats.filter((x) => !guest || !x.to).map((x) => {
          const body = (
            <View style={{ borderRadius: 24 * k, overflow: 'hidden', backgroundColor: t.glass, padding: 14 * k, gap: 10 * k }}>
              <LinearGradient pointerEvents="none" colors={[x.color + '38', x.color + '00']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />
              <View style={{ width: 34 * k, height: 34 * k, borderRadius: 100, backgroundColor: x.color, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name={x.icon} size={18 * k} color="#1C1C1E" soft={0.25} />
              </View>
              <View>
                <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fontBold, fontSize: (x.n.length > 7 ? 15 : 20) * k, lineHeight: 25 * k, color: t.text }}>{x.n}</Text>
                <Text numberOfLines={1} style={[soft, { lineHeight: 15 * k }]}>{x.label}</Text>
              </View>
            </View>
          );
          return x.to ? (
            <Tap key={x.label} onPress={() => router.push(x.to as any)} accessibilityRole="button" accessibilityLabel={`${x.n} ${x.label}`} style={{ flex: 1 }}>{body}</Tap>
          ) : (
            <View key={x.label} style={{ flex: 1 }}>{body}</View>
          );
        })}
      </View>

      {/* The streak, kept small: the run, this week's flames, and the next streak medal filling up. */}
      <View style={{ borderRadius: 24 * k, overflow: 'hidden', backgroundColor: t.glass, marginTop: 12 * k, paddingHorizontal: 14 * k, paddingVertical: 12 * k, gap: 12 * k }}>
        {streak.run > 0 && <LinearGradient pointerEvents="none" colors={['rgba(255,138,61,0.30)', 'rgba(255,138,61,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
          <View style={{ flex: 1, gap: 8 * k }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k }}>
              <Icon name="flame" size={24 * k} color={streak.run ? SPOIL : t.textSoft} soft={0.4} />
              <Text style={{ fontFamily: fontBold, fontSize: 24 * k, lineHeight: 28 * k, color: streak.run ? SPOIL : t.text }}>{streak.run}</Text>
              <Text style={{ flex: 1, fontFamily: fontMedium, fontSize: 13 * k, lineHeight: 17 * k, color: t.text }}>{daysWord(streak.run)} поспіль</Text>
              {!guest && streak.best > 0 && <Text style={soft}>рекорд {streak.best}</Text>}
            </View>
            {!guest && <View style={{ flexDirection: 'row', gap: 6 * k }}>
              {DAYS.map((d, i) => (
                <View key={d} style={{ alignItems: 'center', gap: 2 * k }}>
                  <View style={{ width: 28 * k, height: 28 * k, borderRadius: 10 * k, backgroundColor: streak.week[i] ? 'rgba(255,138,61,0.22)' : 'transparent', borderWidth: i === streak.today && !streak.week[i] ? 1.5 : 0, borderColor: t.text, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="flame" size={18 * k} color={streak.week[i] ? SPOIL : t.border} soft={streak.week[i] ? 0.45 : 0} />
                  </View>
                  <Text style={[soft, { fontSize: 12 * k, lineHeight: 14 * k }, i === streak.today && { color: t.text, fontFamily: fontMedium }]}>{d}</Text>
                </View>
              ))}
            </View>}
          </View>
          {!guest && aim && (
            <Tap onPress={() => setAward(aim)} accessibilityRole="button" accessibilityLabel={aim.title} style={{ alignItems: 'center', gap: 4 * k }}>
              <Medal a={aim} size={58 * k} ring />
              <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k, color: t.text }}>{aim.now} / {aim.goal}</Text>
            </Tap>
          )}
        </View>
        {!guest && !streak.week[streak.today] && (
          <Tap
            onPress={() => router.push(todo ? (`/recipe/${todo.recipe}` as any) : '/plan')}
            accessibilityRole="button"
            style={({ pressed }) => ({ height: 44 * k, borderRadius: 100, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 * k, opacity: pressed ? 0.8 : 1 })}
          >
            <Text numberOfLines={1} style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.bg[0] }}>{todo ? `Приготувати: ${byId(todo.recipe)?.name}` : 'Обрати страву на сьогодні'}</Text>
          </Tap>
        )}
      </View>

      {!guest && <Shelf ids={saved} />}

      {/* The catalogue: every medal, earned ones first, the rest with a ring that fills. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28 * k, marginBottom: 14 * k }}>
        <Head icon="trophy" color="#F6D58A" title="Моя колекція" count={(guest ? String(got.length) : `${got.length} з ${badges.length}`) as any} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 * k }}>
        {catalogue.filter((b) => !guest || b.done).map((b) => (
          <Tap key={b.id} onPress={() => setAward(b)} accessibilityRole="button" accessibilityLabel={b.title} style={{ width: '25%', alignItems: 'center', gap: 6 * k }}>
            <View style={{ height: 68 * k, justifyContent: 'center' }}>
              <Medal a={b} size={b.done ? 66 * k : 56 * k} ring />
              {!guest && b.done && !(claimed ?? {})[b.id] && <View style={{ position: 'absolute', right: 0, top: 2 * k, width: 12 * k, height: 12 * k, borderRadius: 100, backgroundColor: SPOIL, borderWidth: 2, borderColor: t.bg[0] }} />}
            </View>
            <Text style={[soft, { textAlign: 'center', lineHeight: 14 * k, color: b.done ? t.text : t.textSoft, paddingHorizontal: 2 * k, alignSelf: 'stretch' }]}>{b.title}</Text>
          </Tap>
        ))}
      </View>
      <AwardSheet a={award && (badges.find((b) => b.id === award.id) ?? award)} onClose={() => setAward(null)} />
      <LookSheet open={looks} onClose={() => setLooks(false)} />
      <ShareProfile open={sharing} onClose={() => setSharing(false)} />

      {SOCIAL && (<>
      <Text style={[txt, { fontFamily: fontMedium, fontSize: 17 * k, lineHeight: 22 * k, marginTop: 30 * k, marginBottom: 10 * k }]}>Друзі</Text>
      <Glass radius={16} style={{ padding: 16 * k, alignItems: 'center', gap: 10 * k }}>
        <Text style={[txt, { color: t.textSoft, textAlign: 'center' }]}>Тут будуть твої друзі: що вони готують і де їдять.</Text>
        <Tap
          onPress={() => setSoon(true)}
          accessibilityRole="button"
          style={({ pressed }) => ({ backgroundColor: t.text, borderRadius: 100, paddingHorizontal: 20 * k, height: 40 * k, justifyContent: 'center' })}
        >
          <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.bg[0] }}>Додати друзів</Text>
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

export default tab(Profile);
