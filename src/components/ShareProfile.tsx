import { headerTop } from './Header';
import { Asset } from 'expo-asset';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import { create } from 'qrcode/lib/core/qrcode';
import { ComponentRef, useMemo, useState } from 'react';
import { Modal, Platform, ScrollView, Share, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { AWARD_IMG } from '../data/awardImg';
import { daysWord } from '../data/streak';
import { fontBold, fontMedium, font } from '../theme';
import { useAwards, plural } from './Awards';
import { Icon } from './Icon';
import { Tap, toast } from './motion';
import { useScale } from './scale';
import { useStore } from './store';
import { Text } from './Text';

// Where a shared profile leads. People have no public pages yet (there are no accounts), so for now
// the link and the QR code open the app itself.
export const PROFILE_URL = 'https://buzzcook.vercel.app';

function useQr(text: string) {
  return useMemo(() => {
    const { size, data } = create(text, { errorCorrectionLevel: 'M' }).modules;
    let d = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) d += `M${x},${y}h1v1h-1z`;
    return { size, d, data };
  }, [text]);
}
type QrGrid = ReturnType<typeof useQr>;

// A story card is a list of simple things on a 1080×1920 sheet. The phone lays them out as views and
// shoots the view; the site draws the same list on a canvas. One description, two painters, so the
// card on screen and the shared picture match. The bottom 13% stays free for Instagram's field.
const W = 1080, H = 1920;
type Weight = 'b' | 'm' | 'r';
type Item =
  | { k: 'bg'; colors: [string, string]; angle?: 'v' | 'd' }
  | { k: 'img'; src: number; x: number; y: number; w: number; h: number; o?: number; cover?: boolean }
  | { k: 'avatar'; cx: number; cy: number; r: number; ring: string }
  | { k: 'text'; t: string; x: number; y: number; s: number; w: Weight; c: string; a?: 'l' | 'c' | 'r'; max?: number }
  | { k: 'pill'; t: string; cx: number; y: number; s: number; bg: string; c: string }
  | { k: 'qr'; x: number; y: number; s: number };
const FACE: Record<Weight, string> = { b: fontBold, m: fontMedium, r: font };
const NUM: Record<Weight, number> = { b: 600, m: 500, r: 400 };
const PLATE = require('../../assets/awards/plate.webp');

type Facts = { nick: string; avatar?: string; rank: string; title?: string; accent: string; top: string; dishes: number; run: number; medals: string[]; awards: number };

const sign = (c = '#fff'): Item => ({ k: 'text', t: 'buzzcook', x: 76, y: 1610, s: 54, w: 'b', c });
const who = (f: Facts, y: number, c = '#fff'): Item[] => [
  { k: 'text', t: f.nick, x: 540, y, s: 64, w: 'b', c, a: 'c', max: 940 },
  { k: 'text', t: f.rank, x: 540, y: y + 84, s: 40, w: 'm', c: f.accent, a: 'c' },
];

