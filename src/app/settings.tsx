import { router } from 'expo-router';
import { ReactNode, useState } from 'react';
import { View } from 'react-native';
import { Text } from '../components/Text';
import { Glass } from '../components/Glass';
import { SubPage } from '../components/SubPage';
import { Slider } from '../components/Slider';
import { useScale } from '../components/scale';
import { Chip, MealTimeFields, NormCard } from '../components/ProfileForm';
import { askReminders } from '../components/reminders';
import { PLACES, uah } from '../data/prices';
import { ThemeMode, useStore } from '../components/store';
import { ALLERGIES, DIETS } from '../data/profile';
import { font, fontMedium, useTheme } from '../theme';
import { Tap } from '../components/motion';
import { Icon, IconName } from '../components/Icon';

// The time slider's last notch means "no limit" (stored as 0).
const NO_LIMIT = 125;

const themes: [ThemeMode, string][] = [
  ['system', 'Авто'],
  ['light', 'Світла'],
  ['dark', 'Темна'],
];

// Settings, opened from the gear on the home screen and on the profile: a plain list of rows in
// groups. A row shows its value on the right; a row with something to tune unfolds in place.
export default function Settings() {
  const k = useScale();
  const t = useTheme();
  const { themeMode, setThemeMode, user, signOut, premium, showPaywall, profile, setProfile, remind, setRemind } = useStore();
  const [open, setOpen] = useState<string | null>(null);
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 17.3 * k, color: t.text };
  const flip = (id: string) => setOpen(open === id ? null : id);
  const about = [...DIETS.filter(([d]) => profile.diets.includes(d)).map(([, l]) => l), ...ALLERGIES.filter(([a]) => profile.allergies.includes(a)).map(([, l]) => `без: ${l}`)].join(' · ');
  const hours = Object.values(profile.mealTimes).slice(0, 3).map((m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`).join(' · ');

  return (
    <SubPage title="Налаштування">
      <Group title="Акаунт" first>
        <Row
          label={user ? 'Вийти з акаунта' : 'Увійти'}
          value={user ? user.name : undefined}
          icon="user"
          onPress={() => {
            signOut();
            router.replace('/login');
          }}
        />
        <Row label="Про тебе" icon="people" on={open === 'me'} onPress={() => flip('me')}>
          <NormCard p={profile} />
          {!!about && <Text style={[txt, { marginTop: 8 * k }]}>{about}</Text>}
          <Tap onPress={() => router.push('/onboarding?edit=1')} accessibilityRole="button" style={{ alignSelf: 'flex-start', marginTop: 10 * k }}>
            <Glass radius={100} strong style={{ paddingHorizontal: 16 * k, height: 36 * k, justifyContent: 'center' }}>
              <Text style={txt}>Змінити дані</Text>
            </Glass>
          </Tap>
        </Row>
        <Row label="Buzzcook+" value={premium ? 'увімкнено' : 'безкоштовно'} icon="star" last onPress={() => showPaywall(true)} />
      </Group>

      <Group title="План і страви">
        {premium ? (
          <Row label="Бюджет на тиждень" value={uah(profile.budget)} icon="coins" on={open === 'budget'} onPress={() => flip('budget')}>
            <Slider min={200} max={3000} step={50} value={profile.budget} onChange={(budget) => setProfile({ budget })} format={uah} ends={[uah(200), uah(3000)]} label="Бюджет на тиждень" />
          </Row>
        ) : (
          // The weekly budget is a Buzzcook+ setting: without it the plan ignores money.
          <Row label="Бюджет на тиждень" value="у Buzzcook+" icon="coins" onPress={() => showPaywall(true)} />
        )}
        <Row label="Час на одну страву" value={profile.maxTime ? `до ${profile.maxTime} хв` : 'без обмежень'} icon="clock" on={open === 'time'} onPress={() => flip('time')}>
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
        </Row>
        <Row label="Години їжі" value={hours || undefined} icon="fork" on={open === 'hours'} onPress={() => flip('hours')}>
          <MealTimeFields />
        </Row>
        <Row label="Коли не готую, їм" value={PLACES.find((p) => p.id === profile.eatOut)?.label} icon="shop" last on={open === 'out'} onPress={() => flip('out')}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 * k }}>
            {PLACES.map((p) => (
              <Chip key={p.id} on={profile.eatOut === p.id} label={p.label} onPress={() => setProfile({ eatOut: p.id })} />
            ))}
          </View>
        </Row>
      </Group>

      <Group title="Нагадування" note="Перед кожною їжею, що готувати; о 17:00, що купити на завтра; у неділю, скільки зекономлено.">
        <Row
          label="Нагадування"
          value={remind ? 'увімкнено' : 'вимкнено'}
          icon="bell"
          last
          onPress={async () => setRemind(remind ? false : await askReminders().catch(() => false))}
        />
      </Group>

      <Group title="Вигляд">
        <Row label="Тема" value={themes.find(([m]) => m === themeMode)?.[1]} icon="moon" last on={open === 'theme'} onPress={() => flip('theme')}>
          <View style={{ flexDirection: 'row', gap: 8 * k }}>
            {themes.map(([m, label]) => (
              <Chip key={m} on={themeMode === m} label={label} onPress={() => setThemeMode(m)} />
            ))}
          </View>
        </Row>
      </Group>
    </SubPage>
  );
}

// A titled group of rows on one rounded band.
function Group({ title, note, first, children }: { title: string; note?: string; first?: boolean; children: ReactNode }) {
  const k = useScale();
  const t = useTheme();
  return (
    <View style={{ marginTop: (first ? 4 : 26) * k }}>
      <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 16 * k, letterSpacing: 1.4 * k, color: t.textSoft, textTransform: 'uppercase', marginBottom: 8 * k, marginLeft: 4 * k }}>{title}</Text>
      <Glass radius={18} style={{ overflow: 'hidden' }}>{children}</Glass>
      {!!note && <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 16 * k, color: t.textSoft, marginTop: 8 * k, marginHorizontal: 4 * k }}>{note}</Text>}
    </View>
  );
}

// One row: the name on the left, its value and a grey sign on the right. With children it unfolds in place.
function Row({ label, value, icon, last, on, onPress, children }: { label: string; value?: string; icon: IconName; last?: boolean; on?: boolean; onPress: () => void; children?: ReactNode }) {
  const k = useScale();
  const t = useTheme();
  return (
    <View style={{ borderBottomWidth: last ? 0 : 1, borderBottomColor: t.border }}>
      <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={value ? `${label}: ${value}` : label} style={({ pressed }) => ({ minHeight: 56 * k, paddingHorizontal: 16 * k, paddingVertical: 10 * k, flexDirection: 'row', alignItems: 'center', gap: 10 * k, opacity: pressed ? 0.6 : 1 })}>
        <Text style={{ flex: 1, fontFamily: font, fontSize: 15 * k, lineHeight: 20 * k, color: t.text }}>{label}</Text>
        {!!value && <Text style={{ fontFamily: font, fontSize: 13 * k, lineHeight: 18 * k, color: t.textSoft, flexShrink: 1, textAlign: 'right' }}>{value}</Text>}
        <Icon name={children ? 'caretDown' : icon} size={(children ? 14 : 18) * k} color={t.textSoft} soft={0.3} />
      </Tap>
      {on && !!children && <View style={{ paddingHorizontal: 16 * k, paddingBottom: 16 * k }}>{children}</View>}
    </View>
  );
}
