import { authorOf, AuthorDot } from './Author';
import { router } from 'expo-router';
import { dur } from '../data/dur';
import { View } from 'react-native';
import { Text } from './Text';
import { Image } from 'expo-image';
import { img, plateCutout, Recipe } from '../data';
import { swipeRecipe } from '../data/swipe';
import { NEW_ASPECT, NEW_CUT } from '../data/swipeNew';
import { THUMB } from '../data/thumbs';
import { display, font, fontMedium, shelf, useTheme } from '../theme';
import { Plate } from './Plate';
import { useScale } from './scale';
import { usePick } from './store';
import { memo } from 'react';
import { Tap } from './motion';
import { Like } from './Like';
import { PlanAdd } from './PlanAdd';
import { peek } from './peek';

// Dishes on the home screen are shown as cut-outs: the background-free plate where there is one,
// otherwise the round plate cropped from the photo, with a soft shadow. Same size everywhere, so
// every dish reads at the same scale.
export function Dish({ recipe, size }: { recipe: Recipe; size: number }) {
  const cut = plateCutout(recipe.id);
  const photo = img(recipe.img);
  // Photo-swipe recipes show the very plate their recipe ends with. It is shot on the same dark grey
  // as the strip and tiles, so the frame melts into them; crop to the square around the plate.
  // A background-free plate of the photo recipe's last frame, where we have one: it lies on any
  // background with its own shadow, like the cut-out dishes.
  // Small tiles take the 320 px copy: a third of the bytes and of the decoding work.
  const small = size <= 130;
  const own = (small ? THUMB[recipe.id] : undefined) ?? HERO_CUT[recipe.id];
  if (own)
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', width: size * 0.94, height: size * 0.94 * (HERO_ASPECT[recipe.id] ?? 1), borderRadius: size, backgroundColor: '#000', opacity: 0.35, transform: [{ translateY: size * 0.035 }], ...(small ? null : { boxShadow: `0px ${size * 0.04}px ${size * 0.08}px rgba(0,0,0,0.9)` }) } as any} />
        <Image source={own} style={{ width: size, height: size }} contentFit="contain" transition={200} />
      </View>
    );
  const hero = swipeRecipe(recipe.id)?.hero;
  if (hero) return <Image source={hero} style={{ width: size, height: size, transform: [{ scale: 1.12 }] }} contentFit="cover" contentPosition="center" transition={200} />;
  if (cut) return <Image source={cut} style={{ width: size, height: size, transform: [{ scale: 0.9 }] }} contentFit="contain" transition={200} />;
  if (!photo) return <Plate recipe={recipe} size={size} />;
  // The studio photos have a white background around a round plate: crop to the plate itself.
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, boxShadow: `0px ${size * 0.05}px ${size * 0.1}px rgba(0,0,0,0.6)` } as any}>
      <View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden' }}>
        <Image source={photo} style={{ width: size, height: size, transform: [{ scale: 1.16 }] }} contentFit="cover" transition={200} />
      </View>
    </View>
  );
}

