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
  // «Очима гостя»: the profile as another person sees it (no editing, no money, earned medals only).
  const [guest, setGuest] = useState(false);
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
        <View style={{ flexDirection: 'row', gap: 8 * k }}>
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
            <View style={{ flex: 1, minWidth: 0, gap: 3 * k }}>
              <TextInput
                value={me.nick}
                editable={!guest}
                onChangeText={(nick) => setMe({ nick: nick.replace(/\s+/g, ' ').trimStart().slice(0, 24) })}
                placeholder="Додай ім’я"
                placeholderTextColor="rgba(255,255,255,0.5)"
                autoCorrect={false}
                accessibilityLabel="Ім’я"
                style={{ fontFamily: fontBold, fontSize: 24 * k, lineHeight: 30 * k, color: '#fff', paddingVertical: 0, minWidth: 0, marginRight: (guest ? 96 : 40) * k, outlineStyle: 'none' } as any}
              />
              <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, lineHeight: 18 * k, color: look.accent }}>{level.name}</Text>
              {worn && (
                <View style={{ alignSelf: 'flex-start', marginTop: 5 * k, borderRadius: 8 * k, borderWidth: 1, borderColor: worn.color, backgroundColor: 'rgba(0,0,0,0.38)', paddingHorizontal: 10 * k, paddingVertical: 5 * k }}>
                  <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k, color: worn.color }}>{worn.title}</Text>
                </View>
              )}
            </View>
          </View>
          {/* Like any social profile: who reads this cook and whom they read. Real counts: nobody yet. */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 22 * k }}>
            {([['0', 'читачів'], ['0', 'стежить'], [String(got.length), 'нагород']] as const).map(([n, l]) => (
              <View key={l}>
                <Text style={{ fontFamily: fontBold, fontSize: 17 * k, lineHeight: 21 * k, color: '#fff' }}>{n}</Text>
                <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: 'rgba(255,255,255,0.68)' }}>{l}</Text>
              </View>
            ))}
          </View>
            )}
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
        {guest && (
          <View style={{ position: 'absolute', right: 14 * k, top: 14 * k, height: 36 * k, paddingHorizontal: 16 * k, borderRadius: 100, backgroundColor: '#fff', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 13 * k, color: '#111' }}>Стежити</Text>
          </View>
        )}
        {!guest && (
          <Tap onPress={() => setLooks(true)} accessibilityRole="button" accessibilityLabel="Редагувати профіль" hitSlop={6} style={{ position: 'absolute', right: 14 * k, top: 14 * k, width: 36 * k, height: 36 * k, borderRadius: 100, backgroundColor: 'rgba(0,0,0,0.42)', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="pencil" size={17 * k} color="#fff" />
          </Tap>
        )}
      </View>

      {/* Three numbers on rounded tiles, each washed with its own colour. */}
      <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 12 * k }}>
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

      {/* The streak: the fire grows with the run, and every day of the week is a flame of its own. */}
      <View style={{ borderRadius: 28 * k, overflow: 'hidden', backgroundColor: t.glass, marginTop: 12 * k, padding: 16 * k, gap: 14 * k }}>
        {streak.run > 0 && <LinearGradient pointerEvents="none" colors={['rgba(255,138,61,0.34)', 'rgba(255,138,61,0)']} start={{ x: 0, y: 0 }} end={{ x: 0.9, y: 1 }} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }} />}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 * k }}>
          <Icon name="flame" size={(44 + Math.min(16, streak.run)) * k} color={streak.run ? SPOIL : t.textSoft} soft={0.4} />
          <Text style={{ fontFamily: fontBold, fontSize: 44 * k, lineHeight: 50 * k, color: streak.run ? SPOIL : t.text }}>{streak.run}</Text>
          <View style={{ flex: 1, marginLeft: 6 * k }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 15 * k, lineHeight: 19 * k, color: t.text }}>{daysWord(streak.run)} поспіль</Text>
            {streak.best > 0 && <Text style={soft}>рекорд {streak.best}</Text>}
          </View>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {DAYS.map((d, i) => (
            <View key={d} style={{ alignItems: 'center', gap: 4 * k }}>
              <View style={{ width: 40 * k, height: 40 * k, borderRadius: 14 * k, backgroundColor: streak.week[i] ? 'rgba(255,138,61,0.22)' : 'transparent', borderWidth: i === streak.today && !streak.week[i] ? 1.5 : 0, borderColor: t.text, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="flame" size={24 * k} color={streak.week[i] ? SPOIL : t.border} soft={streak.week[i] ? 0.45 : 0} />
              </View>
              <Text style={[soft, i === streak.today && { color: t.text, fontFamily: fontMedium }]}>{d}</Text>
            </View>
          ))}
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
