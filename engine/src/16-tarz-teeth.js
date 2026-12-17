/* ---------- Teeth teması (16-tarz-teeth.js) ----------
   "Teeth" kinetik klibinin dili, herhangi bir şarkıya uyarlanmış hâli: krem ve koyu bordo zemin vuruşlarla yer değiştirir,
   üstte kâğıt greni. Her satırın sahnesi şarkının yapısından seçilir:
     satır   kıta satırı: eğik kalın yazı, söylenen kelime parlak ve zıplar, ötekiler soluk
     tek     hızlı / kısa satırlar: her kelime tek başına ekranı doldurur, zemin her kelimede döner ("kalp/aşk/heart/love"
             kelimelerinin arkasında kalp)
     sıvı    uzun tutulan son kelime: parlak bordo-krem degrade, serifli büyük yazı, çizilen kıvrım ve yıldızlar,
             satır satır dalgalanarak erir
     blok    nakarat satırı: BÜYÜK HARF iki satır, kelimeler aşağıdan yükselir
     roman   nakaratta tekrarlanan kelimeler: serifli satırlar alt alta
     final   nakaratın son satırı: her kelime dev, dikey uzamış pembe harfler, üstüne el yazısıyla silinerek yazılır;
             bölüm biterken yıldız patlamaları ve kalp
   Bölüm geçişleri beyaz yıldız patlamasıyla, şarkının ilk satırı büyüyen kalple açılır. */
const TEETH = {key: '', plan: [], layer: null, lc: null, grain: null, gp: null};
const TT_RED = '#680627', TT_DEEP = '#420015', TT_WHITE = '#ffefd5', TT_PINK = '#f49991';
const TT_F = {sans: '800 {s}px "Montserrat", "Arial Black", sans-serif', roman: '800 {s}px "Bodoni Moda", "Bodoni MT", Georgia, serif',
  tall: '400 {s}px "Anton", Impact, sans-serif', pen: '400 {s}px "Great Vibes", "Segoe Script", cursive'};
const ttFont = (k, s) => TT_F[k].replace('{s}', Math.max(1, s).toFixed(1));
const ttEase = x => 1 - Math.pow(1 - clamp(x, 0, 1), 4), ttSm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const TT_HEART = /^(kalp\w*|kalb\w*|yürek\w*|aşk\w*|sev\w*|heart\w*|love\w*)$/i;

