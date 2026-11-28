import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Glass } from '../../components/Glass';
import { Page } from '../../components/Page';
import { Plate } from '../../components/Plate';
import { Lock } from '../../components/Premium';
import { useScale } from '../../components/scale';
import { Chip, MealTimeFields, NormCard } from '../../components/ProfileForm';
import { SavingsCard } from '../../components/Savings';
import { askReminders } from '../../components/reminders';
import { PLACES, uah } from '../../data/prices';
import { BUDGETS, TIMES } from '../../data/weekplan';
import { ThemeMode, useStore } from '../../components/store';
import { ALLERGIES, DIETS } from '../../data/profile';
import { byId } from '../../data';
import { font, sage, useTheme, fontBold } from '../../theme';

const themes: [ThemeMode, string][] = [
  ['system', 'авто'],
  ['light', 'світла'],
  ['dark', 'темна'],
];

export default function Profile() {
  const k = useScale();
  const t = useTheme();
  const { saved, themeMode, setThemeMode, user, signOut, premium, showPaywall, profile, setProfile, remind, setRemind } = useStore();
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 17.3 * k, color: t.text };
  const list = saved.map(byId).filter((r) => !!r);

  return (
    <Page>
      <Text style={[txt, { fontFamily: fontBold, fontSize: 20.2 * k, lineHeight: 23 * k }]}>профіль</Text>

      <View style={{ marginTop: 16 * k }}>
        <SavingsCard />
      </View>

      <Text style={[txt, { opacity: 0.6, marginTop: 20 * k, marginBottom: 8 * k }]}>вечері</Text>
      <Text style={[txt, { fontSize: 13 * k, color: t.textSoft }]}>бюджет на тиждень</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 * k, marginTop: 4 * k }}>
        {BUDGETS.map((b) => (
          <Chip key={b} on={profile.budget === b} label={uah(b)} onPress={() => setProfile({ budget: b })} />
        ))}
      </View>
      <Text style={[txt, { fontSize: 13 * k, color: t.textSoft, marginTop: 10 * k }]}>час на вечерю</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 * k, marginTop: 4 * k }}>
        {TIMES.map(([m, label]) => (
          <Chip key={m} on={profile.maxTime === m} label={label} onPress={() => setProfile({ maxTime: m })} />
        ))}
      </View>
      <Text style={[txt, { fontSize: 13 * k, color: t.textSoft, marginTop: 10 * k }]}>коли не готую, зазвичай їм</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 * k, marginTop: 4 * k }}>
        {PLACES.map((p) => (
          <Chip key={p.id} on={profile.eatOut === p.id} label={p.label} onPress={() => setProfile({ eatOut: p.id })} />
        ))}
      </View>

      <Text style={[txt, { opacity: 0.6, marginTop: 20 * k, marginBottom: 8 * k }]}>нагадування</Text>
      <View style={{ flexDirection: 'row' }}>
        <Chip
          on={remind}
          label={remind ? 'увімкнено' : 'вимкнено'}
          onPress={async () => setRemind(remind ? false : await askReminders().catch(() => false))}
        />
      </View>
      <Text style={[txt, { fontSize: 12.2 * k, color: t.textSoft, marginTop: 6 * k }]}>
        перед кожною їжею, що готувати; о 17:00, що купити на завтра; у неділю, скільки зекономлено.
      </Text>
      <MealTimeFields />

      <Text style={[txt, { opacity: 0.6, marginTop: 20 * k, marginBottom: 8 * k }]}>акаунт</Text>
      <Text style={txt}>{user ? `увійшла через ${user.name}` : 'ти ще не увійшла'}</Text>
      <Pressable
        onPress={() => {
          signOut();
          router.replace('/login');
        }}
        accessibilityRole="button"
        style={{ alignSelf: 'flex-start', marginTop: 8 * k }}
      >
        <Glass radius={100} style={{ paddingHorizontal: 16 * k, height: 34 * k, justifyContent: 'center' }}>
          <Text style={txt}>{user ? 'вийти' : 'увійти'}</Text>
        </Glass>
      </Pressable>

      <Text style={[txt, { opacity: 0.6, marginTop: 20 * k }]}>про тебе</Text>
      <NormCard p={profile} />
      {(profile.diets.length > 0 || profile.allergies.length > 0) && (
        <Text style={[txt, { marginTop: 8 * k }]}>
          {[...DIETS.filter(([d]) => profile.diets.includes(d)).map(([, l]) => l), ...ALLERGIES.filter(([a]) => profile.allergies.includes(a)).map(([, l]) => `без: ${l}`)].join(' · ')}
        </Text>
      )}
      <Pressable onPress={() => router.push('/onboarding?edit=1')} accessibilityRole="button" style={{ alignSelf: 'flex-start', marginTop: 8 * k }}>
        <Glass radius={100} style={{ paddingHorizontal: 16 * k, height: 34 * k, justifyContent: 'center' }}>
          <Text style={txt}>змінити дані</Text>
        </Glass>
      </Pressable>

      <Text style={[txt, { opacity: 0.6, marginTop: 20 * k, marginBottom: 8 * k }]}>premium</Text>
      <Pressable onPress={() => showPaywall(true)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
        {premium ? (
          <View style={{ backgroundColor: sage, borderRadius: 100, paddingHorizontal: 12 * k, height: 30 * k, justifyContent: 'center' }}>
            <Text style={[txt, { color: '#FFFFFF' }]}>увімкнено</Text>
          </View>
        ) : (
          <Lock still size={16} color={t.text} />
        )}
        <Text style={[txt, { flex: 1 }]}>калорії та аудіо кроків</Text>
      </Pressable>

      <Text style={[txt, { opacity: 0.6, marginTop: 20 * k, marginBottom: 8 * k }]}>тема</Text>
      <View style={{ flexDirection: 'row', gap: 8 * k }}>
        {themes.map(([m, label]) => (
          <Pressable key={m} onPress={() => setThemeMode(m)}>
            <Glass radius={100} strong={themeMode === m} style={{ paddingHorizontal: 16 * k, height: 34 * k, justifyContent: 'center', opacity: themeMode === m ? 1 : 0.55 }}>
              <Text style={txt}>{label}</Text>
            </Glass>
          </Pressable>
        ))}
      </View>

      <Text style={[txt, { opacity: 0.6, marginTop: 24 * k, marginBottom: 8 * k }]}>збережені страви</Text>
      {list.length === 0 && <Text style={txt}>поки порожньо. на сторінці страви натисни «зберегти».</Text>}
      {list.map((r) => (
        <Pressable key={r!.id} onPress={() => router.push(`/recipe/${r!.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k, marginBottom: 10 * k }}>
          <Plate recipe={r!} size={56 * k} />
          <Text style={[txt, { flex: 1 }]}>{r!.name}</Text>
        </Pressable>
      ))}
    </Page>
  );
}
