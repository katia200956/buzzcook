import { View } from 'react-native';
import { Text } from '../components/Text';
import { Glass } from '../components/Glass';
import { Dish } from '../components/Cover';
import { useScale } from '../components/scale';
import { useStore } from '../components/store';
import { SubPage } from '../components/SubPage';
import { byId, weekStart } from '../data';
import { placeOf, uah } from '../data/prices';
import { font, fontBold, fontLight, fontMedium, useTheme } from '../theme';

const date = (at: number) => {
  const d = new Date(at);
  return `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}`;
};

// The savings counter on its own screen (opened from the glowing badge on home):
// the total, this week and this month, and every dinner that saved money.
export default function SavingsScreen() {
  const k = useScale();
  const t = useTheme();
  const { savings, savedSince } = useStore();
  const all = savedSince(0);
  const now = new Date();
  const month = savedSince(new Date(now.getFullYear(), now.getMonth(), 1).getTime());
  const week = savedSince(weekStart(0).getTime());
  const list = [...savings].reverse();
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 18 * k, color: t.text };
  const soft = { ...txt, fontFamily: fontLight, fontSize: 12.2 * k, lineHeight: 15 * k, color: t.textSoft };

  return (
    <SubPage title="Економія">
      <Text style={soft}>Зекономлено за весь час</Text>
      <Text style={{ fontFamily: fontBold, fontSize: 44 * k, lineHeight: 52 * k, color: t.text }}>{uah(all.saved)}</Text>
      <Text style={soft}>{all.dinners ? `${all.dinners} ${all.dinners % 10 === 1 && all.dinners % 100 !== 11 ? 'порція' : [2, 3, 4].includes(all.dinners % 10) && ![12, 13, 14].includes(all.dinners % 100) ? 'порції' : 'порцій'} вдома замість закладу` : 'Приготуй першу страву, і тут з’явиться сума'}</Text>

      <View style={{ flexDirection: 'row', gap: 10 * k, marginTop: 18 * k }}>
        {[
          ['Цей тиждень', week.saved],
          ['Цей місяць', month.saved],
        ].map(([label, sum]) => (
          <Glass key={label as string} radius={15} style={{ flex: 1, padding: 14 * k }}>
            <Text style={soft}>{label}</Text>
            <Text style={{ fontFamily: fontMedium, fontSize: 20 * k, lineHeight: 26 * k, color: t.text }}>{uah(sum as number)}</Text>
          </Glass>
        ))}
      </View>

      <Text style={[txt, { fontFamily: fontMedium, marginTop: 24 * k, marginBottom: 8 * k }]}>Історія</Text>
      {!list.length && <Text style={soft}>Тут будуть страви, які ти приготуєш, і скільки кожна зекономила.</Text>}
      {list.map((x, i) => {
        const r = byId(x.recipe);
        return (
          <View key={`${x.at}-${i}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 * k, paddingVertical: 8 * k, borderBottomWidth: 0.5, borderBottomColor: t.border }}>
            {r ? <Dish recipe={r} size={44 * k} /> : <View style={{ width: 44 * k }} />}
            <View style={{ flex: 1 }}>
              <Text numberOfLines={1} style={txt}>{r?.name ?? x.recipe}</Text>
              <Text style={soft}>
                {date(x.at)} · вдома {uah(x.home)} · {placeOf(x.place ?? 'delivery').at} {uah(x.delivery)}
              </Text>
            </View>
            <Text style={[txt, { fontFamily: fontMedium }]}>+{uah(Math.max(0, x.delivery - x.home))}</Text>
          </View>
        );
      })}
    </SubPage>
  );
}