// satır planı: şarkının bölümlerine bakarak her satıra bir sahne
function ttPlan(){
  const key = (M.key || '') + ':' + lineWords.length; if (TEETH.key === key) return TEETH.plan;
  TEETH.key = key; const plan = [];
  let prevCh = null, secIdx = -1;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length){ plan[li] = null; return; }
    const ch = isChorusLi(li), nx = lineWords.slice(li + 1).find(x => x && x.length), nxLi = nx ? lineWords.indexOf(nx) : -1;
    const gap = nx ? nx[0].t - lw[lw.length - 1].t : 3, newSec = ch !== prevCh || (li > 0 && lineWords[li - 1] && lineWords[li - 1].length && lw[0].t - lineWords[li - 1][lineWords[li - 1].length - 1].t > 5);
    if (newSec) secIdx++; prevCh = ch;
    const lastOfChorus = ch && (nxLi < 0 || !isChorusLi(nxLi)), n = lw.length, dur = lw[n - 1].t - lw[0].t, avg = n > 1 ? dur / (n - 1) : 1;
    const words = lw.map(w => (w.raw || '').toLocaleLowerCase(UPL).replace(/[^\p{L}\p{N}]/gu, ''));
    const rep = words.some((w, i) => w && words.indexOf(w) !== i);
    let mode;
    if (ch) mode = lastOfChorus ? 'final' : rep ? 'roman' : 'blok';
    else mode = (n <= 4 || avg < .3) ? 'tek' : 'satir';
    // kıtada uzun tutulan son kelime sıvıya döner (satırın sonundan sonraki boşlukta)
    const liquid = !ch && gap > 1.1 && (words[n - 1] || '').length >= 2 ? {t0: lw[n - 1].t + .25, t1: Math.min(lw[n - 1].t + .25 + 1.6, nx ? nx[0].t - EARLY - .1 : lw[n - 1].t + 2)} : null;
    plan[li] = {mode, liquid, newSec, sec: secIdx, first: plan.filter(Boolean).length === 0, end: nx ? nx[0].t - EARLY : lw[n - 1].t + 2.5};
  });
  TEETH.plan = plan; return plan;
}
function ttBg(VW, VH, dark){
  const a = g.createRadialGradient(VW * .49, VH * .48, 0, VW / 2, VH / 2, Math.hypot(VW, VH) * .54);
  a.addColorStop(0, dark ? '#820d30' : '#fff4dc'); a.addColorStop(1, dark ? '#410019' : '#ebcea9'); g.fillStyle = a; g.fillRect(0, 0, VW, VH);
}
function ttWord(c, s, font, x, y, color, outline, sx, sy){
  c.save(); c.translate(x, y); c.scale(sx || 1, sy || 1); c.font = font; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const m = c.measureText(s), b = ((m.actualBoundingBoxAscent || 0) - (m.actualBoundingBoxDescent || 0)) / 2;
  if (outline){ c.strokeStyle = color; c.lineWidth = outline; c.lineJoin = 'round'; c.strokeText(s, 0, b); } else { c.fillStyle = color; c.fillText(s, 0, b); }
  c.restore();
}
function ttHeart(c, x, y, z, color){
  if (!TEETH.hp) TEETH.hp = new Path2D('M0 0.46 C-.09 .37 -.5 .084 -.5 -.16 C-.5 -.455 -.17 -.56 0 -.32 C.17 -.56 .5 -.455 .5 -.16 C.5 .084 .09 .37 0 .46Z');
  c.save(); c.translate(x, y); c.scale(z, z); c.fillStyle = color; c.fill(TEETH.hp); c.restore();
}
function ttStar(c, x, y, r, col, n){
  n = n || 4; c.save(); c.translate(x, y); c.beginPath();
  for (let i = 0; i < n * 2; i++){ const a = i * Math.PI / n - Math.PI / 2, b = r * (i % 2 ? (n === 4 ? .21 : .49) : 1); c.lineTo(Math.cos(a) * b, Math.sin(a) * b); }
  c.closePath(); c.fillStyle = col; c.fill(); c.restore();
}
// kelimeler yan yana; söylenen parlak (mode 0: eğik, ötekiler soluk) ya da aşağıdan yükselir (mode 1)
function ttLine(c, ws, times, size, y, fk, mode, T, color, maxW){
  c.font = ttFont(fk, size); let widths = ws.map(w => c.measureText(w).width), gap = size * .26, tot = widths.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
  if (maxW && tot > maxW){ const k = maxW / tot; size *= k; c.font = ttFont(fk, size); widths = ws.map(w => c.measureText(w).width); gap = size * .26; tot = maxW; }
  let x = -tot / 2;
  ws.forEach((s, i) => {
    const q = T - times[i], e = ttEase(q / .18), w = widths[i], hi = q >= 0 && T < (times[i + 1] || 1e9);
    c.save(); c.translate(x + w / 2, y); if (mode === 0) c.transform(1, 0, -.21, 1, 0, 0);
    c.globalAlpha *= mode === 0 ? (q < 0 ? .22 : hi ? 1 : .49) : e;
    const k = 1 + .13 * Math.sin(Math.PI * clamp(q / .26, 0, 1));
    ttWord(c, s, ttFont(fk, size), 0, (1 - e) * size * (mode ? .65 : 0) - size * .09 * (hi ? 1 : 0), color, 0, k, k);
    c.restore(); x += w + gap;
  });
}
// satırı ekrana sığacak iki parçaya böler (dar ekranda)
function ttSplit(ws){ if (ws.length < 3) return [ws]; const h = Math.ceil(ws.length / 2); return [ws.slice(0, h), ws.slice(h)]; }
function ttLiquid(T, VW, VH, M, str, t0, t1){
  if (!TEETH.layer){ TEETH.layer = document.createElement('canvas'); TEETH.lc = TEETH.layer.getContext('2d'); }
  if (TEETH.layer.width !== VW || TEETH.layer.height !== VH){ TEETH.layer.width = VW; TEETH.layer.height = VH; }
  const c = TEETH.lc, q = T - t0, u = q / Math.max(.3, t1 - t0), e = ttEase(q / .19), f = ttSm((u - .52) / .48);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, VW, VH); c.save(); c.translate(VW / 2, VH / 2);
  const sc = M / 1000 * (.7 + e * .27 + u * .12); c.scale(sc, sc);
  const metal = c.createLinearGradient(-290, -70, 290, 90);
  ['#470118', '#901833', '#4a0113', '#410012', '#f59988', '#fff3ce', '#8c2335', '#410015', '#750023'].forEach((v, i) => metal.addColorStop(i / 8, v));
  let size = str.length <= 3 ? 242 : 171; c.font = ttFont('roman', size); const wd = c.measureText(str).width; if (wd > 860) size *= 860 / wd;
  ttWord(c, str, ttFont('roman', size), 0, 0, TT_DEEP, 2); ttWord(c, str, ttFont('roman', size), 0, 0, metal);
  if (!TEETH.sw) TEETH.sw = new Path2D('M-440 365 C-282 316 -365 50 -287 112 S-248 280 -155 180 C-65 79 72 33 115 119 C162 201 13 148 50 -6 S183 -109 77 -156 C-59 -216 93 -96 260 -146 Q475 -210 420 -96');
  for (const [col, w] of [[TT_DEEP, 12], [metal, 8], [TT_WHITE, 1.8]]){ c.lineWidth = w; c.strokeStyle = col; c.setLineDash([2000 * ttEase(u * 1.85), 2500]); c.stroke(TEETH.sw); }
  c.setLineDash([]); ttStar(c, 310, -96, 44 * e, TT_RED); ttStar(c, -318, 62, 26 * e, TT_RED);
  c.restore();
  // satır satır dalgalanarak erime (3 piksellik şeritler)
  for (let i = 0; i < VH; i += 3){ const v = (i - VH * .5) / M, dx = M * ((.006 + f * .05) * Math.sin(v * 29 - u * 7) + f * .028 * Math.sin(v * 48 + u * 6) + .04 * (1 - e) * Math.cos(v * 16)); g.drawImage(TEETH.layer, 0, i, VW, 3, dx, i, VW, 3); }
}
function drawTeeth(T, P, VW, VH, li){
  const plan = ttPlan(), M = Math.min(VW, VH * 1.65), wide = VW >= VH;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  // aktif satır: söylenen ya da sıvı anındaki
  let L0 = -1; for (let k = 0; k < lineWords.length; k++){ const lw = lineWords[k]; if (lw && lw.length && T >= lw[0].t - EARLY - .05) L0 = k; }
  const pl = L0 >= 0 ? plan[L0] : null, lw = L0 >= 0 ? lineWords[L0] : null;
  const times = lw ? lw.map(w => w.t - EARLY) : [], raw = lw ? lw.map(w => (w.raw || '').trim()).filter(Boolean) : [];
  let dark = false;
  const words = lw ? lw.map(w => (w.raw || '').trim()) : [];
  if (!pl){
    // söz başlamadan: büyüyen kalp nabız gibi atar
    ttBg(VW, VH, false); g.translate(VW / 2, VH / 2); ttHeart(g, 0, 0, M * .45 * (1 + .12 * Math.sin(15 * T) * (L.beat || .3)), TT_RED);
  } else if (pl.liquid && T >= pl.liquid.t0 && T < pl.liquid.t1){
    ttBg(VW, VH, false); ttLiquid(T, VW, VH, M, (words[words.length - 1] || '').toLocaleUpperCase(UPL), pl.liquid.t0, pl.liquid.t1);
  } else if (pl.mode === 'tek'){
    let j = 0; times.forEach((t0, k) => { if (T >= t0) j = k; });
    const s = words[j] || '', u = (T - times[j]) / Math.max(.15, (times[j + 1] || pl.end) - times[j]), k = .77 + .22 * ttEase(u * 4) + .065 * u, size = M * (.118 + (j % 7) * .009);
    dark = (L0 + j) % 2 === 0; ttBg(VW, VH, dark); g.translate(VW / 2, VH / 2); g.scale(k, k);
    const clean = s.toLocaleLowerCase(UPL).replace(/[^\p{L}]/gu, '');
    if (TT_HEART.test(clean)) ttHeart(g, 0, 0, M * .48, '#ecaa98');
    g.font = ttFont('sans', size); const wd = g.measureText(s).width, fit = Math.min(1, VW * .86 / k / Math.max(1, wd));
    ttWord(g, s.toLocaleLowerCase(UPL), ttFont('sans', size * fit), 0, (1 - ttEase(u * 4)) * M * .05, dark ? TT_WHITE : TT_RED, dark ? M * .004 : 0);
  } else if (pl.mode === 'satir'){
    dark = L0 % 2 === 0; ttBg(VW, VH, dark); g.translate(VW / 2, VH / 2);
    const k = .86 + .12 * ttEase((T - times[0]) / .35) + .03 * clamp(T - times[0], 0, 4); g.scale(k, k); g.globalAlpha = ttEase((T - times[0] + .1) / .16);
    const col = dark ? TT_WHITE : TT_RED, low = words.map(w => w.toLocaleLowerCase(UPL));
    if (wide) ttLine(g, low, times, M * .052 * 1.4, 0, 'sans', 0, T, col, VW * .86 / k);
    else { const [a, b] = ttSplit(low); ttLine(g, a, times.slice(0, a.length), M * .112, b ? -M * .075 : 0, 'sans', 0, T, col, VW * .9 / k); if (b) ttLine(g, b, times.slice(a.length), M * .094, M * .075, 'sans', 0, T, col, VW * .9 / k); }
  } else if (pl.mode === 'blok'){
    dark = true; ttBg(VW, VH, true); g.translate(VW / 2, VH / 2); const k = .85 + (T - times[0]) * .074; g.scale(k, k);
    const up = words.map(w => w.toLocaleUpperCase(UPL)), [a, b] = ttSplit(up);
    ttLine(g, a, times.slice(0, a.length), M * .084, b ? -M * .058 : 0, 'sans', 1, T, TT_WHITE, VW * .88 / k);
    if (b) ttLine(g, b, times.slice(a.length), M * .077, M * .058, 'sans', 1, T, TT_WHITE, VW * .88 / k);
  } else if (pl.mode === 'roman'){
    dark = true; ttBg(VW, VH, true); g.translate(VW / 2, VH / 2);
    const h = Math.min(.149 * M, .255 * VH), z = .98 + .03 * (T - times[0]); g.scale(z, z);
    // kelimeler üç satıra: tekrarlanan kelime kendi satırına iner
    const low = words.map(w => w.toLocaleLowerCase(UPL)), rows = [[]]; low.forEach((w, i) => { if (i && low.slice(0, i).includes(w) && rows.length < 3) rows.push([]); rows[rows.length - 1].push(i); });
    const y0 = -(rows.length - 1) * h * 1.08 / 2;
    rows.forEach((r, ri) => ttLine(g, r.map(i => low[i]), r.map(i => times[i]), h, y0 + ri * h * 1.08, 'roman', 1, T, TT_WHITE, VW * .9 / z));
  } else {   // final: her kelime dev
    let j = 0; times.forEach((t0, k) => { if (T >= t0) j = k; });
    const s = words[j] || '', u = T - times[j], k = ttEase(u / .19); dark = j % 3 === 1; ttBg(VW, VH, dark); g.translate(VW / 2, VH / 2);
    g.globalAlpha = .62; g.font = ttFont('tall', 200); const tw = g.measureText(s.toLocaleUpperCase(UPL)).width, sx = Math.min(M * (VW < VH ? .00225 : .00128), VW * .92 / Math.max(1, tw));
    ttWord(g, s.toLocaleUpperCase(UPL), ttFont('tall', 200), 0, 0, dark ? TT_PINK : TT_RED, 0, sx, Math.min(VH, VW * 1.55) * (.0045 + .001 * k + .00045 * Math.min(u, 2)));
    g.globalAlpha = 1; g.save(); g.rotate(-.15); g.beginPath(); g.rect(-M * .46, -VH / 2, M * .92 * ttEase(u / .42), VH); g.clip();
    g.font = ttFont('pen', M * (VW < VH ? .36 : .235)); const pw = g.measureText(s.toLocaleLowerCase(UPL)).width, pf = Math.min(1, VW * .9 / Math.max(1, pw));
    ttWord(g, s.toLocaleLowerCase(UPL), ttFont('pen', M * (VW < VH ? .36 : .235) * pf), 0, 0, dark ? TT_WHITE : TT_DEEP); g.restore();
    // bölüm biterken yıldız patlamaları ve kalp
    const e0 = pl.end - .55; if (T > e0){ const mx = Math.max(VW, VH); ttStar(g, 0, 0, mx * 1.85 * ttSm((T - e0) / .34), TT_RED, 5); if (T > e0 + .24) ttStar(g, 0, 0, mx * 2 * ttSm((T - e0 - .24) / .2), TT_WHITE, 5); if (T > e0 + .32) ttHeart(g, 0, 0, M * .45 * ttEase((T - e0 - .32) / .12), TT_RED); }
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  // bölüm geçişi: yeni bölümün ilk satırından hemen önce beyaz yıldız patlaması; şarkının ilk satırı kalple açılır
  const nxt = lineWords.findIndex((x, k) => k > L0 && x && x.length), np = nxt >= 0 ? plan[nxt] : null;
  if (np && np.newSec && pl && pl.mode !== 'final'){ const ts = lineWords[nxt][0].t - EARLY - .25; if (T > ts){ g.translate(VW / 2, VH / 2); ttStar(g, 0, 0, Math.max(VW, VH) * 2 * ttSm((T - ts) / .21), TT_WHITE, 5); g.setTransform(1, 0, 0, 1, 0, 0); } }
  if (pl && pl.first && T - times[0] < .9){ const q = T - times[0] + .2; g.translate(VW / 2, VH / 2); g.globalAlpha = 1 - ttSm((q - .5) / .4); ttHeart(g, 0, 0, M * .45 + Math.max(VW, VH) * 2.25 * ttSm(q / .7), TT_RED); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; }
  // kâğıt greni
  if (!TEETH.grain){ TEETH.grain = document.createElement('canvas'); TEETH.grain.width = TEETH.grain.height = 320; const x = TEETH.grain.getContext('2d'), d = x.createImageData(320, 320);
    for (let i = 0; i < d.data.length; i += 4){ const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 19; } x.putImageData(d, 0, 0); TEETH.gp = g.createPattern(TEETH.grain, 'repeat'); }
  const gs = Math.max(1, Math.min(VW, VH) / 900); g.translate((T * 1103 | 0) % 320 - 320, (T * 728 | 0) % 320 - 320); g.scale(gs, gs); g.fillStyle = TEETH.gp; g.fillRect(0, 0, VW / gs + 320, VH / gs + 320);
  g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
}
