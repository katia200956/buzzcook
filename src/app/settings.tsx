import { router } from 'expo-router';
import { View } from 'react-native';
import { Text } from '../components/Text';
import { Glass } from '../components/Glass';
import { SubPage } from '../components/SubPage';
import { Slider } from '../components/Slider';
import { Lock } from '../components/Premium';
import { useScale } from '../components/scale';
import { Chip, MealTimeFields, NormCard } from '../components/ProfileForm';
import { askReminders } from '../components/reminders';
import { PLACES, uah } from '../data/prices';
import { ThemeMode, useStore } from '../components/store';
import { ALLERGIES, DIETS } from '../data/profile';
import { font, sage, useTheme } from '../theme';
import { Tap } from '../components/motion';
import { Head } from '../components/FridgeStage';

// The time slider's last notch means "no limit" (stored as 0).
const NO_LIMIT = 125;

const themes: [ThemeMode, string][] = [
  ['system', 'Авто'],
  ['light', 'Світла'],
  ['dark', 'Темна'],
];

// Settings, opened from the gear on the home screen and on the profile.
export default function Settings() {
  const k = useScale();
  const t = useTheme();
  const { themeMode, setThemeMode, user, signOut, premium, showPaywall, profile, setProfile, remind, setRemind } = useStore();
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 17.3 * k, color: t.text };

  return (
    <SubPage title="Налаштування">
      <View style={{ marginTop: 0 * k, marginBottom: 10 * k }}>
        <Head icon="fork" color="#FF9F45" title="Прийоми їжі" />
      </View>
      <Text style={[txt, { fontSize: 13 * k, color: t.textSoft }]}>Бюджет на всю їжу за тиждень</Text>
      {premium ? (
        <Slider min={200} max={3000} step={50} value={profile.budget} onChange={(budget) => setProfile({ budget })} format={uah} ends={[uah(200), uah(3000)]} label="Бюджет на тиждень" />
      ) : (
        // The weekly budget is a Buzzcook+ setting: without it the plan ignores money.
        <Tap
          onPress={() => showPaywall(true)}
          accessibilityRole="button"
          accessibilityLabel="Бюджет на тиждень: доступно в Buzzcook+"
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10 * k, marginTop: 8 * k, opacity: pressed ? 0.6 : 1 })}
        >
          <Glass radius={100} style={{ paddingHorizontal: 16 * k, height: 36 * k, flexDirection: 'row', alignItems: 'center', gap: 8 * k }}>
            <Lock still size={15} color={t.text} />
            <Text style={txt}>Обрати бюджет у Buzzcook+</Text>
          </Glass>
        </Tap>
      )}
      <Text style={[txt, { fontSize: 13 * k, color: t.textSoft, marginTop: 16 * k }]}>Скільки часу готувати одну страву</Text>
      <Slider
        min={10}
        max={NO_LIMIT}
        step={5}
        value={profile.maxTime || NO_LIMIT}
        onChange={(m) => setProfile({ maxTime: m >= NO_LIMIT ? 0 : m })}
        format={(m) => (m >= NO_LIMIT ? 'Без обмежень' : `До ${m} хв`)}
        ends={['10 хв', 'без обмежень']}
        label="Час на страву"
      />
      <Text style={[txt, { fontSize: 13 * k, color: t.textSoft, marginTop: 16 * k }]}>Години сніданку, обіду й вечері</Text>
      <MealTimeFields />
      <Text style={[txt, { fontSize: 13 * k, color: t.textSoft, marginTop: 16 * k }]}>Коли не готую, зазвичай їм</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 * k, marginTop: 4 * k }}>
        {PLACES.map((p) => (
          <Chip key={p.id} on={profile.eatOut === p.id} label={p.label} onPress={() => setProfile({ eatOut: p.id })} />
        ))}
      </View>

      <View style={{ marginTop: 28 * k, marginBottom: 10 * k }}>
        <Head icon="bell" color="#FFD166" title="Нагадування" />
      </View>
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

      <View style={{ marginTop: 28 * k, marginBottom: 10 * k }}>
        <Head icon="user" color="#9DB4FF" title="Акаунт" />
      </View>
      <Text style={txt}>{user ? `вхід через ${user.name}` : 'вхід ще не виконано'}</Text>
      <Tap
        onPress={() => {
          signOut();
          router.replace('/login');
        }}
        accessibilityRole="button"
        style={{ alignSelf: 'flex-start', marginTop: 8 * k }}
      >
        <Glass radius={100} style={{ paddingHorizontal: 16 * k, height: 36 * k, justifyContent: 'center' }}>
          <Text style={txt}>{user ? 'Вийти' : 'Увійти'}</Text>
        </Glass>
      </Tap>

      <View style={{ marginTop: 28 * k, marginBottom: 10 * k }}>
        <Head icon="people" color="#FF8FA3" title="Про тебе" />
      </View>
      <NormCard p={profile} />
      {(profile.diets.length > 0 || profile.allergies.length > 0) && (
        <Text style={[txt, { marginTop: 8 * k }]}>
          {[...DIETS.filter(([d]) => profile.diets.includes(d)).map(([, l]) => l), ...ALLERGIES.filter(([a]) => profile.allergies.includes(a)).map(([, l]) => `без: ${l}`)].join(' · ')}
        </Text>
      )}
      <Tap onPress={() => router.push('/onboarding?edit=1')} accessibilityRole="button" style={{ alignSelf: 'flex-start', marginTop: 8 * k }}>
        <Glass radius={100} style={{ paddingHorizontal: 16 * k, height: 36 * k, justifyContent: 'center' }}>
          <Text style={txt}>Змінити дані</Text>
        </Glass>
      </Tap>

      <View style={{ marginTop: 28 * k, marginBottom: 10 * k }}>
        <Head icon="star" color="#FFD166" title="Buzzcook+" />
      </View>
      <Tap onPress={() => showPaywall(true)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
        {premium ? (
          <View style={{ backgroundColor: sage, borderRadius: 100, paddingHorizontal: 12 * k, height: 30 * k, justifyContent: 'center' }}>
            <Text style={[txt, { color: '#FFFFFF' }]}>Увімкнено</Text>
          </View>
        ) : (
          <Lock still size={16} color={t.text} />
        )}
        <Text style={[txt, { flex: 1 }]}>Що входить у Buzzcook+</Text>
      </Tap>

      <View style={{ marginTop: 28 * k, marginBottom: 10 * k }}>
        <Head icon="moon" color="#9DB4FF" title="Тема" />
      </View>
      <View style={{ flexDirection: 'row', gap: 8 * k }}>
        {themes.map(([m, label]) => (
          <Tap key={m} onPress={() => setThemeMode(m)}>
            <Glass radius={100} strong={themeMode === m} style={{ paddingHorizontal: 16 * k, height: 36 * k, justifyContent: 'center', opacity: themeMode === m ? 1 : 0.55 }}>
              <Text style={txt}>{label}</Text>
            </Glass>
          </Tap>
        ))}
      </View>

    </SubPage>
  );
}
