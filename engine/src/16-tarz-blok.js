/* ---------- Blok teması (16-tarz-blok.js) ----------
   Blok dünyası (MC tarzı): sahne düşük çözünürlükte çizilip pikselleri büyütülerek gösterilir.
   Gökyüzü kıtada gündüz, nakaratta gün batımı, uzun müzik arasında gece (yıldızlar); kare güneş/ay şarkıyla gökte ilerler,
   düz bulutlar kayar. Altta katmanlı arazi (çimen, toprak, taş, cevher noktaları, kübik ağaçlar) yavaşça kayar.
   Sözler: her harfin pikselleri birer blok olur; kelime söylenirken bloklar sütun sütun yukarıdan düşüp oturur,
   söylenen kelime altın rengine döner ve vuruşta zıplar. Satır biterken bloklar çatlar ve kırıntı olup dağılır. */
const BLK = {lr: null, lc: null, terr: null, tk: '', words: new Map(), key: '', plan: []};
const BLK_SKY = {gun: ['#79a6ff', '#c4dcff'], bat: ['#f0784a', '#ffd38c'], gece: ['#0b1030', '#24305c']};
const blkH = (i, s) => hash01(i * 7919 + (s || 0) * 104729);
const blkCol = (hx, d) => mixHex(hx, d > 0 ? '#ffffff' : '#000000', Math.abs(d));

