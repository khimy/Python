import React from 'react';
import { AbsoluteFill, Audio, Easing, Img, OffthreadVideo, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import '@fontsource/cairo/400.css'; import '@fontsource/cairo/600.css'; import '@fontsource/cairo/700.css'; import '@fontsource/cairo/900.css';
import '@fontsource/cairo/arabic-400.css'; import '@fontsource/cairo/arabic-600.css'; import '@fontsource/cairo/arabic-700.css'; import '@fontsource/cairo/arabic-900.css';
import art from './art.json';

export const C = { deep: '#0b2e23', green: '#145240', leaf: '#3fb27f', sand: '#fbf6ea', sand2: '#f3e9d2', gold: '#f0b93f', pink: '#e02a86', muted: '#5d6f66' };
export const FONT = 'Cairo, sans-serif';
export const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const Arabic = React.createContext(false);
export const useAr = () => React.useContext(Arabic);
export type Tap = { t: number; x?: number; y?: number; sound?: string };

export const usePop = (delay = 0, damping = 13) => {
  const f = useCurrentFrame(), { fps } = useVideoConfig();
  return spring({ frame: f - delay, fps, config: { damping, stiffness: 130, mass: 0.7 } });
};
export const Pop: React.FC<{ d?: number; y?: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ d = 0, y = 50, style, children }) => {
  const s = usePop(d);
  return <div style={{ ...style, opacity: Math.min(1, s * 1.4), transform: `translateY(${(1 - s) * y}px)` }}>{children}</div>;
};
export const Plant: React.FC<{ id: string; size: number; d?: number; sway?: number; style?: React.CSSProperties }> = ({ id, size, d = 0, sway = 3, style }) => {
  const f = useCurrentFrame(), s = usePop(d, 10);
  return <div style={{ width: size, height: size, transformOrigin: '50% 95%', transform: `scale(${s}) rotate(${Math.sin((f + d * 9) / 24) * sway}deg)`, ...style }}
    dangerouslySetInnerHTML={{ __html: (art as Record<string, string>)[id].replace('<svg', '<svg width="100%" height="100%"') }} />;
};
export const Qr: React.FC<{ size: number }> = ({ size }) => <div style={{ width: size, height: size, borderRadius: size * 0.08, overflow: 'hidden', background: '#fff', padding: size * 0.03, boxSizing: 'border-box' }} dangerouslySetInnerHTML={{ __html: art.qr }} />;

export const Phone: React.FC<{ h: number; style?: React.CSSProperties; children: React.ReactNode }> = ({ h, style, children }) => {
  const w = h * 780 / 1688, b = h * 0.014;
  return <div style={{ width: w + b * 2, height: h + b * 2, padding: b, boxSizing: 'border-box', borderRadius: h * 0.062, background: '#10201a', boxShadow: `0 ${h * .03}px ${h * .08}px rgba(6,30,22,.42), inset 0 0 0 ${h * .002}px #4b6a5d`, ...style }}>
    <div style={{ position: 'relative', width: w, height: h, borderRadius: h * 0.05, overflow: 'hidden', background: C.deep }}>{children}</div>
  </div>;
};
export const Clip: React.FC<{ id: string; taps?: Tap[]; from?: number; rate?: number }> = ({ id, taps = [], from = 0, rate = 1 }) => {
  const ar = useAr(), f = useCurrentFrame(), { fps } = useVideoConfig(), now = from + (f / fps) * rate;
  return <AbsoluteFill>
    <OffthreadVideo src={staticFile(`clips/${ar ? 'ar/' : ''}${id}.mp4`)} trimBefore={Math.round(from * fps)} playbackRate={rate} muted style={{ width: '100%', height: '100%' }} />
    {taps.map((t, i) => {
      if (t.x == null) return null; const a = now - t.t; if (a < -0.35 || a > 0.7) return null;
      const press = interpolate(a, [-0.35, 0, 0.15], [1.7, 0.8, 1], clamp), o = interpolate(a, [-0.35, -0.1, 0.3, 0.7], [0, 1, 1, 0], clamp);
      return <React.Fragment key={i}>
        <div style={{ position: 'absolute', left: `${t.x * 100}%`, top: `${t.y! * 100}%`, width: 54, height: 54, margin: -27, borderRadius: 99, background: 'rgba(255,255,255,.55)', border: `4px solid ${C.gold}`, boxSizing: 'border-box', transform: `scale(${press})`, opacity: o, boxShadow: '0 4px 18px rgba(0,0,0,.35)' }} />
        {a > 0 && <div style={{ position: 'absolute', left: `${t.x * 100}%`, top: `${t.y! * 100}%`, width: 54, height: 54, margin: -27, borderRadius: 99, border: `4px solid ${C.gold}`, boxSizing: 'border-box', transform: `scale(${1 + a * 3.4})`, opacity: 1 - a / 0.7 }} />}
      </React.Fragment>;
    })}
  </AbsoluteFill>;
};
export const TapSounds: React.FC<{ taps: Tap[]; from?: number; rate?: number; vol?: number }> = ({ taps, from = 0, rate = 1, vol = 0.35 }) => {
  const { fps } = useVideoConfig();
  return <>{taps.filter(t => t.t >= from).map((t, i) => <Sequence key={i} from={Math.round((t.t - from) / rate * fps)} layout="none"><Audio src={staticFile(`audio/${t.sound ?? 'tap'}.wav`)} volume={vol} /></Sequence>)}</>;
};
export const Fx: React.FC<{ id: string; at?: number; vol?: number }> = ({ id, at = 0, vol = 0.4 }) => <Sequence from={at} layout="none"><Audio src={staticFile(`audio/${id}.wav`)} volume={vol} /></Sequence>;
export const Photo: React.FC<{ id: string; zoom?: [number, number]; pos?: string; len: number; style?: React.CSSProperties }> = ({ id, zoom = [1.05, 1.2], pos = '50% 50%', len, style }) => {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ overflow: 'hidden', ...style }}><Img src={staticFile(`plants/${id}.jpg`)} style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: pos, transform: `scale(${interpolate(f, [0, len], zoom, { easing: Easing.out(Easing.quad) })})` }} /></AbsoluteFill>;
};
export const Petals: React.FC<{ n?: number; colors?: string[]; w: number; h: number; speed?: number }> = ({ n = 26, colors = [C.gold, C.pink, C.leaf, '#fff'], w, h, speed = 1 }) => {
  const f = useCurrentFrame();
  return <AbsoluteFill>{Array.from({ length: n }, (_, i) => {
    const r = (k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
    const y = ((r(1) * h + f * (2 + r(2) * 3) * speed) % (h + 80)) - 40, x = r(3) * w + Math.sin((f + i * 20) / 28) * 40, s = 12 + r(4) * 16;
    return <div key={i} style={{ position: 'absolute', left: x, top: y, width: s, height: s * 1.7, borderRadius: '80% 0 80% 0', background: colors[i % colors.length], opacity: 0.75, transform: `rotate(${f * (1 + r(5) * 3) + i * 40}deg) scaleX(${Math.cos(f / 12 + i)})` }} />;
  })}</AbsoluteFill>;
};