// Five cards to pick from.
function cards(f: Facts): { name: string; items: Item[] }[] {
  const dishWord = plural(f.dishes, ['страва', 'страви', 'страв']);
  return [
    { name: 'Жетон', items: [
      { k: 'bg', colors: ['#3A3A3C', '#141415'], angle: 'd' }, { k: 'img', src: PLATE, x: 0, y: 0, w: W, h: H, o: 0.85, cover: true }, { k: 'bg', colors: [f.top, 'rgba(0,0,0,0.55)'] },
      { k: 'avatar', cx: 540, cy: 520, r: 195, ring: f.accent },
      { k: 'text', t: f.nick, x: 540, y: 780, s: 92, w: 'b', c: '#fff', a: 'c', max: 940 },
      { k: 'text', t: f.rank, x: 540, y: 900, s: 48, w: 'm', c: f.accent, a: 'c' },
      ...(f.title ? [{ k: 'pill', t: f.title, cx: 540, y: 985, s: 38, bg: '#fff', c: '#1C1C1E' } as Item] : []),
      { k: 'text', t: String(f.dishes), x: 230, y: 1180, s: 76, w: 'b', c: '#fff', a: 'c' }, { k: 'text', t: dishWord, x: 230, y: 1270, s: 34, w: 'r', c: 'rgba(255,255,255,0.72)', a: 'c' },
      { k: 'text', t: String(f.run), x: 540, y: 1180, s: 76, w: 'b', c: '#fff', a: 'c' }, { k: 'text', t: `${daysWord(f.run)} поспіль`, x: 540, y: 1270, s: 34, w: 'r', c: 'rgba(255,255,255,0.72)', a: 'c' },
      { k: 'text', t: String(f.awards), x: 850, y: 1180, s: 76, w: 'b', c: '#fff', a: 'c' }, { k: 'text', t: plural(f.awards, ['нагорода', 'нагороди', 'нагород']), x: 850, y: 1270, s: 34, w: 'r', c: 'rgba(255,255,255,0.72)', a: 'c' },
      sign(),
    ] },
    { name: 'Цифра', items: [
      { k: 'bg', colors: ['#1C1C1E', '#0E0E0F'] }, { k: 'bg', colors: [f.top, 'rgba(0,0,0,0)'] },
      { k: 'text', t: String(f.dishes), x: 76, y: 420, s: f.dishes > 999 ? 300 : 420, w: 'b', c: f.accent },
      { k: 'text', t: `${dishWord} приготовано`, x: 84, y: 900, s: 76, w: 'b', c: '#fff', max: 920 },
      { k: 'text', t: 'власноруч', x: 84, y: 995, s: 76, w: 'b', c: '#fff' },
      { k: 'avatar', cx: 150, cy: 1330, r: 66, ring: f.accent },
      { k: 'text', t: f.nick, x: 244, y: 1282, s: 48, w: 'b', c: '#fff', max: 760 }, { k: 'text', t: f.rank, x: 244, y: 1346, s: 34, w: 'm', c: f.accent },
      sign(),
    ] },
    { name: 'Вогонь', items: [
      { k: 'bg', colors: ['#FF8A3D', '#7A2A0A'] }, { k: 'bg', colors: ['rgba(0,0,0,0)', 'rgba(0,0,0,0.45)'] },
      { k: 'text', t: String(f.run), x: 540, y: 430, s: 460, w: 'b', c: '#fff', a: 'c' },
      { k: 'text', t: `${daysWord(f.run)} поспіль`, x: 540, y: 960, s: 80, w: 'b', c: '#fff', a: 'c' },
      { k: 'text', t: 'готую вдома', x: 540, y: 1060, s: 48, w: 'm', c: 'rgba(255,255,255,0.82)', a: 'c' },
      { k: 'avatar', cx: 540, cy: 1290, r: 76, ring: '#fff' },
      { k: 'text', t: f.nick, x: 540, y: 1392, s: 46, w: 'b', c: '#fff', a: 'c', max: 900 },
      sign(),
    ] },
    { name: 'Медалі', items: [
      { k: 'bg', colors: ['#2A2A2C', '#111112'] }, { k: 'bg', colors: [f.top, 'rgba(0,0,0,0)'] },
      { k: 'text', t: String(f.awards), x: 76, y: 250, s: 200, w: 'b', c: f.accent },
      { k: 'text', t: plural(f.awards, ['нагорода', 'нагороди', 'нагород']) + ' у колекції', x: 84, y: 480, s: 56, w: 'b', c: '#fff' },
      ...f.medals.slice(0, 6).map((id, i): Item => ({ k: 'img', src: AWARD_IMG[id]?.[0] ?? AWARD_IMG.secret[0], x: 76 + (i % 3) * 320, y: 620 + Math.floor(i / 3) * 320, w: 288, h: 288 })),
      ...who(f, 1310).map((x) => (x.k === 'text' ? { ...x, x: 84, a: 'l' as const } : x)),
      sign(),
    ] },
    { name: 'QR-код', items: [
      { k: 'bg', colors: ['#3A3A3C', '#141415'], angle: 'd' }, { k: 'img', src: PLATE, x: 0, y: 0, w: W, h: H, o: 0.6, cover: true }, { k: 'bg', colors: [f.top, 'rgba(0,0,0,0.6)'] },
      { k: 'avatar', cx: 540, cy: 360, r: 120, ring: f.accent },
      ...who(f, 520),
      { k: 'qr', x: 250, y: 760, s: 580 },
      { k: 'text', t: 'готуймо разом', x: 540, y: 1400, s: 52, w: 'b', c: '#fff', a: 'c' },
      sign(),
    ] },
  ];
}

