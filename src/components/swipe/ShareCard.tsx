import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as MediaLibrary from 'expo-media-library/legacy';
import * as Sharing from 'expo-sharing';
import { ComponentRef, forwardRef } from 'react';
import { Platform, View } from 'react-native';
import { Text } from '../Text';
import { captureRef } from 'react-native-view-shot';

// The story card: the person's own photo of the dish with a sticker of numbers at the bottom, like a
// sports-app share card. The logo sits next to the dish name at the bottom, never at the top, because
// Instagram puts the name and story bars over the top of a story. The bottom keeps 13% free for the
// "send message" field. Every size is a share of the card width, so the card on screen and the
// 1080×1920 picture that is shared look the same.
// `title`: the cook's title from «Моя колекція», shown above the dish name in its own colour.
export type CardInfo = { name: string; time?: string; kcal?: number; diff?: string; title?: string; accent?: string };
type Key = 'time' | 'kcal' | 'diff';
export type Preset = { name: string; keys: Key[]; box?: boolean };

// Swiped through on the card, one per page (Петя's list; "saved money" stays off the card).
export const PRESETS: Preset[] = [
  { name: 'тільки назва', keys: [] },
  { name: 'назва і час', keys: ['time'] },
  { name: 'час і калорії', keys: ['time', 'kcal'] },
  { name: 'час, ккал, складність', keys: ['time', 'kcal', 'diff'] },
  { name: 'біла наліпка', keys: ['time', 'kcal'], box: true },
];

const LABEL: Record<Key, string> = { time: 'час', kcal: 'ккал', diff: 'складність' };
const value = (info: CardInfo, k: Key) => (k === 'time' ? info.time : k === 'kcal' ? (info.kcal ? String(info.kcal) : undefined) : info.diff?.toLowerCase());
const stats = (info: CardInfo, p: Preset) => p.keys.map((k) => [LABEL[k], value(info, k)] as const).filter((x): x is readonly [string, string] => !!x[1]);

const BOLD = 'Unbounded_600SemiBold';
const REG = 'Unbounded_400Regular';
// Layout in shares of the card width W (height is W * 16 / 9).
const L = { side: 0.06, bottom: 0.13, name: 0.075, logo: 0.034, label: 0.026, value: 0.05, gap: 0.045, box: 0.045 };

export const CardView = forwardRef<ComponentRef<typeof View>, { w: number; photo: string; info: CardInfo; p: Preset }>(function CardView({ w, photo, info, p }, ref) {
  const h = (w * 16) / 9;
  const fg = p.box ? '#000' : '#fff';
  const list = stats(info, p);
  const inner = (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
        <Text style={{ flex: 1, fontFamily: BOLD, fontSize: L.name * w, lineHeight: L.name * w * 1.12, color: fg }} numberOfLines={2}>{info.name}</Text>
        <Text style={{ fontFamily: BOLD, fontSize: L.logo * w, color: fg, opacity: 0.9, marginBottom: 0.012 * w }}>buzzcook</Text>
      </View>
      {list.length > 0 && (
        <View style={{ flexDirection: 'row', gap: L.gap * w, marginTop: 0.03 * w }}>
          {list.map(([l, v]) => (
            <View key={l}>
              <Text style={{ fontFamily: REG, fontSize: L.label * w, letterSpacing: 0.08 * L.label * w, color: fg, opacity: 0.7 }}>{l.toUpperCase()}</Text>
              <Text style={{ fontFamily: BOLD, fontSize: L.value * w, color: fg }}>{v}</Text>
            </View>
          ))}
        </View>
      )}
    </>
  );
  const tag = info.title ? <Text numberOfLines={1} style={{ fontFamily: BOLD, fontSize: L.label * 1.15 * w, lineHeight: L.label * 1.5 * w, color: info.accent ?? '#fff', marginBottom: 0.018 * w }}>{info.title}</Text> : null;
  return (
    <View ref={ref} collapsable={false} style={{ width: w, height: h, backgroundColor: '#111', overflow: 'hidden' }}>
      <Image source={{ uri: photo }} style={{ position: 'absolute', width: w, height: h }} contentFit="cover" />
      {p.box ? (
        <View style={{ position: 'absolute', left: L.side * w, right: L.side * w, bottom: L.bottom * h }}>
          {tag}
          <View style={{ backgroundColor: '#fff', borderRadius: 0.05 * w, padding: L.box * w }}>{inner}</View>
        </View>
      ) : (
        <>
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.82)']} locations={[0, 0.5]} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h * 0.45 }} />
          <View style={{ position: 'absolute', left: L.side * w, right: L.side * w, bottom: L.bottom * h }}>{tag}{inner}</View>
        </>
      )}
    </View>
  );
});

// --- sharing ---------------------------------------------------------------------------------

// Where the card goes. Instagram and TikTok open the phone's share sheet with the card ready, and
// the person taps the app there (posting straight into Instagram stories needs our own app build with
// a Facebook app id; the share sheet works in Expo Go and on the site today). "Save" puts it into the
// photo gallery on a phone, or downloads it on the site.
export type Target = 'instagram' | 'tiktok' | 'save' | 'more';
export type ShareResult = 'shared' | 'saved' | 'denied' | 'failed';

