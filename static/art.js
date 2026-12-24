/* Procedural plant illustrations: one SVG per growth form, coloured per species. */
(function () {
  const TRUNK = '#8a5a2b', TRUNK_D = '#6d4420';
  const bloom = (x, y, r, c, n = 5) => {
    let s = '';
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      s += `<circle cx="${(x + Math.cos(a) * r * 0.75).toFixed(1)}" cy="${(y + Math.sin(a) * r * 0.75).toFixed(1)}" r="${(r * 0.62).toFixed(1)}" fill="${c}"/>`;
    }
    return s + `<circle cx="${x}" cy="${y}" r="${(r * 0.42).toFixed(1)}" fill="#ffe27a"/>`;
  };
  const dots = (pts, r, c) => pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');
  const shade = 'fill="#000" opacity=".13"';
  const light = 'fill="#fff" opacity=".16"';

  const FORMS = {
    palm: (a, b) => `
      <path d="M47 93 Q44 62 51 38" stroke="${TRUNK}" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M45 84h6M45 74h6M46 64h6M47 54h6M49 45h5" stroke="${TRUNK_D}" stroke-width="1.6" stroke-linecap="round"/>
      <g fill="none" stroke="${a}" stroke-width="5.5" stroke-linecap="round">
        <path d="M51 38 Q30 18 9 32"/><path d="M51 38 Q32 30 17 54"/><path d="M51 38 Q72 16 92 28"/>
        <path d="M51 38 Q72 30 86 54"/><path d="M51 38 Q46 14 33 7"/><path d="M51 38 Q60 14 73 7"/>
      </g>
      <g fill="none" stroke="#fff" opacity=".22" stroke-width="1.6" stroke-linecap="round">
        <path d="M51 37 Q31 19 12 31"/><path d="M51 37 Q71 17 89 27"/><path d="M51 37 Q59 16 71 9"/>
      </g>
      ${b ? dots([[46, 44], [50, 47], [55, 45], [48, 50], [53, 50]], 2.6, b) : ''}`,
    fanpalm: (a, b) => `
      <path d="M50 93 L50 44" stroke="${TRUNK}" stroke-width="8" stroke-linecap="round"/>
      <path d="M41 60 Q50 44 59 60 Q50 54 41 60Z" fill="${b || '#b9a36a'}"/>
      <g stroke="${a}" stroke-width="4.5" stroke-linecap="round">
        ${[-80, -55, -30, -5, 20, 45, 70, 95, 120, 145, 170, 195, 220, 245].map(d => {
          const r = (d - 90) * Math.PI / 180;
          return `<path d="M50 36 L${(50 + Math.cos(r) * 30).toFixed(1)} ${(36 + Math.sin(r) * 26).toFixed(1)}"/>`;
        }).join('')}
      </g>
      <circle cx="50" cy="36" r="13" fill="${a}"/><circle cx="46" cy="32" r="6" ${light}/>`,
    tree: (a, b) => `
      <path d="M50 93 L50 58 M50 70 L38 56 M50 66 L62 54" stroke="${TRUNK}" stroke-width="6" stroke-linecap="round" fill="none"/>
      <circle cx="32" cy="46" r="18" fill="${a}"/><circle cx="68" cy="46" r="18" fill="${a}"/>
      <circle cx="50" cy="32" r="22" fill="${a}"/><circle cx="50" cy="52" r="16" fill="${a}"/>
      <circle cx="62" cy="52" r="16" ${shade}/><circle cx="42" cy="26" r="11" ${light}/>
      ${b ? dots([[30, 42], [44, 22], [60, 30], [70, 48], [50, 46], [36, 56], [62, 58], [54, 14]], 3, b) : ''}`,
    acacia: (a, b) => `
      <path d="M50 93 Q49 72 50 60 M50 68 Q36 58 26 46 M50 66 Q64 56 76 44" stroke="${TRUNK}" stroke-width="5" stroke-linecap="round" fill="none"/>
      <ellipse cx="50" cy="36" rx="42" ry="13" fill="${a}"/><ellipse cx="30" cy="42" rx="20" ry="8" fill="${a}"/>
      <ellipse cx="72" cy="42" rx="20" ry="8" fill="${a}"/><ellipse cx="50" cy="26" rx="26" ry="9" fill="${a}"/>
      <ellipse cx="56" cy="43" rx="34" ry="6" ${shade}/><ellipse cx="42" cy="26" rx="16" ry="4" ${light}/>
      ${b ? dots([[22, 38], [36, 28], [50, 34], [64, 26], [78, 38], [44, 42], [60, 40]], 3, b) : ''}`,
    conifer: (a, b) => `
      <path d="M50 94 L50 70" stroke="${TRUNK}" stroke-width="6" stroke-linecap="round"/>
      <path d="M50 6 Q72 40 70 78 Q50 88 30 78 Q28 40 50 6Z" fill="${a}"/>
      <path d="M50 6 Q72 40 70 78 Q60 83 52 84 Q60 46 50 6Z" ${shade}/>
      <path d="M46 20 Q38 40 38 60" stroke="#fff" opacity=".2" stroke-width="3" fill="none" stroke-linecap="round"/>
      ${b ? dots([[42, 40], [58, 52], [44, 64], [56, 30], [52, 72]], 2.8, b) : ''}`,
    shrub: (a, b) => `
      <ellipse cx="50" cy="90" rx="34" ry="4" fill="#000" opacity=".12"/>
      <circle cx="30" cy="66" r="20" fill="${a}"/><circle cx="70" cy="66" r="20" fill="${a}"/>
      <circle cx="50" cy="50" r="24" fill="${a}"/><circle cx="50" cy="72" r="18" fill="${a}"/>
      <circle cx="64" cy="70" r="18" ${shade}/>
      ${b ? [[28, 58, 6], [48, 40, 7], [70, 56, 6], [40, 68, 6], [60, 74, 5.5], [58, 52, 5], [24, 74, 4.5], [78, 74, 4.5], [38, 48, 4.5]]
        .map(([x, y, r]) => bloom(x, y, r, b)).join('') : ''}`,
    flower: (a, b) => `
      <path d="M50 94 Q48 74 50 54" stroke="${a}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M50 80 Q30 78 24 62 Q44 62 50 80Z" fill="${a}"/><path d="M50 72 Q70 70 77 54 Q57 54 50 72Z" fill="${a}"/>
      <g fill="${b}">${[0, 60, 120, 180, 240, 300].map(d => `<ellipse cx="50" cy="17" rx="12" ry="17" transform="rotate(${d} 50 36)"/>`).join('')}</g>
      <g fill="#fff" opacity=".2">${[30, 150, 270].map(d => `<ellipse cx="50" cy="20" rx="5" ry="11" transform="rotate(${d} 50 36)"/>`).join('')}</g>
      <circle cx="50" cy="36" r="8.5" fill="#ffd95a"/><circle cx="50" cy="36" r="4" fill="#e59a12"/>`,
    herb: (a, b) => `
      <g stroke="${a}" stroke-width="3.4" fill="none" stroke-linecap="round">
        <path d="M50 94 L50 26"/><path d="M50 94 Q38 70 28 46"/><path d="M50 94 Q62 70 72 46"/></g>
      <g fill="${a}">
        ${[[50, 30], [50, 46], [50, 62], [50, 78]].map(([x, y]) => `<ellipse cx="${x - 10}" cy="${y}" rx="10" ry="5.5" transform="rotate(-25 ${x - 10} ${y})"/><ellipse cx="${x + 10}" cy="${y}" rx="10" ry="5.5" transform="rotate(25 ${x + 10} ${y})"/>`).join('')}
        <ellipse cx="24" cy="46" rx="9" ry="5" transform="rotate(-50 24 46)"/><ellipse cx="34" cy="62" rx="9" ry="5" transform="rotate(20 34 62)"/>
        <ellipse cx="76" cy="46" rx="9" ry="5" transform="rotate(50 76 46)"/><ellipse cx="66" cy="62" rx="9" ry="5" transform="rotate(-20 66 62)"/>
      </g>
      <ellipse cx="50" cy="19" rx="7" ry="9" fill="${a}"/>
      ${b ? dots([[50, 14], [46, 20], [54, 20], [27, 40], [73, 40]], 3.2, b) : ''}`,
    succulent: (a, b) => `
      <ellipse cx="50" cy="91" rx="30" ry="4" fill="#000" opacity=".12"/>
      ${b ? `<path d="M52 60 L60 14" stroke="${a}" stroke-width="2.5"/>${dots([[60, 12], [57, 18], [63, 20], [58, 26]], 3.4, b)}` : ''}
      <g fill="${a}">
        <path d="M50 92 Q20 78 10 50 Q36 62 50 92Z"/><path d="M50 92 Q80 78 90 50 Q64 62 50 92Z"/>
        <path d="M50 92 Q28 66 28 34 Q46 56 50 92Z"/><path d="M50 92 Q72 66 72 34 Q54 56 50 92Z"/>
        <path d="M50 92 Q40 60 50 28 Q60 60 50 92Z"/>
      </g>
      <path d="M50 92 Q72 66 72 34 Q54 56 50 92Z M50 92 Q80 78 90 50 Q64 62 50 92Z" ${shade}/>
      <path d="M50 84 Q46 60 50 36" stroke="#fff" opacity=".28" stroke-width="2" fill="none"/>`,
    cactus: (a, b) => `
      <ellipse cx="50" cy="91" rx="28" ry="4" fill="#000" opacity=".12"/>
      <ellipse cx="50" cy="70" rx="17" ry="22" fill="${a}"/>
      <ellipse cx="30" cy="44" rx="13" ry="18" fill="${a}" transform="rotate(-24 30 44)"/>
      <ellipse cx="68" cy="42" rx="13" ry="18" fill="${a}" transform="rotate(22 68 42)"/>
      <ellipse cx="56" cy="72" rx="11" ry="19" ${shade}/>
      ${dots([[44, 62], [54, 72], [46, 80], [28, 40], [33, 50], [66, 38], [71, 48], [56, 58]], 1.2, '#fff')}
      ${b ? dots([[22, 26], [34, 24], [64, 22], [76, 26]], 5, b) : ''}`,
    grass: (a, b) => `
      <ellipse cx="50" cy="92" rx="26" ry="4" fill="#000" opacity=".12"/>
      <g fill="none" stroke="${a}" stroke-width="3.2" stroke-linecap="round">
        <path d="M50 92 Q48 50 50 16"/><path d="M50 92 Q36 56 22 30"/><path d="M50 92 Q64 56 78 30"/>
        <path d="M50 92 Q30 70 10 58"/><path d="M50 92 Q70 70 90 58"/><path d="M50 92 Q42 54 36 20"/><path d="M50 92 Q58 54 64 20"/>
      </g>
      ${b ? `<g stroke="${b}" stroke-width="6.5" stroke-linecap="round">
        <path d="M50 28 L50 12"/><path d="M27 39 L20 27"/><path d="M73 39 L80 27"/><path d="M38 31 L35 17"/><path d="M62 31 L65 17"/></g>` : ''}`,
  };

  window.plantArt = function (plant, cls = '') {
    const draw = FORMS[plant.form] || FORMS.tree;
    return `<svg class="plant-art ${cls}" viewBox="0 0 100 100" aria-hidden="true">${draw(plant.c1, plant.c2)}</svg>`;
  };
})();
