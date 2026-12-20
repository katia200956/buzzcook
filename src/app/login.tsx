import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '../components/Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Screen } from '../components/Screen';
import { useScale } from '../components/scale';
import { Provider, useStore } from '../components/store';
import { font, fontMedium, useTheme, fontBold } from '../theme';
import { Tap } from '../components/motion';
import { Progress, WELCOME_SLIDES, WELCOME_STEPS } from '../components/WelcomeProgress';

// Sign-in: Apple, Google or e-mail, or skip for now. Sign-in is a stub until real keys exist:
// the button waits a beat and stores the chosen provider locally.
const buttons: { id: Provider; label: string; icon: number; bg: string; fg: string; rim?: string }[] = [
  { id: 'apple', label: 'Продовжити з Apple', icon: require('../../assets/icons/apple.svg'), bg: '#000000', fg: '#FFFFFF' },
  { id: 'google', label: 'Продовжити з Google', icon: require('../../assets/icons/google.svg'), bg: '#FFFFFF', fg: '#1F1F1F', rim: 'rgba(0,0,0,0.12)' },
  { id: 'email', label: 'Увійти з e-mail', icon: require('../../assets/icons/mail.svg'), bg: 'rgba(24,24,27,0.72)', fg: '#FFFFFF', rim: 'rgba(255,255,255,0.25)' },
];

export default function Login() {
  const k = useScale();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { signIn, continueAsGuest } = useStore();
  const [busy, setBusy] = useState<Provider | null>(null);
  // After the first-launch slides this is the fifth one: the same progress bar on top, and a way back.
  const { from } = useLocalSearchParams<{ from?: string }>();
  const slide = from === 'welcome';

  const go = (p: Provider) => {
    if (busy) return;
    setBusy(p);
    setTimeout(() => {
      signIn(p);
      router.replace('/');
    }, 700);
  };

  // Only the name in the middle of the screen, and the sign-in buttons under it.
  return (
    <Screen>
      {slide && (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, zIndex: 1, paddingTop: insets.top + 14 * k, paddingHorizontal: 22 * k, flexDirection: 'row', alignItems: 'center' }}>
          <Progress step={WELCOME_STEPS - 1} />
        </View>
      )}
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 22 * k, paddingTop: insets.top, paddingBottom: insets.bottom + 20 * k }}>
        <Text style={{ fontFamily: fontBold, fontSize: 40 * k, lineHeight: 48 * k, color: t.text, textAlign: 'center', marginBottom: 36 * k }}>Buzzcook</Text>

        <View style={{ gap: 10 * k }}>
          {buttons.map((b) => (
            <Tap
              key={b.id}
              onPress={() => go(b.id)}
              disabled={!!busy}
              accessibilityRole="button"
              accessibilityLabel={b.label}
              style={({ pressed }) => [
                s.btn,
                { height: 54 * k, gap: 10 * k, backgroundColor: b.bg, borderColor: b.rim ?? b.bg, opacity: busy && busy !== b.id ? 0.5 : 1 },
                { },
              ]}
            >
              {busy === b.id ? (
                <ActivityIndicator color={b.fg} />
              ) : (
                <>
                  <Image source={b.icon} style={{ width: 22 * k, height: 22 * k }} />
                  <Text style={{ fontFamily: fontMedium, fontSize: 16.6 * k, color: b.fg }}>{b.label}</Text>
                </>
              )}
            </Tap>
          ))}
        </View>

        <Tap
          onPress={() => {
            continueAsGuest();
            router.replace('/');
          }}
          hitSlop={10}
          style={{ alignSelf: 'center', marginTop: 16 * k }}
          accessibilityRole="button"
        >
          <Text style={{ fontFamily: font, fontSize: 14.4 * k, color: t.text, textDecorationLine: 'underline' }}>Пізніше</Text>
        </Tap>
      </View>
      {slide && (
        <View style={{ position: 'absolute', left: 22 * k, bottom: insets.bottom + 18 * k }}>
          <Tap onPress={() => router.replace(`/welcome?step=${WELCOME_SLIDES - 1}`)} hitSlop={10} accessibilityRole="button" style={{ height: 54 * k, justifyContent: 'center' }}>
            <Text style={{ fontFamily: font, fontSize: 16 * k, color: t.textSoft }}>назад</Text>
          </Tap>
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  btn: { borderRadius: 100, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', boxShadow: '0px 6px 16px rgba(0,0,0,0.18)' },
});
