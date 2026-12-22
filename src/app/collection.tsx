import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AwardSheet, Medal, metal, plural, useAwards } from '../components/Awards';
import { Glass } from '../components/Glass';
import { Tap } from '../components/motion';
import { useScale } from '../components/scale';
import { useStore } from '../components/store';
import { SubPage } from '../components/SubPage';
import { Text } from '../components/Text';
import { Award } from '../data/awards';
import { HACKS } from '../data/hacks';
import { font, fontBold, fontLight, fontMedium, useTheme } from '../theme';

// «Моя колекція»: the cook's rank, every award by theme, and the lifehack cards the awards open.
export default function Collection() {
  const k = useScale();
  const t = useTheme();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<'awards' | 'hacks'>(params.tab === 'hacks' ? 'hacks' : 'awards');
  const [open, setOpen] = useState<Award | null>(null);
  const { claimed } = useStore();
  const { list, got, dishes: points, level, hacks } = useAwards();
  const soft = { fontFamily: fontLight, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft };
  const groups = [...new Set(list.map((a) => a.group))];
  const span = level.next ? (points - level.from) / (level.next - level.from) : 1;

  return (
    <SubPage title="Моя колекція">
      <Glass radius={24} style={{ padding: 18 * k, gap: 10 * k }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <View style={{ gap: 2 * k }}>
            <Text style={soft}>рівень {level.n}</Text>
            <Text style={{ fontFamily: fontBold, fontSize: 22 * k, lineHeight: 28 * k, color: t.text }}>{level.name}</Text>
          </View>
          <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, lineHeight: 20 * k, color: '#F6D58A' }}>{points} {plural(points, ['страва', 'страви', 'страв'])}</Text>
        </View>
        <View style={{ height: 6 * k, borderRadius: 100, backgroundColor: t.glassStrong, overflow: 'hidden' }}>
          <View style={{ width: `${Math.max(3, Math.round(span * 100))}%`, height: '100%', borderRadius: 100, backgroundColor: '#F6D58A' }} />
        </View>
        {level.next && <Text style={soft}>{level.nextName}: ще {level.next - points}</Text>}
      </Glass>

      <View style={{ flexDirection: 'row', gap: 8 * k, marginTop: 18 * k }}>
        {([['awards', `Нагороди ${got.length}/${list.length}`], ['hacks', `Лайфхаки ${hacks.length}/${HACKS.length}`]] as const).map(([id, label]) => (
          <Tap key={id} onPress={() => setTab(id)} accessibilityRole="button" style={{ flex: 1, height: 44 * k, borderRadius: 100, alignItems: 'center', justifyContent: 'center', backgroundColor: tab === id ? t.text : t.glass }}>
            <Text numberOfLines={1} style={{ fontFamily: fontMedium, fontSize: 13 * k, color: tab === id ? t.bg[0] : t.text }}>{label}</Text>
          </Tap>
        ))}
      </View>

      {tab === 'awards' &&
        groups.map((g) => (
          <View key={g} style={{ marginTop: 26 * k }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 17 * k, lineHeight: 22 * k, color: t.text, marginBottom: 12 * k }}>{g}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 18 * k }}>
              {list.filter((a) => a.group === g).map((a) => {
                const wait = a.done && !(claimed ?? {})[a.id];
                return (
                  <Tap key={a.id} onPress={() => setOpen(a)} accessibilityRole="button" accessibilityLabel={a.secret && !a.done ? 'Секретна нагорода' : a.title} style={{ width: '33.33%', alignItems: 'center', gap: 6 * k }}>
                    <View style={{ height: 86 * k, justifyContent: 'center' }}>
                      <Medal a={a} size={a.done ? 84 * k : 72 * k} ring />
                      {wait && <View style={{ position: 'absolute', right: 4 * k, top: 4 * k, width: 12 * k, height: 12 * k, borderRadius: 100, backgroundColor: metal(a)[0], borderWidth: 2, borderColor: t.bg[0] }} />}
                    </View>
                    <Text style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: a.done ? t.text : t.textSoft, textAlign: 'center', paddingHorizontal: 4 * k }}>{a.secret && !a.done ? '???' : a.title}</Text>
                  </Tap>
                );
              })}
            </View>
          </View>
        ))}

      {tab === 'hacks' && (
        <View style={{ marginTop: 18 * k, gap: 10 * k }}>
          {hacks.map((h) => (
            <Glass key={h.id} radius={20} style={{ padding: 16 * k, gap: 6 * k }}>
              <Text style={[soft, { color: '#F6D58A' }]}>{h.group.toLowerCase()}</Text>
              <Text style={{ fontFamily: fontMedium, fontSize: 16 * k, lineHeight: 21 * k, color: t.text }}>{h.title}</Text>
              <Text style={{ fontFamily: font, fontSize: 13.5 * k, lineHeight: 20 * k, color: t.textSoft }}>{h.text}</Text>
            </Glass>
          ))}
          {hacks.length < HACKS.length && (
            <Glass radius={20} style={{ padding: 16 * k, flexDirection: 'row', alignItems: 'center', gap: 12 * k }}>
              <Text style={{ fontFamily: fontBold, fontSize: 20 * k, lineHeight: 26 * k, color: t.textSoft }}>{HACKS.length - hacks.length}</Text>
              <Text style={{ flex: 1, fontFamily: font, fontSize: 13.5 * k, lineHeight: 19 * k, color: t.textSoft }}>ще закрито. Їх відкривають нагороди.</Text>
            </Glass>
          )}
        </View>
      )}
      <AwardSheet a={open && (list.find((a) => a.id === open.id) ?? open)} onClose={() => setOpen(null)} />
    </SubPage>
  );
}