// Phone: a 1080×1920 shot of the card on screen. Web: the card is drawn again on a canvas at full
// size, then the browser's share sheet or, without one, a download.
export async function shareCard(view: ComponentRef<typeof View> | null, photo: string, info: CardInfo, p: Preset, to: Target): Promise<ShareResult> {
  try {
    if (Platform.OS !== 'web') {
      if (!view) return 'failed';
      const uri = await captureRef(view, { format: 'jpg', quality: 0.92, width: 1080, height: 1920, result: 'tmpfile' });
      if (to === 'save') {
        const perm = await MediaLibrary.requestPermissionsAsync(true);
        if (!perm.granted) return 'denied';
        await MediaLibrary.saveToLibraryAsync(uri);
        return 'saved';
      }
      await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg', dialogTitle: info.name });
      return 'shared';
    }
    const blob = await drawWeb(photo, info, p);
    const file = new File([blob], `buzzcook-${Date.now()}.jpg`, { type: 'image/jpeg' });
    const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
    if (to !== 'save' && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file] });
        return 'shared';
      } catch (e) {
        if ((e as Error).name === 'AbortError') return 'shared';
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return 'saved';
  } catch {
    return 'failed';
  }
}

async function drawWeb(photo: string, info: CardInfo, p: Preset): Promise<Blob> {
  const W = 1080;
  const H = 1920;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  g.fillStyle = '#111';
  g.fillRect(0, 0, W, H);
  const img = await new Promise<HTMLImageElement>((ok, bad) => {
    const i = new window.Image();
    i.onload = () => ok(i);
    i.onerror = bad;
    i.src = photo;
  });
  const s = Math.max(W / img.width, H / img.height); // cover
  g.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
  await document.fonts?.ready;

  const fg = p.box ? '#000' : '#fff';
  const list = stats(info, p);
  const side = L.side * W;
  const nameSize = L.name * W;
  const lineH = nameSize * 1.12;
  const logoSize = L.logo * W;
  g.font = `600 ${logoSize}px ${BOLD}`;
  const logoW = g.measureText('buzzcook').width;
  // The name wraps onto at most two lines, leaving room for the logo on its right.
  g.font = `600 ${nameSize}px ${BOLD}`;
  const maxW = W - side * 2 - logoW - 10;
  const lines: string[] = [];
  for (const word of info.name.split(' ')) {
    const last = lines[lines.length - 1];
    if (last && g.measureText(`${last} ${word}`).width <= maxW) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const names = lines.slice(0, 2);
  const statsH = list.length ? 0.03 * W + L.label * W * 1.4 + L.value * W * 1.25 : 0;
  const blockH = names.length * lineH + statsH;
  const pad = p.box ? L.box * W : 0;
  const bottom = H - L.bottom * H;
  const top = bottom - blockH - pad * 2;

  if (p.box) {
    g.fillStyle = '#fff';
    g.beginPath();
    g.roundRect(side, top, W - side * 2, blockH + pad * 2, 0.05 * W);
    g.fill();
  } else {
    const grad = g.createLinearGradient(0, H * 0.55, 0, H);
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(0.5, 'rgba(0,0,0,0.82)');
    grad.addColorStop(1, 'rgba(0,0,0,0.82)');
    g.fillStyle = grad;
    g.fillRect(0, H * 0.55, W, H * 0.45);
  }
  const x0 = side + pad;
  let y = top + pad;
  if (info.title) {
    g.fillStyle = info.accent ?? '#fff';
    g.textBaseline = 'alphabetic';
    g.font = `600 ${L.label * 1.15 * W}px ${BOLD}`;
    g.fillText(info.title, side, top - 0.018 * W - L.label * 0.35 * W);
  }
  g.fillStyle = fg;
  g.textBaseline = 'alphabetic';
  g.font = `600 ${nameSize}px ${BOLD}`;
  names.forEach((t) => {
    y += lineH;
    g.fillText(t, x0, y - lineH * 0.2);
  });
  g.font = `600 ${logoSize}px ${BOLD}`;
  g.globalAlpha = 0.9;
  g.fillText('buzzcook', W - side - pad - logoW, y - lineH * 0.2);
  g.globalAlpha = 1;
  if (list.length) {
    let x = x0;
    const ly = y + 0.03 * W + L.label * W * 1.2;
    const vy = ly + L.value * W * 1.2;
    for (const [l, v] of list) {
      g.font = `400 ${L.label * W}px ${REG}`;
      g.globalAlpha = 0.7;
      g.fillText(l.toUpperCase(), x, ly);
      const lw = g.measureText(l.toUpperCase()).width;
      g.globalAlpha = 1;
      g.font = `600 ${L.value * W}px ${BOLD}`;
      g.fillText(v, x, vy);
      x += Math.max(lw, g.measureText(v).width) + L.gap * W;
    }
  }
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('canvas'))), 'image/jpeg', 0.92));
}
