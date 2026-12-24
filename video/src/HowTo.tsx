import React from 'react';
import { AbsoluteFill, Audio, Sequence, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import script from './script.json'; import voice from './voice.json'; import clips from './clips-howto.json'; import voiceAr from './voice-ar.json'; import clipsAr from './clips-howto-ar.json';
import { Arabic, C, Clip, FONT, Fx, Petals, Phone, Photo, Plant, Pop, Qr, Tap, TapSounds, clamp, useAr, usePop } from './shared';
const FPS = 30;
type S = { id: string; step?: number; title?: string; titleAr?: string; points?: string[]; pointsAr?: string[]; say: string; en: string; ar: string };
type Cut = S & { from: number; len: number };
const plan = (V: Record<string, number>, K: Record<string, { secs: number; taps: Tap[] }>) => {
  let acc = 0; const scenes: Cut[] = (script.howto as S[]).map(s => { const len = Math.round((K[s.id]?.secs ?? V[s.id] + (s.id === 'outro' ? 4.5 : 1.4)) * FPS), r = { ...s, from: acc, len }; acc += len; return r; });
  return { V, K, scenes, frames: acc };
};
const EN = plan(voice, clips as any), AR = plan(voiceAr, clipsAr as any), usePlan = () => useAr() ? AR : EN;
export const HOWTO_FRAMES = EN.frames, HOWTO_AR_FRAMES = AR.frames;
const URL = 'rawdah-quest.vercel.app';
const STEPS = 9;

const Bg: React.FC = () => { const f = useCurrentFrame(); return <AbsoluteFill style={{ background: `radial-gradient(1200px 800px at ${72 + Math.sin(f / 200) * 4}% 45%, #d9f0df, ${C.sand} 62%, ${C.sand2})` }}>
  <div style={{ position: 'absolute', bottom: -40, left: -30, opacity: .16 }}><Plant id="date_palm" size={420} /></div>
  <div style={{ position: 'absolute', bottom: -30, right: -20, opacity: .22 }}><Plant id="bougainvillea" size={300} d={6} /></div>
</AbsoluteFill>; };

const Panel: React.FC<{ s: S; len: number }> = ({ s, len }) => {
  const ar = useAr(), { V } = usePlan(), f = useCurrentFrame(), out = interpolate(f, [len - 9, len], [1, 0], clamp), pts = (ar ? s.pointsAr : s.points) ?? [], span = Math.min(V[s.id], len / FPS - 1) * FPS;
  return <div lang={ar ? 'ar' : 'en'} dir={ar ? 'rtl' : 'ltr'} style={{ position: 'absolute', [ar ? 'right' : 'left']: 120, top: 104, width: 1080, bottom: 60, opacity: out, fontFamily: FONT, color: C.deep }}>
    <Pop style={{ display: 'flex', alignItems: 'center', gap: 28 }}>
      <div style={{ minWidth: 104, height: 104, padding: '0 26px', boxSizing: 'border-box', borderRadius: 34, background: C.pink, color: '#fff', display: 'grid', placeItems: 'center', fontSize: s.step ? 66 : 34, fontWeight: 900, lineHeight: 1 }}>{s.step ?? (s.id === 'rule' ? (ar ? 'لعب عادل' : 'Fair play') : (ar ? 'معلومة مفيدة' : 'Good to know'))}</div>
      {s.step && <div style={{ fontSize: 34, fontWeight: 700, color: C.muted }}>{ar ? `الخطوة ${s.step} من ${STEPS}` : `Step ${s.step} of ${STEPS}`}</div>}
    </Pop>
    <Pop d={5}><div style={{ fontSize: 88, fontWeight: 900, lineHeight: ar ? 1.4 : 1.14, marginTop: 18, letterSpacing: ar ? 0 : -1 }}>{ar ? s.titleAr : s.title}</div></Pop>
    {!ar && <Pop d={9}><div lang="ar" dir="rtl" style={{ fontSize: 50, fontWeight: 700, color: '#1f7a54', textAlign: 'left', lineHeight: 1.4 }}>{s.titleAr}</div></Pop>}
    <div style={{ marginTop: 26, display: 'grid', gap: 18 }}>{pts.map((p, i) => <Pop key={i} d={Math.round(14 + i * span * .8 / pts.length)} y={24} style={{ display: 'flex', gap: 22, alignItems: 'center', fontSize: ar ? 50 : 46, fontWeight: 600, lineHeight: ar ? 1.5 : 1.25 }}>
      <span style={{ width: 20, height: 34, flex: 'none', borderRadius: '80% 0 80% 0', background: C.leaf, transform: 'rotate(20deg)' }} /><span>{p}</span></Pop>)}</div>
  </div>;
};
const Caption: React.FC<{ s: S; len: number; wide?: boolean }> = ({ s, len, wide }) => {
  const ar = useAr(), f = useCurrentFrame(), o = interpolate(f, [4, 14, len - 8, len], [0, 1, 1, 0], clamp);
  return <div style={{ position: 'absolute', [ar ? 'right' : 'left']: 120, width: wide ? 1680 : 1080, bottom: 58, opacity: o, display: 'grid', justifyItems: wide ? 'center' : ar ? 'end' : 'start' }}>
    <div lang="ar" dir="rtl" style={{ background: C.deep, color: '#fff', borderRadius: 24, padding: '14px 32px 18px', fontFamily: FONT, fontSize: 36, fontWeight: 600, lineHeight: 1.5, textAlign: wide ? 'center' : 'right' }}>{s.ar}</div></div>;
};

const Rule: React.FC<{ len: number }> = ({ len }) => {
  const ar = useAr(), f = useCurrentFrame(), { fps } = useVideoConfig(), out = interpolate(f, [len - 9, len], [1, 0], clamp);
  const ring = usePop(18), R = 250 * ring, at = ar ? [130, 250, 345] : [105, 215, 300];
  const Item: React.FC<{ id: string; x: number; y: number; d: number; ok: boolean; text: string }> = ({ id, x, y, d, ok, text }) => {
    const s = spring({ frame: f - d, fps, config: { damping: 11 } }), b = spring({ frame: f - d - 16, fps, config: { damping: 12 } });
    return <div style={{ position: 'absolute', left: x - 90, top: y - 90 - (1 - s) * 160, width: 180, opacity: Math.min(1, s * 2), textAlign: 'center' }}>
      <div style={{ width: 130, height: 130, margin: '0 auto', borderRadius: 99, background: '#fff', border: `7px solid ${ok ? C.leaf : C.pink}`, boxSizing: 'border-box', padding: 12, filter: ok ? '' : 'saturate(.35)' }}><Plant id={id} size={92} sway={2} /></div>
      <div style={{ display: 'inline-block', marginTop: -10, position: 'relative', whiteSpace: 'nowrap', transform: `scale(${b})`, background: ok ? '#1f7a54' : C.pink, color: '#fff', fontFamily: FONT, fontWeight: 700, fontSize: 25, borderRadius: 99, padding: '3px 18px' }}>{ok ? '✓' : '✕'} {text}</div></div>;
  };
  return <div style={{ position: 'absolute', left: ar ? 90 : 1170, top: 90, width: 700, height: 840, opacity: out }}>
    <div style={{ position: 'absolute', left: 330 - R, top: 400 - R, width: R * 2, height: R * 2, borderRadius: '50%', background: 'rgba(63,178,127,.20)', border: `5px dashed ${C.leaf}`, boxSizing: 'border-box', transform: `rotate(${f / 5}deg)` }} />
    <div style={{ position: 'absolute', left: 330, top: 398, width: R, height: 4, background: C.deep, transformOrigin: 'left', transform: 'rotate(-58deg)' }} />
    <div style={{ position: 'absolute', left: 412, top: 228, opacity: ring, fontFamily: FONT, fontWeight: 900, fontSize: 38, color: C.deep, background: C.sand, borderRadius: 12, padding: '0 12px' }} dir="auto">{ar ? '16 مترًا' : '16 m'}</div>
    <Item id="date_palm" x={330} y={400} d={26} ok text={ar ? 'احتُسبت' : 'Counted'} />
    <Item id="date_palm" x={190} y={500} d={at[0]} ok={false} text={ar ? 'النوع نفسه' : 'Same plant'} />
    <Item id="tecoma" x={440} y={545} d={at[1]} ok text={ar ? 'نوع مختلف' : 'Another kind'} />
    <Item id="date_palm" x={ar ? 120 : 600} y={740} d={at[2]} ok text={ar ? 'أبعد من 16 مترًا' : 'Farther away'} />
  </div>;
};
const Logo: React.FC<{ size: number; light?: boolean }> = ({ size, light }) => { const ar = useAr();
  const en = <div key="en" dir="ltr" style={{ fontSize: ar ? size * .5 : size, fontWeight: ar ? 700 : 900, lineHeight: 1.1, letterSpacing: ar ? 0 : -2 }}>Rawdah Quest</div>;
  const a = <div key="ar" lang="ar" dir="rtl" style={{ fontSize: ar ? size * 1.12 : size * .62, fontWeight: ar ? 900 : 700, color: C.gold, lineHeight: 1.45 }}>رحلة الروضة</div>;
  return <div style={{ fontFamily: FONT, textAlign: 'center', color: light ? '#fff' : C.deep }}>{ar ? [a, en] : [en, a]}</div>; };
const Intro: React.FC<{ s: S; len: number }> = ({ s, len }) => {
  const ar = useAr(), f = useCurrentFrame(), o = interpolate(f, [len - 12, len], [1, 0], clamp);
  return <AbsoluteFill style={{ opacity: o }}><Photo id="date_palm_2" len={len} pos="50% 40%" /><AbsoluteFill style={{ background: 'linear-gradient(rgba(11,46,35,.45), rgba(11,46,35,.86))' }} /><Petals w={1920} h={1080} />
    <AbsoluteFill style={{ display: 'grid', placeItems: 'center', paddingBottom: 150 }}><div style={{ display: 'grid', justifyItems: 'center' }}>
      <div style={{ display: 'flex', gap: 10, marginBottom: 6 }}>{['date_palm', 'hibiscus', 'tecoma', 'oleander', 'poinciana'].map((p, i) => <Plant key={p} id={p} size={150} d={8 + i * 5} />)}</div>
      <Pop d={14}><Logo size={160} light /></Pop>
      <Pop d={34}><div style={{ marginTop: 26, fontFamily: FONT, fontSize: 46, fontWeight: 700, color: '#fff', background: C.pink, borderRadius: 99, padding: '8px 44px' }}>{ar ? 'طريقة اللعب خطوة بخطوة' : 'How to play, step by step'}</div></Pop></div></AbsoluteFill>
    <Caption s={s} len={len} wide /></AbsoluteFill>;
};
const Outro: React.FC<{ s: S; len: number }> = ({ s, len }) => {
  const ar = useAr(), { V } = usePlan(), f = useCurrentFrame(), a = interpolate(f, [0, 12], [0, 1], clamp), turn = ar ? Math.round(V.outro * .62 * FPS) : 7.2 * FPS;
  const rules = ar ? ['التزم بالممرات العامة', 'لا تقطف النباتات ولا تتلفها', 'صوّر في الحدائق المسموح بدخولها فقط'] : ['Stay on public paths', 'Never pick or damage a plant', 'Photograph only where you are welcome'];
  return <AbsoluteFill style={{ opacity: a, background: `radial-gradient(circle at 50% 35%, ${C.green}, ${C.deep})`, fontFamily: FONT, color: '#fff' }}><Petals w={1920} h={1080} n={18} />
    {f < turn ? <AbsoluteFill style={{ display: 'grid', placeItems: 'center', paddingBottom: 130 }}><div dir={ar ? 'rtl' : 'ltr'} style={{ display: 'grid', gap: 30 }}>
      <Pop><div style={{ fontSize: 78, fontWeight: 900 }}>{ar ? 'كن مستكشفًا مثاليًا' : 'Be a good explorer'}</div></Pop>
      {rules.map((r, i) => <Pop key={r} d={12 + i * 48} style={{ fontSize: 52, fontWeight: 600, display: 'flex', gap: 26, alignItems: 'center' }}><span style={{ color: C.gold, fontWeight: 900 }}>✓</span>{r}</Pop>)}</div></AbsoluteFill>
      : <Sequence from={turn}><AbsoluteFill style={{ display: 'flex', flexDirection: ar ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 110, paddingBottom: 130, boxSizing: 'border-box' }}>
        <Pop><Qr size={400} /></Pop><div><Pop d={5}><Logo size={120} light /></Pop><Pop d={12}><div style={{ marginTop: 26, fontSize: 48, fontWeight: 700, background: C.pink, borderRadius: 99, padding: '8px 44px', textAlign: 'center' }}>rawdah-quest.vercel.app</div></Pop>
          <Pop d={20}><div style={{ marginTop: 18, fontSize: 32, textAlign: 'center', opacity: .85 }}>{ar ? 'مجانًا، ودون تثبيت' : 'Free. Nothing to install.'}</div></Pop></div></AbsoluteFill></Sequence>}
    <Caption s={s} len={len} wide />
    <div style={{ position: 'absolute', bottom: 18, width: '100%', textAlign: 'center', fontSize: 20, opacity: .65 }} dir={ar ? 'rtl' : 'ltr'}>{ar ? 'اللاعبون والاكتشافات في الشاشات أمثلة للعرض. الخريطة © مساهمو OpenStreetMap' : 'Screens show sample players and finds. Map © OpenStreetMap contributors.'}</div></AbsoluteFill>;
};
const Phones: React.FC = () => {
  const ar = useAr(), { K, scenes } = usePlan(), f = useCurrentFrame(), { fps } = useVideoConfig(), at = (id: string) => scenes.find(s => s.id === id)!.from;
  const go = (from: number) => spring({ frame: f - from, fps, config: { damping: 18, stiffness: 90 } });
  const y = 1200 * (1 - go(at('join')) + go(at('rule') - 8) - go(at('confirm')) + go(at('outro') - 10));
  return <div style={{ position: 'absolute', left: ar ? 160 : 1300, top: 54, transform: `translateY(${y}px)` }}><Phone h={945}>{scenes.filter(s => K[s.id]).map(s => <Sequence key={s.id} from={s.from} durationInFrames={s.len + (s.id === 'reward' || s.id === 'lang' ? 25 : 0)} premountFor={30}><Clip id={s.id} taps={K[s.id].taps} /></Sequence>)}</Phone></div>;
};
const Progress: React.FC = () => { const ar = useAr(), { scenes } = usePlan(), f = useCurrentFrame(), a = scenes[1].from, b = scenes[scenes.length - 1].from; if (f < a || f > b) return null;
  return <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 12, background: 'rgba(11,46,35,.12)' }}><div style={{ height: '100%', marginLeft: ar ? 'auto' : 0, width: `${(f - a) / (b - a) * 100}%`, background: C.leaf }} /></div>; };