const HERO_CUT: Record<string, number> = {
  ...NEW_CUT,
  borshch: require('../../assets/recipes/borshch/plcut.webp'),
  bowl: require('../../assets/recipes/bowl/plcut.webp'),
  bulgur: require('../../assets/recipes/bulgur/plcut.webp'),
  chickenbuck: require('../../assets/recipes/chickenbuck/plcut.webp'),
  chickpeasalad: require('../../assets/recipes/chickpeasalad/plcut.webp'),
  greek: require('../../assets/recipes/greek/plcut.webp'),
  hake: require('../../assets/recipes/hake/plcut.webp'),
  lentilsoup: require('../../assets/recipes/lentilsoup/plcut.webp'),
  meatballs: require('../../assets/recipes/meatballs/plcut.webp'),
  noodles: require('../../assets/recipes/noodles/plcut.webp'),
  nut: require('../../assets/recipes/nut/plcut.webp'),
  pancakes: require('../../assets/recipes/pancakes/plcut.webp'),
  peppers: require('../../assets/recipes/peppers/plcut.webp'),
  ragout: require('../../assets/recipes/ragout/plcut.webp'),
  salat: require('../../assets/recipes/salat/plcut.webp'),
  salmonpotato: require('../../assets/recipes/salmonpotato/plcut.webp'),
  shakshuka: require('../../assets/recipes/shakshuka/plcut.webp'),
  smoothie: require('../../assets/recipes/smoothie/plcut.webp'),
  soup: require('../../assets/recipes/soup/plcut.webp'),
  tenders: require('../../assets/recipes/tenders/plcut.webp'),
  teriyaki: require('../../assets/recipes/teriyaki/plcut.webp'),
  tofu: require('../../assets/recipes/tofu/plcut.webp'),
  tunasalad: require('../../assets/recipes/tunasalad/plcut.webp'),
  turkey: require('../../assets/recipes/turkey/plcut.webp'),
  wrap: require('../../assets/recipes/wrap/plcut.webp'),
  yogurt: require('../../assets/recipes/yogurt/plcut.webp'),
  pasta: require('../../assets/recipes/pasta/cut.webp'),
  syrnyky: require('../../assets/recipes/syrnyky/cut.webp'),
  tost: require('../../assets/recipes/tost/cut.webp'),
  omlet: require('../../assets/recipes/omlet/cut.webp'),
  oatmeal: require('../../assets/recipes/oatmeal/cut.webp'),
  salmonmango: require('../../assets/recipes/salmonmango/cut.webp'),
  eggplanttofu: require('../../assets/recipes/eggplanttofu/cut.webp'),
  carrotrings: require('../../assets/recipes/carrotrings/cut.webp'),
  crepes: require('../../assets/recipes/crepes/cut.webp'),
  shortribs: require('../../assets/recipes/shortribs/cut.webp'),
  syrvanilla: require('../../assets/recipes/syrvanilla/cut.webp'),
  syrchoc: require('../../assets/recipes/syrchoc/cut.webp'),
  syrlemon: require('../../assets/recipes/syrlemon/cut.webp'),
  syrpist: require('../../assets/recipes/syrpist/cut.webp'),
  syrberry: require('../../assets/recipes/syrberry/cut.webp'),
  syrblue: require('../../assets/recipes/syrblue/cut.webp'),
  pankamer: require('../../assets/recipes/pankamer/cut.webp'),
  pankjapan: require('../../assets/recipes/pankjapan/cut.webp'),
  udon: require('../../assets/recipes/udon/cut.webp'),
  tuna: require('../../assets/recipes/tuna/cut.webp'),
  pita: require('../../assets/recipes/pita/cut.webp'),
  alfredo: require('../../assets/recipes/alfredo/cut.webp'),
  tomatopasta: require('../../assets/recipes/tomatopasta/cut.webp'),
  troutbake: require('../../assets/recipes/troutbake/cut.webp'),
  tatin: require('../../assets/recipes/tatin/cut.webp'),
  poppybuns: require('../../assets/recipes/poppybuns/cut.webp'),
  pizzacaesar: require('../../assets/recipes/pizzacaesar/cut.webp'),
  pizzamush: require('../../assets/recipes/pizzamush/cut.webp'),
  pizzaphila: require('../../assets/recipes/pizzaphila/cut.webp'),
  chococheese: require('../../assets/recipes/chococheese/cut.webp'),
  mochi: require('../../assets/recipes/mochi/cut.webp'),
  tortillasoup: require('../../assets/recipes/tortillasoup/cut.webp'),
  cookies: require('../../assets/recipes/cookies/cut.webp'),
};
// Height of each cut-out plate against its width (the photo plates are seen at a slight angle).
const HERO_ASPECT: Record<string, number> = { ...NEW_ASPECT, pasta: 1, syrnyky: 0.92, tost: 0.93, omlet: 1, oatmeal: 0.98, salmonmango: 0.97, eggplanttofu: 0.92, carrotrings: 0.93, crepes: 0.95, shortribs: 0.93, syrvanilla: 0.97, syrchoc: 0.97, syrlemon: 0.97, syrpist: 0.97, syrberry: 0.97, syrblue: 0.97, pankamer: 0.94, pankjapan: 0.95, udon: 0.93, tuna: 0.93, pita: 0.93, alfredo: 0.9, tomatopasta: 0.93, troutbake: 0.93, tatin: 0.93, poppybuns: 0.93, pizzacaesar: 0.93, pizzamush: 0.93, pizzaphila: 0.93, chococheese: 0.93, mochi: 0.93, tortillasoup: 0.93, cookies: 0.93, borshch: 0.93, bowl: 0.95, bulgur: 1.01, chickenbuck: 0.93, chickpeasalad: 1.01, greek: 0.95, hake: 1.01, lentilsoup: 0.92, meatballs: 1.02, noodles: 1.02, nut: 0.94, pancakes: 0.92, peppers: 1.01, ragout: 1.02, salat: 0.94, salmonpotato: 1.02, shakshuka: 0.9, smoothie: 0.93, soup: 0.92, tenders: 0.93, teriyaki: 0.94, tofu: 1.01, tunasalad: 0.93, turkey: 1.01, wrap: 0.94, yogurt: 0.94 };

// Calories are shown only with Buzzcook+, in the same orange as on the calorie page.
const KCAL = '#FF9F45';
const LEVEL: Record<string, number> = { легко: 1, середньо: 3, складно: 5 };

// Five little bars, as many lit as the dish is hard.
export function Level({ diff, color = '#FFFFFF' }: { diff: string; color?: string }) {
  const k = useScale();
  const n = LEVEL[diff.toLowerCase()] ?? 1;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 * k }} accessibilityLabel={`складність ${n} з 5`}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View key={i} style={{ width: 3 * k, height: (6 + i * 2) * k, borderRadius: 1, backgroundColor: color, opacity: i < n ? 1 : 0.25 }} />
      ))}
    </View>
  );
}

