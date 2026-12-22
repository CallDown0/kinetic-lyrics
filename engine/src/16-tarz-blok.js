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

// söz satırı: Minecraft başlık yazısı. Söylenen kelimeler beyaz (nakaratta altın), şu anki sarı ve hafif büyür,
// henüz gelmeyenler soluk.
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
    gr.addColorStop(0, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, VW, VH); }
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
