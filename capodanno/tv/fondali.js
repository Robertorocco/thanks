// Scenografie disegnate a mano in SVG (1920x1080). Testo statico: qui non entra mai niente che arrivi dalla rete.
const K = '#0b0f26'; // contorno
const T = `stroke="${K}" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"`;
const T4 = `stroke="${K}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const seme = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const svg = (dentro, extra = '') => `<svg class="scenografia" viewBox="0 0 1920 1080" xmlns="http://www.w3.org/2000/svg" ${extra}>${dentro}</svg>`;

function stelle(n, w, h, s = 7) {
  const r = seme(s); let o = '';
  for (let i = 0; i < n; i++) { const g = r(); o += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h).toFixed(0)}" r="${(1 + g * 2.2).toFixed(1)}" fill="#fff4dc" opacity="${(.35 + r() * .6).toFixed(2)}"${g > .8 ? ' class="luccica"' : ''}/>`; }
  return o;
}
function luci(n, x0, x1, y0, y1, s = 3) {
  const r = seme(s); let o = '';
  for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * r() ** .8; o += `<rect x="${(x0 + (x1 - x0) * r()).toFixed(0)}" y="${y.toFixed(0)}" width="${r() > .7 ? 7 : 4}" height="4" rx="1" fill="${['#ffc83d', '#ffdf8a', '#ff9f1c', '#fff4dc'][Math.floor(r() * 4)]}"/>`; }
  return o;
}
// Vesuvio visto dal golfo: Gran Cono a destra, Monte Somma a sinistra. Origine in basso a sinistra, largo 1000, alto 330.
const PROFILO = 'M0,0 C120,-14 190,-70 270,-150 C310,-196 345,-222 380,-224 C410,-222 425,-196 455,-190 C490,-214 530,-290 566,-326 L590,-316 L612,-322 L640,-330 C690,-270 740,-176 820,-96 C880,-42 940,-12 1000,0 Z';
const vesuvio = (x, y, sc, base, ombra, tratto = T4) => `<g transform="translate(${x},${y}) scale(${sc})"><path d="${PROFILO}" fill="${base}" ${tratto}/><path d="M640,-330 C690,-270 740,-176 820,-96 C880,-42 940,-12 1000,0 L700,0 C720,-90 690,-150 650,-200 C640,-250 650,-290 640,-330 Z" fill="${ombra}"/><path d="M380,-224 C410,-222 425,-196 455,-190 C440,-130 450,-60 420,0 L330,0 C370,-80 400,-150 380,-224 Z" fill="${ombra}" opacity=".7"/></g>`;

const pigna = (x, y, s = 1) => `<g transform="translate(${x},${y}) scale(${s})"><path d="M-6,0 L-4,-90 L4,-90 L6,0 Z" fill="#4a2c1a" ${T4}/><path d="M-62,-86 C-64,-120 -30,-128 -16,-130 C0,-142 30,-134 36,-126 C62,-122 70,-104 60,-86 C30,-76 -34,-76 -62,-86 Z" fill="#1f5a4a" ${T4}/></g>`;