// The phone's painter: the same things as views, scaled to the card's width on screen.
function CardView({ w, items, f, qr, hold }: { w: number; items: Item[]; f: Facts; qr: QrGrid; hold?: (v: ComponentRef<typeof View> | null) => void }) {
  const z = w / W;
  return (
    <View ref={hold} collapsable={false} style={{ width: w, height: H * z, overflow: 'hidden', backgroundColor: '#111' }}>
      {items.map((it, i) => {
        if (it.k === 'bg') return <LinearGradient key={i} colors={it.colors} start={{ x: 0, y: 0 }} end={it.angle === 'd' ? { x: 1, y: 1 } : { x: 0, y: 1 }} style={{ position: 'absolute', width: w, height: H * z }} />;
        if (it.k === 'img') return <Image key={i} source={it.src} style={{ position: 'absolute', left: it.x * z, top: it.y * z, width: it.w * z, height: it.h * z, opacity: it.o ?? 1 }} contentFit={it.cover ? 'cover' : 'contain'} />;
        if (it.k === 'avatar') {
          const d = it.r * 2 * z;
          return (
            <View key={i} style={{ position: 'absolute', left: (it.cx - it.r) * z, top: (it.cy - it.r) * z, width: d, height: d, borderRadius: d / 2, overflow: 'hidden', backgroundColor: '#111', borderWidth: Math.max(1.5, it.r * 0.06 * z), borderColor: it.ring, alignItems: 'center', justifyContent: 'center' }}>
              {f.avatar ? <Image source={{ uri: f.avatar }} style={{ width: d, height: d }} contentFit="cover" /> : <Icon name="user" size={d * 0.45} color="#8E8E93" />}
            </View>
          );
        }
        if (it.k === 'text') {
          const a = it.a ?? 'l';
          const box = it.max ?? (a === 'c' ? W : W - it.x);
          const left = a === 'c' ? it.x - box / 2 : a === 'r' ? it.x - box : it.x;
          return <Text key={i} numberOfLines={1} adjustsFontSizeToFit style={{ position: 'absolute', left: left * z, top: it.y * z, width: box * z, textAlign: a === 'c' ? 'center' : a === 'r' ? 'right' : 'left', fontFamily: FACE[it.w], fontSize: it.s * z, lineHeight: it.s * 1.2 * z, color: it.c }}>{it.t}</Text>;
        }
        if (it.k === 'pill') return (
          <View key={i} style={{ position: 'absolute', left: 0, width: w, top: it.y * z, alignItems: 'center' }}>
            <View style={{ borderRadius: 100, backgroundColor: it.bg, paddingHorizontal: it.s * 1.05 * z, height: it.s * 2 * z, justifyContent: 'center' }}>
              <Text style={{ fontFamily: fontMedium, fontSize: it.s * z, lineHeight: it.s * 1.25 * z, color: it.c }}>{it.t}</Text>
            </View>
          </View>
        );
        const pad = it.s * 0.07 * z;
        return (
          <View key={i} style={{ position: 'absolute', left: it.x * z, top: it.y * z, width: it.s * z, height: it.s * z, borderRadius: it.s * 0.08 * z, backgroundColor: '#fff', padding: pad }}>
            <Svg width={it.s * z - pad * 2} height={it.s * z - pad * 2} viewBox={`0 0 ${qr.size} ${qr.size}`}><Path d={qr.d} fill="#111" /></Svg>
          </View>
        );
      })}
    </View>
  );
}

