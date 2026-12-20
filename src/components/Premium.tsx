import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { font, fontMedium, sage, useTheme, fontBold } from '../theme';
import { useScale } from './scale';
import { Sheet } from './Sheet';
import { useStore } from './store';
import { Tap } from './motion';

const lock = require('../../assets/icons/lock.svg');

// A plain padlock in place of a premium value (calories, audio). Tapping it opens the paywall.
// Inside something that is already a button, pass `still` so buttons don't nest.
export function Lock({ label, size = 14, color = 'rgba(255,255,255,0.7)', still }: { label?: string; size?: number; color?: string; still?: boolean }) {
  const k = useScale();
  const { showPaywall } = useStore();
  if (still) {
    return (
      <View style={[s.lock, { gap: 4 * k }]}>
        <Image source={lock} style={{ width: size * k, height: size * k }} tintColor={color} />
        {label ? <Text style={{ fontFamily: font, fontSize: (size + 2) * k, color }}>{label}</Text> : null}
      </View>
    );
  }
  return (
    <Tap
      onPress={() => showPaywall(true)}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={`${label ?? 'Premium'}: доступно в Buzzcook+`}
      style={({ pressed }) => [s.lock, { gap: 4 * k, opacity: pressed ? 0.6 : 1 }]}
    >
      <Image source={lock} style={{ width: size * k, height: size * k }} tintColor={color} />
      {label ? <Text style={{ fontFamily: font, fontSize: (size + 2) * k, color }}>{label}</Text> : null}
    </Tap>
  );
}

// Everything Buzzcook+ adds, listed on the purchase sheet (what the app actually locks today).
export const PERKS: [string, string][] = [
  ['Щоденник калорій', 'кільце на головній заповнюється за день, ккал і білки, жири, вуглеводи для кожної страви'],
  ['Калорії в плані', 'скільки ккал у кожному дні плану тижня і в кожному рецепті'],
  ['Штрихкоди', 'скануй будь-який продукт: у холодильник, у рецепт або в день плану, наприклад випиту колу'],
  ['Бюджет на тиждень', 'обери в налаштуваннях, скільки витрачати на їжу за тиждень, і план тримається в ньому'],
  ['Чек замість ручного вводу', 'сфоткай чек, і куплене саме потрапить у холодильник'],
  ['Калорії в списку покупок', 'бачиш ккал кожного продукту ще в магазині'],
  ['Озвучення кроків', 'рецепт читає кроки вголос, поки руки зайняті'],
];

// The Buzzcook+ purchase sheet: price, then the list of what is included. Payments are not
// wired yet, so the button flips a local flag.
export function Paywall() {
  const k = useScale();
  const t = useTheme();
  const { paywall, showPaywall, premium, setPremium } = useStore();
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 17.3 * k, color: t.text };

  return (
    <Sheet open={paywall} onClose={() => showPaywall(false)}>
      <Text style={[txt, { fontFamily: fontBold, fontSize: 25 * k, lineHeight: 30 * k }]}>Buzzcook+</Text>
      <Text style={[txt, { color: t.textSoft, marginTop: 4 * k }]}>99 ₴ на місяць або 699 ₴ на рік</Text>
      <Text style={[txt, { fontFamily: fontMedium, marginTop: 18 * k, marginBottom: 10 * k }]}>Що входить</Text>
      {PERKS.map(([title, body]) => (
        <View key={title} style={{ flexDirection: 'row', gap: 12 * k, marginBottom: 12 * k }}>
          <View style={[s.tick, { width: 22 * k, height: 22 * k, borderRadius: 11 * k, marginTop: 1 * k }]}>
            <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 14 * k, color: '#FFFFFF' }}>✓</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[txt, { fontFamily: fontMedium }]}>{title}</Text>
            <Text style={[txt, { color: t.textSoft, fontSize: 12.2 * k, lineHeight: 15.8 * k }]}>{body}</Text>
          </View>
        </View>
      ))}
      <Text style={[txt, { fontSize: 12.2 * k, lineHeight: 15.8 * k, color: t.textSoft, marginTop: 2 * k }]}>Усе інше в Buzzcook лишається безкоштовним.</Text>
      <Tap
        onPress={() => {
          setPremium(!premium);
          showPaywall(false);
        }}
        accessibilityRole="button"
        style={({ pressed }) => [s.cta, { height: 54 * k, marginTop: 16 * k }]}
      >
        <Text style={{ fontFamily: fontMedium, fontSize: 17 * k, color: '#FFFFFF' }}>{premium ? 'Вимкнути Buzzcook+' : 'Купити Buzzcook+'}</Text>
      </Tap>
      <Text style={[txt, { fontSize: 10.8 * k, color: t.textSoft, textAlign: 'center', marginTop: 8 * k }]}>демо: оплати поки немає, це перемикач</Text>
    </Sheet>
  );
}

const s = StyleSheet.create({
  lock: { flexDirection: 'row', alignItems: 'center' },
  tick: { backgroundColor: sage, alignItems: 'center', justifyContent: 'center' },
  cta: { borderRadius: 100, backgroundColor: sage, alignItems: 'center', justifyContent: 'center' },
});
