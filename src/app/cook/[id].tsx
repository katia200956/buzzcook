import { Image } from 'expo-image';
import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import * as Speech from 'expo-speech';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../components/Text';
import { SwipeCook } from '../../components/swipe/SwipeCook';
import { Equip, swipeRecipe } from '../../data/swipe';
import { veganize } from '../../data/diet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Glass } from '../../components/Glass';
import { Plate } from '../../components/Plate';
import { Lock } from '../../components/Premium';
import { Screen } from '../../components/Screen';
import { useScale } from '../../components/scale';
import { useStore } from '../../components/store';
import { StageScene } from '../../components/StageScene';
import { StepVideo } from '../../components/StepVideo';
import { PhotoFx } from '../../components/PhotoFx';
import { byId, img, nextInPlan, photoStep, stepClip, stepCutout } from '../../data';
import { placeOf, uah } from '../../data/prices';
import { SavingsCard } from '../../components/Savings';
import { stepScene } from '../../data/scenes';
import { font, ForceDark, useTheme, fontBold } from '../../theme';
import { Tap } from '../../components/motion';

// Step-by-step cooking. Steps page vertically (swipe up for the next one); each step shows
// an animated scene of background-free cutouts on the left (or a single cutout when the
// recipe has no scenes) and its text on the right. "готово" records the step
// for the "етапи готовки" tab.
// Cooking always runs on the black stage, whatever the app theme is.
export default function CookScreen() {
  const { id, mode, vegan } = useLocalSearchParams<{ id: string; mode?: string; vegan?: string }>();
  // Photo-swipe recipes: carousel cook mode for the equipment picked on the card.
  const raw = swipeRecipe(id);
  const sw = useMemo(() => (raw && vegan ? veganize(raw) : raw), [raw, vegan]);
  const { ready, user, guest } = useStore();
  // Opened from a link before signing in: go through the sign-in screen like the tabs do.
  if (ready && !user && !guest) return <Redirect href="/login" />;
  if (sw) return <SwipeCook r={sw} mode={sw.modes.some((m) => m.key === mode) ? (mode as Equip) : sw.modes[0].key} />;
  return (
    <ForceDark.Provider value>
      <Cook />
    </ForceDark.Provider>
  );
}

