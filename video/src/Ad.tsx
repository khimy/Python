import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import clips from './clips-ad.json'; import clipsAr from './clips-ad-ar.json'; import voice from './voice.json'; import voiceAr from './voice-ar.json';
import { Arabic, C, Clip, FONT, Fx, Petals, Phone, Photo, Plant, Pop, Qr, Tap, TapSounds, clamp, useAr, usePop } from './shared';
type Clips = Record<string, { secs: number; taps: Tap[] }>;
const useK = () => (useAr() ? clipsAr : clips) as Clips, BEAT = 30 * 60 / 112, b = (n: number) => Math.round(n * BEAT);
const CUTS = [0, 8, 14, 20, 32, 41, 47, 63].map(b), part = (i: number) => ({ from: CUTS[i], durationInFrames: CUTS[i + 1] - CUTS[i] }), len = (i: number) => CUTS[i + 1] - CUTS[i];
export const AD_FRAMES = CUTS[CUTS.length - 1];
const text: React.CSSProperties = { fontFamily: FONT, fontWeight: 900, color: '#fff', textAlign: 'center', lineHeight: 1.08, letterSpacing: -2 };
const Ar: React.FC<{ children: React.ReactNode; size?: number; color?: string; d?: number }> = ({ children, size = 66, color = C.gold, d = 8 }) => <Pop d={d}><div lang="ar" dir="rtl" style={{ fontFamily: FONT, fontWeight: 700, fontSize: size, color, textAlign: 'center', lineHeight: 1.45 }}>{children}</div></Pop>;
const Pin: React.FC<{ id: string; x: number; y: number; d: number }> = ({ id, x, y, d }) => { const s = usePop(d, 9); return <div style={{ position: 'absolute', left: x, top: y - (1 - s) * 420, opacity: Math.min(1, s * 3), width: 150, height: 150, borderRadius: '50% 50% 50% 6%', transform: 'rotate(-45deg)', background: '#fff', boxShadow: `0 0 0 9px ${C.leaf}, 0 30px 40px rgba(0,0,0,.4)` }}><div style={{ transform: 'rotate(45deg)', padding: 20 }}><Plant id={id} size={110} d={d} /></div></div>; };
const Shade: React.FC<{ o?: number }> = ({ o = .6 }) => <AbsoluteFill style={{ background: `linear-gradient(rgba(8,36,27,${o}), rgba(8,36,27,.05) 45%, rgba(8,36,27,${o + .2}))` }} />;

// The headline: Arabic first in the Arabic cut, English with Arabic under it otherwise. Arabic letters join, so never tighten their spacing.
const Head: React.FC<{ en: string; ar: string; size: number; arSize: number; d?: number; color?: string; arColor?: string }> = ({ en, ar, size, arSize, d = 5, color = '#fff', arColor = '#fff' }) => useAr()
  ? <Pop><div lang="ar" dir="rtl" style={{ ...text, letterSpacing: 0, lineHeight: 1.35, fontSize: ar.length > 17 ? size * .62 : size, whiteSpace: 'nowrap', color }}>{ar}</div></Pop>
  : <><Pop><div style={{ ...text, fontSize: size, color }}>{en}</div></Pop><Ar d={d} size={arSize} color={arColor}>{ar}</Ar></>;
