/* ---------- Tebeşir tahtası ----------
   Sözler ahşap çerçeveli yeşil kara tahtaya tebeşirle yazılır: kelime söylenirken tebeşirin ucu harfleri soldan sağa çizer,
   uçtan toz dökülür. Tahta dolunca ya da şarkının bölümü değişince silgi tahtayı zikzakla siler, eski yazının izi kalır.
   Nakaratta sarı tebeşir; nakaratın en uzun kelimesinin çevresine elle daire çizilir. Girişte şarkının adı yazılır. */
const TBS = {key: '', bg: null, pats: {}, plan: null, sz: ''};
const TBS_COL = {beyaz: '#f3f1e8', sari: '#f6e27a', pembe: '#f4a7c0', mavi: '#9fd3f2'};
const tbsFont = fs => '700 ' + fs.toFixed(1) + 'px "Caveat", "Segoe Print", "Comic Sans MS", cursive';
function tbsPat(name){
  if (TBS.pats[name]) return TBS.pats[name];
  const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d'), d = x.createImageData(96, 96), hex = TBS_COL[name];
  const r = parseInt(hex.slice(1, 3), 16), gg = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  for (let j = 0; j < 96; j++){ const streak = .85 + .15 * Math.sin(j * 1.7 + hash01(j) * 6); for (let i = 0; i < 96; i++){ const k = (j * 96 + i) * 4, h = hash01(j * 96 + i + 7);
    d.data[k] = r; d.data[k + 1] = gg; d.data[k + 2] = b; d.data[k + 3] = h < .05 ? 0 : Math.round(255 * Math.min(1, (.72 + .28 * hash01(j * 131 + i * 17)) * streak)); } }
  x.putImageData(d, 0, 0); TBS.pats[name] = g.createPattern(c, 'repeat'); return TBS.pats[name];
}
function tbsGeo(VW, VH){
  const f = Math.max(10, Math.min(VW, VH) * .034), tray = f * 1.25;
  return {f, tray, x0: f, y0: f, x1: VW - f, y1: VH - f - tray * .55};
}
function tbsBg(VW, VH){
  const key = VW + 'x' + VH; if (TBS.bg && TBS.bgKey === key) return TBS.bg;
  const c = document.createElement('canvas'); c.width = VW; c.height = VH; const x = c.getContext('2d'), G = tbsGeo(VW, VH);
  // çerçeve: koyu ahşap
  const wd = x.createLinearGradient(0, 0, VW, VH); wd.addColorStop(0, '#7b5432'); wd.addColorStop(.5, '#6a4527'); wd.addColorStop(1, '#5a391f');
  x.fillStyle = wd; x.fillRect(0, 0, VW, VH);
  x.globalAlpha = .18; x.strokeStyle = '#2e1c0e'; x.lineWidth = 1;
  for (let k = 0; k < 90; k++){ const y = hash01(k * 3 + 1) * VH, a = hash01(k + 50) * 20; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(VW * .3, y + a, VW * .7, y - a, VW, y + a * .5); x.stroke(); }
  x.globalAlpha = 1;
  // tahta yüzeyi
  const bw = G.x1 - G.x0, bh = G.y1 - G.y0, rg = x.createRadialGradient(VW * .5, G.y0 + bh * .42, 0, VW * .5, G.y0 + bh * .5, Math.hypot(bw, bh) * .62);
  rg.addColorStop(0, '#3a5a48'); rg.addColorStop(.6, '#2e4a3b'); rg.addColorStop(1, '#22382c');
  x.fillStyle = rg; x.fillRect(G.x0, G.y0, bw, bh);
  x.save(); x.beginPath(); x.rect(G.x0, G.y0, bw, bh); x.clip();
  // eski silinmiş yazıların bulutsu izleri ve silgi süpürmeleri
  for (let k = 0; k < 140; k++){ const cx = G.x0 + hash01(k * 7 + 3) * bw, cy = G.y0 + hash01(k * 11 + 5) * bh, rr = (.03 + hash01(k * 13) * .12) * Math.min(bw, bh);
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rr); gr.addColorStop(0, 'rgba(235,240,230,' + (.012 + hash01(k) * .025).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(235,240,230,0)'); x.fillStyle = gr; x.fillRect(cx - rr, cy - rr, rr * 2, rr * 2); }
  x.globalAlpha = .035; x.fillStyle = '#eef2ea';
  for (let k = 0; k < 26; k++){ const cy = G.y0 + hash01(k * 17 + 2) * bh, cx = G.x0 + hash01(k * 19) * bw; x.beginPath(); x.ellipse(cx, cy, bw * (.08 + hash01(k * 23) * .16), bh * (.02 + hash01(k * 29) * .03), (hash01(k * 31) - .5) * .3, 0, 6.283); x.fill(); }
  x.globalAlpha = 1;
  // ince tane
  const id = x.getImageData(Math.floor(G.x0), Math.floor(G.y0), Math.ceil(bw), Math.ceil(bh)), dd = id.data;
  for (let i = 0; i < dd.length; i += 4){ const n = (hash01(i * .25 + 99) - .5) * 14; dd[i] += n; dd[i + 1] += n; dd[i + 2] += n; }
  x.putImageData(id, Math.floor(G.x0), Math.floor(G.y0));
  x.restore();
  // iç kenar gölgesi
  x.save(); x.beginPath(); x.rect(G.x0, G.y0, bw, bh); x.clip(); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = G.f * .8; x.lineWidth = G.f; x.strokeStyle = 'rgba(0,0,0,.5)';
  x.strokeRect(G.x0 - G.f / 2, G.y0 - G.f / 2, bw + G.f, bh + G.f); x.restore();
  // tebeşir rafı
  const ty = G.y1, th = VH - ty; const tg = x.createLinearGradient(0, ty, 0, VH); tg.addColorStop(0, '#8a603a'); tg.addColorStop(.25, '#6e4a2a'); tg.addColorStop(1, '#4a2f18');
  x.fillStyle = tg; x.fillRect(0, ty, VW, th); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, ty, VW, Math.max(2, th * .08));
  // raftaki tebeşirler
  [[.18, 'beyaz', .07], [.23, 'sari', .05], [.27, 'beyaz', .035], [.62, 'pembe', .045], [.66, 'mavi', .06]].forEach(([fx, cn, len], k) => {
    const cx = VW * fx, cy = ty + th * .42, L = VW * len, R = th * .16; x.save(); x.translate(cx, cy); x.rotate((hash01(k + 400) - .5) * .12);
    x.fillStyle = TBS_COL[cn]; x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 3; x.shadowOffsetY = 2; x.beginPath(); x.roundRect(-L / 2, -R, L, R * 2, R); x.fill(); x.restore(); });
  // tahtaya çok hafif ışık
  const lg = x.createRadialGradient(VW * .5, -VH * .2, 0, VW * .5, -VH * .2, VH * 1.4); lg.addColorStop(0, 'rgba(255,250,230,.07)'); lg.addColorStop(1, 'rgba(255,250,230,0)'); x.fillStyle = lg; x.fillRect(0, 0, VW, VH);
  TBS.bg = c; TBS.bgKey = key; return c;
}
function tbsEraser(x, cx, cy, s, rot){
  x.save(); x.translate(cx, cy); x.rotate(rot || 0);
  x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = s * .25; x.shadowOffsetY = s * .1;
  x.fillStyle = '#8a6a44'; x.beginPath(); x.roundRect(-s, -s * .34, s * 2, s * .5, s * .08); x.fill(); x.shadowColor = 'transparent';
  x.fillStyle = '#a07c52'; x.fillRect(-s * .96, -s * .32, s * 1.92, s * .12);
  x.fillStyle = '#3b3f45'; x.beginPath(); x.roundRect(-s, s * .12, s * 2, s * .24, s * .05); x.fill();
  x.fillStyle = 'rgba(240,240,232,.35)'; x.fillRect(-s * .97, s * .26, s * 1.94, s * .1);
  x.restore();
}
// plan: satırları sayfalara böler; her kelimenin tahtadaki yeri
function tbsPlan(VW, VH){
  const key = (M.key || '') + ':' + lineWords.length + ':' + VW + 'x' + VH; if (TBS.plan && TBS.sz === key) return TBS.plan;
  const G = tbsGeo(VW, VH), wide = VW >= VH, fs = wide ? Math.min(VH * .128, VW * .078) : VW * .12, rowH = fs * 1.22, pad = fs * .7;
  const ix0 = G.x0 + pad, ix1 = G.x1 - pad, iy0 = G.y0 + pad * .8, iy1 = G.y1 - pad * .5, maxRows = Math.max(1, Math.floor((iy1 - iy0) / rowH));
  g.save(); g.font = tbsFont(fs); const sp = g.measureText(' ').width;
  const pages = []; let pg = null, row = 0, prevCh = null, prevEnd = -9;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return;
    const ch = isChorusLi(li), words = lw.map(w => (w.raw || '').trim()), ww = words.map(s => g.measureText(s).width);
    // satırı satırlara sar
    const rows = [[]]; let cx = 0; words.forEach((s, k) => { const w2 = ww[k]; if (rows[rows.length - 1].length && cx + sp + w2 > ix1 - ix0){ rows.push([]); cx = 0; } cx += (rows[rows.length - 1].length ? sp : 0) + w2; rows[rows.length - 1].push(k); });
    const newSec = prevCh !== null && (ch !== prevCh || lw[0].t - prevEnd > 5);
    if (!pg || row + rows.length > maxRows || (newSec && pg.lines.length)){ pg = {lines: [], idx: pages.length}; pages.push(pg); row = 0; }
    const ln = {li, ch, words, times: lw.map(w => w.t - EARLY), pos: []};
    rows.forEach((r, ri) => { let x = ix0 + (hash01(li * 7 + ri) * .6 + (ri ? .4 : 0)) * fs * .5; const y = iy0 + (row + ri) * rowH + fs * .9, rot = (hash01(li * 13 + ri) - .5) * .022;
      r.forEach(k => { ln.pos[k] = {x, y, w: ww[k], rot, ox: ix0}; x += ww[k] + sp; }); });
    row += rows.length; pg.lines.push(ln); prevCh = ch; prevEnd = lw[lw.length - 1].t;
  });
  g.restore();
  // her sayfanın başlangıç/bitiş zamanı ve silinme aralığı
  pages.forEach((p, i) => { const f = p.lines[0], l = p.lines[p.lines.length - 1]; p.t0 = f.times[0]; p.tEnd = l.times[l.times.length - 1] + .5; });
  pages.forEach((p, i) => { const nx = pages[i + 1]; if (!nx){ p.e0 = p.e1 = 1e9; return; } const room = nx.t0 - p.tEnd; const d = clamp(room - .2, .55, 1.3); p.e1 = nx.t0 - .08; p.e0 = p.e1 - d; });
  TBS.plan = {pages, fs, rowH, G, ix0, ix1, iy0, iy1}; TBS.sz = key; return TBS.plan;
}
function tbsDrawLine(ln, T, fs, alpha, ghost){
  const pat = tbsPat(ln.ch ? 'sari' : 'beyaz'); let tip = null;
  ln.words.forEach((s, k) => {
    const p = ln.pos[k]; if (!p) return; const t = ln.times[k], nt = ln.times[k + 1] != null ? ln.times[k + 1] : t + .5;
    const dur = clamp((nt - t) * .85, .12, .5), u = ghost ? 1 : clamp((T - t) / dur, 0, 1); if (u <= 0) return;
    g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.globalAlpha = alpha;
    if (u < 1){ g.beginPath(); g.rect(-fs * .2, -fs * 1.2, (p.w + fs * .2) * u + fs * .05, fs * 1.8); g.clip(); }
    g.fillStyle = pat; g.font = tbsFont(fs); g.fillText(s, 0, 0);
    g.restore();
    if (!ghost && u > 0 && u < 1){ const tx = p.x + p.w * u, ty = p.y - fs * (.25 + .2 * Math.sin(u * 23)); tip = {x: tx, y: ty, t, u, k}; }
  });
  // nakaratın en uzun kelimesine elle çizilmiş daire (satır bitince)
  if (ln.ch && !ghost){
    const last = ln.times[ln.times.length - 1]; let bi = 0; ln.words.forEach((s, k) => { if (s.length > ln.words[bi].length) bi = k; });
    const p = ln.pos[bi], u = clamp((T - last - .45) / .55, 0, 1);
    if (p && u > 0){ g.save(); g.globalAlpha = alpha; g.strokeStyle = tbsPat('pembe'); g.lineWidth = fs * .07; g.lineCap = 'round';
      const cx = p.x + p.w / 2, cy = p.y - fs * .3, rx = p.w / 2 + fs * .35, ry = fs * .62, a0 = -2.6;
      g.beginPath(); for (let a = 0; a <= u * 6.9; a += .08){ const wob = 1 + .04 * Math.sin(a * 3 + bi); const xx = cx + Math.cos(a0 + a) * rx * wob, yy = cy + Math.sin(a0 + a) * ry * wob + a * fs * .015; a ? g.lineTo(xx, yy) : g.moveTo(xx, yy); } g.stroke(); g.restore(); }
  }
  return tip;
}
function tbsChalk(tip, fs, T, col){
  // tebeşir çubuğu + uçtan dökülen toz
  g.save(); g.translate(tip.x, tip.y); g.rotate(-.9 + Math.sin(T * 9) * .05);
  g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = fs * .12; g.shadowOffsetY = fs * .05;
  const cl = fs * 1.3, cr = fs * .1; g.fillStyle = col; g.beginPath(); g.roundRect(0, -cr, cl, cr * 2, cr * .9); g.fill(); g.shadowColor = 'transparent';
  const sh = g.createLinearGradient(0, -cr, 0, cr); sh.addColorStop(0, 'rgba(255,255,255,.35)'); sh.addColorStop(.5, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,.22)'); g.fillStyle = sh; g.beginPath(); g.roundRect(0, -cr, cl, cr * 2, cr * .9); g.fill();
  g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(cl * .25, -cr, cl * .5, cr * 2); g.restore();
  g.save(); g.fillStyle = 'rgba(240,240,230,.7)';
  for (let k = 0; k < 9; k++){ const h = hash01(Math.floor(T * 30) * 13 + k), age = (T * 3 + h) % 1; g.globalAlpha = .55 * (1 - age);
    g.fillRect(tip.x + (hash01(k * 7 + Math.floor(T * 30)) - .5) * fs * .3, tip.y + age * fs * 1.1, Math.max(1, fs * .03), Math.max(1, fs * .03)); }
  g.restore();
}
function drawTebesir(T, P, VW, VH, li){
  const bg = tbsBg(VW, VH), pl = tbsPlan(VW, VH), {pages, fs, G} = pl;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.drawImage(bg, 0, 0);
  g.save(); g.beginPath(); g.rect(G.x0, G.y0, G.x1 - G.x0, G.y1 - G.y0); g.clip();
  // hangi sayfa: silme bittiyse sonraki
  let pi = -1; for (let i = 0; i < pages.length; i++) if (T >= (i ? pages[i - 1].e1 : -1e9)) pi = i;
  const pg = pages[pi], prev = pages[pi - 1];
  let erasing = false, eraser = null;
  // giriş: şarkının adı tahtaya yazılır, ilk satırdan önce silinir
  const first = pages[0];
  if (first && T < first.t0 && first.t0 > 3.2 && M.title){
    const title = M.title.length > 34 ? M.title.slice(0, 33) + '…' : M.title, tfs = fs * 1.05; g.font = tbsFont(tfs); const tw = g.measureText(title).width;
    const ln = {ch: false, words: [title], times: [.6], pos: [{x: (VW - tw) / 2, y: (G.y0 + G.y1) / 2, w: tw, rot: -.015}]};
    const e1 = first.t0 - .15, e0 = e1 - Math.min(1, first.t0 - 2.4), ep = clamp((T - e0) / (e1 - e0), 0, 1);
    const tip = tbsDrawLine(Object.assign(ln, {times: [.6]}), T < 2.2 ? .6 + (T - .6) * .32 : 99, tfs, 1, false);
    // altı çizilir
    const uu = clamp((T - 1.9) / .5, 0, 1); if (uu > 0){ g.save(); g.strokeStyle = tbsPat('beyaz'); g.lineWidth = tfs * .06; g.lineCap = 'round'; g.beginPath(); g.moveTo((VW - tw) / 2, ln.pos[0].y + tfs * .22); g.lineTo((VW - tw) / 2 + tw * uu, ln.pos[0].y + tfs * .2 + Math.sin(uu * 3) * 2); g.stroke(); g.restore(); }
    if (tip && T < 2.2) tbsChalk(tip, tfs, T, TBS_COL.beyaz);
    if (ep > 0){ const cy = ln.pos[0].y - tfs * .3, sx = (VW - tw) / 2 - tfs, ex = sx + tw + tfs * 2, xx = sx + (ex - sx) * ep;
      g.save(); g.beginPath(); g.rect(sx - tfs, cy - tfs * 1.2, xx - sx + tfs, tfs * 2.2); g.clip(); g.drawImage(bg, 0, 0); g.globalAlpha = .08; g.drawImage(bg, 0, 0); g.restore();
      if (ep < 1) eraser = {x: xx, y: cy + Math.sin(ep * 18) * tfs * .25, r: Math.sin(ep * 18) * .1}; }
  }
  if (pg){
    // önceki sayfanın silinmiş izi
    if (prev) prev.lines.forEach(ln => { g.save(); [-3, 0, 4].forEach(o => { g.save(); g.translate(o * fs * .02, o * fs * .005); tbsDrawLine(ln, T, fs, .045, true); g.restore(); }); g.restore(); });
    let tip = null;
    pg.lines.forEach(ln => { const tt = tbsDrawLine(ln, T, fs, 1, false); if (tt) tip = Object.assign(tt, {ch: ln.ch}); });
    // silgi: sayfanın yazılı bölgesini zikzakla siler
    if (T >= pg.e0 && T < pg.e1){
      erasing = true; const ep = (T - pg.e0) / (pg.e1 - pg.e0), ys = [], all = pg.lines.flatMap(l => l.pos.filter(Boolean));
      const yA = Math.min(...all.map(p => p.y)) - fs, yB = Math.max(...all.map(p => p.y)) + fs * .35, band = fs * 1.4, nb = Math.max(1, Math.ceil((yB - yA) / band));
      const xA = G.x0 + fs * .3, xB = Math.min(G.x1 - fs * .3, Math.max(...all.map(p => p.x + p.w)) + fs), q = ep * nb, cur = Math.min(nb - 1, Math.floor(q)), f = q - cur;
      g.save(); g.beginPath();
      for (let b = 0; b < cur; b++) g.rect(xA - fs, yA + b * band, xB - xA + fs * 2, band + 1);
      const dir = cur % 2 ? -1 : 1, xx = dir > 0 ? xA + (xB - xA) * f : xB - (xB - xA) * f;
      if (dir > 0) g.rect(xA - fs, yA + cur * band, xx - xA + fs, band + 1); else g.rect(xx, yA + cur * band, xB - xx + fs, band + 1);
      g.clip(); g.drawImage(bg, 0, 0);
      pg.lines.forEach(ln => { [-2, 2].forEach(o => { g.save(); g.translate(o * fs * .03, 0); tbsDrawLine(ln, T, fs, .05, true); g.restore(); }); });
      g.restore();
      eraser = {x: xx, y: yA + (cur + .5) * band + Math.sin(T * 40) * fs * .04, r: dir * .08};
    }
    if (tip && !erasing) tbsChalk(tip, fs, T, tip.ch ? TBS_COL.sari : TBS_COL.beyaz);
  }
  if (eraser) tbsEraser(g, eraser.x, eraser.y, fs * .95, eraser.r);
  g.restore();
  // rafta silgi (kullanılmıyorsa)
  if (!eraser){ const ty = G.y1, th = VH - ty; tbsEraser(g, VW * .82, ty + th * .3, Math.min(VW * .06, th * 1.1), .02); }
  // köşe gölgesi
  const vg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .35, VW / 2, VH / 2, Math.hypot(VW, VH) * .62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.32)');
  g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
  g.restore();
}
