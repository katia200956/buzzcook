import { headerTop } from './Header';
import { router } from 'expo-router';
import { dur } from '../data/dur';
import { ReactNode } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { Text } from './Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Recipe } from '../data';
import { display, fontLight, fontMedium, fontBold, useTheme } from '../theme';
import { Dish } from './Cover';
import { useScale } from './scale';
import { useStore } from './store';
import { Like } from './Like';
import { Enter, Tap } from './motion';

// One dish as a wide card on the dark strip: the plate photo on the left, the name and its numbers
// on the right. `label` is a small line above the name (a meal and its time, say).
export function DishCard({ recipe, label, extra, onPress }: { recipe: Recipe; label?: string; extra?: string; onPress?: () => void }) {
  const k = useScale();
  const { premium } = useStore();
  const pic = 124 * k;
  return (
    <Tap
      onPress={onPress ?? (() => router.push(`/recipe/${recipe.id}`))}
      accessibilityRole="button"
      accessibilityLabel={label ? `${label}: ${recipe.name}` : recipe.name}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14 * k, padding: 12 * k, borderRadius: 18 * k, backgroundColor: '#2C2C2E' })}
    >
      <Dish recipe={recipe} size={pic} />
      <View style={{ flex: 1, gap: 3 * k }}>
        {!!label && <Text style={{ fontFamily: fontLight, fontSize: 11.5 * k, color: 'rgba(255,255,255,0.65)', letterSpacing: 0.4 * k }}>{label}</Text>}
        <Text numberOfLines={3} style={{ fontFamily: display, fontSize: 15 * k, lineHeight: 19 * k, color: '#FFFFFF' }}>
          {recipe.name}
        </Text>
        <Text style={{ fontFamily: fontLight, fontSize: 11.5 * k, lineHeight: 14 * k, color: 'rgba(255,255,255,0.7)' }}>
          {dur(recipe.total)} · {recipe.diff.toLowerCase()}{premium ? ` · ${recipe.kcal} ккал` : ''}
        </Text>
        {(premium || !!extra) && (
          <Text style={{ fontFamily: fontLight, fontSize: 11 * k, lineHeight: 13 * k, color: 'rgba(255,255,255,0.55)' }}>
            {[premium ? `Б ${recipe.p} · Ж ${recipe.f} · В ${recipe.c}` : '', extra ?? ''].filter(Boolean).join(' · ')}
          </Text>
        )}
      </View>
      <Like id={recipe.id} name={recipe.name} size={17} style={{ alignSelf: 'flex-start' }} />
    </Tap>
  );
}

// A full-screen page over the current one, with a back arrow and a title. Used for "all dishes of a
// shelf" on home and for one day of the plan.
export function FullPage({ open, title, sub, onClose, children }: { open: boolean; title: string; sub?: string; onClose: () => void; children: ReactNode }) {
  const k = useScale();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose} presentationStyle="fullScreen">
      <View style={{ flex: 1, backgroundColor: t.bg[0] }}>
        <View style={{ paddingTop: headerTop(insets.top, k), minHeight: headerTop(insets.top, k) + 44 * k, paddingHorizontal: 20 * k, paddingBottom: 0, flexDirection: 'row', alignItems: 'center', gap: 10 * k }}>
          <Tap onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Назад" style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1, paddingRight: 6 * k })}>
            <Text style={{ fontFamily: fontMedium, fontSize: 30 * k, lineHeight: 32 * k, color: t.text }}>‹</Text>
          </Tap>
          <View style={{ flex: 1 }}>
            <Text numberOfLines={1} style={{ fontFamily: fontBold, fontSize: 22 * k, lineHeight: 25 * k, color: t.text }}>
              {title}
            </Text>
            {!!sub && <Text style={{ fontFamily: fontLight, fontSize: 12 * k, color: t.textSoft }}>{sub}</Text>}
          </View>
        </View>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 20 * k, paddingTop: 12 * k, paddingBottom: Math.max(insets.bottom, 16 * k) + 40 * k, gap: 12 * k }} showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}

// Every dish of a home shelf, as a list to scroll top to bottom.
export function ShelfPage({ shelfOf, onClose }: { shelfOf: { title: string; list: Recipe[] } | null; onClose: () => void }) {
  return (
    <FullPage open={!!shelfOf} title={shelfOf?.title ?? ''} sub={shelfOf ? `${shelfOf.list.length} ${count(shelfOf.list.length)}` : undefined} onClose={onClose}>
      {shelfOf?.list.map((r, i) => (
        <Enter key={r.id} delay={Math.min(i, 7) * 45} y={14}>
        <DishCard
          recipe={r}
          label={r.cat.toLowerCase()}
          onPress={() => {
            onClose();
            router.push(`/recipe/${r.id}`);
          }}
        />
        </Enter>
      ))}
    </FullPage>
  );
}

// 1 страва, 3 страви, 5 страв.
const count = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'страва' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'страви' : 'страв');