const Hook: React.FC = () => { const ar = useAr(), words = ar ? ['هناك', 'كنز', 'مخبأ', 'في', 'حدائق', 'حيّك'] : ['There’s', 'a', 'treasure', 'hunt', 'hiding', 'in', 'your', 'neighbourhood'], gold = ['treasure', 'hunt', 'كنز', 'مخبأ'];
  return <AbsoluteFill><Photo id="date_palm_2" len={len(0)} zoom={[1, 1.22]} pos="50% 30%" /><Shade o={.72} />
    <Pin id="hibiscus" x={130} y={860} d={b(3)} /><Pin id="tecoma" x={760} y={960} d={b(4)} /><Pin id="oleander" x={440} y={1130} d={b(5)} />
    <div dir={ar ? 'rtl' : 'ltr'} style={{ ...text, ...(ar && { letterSpacing: 0, lineHeight: 1.35 }), position: 'absolute', top: 260, left: 70, right: 70, fontSize: ar ? 150 : 116, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 28px' }}>{words.map((w, i) => <Pop key={i} d={4 + i * 6}><span style={{ color: gold.includes(w) ? C.gold : '#fff' }}>{w}</span></Pop>)}</div>
    {!ar && <div style={{ position: 'absolute', bottom: 300, left: 60, right: 60 }}><Ar d={b(3)} size={74} color="#fff">كنز مخبأ في حدائق حيّك</Ar></div>}</AbsoluteFill>; };
const Flash: React.FC<{ id: string; en: string; ar: string; n: number; pos?: string }> = ({ id, en, ar, n, pos }) => { const isAr = useAr(), f = useCurrentFrame(), s = interpolate(f, [0, 5], [1.25, 1], clamp);
  return <AbsoluteFill><Photo id={id} len={n} zoom={[1.08, 1.18]} pos={pos} style={{ transform: `scale(${s})` }} /><Shade o={.35} />
    <div style={{ position: 'absolute', bottom: 420, width: '100%' }}><div dir="auto" style={{ ...text, ...(isAr && { letterSpacing: 0, lineHeight: 1.4 }), fontSize: isAr ? 200 : 158, transform: `scale(${interpolate(f, [0, 5], [.8, 1], clamp)})` }}>{isAr ? ar : en}</div>{!isAr && <Ar d={2} size={92}>{ar}</Ar>}</div>
    <AbsoluteFill style={{ background: '#fff', opacity: interpolate(f, [0, 5], [.75, 0], clamp) }} /></AbsoluteFill>; };
const Rays: React.FC<{ y?: string }> = ({ y = '45%' }) => { const f = useCurrentFrame(); return <AbsoluteFill style={{ overflow: 'hidden' }}><div style={{ position: 'absolute', left: '50%', top: y, width: 3000, height: 3000, margin: -1500, transform: `rotate(${f / 3}deg)`, background: 'repeating-conic-gradient(rgba(255,255,255,.075) 0 9deg, transparent 9deg 18deg)' }} /></AbsoluteFill>; };
const green = `radial-gradient(circle at 50% 42%, #1f7a54, ${C.green} 40%, ${C.deep})`;
const Reveal: React.FC = () => { const ar = useAr(), s = usePop(0, 9), ring = ['date_palm', 'hibiscus', 'tecoma', 'poinciana', 'oleander', 'bougainvillea', 'desert_rose', 'aloe'].filter(Boolean);
  return <AbsoluteFill style={{ background: green }}><Rays /><Petals w={1080} h={1920} n={40} speed={2} />
    {ring.map((p, i) => { const a = i / ring.length * Math.PI * 2 - Math.PI / 2; return <div key={p} style={{ position: 'absolute', left: 540 + Math.cos(a) * 390 - 115, top: 890 + Math.sin(a) * 610 - 115 }}><Plant id={p} size={230} d={3 + i * 2} /></div>; })}
    <div style={{ position: 'absolute', top: 690, width: '100%', transform: `scale(${s})` }}>{ar ? <><div lang="ar" dir="rtl" style={{ ...text, letterSpacing: 0, lineHeight: 1.25, fontSize: 200 }}>رحلة<br />الروضة</div><Pop d={10}><div style={{ ...text, letterSpacing: 0, fontSize: 80, fontWeight: 700, color: C.gold }}>Rawdah Quest</div></Pop></> : <><div style={{ ...text, fontSize: 172 }}>Rawdah<br />Quest</div><Ar d={10} size={100}>رحلة الروضة</Ar></>}</div></AbsoluteFill>; };
const Shot: React.FC<{ clip: string; at: number; rate: number; big: string; ar: string; bg: string; second?: [number, string, string]; tilt?: number; children?: React.ReactNode }> = ({ clip, at, rate, big, ar, bg, second, tilt = -3, children }) => {
  const K = useK(), f = useCurrentFrame(), s = usePop(0, 15), late = second && f >= second[0];
  return <AbsoluteFill style={{ background: bg }}><Rays y="65%" />{children}
    <div style={{ position: 'absolute', top: 150, width: '100%' }}><Sequence key={late ? 1 : 0} from={late ? second![0] : 0} layout="none"><Head en={late ? second![1] : big} ar={late ? second![2] : ar} size={150} arSize={76} /></Sequence></div>
    <div style={{ position: 'absolute', left: 540 - 313, top: 500, transform: `translateY(${(1 - s) * 1300}px) rotate(${tilt * (1 - f / 400)}deg) scale(${1 + f / 3500})` }}><Phone h={1290}><Clip id={clip} from={at} rate={rate} taps={K[clip].taps} /></Phone></div>
    <TapSounds taps={K[clip].taps} from={at} rate={rate} vol={.5} /><Fx id="whoosh" vol={.4} /></AbsoluteFill>; };
const Cta: React.FC = () => { const ar = useAr(), f = useCurrentFrame(), beat = 1 + .025 * Math.max(0, Math.cos(f / BEAT * Math.PI * 2));
  return <AbsoluteFill style={{ background: green }}><Rays y="35%" /><Petals w={1080} h={1920} n={34} /><Fx id="reward" vol={.45} />
    <div style={{ position: 'absolute', bottom: -30, left: -60 }}><Plant id="date_palm" size={430} d={6} /></div><div style={{ position: 'absolute', bottom: -30, right: -50 }}><Plant id="bougainvillea" size={360} d={9} /></div>
    <div style={{ position: 'absolute', top: 190, width: '100%', display: 'grid', justifyItems: 'center' }}>
      <div style={{ transform: `scale(${beat})` }}><Head en="NOW OPEN" ar="افتتحنا الآن!" size={176} arSize={96} d={4} color={C.gold} /></div>
      <Pop d={12} style={{ marginTop: 34 }}><Qr size={470} /></Pop>
      <Pop d={18} style={{ marginTop: 44 }}><div style={{ fontFamily: FONT, fontWeight: 900, fontSize: 62, color: '#fff', background: C.pink, borderRadius: 99, padding: '14px 52px', transform: `scale(${beat})` }}>rawdah-quest.vercel.app</div></Pop>
      {!ar && <Pop d={26} style={{ marginTop: 34 }}><div style={{ ...text, fontSize: 56, letterSpacing: 0, fontWeight: 700 }}>Free to play. Nothing to install.</div></Pop>}<Ar d={30} size={ar ? 72 : 54} color={ar ? '#fff' : C.gold}>العب مجانًا، ودون تثبيت</Ar></div>
    <div style={{ position: 'absolute', bottom: 22, width: '100%', textAlign: 'center', fontFamily: FONT, fontSize: 22, color: '#fff', opacity: .75 }} dir={ar ? 'rtl' : 'ltr'}>{ar ? 'اللاعبون في الشاشات أمثلة للعرض. الخريطة © مساهمو OpenStreetMap' : 'Sample players shown. Map © OpenStreetMap contributors.'}</div></AbsoluteFill>; };
const Say: React.FC<{ id: string; at?: number }> = ({ id, at = 4 }) => { const ar = useAr(); return <Sequence from={at} layout="none"><Audio src={staticFile(`voice/${ar ? 'ar/' : ''}${id}.wav`)} /></Sequence>; };
const Film: React.FC = () => { const V = (useAr() ? voiceAr : voice) as Record<string, number>; return <AbsoluteFill style={{ background: C.deep }}>
  <Sequence {...part(0)}><Hook /><Say id="a1" at={8} /><Fx id="tap" at={b(3)} /><Fx id="tap" at={b(4)} /><Fx id="tap" at={b(5)} /></Sequence>
  <Sequence {...part(1)}><Say id="a2" at={2} />{[['palm_close', 'Every palm.', 'كل نخلة'], ['hibiscus_2', 'Every flower.', 'كل زهرة'], ['poinciana_1', 'Every tree.', 'كل شجرة']].map(([id, en, ar], i) => <Sequence key={id} from={b(i * 2)} durationInFrames={b(i * 2 + 2) - b(i * 2)}><Flash id={id} en={en} ar={ar} n={b(2)} /><Fx id="whoosh" vol={.5} /></Sequence>)}</Sequence>
  <Sequence {...part(2)}><Reveal /><Say id="a3" at={6} /><Fx id="chime" vol={.5} /></Sequence>
  <Sequence {...part(3)}><Shot clip="ad_snap" at={.1} rate={1.05} big="Snap it." ar="صوّرها" second={[b(8), 'Know it.', 'واعرف اسمها']} bg={`linear-gradient(#e02a86, #8d1457)`} /><Say id="a4" /></Sequence>
  <Sequence {...part(4)}><Shot clip="ad_reward" at={.2} rate={1.15} big="Score it." ar="اجمع النقاط والأوسمة" bg={green} tilt={3} /><Say id="a5" at={b(2)} /></Sequence>
  <Sequence {...part(5)}><Shot clip="ad_ranks" at={.15} rate={1.1} big="Top it." ar="وتصدّر الترتيب" bg="linear-gradient(#f0b93f, #b8650f)" /><Say id="a6" at={b(1)} /></Sequence>
  <Sequence {...part(6)}><Cta /><Say id="a7" at={10} /></Sequence>
  <Audio src={staticFile('audio/ad.wav')} volume={f => { const talk = [8, 2, 6, 4, b(2), b(1), 10].some((x, p) => f >= CUTS[p] + x && f <= CUTS[p] + x + V[`a${p + 1}`] * 30 + 4); return (talk ? .26 : .5) * interpolate(f, [AD_FRAMES - 45, AD_FRAMES], [1, 0], clamp); }} />
</AbsoluteFill>; };
export const Ad: React.FC<{ ar?: boolean }> = ({ ar = false }) => <Arabic.Provider value={ar}><Film /></Arabic.Provider>;
