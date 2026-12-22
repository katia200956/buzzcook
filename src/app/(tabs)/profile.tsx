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
import { DAYS, daysWord, proofTimes, streakOf } from '../../data/streak';
import { achievements, Badge } from '../../data/achievements';
import { Icon, IconName } from '../../components/Icon';
import { Head } from '../../components/FridgeStage';
import { CoverTile } from '../../components/Cover';
import { font, fontBold, fontLight, fontMedium, useTheme } from '../../theme';
import { Tap, Enter } from '../../components/motion';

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
  const { me, setMe, cookLog, saved, savedSince, plan, cooked, visits } = useStore();
  const [soon, setSoon] = useState(false);
  const [allBadges, setAllBadges] = useState(false);
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 18 * k, color: t.text };
  const soft = { fontFamily: fontLight, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft };
  const streak = streakOf(proofTimes(cookLog));
  const money = Math.round(savedSince(0).saved);
  const badges = achievements(cookLog, money, streak.best, visits);
  const got = badges.filter((b) => b.done);
  // The nearest goal: the one with the largest share already done.
  const next = badges.filter((b) => !b.done).sort((a, b) => b.now / b.goal - a.now / a.goal)[0];
  const left = next ? next.goal - next.now : 0;
  // Today's dish from the plan that is not cooked yet: where «Приготувати сьогодні» leads.
  const day = WEEK[(new Date().getDay() + 6) % 7];
  const doneToday = cooked[weekKey(0)] ?? [];
  const todo = plan.find((p) => p.day === day && isShown(p.recipe) && !doneToday.includes(`${p.day}|${p.meal}`));
  const stats: { n: string; label: string; icon: IconName; color: string; to?: string }[] = [
    { n: String(cookLog.length), label: 'страв', icon: 'pot', color: '#FF9F45' },
    { n: `${money} грн`, label: 'економія', icon: 'coins', color: GREEN, to: '/savings' },
    { n: String(saved.filter(isShown).length), label: 'уподобано', icon: 'heart', color: '#FF8FA3' },
  ];
  const size = 84 * k;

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
          <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', backgroundColor: t.glassStrong, alignItems: 'center', justifyContent: 'center' }}>
            {me.avatar ? (
              <Image source={{ uri: me.avatar }} style={{ width: size, height: size }} contentFit="cover" />
            ) : (
              <Icon name="user" size={38 * k} color={t.textSoft} />
            )}
          </View>
          <View style={{ position: 'absolute', right: -2 * k, bottom: -2 * k, width: 30 * k, height: 30 * k, borderRadius: 100, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: t.bg[0] }}>
            <Icon name="camera" size={15 * k} color={t.bg[0]} />
          </View>
        </Tap>

        <View style={{ flex: 1, minWidth: 0 }}>
          <TextInput
            value={me.nick}
            onChangeText={(nick) => setMe({ nick: nick.replace(/\s+/g, ' ').trimStart().slice(0, 24) })}
            placeholder="Додай ім’я"
            placeholderTextColor={t.textSoft}
            autoCorrect={false}
            accessibilityLabel="Ім’я"
            style={{ fontFamily: fontMedium, fontSize: 20 * k, lineHeight: 26 * k, color: t.text, paddingVertical: 2 * k, minWidth: 0, outlineStyle: 'none' } as any}
          />
          <Text style={soft}>{me.avatar ? 'Натисни на ім’я, щоб змінити' : 'Натисни на кружечок, щоб додати фото'}</Text>
        </View>
      </View>

      {/* Three numbers, each about something different: dishes, money, liked. */}
      <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 18 * k }}>
        {stats.map((s) => {
          const body = (
            <Glass radius={20} style={{ height: 84 * k, paddingHorizontal: 10 * k, justifyContent: 'center', gap: 3 * k }}>
              <Icon name={s.icon} size={18 * k} color={s.color} soft={0.35} />
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fontBold, fontSize: (s.n.length > 7 ? 14 : 17) * k, lineHeight: 22 * k, color: t.text }}>{s.n}</Text>
              <Text numberOfLines={1} style={[soft, { lineHeight: 14 * k }]}>{s.label}</Text>
            </Glass>
          );
          return s.to ? (
            <Tap key={s.label} onPress={() => router.push(s.to as any)} accessibilityRole="button" accessibilityLabel={`${s.n} ${s.label}`} style={{ flex: 1 }}>
              {body}
            </Tap>
          ) : (
            <View key={s.label} style={{ flex: 1 }}>{body}</View>
          );
        })}
      </View>

      {/* The streak: days in a row with a cooked dish, this week's days and the best run so far. */}
      <View style={{ marginTop: 28 * k, marginBottom: 10 * k }}>
        <Head icon="flame" color={SPOIL} title="Стрік" note="дні поспіль, коли ти готуєш і фотографуєш страву" />
      </View>
      <Glass radius={20} style={{ padding: 16 * k, gap: 14 * k }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 * k }}>
          <Text style={{ fontFamily: fontBold, fontSize: 30 * k, lineHeight: 34 * k, color: streak.run ? SPOIL : t.text }}>{streak.run}</Text>
          <Text style={[txt, { flex: 1 }]}>{daysWord(streak.run)} поспіль</Text>
          {streak.best > 0 && <Text style={soft}>найдовший: {streak.best}</Text>}
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          {DAYS.map((d, i) => (
            <View key={d} style={{ alignItems: 'center', gap: 5 * k }}>
              <View style={{ width: 32 * k, height: 32 * k, borderRadius: 100, borderWidth: 1.5, borderColor: streak.week[i] ? SPOIL : i === streak.today ? t.text : t.border, backgroundColor: streak.week[i] ? SPOIL : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                {streak.week[i] && <Icon name="check" size={16 * k} color="#222222" soft={0} />}
              </View>
              <Text style={[soft, i === streak.today && { color: t.text, fontFamily: fontMedium }]}>{d}</Text>
            </View>
          ))}
        </View>
        {!streak.week[streak.today] && (
          <View style={{ gap: 8 * k }}>
            {todo && <Text style={soft}>Сьогодні в плані: {byId(todo.recipe)?.name}</Text>}
            <Tap
              onPress={() => router.push(todo ? (`/recipe/${todo.recipe}` as any) : '/plan')}
              accessibilityRole="button"
              style={({ pressed }) => ({ height: 44 * k, borderRadius: 100, backgroundColor: t.text, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.8 : 1 })}
            >
              <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.bg[0] }}>{todo ? 'Приготувати сьогодні' : 'Обрати страву на сьогодні'}</Text>
            </Tap>
          </View>
        )}
        {streak.run > 0 && <Text style={soft}>{streak.freeze ? 'Один пропущений день на тиждень прощається.' : 'Пропущений день цього тижня вже прощено: наступний обнулить стрік.'}</Text>}
      </Glass>

      {/* Achievements: the nearest goal with its progress first, then the badges. */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28 * k, marginBottom: 10 * k }}>
        <Head icon="trophy" color="#FFD166" title="Досягнення" count={`${got.length} з ${badges.length}` as any} />
        <Tap onPress={() => setAllBadges(!allBadges)} hitSlop={10} accessibilityRole="button" style={{ height: 36 * k, justifyContent: 'center' }}>
          <Text style={[txt, { fontFamily: fontMedium, fontSize: 13 * k, color: t.textSoft }]}>{allBadges ? 'Згорнути' : 'Усі ›'}</Text>
        </Tap>
      </View>
      {next && (
        <Glass radius={20} style={{ padding: 14 * k, flexDirection: 'row', alignItems: 'center', gap: 14 * k, marginBottom: 16 * k }}>
          <Medal b={next} size={56 * k} lit />
          <View style={{ flex: 1, minWidth: 0, gap: 6 * k }}>
            <Text style={[soft, { lineHeight: 14 * k }]}>наступне</Text>
            <Text style={{ fontFamily: fontMedium, fontSize: 15 * k, lineHeight: 19 * k, color: t.text }}>{next.title}</Text>
            <View style={{ height: 6 * k, borderRadius: 100, backgroundColor: t.glassStrong, overflow: 'hidden' }}>
              <View style={{ width: `${Math.max(4, Math.round((next.now / next.goal) * 100))}%`, height: '100%', borderRadius: 100, backgroundColor: next.color }} />
            </View>
            <Text style={soft}>{next.now === 0 && next.goal === 1 ? next.hint : `ще ${left} ${plural(left, next.unit)}`}</Text>
          </View>
        </Glass>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 * k }}>
        {(allBadges ? badges : [...got, ...badges.filter((b) => !b.done && b !== next)].slice(0, 4)).map((b, i) => (
          <Enter key={b.id} delay={i * 40} y={10} style={{ width: '25%', alignItems: 'center', gap: 6 * k }}>
            <Medal b={b} size={58 * k} />
            <Text numberOfLines={2} style={[soft, { textAlign: 'center', lineHeight: 14 * k, color: b.done ? t.text : t.textSoft, paddingHorizontal: 2 * k }]}>{b.title}</Text>
          </Enter>
        ))}
      </View>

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

      <Shelf ids={saved} />
    </Page>
  );
}

const plural = (n: number, [one, few, many]: [string, string, string]) => {
  const a = n % 10;
  const b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};

// A badge: its own icon in its own colour once earned, a quiet grey outline while it waits.
function Medal({ b, size, lit }: { b: Badge; size: number; lit?: boolean }) {
  const t = useTheme();
  const on = b.done || lit;
  return (
    <View
      accessibilityLabel={`${b.title}: ${b.done ? 'отримано' : b.hint}`}
      style={{ width: size, height: size, borderRadius: 100, borderWidth: 1.5, borderColor: b.done ? b.color : t.border, backgroundColor: b.done ? b.color + '2E' : 'transparent', alignItems: 'center', justifyContent: 'center' }}
    >
      <Icon name={b.icon as IconName} size={size * 0.5} color={on ? b.color : t.textSoft} soft={on ? 0.35 : 0.18} />
    </View>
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