function Cook() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = byId(id);
  const insets = useSafeAreaInsets();
  const k = useScale();
  const t = useTheme();
  const { done, setDone, plan, premium, showPaywall, cookedDish, savings } = useStore();
  useKeepAwake(); // the screen stays on while cooking
  const [y] = useState(() => new Animated.Value(0));
  const [pageH, setPageH] = useState(0);
  const pager = useRef<ComponentRef<typeof ScrollView>>(null);
  const steps = r?.steps ?? [];
  const startAt = Math.min(done[id] ?? 0, steps.length);
  const [page, setPage] = useState(startAt);
  const opened = useRef(false);
  // Premium audio: reads the open step aloud, and the next one as you move on.
  const [audio, setAudio] = useState(false);
  const step = steps[page];
  useEffect(() => {
    Speech.stop();
    if (audio && premium && step) Speech.speak(`${step.title}. ${step.txt.replace(/\*\*/g, '')}`, { language: 'uk-UA' });
  }, [audio, premium, step]);
  useEffect(() => () => void Speech.stop(), []);

  if (!r || !steps.length) return null;
  const txt = { fontFamily: font, fontSize: 14.4 * k, lineHeight: 17.3 * k, color: t.text };
  const next = nextInPlan(plan, r.id);
  // What this dinner saved, from the record made when the last step was done.
  const mine = [...savings].reverse().find((x) => x.recipe === r.id);
  const nextRecipe = next && byId(next.recipe);

  const go = (i: number) => {
    setPage(i);
    pager.current?.scrollTo({ y: i * pageH, animated: true });
  };
  const finishStep = () => {
    // The dish is ready: its ingredients leave the fridge (once, not on every revisit).
    if (page + 1 === steps.length && (done[r.id] ?? 0) < steps.length) cookedDish(r.id);
    setDone(r.id, Math.max(done[r.id] ?? 0, page + 1));
    go(page + 1);
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace(`/recipe/${r.id}`));

  return (
    <Screen>
      <View style={{ paddingTop: insets.top + 8 * k }}>
        <View style={[s.top, { paddingHorizontal: 18 * k }]}>
          <Tap onPress={close} accessibilityLabel="Закрити">
            <Glass radius={100} style={{ width: 44 * k, height: 44 * k, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ fontFamily: font, fontSize: 18.7 * k, color: '#FFFFFF' }}>✕</Text>
            </Glass>
          </Tap>
          <Text style={[txt, { fontSize: 15.8 * k, opacity: 0.7 }]}>
            {page < steps.length ? `крок ${page + 1} з ${steps.length}` : 'готово'}
          </Text>
          <Tap
            onPress={() => (premium ? setAudio((a) => !a) : showPaywall(true))}
            role="switch"
            aria-checked={audio}
            accessibilityLabel={premium ? 'Озвучувати кроки' : 'Озвучування кроків: доступно в Buzzcook+'}
          >
            <Glass radius={100} strong={audio} style={{ width: 44 * k, height: 44 * k, alignItems: 'center', justifyContent: 'center' }}>
              <Image source={require('../../../assets/icons/speaker.svg')} style={{ width: 22 * k, height: 22 * k, opacity: premium ? (audio ? 1 : 0.6) : 0.35 }} />
              {!premium && (
                <View pointerEvents="none" style={{ position: 'absolute', right: -2 * k, bottom: -2 * k, width: 20 * k, height: 20 * k, borderRadius: 10 * k, backgroundColor: '#18181B', alignItems: 'center', justifyContent: 'center' }}>
                  <Lock still size={11} color="#FFFFFF" />
                </View>
              )}
            </Glass>
          </Tap>
        </View>
        <View style={[s.progress, { gap: 6 * k, paddingHorizontal: 18 * k }]}>
          {steps.map((_, i) => (
            <Tap key={i} onPress={() => go(i)} style={{ flex: 1 }} hitSlop={8}>
              <View style={[s.seg, { backgroundColor: t.border }]}>
                <Animated.View
                  style={[
                    s.segFill,
                    { backgroundColor: t.accent },
                    pageH > 0 && {
                      transform: [
                        { scaleX: y.interpolate({ inputRange: [(i - 1) * pageH, i * pageH], outputRange: [0, 1], extrapolate: 'clamp' }) },
                      ],
                    },
                  ]}
                />
              </View>
            </Tap>
          ))}
        </View>
      </View>

      <View
        style={{ flex: 1 }}
        onLayout={(e) => {
          setPageH(e.nativeEvent.layout.height);
        }}
      >
        {pageH > 0 && (
          <Animated.ScrollView
            ref={pager as any}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            onContentSizeChange={() => {
              // Reopen on the first unfinished step.
              if (opened.current) return;
              opened.current = true;
              if (startAt > 0) pager.current?.scrollTo({ y: startAt * pageH, animated: false });
            }}
            onScroll={Animated.event([{ nativeEvent: { contentOffset: { y } } }], {
              useNativeDriver: true,
              listener: (e: any) => {
                const p = Math.round(e.nativeEvent.contentOffset.y / pageH);
                setPage((cur) => (cur === p ? cur : p));
              },
            })}
            scrollEventThrottle={16}
          >
            {steps.map((st, i) => {
              const range = [(i - 1) * pageH, i * pageH, (i + 1) * pageH];
              // The cutout drifts in from below and settles, then rises away, a little slower than the text.
              const art = {
                opacity: y.interpolate({ inputRange: range, outputRange: [0, 1, 0], extrapolate: 'clamp' }),
                transform: [
                  { translateY: y.interpolate({ inputRange: range, outputRange: [pageH * 0.35, 0, -pageH * 0.35], extrapolate: 'clamp' }) },
                  { scale: y.interpolate({ inputRange: range, outputRange: [0.85, 1, 0.85], extrapolate: 'clamp' }) },
                  { rotate: y.interpolate({ inputRange: range, outputRange: ['-8deg', '0deg', '8deg'], extrapolate: 'clamp' }) },
                ],
              };
              const cut = stepCutout(r.id, i);
              const clip = stepClip(r.id, i);
              const scene = stepScene(r.id, i);
              const photo = photoStep(r.id, i);
              return (
                <View key={i} style={{ height: pageH, flexDirection: 'row', alignItems: 'center', paddingBottom: 90 * k }}>
                  <Animated.View style={[{ width: 240 * k, height: 300 * k, marginLeft: -34 * k }, art]}>
                    {photo ? (
                      // One background-free photo per step (same plate, bowl and pan throughout) with a small live effect.
                      <View style={{ position: 'absolute', left: 44 * k, top: 0, bottom: 0, justifyContent: 'center' }}>
                        <PhotoFx step={photo} width={196 * k} active={page === i} />
                      </View>
                    ) : scene ? (
                      // The column hangs 34pt off the left edge; keep the whole scene on screen.
                      <View style={{ position: 'absolute', left: 34 * k, top: 47 * k }}>
                        <StageScene layers={scene} size={206 * k} active={page === i} />
                      </View>
                    ) : clip ? (
                      <StepVideo source={clip} active={page === i} style={{ position: 'absolute', left: 0, top: 30 * k, width: 240 * k, height: 240 * k }} />
                    ) : (
                      <Image
                        source={cut ?? img(st.still)}
                        style={[StyleSheet.absoluteFill, !cut && { borderRadius: 200 }]}
                        contentFit="contain"
                      />
                    )}
                  </Animated.View>
                  <ScrollView
                    style={{ flex: 1, maxHeight: pageH - 110 * k }}
                    contentContainerStyle={{ paddingLeft: 14 * k, paddingRight: 18 * k, justifyContent: 'center', flexGrow: 1 }}
                    nestedScrollEnabled
                    showsVerticalScrollIndicator={false}
                  >
                    <Text style={[txt, { opacity: 0.6 }]}>{String(i + 1).padStart(2, '0')}</Text>
                    <Text style={[txt, { fontFamily: fontBold, fontSize: 21.6 * k, lineHeight: 23 * k, marginBottom: 8 * k }]}>
                      {st.title.toLowerCase()}
                    </Text>
                    <Text style={txt}>{st.txt.replace(/\*\*/g, '')}</Text>
                    <Text style={[txt, { opacity: 0.6, marginTop: 8 * k }]}>≈ {st.min} хв</Text>
                    <Text style={[txt, { opacity: 0.6 }]}>{st.uses.join(', ')}</Text>
                    <Text style={[txt, { opacity: 0.6, marginTop: 12 * k }]}>порада</Text>
                    <Text style={txt}>{st.tip}</Text>
                  </ScrollView>
                </View>
              );
            })}

            <View style={{ height: pageH, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 * k, paddingBottom: 90 * k, gap: 10 * k }}>
              <Plate recipe={r} size={200 * k} />
              <Text style={[txt, { fontFamily: fontBold, fontSize: 40.3 * k, lineHeight: 43.2 * k, marginTop: 12 * k }]}>Смачного!</Text>
              <Text style={txt}>{r.name.toLowerCase()} готовий.</Text>
              {mine && (
                <Text style={[txt, { textAlign: 'center' }]}>
                  {placeOf(mine.place ?? 'delivery').at} ≈ {uah(mine.delivery)}, вдома ≈ {uah(mine.home)}
                  {mine.portions > 1 ? ` за ${mine.portions} порції` : ''}.
                </Text>
              )}
              {mine && (
                <View style={{ alignSelf: 'stretch' }}>
                  <SavingsCard compact />
                </View>
              )}
              {nextRecipe && (
                <Tap onPress={() => router.replace(`/recipe/${nextRecipe.id}`)} style={{ alignSelf: 'stretch', marginTop: 16 * k }}>
                  <Glass radius={15} style={{ padding: 18 * k }}>
                    <Text style={[txt, { opacity: 0.6 }]}>
                      далі в плані · {next!.day.toLowerCase()}, {next!.meal.toLowerCase()}
                    </Text>
                    <Text style={txt}>{nextRecipe.name} →</Text>
                  </Glass>
                </Tap>
              )}
            </View>
          </Animated.ScrollView>
        )}
      </View>

      <View style={[s.nav, { gap: 10 * k, paddingHorizontal: 18 * k, bottom: insets.bottom + 20 * k }]}>
        <Tap onPress={() => go(page - 1)} disabled={page === 0} style={{ flex: 1, opacity: page === 0 ? 0.4 : 1 }}>
          <Glass radius={100} style={s.btn}>
            <Text style={[s.btnT, { fontSize: 20.2 * k }]}>назад</Text>
          </Glass>
        </Tap>
        <Tap onPress={page < steps.length ? finishStep : close} style={{ flex: 2 }}>
          <Glass radius={100} strong style={s.btn}>
            <Text style={[s.btnT, { fontSize: 20.2 * k }]}>{page < steps.length ? 'готово' : 'до рецепта'}</Text>
          </Glass>
        </Tap>
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progress: { flexDirection: 'row', paddingTop: 12, paddingBottom: 8 },
  seg: { height: 4, borderRadius: 2, overflow: 'hidden' },
  segFill: { position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, transformOrigin: 'left' },
  nav: { position: 'absolute', left: 0, right: 0, flexDirection: 'row' },
  btn: { height: 52, alignItems: 'center', justifyContent: 'center' },
  btnT: { fontFamily: font, color: '#FFFFFF' },
});