// ------------------------------------------------------------------ salotto
export function salotto() {
  const parete = Array.from({ length: 24 }, (_, i) => `<rect x="${i * 80 + 24}" y="0" width="32" height="500" fill="#6a3a78" opacity=".5"/>`).join('');
  const gigli = Array.from({ length: 72 }, (_, i) => { const x = (i % 24) * 80 + 80, y = 70 + Math.floor(i / 24) * 160 + (i % 2) * 80; return `<path d="M${x},${y} q10,-22 0,-34 q-10,12 0,34 m-3,-2 q-20,-4 -16,-20 q14,2 16,20 m6,0 q20,-4 16,-20 q-14,2 -16,20" fill="#8a529a" opacity=".55"/>`; }).join('');
  const assi = []; const r = seme(11);
  for (let i = -9; i <= 9; i++) assi.push(`<path d="M${960 + i * 118},552 L${960 + i * 235},1080" stroke="#6b3a1c" stroke-width="5"/>`);
  for (const [y, k] of [[592, 116], [650, 130], [712, 150], [800, 180], [920, 210]]) for (let i = -8; i < 9; i++) if (r() > .5) assi.push(`<path d="M${960 + i * k},${y} h${k}" stroke="#6b3a1c" stroke-width="5"/>`);
  const filo = 'M0,26 Q160,92 320,34 T640,34 T960,30 T1280,34 T1600,34 T1920,26';
  const bulbi = Array.from({ length: 30 }, (_, i) => { const x = 32 + i * 64, f = Math.sin((x % 640) / 640 * 6.283), y = 34 + f * 30; return `<g class="bulbo" style="animation-delay:${-(i % 4) * .45}s"><path d="M${x - 9},${y + 8} q9,30 18,0 z" fill="${['#ef3e4a', '#ffc83d', '#3ecf8e', '#4cc9f0'][i % 4]}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/><rect x="${x - 7}" y="${y - 2}" width="14" height="12" rx="3" fill="#2c3a35" stroke="${K}" stroke-width="4"/></g>`; }).join('');
  return svg(`
<defs>
  <linearGradient id="s-par" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4d2a63"/><stop offset="1" stop-color="#8a4a7e"/></linearGradient>
  <linearGradient id="s-pav" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7e4524"/><stop offset="1" stop-color="#b8743c"/></linearGradient>
  <linearGradient id="s-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1540"/><stop offset=".65" stop-color="#33327a"/><stop offset="1" stop-color="#7c4a92"/></linearGradient>
  <linearGradient id="s-mare" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a3f92"/><stop offset="1" stop-color="#141a4c"/></linearGradient>
  <radialGradient id="s-alone"><stop offset="0" stop-color="#fff1c4" stop-opacity=".75"/><stop offset=".5" stop-color="#ffd98a" stop-opacity=".25"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
  <clipPath id="s-fin"><rect x="86" y="118" width="480" height="372"/></clipPath>
</defs>
<rect width="1920" height="620" fill="url(#s-par)"/>${parete}${gigli}
<rect y="498" width="1920" height="56" fill="#8b4f28" ${T4}/><rect y="506" width="1920" height="10" fill="#b8743c"/>
<rect y="550" width="1920" height="530" fill="url(#s-pav)"/>${assi.join('')}<path d="M0,552 H1920" ${T}/>
<ellipse cx="960" cy="846" rx="860" ry="196" fill="#7d1c33" ${T}/><ellipse cx="960" cy="846" rx="812" ry="172" fill="#c03547"/>
<ellipse cx="960" cy="846" rx="770" ry="152" fill="none" stroke="#ffc83d" stroke-width="9" stroke-dasharray="26 18"/><ellipse cx="960" cy="846" rx="690" ry="124" fill="#a82a40"/>

<!-- finestra sul golfo -->
<g filter="none"><rect x="62" y="94" width="528" height="420" rx="6" fill="#e8d3a4" ${T}/>
<g clip-path="url(#s-fin)"><rect x="86" y="118" width="480" height="372" fill="url(#s-cielo)"/><g transform="translate(86,118)">${stelle(46, 480, 210, 5)}</g>
<circle cx="236" cy="172" r="24" fill="#fff4dc"/><circle cx="246" cy="166" r="21" fill="#171c4b"/></g></g>`)
    + '<div class="cielo-fuochi"></div>' + svg(`
<g id="s-golfo" clip-path="url(#s-fin)">${vesuvio(150, 408, .42, '#3d3480', '#2c2563')}${luci(40, 150, 566, 392, 408, 9)}
<rect x="86" y="408" width="480" height="90" fill="url(#s-mare)"/><g class="onde" stroke="#ffc83d" stroke-width="4" stroke-linecap="round" opacity=".65"><path d="M210,426 h22 M262,440 h40 M330,424 h16 M390,448 h50 M470,430 h24 M150,456 h34 M300,468 h26 M500,470 h30"/></g>
<path d="M86,430 C130,420 150,440 196,490 L86,490 Z" fill="#1c1c4c" ${T4}/>${luci(16, 90, 160, 446, 486, 21)}</g>
<path d="M326,118 V490 M86,268 H566" stroke="#e8d3a4" stroke-width="16"/><path d="M317,118 V490 M335,118 V490" stroke="${K}" stroke-width="4"/><path d="M86,260 H317 M335,260 H566 M86,277 H317 M335,277 H566" stroke="${K}" stroke-width="4"/><rect x="86" y="118" width="480" height="372" fill="none" ${T4}/>
<path d="M34,82 H620 L606,60 H48 Z" fill="#a5642f" ${T}/>
<path d="M52,88 C96,220 92,380 40,524 L128,524 C150,360 166,200 160,88 Z" fill="#d13c4b" ${T}/><path d="M86,92 C112,240 104,390 74,520 M122,92 C138,240 128,390 104,520" stroke="#9c2036" stroke-width="7" fill="none"/>
<path d="M602,88 C560,220 562,380 614,524 L526,524 C504,360 488,200 494,88 Z" fill="#d13c4b" ${T}/><path d="M568,92 C542,240 550,390 580,520 M532,92 C516,240 526,390 550,520" stroke="#9c2036" stroke-width="7" fill="none"/>
<rect x="40" y="508" width="574" height="26" rx="6" fill="#f3dfb6" ${T}/>
<g transform="translate(168,508)"><path d="M-34,-44 L34,-44 L24,0 L-24,0 Z" fill="#c8642e" ${T4}/><path d="M0,-44 C-14,-90 -44,-96 -48,-112 C-20,-114 -8,-90 0,-70 C2,-104 16,-124 38,-128 C38,-98 20,-84 4,-60" fill="#3ecf8e" ${T4}/></g>

<!-- alone e mobile della TV -->
<ellipse class="alone" cx="960" cy="330" rx="620" ry="420" fill="url(#s-alone)"/>
<rect x="640" y="588" width="640" height="86" rx="8" fill="#8b4f28" ${T}/><path d="M960,592 V670" ${T4}/><path d="M654,600 H948 M972,600 H1266" stroke="#b8743c" stroke-width="9" stroke-linecap="round"/><circle cx="930" cy="634" r="9" fill="#ffc83d" ${T4}/><circle cx="990" cy="634" r="9" fill="#ffc83d" ${T4}/>
<path d="M672,674 l-10,34 h30 l6,-34 M1248,674 l10,34 h-30 l-6,-34" fill="#6b3a1c" ${T4}/>
<!-- la TV -->
<path d="M900,46 L850,-4 M1020,46 L1078,-6" stroke="${K}" stroke-width="14" stroke-linecap="round"/><path d="M900,46 L850,-4 M1020,46 L1078,-6" stroke="#cfd6ff" stroke-width="6" stroke-linecap="round"/>
<path d="M910,52 a50,34 0 0 1 100,0 z" fill="#7a4520" ${T}/>
<rect x="690" y="44" width="540" height="548" rx="44" fill="#a5642f" ${T}/><rect x="704" y="56" width="512" height="30" rx="15" fill="#d08a4c" opacity=".7"/>
<rect x="722" y="68" width="476" height="456" rx="26" fill="#2b1a12" ${T}/>
<rect x="735" y="76" width="450" height="440" rx="14" fill="#ffffff"/>
<circle cx="762" cy="558" r="19" fill="#ffc83d" ${T4}/><path d="M762,558 l8,-13" ${T4}/><circle cx="816" cy="558" r="19" fill="#ffc83d" ${T4}/><path d="M816,558 l-13,-6" ${T4}/>
<path d="M1088,548 h78 M1088,560 h78 M1088,572 h78" ${T4}/>

<!-- parete destra: orologio, corno, mensola, albero -->
<g transform="translate(1388,196)"><circle r="78" fill="#a5642f" ${T}/><circle r="60" fill="#fff4dc" ${T4}/>${Array.from({ length: 12 }, (_, i) => `<path d="M0,-52 v9" stroke="${K}" stroke-width="5" transform="rotate(${i * 30})"/>`).join('')}<path d="M0,0 V-44" stroke="${K}" stroke-width="7" stroke-linecap="round" transform="rotate(-6)"/><path d="M0,0 V-28" stroke="${K}" stroke-width="9" stroke-linecap="round" transform="rotate(-3)"/><path class="secondi" d="M0,12 V-48" stroke="#ef3e4a" stroke-width="4" stroke-linecap="round"/><circle r="7" fill="${K}"/></g>
<g transform="translate(1540,96)"><path d="M0,0 v36" ${T4}/><path d="M-17,40 q17,-14 34,0 c6,44 -8,84 -46,112 c16,-36 12,-62 12,-112 z" fill="#ef3e4a" ${T4}/><path d="M-16,36 h32 v12 h-32 z" fill="#ffc83d" ${T4}/><path d="M4,60 q0,30 -10,50" stroke="#ff9aa2" stroke-width="6" fill="none" stroke-linecap="round"/></g>
<rect x="1290" y="430" width="290" height="22" rx="5" fill="#a5642f" ${T}/><path d="M1320,452 l0,24 l24,-24 M1550,452 l0,24 l-24,-24" fill="none" ${T4}/>
<g transform="translate(1346,430)"><path d="M-40,0 L-34,-44 H34 L40,0 Z" fill="#4cc9f0" ${T4}/><path d="M-42,-44 C-52,-92 52,-92 42,-44 Z" fill="#c8803a" ${T4}/><circle cx="-14" cy="-62" r="5" fill="${K}"/><circle cx="12" cy="-68" r="5" fill="${K}"/><circle cx="22" cy="-54" r="4" fill="${K}"/><path d="M-37,-22 h74" stroke="#fff4dc" stroke-width="8"/></g>
<g transform="translate(1440,430)"><path d="M-20,0 V-62 C-20,-84 -9,-86 -9,-124 H9 C9,-86 20,-84 20,-62 V0 Z" fill="#1f7a55" ${T4}/><path d="M-10,-124 h20 v-14 q-10,-10 -20,0 z" fill="#ffc83d" ${T4}/><rect x="-20" y="-50" width="40" height="30" fill="#ffc83d" ${T4}/></g>
<g transform="translate(1512,430)"><path d="M-13,-62 h26 l-3,34 q-10,10 -20,0 z" fill="#ffe08a" ${T4}/><path d="M0,-22 V-2 M-12,-2 h24" ${T4}/></g>
<g transform="translate(1748,640)"><path d="M-30,0 h60 l-8,-52 h-44 z" fill="#ef3e4a" ${T}/><path d="M-26,-40 L-150,-40 L-84,-150 L-122,-150 L-60,-256 L-92,-256 L0,-424 L92,-256 L60,-256 L122,-150 L84,-150 L150,-40 Z" fill="#23805c" ${T}/><path d="M0,-424 L92,-256 L60,-256 L122,-150 L84,-150 L150,-40 L60,-40 C70,-160 40,-300 0,-424 Z" fill="#17614a"/>
<path d="M-104,-128 Q0,-70 104,-140 M-70,-240 Q10,-190 74,-250 M-126,-56 Q0,-14 134,-62" stroke="#ffc83d" stroke-width="7" fill="none" stroke-linecap="round" stroke-dasharray="2 15"/>
${[[-64, -84, '#ef3e4a'], [20, -100, '#ffc83d'], [76, -76, '#4cc9f0'], [-30, -176, '#4cc9f0'], [48, -190, '#ef3e4a'], [-14, -290, '#ffc83d'], [22, -340, '#8d5bff'], [-96, -58, '#8d5bff']].map(([x, y, c]) => `<circle cx="${x}" cy="${y}" r="14" fill="${c}" ${T4}/>`).join('')}
<path class="luccica" d="M0,-470 l12,28 30,3 -23,20 7,30 -26,-16 -26,16 7,-30 -23,-20 30,-3 z" fill="#ffc83d" ${T4}/></g>
<path d="${filo}" fill="none" stroke="${K}" stroke-width="6"/>${bulbi}`);
}