const Film: React.FC = () => { const ar = useAr(), { K, scenes, frames: N } = usePlan(); return <AbsoluteFill><Bg /><Phones /><Progress />
  {scenes.map(s => <Sequence key={s.id} from={s.from} durationInFrames={s.len}>
    {s.id === 'intro' ? <Intro s={s} len={s.len} /> : s.id === 'outro' ? <Outro s={s} len={s.len} /> : <><Panel s={s} len={s.len} /><Caption s={s} len={s.len} />{s.id === 'rule' && <Rule len={s.len} />}</>}
    <Sequence from={s.id === 'intro' ? 14 : 8} layout="none"><Audio src={staticFile(`voice/${ar ? 'ar/' : ''}${s.id}.wav`)} /></Sequence>
    {s.title && <Fx id="whoosh" vol={.22} />}{K[s.id] && <TapSounds taps={K[s.id].taps} />}
  </Sequence>)}
  <Audio src={staticFile(ar ? 'audio/howto-ar.wav' : 'audio/howto.wav')} volume={f => interpolate(f, [0, 20, 60, N - 110, N - 80, N - 45, N], [0, .42, .13, .13, .4, .4, 0], clamp)} />
</AbsoluteFill>; };
export const HowTo: React.FC<{ ar?: boolean }> = ({ ar = false }) => <Arabic.Provider value={ar}><Film /></Arabic.Provider>;