// The site's painter: the same list on a canvas at full story size.
async function drawWeb(items: Item[], f: Facts, qr: QrGrid): Promise<Blob> {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  await document.fonts?.ready;
  const load = (src: string) => new Promise<HTMLImageElement | null>((ok) => { const i = new window.Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  g.textBaseline = 'top';
  for (const it of items) {
    if (it.k === 'bg') {
      const gr = it.angle === 'd' ? g.createLinearGradient(0, 0, W, H) : g.createLinearGradient(0, 0, 0, H);
      gr.addColorStop(0, it.colors[0]); gr.addColorStop(1, it.colors[1]);
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    } else if (it.k === 'img') {
      const img = await load(Asset.fromModule(it.src).uri);
      if (!img) continue;
      g.globalAlpha = it.o ?? 1;
      if (it.cover) { const s = Math.max(it.w / img.width, it.h / img.height); g.drawImage(img, it.x + (it.w - img.width * s) / 2, it.y + (it.h - img.height * s) / 2, img.width * s, img.height * s); }
      else g.drawImage(img, it.x, it.y, it.w, it.h);
      g.globalAlpha = 1;
    } else if (it.k === 'avatar') {
      g.fillStyle = '#111'; g.beginPath(); g.arc(it.cx, it.cy, it.r, 0, Math.PI * 2); g.fill();
      const img = f.avatar ? await load(f.avatar) : null;
      if (img) { g.save(); g.beginPath(); g.arc(it.cx, it.cy, it.r, 0, Math.PI * 2); g.clip(); const s = Math.max((it.r * 2) / img.width, (it.r * 2) / img.height); g.drawImage(img, it.cx - (img.width * s) / 2, it.cy - (img.height * s) / 2, img.width * s, img.height * s); g.restore(); }
      else { g.fillStyle = '#8E8E93'; g.beginPath(); g.arc(it.cx, it.cy - it.r * 0.16, it.r * 0.26, 0, Math.PI * 2); g.fill(); g.beginPath(); g.ellipse(it.cx, it.cy + it.r * 0.52, it.r * 0.46, it.r * 0.3, 0, Math.PI, 0); g.fill(); }
      g.strokeStyle = it.ring; g.lineWidth = it.r * 0.06; g.beginPath(); g.arc(it.cx, it.cy, it.r - it.r * 0.03, 0, Math.PI * 2); g.stroke();
    } else if (it.k === 'text') {
      const a = it.a ?? 'l';
      let s = it.s;
      const box = it.max ?? (a === 'c' ? W : W - it.x);
      g.font = `${NUM[it.w]} ${s}px ${FACE[it.w]}`;
      const tw = g.measureText(it.t).width;
      if (tw > box) { s = (s * box) / tw; g.font = `${NUM[it.w]} ${s}px ${FACE[it.w]}`; }
      g.textAlign = a === 'c' ? 'center' : a === 'r' ? 'right' : 'left';
      g.fillStyle = it.c;
      g.fillText(it.t, it.x, it.y + it.s * 0.14 + (it.s - s) * 0.5);
    } else if (it.k === 'pill') {
      g.font = `500 ${it.s}px ${fontMedium}`;
      const tw = g.measureText(it.t).width + it.s * 2.1, th = it.s * 2;
      g.fillStyle = it.bg; g.beginPath(); g.roundRect(it.cx - tw / 2, it.y, tw, th, th / 2); g.fill();
      g.fillStyle = it.c; g.textAlign = 'center'; g.fillText(it.t, it.cx, it.y + it.s * 0.5);
    } else {
      const pad = it.s * 0.07, cell = (it.s - pad * 2) / qr.size;
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect(it.x, it.y, it.s, it.s, it.s * 0.08); g.fill();
      g.fillStyle = '#111';
      for (let r = 0; r < qr.size; r++) for (let x = 0; x < qr.size; x++) if (qr.data[r * qr.size + x]) g.fillRect(it.x + pad + x * cell, it.y + pad + r * cell, cell + 0.5, cell + 0.5);
    }
  }
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('no image'))), 'image/jpeg', 0.92));
}