// Le persone che guardano la TV, viste di spalle sul divano: sipario in primo piano, davanti agli invitati.
export function divano() {
  const orecchie = (c, r, y = 0) => `<circle cx="${-r}" cy="${y}" r="13" fill="${c}" ${T4}/><circle cx="${r}" cy="${y}" r="13" fill="${c}" ${T4}/>`;
  const busto = (c, w = 92, c2 = '#0000') => `<path d="M${-w},150 C${-w},70 ${-w * .6},52 -24,46 L24,46 C${w * .6},52 ${w},70 ${w},150 Z" fill="${c}" ${T}/><path d="M${w * .35},58 C${w * .8},70 ${w},90 ${w},150 h-34 C${w * .7},110 ${w * .6},80 ${w * .35},58 Z" fill="${K}" opacity=".18"/><path d="M-26,48 q26,20 52,0" fill="none" stroke="${c2}" stroke-width="9"/>`;
  const p = (x, y, s, rit, dentro, ruota = 0) => `<g transform="translate(${x},${y + 64}) scale(${s}) rotate(${ruota})"><g class="spettatore" style="animation-delay:${rit}s">${dentro}</g></g>`;
  return svg(`
${p(250, 962, 1, -.4, `${busto('#3e7cc9', 96, '#2b5a99')}<rect x="-18" y="26" width="36" height="34" fill="#d99a6c" ${T4}/>${orecchie('#eab083', 50, 0)}<ellipse cx="0" cy="-6" rx="50" ry="54" fill="#eab083" ${T}/><path d="M-50,-2 C-46,26 46,26 50,-2 C52,44 30,48 0,48 C-30,48 -52,44 -50,-2 Z" fill="#d9d4cf" ${T4}/><path d="M-18,-38 q14,-12 30,-4" stroke="#ffd7b0" stroke-width="8" fill="none" stroke-linecap="round"/>`)}
${p(520, 958, 1, -1.5, `${busto('#8d5bff', 100, '#6a3bd0')}<path d="M-34,40 h68 v20 h-68 z" fill="#d99a6c"/><ellipse cx="0" cy="0" rx="58" ry="56" fill="#cfd0dd" ${T}/><circle cx="0" cy="-58" r="30" fill="#cfd0dd" ${T}/><path d="M-14,-66 q14,-14 28,0 M-12,-52 q12,-10 24,0 M-40,-12 q40,-26 80,0 M-46,12 q46,-22 92,0" fill="none" stroke="#9a9cb4" stroke-width="6" stroke-linecap="round"/><path d="M-40,-74 L38,-46" stroke="${K}" stroke-width="13" stroke-linecap="round"/><path d="M-40,-74 L38,-46" stroke="#ffc83d" stroke-width="6" stroke-linecap="round"/>`)}
${p(806, 994, .74, -.9, `${busto('#3ecf8e', 84, '#249a66')}<rect x="-16" y="26" width="32" height="30" fill="#d99a6c" ${T4}/>${orecchie('#f0ba90', 48, 8)}<circle cx="0" cy="0" r="50" fill="#4a2a18" ${T}/><path d="M-30,30 q30,-14 60,0" stroke="#6b4128" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M-36,-34 L4,-138 L38,-32 Q0,-14 -36,-34 Z" fill="#ef3e4a" ${T}/><path d="M-22,-66 L22,-62 M-10,-96 L14,-94" stroke="#ffc83d" stroke-width="10"/><circle cx="4" cy="-140" r="14" fill="#ffc83d" ${T4}/>`, 4)}
${p(1112, 960, 1, -2.1, `${busto('#ff9f1c', 94, '#d97c06')}<path d="M-78,40 C-104,-10 -80,-66 -34,-70 C-10,-92 34,-84 46,-66 C88,-56 102,-4 76,42 C50,66 -50,66 -78,40 Z" fill="#2b1a22" ${T}/><path d="M-52,-20 q14,-22 30,-8 M-10,-46 q18,-18 32,0 M20,-8 q18,-18 34,2 M-40,22 q16,-18 32,0 M8,28 q16,-16 34,0" stroke="#5a3646" stroke-width="7" fill="none" stroke-linecap="round"/>`)}
${p(1400, 962, 1, -.2, `<g transform="translate(0,56)"><g class="brinda"><path d="M88,96 C130,70 128,10 122,-34" fill="none" stroke="${K}" stroke-width="42" stroke-linecap="round"/><path d="M88,96 C130,70 128,10 122,-34" fill="none" stroke="#c23b52" stroke-width="28" stroke-linecap="round"/><circle cx="122" cy="-44" r="19" fill="#eab083" ${T4}/><path d="M106,-62 l-6,-58 h44 l-6,58 q-16,12 -32,0 z" fill="#ffe08a" ${T4}/><path d="M102,-104 h40" stroke="#fff" stroke-width="6"/></g></g>${busto('#c23b52', 98, '#8c2136')}<rect x="-20" y="22" width="40" height="36" fill="#d99a6c" ${T4}/>${orecchie('#eab083', 50, 4)}<path d="M-52,6 C-60,-62 60,-62 52,6 C50,40 34,50 0,50 C-34,50 -50,40 -52,6 Z" fill="#5b3a1e" ${T}/><path d="M-22,48 q22,-16 44,0" stroke="#7c532f" stroke-width="7" fill="none"/>`)}
${p(1672, 962, 1, -1.2, `${busto('#4cc9f0', 92, '#2795bb')}<path d="M-54,-6 C-60,-70 60,-70 54,-6 C62,40 70,70 60,110 C30,124 -30,124 -60,110 C-70,70 -62,40 -54,-6 Z" fill="#c9762b" ${T}/><path d="M-26,-30 C-30,20 -34,60 -28,104 M0,-44 C2,20 0,60 2,112 M26,-30 C30,20 36,60 30,104" stroke="#8f4f17" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M-50,-26 Q0,-58 50,-26" stroke="${K}" stroke-width="20" fill="none"/><path d="M-50,-26 Q0,-58 50,-26" stroke="#ef3e4a" stroke-width="10" fill="none"/>`)}
<g transform="translate(0,34)"><path d="M70,1090 V1052 C70,1016 110,1008 160,1010 H1760 C1812,1008 1850,1016 1850,1052 V1090 Z" fill="#2f6b62" ${T}/><path d="M110,1030 H1810" stroke="#4b978b" stroke-width="9" stroke-linecap="round" stroke-dasharray="320 18"/>
${[390, 675, 960, 1245, 1530].map(x => `<circle cx="${x}" cy="1058" r="8" fill="#214f49" stroke="${K}" stroke-width="4"/>`).join('')}
</g><g transform="translate(960,1046) scale(.86)"><g class="gatto"><path d="M44,0 C70,-10 74,-50 58,-66" fill="none" stroke="${K}" stroke-width="24" stroke-linecap="round"/><path class="coda" d="M44,0 C70,-10 74,-50 58,-66" fill="none" stroke="#3b3f58" stroke-width="12" stroke-linecap="round"/><path d="M-38,4 C-44,-40 -26,-58 0,-58 C26,-58 48,-40 44,4 Z" fill="#3b3f58" ${T4}/><path d="M-30,-62 L-34,-104 L-12,-88 H12 L34,-104 L30,-62 C26,-40 -26,-40 -30,-62 Z" fill="#3b3f58" ${T4}/></g></g>`, 'id="divano"');
}

// ------------------------------------------------------------------ terrazza (007)
export function terrazza() {
  // Rosone di maiolica in prospettiva: tutto disegnato in un cerchio e schiacciato.
  const spicchi = (n, r1, r2, c1, c2) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, m = (a + b) / 2, f = (r, t) => `${(Math.cos(t) * r).toFixed(1)},${(Math.sin(t) * r).toFixed(1)}`; return `<path d="M${f(r1, a)} L${f(r2, m)} L${f(r1, b)} Z" fill="${i % 2 ? c1 : c2}" stroke="${K}" stroke-width="4" stroke-linejoin="round"/>`; }).join('');
  const petali = (n, r1, r2, w, c) => Array.from({ length: n }, (_, i) => `<path transform="rotate(${i * 360 / n})" d="M0,${-r1} C${w},${-(r1 + r2) / 2} ${w * .7},${-r2 * .96} 0,${-r2} C${-w * .7},${-r2 * .96} ${-w},${-(r1 + r2) / 2} 0,${-r1} Z" fill="${c}" stroke="${K}" stroke-width="4"/>`).join('');
  const righe = []; for (let i = -16; i <= 16; i++) righe.push(`<path d="M${960 + i * 86},318 L${960 + i * 260},1080"/>`); for (const y of [340, 372, 418, 482, 570, 690, 850]) righe.push(`<path d="M0,${y} H1920"/>`);
  const colonnine = Array.from({ length: 33 }, (_, i) => `<path d="M${i * 60 + 2},268 q-12,16 -3,30 q-14,10 -4,22 h24 q10,-12 -4,-22 q9,-14 -3,-30 z" fill="#cdb98f" stroke="${K}" stroke-width="4"/>`).join('');
  return svg(`
<defs><linearGradient id="t-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0c1138"/><stop offset=".7" stop-color="#2d2d78"/><stop offset="1" stop-color="#8b4c90"/></linearGradient>
<linearGradient id="t-pav" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f4a35"/><stop offset="1" stop-color="#cf7a4c"/></linearGradient>
<radialGradient id="t-buio" cx=".5" cy=".56" r=".72"><stop offset=".55" stop-color="#0b0f26" stop-opacity="0"/><stop offset="1" stop-color="#0b0f26" stop-opacity=".62"/></radialGradient></defs>
<rect width="1920" height="330" fill="url(#t-cielo)"/>${stelle(110, 1920, 200, 17)}
<circle cx="250" cy="84" r="42" fill="#fff4dc"/><circle cx="268" cy="74" r="38" fill="#141a48"/>`)
    + '<div class="cielo-fuochi"></div>'
    + svg(`${vesuvio(860, 274, .78, '#3a3180', '#292360')}
<rect y="262" width="1920" height="40" fill="#23286a"/>${luci(110, 0, 1920, 240, 270, 33)}<g stroke="#ffc83d" stroke-width="4" opacity=".5" stroke-linecap="round"><path d="M300,284 h40 M500,292 h60 M720,280 h30 M1010,288 h70 M1240,280 h36 M1500,290 h50 M1700,282 h30"/></g>
${pigna(90, 282, 1.25)}${pigna(1800, 282, 1.4)}${pigna(1690, 282, .9)}
${colonnine}<rect y="252" width="1920" height="20" fill="#f3dfb6" ${T4}/><rect y="318" width="1920" height="18" fill="#f3dfb6" ${T4}/>
<rect y="336" width="1920" height="744" fill="url(#t-pav)"/><g stroke="#7a3a28" stroke-width="4" opacity=".6">${righe.join('')}</g><path d="M0,336 H1920" ${T}/>
<g transform="translate(960,668) scale(1,.44)"><circle r="880" fill="${K}" opacity=".35" cy="26"/><circle r="860" fill="#f3dfb6" stroke="${K}" stroke-width="9"/>${spicchi(48, 846, 730, '#2a6fb5', '#ffc83d')}<circle r="724" fill="#fff4dc" stroke="${K}" stroke-width="6"/>${petali(24, 560, 712, 60, '#2a6fb5')}${petali(24, 585, 670, 26, '#ffc83d')}<circle r="548" fill="#f7e7c4" stroke="${K}" stroke-width="6"/>${petali(16, 330, 530, 74, '#3e9b6e')}${petali(16, 370, 480, 32, '#ffc83d')}<circle r="322" fill="#2a6fb5" stroke="${K}" stroke-width="7"/>${spicchi(24, 306, 240, '#ffc83d', '#fff4dc')}<circle r="236" fill="#1c3f7a" stroke="${K}" stroke-width="6"/></g>
<rect width="1920" height="1080" fill="url(#t-buio)"/>`);
}

// ------------------------------------------------------------------ far west alle falde del Vesuvio
export function west() {
  const casa = (x, w, h, col, tetto, extra = '') => `<g transform="translate(${x},800)"><rect x="0" y="${-h}" width="${w}" height="${h}" fill="${col}" ${T}/>${Array.from({ length: Math.floor(h / 44) }, (_, i) => `<path d="M8,${-h + 40 + i * 44} H${w - 8}" stroke="${K}" stroke-width="4" opacity=".25"/>`).join('')}<path d="M-16,${-h} h${w + 32} v-26 h-22 v-62 h${-(w - 12)} v62 h-22 z" fill="${tetto}" ${T}/>${extra}</g>`;
  const finestra = (x, y) => `<rect x="${x}" y="${y}" width="62" height="86" fill="#ffc83d" ${T4}/><path d="M${x + 31},${y} v86 M${x},${y + 43} h62" ${T4}/>`;
  return svg(`
<defs><linearGradient id="w-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b2a6e"/><stop offset=".4" stop-color="#d94c4e"/><stop offset=".75" stop-color="#ff9f3a"/><stop offset="1" stop-color="#ffd977"/></linearGradient>
<linearGradient id="w-terra" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d98a45"/><stop offset="1" stop-color="#9a4f28"/></linearGradient>
<radialGradient id="w-buio" cx=".5" cy=".6" r=".75"><stop offset=".5" stop-color="#1c0820" stop-opacity="0"/><stop offset="1" stop-color="#1c0820" stop-opacity=".7"/></radialGradient></defs>
<rect width="1920" height="780" fill="url(#w-cielo)"/><circle cx="960" cy="500" r="210" fill="#ffe9a8"/><circle cx="960" cy="500" r="250" fill="#ffe9a8" opacity=".25"/><circle cx="960" cy="500" r="310" fill="#ffe9a8" opacity=".15"/>
<g fill="#ffb35c" opacity=".7"><rect x="110" y="250" width="390" height="44" rx="22"/><rect x="40" y="280" width="250" height="38" rx="19"/><rect x="1370" y="168" width="370" height="42" rx="21"/><rect x="1270" y="196" width="260" height="36" rx="18"/></g>
<g class="pennacchio" fill="#7a3a5c" ${T4}><path d="M1000,350 C960,310 990,270 1030,276 C1020,220 1090,196 1122,232 C1150,180 1240,190 1236,250 C1280,262 1270,316 1226,312 C1200,346 1140,330 1120,310 C1090,336 1060,330 1046,352 Z"/></g>
${vesuvio(330, 760, 1.25, '#7c3352', '#5e2446', T)}
<path d="M1077,352 q12,60 -8,110 q22,10 12,70 q30,-40 22,-90 q22,-40 8,-92 z" fill="#ff7a2f" ${T4}/>
<path d="M0,740 C300,700 520,730 760,748 C1100,770 1500,700 1920,736 V820 H0 Z" fill="#a85a3a" ${T}/>
${casa(-40, 330, 430, '#b0653a', '#7a3d26', `<rect x="78" y="-400" width="190" height="74" rx="8" fill="#f3dfb6" ${T4}/><text x="173" y="-347" text-anchor="middle" font-family="Lilita One" font-size="50" fill="${K}">SALOON</text>${finestra(70, -290)}${finestra(206, -290)}<path d="M110,0 V-150 h110 V0" fill="#3a1c1c" ${T4}/><path d="M112,-34 V-120 q26,-20 52,0 v86 z M166,-34 V-120 q26,-20 52,0 v86 z" fill="#d08a4c" ${T4}/>`)}
${casa(1610, 350, 400, '#9c5836', '#6b3322', `<rect x="66" y="-372" width="200" height="74" rx="8" fill="#ef3e4a" ${T4}/><text x="166" y="-319" text-anchor="middle" font-family="Lilita One" font-size="50" fill="#fff4dc">PIZZA</text>${finestra(56, -262)}${finestra(204, -262)}<path d="M100,0 V-132 q55,-42 110,0 V0 z" fill="#3a1c1c" ${T4}/><path d="M118,0 q37,-74 74,0 z" fill="#ff7a2f"/><path d="M136,0 q19,-44 38,0 z" fill="#ffd977"/>`)}
<rect y="796" width="1920" height="284" fill="url(#w-terra)"/><path d="M0,798 H1920" ${T}/>
<g stroke="#7c3f22" stroke-width="7" stroke-linecap="round" opacity=".7"><path d="M180,872 h90 M420,1010 h150 M760,1046 h70 M1100,880 h60 M1300,1020 h170 M1620,900 h110 M60,990 h60 M1760,1040 h80 M620,866 h40"/></g>
<g fill="#b8683a" ${T4}><path d="M330,850 q20,-32 48,-6 q22,2 18,16 h-76 z M1500,872 q24,-36 52,-8 q26,4 20,20 h-84 z M1220,1052 q14,-22 34,-4 q14,2 12,12 h-54z"/></g>
<g transform="translate(400,800)" fill="none"><path d="M0,30 V-60 M-40,-34 L44,-52 M60,30 V-52 M-60,34 V-48 M-60,-30 L62,-26" stroke="${K}" stroke-width="22" stroke-linecap="round"/><path d="M0,30 V-60 M60,30 V-52 M-60,34 V-48 M-60,-30 L62,-26" stroke="#a5642f" stroke-width="10" stroke-linecap="round"/></g>
<rect width="1920" height="1080" fill="url(#w-buio)"/>`);
}

// ------------------------------------------------------------------ pista ad anello (misure in tv/corsa.js)
export function pista() {
  const anello = 'M450,926 H1470 A310,326 0 0 0 1470,274 H450 A310,326 0 0 0 450,926 Z';
  const folla = Array.from({ length: 64 }, (_, i) => `<circle cx="${i * 31 - 8}" cy="${118 + (i * 7) % 11}" r="17" fill="${['#ef3e4a', '#ffc83d', '#2f80d8', '#3ecf8e', '#ff8a3d', '#8d5bff'][(i * 5) % 6]}" ${T4}/>`).join('');
  return svg(`<defs><linearGradient id="r-cielo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b2f74"/><stop offset=".6" stop-color="#c8566a"/><stop offset="1" stop-color="#ffb35c"/></linearGradient></defs>
<rect width="1920" height="152" fill="url(#r-cielo)"/>${vesuvio(560, 122, .36, '#7c3352', '#5e2446')}<rect y="100" width="1920" height="60" fill="#232c63" ${T4}/>${folla}<rect y="134" width="1920" height="30" fill="#fff4dc" ${T4}/>
<rect y="158" width="1920" height="922" fill="#4c9a4a"/><g fill="#5bab55">${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 220 - 60},158 h110 l-60,922 h-130 z"/>`).join('')}</g><path d="M0,159 H1920" ${T}/>
<path d="${anello}" fill="#3f8a43" stroke="${K}" stroke-width="226"/><path d="${anello}" fill="none" stroke="#fff4dc" stroke-width="214"/><path d="${anello}" fill="none" stroke="${K}" stroke-width="204"/><path d="${anello}" fill="none" stroke="#c98a52" stroke-width="196"/><path d="${anello}" fill="none" stroke="#d8a468" stroke-width="104"/>
<g fill="none" stroke="#a86f3c" stroke-width="5" stroke-linecap="round" stroke-dasharray="46 130"><path d="${anello}" transform="translate(-48,-36) scale(1.050,1.058)"/><path d="${anello}"/><path d="${anello}" transform="translate(48,36) scale(.95,.942)" stroke-dasharray="30 170"/></g>`);
}

// ------------------------------------------------------------------ palco (vincitore e premio)
export function palcoscenico() {
  const raggi = Array.from({ length: 18 }, (_, i) => `<path transform="rotate(${i * 20})" d="M0,0 L-122,-1500 L122,-1500 Z" fill="${i % 2 ? '#38468f' : '#4a5bb5'}"/>`).join('');
  const pieghe = (x, v) => `<g transform="translate(${x},0) scale(${v},1)"><path d="M-20,-20 H330 C300,260 250,420 90,520 C120,760 100,900 60,960 H-20 Z" fill="#c42b3f" ${T}/><path d="M60,-10 C70,240 60,420 30,510 M140,-10 C140,220 120,400 60,500 M220,-10 C214,200 180,380 90,500 M20,540 C40,700 36,840 16,950" stroke="#8f1a30" stroke-width="12" fill="none" stroke-linecap="round"/><path d="M-20,494 C40,532 90,534 116,506 L104,548 C70,566 20,560 -20,540 Z" fill="#ffc83d" ${T4}/></g>`;
  const lampadine = Array.from({ length: 25 }, (_, i) => `<circle class="bulbo" style="animation-delay:${-(i % 3) * .3}s" cx="${i * 80}" cy="950" r="13" fill="#ffc83d" stroke="${K}" stroke-width="5"/>`).join('');
  return svg(`<defs><radialGradient id="p-buio" cx=".5" cy=".45" r=".75"><stop offset=".3" stop-color="#0b0f26" stop-opacity="0"/><stop offset="1" stop-color="#0b0f26" stop-opacity=".7"/></radialGradient></defs>
<rect width="1920" height="1080" fill="#38468f"/><g transform="translate(960,470)"><g class="raggi">${raggi}</g></g><rect width="1920" height="1080" fill="url(#p-buio)"/>
<path d="M0,760 H1920 V1080 H0 Z" fill="#a5642f" ${T}/><path d="M0,760 H1920 V790 H0 Z" fill="#c98549"/><g stroke="#7a4520" stroke-width="5">${Array.from({ length: 21 }, (_, i) => `<path d="M${960 + (i - 10) * 100},790 L${960 + (i - 10) * 160},934"/>`).join('')}</g>
<rect y="934" width="1920" height="150" fill="#7a1d33" ${T}/>${lampadine}
${pieghe(0, 1)}${pieghe(1920, -1)}<path d="M-20,-20 H1940 V60 C1780,120 1660,120 1600,64 C1500,130 1360,130 1280,64 C1180,130 1060,130 960,64 C860,130 740,130 640,64 C560,130 420,130 320,64 C260,120 140,120 -20,60 Z" fill="#c42b3f" ${T}/><path d="M-20,46 C140,106 260,106 320,50 C420,116 560,116 640,50 C740,116 860,116 960,50 C1060,116 1180,116 1280,50 C1360,116 1500,116 1600,50 C1660,106 1780,106 1940,46" fill="none" stroke="#ffc83d" stroke-width="10"/>`);
}

// ------------------------------------------------------------------ il cenone (tiro alla fune): si sta in piedi sulla tavola
const PANDORO = `<path d="M-70,0 L-56,-120 L-40,-168 L-18,-150 L0,-178 L18,-150 L40,-168 L56,-120 L70,0 Q0,22 -70,0 Z" fill="#f2b441" ${T}/><path d="M-28,6 L-20,-140 M28,6 L20,-140 M0,10 V-166" stroke="#c9822a" stroke-width="7" stroke-linecap="round"/><path d="M-58,-112 L-40,-168 L-18,-150 L0,-178 L18,-150 L40,-168 L58,-112 Q46,-88 36,-108 Q24,-74 10,-104 Q-4,-70 -18,-104 Q-32,-80 -40,-106 Q-50,-90 -58,-112 Z" fill="#fffaf0" ${T4}/>`;
const PANETTONE = `<path d="M-74,-84 C-108,-190 108,-190 74,-84 Z" fill="#9a5426" ${T}/><path d="M-30,-150 L-4,-134 L22,-152 M-8,-134 V-108" fill="none" stroke="#e0a05a" stroke-width="8" stroke-linecap="round"/><path d="M-76,-86 H76 L68,4 Q0,20 -68,4 Z" fill="#8d5bff" ${T}/><path d="M-73,-58 H73 L70,-24 H-70 Z" fill="#fff4dc"/><g fill="#ef3e4a" stroke="${K}" stroke-width="3"><circle cx="-46" cy="-112" r="8"/><circle cx="40" cy="-120" r="8"/><circle cx="4" cy="-160" r="7"/></g><g fill="#5a2c16"><circle cx="-20" cy="-108" r="6"/><circle cx="58" cy="-96" r="5"/><circle cx="-58" cy="-134" r="5"/></g>`;
export function cenone() {
  const quadri = []; for (let i = -14; i <= 14; i++) for (let j = 0; j < 6; j++) { if ((i + j) & 1) continue; const Y = [690, 726, 776, 842, 930, 1080], a = k => 960 + k * (66 + (Y[j] - 690) * .28), b = k => 960 + k * (66 + (Y[j + 1] - 690) * .28); if (Y[j + 1]) quadri.push(`<path d="M${a(i)},${Y[j]} H${a(i + 1)} L${b(i + 1)},${Y[j + 1]} H${b(i)} Z"/>`); }
  const filo = 'M0,20 Q240,120 480,28 T960,24 T1440,28 T1920,20';
  const bulbi = Array.from({ length: 26 }, (_, i) => { const x = 40 + i * 74, y = 30 + Math.abs(Math.sin(x / 480 * 3.1416)) * 40; return `<circle class="bulbo" style="animation-delay:${-(i % 4) * .45}s" cx="${x}" cy="${y}" r="11" fill="${['#ef3e4a', '#ffc83d', '#3ecf8e', '#4cc9f0'][i % 4]}" stroke="${K}" stroke-width="4"/>`; }).join('');
  const finestra = x => `<g transform="translate(${x},330)"><rect x="-110" y="0" width="220" height="250" rx="110" fill="#1b2158" ${T}/><g fill="#fff4dc"><circle cx="-40" cy="80" r="4"/><circle cx="30" cy="50" r="3"/><circle cx="60" cy="110" r="4"/><circle cx="-70" cy="140" r="3"/></g><path d="M0,0 V250 M-110,130 H110" stroke="#e8d3a4" stroke-width="12"/><rect x="-126" y="246" width="252" height="22" rx="6" fill="#f3dfb6" ${T4}/></g>`;
  const candela = (x, y, h) => `<g transform="translate(${x},${y})"><rect x="-13" y="${-h}" width="26" height="${h}" rx="5" fill="#fff4dc" ${T4}/><path class="alone" d="M0,${-h - 46} q18,22 0,40 q-18,-18 0,-40 z" fill="#ffc83d" ${T4}/><ellipse cy="2" rx="34" ry="11" fill="#c98549" ${T4}/></g>`;
  return svg(`<defs><linearGradient id="c-par" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#123b3f"/><stop offset="1" stop-color="#1f6a5c"/></linearGradient>
<linearGradient id="c-tav" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9dcc0"/><stop offset="1" stop-color="#fff4dc"/></linearGradient>
<radialGradient id="c-buio" cx=".5" cy=".6" r=".75"><stop offset=".55" stop-color="#0b0f26" stop-opacity="0"/><stop offset="1" stop-color="#0b0f26" stop-opacity=".6"/></radialGradient></defs>
<rect width="1920" height="700" fill="url(#c-par)"/><g fill="#0f3236" opacity=".5">${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 120 + 40}" y="0" width="40" height="600"/>`).join('')}</g>
${finestra(330)}${finestra(1590)}${finestra(960)}<rect y="600" width="1920" height="92" fill="#8b4f28" ${T}/><rect y="614" width="1920" height="12" fill="#b8743c"/>
<path d="M0,690 H1920 V1080 H0 Z" fill="url(#c-tav)" ${T}/><g fill="#d13c4b" opacity=".82">${quadri.join('')}</g>
${candela(700, 716, 92)}${candela(1220, 716, 92)}${candela(760, 712, 64)}${candela(1160, 712, 64)}
<g transform="translate(120,724) scale(1.05)">${PANDORO}</g><g transform="translate(1800,724) scale(1.05)">${PANETTONE}</g>
<path d="${filo}" fill="none" stroke="#1f7a55" stroke-width="20" stroke-linecap="round"/><path d="${filo}" fill="none" stroke="#2ea56f" stroke-width="8" stroke-dasharray="6 14" stroke-linecap="round"/>${bulbi}
<rect width="1920" height="1080" fill="url(#c-buio)"/>`);
}
// Il pentolone: dietro (bordo e lenticchie) e davanti (la pancia, che copre chi ci e' caduto). Origine al centro della bocca, largo 400.
export const pentola = davanti => davanti
  ? `<svg viewBox="-260 -120 520 280" class="oggetto"><path d="M-196,0 C-196,34 -130,54 0,54 C130,54 196,34 196,0 C206,70 178,136 0,140 C-178,136 -206,70 -196,0 Z" fill="#6f7ba6" ${T}/><path d="M-196,4 C-196,38 -130,58 0,58 C130,58 196,38 196,4" fill="none" stroke="#c9d2ee" stroke-width="12"/><path d="M-160,66 C-150,104 -110,122 -70,126" fill="none" stroke="#aeb9d6" stroke-width="12" stroke-linecap="round"/><path d="M-198,26 q-46,-6 -44,24 q4,28 52,22 M198,26 q46,-6 44,24 q-4,28 -52,22" fill="none" stroke="${K}" stroke-width="26" stroke-linecap="round"/><path d="M-198,26 q-46,-6 -44,24 q4,28 52,22 M198,26 q46,-6 44,24 q-4,28 -52,22" fill="none" stroke="#8d9ac0" stroke-width="12" stroke-linecap="round"/></svg>`
  : `<svg viewBox="-260 -120 520 280" class="oggetto"><ellipse rx="196" ry="52" fill="#8d9ac0" ${T}/><ellipse cy="6" rx="176" ry="42" fill="#5a3218" ${T4}/><ellipse cy="9" rx="164" ry="35" fill="#8a5426"/>${Array.from({ length: 46 }, (_, i) => { const a = i * 2.4, k = Math.sqrt(i / 46); return `<ellipse cx="${(Math.cos(a) * 150 * k).toFixed(0)}" cy="${(9 + Math.sin(a) * 29 * k).toFixed(0)}" rx="10" ry="5" fill="${['#b5702f', '#6b3a1c', '#c98549'][i % 3]}"/>`; }).join('')}<g class="bolle" fill="#c98549" stroke="${K}" stroke-width="4"><circle cx="-90" cy="8" r="13"/><circle cx="64" cy="-4" r="16"/><circle cx="110" cy="16" r="10"/><circle cx="-14" cy="22" r="12"/></g></svg>`;

// ------------------------------------------------------------------ oggetti di scena
const ogg = (vb, d, cls = '') => `<svg class="oggetto ${cls}" viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${d}</svg>`;
export const OGGETTI = {
  pandoro: () => ogg('-90 -190 180 220', PANDORO),
  panettone: () => ogg('-100 -190 200 220', PANETTONE),
  grancassa: () => ogg('-120 -120 240 240', `<circle r="104" fill="#ef3e4a" ${T}/>${Array.from({ length: 12 }, (_, i) => `<circle transform="rotate(${i * 30})" cx="0" cy="-90" r="8" fill="#ffc83d" ${T4}/>`).join('')}<circle r="76" fill="#fff4dc" ${T}/><path d="M0,-44 L10,-15 L41,-14 L16,5 L25,35 L0,17 L-25,35 L-16,5 L-41,-14 L-10,-15 Z" fill="#3ecf8e" ${T4}/>`),
  pausa: () => ogg('-50 -50 100 100', `<path d="M-20,-42 H20 L42,-20 V20 L20,42 H-20 L-42,20 V-20 Z" fill="#ef3e4a" ${T}/><path d="M-22,0 H22" stroke="#fff4dc" stroke-width="16"/>`),
  ciabatta: () => ogg('0 0 240 120', `<path d="M14,74 C6,40 48,30 92,40 C130,48 160,44 190,40 C226,36 236,62 226,80 C216,98 180,96 140,92 C90,88 24,104 14,74 Z" fill="#b8437a" ${T}/><path d="M18,64 C14,36 52,28 94,37 C130,45 160,40 190,36 C222,33 232,54 222,68 C212,82 180,80 140,76 C92,72 26,88 18,64 Z" fill="#ff76ad" ${T}/><path d="M112,76 C112,30 130,8 164,8 C200,8 222,30 224,64 C190,86 150,84 112,76 Z" fill="#4cc9f0" ${T}/><path d="M124,66 C126,40 140,22 164,20" fill="none" stroke="#c8f0ff" stroke-width="8" stroke-linecap="round"/><circle cx="176" cy="30" r="17" fill="#ffc83d" ${T4}/><circle cx="190" cy="42" r="12" fill="#ffc83d" ${T4}/><circle cx="162" cy="42" r="12" fill="#ffc83d" ${T4}/>`),
  acqua: () => ogg('0 0 160 200', `<path d="M22,16 H138 L122,178 Q80,196 38,178 Z" fill="#dff6ff" fill-opacity=".55" ${T}/><path d="M29,66 Q56,54 80,66 T131,66 L120,172 Q80,186 40,172 Z" fill="#4cc9f0"/><path d="M40,84 L48,160" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity=".8"/><circle cx="92" cy="110" r="8" fill="#dff6ff"/><circle cx="74" cy="140" r="6" fill="#dff6ff"/><path d="M22,16 H138 L122,178 Q80,196 38,178 Z" fill="none" ${T}/><path d="M100,14 L132,-14" stroke="#ef3e4a" stroke-width="12" stroke-linecap="round"/>`),
  shot: () => ogg('0 0 120 140', `<path d="M14,12 H106 L92,124 Q60,136 28,124 Z" fill="#fff4dc" fill-opacity=".5" ${T}/><path d="M20,50 H100 L91,112 Q60,122 29,112 Z" fill="#ffc83d"/><path d="M20,50 q20,-12 40,0 t40,0" fill="#ffe08a"/><path d="M32,62 l6,42" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M14,12 H106 L92,124 Q60,136 28,124 Z" fill="none" ${T}/>`),
  cuore: () => ogg('0 0 120 112', `<path d="M60,102 C8,66 4,40 12,24 C22,4 50,6 60,28 C70,6 98,4 108,24 C116,40 112,66 60,102 Z" fill="#ef3e4a" ${T}/><path d="M26,36 q2,-14 16,-14" stroke="#ffb3b8" stroke-width="9" fill="none" stroke-linecap="round"/>`),
  scudorotto: () => ogg('0 0 200 220', `<g class="mezzo-sx"><path d="M96,14 L82,60 L104,92 L78,130 L96,204 C44,178 16,130 16,40 C50,40 76,30 96,14 Z" fill="#4cc9f0" ${T}/></g><g class="mezzo-dx"><path d="M104,14 L92,60 L116,92 L90,130 L106,204 C156,178 184,130 184,40 C150,40 124,30 104,14 Z" fill="#2c93c4" ${T}/></g>`),
  moneta: () => ogg('0 0 140 140', `<circle cx="70" cy="70" r="60" fill="#ffc83d" ${T}/><circle cx="70" cy="70" r="44" fill="none" stroke="#ff9f1c" stroke-width="7"/><path d="M50,96 C54,60 60,50 70,40 C80,50 86,60 90,96 Z" fill="#ff9f1c"/>`),
  telefono: () => ogg('0 0 90 150', `<rect x="8" y="8" width="74" height="134" rx="14" fill="#232c63" ${T}/><rect x="17" y="24" width="56" height="94" rx="4" fill="#4cc9f0"/><circle cx="45" cy="130" r="5" fill="#fff4dc"/>`),
  spento: () => ogg('0 0 120 100', `<path d="M10,38 Q60,-6 110,38 M28,58 Q60,30 92,58" fill="none" stroke="#fff4dc" stroke-width="11" stroke-linecap="round"/><circle cx="60" cy="82" r="9" fill="#fff4dc"/><path d="M18,92 L102,8" stroke="#ef3e4a" stroke-width="12" stroke-linecap="round"/>`),
  persona: () => ogg('0 0 100 100', `<path d="M10,96 C10,62 30,56 50,56 C70,56 90,62 90,96 Z" fill="#ffc83d" ${T}/><circle cx="50" cy="32" r="25" fill="#ffc83d" ${T}/>`),
  rotola: () => ogg('0 0 120 120', `<circle cx="60" cy="60" r="50" fill="#b8743c" ${T}/><path d="M18,50 Q60,10 100,54 M20,76 Q66,110 104,60 M40,18 Q20,70 62,106 M80,16 Q104,60 66,104 M30,34 Q70,60 96,90 M90,32 Q50,60 28,92" fill="none" stroke="#6b3a1c" stroke-width="6" stroke-linecap="round"/>`),
  nessuno: () => ogg('0 0 120 120', `<circle cx="60" cy="60" r="48" fill="none" stroke="#fff4dc" stroke-width="14"/><path d="M28,92 L92,28" stroke="#fff4dc" stroke-width="14"/>`),
};
