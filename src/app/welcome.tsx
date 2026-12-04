import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Animated, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Chip, NumberField } from '../components/ProfileForm';
import { Screen } from '../components/Screen';
import { Progress } from '../components/WelcomeProgress';
import { useScale } from '../components/scale';
import { useStore } from '../components/store';
import { Collapse, ND, Tap, tick } from '../components/motion';
import { ALLERGIES, CUISINES, DISLIKES, GOALS, Goal, HEARD, HEARD_NICK } from '../data/profile';
import { font, fontBold, fontMedium, sage, shelf, useTheme } from '../theme';

// First launch: four slides of questions, then the sign-in screen as the fifth (login.tsx).
// Every answer is optional and stays on the phone for now; there is no database yet.
// Keep WELCOME_SLIDES (components/WelcomeProgress.tsx) equal to this list's length.
const SLIDES = [
  { title: 'Про тебе', sub: 'вік, вага і зріст, щоб порції були під тебе. цифри бачиш лише ти.' },
  { title: 'Що ти любиш', sub: 'обери, що подобається і чого не їси. можна нічого не вибирати.' },
  { title: 'Навіщо тобі Buzzcook', sub: 'можна обрати кілька.' },
  { title: 'Звідки ти про нас знаєш', sub: 'так ми зрозуміємо, де нас шукають.' },
];

const toggle = <T,>(list: T[] | undefined, x: T) => ((list ?? []).includes(x) ? (list ?? []).filter((y) => y !== x) : [...(list ?? []), x]);

export default function Welcome() {
  const k = useScale();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { profile, setProfile, finishOnboarding } = useStore();
  // Back from the sign-in screen opens the last slide.
  const { step: from } = useLocalSearchParams<{ step?: string }>();
  const [step, setStep] = useState(() => Math.min(SLIDES.length - 1, Math.max(0, Number(from) || 0)));
  const [dir, setDir] = useState(1);
  const [anim] = useState(() => new Animated.Value(1));

  useEffect(() => {
    anim.setValue(0);
    Animated.spring(anim, { toValue: 1, useNativeDriver: ND, damping: 20, stiffness: 180 }).start();
  }, [step, anim]);

  const toLogin = () => {
    finishOnboarding();
    router.replace('/login?from=welcome');
  };
  const go = (to: number) => {
    setDir(to > step ? 1 : -1);
    if (to >= SLIDES.length) toLogin();
    else setStep(to);
  };

  const txt = { fontFamily: font, color: t.text };
  const label = [txt, { fontSize: 13 * k, color: t.textSoft, marginTop: 22 * k, marginBottom: 8 * k }];
  const row = { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: 8 * k };
  const { title, sub } = SLIDES[step];

  return (
    <Screen>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ paddingTop: insets.top + 14 * k, paddingHorizontal: 22 * k, flexDirection: 'row', alignItems: 'center' }}>
          <Progress step={step} />
          <Tap onPress={toLogin} hitSlop={10} accessibilityRole="button" style={{ marginLeft: 16 * k }}>
            <Text style={[txt, { fontSize: 13.7 * k, color: t.textSoft }]}>пропустити</Text>
          </Tap>
        </View>

        <ScrollView contentContainerStyle={{ paddingHorizontal: 22 * k, paddingTop: 34 * k, paddingBottom: 30 * k }} keyboardShouldPersistTaps="handled">
          <Animated.View
            key={step}
            style={{ opacity: anim, transform: [{ translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [40 * k * dir, 0] }) }] }}
          >
            <Text style={[txt, { fontFamily: fontBold, fontSize: 30 * k, lineHeight: 36 * k }]}>{title}</Text>
            <Text style={[txt, { fontSize: 14.4 * k, lineHeight: 19 * k, color: t.textSoft, marginTop: 8 * k }]}>{sub}</Text>

            {step === 0 && (
              <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 14 * k }}>
                <NumberField label="вік" unit="р." value={profile.age} min={14} max={100} onChange={(age) => setProfile({ age })} />
                <NumberField label="вага" unit="кг" value={profile.weight} min={35} max={250} onChange={(weight) => setProfile({ weight })} />
                <NumberField label="зріст" unit="см" value={profile.height} min={120} max={230} onChange={(height) => setProfile({ height })} />
              </View>
            )}

            {step === 1 && (
              <>
                <Text style={label}>кухні, які подобаються</Text>
                <View style={row}>
                  {CUISINES.map(([c, l]) => (
                    <Chip key={c} on={!!profile.cuisines?.includes(c)} label={l} onPress={() => setProfile({ cuisines: toggle(profile.cuisines, c) })} />
                  ))}
                </View>
                <Text style={label}>не люблю</Text>
                <View style={row}>
                  {DISLIKES.map(([d, l]) => (
                    <Chip key={d} on={!!profile.dislikes?.includes(d)} label={l} onPress={() => setProfile({ dislikes: toggle(profile.dislikes, d) })} />
                  ))}
                </View>
                <Text style={label}>алергія</Text>
                <View style={row}>
                  {ALLERGIES.map(([a, l]) => (
                    <Chip key={a} on={profile.allergies.includes(a)} label={l} onPress={() => setProfile({ allergies: toggle(profile.allergies, a) })} />
                  ))}
                </View>
              </>
            )}

            {step === 2 && <Goals />}

            {step === 3 && (
              <>
                <View style={[row, { marginTop: 22 * k }]}>
                  {HEARD.map(([h, l]) => (
                    <Chip key={h} on={profile.heard === h} label={l} onPress={() => setProfile({ heard: profile.heard === h ? undefined : h })} />
                  ))}
                </View>
                <Collapse open={!!profile.heard && HEARD_NICK.includes(profile.heard)}>
                  <Text style={label}>який це був акаунт? можна не писати</Text>
                  <View style={[s.field, { height: 48 * k, paddingHorizontal: 14 * k, borderRadius: 14 * k, backgroundColor: t.glass }]}>
                    <TextInput
                      value={profile.heardNick ?? ''}
                      onChangeText={(heardNick) => setProfile({ heardNick })}
                      placeholder="@нік"
                      placeholderTextColor={t.textSoft}
                      autoCapitalize="none"
                      autoCorrect={false}
                      accessibilityLabel="нік акаунта"
                      style={[txt, { flex: 1, fontSize: 15.1 * k, outlineStyle: 'none' } as any]}
                    />
                  </View>
                </Collapse>
              </>
            )}
          </Animated.View>
        </ScrollView>

        <View style={{ flexDirection: 'row', gap: 10 * k, paddingHorizontal: 22 * k, paddingBottom: insets.bottom + 18 * k }}>
          {step > 0 && (
            <Tap onPress={() => go(step - 1)} accessibilityRole="button" style={{ height: 54 * k, paddingHorizontal: 18 * k, justifyContent: 'center' }}>
              <Text style={[txt, { fontSize: 16 * k, color: t.textSoft }]}>назад</Text>
            </Tap>
          )}
          <Tap
            onPress={() => go(step + 1)}
            accessibilityRole="button"
            style={[s.cta, { height: 54 * k, backgroundColor: sage, borderColor: t.mode === 'dark' ? 'rgba(255,255,255,0.25)' : sage }]}
          >
            <Text style={{ fontFamily: fontMedium, fontSize: 17.3 * k, color: '#FFFFFF' }}>далі</Text>
          </Tap>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