// harf pikselleri: kelime piksel fontla küçük çizilir, eşikten geçen her nokta bir blok
function blkGlyphs(word){
  let r = BLK.words.get(word); if (r) return r;
  const c = document.createElement('canvas'), x = c.getContext('2d'), fs = 16.8;   // fontun pikseli 2 blok: harfler net ve okunaklı
  x.font = '500 ' + fs + 'px "Pixelify Sans", monospace'; const w = Math.ceil(x.measureText(word).width) + 2, h = 26;
  c.width = Math.max(1, w); c.height = h; x.font = '500 ' + fs + 'px "Pixelify Sans", monospace'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.fillText(word, 1, 20);
  const d = x.getImageData(0, 0, c.width, h).data, px = [];
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < c.width; xx++) if (d[(yy * c.width + xx) * 4 + 3] > 85) px.push([xx, yy]);   // düşük eşik: ö, ü, ı noktaları kaybolmasın
  let x1 = 0; px.forEach(p => { x1 = Math.max(x1, p[0]); });
  r = {px, w: Math.max(3, x1 + 1)}; if (BLK.words.size > 400) BLK.words.clear(); BLK.words.set(word, r); return r;
}
// arazi şeridi: bir kez çizilir (ekran boyutu değişince yeniden), sonra kaydırılır
function blkTerrain(W, H){
  const k = W + 'x' + H; if (BLK.tk === k) return BLK.terr; BLK.tk = k;
  const tw = W * 2, th = Math.round(H * .42), c = document.createElement('canvas'); c.width = tw; c.height = th; const x = c.getContext('2d');
  const T8 = 8, cols = Math.ceil(tw / T8);
  // arka tepeler (soluk)
  x.fillStyle = '#5c8a6a'; for (let i = 0; i < cols; i++){ const hh = Math.round(th * .55 + Math.sin(i * .21) * th * .12 + Math.sin(i * .07 + 2) * th * .1); x.fillRect(i * T8, th - hh, T8, hh); }
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(160,200,255,.35)'; x.fillRect(0, 0, tw, th); x.globalCompositeOperation = 'source-over';   // uzak tepeler soluk (yalnız tepelerin üstüne)
  // ön arazi: çimen, toprak, taş
  const top = [];
  for (let i = 0; i < cols; i++){
    const hh = Math.max(3, Math.round((th * .34 + Math.sin(i * .33) * th * .08 + Math.sin(i * .11 + 1) * th * .06) / T8)) * T8; top.push(th - hh);
    for (let y = th - hh; y < th; y += T8){
      const depth = (y - (th - hh)) / T8, base = depth === 0 ? '#5aa83a' : depth < 3 ? '#8a5a35' : '#7d7d7d';
      for (let py = 0; py < T8; py += 2) for (let pxx = 0; pxx < T8; pxx += 2){
        const n = blkH(i * 97 + y * 13 + py * 5 + pxx, 3); let col = blkCol(base, (n - .5) * .22);
        if (depth === 0 && py >= 4) col = blkCol('#8a5a35', (n - .5) * .2);   // çimenin altı toprak
        if (depth >= 3 && n > .965) col = ['#f2d25a', '#6fe0e8', '#d9483b', '#3a3a3a'][Math.floor(blkH(i + y, 9) * 4)];   // cevher noktaları
        x.fillStyle = col; x.fillRect(i * T8 + pxx, y + py, 2, 2);
      }
    }
    // kübik ağaç
    if (blkH(i, 5) > .9 && i > 1 && i < cols - 2){
      const y0 = th - hh; x.fillStyle = '#6b4a2b'; x.fillRect(i * T8 + 3, y0 - 20, 3, 20);
      for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++){ x.fillStyle = blkCol('#3f8a2e', (blkH(i * 31 + a * 7 + b, 6) - .5) * .3); x.fillRect(i * T8 - 6 + a * 5, y0 - 34 + b * 5, 5, 5); }
    }
  }
  BLK.terr = {c, th, top}; return BLK.terr;
}
// satır planı: her söz satırı bir sahne; satır sonraki satır gelince kırılır
function blkPlan(){
  const key = (M.key || '') + ':' + lineWords.length; if (BLK.key === key) return BLK.plan;
  BLK.key = key; const plan = [];
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return;
    const nx = lineWords.slice(li + 1).find(x => x && x.length), end = lw[lw.length - 1].t;
    plan.push({li, t0: lw[0].t - EARLY - .35, tb: nx ? Math.min(nx[0].t - EARLY - .1, end + 2.8) : end + 3, ch: isChorusLi(li)});
  });
  BLK.plan = plan; return plan;
}
function drawBlok(T, P, VW, VH, li){
  const portrait = VW < VH, W = portrait ? 216 : 384, H = Math.max(120, Math.round(W * VH / VW));
  if (!BLK.lr){ BLK.lr = document.createElement('canvas'); BLK.lc = BLK.lr.getContext('2d'); }
  if (BLK.lr.width !== W || BLK.lr.height !== H){ BLK.lr.width = W; BLK.lr.height = H; }
  const x = BLK.lc, plan = blkPlan(), dur = M.dur || 200;
  x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false;
  // gökyüzü: kıta gündüz, nakarat gün batımı, uzun arada gece
  const cur = plan.find(p => T >= p.t0 && T < p.tb + .4), chorus = cur ? cur.ch : false;
  const nextP = plan.find(p => p.t0 > T), gap = !cur && (!nextP || nextP.t0 - T > 2.5);
  const want = gap ? 2 : chorus ? 1 : 0; BLK.sky = BLK.sky == null ? want : BLK.sky + (want - BLK.sky) * .03;
  const prog = clamp(T / dur, 0, 1), d3 = b3dInit();
  if (d3){ b3dDraw(T, VW, VH, BLK.sky, prog, chorus); x.clearRect(0, 0, W, H); }
  else blkBg2d(x, T, W, H, prog, portrait);
  // ekrana: 3D yoksa 2D manzara pikselli büyütülür
  if (!d3){ g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(BLK.lr, 0, 0, VW, VH); g.restore(); g.imageSmoothingEnabled = true; }
  // sözler: Minecraft /title yazısı gibi, tam çözünürlükte keskin
  blkTitle(plan, cur, T, VW, VH);
  blkXP(plan, T, VW, VH, prog);
}
function blkBg2d(x, T, W, H, prog, portrait){
  const s0 = BLK.sky, A = s0 < 1 ? BLK_SKY.gun : BLK_SKY.bat, B = s0 < 1 ? BLK_SKY.bat : BLK_SKY.gece, u = s0 < 1 ? s0 : s0 - 1;
  const top = mixHex(A[0], B[0], u), bot = mixHex(A[1], B[1], u);
  for (let y = 0; y < H; y += 2){ x.fillStyle = mixHex(top, bot, y / H); x.fillRect(0, y, W, 2); }
  // yıldızlar
  const night = clamp(s0 - 1, 0, 1); if (night > .05) for (let i = 0; i < 60; i++){ x.globalAlpha = night * (.5 + .5 * Math.sin(T * 2 + i)); x.fillStyle = '#fff'; x.fillRect(Math.floor(blkH(i, 1) * W), Math.floor(blkH(i, 2) * H * .5), 1, 1); }
  x.globalAlpha = 1;
  // güneş / ay: şarkı boyunca gökte ilerler
  const sx = Math.round(W * (.1 + .8 * prog)), sy = Math.round(H * (.32 - .2 * Math.sin(Math.PI * prog))), ss = portrait ? 12 : 16, pul = Math.round((L.beat || 0) * 2);
  x.fillStyle = night > .5 ? 'rgba(220,230,255,.25)' : 'rgba(255,240,180,.35)'; x.fillRect(sx - ss / 2 - 3 - pul, sy - ss / 2 - 3 - pul, ss + 6 + pul * 2, ss + 6 + pul * 2);
  x.fillStyle = night > .5 ? '#e8ecf4' : '#fff3b0'; x.fillRect(sx - ss / 2, sy - ss / 2, ss, ss);
  if (night > .5){ x.fillStyle = '#c9cfdc'; x.fillRect(sx - 3, sy - 2, 3, 3); x.fillRect(sx + 2, sy + 3, 2, 2); }
  // bulutlar
  for (let i = 0; i < 6; i++){
    const cw = 24 + Math.floor(blkH(i, 4) * 34), cx = ((blkH(i, 3) * (W + 80) + T * (3 + i % 3)) % (W + 80)) - 60, cy = Math.round(H * (.06 + blkH(i, 7) * .22));
    x.fillStyle = night > .5 ? 'rgba(120,130,170,.6)' : 'rgba(255,255,255,.9)'; x.fillRect(Math.round(cx), cy, cw, 6); x.fillRect(Math.round(cx) + 6, cy - 4, cw - 14, 4);
  }
  // arazi (iki kez yan yana, kayar)
  const tr = blkTerrain(W, H), off = Math.floor((T * 6) % tr.c.width);
  x.drawImage(tr.c, -off, H - tr.th); x.drawImage(tr.c, tr.c.width - off, H - tr.th);
  if (night > 0){ x.fillStyle = 'rgba(5,10,40,' + (night * .45).toFixed(3) + ')'; x.fillRect(0, 0, W, H); }
}
function blkLine(x, p, T, W, H, shake){
  const lw = lineWords[p.li], ws = lw.map(w => (w.raw || '').trim()).filter(Boolean); if (!ws.length) return;
  const gl = ws.map(blkGlyphs), sp = 5;
  // blok boyutu: satır ekrana sığsın; sığmazsa iki satıra böl
  // satır ekrana sığsın: gerekirse 2-3 satıra bölünür (bloklar en az 2 piksel kalsın)
  const wid = r => r.reduce((a, i) => a + gl[i].w, 0) + sp * (r.length - 1), all = ws.map((_, i) => i);
  let rows = [all], B = 1;
  for (let k = 1; k <= Math.min(3, ws.length); k++){
    const rr = []; let i0 = 0; for (let j = 0; j < k; j++){ const n = Math.round((ws.length - i0) / (k - j)); rr.push(all.slice(i0, i0 + n)); i0 += n; }
    rows = rr; B = Math.min(2, Math.floor(W * .92 / Math.max(1, ...rows.map(wid)))); if (B >= 2) break;
  }
  B = Math.max(1, B);
  const lineH = 22 * B, y0 = Math.round(H * .42 - rows.length * lineH / 2) + shake, brk = T - p.tb;
  const mat = p.ch ? '#f0c64a' : '#b28a58', hot = p.ch ? '#fff2a8' : '#ffd34d';
  rows.forEach((r, ri) => {
    let cx = Math.round((W - wid(r) * B / B * B) / 2), yRow = y0 + ri * lineH;
    cx = Math.round((W - wid(r) * B) / 2);
    r.forEach(wi => {
      const w = lw[lw.findIndex((q, k) => k === wi)] || lw[wi], g0 = gl[wi], ts = (lw[wi] ? lw[wi].t : lw[0].t) - EARLY, nxt = lw[wi + 1] ? lw[wi + 1].t - EARLY : ts + .6;
      const singing = T >= ts && T < nxt + .15, bob = singing ? Math.round((L.beat || 0) * 2) : 0;
      g0.px.forEach(([px, py], bi) => {
        const id = p.li * 1000 + wi * 97 + bi, bx = cx + px * B, by = yRow + py * B - bob;
        if (brk > 0){
          // kırıntı: her blok kendi hızıyla savrulur, yerçekimiyle düşer
          const t = brk, vx = (blkH(id, 1) - .5) * 60, vy = -20 - blkH(id, 2) * 40, life = .7 + blkH(id, 3) * .5; if (t > life) return;
          x.globalAlpha = 1 - t / life; x.fillStyle = blkCol(mat, (blkH(id, 4) - .5) * .4);
          const sz = Math.max(1, Math.round(B * (1 - t / life * .5)));
          x.fillRect(Math.round(bx + vx * t), Math.round(by + vy * t + 90 * t * t), sz, sz); x.globalAlpha = 1; return;
        }
        // yerleşme: sütun sütun yukarıdan düşer, sekerek oturur
        const tb = ts + px * .005 + py * .002, a = (T - tb) / .28; if (a <= 0) return;
        const e = a >= 1 ? 1 : 1 - Math.pow(1 - a, 3) * Math.abs(Math.cos(a * Math.PI * 1.5)), dy = Math.round((1 - e) * -10 * B);
        const col = singing ? hot : T > nxt ? mat : blkCol(mat, -.08);
        x.fillStyle = 'rgba(20,14,8,.55)'; x.fillRect(bx - 1, by + dy - 1, B + 2, B + 2); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(bx + 1, by + dy + 2, B, B);   // koyu kenar: arka plan ne olursa olsun okunur
        x.fillStyle = col; x.fillRect(bx, by + dy, B, B);
        if (B >= 3){ x.fillStyle = blkCol(col, .35); x.fillRect(bx, by + dy, B, 1); x.fillStyle = blkCol(col, -.35); x.fillRect(bx, by + dy + B - 1, B, 1); x.fillRect(bx + B - 1, by + dy, 1, B); }
        // satır bitmeden çatlar
        const crack = (T - (p.tb - .3)) / .3; if (crack > 0 && blkH(id, 8) < crack * .8){ x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(bx + Math.floor(blkH(id, 9) * B), by + dy + Math.floor(blkH(id, 10) * B), 1, 1); }
      });
      cx += (g0.w + sp) * B;
    });
  });
}

/* --- 3D blok dünyası (three.js): nehir vadisi boyunca uçuş ---
   Kıvrılan bir nehir, iki yanında çayırlar, meşe ve huş korulukları, uzakta karlı dağlar; nehir kıyısında bacası tüten
   evli küçük bir köy. Koyun, inek, domuz ve tavuklar otluyor, kuş sürüleri geçiyor; gündüz polen, gece ateş böcekleri,
   ışığı yanan pencereler ve meşaleler; nakaratta havai fişekler. Dünya ileri yönde tekrar eder (kesintisiz döngü).
   Yalnız görünen yüzler örülür, köşelerde ortam gölgesi (AO) vardır; masaüstünde güneş gölgesi de düşer. */
