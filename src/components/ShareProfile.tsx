import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Sharing from 'expo-sharing';
import { create } from 'qrcode/lib/core/qrcode';
import { ComponentRef, useMemo, useState } from 'react';
import { Platform, Share, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { captureRef } from 'react-native-view-shot';
import { daysWord } from '../data/streak';
import { fontBold, fontMedium, font, useTheme } from '../theme';
import { useAwards, plural } from './Awards';
import { Icon, IconName } from './Icon';
import { Tap, toast } from './motion';
import { useScale } from './scale';
import { Sheet } from './Sheet';
import { useStore } from './store';
import { Text } from './Text';

// Where a shared profile leads. People have no public pages yet (there are no accounts), so for now
// the link and the QR code open the app itself.
export const PROFILE_URL = 'https://buzzcook.vercel.app';

// A QR code as one SVG path, drawn from the code's own grid.
function useQr(text: string) {
  return useMemo(() => {
    const { size, data } = create(text, { errorCorrectionLevel: 'M' }).modules;
    let d = '';
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) d += `M${x},${y}h1v1h-1z`;
    return { size, d, data };
  }, [text]);
}

export function Qr({ text, size, color = '#111', back = '#fff' }: { text: string; size: number; color?: string; back?: string }) {
  const q = useQr(text);
  const pad = size * 0.07;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.1, backgroundColor: back, padding: pad }}>
      <Svg width={size - pad * 2} height={size - pad * 2} viewBox={`0 0 ${q.size} ${q.size}`}>
        <Path d={q.d} fill={color} />
      </Svg>
    </View>
  );
}

type Facts = { nick: string; avatar?: string; rank: string; title?: string; accent: string; top: string; nums: [string, string][] };