// One dish on the dark strip: minutes top left, difficulty top right, the cut-out dish, its name
// under it, and calories and the portion's cost at the bottom.
export const StripDish = memo(function StripDish({ recipe, width }: { recipe: Recipe; width: number }) {
  const k = useScale();
  const t = useTheme();
  const premium = usePick((s) => s.premium);
  const meta = { fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 14.4 * k, color: '#FFFFFF' };
  return (
    <Tap
      onPress={() => router.push(`/recipe/${recipe.id}`)}
      onLongPress={() => peek(recipe)}
      accessibilityRole="button"
      accessibilityLabel={`${recipe.name}, ${recipe.total} хвилин, ${recipe.diff.toLowerCase()}`}
      style={({ pressed }) => ({ width })}
    >
      {/* The same dark rounded tile as the smaller shelves, only bigger: no black strip across the screen. */}
      <View style={{ width, borderRadius: 24 * k, backgroundColor: shelf, paddingHorizontal: 14 * k, paddingTop: 14 * k, paddingBottom: 10 * k, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={meta}>{dur(recipe.total)}</Text>
          <Like id={recipe.id} name={recipe.name} size={19} />
        </View>
        <Dish recipe={recipe} size={width * 0.74} />
        <View style={{ position: 'absolute', right: 14 * k, top: 54 * k }}><PlanAdd recipe={recipe} size={30} /></View>
        <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 6 * k, marginTop: 2 * k }}>
          <Level diff={recipe.diff} />
          <Text style={[meta, { flex: 1, color: 'rgba(255,255,255,0.7)' }]}>{recipe.diff.toLowerCase()}</Text>
          <AuthorDot id={authorOf(recipe).id} size={30 * k} />
        </View>
      </View>
      <Text numberOfLines={2} style={{ fontFamily: display, fontSize: 16 * k, lineHeight: 20 * k, minHeight: 40 * k, color: t.text, marginTop: 10 * k }}>
        {recipe.name}
      </Text>
      {premium && <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 16 * k, color: KCAL, marginTop: 2 * k }}>{recipe.kcal} ккал</Text>}
    </Tap>
  );
});

// A tile in a lower shelf: a dark grey square with the dish at the same scale as everywhere,
// the name under it in the display face, and a short grey line.
export const CoverTile = memo(function CoverTile({ recipe, size, sub, badge }: { recipe: Recipe; size: number; sub?: string; badge?: string }) {
  const k = useScale();
  const t = useTheme();
  const premium = usePick((s) => s.premium);
  const meta = { fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 14.4 * k, color: '#FFFFFF' };
  return (
    <Tap
      onPress={() => router.push(`/recipe/${recipe.id}`)}
      onLongPress={() => peek(recipe)}
      accessibilityRole="button"
      accessibilityLabel={[recipe.name, `${recipe.total} хвилин`, recipe.diff.toLowerCase(), badge, sub].filter(Boolean).join(', ')}
      style={({ pressed }) => ({ width: size })}
    >
      {/* The same card as the big one on top, only smaller: minutes, the heart, the dish, how hard it is. */}
      <View style={{ width: size, borderRadius: 18 * k, backgroundColor: shelf, paddingHorizontal: 10 * k, paddingTop: 6 * k, paddingBottom: 8 * k, alignItems: 'center' }}>
        <View style={{ alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginRight: -6 * k }}>
          <Text style={meta}>{dur(recipe.total)}</Text>
          <Like id={recipe.id} name={recipe.name} size={15} />
        </View>
        <Dish recipe={recipe} size={size * 0.7} />
        <View style={{ position: 'absolute', right: 7 * k, top: 36 * k }}><PlanAdd recipe={recipe} size={24} /></View>
        <View style={{ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 5 * k, marginTop: 2 * k }}>
          <Level diff={recipe.diff} />
          <Text numberOfLines={1} style={[meta, { flex: 1, color: 'rgba(255,255,255,0.7)' }]}>{recipe.diff.toLowerCase()}</Text>
          <AuthorDot id={authorOf(recipe).id} size={25 * k} />
        </View>
      </View>
      <Text numberOfLines={2} style={{ fontFamily: display, fontSize: 14 * k, lineHeight: 18 * k, minHeight: 36 * k, color: t.text, marginTop: 8 * k }}>
        {recipe.name}
      </Text>
      {(!!sub || !!badge) && (
        <Text numberOfLines={1} style={{ fontFamily: font, fontSize: 12 * k, lineHeight: 15 * k, color: t.textSoft, marginTop: 2 * k }}>
          {!!badge && <Text style={{ fontFamily: fontMedium, color: '#5BD77E' }}>{badge}{sub ? ' · ' : ''}</Text>}
          {sub}
        </Text>
      )}
      {premium && !sub && <Text style={{ fontFamily: fontMedium, fontSize: 12 * k, lineHeight: 15 * k, color: KCAL, marginTop: 2 * k }}>{recipe.kcal} ккал</Text>}
    </Tap>
  );
});

// Square cover used on the recipe page: the same cut-out dish on the dark grey square.
export function CoverArt({ recipe, size, radius = 10 }: { recipe: Recipe; size: number; radius?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius, backgroundColor: shelf, alignItems: 'center', justifyContent: 'center' }}>
      <Dish recipe={recipe} size={size * 0.8} />
    </View>
  );
}