// Slide 3: why they came. Losing or gaining weight brings a quiet word about Buzzcook+,
// which counts calories and macros for them.
function Goals() {
  const k = useScale();
  const t = useTheme();
  const { profile, setProfile, showPaywall } = useStore();
  const goals = profile.goals ?? [];
  const pick = (g: Goal) => {
    tick();
    let next = toggle(goals, g);
    // Losing and gaining can't both be the goal.
    if (g === 'lose' && next.includes('lose')) next = next.filter((x) => x !== 'gain');
    if (g === 'gain' && next.includes('gain')) next = next.filter((x) => x !== 'lose');
    const aim = next.includes('lose') ? 'lose' : next.includes('gain') ? 'gain' : 'keep';
    setProfile({ goals: next, aim });
  };
  const body = goals.includes('lose') || goals.includes('gain');
  const txt = { fontFamily: font, color: t.text };

  return (
    <View style={{ marginTop: 18 * k, gap: 8 * k }}>
      {GOALS.map(([g, l, hint]) => {
        const on = goals.includes(g);
        return (
          <Tap
            key={g}
            onPress={() => pick(g)}
            to={0.98}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={[s.goal, { padding: 14 * k, gap: 12 * k, borderRadius: 16 * k, backgroundColor: on ? sage : t.glass, borderColor: on && t.mode === 'dark' ? 'rgba(255,255,255,0.25)' : 'transparent' }]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[txt, { fontFamily: fontMedium, fontSize: 15.1 * k, lineHeight: 19 * k }, on && { color: '#FFFFFF' }]}>{l}</Text>
              <Text style={[txt, { fontSize: 12.2 * k, lineHeight: 16 * k, color: on ? 'rgba(255,255,255,0.7)' : t.textSoft, marginTop: 2 * k }]}>{hint}</Text>
            </View>
            <View style={[s.box, { width: 22 * k, height: 22 * k, borderRadius: 11 * k, borderColor: on ? '#FFFFFF' : t.textSoft, backgroundColor: on ? '#FFFFFF' : 'transparent' }]}>
              {on && <Text style={{ fontFamily: fontMedium, fontSize: 11 * k, lineHeight: 13 * k, color: sage }}>✓</Text>}
            </View>
          </Tap>
        );
      })}

      <Collapse open={body}>
        <View style={{ backgroundColor: shelf, borderRadius: 18 * k, padding: 16 * k, marginTop: 8 * k, borderWidth: t.mode === 'dark' ? 1 : 0, borderColor: 'rgba(255,255,255,0.18)' }}>
          <Text style={{ fontFamily: fontBold, fontSize: 17.3 * k, lineHeight: 22 * k, color: '#FFFFFF' }}>Buzzcook+ порахує все за тебе</Text>
          <Text style={{ fontFamily: font, fontSize: 12.6 * k, lineHeight: 17 * k, color: 'rgba(255,255,255,0.72)', marginTop: 6 * k }}>
            твоя норма калорій, білки, жири й вуглеводи в кожній страві і щоденник за день. усе в одному місці, без таблиць і підрахунків у голові.
          </Text>
          <Tap
            onPress={() => showPaywall(true)}
            accessibilityRole="button"
            style={{ alignSelf: 'flex-start', marginTop: 12 * k, height: 40 * k, paddingHorizontal: 18 * k, borderRadius: 100, backgroundColor: '#FFFFFF', justifyContent: 'center' }}
          >
            <Text style={{ fontFamily: fontMedium, fontSize: 13.7 * k, color: shelf }}>дізнатися більше</Text>
          </Tap>
          <Text style={{ fontFamily: font, fontSize: 11.5 * k, lineHeight: 15 * k, color: 'rgba(255,255,255,0.5)', marginTop: 10 * k }}>можна вирішити пізніше, рецепти лишаються безкоштовними.</Text>
        </View>
      </Collapse>
    </View>
  );
}

const s = StyleSheet.create({
  cta: { flex: 1, borderRadius: 100, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  goal: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  box: { borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  field: { flexDirection: 'row', alignItems: 'center' },
});