const B3X = {X: 96, Y: 44, Z: 192, WL: 6};
const B3D = {ok: null};
const b3RX = z => Math.sin(z / B3X.Z * Math.PI * 2) * 7 + Math.sin(z / B3X.Z * Math.PI * 4 + 1) * 3;   // nehrin orta çizgisi
function b3N(x, z, s, seed){   // z yönünde periyodik değer gürültüsü
  const pz = B3X.Z / s, xi = Math.floor(x / s), zi = Math.floor(z / s), fx = x / s - xi, fz = z / s - zi;
  const h = (a, b) => blkH(a * 131 + (((b % pz) + pz) % pz) * 977, seed + s), sm = t => t * t * (3 - 2 * t);
  const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
  return (a + (b - a) * sm(fx)) * (1 - sm(fz)) + (c + (d - c) * sm(fx)) * sm(fz);
}
const b3SS = (a, b, t) => { t = clamp((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// doku atlası: 8x3 karo, her biri 16x16 piksel
function b3Atlas(){
  const c = document.createElement('canvas'); c.width = 128; c.height = 48; const x = c.getContext('2d');
  let ox = 0, oy = 0; const P = (i, j, col) => { x.fillStyle = col; x.fillRect(ox + i, oy + j, 1, 1); };
  const N = (base, amt, seed) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) P(i, j, blkCol(base, (blkH(i * 16 + j, seed) - .5) * amt)); };
  const band = (col, amt, seed, mn) => { for (let i = 0; i < 16; i++){ const d = mn + Math.floor(blkH(i, seed) * 3); for (let j = 0; j < d; j++) P(i, j, blkCol(col, (blkH(i * 9 + j, seed + 1) - .5) * amt)); } };
  const planks = (base, line, seed) => { N(base, .12, seed); for (let k = 0; k < 4; k++){ for (let i = 0; i < 16; i++) P(i, k * 4 + 3, line); P((k * 5 + 3) % 16, k * 4, line); P((k * 5 + 3) % 16, k * 4 + 1, line); P((k * 5 + 3) % 16, k * 4 + 2, line); } };
  const flower = (pet, mid, seed) => { for (let j = 7; j < 16; j++) P(7, j, '#3f7f2a'); P(6, 11, '#4f9a34'); P(5, 10, '#4f9a34'); P(8, 12, '#4f9a34'); P(9, 11, '#4f9a34');
    for (let i = 5; i <= 9; i++) for (let j = 3; j <= 7; j++) if (Math.abs(i - 7) + Math.abs(j - 5) <= 3) P(i, j, blkCol(pet, (blkH(i * 16 + j, seed) - .5) * .3)); P(7, 5, mid); };
  const T = [
    () => { N('#6aa84f', .35, 1); for (let k = 0; k < 18; k++) P(Math.floor(blkH(k, 31) * 16), Math.floor(blkH(k, 32) * 16), '#4e8a37'); },
    () => { N('#866043', .3, 2); band('#6aa84f', .3, 33, 3); },
    () => { N('#866043', .3, 3); for (let k = 0; k < 10; k++) P(Math.floor(blkH(k, 34) * 16), Math.floor(blkH(k, 35) * 16), k % 2 ? '#5d4128' : '#a07a58'); },
    () => { N('#7f7f7f', .22, 4); for (let k = 0; k < 9; k++){ const i = Math.floor(blkH(k, 36) * 13), j = Math.floor(blkH(k, 37) * 16), c = k % 3 ? '#686868' : '#999999'; for (let l = 0; l < 2 + k % 3; l++) P(i + l, j, c); } },
    () => { N('#dbd3a0', .12, 5); for (let k = 0; k < 10; k++) P(Math.floor(blkH(k, 38) * 16), Math.floor(blkH(k, 39) * 16), '#c4b982'); },
    () => N('#f4f8fb', .06, 6),
    () => { N('#7f7f7f', .22, 7); band('#f4f8fb', .06, 40, 3); },
    () => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) P(i, j, blkCol(i % 4 === 0 || i % 5 === 3 ? '#4a3620' : '#6b5133', (blkH(i * 16 + j, 8) - .5) * .25)); },
    () => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ const r = Math.max(Math.abs(i - 7.5), Math.abs(j - 7.5)); P(i, j, r > 6.5 ? '#5a4428' : Math.floor(r) % 2 ? '#b8945a' : '#9c7a46'); } },
    () => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ const n = blkH(i * 16 + j, 10); if (n > .17) P(i, j, blkCol('#3c7a28', (n - .55) * .6)); } },
    () => { N('#dcdad2', .08, 11); for (let k = 0; k < 9; k++){ const i = Math.floor(blkH(k, 41) * 13), j = Math.floor(blkH(k, 42) * 16); for (let l = 0; l < 2 + k % 2; l++) P(i + l, j, '#2e2e2e'); } },
    () => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ const n = blkH(i * 16 + j, 12); if (n > .17) P(i, j, blkCol('#80a845', (n - .55) * .55)); } },
    () => planks('#a2824e', '#6e5532', 13),
    () => { const pts = []; for (let k = 0; k < 10; k++) pts.push([blkH(k, 43) * 16, blkH(k, 44) * 16, blkH(k, 45)]);
      for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ let d1 = 99, d2 = 99, s0 = 0; pts.forEach(p => { for (const ox2 of [-16, 0, 16]) for (const oy2 of [-16, 0, 16]){ const d = Math.hypot(i + .5 - p[0] - ox2, j + .5 - p[1] - oy2); if (d < d1){ d2 = d1; d1 = d; s0 = p[2]; } else if (d < d2) d2 = d; } });
        P(i, j, d2 - d1 < 1.1 ? '#4a4a4a' : blkCol('#8a8a8a', (s0 - .5) * .35 + (blkH(i * 16 + j, 46) - .5) * .12)); } },
    () => { for (let i = 0; i < 16; i++){ P(i, 0, '#dfeff5'); P(i, 15, '#dfeff5'); P(0, i, '#dfeff5'); P(15, i, '#dfeff5'); } for (let k = 3; k < 7; k++){ P(k, k + 2, '#ffffff'); P(k + 1, k + 2, '#ffffff'); } },
    () => { const cs = ['#857d77', '#6d6560', '#9a928b', '#5a524d']; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) P(i, j, cs[Math.floor(blkH(i * 16 + j, 15) * 4)]); },
    () => flower('#d8322a', '#2b1a10', 16),
    () => flower('#f2d03a', '#d79a1a', 17),
    () => { for (let k = 0; k < 7; k++){ const x0 = 1 + k * 2 + Math.floor(blkH(k, 47) * 2), h = 6 + Math.floor(blkH(k, 48) * 9), lean = blkH(k, 49) > .5 ? 1 : -1; for (let j = 0; j < h; j++) P(clamp(x0 + (j > h * .6 ? lean : 0), 0, 15), 15 - j, blkCol('#5f9e3e', (blkH(k * 16 + j, 50) - .5) * .4)); } },
    () => planks('#5b3c22', '#3a2614', 19)
  ];
  T.forEach((f, k) => { ox = (k % 8) * 16; oy = Math.floor(k / 8) * 16; f(); });
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}
// blok kimlikleri: 1 çimen 2 toprak 3 taş 4 kum 5 kar 6 meşe kütük 7 meşe yaprak 8 huş kütük 9 huş yaprak 10 tahta 11 parke taş 12 cam 13 çakıl 14 çatı | 20 gelincik 21 karahindiba 22 uzun ot
const B3TILE = {1: [0, 1, 2], 2: [2, 2, 2], 3: [3, 3, 3], 4: [4, 4, 4], 5: [5, 6, 3], 6: [8, 7, 8], 7: [9, 9, 9], 8: [8, 10, 8], 9: [11, 11, 11], 10: [12, 12, 12], 11: [13, 13, 13], 12: [14, 14, 14], 13: [15, 15, 15], 14: [19, 19, 19], 20: 16, 21: 17, 22: 18};
function b3World(){
  const {Y, Z, WL} = B3X, X = B3X.X = APP ? 72 : 96, V = new Uint8Array(X * Y * Z), id = (x, y, z) => (z * Y + y) * X + x;
  const set = (x, y, z, v) => { z = ((z % Z) + Z) % Z; if (x >= 0 && x < X && y >= 0 && y < Y) V[id(x, y, z)] = v; };
  const get = (x, y, z) => { z = ((z % Z) + Z) % Z; return x < 0 || x >= X || y < 0 ? 1 : y >= Y ? 0 : V[id(x, y, z)]; };
  const H = new Int16Array(X * Z), res = new Uint8Array(X * Z), hi = (x, z) => (((z % Z) + Z) % Z) * X + x;
  for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++){
    const n1 = b3N(x, z, 16, 3), n2 = b3N(x, z, 6, 5), d = Math.abs(x - X / 2 - b3RX(z)), m = b3SS(20, 44, d);
    const hp = WL + 1 + n1 * 4 + n2 * 1.5 + m * (8 + n1 * 20 + n2 * 6), bank = b3SS(3, 8, d);
    H[hi(x, z)] = Math.min(Y - 10, Math.round(WL - 2 + (hp - WL + 2) * bank));
  }
  // köy: nehir kıyısında üç ev
  const houses = [];
  [[34, 1], [98, -1], [160, 1]].forEach(([hz, s]) => {
    const hx = Math.round(X / 2 + b3RX(hz) + s * 13);
    let sum = 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) sum += H[hi(hx + a, hz + b)];
    const hg = Math.max(WL + 1, Math.round(sum / 49));
    for (let a = -5; a <= 5; a++) for (let b = -5; b <= 5; b++){ H[hi(hx + a, hz + b)] = hg; res[hi(hx + a, hz + b)] = 1; }
    houses.push({hx, hz, hg, s});
  });
  // arazi doldurma ve üst bloklar
  for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++){
    const h = H[hi(x, z)], top = h < WL - 1 ? 13 : h <= WL ? 4 : h >= 25 ? 5 : h >= 18 && blkH(x * 7 + z * 13, 51) > .35 ? 3 : 1;
    for (let y = 0; y <= h; y++) V[id(x, y, z)] = y === h ? top : (top === 1 && h - y <= 3) ? 2 : (top === 4 && h - y <= 2) ? 4 : 3;
  }
  // evler
  const win = [], torch = [], chim = [];
  houses.forEach(({hx, hz, hg, s}) => {
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++){
      set(hx + a, hg, hz + b, 11);
      const edge = Math.abs(a) === 3 || Math.abs(b) === 3, corner = Math.abs(a) === 3 && Math.abs(b) === 3;
      for (let y = hg + 1; y <= hg + 3; y++) set(hx + a, y, hz + b, edge ? (corner ? 6 : 10) : 0);
    }
    set(hx - s * 3, hg + 1, hz, 0); set(hx - s * 3, hg + 2, hz, 0);   // kapı nehre bakar
    [[-1, 3], [1, 3], [-1, -3], [1, -3]].forEach(([a, b]) => { set(hx + a, hg + 2, hz + b, 12); win.push([hx + a, hg + 2, hz + b]); });
    [[3 * s, -1], [3 * s, 1]].forEach(([a, b]) => { set(hx + a, hg + 2, hz + b, 12); win.push([hx + a, hg + 2, hz + b]); });
    for (let k = 0; k <= 4; k++) for (let a = -(4 - k); a <= 4 - k; a++) for (let b = -(4 - k); b <= 4 - k; b++) set(hx + a, hg + 4 + k, hz + b, 14);
    for (let y = hg + 4; y <= hg + 8; y++) set(hx + 2 * s, y, hz + 2, 11);
    chim.push([hx + 2 * s, hg + 9, hz + 2]);
    torch.push([hx - s * 4, hg + 1, hz - 1.5], [hx - s * 4, hg + 1, hz + 1.5]);
    for (let t = 4; t < 20; t++){ const px = hx - s * t; if (H[hi(px, hz)] <= WL) break; set(px, H[hi(px, hz)], hz, 13); res[hi(px, hz)] = 1; }
  });
  // ağaçlar ve otlar
  for (let z = 0; z < Z; z++) for (let x = 2; x < X - 2; x++){
    const h = H[hi(x, z)], i = hi(x, z); if (res[i] || V[id(x, h, z)] !== 1) continue;
    const d = Math.abs(x - X / 2 - b3RX(z)), forest = b3N(x, z, 24, 9), r = blkH(x * 61 + z * 7, 15);
    if (d > 8 && r > (forest > .55 ? .955 : .992)){
      const birch = blkH(x + z * 3, 16) > .6, th = (birch ? 5 : 4) + Math.floor(blkH(x * 3 + z, 17) * 2), lg = birch ? 8 : 6, lf = birch ? 9 : 7;
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = th - 2; c <= th + 1; c++){
        if (Math.abs(a) + Math.abs(b) > (c >= th ? 2 : 3) || (Math.abs(a) === 2 && Math.abs(b) === 2)) continue;
        if (get(x + a, h + c, z + b) === 0) set(x + a, h + c, z + b, lf);
      }
      for (let y = 1; y <= th; y++) set(x, h + y, z, lg);
      continue;
    }
    const q = blkH(x * 17 + z * 29, 18);
    if (q < .2) set(x, h + 1, z, 22); else if (q < .225) set(x, h + 1, z, 20); else if (q < .245) set(x, h + 1, z, 21);
  }
  return {V, H, X, Y, Z, get, hi, win, torch, chim, houses, res};
}
function b3Mesh(w){
  const {X, Y, Z, V, get} = w, solid = [], plant = [];
  const F = [
    {n: [-1, 0, 0], k: 1, c: [[0, 1, 0, 0, 1], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 1, 1, 0]]},
    {n: [1, 0, 0], k: 1, c: [[1, 1, 1, 0, 1], [1, 0, 1, 0, 0], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]]},
    {n: [0, -1, 0], k: 2, c: [[1, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 0, 0, 1, 1], [0, 0, 0, 0, 1]]},
    {n: [0, 1, 0], k: 0, c: [[0, 1, 1, 1, 1], [1, 1, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 0, 0, 0]]},
    {n: [0, 0, -1], k: 1, c: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 1, 0, 1, 1]]},
    {n: [0, 0, 1], k: 1, c: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1]]}
  ];
  const see = (me, nb) => nb === 0 || nb >= 20 || ((nb === 7 || nb === 9 || nb === 12) && nb !== me);
  const occ = (x, y, z) => { const v = get(x, y, z); return v > 0 && v < 20 && v !== 12 ? 1 : 0; };
  const UV = (t, u, v) => [((t % 8) * 16 + .05 + u * 15.9) / 128, 1 - (Math.floor(t / 8) * 16 + .05 + (1 - v) * 15.9) / 48];
  const AO = [.5, .68, .84, 1];
  const mk = () => ({p: [], n: [], u: [], c: [], i: []}), S = mk(), Pm = mk();
  for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++){
    const b = V[(z * Y + y) * X + x]; if (!b) continue;
    const wx = x - X / 2;
    if (b >= 20){
      const t = B3TILE[b], base = Pm.p.length / 3, j = blkH(x * 5 + z, 19) * .3 - .15;
      [[0, 0, 1, 1], [0, 1, 1, 0]].forEach(([ax, az, bx, bz], q) => {
        const b0 = Pm.p.length / 3;
        [[ax, 0, az, 0, 0], [bx, 0, bz, 1, 0], [ax, 1, az, 0, 1], [bx, 1, bz, 1, 1]].forEach(([cx, cy, cz, u, v]) => {
          Pm.p.push(wx + .15 + cx * .7 + j, y + cy * .95, z + .15 + cz * .7 - j); Pm.n.push(0, 1, 0); Pm.u.push(...UV(t, u, v)); Pm.c.push(1, 1, 1); });
        Pm.i.push(b0, b0 + 1, b0 + 2, b0 + 2, b0 + 1, b0 + 3);
      });
      continue;
    }
    for (const f of F){
      const [nx, ny, nz] = f.n; if (!see(b, get(x + nx, y + ny, z + nz))) continue;
      const t = B3TILE[b][f.k], b0 = S.p.length / 3, ao = [];
      const ax = nx ? 1 : 0, axes = nx ? [1, 2] : ny ? [0, 2] : [0, 1];
      for (const [cx, cy, cz, u, v] of f.c){
        const cc = [cx, cy, cz], e1 = [0, 0, 0], e2 = [0, 0, 0];
        e1[axes[0]] = cc[axes[0]] ? 1 : -1; e2[axes[1]] = cc[axes[1]] ? 1 : -1;
        const bx = x + nx, by = y + ny, bz = z + nz;
        const s1 = occ(bx + e1[0], by + e1[1], bz + e1[2]), s2 = occ(bx + e2[0], by + e2[1], bz + e2[2]), co = occ(bx + e1[0] + e2[0], by + e1[1] + e2[1], bz + e1[2] + e2[2]);
        const a = s1 && s2 ? 0 : 3 - s1 - s2 - co; ao.push(a);
        S.p.push(wx + cx, y + cy, z + cz); S.n.push(nx, ny, nz); S.u.push(...UV(t, u, v)); const sh = AO[a]; S.c.push(sh, sh, sh);
      }
      if (ao[0] + ao[3] > ao[1] + ao[2]) S.i.push(b0, b0 + 1, b0 + 3, b0, b0 + 3, b0 + 2); else S.i.push(b0, b0 + 1, b0 + 2, b0 + 2, b0 + 1, b0 + 3);
    }
  }
  const G = m => { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g2.setAttribute('normal', new THREE.Float32BufferAttribute(m.n, 3));
    g2.setAttribute('uv', new THREE.Float32BufferAttribute(m.u, 2)); g2.setAttribute('color', new THREE.Float32BufferAttribute(m.c, 3)); g2.setIndex(m.i); return g2; };
  return {solid: G(S), plant: G(Pm)};
}
// hayvanlar: kutulardan, yürüyüşte bacaklar sallanır, dururken otlar
function b3Mob(kind){
  const L2 = c => new THREE.MeshLambertMaterial({color: c}), box = (w, h, d, m, x, y, z, par) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; (par || grp).add(o); return o; };
  const grp = new THREE.Group(), head = new THREE.Group(), legs = [];
  const K = {
    koyun: {body: '#ecebe6', skin: '#d8b49a', leg: '#d8b49a', bw: .8, bh: .75, bd: 1.15, lh: .55, hs: .5},
    inek: {body: '#5b3a24', skin: '#5b3a24', leg: '#4a2f1d', bw: .85, bh: .8, bd: 1.35, lh: .6, hs: .55},
    domuz: {body: '#f0a6a6', skin: '#f0a6a6', leg: '#e59494', bw: .75, bh: .6, bd: 1.0, lh: .35, hs: .5},
    tavuk: {body: '#f4f4f0', skin: '#f4f4f0', leg: '#e8b030', bw: .35, bh: .35, bd: .45, lh: .3, hs: .3}
  }[kind];
  const by = K.lh + K.bh / 2;
  box(K.bw, K.bh, K.bd, L2(K.body), 0, by, 0);
  if (kind === 'inek'){ box(.3, .3, .5, L2('#f2f0ea'), K.bw / 2 + .001, by + .1, .1); box(.3, .25, .4, L2('#f2f0ea'), -K.bw / 2 - .001, by - .05, -.25); }
  head.position.set(0, by + K.bh * .35, K.bd / 2); grp.add(head);
  box(K.hs, K.hs, K.hs * .9, L2(kind === 'koyun' ? '#ecebe6' : K.skin), 0, 0, K.hs * .4, head);
  if (kind === 'koyun') box(K.hs * .8, K.hs * .7, .05, L2(K.skin), 0, -.03, K.hs * .87, head);
  if (kind === 'domuz') box(.25, .17, .08, L2('#e0848a'), 0, -.08, K.hs * .88, head);
  if (kind === 'inek'){ box(.3, .15, .06, L2('#c99a84'), 0, -.15, K.hs * .87, head); box(.08, .14, .08, L2('#e8e2d0'), .2, .3, .3, head); box(.08, .14, .08, L2('#e8e2d0'), -.2, .3, .3, head); }
  if (kind === 'tavuk'){ box(.12, .07, .12, L2('#f0a020'), 0, -.02, K.hs * .55 + .05, head); box(.06, .1, .05, L2('#d02020'), 0, -.12, K.hs * .55, head); }
  const eye = L2('#111111'); box(.06, .06, .02, eye, K.hs * .28, .06, K.hs * .87, head); box(.06, .06, .02, eye, -K.hs * .28, .06, K.hs * .87, head);
  const lm = L2(K.leg), lw = kind === 'tavuk' ? .06 : .22;
  (kind === 'tavuk' ? [[.08, 0], [-.08, 0]] : [[K.bw / 2 - lw / 2, K.bd / 2 - lw / 2], [-(K.bw / 2 - lw / 2), K.bd / 2 - lw / 2], [K.bw / 2 - lw / 2, -(K.bd / 2 - lw / 2)], [-(K.bw / 2 - lw / 2), -(K.bd / 2 - lw / 2)]]).forEach(([lx, lz]) => {
    const pv = new THREE.Group(); pv.position.set(lx, K.lh, lz); grp.add(pv); box(lw, K.lh, lw, lm, 0, -K.lh / 2, 0, pv); legs.push(pv); });
  return {grp, head, legs, kind};
}
function b3Init(){
  if (B3D.ok !== null) return B3D.ok;
  try {
    if (!window.THREE) throw 0;
    const r = new THREE.WebGLRenderer({antialias: !APP, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
    r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; B3D.r = r;
    B3D.shadow = !APP; if (B3D.shadow){ r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; }
    const sc = new THREE.Scene(); B3D.sc = sc; B3D.cam = new THREE.PerspectiveCamera(62, 16 / 9, .3, 220);
    sc.fog = new THREE.Fog('#c4dcff', 30, APP ? 85 : 115);
    const w = b3World(), m = b3Mesh(w), atlas = b3Atlas(); B3D.w = w;
    const mat = new THREE.MeshLambertMaterial({map: atlas, vertexColors: true, alphaTest: .5});
    const pmat = new THREE.MeshLambertMaterial({map: atlas, vertexColors: true, alphaTest: .5, side: THREE.DoubleSide});
    // dünya iki kopya (ileri yönde kesintisiz döngü)
    B3D.copies = [0, 1].map(k => { const gr = new THREE.Group(); gr.position.z = k * w.Z;
      const a = new THREE.Mesh(m.solid, mat); a.castShadow = a.receiveShadow = true; gr.add(a);
      const b = new THREE.Mesh(m.plant, pmat); b.receiveShadow = true; gr.add(b); sc.add(gr); return gr; });
    // su
    const wc = document.createElement('canvas'); wc.width = wc.height = 16; const wx = wc.getContext('2d');
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ wx.fillStyle = blkCol('#3a6ad0', (blkH(i * 16 + j, 60) - .5) * .18 + (j % 5 === 0 && blkH(i, 61) > .5 ? .12 : 0)); wx.fillRect(i, j, 1, 1); }
    const wt = new THREE.CanvasTexture(wc); wt.magFilter = wt.minFilter = THREE.NearestFilter; wt.generateMipmaps = false; wt.colorSpace = THREE.SRGBColorSpace;
    wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(w.X, w.Z * 2); B3D.wt = wt;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(w.X, w.Z * 2), new THREE.MeshLambertMaterial({map: wt, transparent: true, opacity: .82}));
    water.rotation.x = -Math.PI / 2; water.position.set(0, B3X.WL + .86, w.Z); water.receiveShadow = true; sc.add(water);
    // pencere ışıkları ve meşaleler (her kopyada)
    const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,220,140,1)'); gr.addColorStop(.4, 'rgba(255,170,60,.45)'); gr.addColorStop(1, 'rgba(255,150,40,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
    B3D.winMat = new THREE.MeshBasicMaterial({color: '#ffcf6a', transparent: true, opacity: 0, fog: false});
    B3D.glowMat = new THREE.PointsMaterial({map: glowTex, size: 3.2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending});
    const stick = new THREE.MeshLambertMaterial({color: '#6b5133'}), flame = new THREE.MeshBasicMaterial({color: '#ffb640'});
    const gpos = [];
    w.win.forEach(([x, y, z]) => gpos.push(x - w.X / 2 + .5, y + .5, z + .5));
    w.torch.forEach(([x, y, z]) => gpos.push(x - w.X / 2 + .5, y + .75, z + .5));
    B3D.copies.forEach(gr => {
      w.win.forEach(([x, y, z]) => { const o = new THREE.Mesh(new THREE.BoxGeometry(.86, .86, .86), B3D.winMat); o.position.set(x - w.X / 2 + .5, y + .5, z + .5); gr.add(o); });
      w.torch.forEach(([x, y, z]) => { const s1 = new THREE.Mesh(new THREE.BoxGeometry(.14, .6, .14), stick); s1.position.set(x - w.X / 2 + .5, y + .3, z + .5); gr.add(s1);
        const f = new THREE.Mesh(new THREE.BoxGeometry(.18, .18, .18), flame); f.position.set(x - w.X / 2 + .5, y + .66, z + .5); gr.add(f); });
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gpos, 3)); gr.add(new THREE.Points(gg, B3D.glowMat));
    });
    // baca dumanı
    const smk = new THREE.MeshLambertMaterial({color: '#d8d8d8', transparent: true, opacity: .55, depthWrite: false});
    B3D.smoke = []; w.chim.forEach(c => { for (let k = 0; k < 7; k++){ const o = new THREE.Mesh(new THREE.BoxGeometry(.5, .5, .5), smk); sc.add(o); B3D.smoke.push({o, c, k}); } });
    // hayvanlar
    const kinds = ['koyun', 'koyun', 'koyun', 'inek', 'inek', 'domuz', 'domuz', 'tavuk', 'tavuk', 'tavuk'];
    B3D.mobs = [];
    for (let k = 0, tries = 0; B3D.mobs.length < (APP ? 14 : 22) && tries < 4000; tries++){
      const z = Math.floor(blkH(tries, 70) * w.Z), side = blkH(tries, 71) > .5 ? 1 : -1, d = 9 + blkH(tries, 72) * 14, x = Math.round(w.X / 2 + b3RX(z) + side * d);
      if (x < 4 || x > w.X - 5) continue; const h = w.H[w.hi(x, z)]; if (h <= B3X.WL || h > 15 || w.res[w.hi(x, z)] || w.get(x, h, z) !== 1 || w.get(x, h + 2, z)) continue;
      const kind = kinds[k++ % kinds.length], mob = b3Mob(kind); mob.x0 = x; mob.z0 = z; mob.ph = blkH(tries, 73) * 6.28; mob.R = 1.5 + blkH(tries, 74) * 2.5; mob.sp = .12 + blkH(tries, 75) * .1;
      sc.add(mob.grp); B3D.mobs.push(mob);
    }
    // kuşlar
    const bm = new THREE.MeshBasicMaterial({color: '#2a2a32', side: THREE.DoubleSide}); B3D.birds = [];
    for (let i = 0; i < 9; i++){ const gr = new THREE.Group(), body = new THREE.Mesh(new THREE.BoxGeometry(.25, .2, .6), bm); gr.add(body);
      const wl = new THREE.Group(), wr = new THREE.Group(); [wl, wr].forEach((wg, s2) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(.8, .35), bm); p.rotation.x = -Math.PI / 2; p.position.x = s2 ? .4 : -.4; wg.add(p); gr.add(wg); });
      sc.add(gr); B3D.birds.push({gr, wl, wr, i}); }
    // bulutlar
    const cl = []; for (let i = 0; i < 40; i++){ const cx = (blkH(i, 80) - .5) * 200, cz = blkH(i, 81) * w.Z, cw = 6 + Math.floor(blkH(i, 82) * 12), cd = 4 + Math.floor(blkH(i, 83) * 8);
      for (let a = 0; a < cw; a += 2) for (let b = 0; b < cd; b += 2) if (blkH(i * 97 + a * 13 + b, 84) > .22) cl.push([cx + a, 46, cz + b]); }
    const cgeo = new THREE.BoxGeometry(2, 1, 2), cmat = new THREE.MeshLambertMaterial({color: '#ffffff', emissive: '#aaaaaa', transparent: true, opacity: .88, fog: false}), m4 = new THREE.Matrix4();
    B3D.clouds = [0, 1, 2].map(() => { const im = new THREE.InstancedMesh(cgeo, cmat, cl.length); cl.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); im.setMatrixAt(i, m4); }); sc.add(im); return im; });
    // ışıklar, güneş, ay, yıldızlar
    B3D.hemi = new THREE.HemisphereLight('#cfe3ff', '#6b5a3a', .95); sc.add(B3D.hemi);
    B3D.dir = new THREE.DirectionalLight('#ffffff', 1.5); sc.add(B3D.dir); sc.add(B3D.dir.target);
    if (B3D.shadow){ const sh = B3D.dir.shadow; B3D.dir.castShadow = true; sh.mapSize.set(1024, 1024); Object.assign(sh.camera, {left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 260}); sh.bias = -.0008; sh.normalBias = .04; }
    const sq = (c, s2) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(s2, s2), new THREE.MeshBasicMaterial({color: c, fog: false})); sc.add(o); return o; };
    B3D.sun = sq('#fff3b0', 16); B3D.moon = sq('#e8ecf4', 11);
    const sp = new Float32Array(700 * 3); for (let i = 0; i < 700; i++){ const u = blkH(i, 23) * 2 - 1, th = blkH(i, 24) * 6.283, rr = Math.sqrt(1 - u * u); sp[i * 3] = rr * Math.cos(th) * 200; sp[i * 3 + 1] = Math.abs(u) * 200; sp[i * 3 + 2] = rr * Math.sin(th) * 200; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    B3D.stars = new THREE.Points(sg, new THREE.PointsMaterial({color: '#ffffff', size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0})); sc.add(B3D.stars);
    // havada uçuşanlar: gündüz polen, gece ateş böceği
    const NF = 160, fp = new Float32Array(NF * 3), fc = new Float32Array(NF * 3), fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('color', new THREE.BufferAttribute(fc, 3));
    B3D.flies = new THREE.Points(fg, new THREE.PointsMaterial({size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); sc.add(B3D.flies);
    // havai fişekler (nakarat)
    B3D.fw = [0, 1, 2, 3].map(() => { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3));
      const p = new THREE.Points(g2, new THREE.PointsMaterial({size: 3, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending})); sc.add(p); return p; });
    B3D.ok = true;
  } catch (e){ console.warn('blok 3d', e); B3D.ok = false; }
  return B3D.ok;
}
const b3dInit = b3Init;
function b3dDraw(T, VW, VH, sky, prog, chorus){
  const r = B3D.r, w = B3D.w, k = APP ? .7 : 1, rw = Math.max(160, Math.round(VW * k)), rh = Math.max(90, Math.round(VH * k)), Z = w.Z, WL = B3X.WL;
  const cs = r.getSize(new THREE.Vector2()); if (cs.x !== rw || cs.y !== rh){ r.setSize(rw, rh, false); B3D.cam.aspect = rw / rh; B3D.cam.updateProjectionMatrix(); }
  const night = clamp(sky - 1, 0, 1), sunset = 1 - Math.abs(clamp(sky, 0, 2) - 1), day = 1 - night;
  const A = sky < 1 ? BLK_SKY.gun : BLK_SKY.bat, Bc = sky < 1 ? BLK_SKY.bat : BLK_SKY.gece, u = sky < 1 ? sky : sky - 1;
  const bg = mixHex(A[1], Bc[1], u), top = mixHex(A[0], Bc[0], u);
  B3D.sc.background = new THREE.Color(mixHex(top, bg, .5)); B3D.sc.fog.color.set(bg);
  B3D.ch = (B3D.ch || 0) + ((chorus ? 1 : 0) - (B3D.ch || 0)) * .03; const ch = B3D.ch, beat = L.beat || 0;
  // kamera nehir boyunca ilerler
  const cz = (T * 3.2) % Z, cx = b3RX(cz) + Math.sin(T * .13) * 1.6, cy = WL + 11 + ch * 2.5 + Math.sin(T * .37) * .7 + beat * .25;
  const por = VH > VW, ahead = por ? 22 : 30, cam = B3D.cam;
  cam.position.set(cx, cy, cz); cam.lookAt(b3RX(cz + ahead) * .9, WL + 3 + ch * 3, cz + ahead);
  cam.rotation.z += Math.sin(T * .21) * .015;
  // güneş/ay şarkı boyunca gökyüzünü geçer
  const ang = Math.PI * (.15 + .7 * prog), sd = new THREE.Vector3(Math.cos(ang) * .8, Math.sin(ang) * .75 + .2, .55).normalize();
  B3D.sun.position.set(cx + sd.x * 170, sd.y * 170, cz + sd.z * 170); B3D.moon.position.set(cx - sd.x * 150, Math.max(50, sd.y * 150), cz + 120);
  B3D.sun.visible = night < .7; B3D.moon.visible = night > .3; B3D.sun.lookAt(cam.position); B3D.moon.lookAt(cam.position);
  B3D.stars.position.set(cx, 0, cz); B3D.stars.material.opacity = night;
  const ld = night > .5 ? B3D.moon.position.clone().sub(cam.position).normalize() : sd, tgt = new THREE.Vector3(cx, WL, cz + 26);
  B3D.dir.target.position.copy(tgt); B3D.dir.position.copy(tgt).addScaledVector(ld, 110);
  B3D.dir.color.set(mixHex(mixHex('#fff6e8', '#ffa860', sunset), '#8aa0ff', night)); B3D.dir.intensity = 1.6 - night * 1.25;
  B3D.hemi.color.set(mixHex(mixHex('#cfe3ff', '#ffc9a0', sunset), '#4a5a98', night)); B3D.hemi.groundColor.set(mixHex('#6b5a3a', '#1a1a30', night)); B3D.hemi.intensity = .95 - night * .5;
  B3D.winMat.opacity = clamp(.15 + night * .85 + sunset * .3, 0, 1); B3D.glowMat.opacity = clamp(night * 1.1 + sunset * .4, 0, 1);
  B3D.wt.offset.set(T * .02, -T * .05);
  // bulutlar ileri doğru süzülür
  const co = -((T * 1.2) % Z); B3D.clouds.forEach((c, i) => { c.position.set(Math.sin(T * .02) * 6, 0, co + i * Z); c.material.color.set(mixHex(mixHex('#ffffff', '#ffd0b0', sunset), '#56608a', night)); });
  const near = z0 => z0 + Z * Math.round((cz + 30 - z0) / Z);
  // baca dumanı
  B3D.smoke.forEach(({o, c, k}) => { const a = ((T * .35 + k / 7) % 1); o.position.set(c[0] - w.X / 2 + .5 + Math.sin(T + k) * .2 + a * 1.5, c[1] + a * 6, near(c[2] + .5) + a * .8); const s2 = .5 + a * 1.4; o.scale.set(s2, s2, s2); o.material.opacity = .55 * (1 - a); });
  // hayvanlar
  B3D.mobs.forEach(m => {
    const uu = m.ph + T * m.sp + .7 * Math.sin(T * .29 + m.ph), du = m.sp + .7 * .29 * Math.cos(T * .29 + m.ph), sp = du / (m.sp + .2);
    const lx = m.x0 + Math.cos(uu) * m.R, lz = m.z0 + Math.sin(uu) * m.R, bx = clamp(Math.round(lx), 0, w.X - 1), gy = w.H[w.hi(bx, Math.round(lz))] + 1;
    m.y = m.y == null ? gy : m.y + (gy - m.y) * .25;
    const hop = m.kind === 'tavuk' ? Math.max(0, Math.sin(T * 9 + m.ph)) * .12 * sp + beat * ch * .35 : 0;
    m.grp.position.set(lx - w.X / 2 + .5, m.y + hop, near(lz) + .5); m.grp.rotation.y = Math.atan2(-Math.sin(uu), Math.cos(uu));
    const sw = Math.sin(T * 7 + m.ph) * .6 * clamp(sp, 0, 1); m.legs.forEach((lg, i) => lg.rotation.x = (i % 2 ? sw : -sw) * (i < 2 ? 1 : -1));
    m.head.rotation.x = clamp(.5 - sp * 1.2, 0, .6) * (m.kind === 'tavuk' ? .8 : 1);
  });
  // kuş sürüsü
  B3D.birds.forEach(b => { const i = b.i, ph = ((T * .05 + Math.floor(i / 5) * .5) % 1);
    b.gr.position.set(cx - 50 + ph * 100 + (i % 5) * 1.8, 26 + Math.floor(i / 5) * 4 + (i % 5) * .6 + Math.sin(T * 2 + i) * .4, cz + 45 + Math.abs((i % 5) - 2) * 2 + Math.floor(i / 5) * 12);
    b.gr.rotation.y = Math.PI / 2; const fl = Math.sin(T * 11 + i) * .7; b.wl.rotation.z = fl; b.wr.rotation.z = -fl; b.gr.visible = night < .8; });
  // polen / ateş böcekleri
  const fp = B3D.flies.geometry.attributes.position, fc = B3D.flies.geometry.attributes.color;
  for (let i = 0; i < fp.count; i++){
    const z0 = blkH(i, 90) * Z, x0 = (blkH(i, 91) - .5) * 40, zz = near(z0), bx = clamp(Math.round(x0 + b3RX(z0) + w.X / 2), 0, w.X - 1), gy = Math.max(WL + 1, w.H[w.hi(bx, Math.round(z0))] + 1);
    fp.setXYZ(i, x0 + b3RX(z0) + Math.sin(T * .6 + i) * 1.2, gy + 1 + blkH(i, 92) * 3 + Math.sin(T * .9 + i * 2) * .5 + day * ((T * .2 + blkH(i, 93)) % 1) * 2, zz + Math.cos(T * .5 + i) * 1.2);
    const bl = night * (.5 + .5 * Math.sin(T * 3 + i * 1.7)), dv = day * .16;
    fc.setXYZ(i, bl * .85 + dv, bl * 1 + dv, bl * .3 + dv * .85);
  }
  fp.needsUpdate = fc.needsUpdate = true;
  // havai fişekler: nakarat boyunca
  const per = .9, kb = Math.floor(T / per);
  B3D.fw.forEach((p, j) => {
    const kk = kb - j, age = T - kk * per, on = ch > .35 && age < 1.8 && kk >= 0; p.visible = on; if (!on) return;
    const pos = p.geometry.attributes.position, c0 = new THREE.Vector3(cx + (blkH(kk, 95) - .5) * 40, 24 + blkH(kk, 96) * 10, cz + 45 + blkH(kk, 97) * 20);
    const ex = 1 - Math.exp(-age * 3.2), R = 6 + blkH(kk, 98) * 4;
    for (let i = 0; i < pos.count; i++){ const uu = blkH(i, 99) * 2 - 1, th = blkH(i, 100) * 6.283, rr = Math.sqrt(1 - uu * uu);
      pos.setXYZ(i, c0.x + rr * Math.cos(th) * R * ex, c0.y + uu * R * ex - age * age * 1.6, c0.z + rr * Math.sin(th) * R * ex); }
    pos.needsUpdate = true; p.material.color.set(['#ff5a5a', '#ffd84a', '#6ad8ff', '#b07aff', '#7dff8a'][kk % 5]); p.material.opacity = clamp(1.6 - age, 0, 1) * ch;
  });
  r.render(B3D.sc, cam);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(r.domElement, 0, 0, VW, VH); g.restore();
}