// «Поділитися профілем»: the whole screen, the cards are swiped sideways; the one in view goes to a
// story with the button, and the link stays beside it.
export function ShareProfile({ open, onClose }: { open: boolean; onClose: () => void }) {
  const k = useScale();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { me } = useStore();
  const { level, worn, look, dishes, streak, got } = useAwards();
  const qr = useQr(PROFILE_URL);
  const [at, setAt] = useState(0);
  const [view, setView] = useState<ComponentRef<typeof View> | null>(null);
  const f: Facts = { nick: me.nick || 'Buzzcook', avatar: me.avatar, rank: level.name, title: worn?.title, accent: look.accent, top: look.top, dishes, run: streak.run, medals: got.slice().sort((a, b) => b.points - a.points).map((a) => a.id), awards: got.length };
  const list = cards(f);
  const cardH = Math.min(height - insets.top - insets.bottom - 190 * k, (width - 80 * k) * (16 / 9));
  const cardW = (cardH * 9) / 16;
  const gap = 14 * k;
  const side = (width - cardW) / 2;
  const story = async () => {
    try {
      if (Platform.OS !== 'web') {
        if (!view) return;
        const uri = await captureRef(view, { format: 'jpg', quality: 0.92, width: W, height: H, result: 'tmpfile' });
        await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg' });
        return;
      }
      const blob = await drawWeb(list[at].items, f, qr);
      const file = new File([blob], 'buzzcook-profile.jpg', { type: 'image/jpeg' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] })) return void (await nav.share({ files: [file] }).catch(() => {}));
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('Картку збережено');
    } catch (e) {
      console.warn('share profile', e);
      toast('Не вдалося зробити картку', 'fail');
    }
  };
  const link = async () => {
    if (Platform.OS === 'web') {
      const nav = navigator as Navigator;
      if (nav.share) return void nav.share({ url: PROFILE_URL }).catch(() => {});
      await nav.clipboard?.writeText(PROFILE_URL).catch(() => {});
      return toast('Посилання скопійовано');
    }
    Share.share({ message: PROFILE_URL }).catch(() => {});
  };
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose} transparent={false}>
      <View style={{ flex: 1, backgroundColor: '#0E0E0F', paddingTop: headerTop(insets.top, k), paddingBottom: insets.bottom + 14 * k }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20 * k, height: 44 * k }}>
          <Text style={{ fontFamily: fontBold, fontSize: 22 * k, lineHeight: 28 * k, color: '#fff' }}>Поділитися</Text>
          <Tap onPress={onClose} accessibilityRole="button" accessibilityLabel="Закрити" style={{ width: 44 * k, height: 44 * k, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 18 * k, color: '#fff' }}>✕</Text>
          </Tap>
        </View>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={cardW + gap}
            decelerationRate="fast"
            scrollEventThrottle={32}
            onScroll={(e) => setAt(Math.max(0, Math.min(list.length - 1, Math.round(e.nativeEvent.contentOffset.x / (cardW + gap)))))}
            contentContainerStyle={{ paddingHorizontal: side, gap, alignItems: 'center' }}
            style={{ flexGrow: 0 }}
          >
            {list.map((c, i) => (
              <View key={c.name} style={{ borderRadius: 22 * k, overflow: 'hidden', opacity: i === at ? 1 : 0.5 }}>
                <CardView w={cardW} items={c.items} f={f} qr={qr} hold={i === at ? setView : undefined} />
              </View>
            ))}
          </ScrollView>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6 * k, marginTop: 14 * k }}>
            {list.map((c, i) => <View key={c.name} style={{ width: (i === at ? 18 : 6) * k, height: 6 * k, borderRadius: 100, backgroundColor: i === at ? '#fff' : 'rgba(255,255,255,0.3)' }} />)}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 * k, paddingHorizontal: 20 * k }}>
          <Tap onPress={story} haptic accessibilityRole="button" style={{ flex: 1, height: 52 * k, borderRadius: 100, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }}>
            <Text style={{ fontFamily: fontMedium, fontSize: 15 * k, color: '#111' }}>У сторіс</Text>
          </Tap>
          <Tap onPress={link} haptic accessibilityRole="button" accessibilityLabel="Надіслати посилання" style={{ height: 52 * k, paddingHorizontal: 18 * k, borderRadius: 100, backgroundColor: 'rgba(255,255,255,0.12)', flexDirection: 'row', gap: 8 * k, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="share" size={18 * k} color="#fff" />
            <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: '#fff' }}>Посилання</Text>
          </Tap>
        </View>
      </View>
    </Modal>
  );
}
