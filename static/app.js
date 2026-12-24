/* Rawdah Quest: client */
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => Number(n).toLocaleString('en');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ------------------------------------------------------------ i18n
  const T = {
    en: {
      app_name: 'Rawdah Quest', tagline: 'Explore your neighbourhood gardens. Find, photograph and map the plants, flowers and trees of Saudi Arabia.',
      your_name: 'Your explorer name', pick_avatar: 'Pick an avatar', start: 'Start exploring', other_lang: 'العربية',
      tab_map: 'Map', tab_collection: 'Plants', tab_ranks: 'Ranks', tab_profile: 'Me',
      collection: 'Plant book', col_sub: '{n} of {total} species discovered', all: 'All',
      type_tree: 'Trees', type_shrub: 'Shrubs', type_flower: 'Flowers', type_herb: 'Herbs & grasses', type_succulent: 'Succulents',
      ranks: 'Top explorers', ranks_sub: '{n} explorers · {pts} points earned', week: 'Last 7 days', all_time: 'All time',
      ranks_empty: 'No one is on the board yet. Log the first plant and take the top spot.',
      finds_species: '{f} found · {s} species', lvl: 'Lv {n}',
      badges: 'Badges', community: 'Community garden count', how_title: 'How to play', settings: 'Settings',
      language: 'Language', sound: 'Sound', on: 'On', off: 'Off', export_csv: 'Download all findings', export_geo: 'Download map data',
      respect: 'Stay on public paths, do not pick or damage plants, and only photograph gardens you are welcome in.',
      how: ['Walk around your neighbourhood parks and gardens.', 'Spot a plant, tap the pink camera button and take its photo.', 'The app recognises the plant, or you choose it yourself. Your phone records the exact GPS position.', 'Earn points, unlock new species, badges and levels.', 'Visit plants found by others and confirm them for bonus points.'],
      s_points: 'Points', s_plants: 'Plants', s_species: 'Species', s_confirm: 'Confirmed', s_players: 'Explorers',
      to_next: '{n} points to level {l}', max_level: 'Top level reached',
      gps_search: 'Searching for GPS…', gps_off: 'Location is off', gps_https: 'Location needs HTTPS', gps_acc: 'GPS ±{n} m',
      log_title: 'Log a plant', log_sub: 'Take a photo, choose the species, and we pin the exact spot.',
      log_sub_ai: 'Take a photo. We recognise the plant and pin the exact spot.',
      scan: ['Looking at the shape…', 'Reading the leaves…', 'Checking flowers and fruit…', 'Comparing species…'],
      id_title: 'We think it is', id_unsure: 'Not certain. Which one looks right?', id_seen: 'What we saw', id_check: 'Check it has these features', type_other: 'Other plants', id_other: 'Choose it myself', id_new: 'New to the book',
      id_strong: 'Strong match', id_likely: 'Likely', id_possible: 'Possible',
      id_not_a_plant: 'No plant found in this photo. Retake it, or choose the species yourself.', id_unclear: 'Could not recognise this one. Try a closer photo of a leaf or flower, or choose it yourself.',
      id_failed: 'Recognition is not available right now. Choose the species yourself.', id_limit: 'Recognition has reached its limit for today. Choose the species yourself.',
      id_privacy: 'The photo is sent to an AI service to recognise the plant.', id_by_photo: 'Recognised from the photo',
      part_growth: 'Shape', part_leaf: 'Leaves', part_flower: 'Flowers', part_fruit: 'Fruit', part_stem: 'Stem',
      st_native: 'Native to Saudi Arabia', st_cultivated: 'Planted in Saudi gardens', st_unusual: 'Unusual in Saudi Arabia',
      col_extra: '+{n} new to the book',
      confirm_title: 'Confirm this plant', confirm_sub: 'Take your own photo of it to confirm the finding.',
      step_photo: 'Photo', step_species: 'Which plant is it?', step_gps: 'Location',
      take_photo: 'Tap to take a photo', retake: 'Retake', search: 'Search plants…',
      gps_good: 'Great signal', gps_ok: 'Good enough', gps_weak: 'Weak signal. Move into the open sky.', gps_wait: 'Waiting for GPS…',
      submit_find: 'Log this plant', submit_confirm: 'Confirm (+15)', sending: 'Saving…',
      need_photo: 'Add a photo first', need_species: 'Choose the species', need_gps: 'Waiting for an accurate location',
      i_found: 'I found one', found_by: 'Found by', found_on: 'Date', location: 'Location', confirmations: 'Confirmations', distance: 'Distance',
      yours: 'This is your finding', you_confirmed: 'You confirmed this plant', walk_closer: 'Walk {d} closer to confirm',
      my_count: 'You have logged', community_count: 'Community has logged', not_yet: 'Not found yet', worth: 'Worth',
      pts: '{n} points', rarity_common: 'Common', rarity_uncommon: 'Uncommon', rarity_rare: 'Rare', rarity_legendary: 'Legendary',
      nearby: '{d} away',
      cel_new: 'New species!', cel_logged: 'Plant logged', cel_confirmed: 'Confirmed',
      k_base: 'Plant found', k_new_species: 'New species bonus', k_pioneer: 'First explorer to find it', k_precision: 'Precise location',
      k_streak: 'Daily streak', k_verify: 'Finding confirmed',
      points: 'points', level_up: 'Level up!', continue: 'Continue', share: 'Share',
      share_text: 'I found {plant} on Rawdah Quest and earned {n} points!',
      levels: ['Seed', 'Sprout', 'Seedling', 'Gardener', 'Explorer', 'Naturalist', 'Botanist', 'Oasis Keeper', 'Garden Guardian', 'Legend of the Rawdah'],
      b_first_find: 'First find', b_five_species: '5 species', b_fifteen_species: '15 species', b_all_species: 'Complete book',
      b_tree_hugger: 'Tree friend', b_flower_power: 'Flower power', b_sharp_eye: 'Sharp eye', b_streak_3: '3-day streak', b_streak_7: '7-day streak',
      b_verifier: 'Fact checker', b_rare_find: 'Rare find', b_legend: 'Legend hunter', b_collector_25: '25 plants', b_discoverer: 'Discoverer',
      demo_note: 'Demo: sample explorers are added near you, and data is cleared from time to time.',
      err_name_taken: 'That name is taken. Try another.', err_bad_name: 'Use 2 to 20 characters.', err_network: 'No connection. Try again.',
      err_gps_weak: 'GPS is not accurate enough yet. Move into the open and wait a moment.', err_photo_required: 'Please take a photo.',
      err_photo_too_large: 'That photo is too large.', err_too_fast: 'Easy! Wait a few seconds between plants.',
      err_duplicate_own: 'You already logged this plant. The same kind within {m} m counts as one.', err_duplicate_other: 'Someone already logged this plant within {m} m. Confirm it instead!', err_duplicate_photo: 'This photo was already used. Take a new one.',
      err_too_far: 'You are too far from this plant.', err_already_verified: 'You already confirmed this one.', err_own_finding: 'You cannot confirm your own finding.',
      err_server_error: 'Something went wrong. Try again.', err_unauthorized: 'Please sign in again.',
    },
    ar: {
      app_name: 'رحلة الروضة', tagline: 'استكشف حدائق حيّك، واعثر على نباتات وأزهار وأشجار السعودية وصوّرها وحدّد مواقعها.',
      your_name: 'اسم المستكشف', pick_avatar: 'اختر صورتك الرمزية', start: 'ابدأ الاستكشاف', other_lang: 'English',
      tab_map: 'الخريطة', tab_collection: 'النباتات', tab_ranks: 'الترتيب', tab_profile: 'أنا',
      collection: 'كتاب النباتات', col_sub: 'اكتشفت {n} من {total} نوعًا', all: 'الكل',
      type_tree: 'أشجار', type_shrub: 'شجيرات', type_flower: 'أزهار', type_herb: 'أعشاب', type_succulent: 'عصاريات',
      ranks: 'أفضل المستكشفين', ranks_sub: '{n} مستكشفًا · {pts} نقطة', week: 'آخر 7 أيام', all_time: 'كل الأوقات',
      ranks_empty: 'لا أحد في القائمة بعد. سجّل أول نبتة وتصدّر الترتيب.',
      finds_species: '{f} نبتة · {s} نوع', lvl: 'مستوى {n}',
      badges: 'الأوسمة', community: 'إحصاء حدائق الحي', how_title: 'طريقة اللعب', settings: 'الإعدادات',
      language: 'اللغة', sound: 'الصوت', on: 'مفعّل', off: 'مغلق', export_csv: 'تنزيل جميع الاكتشافات', export_geo: 'تنزيل بيانات الخريطة',
      respect: 'التزم بالممرات العامة، ولا تقطف النباتات أو تتلفها، ولا تصوّر إلا في الحدائق المسموح بدخولها.',
      how: ['تجوّل في حدائق ومتنزهات حيّك.', 'عند رؤية نبتة اضغط زر الكاميرا الوردي والتقط صورتها.', 'يتعرّف التطبيق على النبتة أو تختارها بنفسك، ويسجّل هاتفك موقعها بدقة.', 'اجمع النقاط واكتشف أنواعًا جديدة واحصل على الأوسمة والمستويات.', 'زر النباتات التي وجدها غيرك وأكّدها لتحصل على نقاط إضافية.'],
      s_points: 'النقاط', s_plants: 'النباتات', s_species: 'الأنواع', s_confirm: 'التأكيدات', s_players: 'المستكشفون',
      to_next: '{n} نقطة للوصول إلى المستوى {l}', max_level: 'وصلت إلى أعلى مستوى',
      gps_search: 'جارٍ البحث عن الموقع…', gps_off: 'خدمة الموقع مغلقة', gps_https: 'الموقع يتطلب اتصالًا آمنًا', gps_acc: 'الدقة ±{n} م',
      log_title: 'سجّل نبتة', log_sub: 'التقط صورة واختر النوع وسنحدد الموقع بدقة.',
      log_sub_ai: 'التقط صورة وسنتعرّف على النبتة ونحدد موقعها بدقة.',
      scan: ['ننظر إلى الشكل…', 'نتفحّص الأوراق…', 'نبحث عن الأزهار والثمار…', 'نقارن الأنواع…'],
      id_title: 'نظن أنها', id_unsure: 'لسنا متأكدين. أيّها الأقرب؟', id_seen: 'ما لاحظناه', id_check: 'تأكد من هذه الصفات', type_other: 'نباتات أخرى', id_other: 'سأختارها بنفسي', id_new: 'جديدة على الكتاب',
      id_strong: 'تطابق قوي', id_likely: 'مرجّح', id_possible: 'محتمل',
      id_not_a_plant: 'لم نجد نبتة في الصورة. أعد التصوير أو اختر النوع بنفسك.', id_unclear: 'لم نتعرّف على هذه النبتة. صوّر ورقة أو زهرة عن قرب، أو اختر النوع بنفسك.',
      id_failed: 'خدمة التعرّف غير متاحة الآن. اختر النوع بنفسك.', id_limit: 'وصلت خدمة التعرّف إلى حدّها اليومي. اختر النوع بنفسك.',
      id_privacy: 'تُرسل الصورة إلى خدمة ذكاء اصطناعي للتعرّف على النبتة.', id_by_photo: 'تم التعرّف عليها من الصورة',
      part_growth: 'الشكل', part_leaf: 'الأوراق', part_flower: 'الأزهار', part_fruit: 'الثمار', part_stem: 'الساق',
      st_native: 'من نباتات السعودية الأصلية', st_cultivated: 'تُزرع في حدائق السعودية', st_unusual: 'غير معتادة في السعودية',
      col_extra: '+{n} جديدة على الكتاب',
      confirm_title: 'أكّد هذه النبتة', confirm_sub: 'التقط صورتك الخاصة لها لتأكيد الاكتشاف.',
      step_photo: 'الصورة', step_species: 'ما نوع النبتة؟', step_gps: 'الموقع',
      take_photo: 'اضغط لالتقاط صورة', retake: 'إعادة', search: 'ابحث عن نبتة…',
      gps_good: 'إشارة ممتازة', gps_ok: 'إشارة مقبولة', gps_weak: 'الإشارة ضعيفة. انتقل إلى مكان مكشوف.', gps_wait: 'بانتظار تحديد الموقع…',
      submit_find: 'سجّل هذه النبتة', submit_confirm: 'تأكيد (+15)', sending: 'جارٍ الحفظ…',
      need_photo: 'أضف صورة أولًا', need_species: 'اختر نوع النبتة', need_gps: 'بانتظار موقع دقيق',
      i_found: 'وجدت واحدة', found_by: 'اكتشفها', found_on: 'التاريخ', location: 'الموقع', confirmations: 'التأكيدات', distance: 'المسافة',
      yours: 'هذا اكتشافك', you_confirmed: 'لقد أكّدت هذه النبتة', walk_closer: 'اقترب {d} للتأكيد',
      my_count: 'سجّلتَ', community_count: 'سجّل الجميع', not_yet: 'لم تُكتشف بعد', worth: 'القيمة',
      pts: '{n} نقطة', rarity_common: 'شائع', rarity_uncommon: 'غير شائع', rarity_rare: 'نادر', rarity_legendary: 'أسطوري',
      nearby: 'على بعد {d}',
      cel_new: 'نوع جديد!', cel_logged: 'تم تسجيل النبتة', cel_confirmed: 'تم التأكيد',
      k_base: 'العثور على نبتة', k_new_species: 'مكافأة نوع جديد', k_pioneer: 'أول مستكشف يجدها', k_precision: 'موقع دقيق',
      k_streak: 'أيام متتالية', k_verify: 'تأكيد اكتشاف',
      points: 'نقطة', level_up: 'مستوى جديد!', continue: 'متابعة', share: 'مشاركة',
      share_text: 'وجدتُ {plant} في رحلة الروضة وحصلت على {n} نقطة!',
      levels: ['بذرة', 'برعم', 'شتلة', 'بستاني', 'مستكشف', 'محب الطبيعة', 'عالم نبات', 'حارس الواحة', 'حامي الحدائق', 'أسطورة الروضة'],
      b_first_find: 'أول اكتشاف', b_five_species: '5 أنواع', b_fifteen_species: '15 نوعًا', b_all_species: 'الكتاب الكامل',
      b_tree_hugger: 'صديق الأشجار', b_flower_power: 'عاشق الأزهار', b_sharp_eye: 'عين دقيقة', b_streak_3: '3 أيام متتالية', b_streak_7: '7 أيام متتالية',
      b_verifier: 'المدقق', b_rare_find: 'اكتشاف نادر', b_legend: 'صائد الأساطير', b_collector_25: '25 نبتة', b_discoverer: 'المكتشف',
      demo_note: 'نسخة تجريبية: نضيف مستكشفين وهميين بالقرب منك، وتُمسح البيانات من وقت لآخر.',
      err_name_taken: 'هذا الاسم مستخدم. جرّب اسمًا آخر.', err_bad_name: 'استخدم من 2 إلى 20 حرفًا.', err_network: 'لا يوجد اتصال. حاول مجددًا.',
      err_gps_weak: 'الموقع ليس دقيقًا بعد. انتقل إلى مكان مكشوف وانتظر قليلًا.', err_photo_required: 'يرجى التقاط صورة.',
      err_photo_too_large: 'الصورة كبيرة جدًا.', err_too_fast: 'على مهلك! انتظر ثوانيَ بين النباتات.',
      err_duplicate_own: 'لقد سجّلت هذه النبتة من قبل. النوع نفسه ضمن {m} مترًا يُحسب نبتة واحدة.', err_duplicate_other: 'سبقك أحدهم إلى هذه النبتة ضمن {m} مترًا. أكّدها بدلًا من ذلك!', err_duplicate_photo: 'هذه الصورة مستخدمة من قبل. التقط صورة جديدة.',
      err_too_far: 'أنت بعيد عن هذه النبتة.', err_already_verified: 'لقد أكّدت هذه النبتة من قبل.', err_own_finding: 'لا يمكنك تأكيد اكتشافك.',
      err_server_error: 'حدث خطأ. حاول مجددًا.', err_unauthorized: 'يرجى الدخول من جديد.',
    },
  };
  const BADGES = { first_find: '🌱', five_species: '🖐️', fifteen_species: '📚', all_species: '👑', tree_hugger: '🌳', flower_power: '🌺', sharp_eye: '🎯', streak_3: '🔥', streak_7: '☄️', verifier: '✅', rare_find: '💎', legend: '🏆', collector_25: '🧺', discoverer: '🔬' };
  const AVATARS = ['🌴', '🌸', '🌵', '🦋', '🐪', '🦅', '🌙', '🐝', '🦎', '🌼'];
  const TYPES = ['tree', 'shrub', 'flower', 'herb', 'succulent'];

  const S = {
    lang: localStorage.rq_lang || ((navigator.language || '').startsWith('ar') ? 'ar' : 'en'),
    sound: localStorage.rq_sound !== 'off',
    token: localStorage.rq_token || '',
    me: null, plants: [], extra: [], byId: {}, cfg: { max_accuracy: 50, verify_range: 50, levels: [0], rarity_points: {} },
    findings: [], stats: null, fixes: [], geoState: 'search', view: 'map', period: 'week', colFilter: 'all',
    cap: null, avatar: AVATARS[0],
  };
  const t = (k, v = {}) => {
    const s = T[S.lang][k] ?? T.en[k] ?? k;
    return typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (_, n) => v[n] ?? '') : s;
  };
  const pname = p => (S.lang === 'ar' ? p.name_ar : p.name_en);
  const fmtDist = m => (m < 950 ? `${Math.max(1, Math.round(m))} m` : `${(m / 1000).toFixed(1)} km`);
  const coords = (lat, lng, acc) => `<span class="coords">${lat.toFixed(6)}, ${lng.toFixed(6)}${acc != null ? ` ±${Math.round(acc)}m` : ''}</span>`;

  function applyI18n() {
    document.documentElement.lang = S.lang;
    document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('app_name');
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $('#onboard-lang').textContent = t('other_lang');
    $('#lang-val').textContent = S.lang === 'ar' ? 'العربية' : 'English';
    $('#sound-val').textContent = t(S.sound ? 'on' : 'off');
    $('#name-input').placeholder = S.lang === 'ar' ? 'مثال: نورة' : 'e.g. Noura';
    $('#how').innerHTML = t('how').map(h => `<li>${esc(h)}</li>`).join('');
  }
  function setLang(l) {
    S.lang = l; localStorage.rq_lang = l;
    applyI18n(); renderAll();
  }

  // ------------------------------------------------------------ api
  async function api(path, opts = {}) {
    let res;
    try {
      res = await fetch(path, {
        method: opts.body ? 'POST' : 'GET',
        headers: { ...(opts.body ? { 'Content-Type': 'application/json' } : {}), ...(S.token ? { 'X-Token': S.token } : {}) },
        body: opts.body ? JSON.stringify(opts.body) : undefined,
      });
    } catch { throw Object.assign(new Error('network'), { code: 'network' }); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(data.error || 'server_error'), { code: data.error || 'server_error', data });
    return data;
  }
  let toastTimer;
  function toast(msg) {
    const el = $('#toast'); el.textContent = msg; el.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 3200);
  }
  const toastErr = e => toast(t('err_' + (T.en['err_' + e.code] ? e.code : 'server_error'), { m: S.cfg.same_plant }));

  // ------------------------------------------------------------ sound + haptics
  let actx;
  function chime(notes, gap = 0.1, type = 'triangle', vol = 0.16) {
    if (!S.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
      notes.forEach((f, i) => {
        const o = actx.createOscillator(), g = actx.createGain(), at = actx.currentTime + i * gap;
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.02); g.gain.exponentialRampToValueAtTime(0.001, at + 0.55);
        o.connect(g).connect(actx.destination); o.start(at); o.stop(at + 0.6);
      });
    } catch { /* audio is a nicety */ }
  }
  const SFX = {
    tap: () => chime([660], 0, 'sine', 0.06),
    common: () => chime([523, 659, 784, 1047]),
    uncommon: () => chime([523, 659, 784, 1047, 1319]),
    rare: () => chime([440, 554, 659, 880, 1109, 1319], 0.09),
    legendary: () => chime([392, 523, 659, 784, 1047, 1319, 1568, 2093], 0.085),
    level: () => chime([523, 523, 784, 1047, 1319], 0.13, 'square', 0.07),
  };
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch { /* optional */ } };

  // ------------------------------------------------------------ levels
  function levelInfo(score) {
    const L = S.cfg.levels;
    const level = L.filter(x => score >= x).length;
    const floor = L[level - 1] ?? 0, next = L[level];
    return { level, floor, next, pct: next ? Math.min(100, ((score - floor) / (next - floor)) * 100) : 100, title: t('levels')[level - 1] || '' };
  }

  // ------------------------------------------------------------ HUD
  function renderHud(bump) {
    if (!S.me) return;
    const li = levelInfo(S.me.score);
    $('#hud-avatar').textContent = S.me.avatar;
    $('#hud-name').textContent = S.me.name;
    $('#hud-level').textContent = t('lvl', { n: li.level });
    $('#hud-xp').style.width = li.pct + '%';
    $('#hud-score').textContent = num(S.me.score);
    const st = $('#hud-streak'); st.hidden = S.me.streak < 2; $('b', st).textContent = S.me.streak;
    if (bump) { const c = $('.chip-score'); c.classList.remove('bump'); void c.offsetWidth; c.classList.add('bump'); }
  }

  // ------------------------------------------------------------ geolocation
  const dist = (a, b, c, d) => {
    const R = 6371000, r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  };
  const lastFix = () => S.fixes[S.fixes.length - 1] || null;
  /** The reading that gets saved: the most accurate of the last 4 seconds (short, so a walking
   *  player is not pinned where they were), or else the newest one (a phone that is standing
   *  still stops sending updates, so its last reading is still current). */
  function bestFix() {
    const now = Date.now(), recent = S.fixes.filter(f => now - f.t < 4000);
    return recent.length ? recent.reduce((a, b) => (b.acc < a.acc ? b : a)) : lastFix();
  }
  function pushFix(p) {
    S.fixes.push({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, alt: p.coords.altitude, t: Date.now() });
    if (S.fixes.length > 40) S.fixes.shift();
    S.geoState = 'ok';
  }
  /** Ask for a fresh high-accuracy reading right now (used when the capture sheet opens). */
  function refreshFix() {
    if (!('geolocation' in navigator) || !window.isSecureContext) return;
    navigator.geolocation.getCurrentPosition(p => { pushFix(p); onPosition(false); }, () => {}, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
  }
  const accClass = acc => (acc == null ? '' : acc <= 10 ? 'good' : acc <= S.cfg.max_accuracy ? 'ok' : 'weak');

  function startGeo() {
    if (!('geolocation' in navigator) || !window.isSecureContext) { S.geoState = window.isSecureContext ? 'off' : 'https'; return renderGps(); }
    navigator.geolocation.watchPosition(p => {
      const first = !S.fixes.length;
      pushFix(p); onPosition(first);
    }, err => { if (err.code === 1) { S.geoState = 'off'; renderGps(); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  }
  function renderGps() {
    const pill = $('#gps-pill'), f = lastFix();
    pill.className = 'gps-pill ' + (f ? accClass(f.acc) : S.geoState === 'search' ? '' : 'weak');
    $('#gps-text').textContent = f ? t('gps_acc', { n: Math.round(f.acc) }) : t(S.geoState === 'off' ? 'gps_off' : S.geoState === 'https' ? 'gps_https' : 'gps_search');
  }

  // ------------------------------------------------------------ map
  let map, meMarker, meCircle, pinLayer, following = true;
  function initMap() {
    map = L.map('map', { zoomControl: false, attributionControl: true }).setView([23.9, 45.1], 5);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
    pinLayer = L.layerGroup().addTo(map);
    map.on('dragstart', () => { following = false; });
    $('#btn-locate').onclick = () => { const f = lastFix(); following = true; if (f) map.flyTo([f.lat, f.lng], Math.max(map.getZoom(), 18), { duration: 0.8 }); else toast(t('gps_search')); };
  }
  function onPosition(first) {
    const f = lastFix();
    if (!meMarker) {
      meCircle = L.circle([f.lat, f.lng], { radius: f.acc, color: '#1f7a54', weight: 1, fillOpacity: 0.1, interactive: false }).addTo(map);
      meMarker = L.marker([f.lat, f.lng], { icon: L.divIcon({ className: 'me-wrap', html: `<div class="me-dot">${esc(S.me?.avatar || '🌴')}</div>`, iconSize: [38, 38], iconAnchor: [19, 19] }), zIndexOffset: 1000, interactive: false }).addTo(map);
    }
    meMarker.setLatLng([f.lat, f.lng]); meCircle.setLatLng([f.lat, f.lng]).setRadius(f.acc);
    if (first && S.cfg.demo) api('api/demo/seed', { body: { lat: f.lat, lng: f.lng } }).then(r => { if (r.seeded) loadFindings(); }).catch(() => {});
    if (first) map.setView([f.lat, f.lng], 18); else if (following && S.view === 'map') map.panTo([f.lat, f.lng]);
    renderGps(); renderRadar(); updateCaptureGps();
  }
  function renderPins() {
    if (!pinLayer) return;
    pinLayer.clearLayers();
    S.findings.forEach(f => {
      const p = S.byId[f.plant_id]; if (!p) return;
      const html = `<div class="pin r-${p.rarity} ${f.mine ? 'mine' : ''}">${plantArt(p)}${f.verifications ? '<i class="ok">✓</i>' : ''}</div>`;
      L.marker([f.lat, f.lng], { icon: L.divIcon({ className: 'pin-wrap', html, iconSize: [44, 54], iconAnchor: [22, 54] }) })
        .on('click', () => openFinding(f)).addTo(pinLayer);
    });
  }
  function renderRadar() {
    const f = lastFix(), el = $('#radar');
    if (!f) { el.innerHTML = ''; return; }
    const near = S.findings.filter(x => !x.mine && !x.verified_by_me && S.byId[x.plant_id])
      .map(x => ({ x, d: dist(f.lat, f.lng, x.lat, x.lng) })).filter(o => o.d < 3000).sort((a, b) => a.d - b.d).slice(0, 6);
    const key = near.map(o => o.x.id + ':' + Math.round(o.d / 5)).join() + S.lang;
    if (el.dataset.key === key) return;
    const fresh = el.dataset.ids !== near.map(o => o.x.id).join();
    el.dataset.key = key; el.dataset.ids = near.map(o => o.x.id).join();
    el.innerHTML = near.map((o, i) => `<button type="button" class="radar-item" style="--i:${i};${fresh ? '' : 'animation:none'}" data-id="${o.x.id}">
      ${plantArt(S.byId[o.x.plant_id])}<span>${esc(pname(S.byId[o.x.plant_id]))}<small>${esc(t('nearby', { d: fmtDist(o.d) }))}</small></span></button>`).join('');
    $$('.radar-item', el).forEach(b => b.onclick = () => {
      const x = S.findings.find(q => q.id == b.dataset.id); if (!x) return;
      following = false; map.flyTo([x.lat, x.lng], 18, { duration: 0.8 }); openFinding(x);
    });
  }
  async function loadFindings() {
    try {
      const list = await api('api/findings');
      if (list.some(f => !S.byId[f.plant_id])) await loadExtra();
      S.findings = list; renderPins(); renderRadar();
    } catch { /* keep the old pins */ }
  }
  const learn = p => { if (p && !S.byId[p.id]) { S.byId[p.id] = p; if (p.extra) S.extra.push(p); } };
  async function loadExtra() {
    (await api('api/species')).forEach(learn);
    if (S.view === 'collection') renderCollection();
  }

  // ------------------------------------------------------------ sheet
  function openSheet(html) {
    $('#sheet-body').innerHTML = html; $('#sheet-body').scrollTop = 0;
    $('#sheet').classList.add('on'); $('#scrim').classList.add('on');
  }
  function closeSheet() { $('#sheet').classList.remove('on'); $('#scrim').classList.remove('on'); S.cap = null; }
  const rarityBadge = p => `<span class="rarity-badge r-${p.rarity}">${esc(t('rarity_' + p.rarity))}</span>`;

  const seenList = attrs => attrs.length ? `<ul class="seen">${attrs.map(a => `<li><b>${esc(t('part_' + a.part))}</b>${esc(S.lang === 'ar' ? a.ar || a.en : a.en)}</li>`).join('')}</ul>` : '';

  function openFinding(f) {
    const p = S.byId[f.plant_id], pos = lastFix();
    const d = pos ? dist(pos.lat, pos.lng, f.lat, f.lng) : null;
    let action;
    if (f.mine) action = `<button class="btn ghost" disabled>${esc(t('yours'))}</button>`;
    else if (f.verified_by_me) action = `<button class="btn ghost" disabled>✓ ${esc(t('you_confirmed'))}</button>`;
    else if (d != null && d <= S.cfg.verify_range) action = `<button class="btn green" id="do-confirm">${esc(t('submit_confirm'))}</button>`;
    else action = `<button class="btn ghost" disabled>${esc(d == null ? t('gps_wait') : t('walk_closer', { d: fmtDist(d - S.cfg.verify_range) }))}</button>`;
    openSheet(`
      <div class="detail-hero r-${p.rarity}">${f.photo ? `<img src="${esc(f.photo)}" alt="">` : plantArt(p)}</div>
      ${rarityBadge(p)}
      <h1>${esc(pname(p))}</h1><p class="sci">${esc(p.sci)}</p>
      <div class="meta">
        <div><span>${esc(t('found_by'))}</span><b>${esc(f.avatar)} ${esc(f.player)}</b></div>
        <div><span>${esc(t('found_on'))}</span><b>${new Date(f.created_at * 1000).toLocaleDateString(S.lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</b></div>
        <div><span>${esc(t('location'))}</span>${coords(f.lat, f.lng, f.accuracy)}</div>
        <div><span>${esc(t('confirmations'))}</span><b>${f.verifications}</b></div>
        ${d != null ? `<div><span>${esc(t('distance'))}</span><b>${fmtDist(d)}</b></div>` : ''}
      </div>
      ${f.attributes?.length ? `<div class="step">${esc(t('id_seen'))}</div>${seenList(f.attributes)}` : ''}
      ${f.ai_confidence != null ? `<p class="hint">✨ ${esc(t('id_by_photo'))}</p>` : ''}${action}`);
    const b = $('#do-confirm'); if (b) b.onclick = () => openCapture({ verify: f });
  }

  const statusLine = p => ['native', 'cultivated', 'unusual'].includes(p.saudi_status) ? `<p class="status">📍 ${esc(t('st_' + p.saudi_status))}</p>` : '';
  function openPlant(p) {
    const mine = S.me?.species?.[p.id] || 0, all = S.stats?.counts?.[p.id] || 0;
    openSheet(`
      <div class="detail-hero r-${p.rarity} ${mine ? '' : 'locked'}">${plantArt(p)}</div>
      ${rarityBadge(p)}
      <h1>${esc(pname(p))}</h1><p class="sci">${esc(p.sci)}</p>
      ${p.fact_en ? `<div class="fact">${esc((S.lang === 'ar' && p.fact_ar) || p.fact_en)}</div>` : ''}
      ${statusLine(p)}${p.traits ? `<div class="step">${esc(t('id_check'))}</div>${seenList(p.traits)}` : ''}
      <div class="meta">
        <div><span>${esc(t('worth'))}</span><b>${esc(t('pts', { n: S.cfg.rarity_points[p.rarity] ?? '' }))}</b></div>
        <div><span>${esc(t('my_count'))}</span><b>${mine || esc(t('not_yet'))}</b></div>
        <div><span>${esc(t('community_count'))}</span><b>${all}</b></div>
      </div>
      <button class="btn primary" id="do-found">${esc(t('i_found'))}</button>`);
    $('#do-found').onclick = () => openCapture({ plantId: p.id });
  }

  // ------------------------------------------------------------ capture flow
  const CAMERA = '<svg viewBox="0 0 24 24"><path d="M4 8h3l2-2.500h6L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.600" fill="#fff"/></svg>';
  function openCapture({ plantId = null, verify = null } = {}) {
    S.cap = { photo: null, plantId: verify ? verify.plant_id : plantId, verify, q: '', busy: false, ident: null, idState: '', scan: 0 };
    const c = S.cap, vp = verify && S.byId[verify.plant_id];
    openSheet(`
      <h1>${esc(t(verify ? 'confirm_title' : 'log_title'))}</h1>
      <p class="sub">${esc(t(verify ? 'confirm_sub' : S.cfg.recognition ? 'log_sub_ai' : 'log_sub'))}</p>
      <div class="step" id="st-photo"><i>1</i>${esc(t('step_photo'))}</div>
      <button type="button" class="photo-slot" id="photo-slot"><span>${CAMERA}${esc(t('take_photo'))}</span></button>
      <div class="step" id="st-species"><i>2</i>${esc(t('step_species'))}</div>
      ${verify ? `<div class="fixed-plant">${plantArt(vp)}<div><b>${esc(pname(vp))}</b><small class="sci">${esc(vp.sci)}</small></div></div>`
        : `<div id="ident" aria-live="polite"></div><button type="button" class="linkish" id="pick-self" hidden>${esc(t('id_other'))}</button>
        <div id="traits"></div><div id="pick-box"><input class="search" id="cap-search" type="search" placeholder="${esc(t('search'))}"><div class="picker" id="picker"></div></div>`}
      <div class="step" id="st-gps"><i>3</i>${esc(t('step_gps'))}</div>
      <div class="gps-box" id="gps-box"><div class="gps-ring" id="gps-ring">…</div><div><b id="gps-msg"></b><span id="gps-coords"></span></div></div>
      <button type="button" class="btn ${verify ? 'green' : 'primary'}" id="cap-submit"></button>
      <p class="hint" id="cap-hint"></p>`);
    $('#photo-slot').onclick = () => { $('#photo-input').value = ''; $('#photo-input').click(); };
    if (!verify) {
      $('#cap-search').oninput = e => { c.q = e.target.value.trim().toLowerCase(); renderPicker(); };
      $('#pick-self').onclick = () => { $('#pick-box').hidden = false; $('#pick-self').hidden = true; renderPicker(); };
      renderPicker(); renderIdent(); markGuess();
    }
    $('#cap-submit').onclick = submitCapture;
    updateCaptureGps(); refreshFix();
  }
  function renderPicker() {
    const c = S.cap, el = $('#picker'); if (!c || !el) return;
    const list = [...S.plants, ...S.extra].filter(p => !c.q || [p.name_en, p.name_ar, p.sci].some(s => s.toLowerCase().includes(c.q)));
    el.innerHTML = list.map(p => `<button type="button" class="pick r-${p.rarity} ${p.id === c.plantId ? 'on' : ''}" data-id="${p.id}">${plantArt(p)}<span>${esc(pname(p))}</span></button>`).join('');
    $$('.pick', el).forEach(b => b.onclick = () => {
      c.plantId = b.dataset.id; SFX.tap();
      $$('.pick', el).forEach(x => x.classList.toggle('on', x === b)); markGuess(); updateCaptureState();
    });
    const on = $('.pick.on', el); if (on) el.scrollLeft += on.getBoundingClientRect().left - el.getBoundingClientRect().left - el.clientWidth / 2 + 43;
    updateCaptureState();
  }
  // ------------------------------------------------------------ recognition from the photo
  const grade = n => (n >= 70 ? 'strong' : n >= 30 ? 'likely' : 'possible');
  function markGuess() {
    const id = S.cap?.plantId, box = $('#traits'), p = S.byId[id];
    $$('#ident .guess').forEach(b => b.classList.toggle('on', b.dataset.id === id));
    if (box) box.innerHTML = p?.traits ? `<p class="id-head small">${esc(t('id_check'))}</p>${seenList(p.traits)}` : '';
  }
  function renderIdent() {
    const c = S.cap, el = $('#ident'); if (!c || !el) return;
    const got = c.ident?.candidates?.length, waiting = c.idState === 'scan', ask = S.cfg.recognition && !c.photo && !c.plantId;
    $('#pick-self').hidden = !(got || waiting || ask); $('#pick-box').hidden = !!(got || waiting || ask);
    if (waiting) { el.innerHTML = `<div class="scan-msg"><i></i><span id="scan-text">${esc(t('scan')[0])}</span></div>`; return; }
    if (!got) {
      const msg = c.idState || (S.cfg.recognition && !c.photo ? 'id_privacy' : '');
      el.innerHTML = msg ? `<p class="id-note ${c.idState ? 'warn' : ''}">${esc(t(msg))}</p>` : '';
      return;
    }
    const best = c.ident.candidates[0].confidence;
    el.innerHTML = `<p class="id-head">✨ ${esc(t(best >= 30 ? 'id_title' : 'id_unsure'))}</p>
      ${c.ident.candidates.map((g, i) => { const p = g.plant, k = grade(g.confidence); return `<button type="button" class="guess ${k} r-${p.rarity}" style="--i:${i}" data-id="${esc(p.id)}">
        ${plantArt(p)}<span class="who"><b>${esc(pname(p))}</b><small class="sci">${esc(p.sci)}</small>${p.extra ? `<em>${esc(t('id_new'))}</em>` : ''}</span>
        <span class="conf"><small>${esc(t('id_' + k))}</small><i><u style="width:${g.confidence}%"></u></i></span></button>`; }).join('')}
      ${c.ident.attributes.length ? `<p class="id-head small">${esc(t('id_seen'))}</p>${seenList(c.ident.attributes)}` : ''}`;
    $$('.guess', el).forEach(b => b.onclick = () => { c.plantId = b.dataset.id; SFX.tap(); markGuess(); if (!$('#pick-box').hidden) renderPicker(); updateCaptureState(); });
    markGuess();
  }
  async function identify() {
    const c = S.cap; if (!c || c.verify || !S.cfg.recognition) return;
    const run = ++c.scan, slot = $('#photo-slot'), current = () => S.cap === c && c.scan === run;
    if (c.ident?.candidates.some(g => g.plant.id === c.plantId)) c.plantId = null; // it belonged to the previous photo
    c.ident = null; c.idState = 'scan'; renderIdent(); updateCaptureState();
    slot.classList.add('scanning');
    let n = 0;
    const words = setInterval(() => { const el = $('#scan-text'); if (current() && el) el.textContent = t('scan')[++n % t('scan').length]; }, 1700);
    try {
      const res = await api('api/identify', { body: { photo: c.photo } });
      if (!current()) return;
      res.candidates.forEach(g => { if (S.byId[g.plant.id]) g.plant = S.byId[g.plant.id]; });
      c.ident = res; c.idState = res.candidates.length ? '' : res.photo === 'not_a_plant' ? 'id_not_a_plant' : 'id_unclear';
      const top = res.candidates[0];
      // Pl@ntNet is often right at 30-50%, so what counts is being well ahead of the runner-up
      const clear = top && (top.confidence >= 55 || (top.confidence >= 30 && top.confidence >= 2 * (c.ident.candidates[1]?.confidence || 0)));
      if (top) { buzz(25); SFX.tap(); if (!c.plantId && clear) c.plantId = top.plant.id; }
    } catch (e) {
      if (!current()) return;
      c.idState = e.code === 'ai_limit' ? 'id_limit' : e.code === 'ai_no_answer' ? 'id_unclear' : 'id_failed';
    } finally {
      clearInterval(words);
      if (current()) slot.classList.remove('scanning');
    }
    renderIdent(); if (!$('#pick-box').hidden) renderPicker(); updateCaptureState();
  }

  function updateCaptureGps() {
    const c = S.cap, box = $('#gps-box'); if (!c || !box) return;
    const f = bestFix();
    box.className = 'gps-box ' + (f ? accClass(f.acc) : '');
    $('#gps-ring').textContent = f ? `±${Math.round(f.acc)}` : '…';
    $('#gps-msg').textContent = !f ? t(S.geoState === 'off' ? 'gps_off' : S.geoState === 'https' ? 'gps_https' : 'gps_wait') : t(f.acc <= 10 ? 'gps_good' : f.acc <= S.cfg.max_accuracy ? 'gps_ok' : 'gps_weak');
    $('#gps-coords').innerHTML = f ? coords(f.lat, f.lng) : '';
    updateCaptureState();
  }
  function updateCaptureState() {
    const c = S.cap, btn = $('#cap-submit'); if (!c || !btn) return;
    const f = bestFix(), gpsOk = f && f.acc <= S.cfg.max_accuracy;
    $('#st-photo').classList.toggle('done', !!c.photo);
    $('#st-species').classList.toggle('done', !!c.plantId);
    $('#st-gps').classList.toggle('done', !!gpsOk);
    const missing = !c.photo ? 'need_photo' : !c.plantId ? 'need_species' : !gpsOk ? 'need_gps' : '';
    btn.disabled = !!missing || c.busy;
    btn.textContent = c.busy ? t('sending') : t(c.verify ? 'submit_confirm' : 'submit_find');
    $('#cap-hint').textContent = missing ? t(missing) : '';
  }
  async function shrinkPhoto(file) {
    let src;
    try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {
      src = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(file); });
    }
    const k = Math.min(1, 1280 / Math.max(src.width, src.height)), cv = document.createElement('canvas');
    cv.width = Math.round(src.width * k); cv.height = Math.round(src.height * k);
    cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.82); // re-encoding also drops EXIF metadata
  }
  async function onPhotoPicked(e) {
    const file = e.target.files[0], c = S.cap; if (!file || !c) return;
    try { c.photo = await shrinkPhoto(file); } catch { return toast(t('err_photo_required')); }
    const slot = $('#photo-slot'); if (!slot) return;
    slot.classList.add('has');
    slot.innerHTML = `<img src="${c.photo}" alt=""><span class="scanner"></span><span class="retake">${esc(t('retake'))}</span>`;
    buzz(20); updateCaptureState(); identify();
  }
  async function submitCapture() {
    const c = S.cap, f = bestFix(); if (!c || !f || c.busy) return;
    c.busy = true; updateCaptureState();
    try {
      const res = await api('api/findings', { body: { plant_id: c.plantId, lat: f.lat, lng: f.lng, accuracy: f.acc, altitude: f.alt, photo: c.photo, verify_of: c.verify?.id, identify_id: c.ident?.id } });
      const photo = c.photo;
      closeSheet();
      learn(res.plant); S.me = res.me;
      celebrate(res, photo);
      loadFindings(); loadStats();
    } catch (e) {
      c.busy = false; updateCaptureState(); toastErr(e);
      if (e.code === 'duplicate_other') {
        await loadFindings();
        const other = S.findings.find(x => x.id === e.data.finding_id);
        if (other && S.cap === c) { const photo = c.photo; openCapture({ verify: other }); S.cap.photo = photo; restorePhoto(); }
      }
    }
  }
  function restorePhoto() {
    const slot = $('#photo-slot'); if (!slot || !S.cap?.photo) return;
    slot.classList.add('has'); slot.innerHTML = `<img src="${S.cap.photo}" alt=""><span class="retake">${esc(t('retake'))}</span>`;
    updateCaptureState();
  }

  // ------------------------------------------------------------ celebration
  let fxRaf;
  function particles(colors, power) {
    const cv = $('#fx'), ctx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
    const W = cv.clientWidth, H = cv.clientHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.scale(dpr, dpr);
    const parts = [], rnd = (a, b) => a + Math.random() * (b - a);
    const burst = (n, x, y, sp) => { for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), v = rnd(sp * 0.3, sp); parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.35, r: rnd(0, 6.3), vr: rnd(-0.25, 0.25), s: rnd(6, 13), c: colors[i % colors.length], k: i % 3, life: 1, w: rnd(0, 6.3) }); } };
    const rain = n => { for (let i = 0; i < n; i++) parts.push({ x: rnd(0, W), y: rnd(-40, -10), vx: rnd(-0.6, 0.6), vy: rnd(1.5, 3.5), r: rnd(0, 6.3), vr: rnd(-0.12, 0.12), s: rnd(6, 12), c: colors[i % colors.length], k: i % 3, life: 1, w: rnd(0, 6.3) }); };
    const cx = W / 2, cy = Math.min(H * 0.3, 230);
    burst(70 * power, cx, cy, 13);
    const t0 = performance.now(); let second = false, lastRain = 0;
    cancelAnimationFrame(fxRaf);
    (function frame(now) {
      const el = now - t0;
      if (!second && el > 650) { second = true; burst(45 * power, cx, cy, 17); }
      if (el < 2600 + power * 900 && now - lastRain > 70) { lastRain = now; rain(2 + power); }
      ctx.clearRect(0, 0, W, H);
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vy += 0.16; p.vx *= 0.985; p.vy *= 0.985; p.w += 0.08; p.x += p.vx + Math.sin(p.w) * 0.9; p.y += p.vy; p.r += p.vr;
        if (p.y > H * 0.75) p.life -= 0.02;
        if (p.life <= 0 || p.y > H + 30) { parts.splice(i, 1); continue; }
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.scale(1, Math.cos(p.w * 1.3) * 0.6 + 0.4); ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.c;
        ctx.beginPath();
        if (p.k === 0) ctx.ellipse(0, 0, p.s * 0.55, p.s, 0, 0, 6.3);                         // petal
        else if (p.k === 1) { ctx.moveTo(0, -p.s); ctx.quadraticCurveTo(p.s * 0.8, 0, 0, p.s); ctx.quadraticCurveTo(-p.s * 0.8, 0, 0, -p.s); } // leaf
        else ctx.arc(0, 0, p.s * 0.35, 0, 6.3);                                                // pollen
        ctx.fill(); ctx.restore();
      }
      if (parts.length || el < 3000) fxRaf = requestAnimationFrame(frame); else ctx.clearRect(0, 0, W, H);
    })(t0);
  }
  function countUp(el, to, ms, done) {
    if (reduceMotion) { el.textContent = num(to); return done && done(); }
    const t0 = performance.now();
    (function tick(now) {
      const k = Math.min(1, (now - t0) / ms), e = 1 - (1 - k) ** 3;
      el.textContent = num(Math.round(to * e));
      if (k < 1) requestAnimationFrame(tick); else done && done();
    })(t0);
  }
  function celebrate(res, photo) {
    const p = S.byId[res.plant_id], power = { common: 1, uncommon: 1.4, rare: 2, legendary: 3 }[p.rarity];
    const before = levelInfo(res.score_before), after = levelInfo(res.me.score), leveled = after.level > res.level_before;
    const tag = res.new_species ? 'cel_new' : res.is_verify ? 'cel_confirmed' : 'cel_logged';
    const n = res.breakdown.length, base = 1150;
    const el = $('#celebrate'), body = $('#cel-body');
    body.innerHTML = `
      <div class="cel-tag ${res.new_species ? 'new' : ''}" style="--d:80">${esc(t(tag))}</div>
      <div class="medal-wrap r-${p.rarity}" style="--d:0"><div class="rays"></div>
        <div class="medal">${plantArt(p)}</div>${photo ? `<img class="medal-photo" src="${photo}" alt="">` : ''}</div>
      <h2 style="--d:650">${esc(pname(p))}</h2>
      <p class="sci" style="--d:720">${esc(p.sci)}</p>
      <div style="--d:790">${rarityBadge(p)}</div>
      <ul class="pts" style="--d:${base - 100}">${res.breakdown.map((b, i) => `<li style="--d:${base + i * 170}"><span>${esc(t('k_' + b.kind))}</span><b>+${b.points}</b></li>`).join('')}</ul>
      <div class="total" id="cel-total-wrap" style="--d:${base + n * 170}">+<b id="cel-total">0</b> ${esc(t('points'))}</div>
      <div class="cel-xp" style="--d:${base + n * 170 + 150}"><div><span id="cel-lvl">${esc(t('lvl', { n: before.level }))} · ${esc(before.title)}</span><span id="cel-score">${num(res.score_before)}</span></div>
        <span class="xp"><span class="xp-fill" id="cel-xp" style="width:${before.pct}%"></span></span></div>
      <div id="cel-extra"></div>
      <div class="cel-loc" style="--d:${base + n * 170 + 300}">📍 ${coords(res.lat, res.lng, res.accuracy)}</div>
      <div class="cel-actions" style="--d:${base + n * 170 + 450}">
        ${navigator.share ? `<button type="button" class="btn ghost" id="cel-share">${esc(t('share'))}</button>` : ''}
        <button type="button" class="btn primary" id="cel-go">${esc(t('continue'))}</button></div>`;
    el.hidden = false; el.classList.remove('out'); body.scrollTop = 0;
    if (!reduceMotion) particles([p.c2 || '#f2c14e', p.c1, '#f2c14e', '#ffffff', p.c2 || '#ff7ab8'], power);
    (SFX[p.rarity] || SFX.common)();
    buzz(p.rarity === 'legendary' ? [60, 50, 60, 50, 200] : res.new_species ? [40, 40, 120] : [50]);

    const totalAt = reduceMotion ? 0 : base + n * 170 + 200;
    setTimeout(() => {
      countUp($('#cel-total'), res.total, 900, () => $('#cel-total-wrap').classList.add('done'));
      countUp($('#cel-score'), res.me.score, 900);
      const bar = $('#cel-xp');
      const extras = () => {
        const badges = res.new_badges.map((b, i) => `<div class="badge" style="--d:${i * 180}"><i>${BADGES[b] || '🏅'}</i>${esc(t('b_' + b))}</div>`).join('');
        $('#cel-extra').innerHTML = (leveled ? `<div class="levelup">${esc(t('level_up'))}<small>${esc(t('lvl', { n: after.level }))} · ${esc(after.title)}</small></div>` : '')
          + (badges ? `<div class="cel-badges">${badges}</div>` : '');
        if (leveled || badges) { SFX.level(); buzz([30, 30, 30, 30, 150]); body.scrollTo({ top: body.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' }); }
      };
      if (leveled) {
        bar.style.width = '100%';
        setTimeout(() => {
          bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth; bar.style.transition = '';
          bar.style.width = after.pct + '%'; $('#cel-lvl').textContent = `${t('lvl', { n: after.level })} · ${after.title}`; extras();
        }, reduceMotion ? 0 : 950);
      } else { bar.style.width = after.pct + '%'; setTimeout(extras, reduceMotion ? 0 : 700); }
    }, totalAt);

    $('#cel-go').onclick = () => {
      el.classList.add('out');
      setTimeout(() => { el.hidden = true; cancelAnimationFrame(fxRaf); renderAll(true); if (map && S.view === 'map') map.flyTo([res.lat, res.lng], Math.max(map.getZoom(), 18), { duration: 0.6 }); }, reduceMotion ? 0 : 300);
    };
    const sh = $('#cel-share');
    if (sh) sh.onclick = () => navigator.share({ title: t('app_name'), text: t('share_text', { plant: pname(p), n: res.total }), url: location.origin }).catch(() => {});
  }

  // ------------------------------------------------------------ collection
  function renderCollection() {
    const mine = S.me?.species || {}, found = S.plants.filter(p => mine[p.id]).length;
    $('#col-sub').textContent = t('col_sub', { n: found, total: S.plants.length });
    $('#col-ring-n').textContent = `${found}/${S.plants.length}`;
    requestAnimationFrame(() => { $('#col-ring-arc').style.strokeDashoffset = 119.4 * (1 - found / Math.max(1, S.plants.length)); });
    $('#col-filters').innerHTML = ['all', ...TYPES, ...(S.extra.some(p => p.type === 'other') ? ['other'] : [])].map(k => `<button type="button" class="${S.colFilter === k ? 'on' : ''}" data-k="${k}">${esc(t(k === 'all' ? 'all' : 'type_' + k))}</button>`).join('');
    $$('#col-filters button').forEach(b => b.onclick = () => { S.colFilter = b.dataset.k; renderCollection(); });
    const order = { common: 0, uncommon: 1, rare: 2, legendary: 3 };
    const extras = S.extra.filter(p => mine[p.id]).length;
    if (extras) $('#col-sub').textContent += ' · ' + t('col_extra', { n: extras });
    const list = [...S.plants, ...S.extra].filter(p => S.colFilter === 'all' || p.type === S.colFilter).sort((a, b) => order[a.rarity] - order[b.rarity]);
    $('#col-grid').innerHTML = list.map((p, i) => `<button type="button" class="tile r-${p.rarity} ${mine[p.id] ? 'found' : 'locked'}" style="--i:${i}" data-id="${p.id}">
      <i class="gem"></i>${mine[p.id] ? `<span class="count">×${mine[p.id]}</span>` : ''}${plantArt(p)}${p.extra ? '<i class="new">✨</i>' : ''}<b>${esc(pname(p))}</b></button>`).join('');
    $$('#col-grid .tile').forEach(b => b.onclick = () => openPlant(S.byId[b.dataset.id]));
  }

  // ------------------------------------------------------------ ranks
  async function renderRanks() {
    $$('#ranks-seg button').forEach(b => b.classList.toggle('on', b.dataset.period === S.period));
    let lb;
    try { lb = await api('api/leaderboard?period=' + S.period); } catch { return; }
    $('#ranks-sub').textContent = t('ranks_sub', { n: num(lb.players), pts: num(lb.total_points) });
    const scored = lb.top.filter(r => r.score > 0);
    if (!scored.length) {
      $('#podium').innerHTML = '';
      $('#board').innerHTML = `<div class="empty">${plantArt(S.byId.date_palm || S.plants[0])}${esc(t('ranks_empty'))}</div>`;
      return;
    }
    const pod = [scored[1], scored[0], scored[2]];
    $('#podium').innerHTML = pod.map((r, i) => { const place = [2, 1, 3][i]; return r ? `<div class="pod p${place}" style="--i:${[1, 2, 0][i]}">
      ${place === 1 ? '<span class="crown">👑</span>' : ''}<span class="avatar">${esc(r.avatar)}</span><b>${esc(r.name)}</b><small>★ ${num(r.score)}</small><div class="bar">${place}</div></div>` : '<div></div>'; }).join('');
    const row = (r, i, extra = '') => `<li class="${r.me ? 'me' : ''} ${extra}" style="--i:${i}"><span class="rank">${r.rank}</span><span class="avatar">${esc(r.avatar)}</span>
      <span class="who"><b>${esc(r.name)}</b><small>${esc(t('lvl', { n: r.level }))} · ${esc(t('finds_species', { f: r.finds, s: r.species }))}</small></span><span class="pts">${num(r.score)}</span></li>`;
    const rest = scored.slice(3);
    let html = rest.map((r, i) => row(r, i)).join('');
    if (lb.me && lb.me.score > 0 && !scored.some(r => r.me)) html += row(lb.me, rest.length, 'sticky');
    else if (lb.me && lb.me.rank <= 3) html += row(lb.me, rest.length, 'sticky');
    $('#board').innerHTML = html;
  }

  // ------------------------------------------------------------ profile
  async function loadStats() { try { S.stats = await api('api/stats'); if (S.view === 'profile') renderProfile(); } catch { /* optional */ } }
  function renderProfile() {
    const me = S.me; if (!me) return;
    const li = levelInfo(me.score), stat = (v, k) => `<div class="stat"><b>${num(v)}</b><span>${esc(t(k))}</span></div>`;
    $('#profile-card').innerHTML = `
      <div class="pc-top"><span class="avatar">${esc(me.avatar)}</span><div><h1>${esc(me.name)}</h1><p>${esc(t('lvl', { n: li.level }))} · ${esc(li.title)}${me.streak >= 2 ? ` · 🔥 ${me.streak}` : ''}</p></div></div>
      <span class="xp"><span class="xp-fill" style="width:${li.pct}%"></span></span>
      <div class="pc-xp"><span>${num(me.score)} ★</span><span>${li.next ? esc(t('to_next', { n: num(li.next - me.score), l: li.level + 1 })) : esc(t('max_level'))}</span></div>
      <div class="stat-row">${stat(me.score, 's_points')}${stat(me.finds, 's_plants')}${stat(Object.keys(me.species).length, 's_species')}${stat(me.verifications, 's_confirm')}</div>`;
    $('#badge-grid').innerHTML = Object.keys(BADGES).map(b => `<div class="badge ${me.badges.includes(b) ? '' : 'locked'}"><i>${BADGES[b]}</i>${esc(t('b_' + b))}</div>`).join('');
    const st = S.stats;
    $('#community').innerHTML = st ? stat(st.total, 's_plants') + `<div class="stat"><b>${st.species_found}/${st.species_total}</b><span>${esc(t('s_species'))}</span></div>` + stat(st.players, 's_players') : '';
  }

  // ------------------------------------------------------------ navigation
  function show(view) {
    S.view = view;
    $$('.view').forEach(v => v.classList.toggle('active', v.id === 'view-' + view));
    $$('.tabbar button[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view));
    if (view === 'map') setTimeout(() => map && map.invalidateSize(), 0);
    if (view === 'collection') renderCollection();
    if (view === 'ranks') renderRanks();
    if (view === 'profile') { renderProfile(); loadStats(); }
  }
  function renderAll(bump) {
    renderHud(bump); renderGps(); renderPins();
    $('#radar').dataset.key = ''; renderRadar();
    if (S.view === 'collection') renderCollection();
    if (S.view === 'ranks') renderRanks();
    if (S.view === 'profile') renderProfile();
  }

  // ------------------------------------------------------------ onboarding
  function showOnboard() {
    const picks = ['date_palm', 'bougainvillea', 'taif_rose', 'samur', 'aloe', 'hibiscus', 'washingtonia'].map(id => S.byId[id]).filter(Boolean);
    const spots = [[6, 150], [30, 84], [50, 96], [62, 130], [84, 70], [16, 70], [-10, 120]];
    $('#onboard-art').innerHTML = '<div class="sun"></div><div class="dune"></div><div class="dune d2"></div>'
      + picks.map((p, i) => `<div style="position:absolute;left:${spots[i][0]}%;bottom:0;width:${spots[i][1]}px;height:${spots[i][1]}px">${plantArt(p).replace('<svg', `<svg style="--i:${i};width:100%;height:100%"`)}</div>`).join('');
    $('#avatars').innerHTML = AVATARS.map(a => `<button type="button" class="${a === S.avatar ? 'on' : ''}">${a}</button>`).join('');
    $$('#avatars button').forEach(b => b.onclick = () => { S.avatar = b.textContent; $$('#avatars button').forEach(x => x.classList.toggle('on', x === b)); SFX.tap(); });
    $('#onboard').hidden = false;
  }
  async function register() {
    const btn = $('#btn-start'), name = $('#name-input').value.trim();
    $('#onboard-err').textContent = '';
    if (name.length < 2) { $('#onboard-err').textContent = t('err_bad_name'); return; }
    btn.classList.add('busy');
    try {
      const res = await api('api/players', { body: { name, avatar: S.avatar } });
      S.token = localStorage.rq_token = res.token; S.me = res.me;
      $('#onboard').hidden = true; SFX.common(); enterGame();
    } catch (e) { $('#onboard-err').textContent = t('err_' + (T.en['err_' + e.code] ? e.code : 'server_error')); }
    btn.classList.remove('busy');
  }
  function enterGame() {
    $('#hud').hidden = false; $('#tabbar').hidden = false;
    renderHud(); map.invalidateSize(); startGeo(); loadFindings(); loadStats();
    if (S.cfg.demo) setTimeout(() => toast(t('demo_note')), 1200);
    setInterval(loadFindings, 30000);
    setInterval(() => { if (S.cap) updateCaptureGps(); }, 2000);
  }

  // ------------------------------------------------------------ boot
  async function boot() {
    applyI18n();
    $('#onboard-lang').onclick = () => setLang(S.lang === 'ar' ? 'en' : 'ar');
    $('#btn-lang').onclick = () => setLang(S.lang === 'ar' ? 'en' : 'ar');
    $('#btn-sound').onclick = () => { S.sound = !S.sound; localStorage.rq_sound = S.sound ? 'on' : 'off'; applyI18n(); SFX.tap(); };
    $('#btn-start').onclick = register;
    $('#name-input').onkeydown = e => { if (e.key === 'Enter') register(); };
    $('#scrim').onclick = closeSheet;
    $('#fab').onclick = () => { SFX.tap(); openCapture(); };
    $('#hud-me').onclick = () => show('profile');
    $('#photo-input').onchange = onPhotoPicked;
    $$('.tabbar button[data-view]').forEach(b => b.onclick = () => show(b.dataset.view));
    $$('#ranks-seg button').forEach(b => b.onclick = () => { S.period = b.dataset.period; renderRanks(); });
    initMap();
    try {
      [S.plants, S.cfg] = await Promise.all([fetch('plants.json').then(r => r.json()), api('api/config')]);
    } catch { toast(t('err_network')); return; }
    S.byId = Object.fromEntries(S.plants.map(p => [p.id, p]));
    loadExtra().catch(() => { /* loadFindings asks again when it meets an unknown species */ });
    if (S.token) {
      try { S.me = await api('api/me'); } catch (e) { if (e.code === 'unauthorized') { S.token = ''; localStorage.removeItem('rq_token'); } }
    }
    if (S.me) enterGame(); else if (S.token) toast(t('err_network')); else showOnboard();
  }
  boot();
})();