// söz satırı: Minecraft başlık yazısı. Söylenen kelimeler beyaz (nakaratta altın), şu anki sarı ve hafif büyür,
// henüz gelmeyenler soluk. Altında bir sonraki satır küçük gri alt yazı olarak görünür.
const BLK_FONT = '"Pixelify Sans", "Courier New", monospace';
function blkWrap(ws, fs, maxW){
  g.font = `500 ${fs}px ${BLK_FONT}`; const sp = g.measureText(' ').width, rows = [[]]; let w = 0;
  ws.forEach((t, i) => { const ww = g.measureText(t).width; if (rows[rows.length - 1].length && w + sp + ww > maxW){ rows.push([]); w = 0; } w += (w ? sp : 0) + ww; rows[rows.length - 1].push({t, i, ww}); });
  return {rows, sp};
}
function blkText(t, x, y, fs, col, a){
  const o = Math.max(2, Math.round(fs / 11)); g.globalAlpha = a;
  g.fillStyle = mixHex(col, '#000000', .75); g.fillText(t, x + o, y + o);
  g.fillStyle = col; g.fillText(t, x, y);
}
function blkTitle(plan, cur, T, VW, VH){
  const portrait = VW < VH, show = plan.filter(p => T >= p.t0 && T < p.tb + .45);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.textBaseline = 'middle'; g.textAlign = 'left';
  // okunurluk için yazının arkasında yumuşak koyuluk
  if (show.length){ const cy = VH * .4, gr = g.createRadialGradient(VW / 2, cy, 0, VW / 2, cy, Math.max(VW, VH) * .55);
    gr.addColorStop(0, 'rgba(0,0,0,.32)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, VW, VH); }
  show.forEach(p => {
    const lw = lineWords[p.li], ws = lw.map(w => (w.raw || '').trim()); if (!ws.some(Boolean)) return;
    const inA = clamp((T - p.t0) / .25, 0, 1), outA = clamp(1 - (T - p.tb) / .4, 0, 1), a = inA * outA;
    const sc = 1 + (1 - inA) * .08, lift = (1 - outA) * VH * .03;
    let fs = Math.round(portrait ? VW * .1 : Math.min(VH * .1, VW * .068)), L2;
    for (;;){ L2 = blkWrap(ws, fs, VW * .86); if (L2.rows.length <= 3 || fs < 14) break; fs = Math.round(fs * .88); }
    const lh = fs * 1.25, y0 = VH * .4 - (L2.rows.length - 1) * lh / 2 - lift;
    const base = p.ch ? '#ffcc33' : '#ffffff';
    g.font = `500 ${fs}px ${BLK_FONT}`;
    L2.rows.forEach((row, r) => {
      const rw = row.reduce((s2, c) => s2 + c.ww, 0) + L2.sp * (row.length - 1); let x = VW / 2 - rw / 2;
      row.forEach(c => {
        const w = lw[c.i], wt = w.t - EARLY, nx = lw[c.i + 1], sung = T >= wt, now = sung && (!nx || T < nx.t - EARLY);
        const pop = now ? 1 + .14 * Math.max(0, 1 - (T - wt) / .18) : 1, cx = x + c.ww / 2, cy = y0 + r * lh;
        g.save(); g.translate(VW / 2 + (cx - VW / 2) * sc, VH * .4 + (cy - VH * .4) * sc); g.scale(sc * pop, sc * pop);
        blkText(c.t, -c.ww / 2, 0, fs, now ? '#ffff55' : base, a * (sung ? 1 : .32));
        g.restore(); x += c.ww + L2.sp;
      });
    });
    // alt yazı: sıradaki satır
    if (p === cur){
      const nx = plan[plan.indexOf(p) + 1];
      if (nx && nx.t0 - T < 4.5){ const ts = nx && lineWords[nx.li].map(w => (w.raw || '').trim()).join(' '), sfs = Math.round(fs * .42);
        g.font = `500 ${sfs}px ${BLK_FONT}`; const tw = Math.min(g.measureText(ts).width, VW * .9);
        blkText(ts, VW / 2 - tw / 2, y0 + (L2.rows.length - 1) * lh + fs * 1.15, sfs, '#c8c8c8', a * .8); }
    }
  });
  g.restore(); g.globalAlpha = 1;
}
// Minecraft deneyim çubuğu: şarkının ilerlemesi, üstünde satır numarası (seviye)
function blkXP(plan, T, VW, VH, prog){
  const portrait = VW < VH, bw = Math.round(Math.min(VW * (portrait ? .8 : .46), 900)), bh = Math.max(6, Math.round(bw / 72)), bx = Math.round((VW - bw) / 2), by = Math.round(VH - bh - VH * (portrait ? .06 : .05));
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .95;
  g.fillStyle = '#000000'; g.fillRect(bx - 2, by - 2, bw + 4, bh + 4); g.fillStyle = '#2c2c2c'; g.fillRect(bx, by, bw, bh);
  const fw = Math.round(bw * prog); g.fillStyle = '#80ff20'; g.fillRect(bx, by, fw, bh); g.fillStyle = '#c8ff80'; g.fillRect(bx, by, fw, Math.max(1, Math.round(bh / 3)));
  g.fillStyle = 'rgba(0,0,0,.55)'; for (let k = 1; k < 18; k++) g.fillRect(bx + Math.round(bw * k / 18), by, Math.max(1, Math.round(bh / 5)), bh);
  const lvl = plan.filter(p => T >= p.t0).length, fs = Math.round(bh * 2.4);
  g.font = `500 ${fs}px ${BLK_FONT}`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = Math.max(2, fs / 6); g.strokeStyle = '#000000';
  g.strokeText(String(lvl), VW / 2, by - bh * .4); g.fillStyle = '#80ff20'; g.fillText(String(lvl), VW / 2, by - bh * .4);
  g.restore(); g.globalAlpha = 1;
}