// The story card of a profile, 9:16: the photo, the name, the rank with the title, three numbers,
// and the QR code with our name at the bottom (Instagram covers the top of a story).
function Card({ w, f, hold }: { w: number; f: Facts; hold: (v: ComponentRef<typeof View> | null) => void }) {
  const h = (w * 16) / 9;
  const a = w * 0.36;
  return (
    <View ref={hold} collapsable={false} style={{ width: w, height: h, backgroundColor: '#1C1C1E', overflow: 'hidden', alignItems: 'center' }}>
      <Image source={require('../../assets/awards/plate.webp')} style={{ position: 'absolute', width: w, height: h, opacity: 0.85 }} contentFit="cover" />
      <LinearGradient colors={[f.top, 'rgba(0,0,0,0.55)']} style={{ position: 'absolute', width: w, height: h }} />
      <View style={{ marginTop: h * 0.17, width: a, height: a, borderRadius: a / 2, overflow: 'hidden', backgroundColor: '#111', borderWidth: w * 0.012, borderColor: f.accent, alignItems: 'center', justifyContent: 'center' }}>
        {f.avatar ? <Image source={{ uri: f.avatar }} style={{ width: a, height: a }} contentFit="cover" /> : <Icon name="user" size={a * 0.42} color="#8E8E93" />}
      </View>
      <Text numberOfLines={1} style={{ fontFamily: fontBold, fontSize: w * 0.085, lineHeight: w * 0.105, color: '#fff', marginTop: w * 0.05, maxWidth: w * 0.88 }}>{f.nick}</Text>
      <Text style={{ fontFamily: fontMedium, fontSize: w * 0.045, lineHeight: w * 0.06, color: f.accent, marginTop: w * 0.012 }}>{f.rank}</Text>
      {!!f.title && (
        <View style={{ borderRadius: 100, backgroundColor: '#fff', paddingHorizontal: w * 0.04, paddingVertical: w * 0.014, marginTop: w * 0.03 }}>
          <Text style={{ fontFamily: fontMedium, fontSize: w * 0.036, lineHeight: w * 0.046, color: '#1C1C1E' }}>{f.title}</Text>
        </View>
      )}
      <View style={{ flexDirection: 'row', alignSelf: 'stretch', marginTop: w * 0.08, paddingHorizontal: w * 0.06 }}>
        {f.nums.map(([n, l]) => (
          <View key={l} style={{ flex: 1, alignItems: 'center' }}>
            <Text style={{ fontFamily: fontBold, fontSize: w * 0.07, lineHeight: w * 0.085, color: '#fff' }}>{n}</Text>
            <Text style={{ fontFamily: font, fontSize: w * 0.032, lineHeight: w * 0.042, color: 'rgba(255,255,255,0.72)' }}>{l}</Text>
          </View>
        ))}
      </View>
      <View style={{ position: 'absolute', bottom: h * 0.13, left: w * 0.07, right: w * 0.07, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <Text style={{ fontFamily: fontBold, fontSize: w * 0.05, color: '#fff' }}>buzzcook</Text>
        <Qr text={PROFILE_URL} size={w * 0.22} />
      </View>
    </View>
  );
}

// The same card drawn on a canvas for the site, at full story size.
async function drawWeb(f: Facts, qr: { size: number; data: Uint8Array }): Promise<Blob> {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  await document.fonts?.ready;
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#3A3A3C'); bg.addColorStop(1, '#141415');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const wash = g.createLinearGradient(0, 0, 0, H);
  wash.addColorStop(0, f.top); wash.addColorStop(1, 'rgba(0,0,0,0.5)');
  g.fillStyle = wash; g.fillRect(0, 0, W, H);
  const a = W * 0.36, cx = W / 2, cy = H * 0.17 + a / 2;
  g.fillStyle = '#111'; g.beginPath(); g.arc(cx, cy, a / 2, 0, Math.PI * 2); g.fill();
  if (f.avatar) {
    const img = await new Promise<HTMLImageElement | null>((ok) => { const i = new window.Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = f.avatar!; });
    if (img) { g.save(); g.beginPath(); g.arc(cx, cy, a / 2, 0, Math.PI * 2); g.clip(); const s = Math.max(a / img.width, a / img.height); g.drawImage(img, cx - (img.width * s) / 2, cy - (img.height * s) / 2, img.width * s, img.height * s); g.restore(); }
  }
  g.strokeStyle = f.accent; g.lineWidth = W * 0.012; g.beginPath(); g.arc(cx, cy, a / 2, 0, Math.PI * 2); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let y = cy + a / 2 + W * 0.05 + W * 0.085;
  g.fillStyle = '#fff'; g.font = `600 ${W * 0.085}px ${fontBold}`; g.fillText(f.nick, cx, y, W * 0.88);
  y += W * 0.07; g.fillStyle = f.accent; g.font = `500 ${W * 0.045}px ${fontMedium}`; g.fillText(f.rank, cx, y);
  if (f.title) {
    g.font = `500 ${W * 0.036}px ${fontMedium}`;
    const tw = g.measureText(f.title).width + W * 0.08, th = W * 0.074;
    y += W * 0.04;
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(cx - tw / 2, y, tw, th, th / 2); g.fill();
    g.fillStyle = '#1C1C1E'; g.fillText(f.title, cx, y + th * 0.66);
    y += th;
  }
  y += W * 0.15;
  const col = (W * 0.88) / f.nums.length;
  f.nums.forEach(([n, l], i) => {
    const x = W * 0.06 + col * (i + 0.5);
    g.fillStyle = '#fff'; g.font = `600 ${W * 0.07}px ${fontBold}`; g.fillText(n, x, y);
    g.fillStyle = 'rgba(255,255,255,0.72)'; g.font = `400 ${W * 0.032}px ${font}`; g.fillText(l, x, y + W * 0.05);
  });
  const q = W * 0.22, qx = W - W * 0.07 - q, qy = H - H * 0.13 - q, pad = q * 0.07, cell = (q - pad * 2) / qr.size;
  g.fillStyle = '#fff'; g.beginPath(); g.roundRect(qx, qy, q, q, q * 0.1); g.fill();
  g.fillStyle = '#111';
  for (let r = 0; r < qr.size; r++) for (let x = 0; x < qr.size; x++) if (qr.data[r * qr.size + x]) g.fillRect(qx + pad + x * cell, qy + pad + r * cell, cell + 0.5, cell + 0.5);
  g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = `600 ${W * 0.05}px ${fontBold}`; g.fillText('buzzcook', W * 0.07, H - H * 0.13);
  return new Promise((ok, bad) => c.toBlob((b) => (b ? ok(b) : bad(new Error('no image'))), 'image/jpeg', 0.92));
}

// «Поділитися профілем»: the card for a story, the link, the QR code.
export function ShareProfile({ open, onClose }: { open: boolean; onClose: () => void }) {
  const k = useScale();
  const t = useTheme();
  const { me } = useStore();
  const { level, worn, look, dishes, streak, got } = useAwards();
  const qr = useQr(PROFILE_URL);
  const [view, setView] = useState<ComponentRef<typeof View> | null>(null);
  const f: Facts = {
    nick: me.nick || 'Buzzcook', avatar: me.avatar, rank: level.name, title: worn?.title, accent: look.accent, top: look.top,
    nums: [[String(dishes), plural(dishes, ['страва', 'страви', 'страв'])], [String(streak.run), `${daysWord(streak.run)} поспіль`], [String(got.length), plural(got.length, ['нагорода', 'нагороди', 'нагород'])]],
  };
  const story = async () => {
    try {
      if (Platform.OS !== 'web') {
        if (!view) return;
        const uri = await captureRef(view, { format: 'jpg', quality: 0.92, width: 1080, height: 1920, result: 'tmpfile' });
        await Sharing.shareAsync(uri, { mimeType: 'image/jpeg', UTI: 'public.jpeg' });
        return;
      }
      const blob = await drawWeb(f, qr);
      const file = new File([blob], 'buzzcook-profile.jpg', { type: 'image/jpeg' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (nav.canShare?.({ files: [file] })) {
        await nav.share({ files: [file] }).catch(() => {});
        return;
      }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      toast('Картку збережено');
    } catch {
      toast('Не вдалося зробити картку');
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
  const row = (icon: IconName, label: string, onPress: () => void) => (
    <Tap onPress={onPress} haptic accessibilityRole="button" style={{ flex: 1, height: 48 * k, borderRadius: 100, backgroundColor: t.glassStrong, flexDirection: 'row', gap: 8 * k, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={icon} size={17 * k} color={t.text} />
      <Text style={{ fontFamily: fontMedium, fontSize: 14 * k, color: t.text }}>{label}</Text>
    </Tap>
  );
  const w = 190 * k;
  return (
    <Sheet open={open} onClose={onClose}>
      <View style={{ paddingHorizontal: 20 * k, paddingBottom: 8 * k, gap: 16 * k }}>
        <Text style={{ fontFamily: fontBold, fontSize: 21 * k, lineHeight: 27 * k, color: t.text }}>Поділитися профілем</Text>
        <View style={{ flexDirection: 'row', gap: 16 * k, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ borderRadius: 18 * k, overflow: 'hidden' }}>
            <Card w={w} f={f} hold={setView} />
          </View>
          <Qr text={PROFILE_URL} size={120 * k} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10 * k }}>
          {row('share', 'У сторіс', story)}
          {row('swap', 'Посилання', link)}
        </View>
      </View>
    </Sheet>
  );
}
