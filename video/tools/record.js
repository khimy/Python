// Records the real app, one clip per scene, paced to the narration.
// usage: node record.js <port> <howto|ad> <frames folder> [ar]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [port, which, tmp, lang = 'en'] = process.argv.slice(2), ar = lang === 'ar', URL = `http://127.0.0.1:${port}/`, ROOT = path.join(__dirname, '..');
const en = JSON.parse(fs.readFileSync(ROOT + '/src/voice.json')), voice = ar ? JSON.parse(fs.readFileSync(ROOT + '/src/voice-ar.json')) : en, sleep = ms => new Promise(r => setTimeout(r, ms));
const START = { latitude: 24.6652, longitude: 46.7378 };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 780, height: 1688 }, isMobile: true, hasTouch: true, geolocation: { ...START, accuracy: 4 }, permissions: ['geolocation'], locale: ar ? 'ar-SA' : 'en-US' });
  await ctx.route(u => u.pathname === '/', async r => { const res = await r.fetch(); r.fulfill({ response: res, body: (await res.text()).replace('width=device-width, initial-scale=1', 'width=390') }); });
  const p = await ctx.newPage(); p.setDefaultTimeout(9000); p.on('pageerror', e => console.log('PAGEERROR', e.message));
  await p.goto(URL); await sleep(1500);
  const cdp = await ctx.newCDPSession(p); let frames = [], n = 0, taps = [], t0 = 0; const log = {};
  cdp.on('Page.screencastFrame', ev => {
    const f = `${tmp}/${String(n++).padStart(6, '0')}.jpg`; fs.writeFileSync(f, Buffer.from(ev.data, 'base64')); frames.push({ f, t: Date.now() });
    cdp.send('Page.screencastFrameAck', { sessionId: ev.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 93, maxWidth: 780, maxHeight: 1688 });
  let pace = 1;   // cues are timed to the English voice and stretched to fit the Arabic one
  const at = async s => { s *= pace; const d = t0 + s * 1000 - Date.now(); if (d > 0) await sleep(d); };
  const tap = async (sel, o) => {
    const box = await p.locator(sel).first().boundingBox();
    if (box) taps.push({ t: (Date.now() - t0) / 1000 + 0.05, x: (o ? box.x + o.x : box.x + box.width / 2) / 390, y: (o ? box.y + o.y : box.y + box.height / 2) / 844 });
    await sleep(120); await p.locator(sel).first().click(o ? { position: o } : {});
  };
  const mark = name => taps.push({ t: (Date.now() - t0) / 1000, sound: name });
  const scroll = (sel, top) => p.$eval(sel, (e, top) => e.scrollTo({ top, behavior: 'smooth' }), top);
  const photo = async f => { const wait = p.waitForEvent('filechooser'); await tap('#photo-slot'); await (await wait).setFiles(`${ROOT}/public/plants/${f}.jpg`); mark('shutter'); };
  const scene = async (id, secs, run) => {
    const last = frames[frames.length - 1]; pace = en[id] ? voice[id] / en[id] : 1; t0 = Date.now(); taps = []; const from = frames.length; await run(); pace = 1; await at(secs);
    const end = Date.now(), list = [...(last ? [{ f: last.f, t: t0 }] : []), ...frames.slice(from)];
    let txt = 'ffconcat version 1.0\n'; list.forEach((x, i) => { txt += `file '${x.f}'\nduration ${(Math.max(1, (list[i + 1]?.t ?? end) - x.t) / 1000).toFixed(3)}\n`; });
    fs.writeFileSync(`${tmp}/${id}.txt`, txt + `file '${list[list.length - 1].f}'\n`); log[id] = { secs: (end - t0) / 1000, taps }; console.log(id, log[id].secs, 'narration', voice[id] ?? '', 'frames', list.length);
  };
  const need = id => voice[id] + 1.1;
  const join = async (name, type) => { await tap('#name-input'); await p.keyboard.type(name, { delay: type }); await sleep(500); await tap('#avatars button:nth-child(4)'); await sleep(500); };
  const walk = async (to, steps, ms) => { for (let i = 1; i <= steps; i++) { await ctx.setGeolocation({ latitude: START.latitude + (to.lat - START.latitude) * i / steps, longitude: START.longitude + (to.lng - START.longitude) * i / steps, accuracy: 4 }); await sleep(ms); } };
  const all = await (await fetch(URL + 'api/findings')).json(), target = all.filter(f => f.player === (ar ? 'نورة' : 'Noura') && f.photo)[0];

  if (which === 'howto') {
    await scene('join', need('join'), async () => { await at(5.2); await join(ar ? 'سارة' : 'Sara', 170); await at(9.4); await tap('#btn-start'); mark('chime'); });
    await scene('map', need('map'), async () => { await at(2); await walk({ lat: START.latitude + 0.00012, lng: START.longitude + 0.0001 }, 10, 260); await at(8.2); await p.$eval('#radar', e => e.scrollBy({ left: 260, behavior: 'smooth' })); await at(10.4); await p.$eval('#radar', e => e.scrollTo({ left: 0, behavior: 'smooth' })); });
    await scene('photo', need('photo'), async () => { await at(3); await tap('#fab'); await at(5.6); await photo('tecoma_c'); });
    await scene('recognise', need('recognise'), async () => { await p.waitForSelector('.guess'); await at(4.5); await scroll('#sheet-body', 330); });
    await scene('log', need('log'), async () => { await at(0.8); await scroll('#sheet-body', 2000); await at(8); await tap('#cap-submit'); await p.waitForSelector('#cel-go'); mark('reward'); });
    await scene('reward', need('reward'), async () => { await at(12.6); await tap('#cel-go'); });
    await scene('confirm', need('confirm') + 5, async () => {
      await at(1.2); await walk({ lat: START.latitude + (target.lat - START.latitude) * .84, lng: START.longitude + (target.lng - START.longitude) * .84 }, 14, 150);
      await at(4.4); await tap(`.radar-item[data-id="${target.id}"]`); await at(7.2); await tap('#do-confirm'); await at(8.8); await photo('oleander_1'); await at(10.6); await scroll('#sheet-body', 2000); await at(11.4); await tap('#cap-submit'); await p.waitForSelector('#cel-go'); mark('reward'); });
    await tap('#cel-go'); await sleep(900);
    await scene('book', need('book'), async () => { await at(.7); await tap('[data-view=collection]'); await at(3.2); await scroll('#view-collection', 700); await at(5); await scroll('#view-collection', 0); await at(6.6); await tap('.tile[data-id="tecoma"]'); await at(8.8); await scroll('#sheet-body', 260); });
    await p.click('#scrim', { position: { x: 195, y: 30 } }); await sleep(500);
    await scene('ranks', need('ranks'), async () => { await at(.8); await tap('[data-view=ranks]'); await at(4); await tap('[data-period=all]'); await at(6.6); await tap('[data-view=profile]'); await at(8.6); await scroll('#view-profile', 230); });
    await scene('lang', need('lang'), async () => { await at(1.6); await scroll('#view-profile', 5000); await at(4.6); await tap('#btn-lang'); await at(6.6); await tap('[data-view=map]'); await at(8.6); await tap('[data-view=collection]'); });
  } else {
    await join(ar ? 'سارة' : 'Sara', 30); await p.click('#btn-start'); await sleep(3500);
    await scene('ad_map', 4, async () => { await walk({ lat: START.latitude + .0003, lng: START.longitude + .0002 }, 14, 200); });
    await scene('ad_snap', 6.5, async () => { await at(.3); await tap('#fab'); await at(1.2); await photo('date_palm_2'); await p.waitForSelector('.guess'); mark('chime'); });
    await scroll('#sheet-body', 2000); await sleep(700);
    await scene('ad_reward', 9, async () => { await at(.2); await tap('#cap-submit'); await p.waitForSelector('#cel-go'); mark('reward'); });
    await p.click('#cel-go'); await sleep(900);
    await scene('ad_ranks', 4.5, async () => { await at(.2); await tap('[data-view=ranks]'); });
    await scene('ad_book', 3.5, async () => { await at(.2); await tap('[data-view=collection]'); });
  }
  await b.close();
  for (const id of Object.keys(log)) execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-safe', '0', '-f', 'concat', '-i', `${tmp}/${id}.txt`, '-vf', 'fps=30,scale=780:1688,tpad=stop_mode=clone:stop_duration=1', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-g', '15', '-pix_fmt', 'yuv420p', `${ROOT}/public/clips/${ar ? 'ar/' : ''}${id}.mp4`]);
  fs.writeFileSync(`${ROOT}/src/clips-${which}${ar ? '-ar' : ''}.json`, JSON.stringify(log, null, 1));
})().catch(e => { console.log(String(e).slice(0, 700)); process.exit(1); });
