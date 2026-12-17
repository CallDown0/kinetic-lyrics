/* ---------- İz · Hatıra teması (16-tarz-iz.js) ----------
   Kilit ekranı gibi bir düzlem: üstte tarih ve saat, altta telefonun "iz"leri olan kartlar. Şarkının her bölümü sıradaki karta
   geçer ve sözler o kartın içinde yazılır: konum (rota haritası), mesaj (balonlar, yazıyor… noktaları, okundu; bölüm sonunda
   son balon toz olup dağılır), arama (gelen / çalıyor / cevapsız, ses dalgası), hava (yağmur, sıcaklık, yağış grafiği),
   not (çizgili kâğıda el yazısı, bazı satırlar karalanır), foto (polaroid yığını), bildirim (üst üste bildirimler),
   yol (navigasyon: yön tabelası söz, kalan metre), pil (son bölüm: pil biter, bağlantı kesilir).
   Düzlem kamerayla hafif eğik durur ve yavaşça salınır; söz yokken kamera saate odaklanır. */
const IZ = {key: '', secs: [], off: null, oc: null, t: 0, focus: 0, map: {}, dust: null};
const IZ_KINDS = ['konum', 'mesaj', 'arama', 'hava', 'not', 'foto', 'bildirim', 'yol'];
const IZF = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif';
const IZ_PW = 420, IZ_PH = 520, IZ_ST = 122, IZ_SW = 398, IZ_SX = 11;
const IZ_ICON = {
  pin: 'M20 10Q20 15 12 22Q4 15 4 10A8 8 0 1 1 20 10 M15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',
  phone: 'M4 3L8 3 10 8 7 11Q9 15 13 17L16 14 21 16V20Q21 23 15 21Q5 17 3 8Q2 4 4 3Z',
  chat: 'M21 11A9 8 0 0 1 10 19L4 21 5 16A9 8 0 1 1 21 11',
  cloud: 'M6 19A5 5 0 0 1 6 9A7 7 0 0 1 19 11A4 4 0 1 1 18 19Z',
  turn: 'M5 21V11Q5 7 9 7H21M16 2L21 7 16 12',
  wifi: 'M2 8Q12 0 22 8M5 12Q12 6 19 12M9 16Q12 13 15 16M12 20h.1',
  note: 'M4 5H20M4 12H20M4 19H15', check: 'M4 12L10 18 21 6', time: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 14'};
const IZ_P2D = {};
function izIcon(c, name, x, y, size, col, lw){
  if (!IZ_P2D[name]) IZ_P2D[name] = new Path2D(IZ_ICON[name]);
  c.save(); c.translate(x, y); c.scale(size / 24, size / 24); c.strokeStyle = col; c.lineWidth = lw || 2; c.lineJoin = c.lineCap = 'round'; c.stroke(IZ_P2D[name]); c.restore();
}
const izSm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const izF = (w, px, fam) => w + ' ' + px + 'px ' + (fam || IZF);
function izRR(c, x, y, w, h, r){ c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
function izCard(c, x, y, w, h, r, fill){
  c.save(); c.shadowColor = 'rgba(0,0,0,.33)'; c.shadowBlur = 32; c.shadowOffsetY = 15; c.fillStyle = fill || '#1c2436'; izRR(c, x, y, w, h, r); c.fill(); c.restore();
  c.save(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; izRR(c, x + .5, y + .5, w - 1, h - 1, r); c.stroke(); c.restore();
}
function izGrad(c, x0, y0, x1, y1, stops){ const gr = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, col]) => gr.addColorStop(p, col)); return gr; }

// bölümler: Kod temasındaki gibi (nakarat / kıta, en çok 4 satır, uzun ara bölümü böler); her bölüm sıradaki kart
function izBuild(){
  const key = (M.key || '') + ':' + lineWords.length + ':' + (window.__izK0 || 0); if (IZ.key === key) return IZ.secs;
  IZ.key = key; IZ.map = {};
  const secs = []; let cur = null, prevEnd = 0;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return; const ch = isChorusLi(li);
    if (!cur || cur.ch !== ch || cur.lines.length >= 4 || lw[0].t - prevEnd > 6){ cur = {ch, lines: []}; secs.push(cur); }
    cur.lines.push(li); prevEnd = lw[lw.length - 1].t + .6;
  });
  let k0 = Math.floor(hash01(strHash(M.key || M.title || '') + 3) * IZ_KINDS.length); if (typeof window.__izK0 === 'number') k0 = window.__izK0;   // örnek sayfası için
  secs.forEach((s, si) => {
    s.kind = IZ_KINDS[(k0 + si) % IZ_KINDS.length]; s.si = si;
    const f = lineWords[s.lines[0]], l = lineWords[s.lines[s.lines.length - 1]];
    s.t0 = f[0].t - EARLY - .9; s.tEnd = l[l.length - 1].t + 1.2;
  });
  if (secs.length > 3) secs[secs.length - 1].kind = 'pil';
  secs.forEach((s, si) => { const nx = secs[si + 1]; s.tOut = nx ? Math.min(nx.t0, s.tEnd + 3.5) : s.tEnd + 4; });
  IZ.secs = secs; return secs;
}
// bölümde şu an söylenen satır (yoksa ilki)
function izCurLine(s, T){ let k = 0; s.lines.forEach((li, j) => { if (T >= lineWords[li][0].t - EARLY - .2) k = j; }); return k; }
function izWordsText(lw){ return lw.map(w => w.raw || '').join(' '); }
// sözcük sözcük beliren satır (bulanıklıktan netleşir, hafifçe yükselir); sarar, yüksekliği döndürür
function izLyric(c, lw, T, x, y, font, maxW, lh, col, alpha){
  c.font = font; const sp = c.measureText(' ').width; let cx = x, cy = y;
  const pos = lw.map(w => { const t = w.raw || '', ww = c.measureText(t).width; if (cx > x && cx + ww > x + maxW){ cx = x; cy += lh; } const p = [cx, cy, t]; cx += ww + sp; return p; });
  c.textBaseline = 'alphabetic'; c.fillStyle = col;
  lw.forEach((w, j) => {
    const age = T - (w.t - EARLY); if (age <= 0) return;
    const a = izSm(age / .58), vis = izSm(age / .42), [px, py, t] = pos[j];
    // bulanıktan netleşme: filtre yerine (telefonlarda pahalı) hafif kaymış soluk bir kopya ile
    const yy = py + (1 - a) * 10 - 1.05 * Math.sin(a * Math.PI), base = (alpha == null ? 1 : alpha);
    if (vis < 1){ c.globalAlpha = base * vis * .35 * (1 - vis); c.fillText(t, px - 1.5, yy - 1); c.fillText(t, px + 1.5, yy + 1); }
    c.globalAlpha = base * vis; c.fillText(t, px, yy);
  });
  c.globalAlpha = 1; return cy - y + lh;
}

/* --- harita (konum ve yol kartları): bölüme göre üretilen mahalle, kıyı, yollar, rota --- */
function izMapData(seed){
  if (IZ.map[seed]) return IZ.map[seed];
  const R = (() => { let s = (seed * 9301 + 49297) % 233280 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const pts = [[-180, 40 + R() * 160]]; let x = -180, y = pts[0][1];
  for (let k = 0; k < 6; k++){ if (k % 2 === 0){ x += 70 + R() * 90; } else { y += (R() - .5) * 150; y = clamp(y, -40, 260); } pts.push([x, y]); }
  pts.push([x + 90, y]);
  const roads = []; for (let k = 0; k < 9; k++){ const v = R() < .5; roads.push(v ? [-300 + R() * 900, -200, null, 500] : [-300, -150 + R() * 550, 700, null]); }
  const names = ['Çarşı', 'Sahil', 'Koru', 'Meydan', 'İstasyon', 'Rıhtım', 'Bahçeler', 'Tepe', 'Eski İskele', 'Çınar'];
  const labels = []; for (let k = 0; k < 6; k++) labels.push([-200 + R() * 700, -100 + R() * 400, names[Math.floor(R() * names.length)]]);
  const blocks = []; for (let k = 0; k < 16; k++) blocks.push([-300 + R() * 850, -150 + R() * 500, 40 + R() * 70, 26 + R() * 30]);
  const d = {pts, roads, labels, blocks, shore: 300 + R() * 120};
  let L = 0; d.seg = pts.slice(1).map((p, i) => { const q = pts[i], l = Math.hypot(p[0] - q[0], p[1] - q[1]); L += l; return l; }); d.L = L;
  return (IZ.map[seed] = d);
}
// haritanın değişmeyen kısmı (kara, bloklar, parklar, yollar, adlar) bir kez çizilip saklanır
function izMapLayer(d, seed){
  if (d.layer) return d.layer;
  const xs = d.pts.map(p => p[0]), ys = d.pts.map(p => p[1]);
  const x0 = Math.min(...xs) - 340, y0 = Math.min(...ys) - 240, w = Math.max(...xs) - x0 + 340, h = Math.max(...ys) - y0 + 240, K = 1.5;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * K); cv.height = Math.ceil(h * K); const c = cv.getContext('2d');
  c.scale(K, K); c.translate(-x0, -y0);
  c.fillStyle = '#103c61'; c.fillRect(x0, y0, w, h);
  c.fillStyle = '#3b4b62'; c.beginPath(); c.moveTo(-900, -600); c.lineTo(d.shore + 200, -600); c.quadraticCurveTo(d.shore + 60, 100, d.shore + 150, 700); c.lineTo(-900, 700); c.fill();
  c.strokeStyle = '#b1c7cc'; c.lineWidth = 2; c.beginPath(); c.moveTo(d.shore + 200, -600); c.quadraticCurveTo(d.shore + 60, 100, d.shore + 150, 700); c.stroke();
  c.save(); c.beginPath(); c.moveTo(-900, -600); c.lineTo(d.shore + 200, -600); c.quadraticCurveTo(d.shore + 60, 100, d.shore + 150, 700); c.lineTo(-900, 700); c.clip();
  c.fillStyle = '#2a384d'; for (let gx = Math.floor(x0 / 66) * 66; gx < x0 + w; gx += 66) for (let gy = Math.floor(y0 / 46) * 46; gy < y0 + h; gy += 46){ c.fillRect(gx + 2, gy + 2, 26, 18); c.fillRect(gx + 31, gy + 2, 32, 18); c.fillRect(gx + 2, gy + 23, 34, 20); c.fillRect(gx + 39, gy + 23, 24, 20); }
  d.blocks.forEach(([bx, by, bw, bh]) => { c.fillStyle = '#216555'; izRR(c, bx, by, bw, bh, 6); c.fill(); }); c.restore();
  const road = (lw, col) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); d.roads.forEach(r => { if (r[2] === null){ c.moveTo(r[0], r[1]); c.lineTo(r[0], r[3]); } else { c.moveTo(r[0], r[1]); c.lineTo(r[2], r[1]); } }); d.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); };
  road(11, '#1b2638'); road(8, '#687e97');
  c.font = izF(600, 14); c.lineWidth = 3; c.strokeStyle = '#192637'; c.fillStyle = '#edf7ff'; c.lineJoin = 'round';
  d.labels.forEach(([a, b, t]) => { c.strokeText(t, a, b); c.fillText(t, a, b); });
  return (d.layer = {cv, x0, y0, w, h});
}
function izAt(d, f){ let l = f * d.L; for (let i = 0; i < d.seg.length; i++){ if (l <= d.seg[i] || i === d.seg.length - 1){ const q = d.pts[i], p = d.pts[i + 1], u = clamp(l / d.seg[i], 0, 1); return [q[0] + (p[0] - q[0]) * u, q[1] + (p[1] - q[1]) * u, Math.atan2(p[1] - q[1], p[0] - q[0])]; } l -= d.seg[i]; } return d.pts[0].concat(0); }
function izMap(c, x, y, w, h, seed, f, T, nav, zoom){
  const d = izMapData(seed), [dx, dy, ang] = izAt(d, f), [lx, ly] = izAt(d, Math.min(1, f + .12));
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = '#103c61'; c.fillRect(x, y, w, h);
  c.translate(x + w / 2, y + h / 2); c.scale(1 / zoom, 1 / zoom); c.translate(-(dx * .66 + lx * .34 + 15), -(dy * .68 + ly * .32 - 6));
  const lay = izMapLayer(d, seed); c.drawImage(lay.cv, lay.x0, lay.y0, lay.w, lay.h);
  // rota: koyu gölge, noktalı yol, gidilen kısım
  const path = () => { c.beginPath(); d.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
  c.lineCap = c.lineJoin = 'round'; path(); c.strokeStyle = '#06294a'; c.lineWidth = 10; c.stroke();
  path(); c.setLineDash([3, 6]); c.strokeStyle = '#8bafcc'; c.lineWidth = 3; c.stroke(); c.setLineDash([]);
  path(); c.setLineDash([f * d.L, d.L + 1]); c.strokeStyle = '#36d7ff'; c.lineWidth = 5; c.stroke(); c.setLineDash([]);
  const end = d.pts[d.pts.length - 1];
  c.save(); c.translate(end[0], end[1]); c.fillStyle = '#ff5963'; c.strokeStyle = '#fff'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, -3); c.quadraticCurveTo(-12, -15, -12, -22); c.arc(0, -22, 12, Math.PI, 0); c.quadraticCurveTo(12, -15, 0, -3); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -22, 4, 0, 7); c.fill(); c.restore();
  const pu = (T % 1.4) / 1.4; c.globalAlpha = 1 - pu; c.fillStyle = '#59c8ff77'; c.beginPath(); c.arc(dx, dy, 9 + pu * 11, 0, 7); c.fill(); c.globalAlpha = 1;
  c.save(); c.translate(dx, dy); c.rotate(ang);
  if (nav){ c.fillStyle = '#057fff'; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(12, 0); c.lineTo(-8, -8); c.lineTo(-5, 0); c.lineTo(-8, 8); c.closePath(); c.fill(); c.stroke(); }
  else { c.fillStyle = '#098aff'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.stroke(); }
  c.restore(); c.restore();
  return d;
}

/* --- kartlar: (c, bölüm, T, bölüm ilerlemesi p) — sahne koordinatında --- */
const IZ_DRAW = {
  konum(c, s, T, p){
    const y = IZ_ST, li = s.lines[izCurLine(s, T)], lw = lineWords[li];
    izCard(c, IZ_SX, y, IZ_SW, 268, 27, izGrad(c, IZ_SX, y, IZ_SX + IZ_SW, y + 268, [[0, '#22304af5'], [1, '#101427f5']]));
    c.save(); izRR(c, IZ_SX, y, IZ_SW, 268, 27); c.clip();
    const f = izSm((T - s.t0 - .3) / Math.max(3, s.tEnd - s.t0 - 1)), zoom = 1.58 - .47 * izSm(f * 1.6);
    izMap(c, IZ_SX, y, IZ_SW, 158, s.si * 7 + 1, f - Math.sin(2 * Math.PI * f) * .54 / (2 * Math.PI), T, false, zoom); c.restore();
    izLyric(c, lw, T, IZ_SX + 23, y + 194, izF(630, 22), 350, 28, '#fff');
    c.globalAlpha = .8; izIcon(c, 'pin', IZ_SX + 23, y + 236, 18, '#c6d2e8'); c.fillStyle = '#c6d2e8'; c.font = izF(400, 16);
    c.fillText(((M.title || 'Eski İskele') + '').slice(0, 30) + (f >= 1 ? '  ·  varıldı' : ''), IZ_SX + 48, y + 250); c.globalAlpha = 1;
  },
  mesaj(c, s, T, p, out){
    // her satır bir balon; sırayla gelen / giden, yeni balon geldikçe eskiler yukarı kayar
    const bs = [];
    s.lines.forEach((li, j) => {
      const lw = lineWords[li], on = lw[0].t - EARLY - .75; if (T < on) return;
      const me = s.ch ? j % 2 === 0 : j % 2 === 1; c.font = izF(400, 22);
      const sp = c.measureText(' ').width; let cx = 0, rows = 1; const ws = lw.map(w => { const t = w.raw || '', ww = c.measureText(t).width; if (cx > 0 && cx + ww > 330){ cx = 0; rows++; } const r = [cx, rows - 1, ww, t]; cx += ww + sp; return r; });
      let wid = 0; ws.forEach((r, k) => { const g0 = izSm((T - (lw[k].t - EARLY) + .245) / .535); wid = Math.max(wid, (r[0] + r[2]) * (r[1] ? 1 : g0) + (r[1] ? 0 : 0)); if (r[1]) wid = Math.max(wid, 330 * g0); });
      const dots = 1 - izSm((T - (lw[0].t - EARLY) + .32) / .32), w = 40 + Math.max(wid, 34 * dots), h = 54 + (rows - 1) * 28;
      bs.push({lw, ws, me, on, w, h, rows, dots, end: lw[lw.length - 1].t});
    });
    const Y0 = IZ_ST + 300, last = bs[bs.length - 1];
    bs.forEach((b, k) => {
      let off = 0; for (let m = k + 1; m < bs.length; m++) off += (bs[m].h + 16) * izSm((T - bs[m].on) / .6);
      const enter = izSm((T - b.on) / .62), spring = .029 * Math.sin(Math.PI * enter), yy = Y0 - b.h - off + 24 * (1 - enter) - spring * 86;
      const fade = clamp((yy - IZ_ST + 30) / 50, 0, 1); if (fade <= 0) return;
      let dis = 0; if (b === last && out > 0) dis = out;
      const x = b.me ? IZ_SX + IZ_SW - b.w - 4 : IZ_SX + 4;
      c.save(); c.globalAlpha = izSm(enter / .6) * fade;
      c.translate(x + (b.me ? b.w : 0), yy + b.h); c.scale(1 - .28 * (1 - enter) + spring, 1 - .38 * (1 - enter) + spring); c.translate(-(b.me ? b.w : 0), -b.h);
      if (dis > 0){ c.beginPath(); c.rect(-10, -10, (b.w + 40) * (1 - dis) - 13, b.h + 20); c.clip(); }
      c.fillStyle = b.me ? '#0a82fa' : '#36373e'; c.shadowColor = 'rgba(3,8,30,.19)'; c.shadowBlur = 28; c.shadowOffsetY = 8; izRR(c, 0, 0, b.w, b.h, 24); c.fill(); c.shadowBlur = 0; c.shadowOffsetY = 0;
      c.beginPath(); if (b.me){ c.moveTo(b.w - 14, b.h - 18); c.lineTo(b.w + 6, b.h - 1); c.lineTo(b.w - 22, b.h); } else { c.moveTo(14, b.h - 18); c.lineTo(-6, b.h - 1); c.lineTo(22, b.h); } c.fill();
      c.font = izF(400, 22); c.fillStyle = '#fff';
      b.ws.forEach((r, j) => { const age = T - (b.lw[j].t - EARLY); if (age <= 0) return; const a = izSm(age / .53); c.globalAlpha = c.globalAlpha; c.save(); c.globalAlpha *= a; c.fillText(r[3], 20 + r[0], 35 + r[1] * 28 + (1 - a) * 8); c.restore(); });
      if (b.dots > 0) for (let d = 0; d < 3; d++){ const pl = .5 + .5 * Math.sin((T - b.on) * 10 - d * 1.14); c.save(); c.globalAlpha *= (.48 + .52 * pl) * b.dots; c.fillStyle = '#e6e6ec'; c.beginPath(); c.arc(22 + d * 13, 27 - 4 * pl, 4 * b.dots, 0, 7); c.fill(); c.restore(); }
      c.restore();
      if (b === last && b.me && T > b.end + .8 && dis === 0){ c.globalAlpha = izSm((T - b.end - .8) / .4) * .8; c.fillStyle = '#aeb8c8'; c.font = izF(400, 15); c.textAlign = 'right'; c.fillText('Okundu', IZ_SX + IZ_SW - 8, IZ_ST + 322); c.textAlign = 'left'; c.globalAlpha = 1; }
      if (dis > 0) izDust(c, x, yy, b.w, b.h, dis, b.me);
    });
  },
  arama(c, s, T, p){
    const y = IZ_ST + 40, li = s.lines[izCurLine(s, T)], lw = lineWords[li], miss = T > s.tEnd - .4, gone = izSm((T - s.tEnd + .4) / .6);
    izCard(c, IZ_SX, y, IZ_SW, 186, 27, izGrad(c, IZ_SX, y, IZ_SX + IZ_SW, y + 186, [[0, '#22304af5'], [1, '#101427f5']]));
    const nm = ((M.artist || 'Deniz') + '').slice(0, 18), ax = IZ_SX + 50, ay = y + 50;
    c.fillStyle = izGrad(c, ax - 27, ay - 27, ax + 27, ay + 27, [[0, '#ccabff'], [1, '#785ce2']]); c.beginPath(); c.arc(ax, ay, 27, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.font = izF(500, 28); c.textAlign = 'center'; c.fillText(nm[0] ? nm[0].toLocaleUpperCase(UPL) : 'D', ax, ay + 10); c.textAlign = 'left';
    c.font = izF(630, 22); let nm2 = nm; while (nm2.length > 2 && c.measureText(nm2).width > 150) nm2 = nm2.slice(0, -1); c.fillText(nm2 + (nm2 !== nm ? '…' : ''), ax + 40, ay - 4);
    const ring = T - s.t0, st = miss ? 'Cevapsız arama' : ring < 2.4 ? 'Gelen arama' : 'Çalıyor • 00:' + String(Math.floor(ring - 2.4) % 60).padStart(2, '0');
    c.font = izF(400, 16); c.fillStyle = miss ? '#ff8790' : '#c6d2e8'; c.fillText(st, ax + 40, ay + 20);
    c.save(); c.globalAlpha = 1 - gone; const kx = IZ_SX + IZ_SW - 140 + Math.sin(T * 48) * 1.6;
    c.fillStyle = '#fa4754'; c.beginPath(); c.arc(kx + 27, ay, 27, 0, 7); c.fill(); c.save(); c.translate(kx + 27, ay); c.rotate(Math.PI * .75); izIcon(c, 'phone', -12, -12, 24, '#fff'); c.restore();
    const pr = T % 1; c.strokeStyle = 'rgba(51,255,136,' + ((1 - pr) * .37).toFixed(3) + ')'; c.lineWidth = pr * 13; c.beginPath(); c.arc(kx + 95, ay, 27 + pr * 6.5, 0, 7); c.stroke();
    c.fillStyle = '#24c86b'; c.beginPath(); c.arc(kx + 95, ay, 27, 0, 7); c.fill(); izIcon(c, 'phone', kx + 83, ay - 12, 24, '#fff'); c.restore();
    // ses dalgası: müzikle oynar, cevapsız kalınca kırmızı ve düz
    const lv = .55 + (L.low || 0) * .8 + (L.mid || 0) * .6;
    for (let i = 0; i < 59; i++){
      const amp = Math.abs(Math.sin(i * .69 + T * 5) * Math.sin(i * .22 - T * 2.7)) * Math.sin(i / 59 * Math.PI) * lv, h = 3 + 27 * Math.min(1, amp) * (1 - gone);
      c.globalAlpha = .39 + .61 * (.5 + .5 * Math.sin(i * .22 - 6 * T)); c.fillStyle = gone > .95 ? '#ff8594' : i % 2 ? '#95afff' : '#b08aff'; izRR(c, IZ_SX + 23 + i * 6, y + 114 - h / 2, 3, h, 1.5); c.fill();
    }
    c.globalAlpha = 1; izLyric(c, lw, T, IZ_SX + 23, y + 164, izF(500, 21), 352, 26, '#fff');
  },
  hava(c, s, T, p){
    const y = IZ_ST + 10, v = T - s.t0, li = s.lines[izCurLine(s, T)], lw = lineWords[li];
    izCard(c, IZ_SX, y, IZ_SW, 268, 27, izGrad(c, IZ_SX, y, IZ_SX + IZ_SW * .6, y + 268, [[0, '#537ead'], [.54, '#284165'], [1, '#14243e']]));
    c.save(); izRR(c, IZ_SX, y, IZ_SW, 268, 27); c.clip(); c.translate(IZ_SX, y);
    const shower = izSm((v - .76) / 2) * (1 - .75 * izSm((p - .8) / .2));
    const moon = c.createRadialGradient(307, 46, 0, 307, 46, 72); moon.addColorStop(0, '#fff8ceae'); moon.addColorStop(1, '#ffeac600');
    c.fillStyle = moon; c.beginPath(); c.arc(307, 46, 72, 0, 7); c.fill(); c.fillStyle = '#fff3d1'; c.beginPath(); c.arc(307, 46, 23, 0, 7); c.fill();
    for (let j = 0; j < 2; j++){
      const x = 242 + 31 * j + 17 * Math.sin(v * .92 + j), yy = 60 + j * 15;
      c.fillStyle = izGrad(c, 0, yy - 29, 0, yy + 20, [[0, j ? '#eff6ff' : '#b5c9df'], [1, j ? '#849bb8' : '#738aaa']]);
      c.beginPath(); c.moveTo(x - 40, yy + 16); c.bezierCurveTo(x - 68, yy + 12, x - 61, yy - 21, x - 36, yy - 16); c.bezierCurveTo(x - 29, yy - 52, x + 20, yy - 49, x + 24, yy - 18); c.bezierCurveTo(x + 62, yy - 24, x + 62, yy + 18, x + 37, yy + 16); c.fill();
    }
    c.strokeStyle = '#ccedff'; c.lineWidth = 1.4;
    for (let j = 0; j < 62; j++){ const yy = (j * 31 + v * (111 + j % 7 * 12)) % 56, x = 216 + j * 43 % 138 - yy * .32; c.globalAlpha = shower * Math.sin(Math.PI * yy / 56) * .75; c.beginPath(); c.moveTo(x, yy + 94); c.lineTo(x - 3, yy + 103); c.stroke(); }
    c.globalAlpha = 1; const r = izSm((v - .4) / 3.6);
    c.fillStyle = '#0c213d73'; izRR(c, 19, 151, 358, 54, 13); c.fill();
    for (let j = 0; j < 60; j++){ const h = 3 + izSm((r - j / 68) * 8) * (6 + 18 * Math.pow(Math.sin(j * .071), 2) + 6 * Math.sin(j * 2.7)); c.fillStyle = j < r * 60 ? '#88d4ff' : '#6e8bad'; c.fillRect(31 + j * 5.6, 186 - h, 3.6, h); }
    c.fillStyle = '#c9dcef'; c.font = izF(400, 10); ['Şimdi', '15 dk', '30 dk', '45 dk', '1 sa'].forEach((x, j) => c.fillText(x, 30 + 77 * j, 199));
    c.fillStyle = '#fff'; c.font = izF(600, 17); izIcon(c, 'pin', 22, 18, 20, '#fff'); c.fillText(((M.title || 'Sahil') + '').slice(0, 22), 48, 35);
    c.font = izF(300, 62); c.fillText(Math.round(17 - 5 * izSm((v - .7) / 4)) + '°', 22, 104);
    c.font = izF(400, 16); c.fillText(v < 1.4 ? 'Bulutlu' : p < .8 ? 'Sağanak yağış' : 'Hafif yağmur', 24, 130);
    c.restore(); izLyric(c, lw, T, IZ_SX + 23, y + 244, izF(500, 21), 352, 25, '#fff');
  },
  not(c, s, T, p){
    const y = IZ_ST, h = 296, fam = '"Caveat", "Segoe Print", cursive';
    izCard(c, IZ_SX, y, IZ_SW, h, 27, '#fff9ea'); c.save(); izRR(c, IZ_SX, y, IZ_SW, h, 27); c.clip();
    c.fillStyle = '#dad5c7'; for (let k = 1; k < 9; k++) c.fillRect(IZ_SX, y + 36 + 37 * k, IZ_SW, 1); c.restore();
    izIcon(c, 'note', IZ_SX + 24, y + 13, 18, '#ad7004'); c.fillStyle = '#ad7004'; c.font = izF(400, 17); c.fillText('Notlar', IZ_SX + 50, y + 28);
    c.textAlign = 'right'; c.fillText('Taslak', IZ_SX + IZ_SW - 24, y + 28); c.textAlign = 'left';
    c.fillStyle = '#25232b'; c.font = izF(630, 26); c.fillText('Sana yazamadıklarım', IZ_SX + 24, y + 66);
    let row = 0, caret = null; c.font = '600 30px ' + fam;
    s.lines.forEach((li, j) => {
      const lw = lineWords[li]; if (T < lw[0].t - EARLY - .1) return;
      let txt = ''; lw.forEach((w, k) => { const a = w.t - EARLY, b = Math.min(k + 1 < lw.length ? lw[k + 1].t - EARLY : a + .7, a + 1), raw = (w.raw || ''); const n = clamp(Math.floor((T - a) / Math.max(.05, b - a) * raw.length + 1), 0, raw.length); if (T >= a) txt += (k ? ' ' : '') + raw.slice(0, n); });
      // satır uzunsa ikiye böl
      const parts = []; let cur = ''; txt.split(' ').forEach(wd => { const t2 = cur ? cur + ' ' + wd : wd; if (c.measureText(t2).width > 345 && cur){ parts.push(cur); cur = wd; } else cur = t2; }); parts.push(cur);
      parts.forEach(pt => { const yy = y + 105 + 37 * row; c.fillStyle = '#25232b'; c.fillText(pt, IZ_SX + 24, yy); caret = [IZ_SX + 24 + c.measureText(pt).width + 3, yy]; row++; });
      // bazı satırlar sonraki satır gelince kırmızıyla karalanır
      const nx = s.lines[j + 1] != null ? lineWords[s.lines[j + 1]] : null;
      if (nx && hash01(li * 13 + 5) < .34){ const k = izSm((T - nx[0].t + EARLY + .5) / .64); if (k > 0){ const yy = y + 105 + 37 * (row - 1) - 9, w = c.measureText(parts[parts.length - 1]).width * k;
        c.strokeStyle = '#db4146'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(IZ_SX + 22, yy + 4); c.quadraticCurveTo(IZ_SX + 22 + w * .4, yy - 4, IZ_SX + 22 + w, yy); c.lineTo(IZ_SX + 24 + w * .1, yy + 7); c.lineTo(IZ_SX + 24 + w, yy + 5); c.stroke(); } }
    });
    if (row > 5){ /* çok satırda kâğıt taşmasın: üstten kayar gibi eski satırlar silik */ }
    if (caret && T < s.tEnd){ c.globalAlpha = .5 + .5 * Math.sin(T * 10); c.fillStyle = '#e69617'; c.fillRect(caret[0], caret[1] - 22, 2, 25); c.globalAlpha = 1; }
  },
  foto(c, s, T, p){
    const vis = [];
    s.lines.forEach((li, j) => { const lw = lineWords[li], on = lw[0].t - EARLY - .5; if (T >= on) vis.push([li, j, on, lw]); });
    vis.forEach(([li, j, on, lw], k) => {
      const depth = vis.length - 1 - k; if (depth > 2) return;
      const arrive = izSm((T - on) / .86), rot = [7, -8, 2, -5][j % 4] + (1 - arrive) * 10, back = izSm((T - (vis[k + 1] ? vis[k + 1][2] : 1e9)) / .8);
      c.save(); c.globalAlpha = arrive * (1 - .35 * depth);
      c.translate(IZ_SX + IZ_SW / 2 + j % 2 * 20 - 10 + 60 * (1 - arrive) - 70 * back - 20 * Math.max(0, depth - 1), IZ_ST + 300 - 40 * back); c.rotate((rot - 10 * back) * Math.PI / 180);
      c.shadowColor = 'rgba(17,7,34,.31)'; c.shadowBlur = 25; c.shadowOffsetY = 12; c.fillStyle = '#fffaf2'; izRR(c, -161, -290, 322, 286, 6); c.fill(); c.shadowBlur = 0; c.shadowOffsetY = 0;
      izStill(c, -151, -280, 302, 196, li % 3, clamp((T - on) / 6, 0, 1), T);
      c.textAlign = 'center'; c.font = 'italic 21px Georgia, "Gloock", serif'; c.fillStyle = '#2e2531';
      const txt = lw.filter(w => T >= w.t - EARLY).map(w => w.raw).join(' '); let t2 = txt; while (t2.length > 3 && c.measureText(t2).width > 300) t2 = t2.slice(0, -1);
      c.fillText(t2 + (t2 !== txt ? '…' : ''), 0, -40); c.textAlign = 'left'; c.restore();
    });
  },
  bildirim(c, s, T, p){
    const apps = [['chat', '#20bd71', 'Mesajlar'], ['time', '#ff8638', 'Anımsatıcılar'], ['pin', '#3578ff', 'Haritalar'], ['phone', '#24c86b', 'Telefon']];
    const vis = []; s.lines.forEach((li, j) => { const lw = lineWords[li], on = lw[0].t - EARLY - .6; if (T >= on) vis.push([li, j, on, lw]); });
    vis.forEach(([li, j, on, lw], k) => {
      const depth = vis.length - 1 - k, a = izSm((T - on) / .61); if (depth > 2) return;
      const shift = vis.slice(k + 1).reduce((acc, v) => acc + 96 * izSm((T - v[2]) / .84), 0), yy = IZ_ST + 4 + 96 * Math.min(2, vis.length - 1) - shift + (1 - a) * 18;
      const [ic, col, nm] = apps[(li + s.si) % apps.length];
      c.save(); c.globalAlpha = a * (depth === 2 ? .45 : 1); c.translate(IZ_SX + 134 * (1 - izSm((T - on) / .83)), yy);
      izCard(c, 0, 0, IZ_SW, 84, 27, izGrad(c, 0, 0, IZ_SW, 84, [[0, '#22304af5'], [1, '#101427f5']]));
      c.fillStyle = col; izRR(c, 17, 18, 48, 48, 15); c.fill(); izIcon(c, ic, 27.5, 28.5, 27, '#fff');
      c.fillStyle = '#fff'; c.font = izF(630, 19); c.fillText(nm, 80, 36); c.fillStyle = '#c6d2e8'; c.font = izF(400, 15); c.textAlign = 'right'; c.fillText('şimdi', IZ_SW - 18, 36); c.textAlign = 'left';
      c.font = izF(400, 19); const txt = izWordsText(lw);
      c.restore(); c.save(); c.translate(IZ_SX + 134 * (1 - izSm((T - on) / .83)), yy); c.globalAlpha = a; let lwc = lw;
      c.font = izF(400, 19); if (c.measureText(txt).width > 300){ let n = lw.length; while (n > 1 && c.measureText(lw.slice(0, n).map(w => w.raw).join(' ') + '…').width > 300) n--; lwc = lw.slice(0, n); }
      izLyric(c, lwc, T, 80, 62, izF(400, 19), 300, 22, '#fff', a * (depth === 2 ? .45 : 1)); c.restore();
    });
  },
  yol(c, s, T, p){
    const y = IZ_ST + 4, li = s.lines[izCurLine(s, T)], lw = lineWords[li], f = izSm((T - s.t0 - .3) / Math.max(3, s.tEnd - s.t0 - 1)), done = f >= .999;
    izCard(c, IZ_SX, y, IZ_SW, 290, 30, izGrad(c, IZ_SX, y, IZ_SX + IZ_SW, y + 290, [[0, '#22304af5'], [1, '#101427f5']]));
    c.save(); izRR(c, IZ_SX, y, IZ_SW, 290, 30); c.clip();
    c.fillStyle = '#087960'; c.fillRect(IZ_SX, y, IZ_SW, 76); izIcon(c, done ? 'check' : 'turn', IZ_SX + 20, y + 22, 30, '#fff', 2.4);
    izMap(c, IZ_SX, y + 76, IZ_SW, 158, s.si * 11 + 3, f, T, true, 1.25 - .2 * f); c.restore();
    izLyric(c, lw, T, IZ_SX + 64, y + 34, izF(630, 20), 316, 24, '#fff');
    const d = izMapData(s.si * 11 + 3); c.fillStyle = '#fff'; c.font = izF(630, 22); c.fillText(done ? 'Varıldı' : Math.ceil((1 - f) * Math.round(d.L / 5)) * 10 + ' m', IZ_SX + 22, y + 270);
    c.fillStyle = '#c6d2e8'; c.font = izF(400, 16); c.textAlign = 'right'; c.fillText(((M.title || 'Eski İskele') + '').slice(0, 24), IZ_SX + IZ_SW - 22, y + 270); c.textAlign = 'left';
  },
  pil(c, s, T, p){
    const y = IZ_ST + 40, v = T - s.t0, dur = Math.max(4, s.tEnd - s.t0), power = Math.max(1, Math.ceil(10 * (1 - clamp(v / dur, 0, 1)))), li = s.lines[izCurLine(s, T)], lw = lineWords[li];
    izCard(c, IZ_SX, y, IZ_SW, 170, 27, izGrad(c, IZ_SX, y, IZ_SX + IZ_SW, y + 170, [[0, '#22304af5'], [1, '#101427f5']]));
    c.strokeStyle = '#ffffff88'; c.lineWidth = 2; izRR(c, IZ_SX + 23, y + 22, 55, 27, 7); c.stroke(); c.fillStyle = '#ff4b57'; izRR(c, IZ_SX + 27, y + 26, 47 * power / 10, 19, 3); c.fill();
    c.fillStyle = '#fff'; c.font = izF(630, 22); c.fillText('%' + power, IZ_SX + 90, y + 43);
    const so = p < .7 ? 1 : p < .85 ? .55 + .45 * Math.sin(T * 18) : .15; c.globalAlpha = so; izIcon(c, 'wifi', IZ_SX + IZ_SW - 47, y + 23, 24, '#fff'); c.globalAlpha = 1;
    c.font = izF(630, 22); c.fillText(p < .8 ? 'Düşük pil' : 'Bağlantı kesildi', IZ_SX + 23, y + 92);
    izLyric(c, lw, T, IZ_SX + 23, y + 128, izF(400, 17), 352, 22, '#c6d2e8');
  }
};
// polaroid içi resim: deniz, gün batımı, yelkenli / fener / iskele bankı (İz • Hatıra'daki gibi)
function izStill(c, x, y, w, h, j, a, T){
  // resmin kendisi (gökyüzü, güneş, dalgalar, ışıltılar) yavaş değiştiği için 40 adımda önbelleğe alınır; kuşlar ve fener ışığı canlı
  IZ.still = IZ.still || [];
  let cv = IZ.still[j]; if (!cv){ cv = IZ.still[j] = document.createElement('canvas'); cv.width = 604; cv.height = 392; izStillDraw(cv.getContext('2d'), j, .4); }
  const z = 1.04 + .05 * a; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.drawImage(cv, x - w * (z - 1) * (.2 + .6 * a), y - h * (z - 1) * .5, w * z, h * z); c.restore();
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.scale(w / 604, h / 392);
  for (let k = 0; k < 4; k++){ const xx = 109 + k * 54 + a * 55, yy = 80 + Math.sin(k * 4) * 22, hh = Math.sin(k + T * 4) * 8; c.strokeStyle = '#151623'; c.lineWidth = 3; c.beginPath(); c.moveTo(xx - 13, yy - hh); c.quadraticCurveTo(xx - 4, yy - 4, xx, yy); c.quadraticCurveTo(xx + 5, yy - 4, xx + 13, yy - hh); c.stroke(); }
  if (j === 1){ c.fillStyle = '#fff2bd44'; c.beginPath(); c.moveTo(433, 123); c.lineTo(0, 87 + 65 * Math.sin(T * 1.7)); c.lineTo(0, 161 + 65 * Math.sin(T * 1.7)); c.fill(); }
  else if (j === 0){ c.fillStyle = '#111829'; c.save(); c.translate(76 + 150 * a, 313 + 2 * Math.sin(T * 3)); c.fill(IZ.boat || (IZ.boat = new Path2D('M0 0H124L108 17H15Z M58 -108H62V0H58Z M52 -96V-8H-2Z M69 -87V-8H113Z'))); c.restore(); }
  c.restore();
}
function izStillDraw(c, j, a){
  const x = 0, y = 0, w = 604, h = 392, T = 0;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.scale(w / 604, h / 392);
  const cols = [['#34465c', '#f7af89'], ['#39284c', '#d77475'], ['#1f262c', '#adb4c0']][j];
  c.fillStyle = izGrad(c, 0, 0, 0, 392, [[0, cols[0]], [.7, cols[1]], [1, cols[0]]]); c.fillRect(0, 0, 604, 392);
  c.fillStyle = '#fff2cf'; c.beginPath(); c.arc(425 - 118 * j + a * 21, 150 + j * 29, 48 + 19 * j, 0, 7); c.fill();
  for (let l = 0; l < 3; l++){ c.fillStyle = ['#18203266', '#182032aa', '#121a2b'][l]; c.beginPath(); c.moveTo(0, 392); for (let xx = 0; xx <= 606; xx += 6) c.lineTo(xx, 222 + l * 39 + 34 * Math.sin(xx * .011 + l + j * 2 + a * .3) + 12 * Math.sin(xx * .023 + j)); c.lineTo(606, 392); c.fill(); }
  if (j === 2){ c.fillStyle = '#101422'; c.fillRect(0, 320, 604, 72); for (let i = 0; i < 2; i++){ const xx = 286 + i * 36; c.fillRect(xx - 12, 266, 25, 62); c.beginPath(); c.arc(xx, 254, 12, 0, 7); c.fill(); } c.fillRect(237, 304, 133, 9); c.fillRect(237, 280, 133, 15); for (const xx of [247, 353]) c.fillRect(xx, 290, 6, 48); }
  else {
    c.fillStyle = j ? '#2a1d36' : '#122039'; c.fillRect(0, 264, 604, 130);
    for (let i = 0; i < 140; i++){ c.fillStyle = i % 4 ? '#ffffff26' : '#f9bd8b66'; c.fillRect((i * 111.1) % 604 + 7 * Math.sin(T + i), 269 + i * 17 % 125, 6 + i % 21, 1.6); }
    c.fillStyle = '#111829';
    if (j){ c.fill(new Path2D('M407 286L425 137H458L476 286Z M414 136H470V146H414Z M412 109L442 82 472 109Z M353 281L478 247 604 290V392H256Z')); c.fillStyle = '#fff1b4'; c.fillRect(425, 110, 33, 24); }
  }
  c.restore();
}
// balonun toz olup dağılması (soldan sağa silinirken kırıntılar yukarı sağa uçar)
function izDust(c, x, y, w, h, k, me){
  if (!IZ.dust) { IZ.dust = []; let s = 933; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 420; i++) IZ.dust.push([r(), r(), r(), r(), r()]); }
  const edge = (w + 40) * (1 - k) - 13;
  IZ.dust.forEach(([u, v, r, s2, q]) => {
    const px0 = u * w, age = (px0 - edge + 16 - 30 * r) / (w + 65) * 1.36; if (age < 0 || age > 1.16) return;
    const kk = age / 1.16, m = Math.pow(kk, 1.38), px = x + px0 + m * (26 + 154 * s2) + kk * 19 * Math.sin(12 * kk + 17 * q), py = y + v * h - m * (160 * r + 12) + kk * 46 * Math.sin(7 * q + kk * 4);
    c.globalAlpha = Math.pow(1 - kk, 1.3); c.fillStyle = q > .75 ? '#f6fbff' : q > .68 ? '#67c6ff' : me ? '#117aff' : '#55565e';
    const rad = (1 - kk) * 2.5; c.fillRect(px, py, rad * (1 + kk * s2 * 4), rad);
  });
  c.globalAlpha = 1;
}

function drawIz(T, P, VW, VH, li){
  const secs = izBuild(), now = nowS(), dt = clamp(now - (IZ.t || now), 0, .1); IZ.t = now;
  // arka plan: koyu; fotoğraf seçildiyse bulanık ve karartılmış hâli, yoksa yavaş kayan yumuşak ışıklar
  const im = filmImage(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  if (im){ g.imageSmoothingEnabled = true; g.drawImage(modBlur(im), -VW * .05, -VH * .05, VW * 1.1, VH * 1.1); g.fillStyle = 'rgba(12,13,17,.62)'; g.fillRect(0, 0, VW, VH); }
  else {
    // yumuşak ışıklar küçük bir tuvalde çizilip büyütülür (tam ekran degrade her karede pahalı)
    const ch = li >= 0 && isChorusLi(li) ? 1 : 0; IZ.ch = (IZ.ch || 0) + (ch - (IZ.ch || 0)) * (1 - Math.exp(-dt * 2));
    if (!IZ.bg){ IZ.bg = document.createElement('canvas'); IZ.bgc = IZ.bg.getContext('2d'); }
    const bw = 160, bh = Math.max(40, Math.round(160 * VH / VW)); if (IZ.bg.width !== bw || IZ.bg.height !== bh){ IZ.bg.width = bw; IZ.bg.height = bh; }
    const x = IZ.bgc; x.fillStyle = '#141519'; x.fillRect(0, 0, bw, bh);
    [[.25, .3, '#2b4bff'], [.78, .62, '#ff5a8a'], [.5, .9, '#14c38e']].forEach(([px, py, col], k) => {
      const cx = bw * (px + .06 * Math.sin(T * .11 + k * 2)), cy = bh * (py + .05 * Math.cos(T * .09 + k)), r = Math.max(bw, bh) * (.42 + .05 * k);
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, col + (IZ.ch > .5 ? '30' : '1c')); gr.addColorStop(1, col + '00'); x.fillStyle = gr; x.fillRect(0, 0, bw, bh);
    });
    g.imageSmoothingEnabled = true; g.drawImage(IZ.bg, 0, 0, VW, VH);
  }
  g.restore();
  // düzlem: ekran dışı tuvale çizilir, sonra eğik (perspektif) yansıtılır
  // ekran dışı tuval ekrandaki boyutuna göre (gereğinden büyük olmasın); gelecek harita kartları önceden hazırlanır
  const R = clamp(Math.round(Math.min(VW / 575, VH / 640) * 1.15 * 4) / 4, 1, 2);
  if (!IZ.off || IZ.R !== R){ IZ.R = R; IZ.off = IZ.off || document.createElement('canvas'); IZ.off.width = IZ_PW * R; IZ.off.height = IZ_PH * R; IZ.oc = IZ.off.getContext('2d'); IZ.ck = -1; }
  for (const s of secs){ if (T > s.t0 - 8 && T < s.t0){ if (s.kind === 'konum') izMapLayer(izMapData(s.si * 7 + 1)); else if (s.kind === 'yol') izMapLayer(izMapData(s.si * 11 + 3)); break; } }
  const c = IZ.oc; c.setTransform(R, 0, 0, R, 0, 0); c.clearRect(0, 0, IZ_PW, IZ_PH); c.textBaseline = 'alphabetic';
  // hangi bölüm(ler) görünür
  const act = []; secs.forEach(s => { if (T >= s.t0 - .2 && T < s.tOut + .8) act.push(s); });
  const want = act.some(s => T >= s.t0 + .3 && T < s.tOut) ? 1 : 0; IZ.focus += (want - IZ.focus) * (1 - Math.exp(-dt * 2.2)); const focus = izSm(IZ.focus);
  // tarih ve saat (gerçek saat): söz varken bulanık ve soluk
  // tarih ve saat (gerçek saat): dakikada bir çizilip saklanır; söz varken bulanık kopyasına geçer ve solar
  const d = new Date(), mk = d.getHours() * 60 + d.getMinutes();
  if (IZ.ck !== mk){ IZ.ck = mk; const mkc = blur => { const cv = document.createElement('canvas'); cv.width = IZ_PW * R; cv.height = 130 * R; const x = cv.getContext('2d'); x.scale(R, R);
      if (blur && 'filter' in x) x.filter = 'blur(5px)';
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = izF(550, 18); x.fillText(d.toLocaleDateString('tr-TR', {weekday: 'long', day: 'numeric', month: 'long'}), IZ_PW / 2, 24);
      x.font = izF(700, 104); if ('letterSpacing' in x) x.letterSpacing = '-5px'; x.fillStyle = izGrad(x, 0, 30, 0, 120, [[0, '#fff'], [1, '#c4c9d4']]);
      x.fillText(d.toLocaleTimeString('tr-TR', {hour: '2-digit', minute: '2-digit'}), IZ_PW / 2, 116); return cv; };
    IZ.clk = [mkc(false), mkc(true)]; }
  c.save(); c.globalAlpha = (.92 - .6 * focus) * (1 - focus); c.drawImage(IZ.clk[0], 0, 0, IZ_PW, 130);
  c.globalAlpha = (.92 - .6 * focus) * focus; c.drawImage(IZ.clk[1], 0, 0, IZ_PW, 130);
  c.restore(); c.textAlign = 'left';
  // kartlar: giriş (aşağıdan, bulanıktan) ve çıkış (yukarı, bulanığa)
  act.forEach(s => {
    const a = izSm((T - s.t0) / .7), b = s.kind === 'mesaj' ? 0 : izSm((T - s.tOut) / .6), out = s.kind === 'mesaj' ? clamp((T - s.tOut + .9) / 1.3, 0, 1) : 0;
    if (a <= 0 || b >= 1 || (s.kind === 'mesaj' && T > s.tOut + .5)) return;
    c.save(); c.globalAlpha = a * (1 - b); c.translate(IZ_PW / 2, IZ_ST + 150); c.scale(1 - .09 * (1 - a) - .05 * b, 1 - .09 * (1 - a) - .05 * b); c.translate(-IZ_PW / 2, -(IZ_ST + 150) + (1 - a) * 40 - b * 50);
    const p = clamp((T - s.t0) / Math.max(1, s.tEnd - s.t0), 0, 1);
    try { IZ_DRAW[s.kind](c, s, T, p, out); } catch (e) { /* bir kart hata verirse ötekiler çizilmeye devam eder */ }
    if ('filter' in c) c.filter = 'none'; c.restore();
  });
  // kamera: yavaş salınım; sözde kartlara yaklaşır, nakaratta biraz daha hareketli, vuruşta hafif itme
  const beat = S.beatflash !== false ? (L.beat || 0) : 0, wave = Math.pow(Math.sin(Math.PI * T / 8), 2), chorus = li >= 0 && isChorusLi(li) ? 1 : 0;
  const roll = (-5.8 + 2.6 * Math.sin(T * .62) - 3 * focus) * Math.PI / 180, pitch = (15 + 5 * Math.sin(T * .97) + 3 * focus + 3 * chorus * Math.sin(T * .7)) * Math.PI / 180, yaw = (-10 + 6 * Math.sin(T * .48) - 4 * focus) * Math.PI / 180;
  const zz = .93 + .07 * wave + .12 * focus + .025 * beat, sc = Math.min(VW / 575, VH / 640) * zz, Dp = 1070;
  const cx = VW / 2 + (4 * Math.sin(T * .64)) * sc, cy = VH * .5 + (6 * Math.sin(.9 * T) - 34 * focus) * sc;
  const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch), cyw = Math.cos(yaw), syw = Math.sin(yaw);
  const proj = (px, py) => {
    let x = px - IZ_PW / 2, y = py - IZ_PH / 2, z = 0;
    let x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;           // rotateY
    let y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;              // rotateX
    let x3 = x1 * cr - y2 * sr, y3 = x1 * sr + y2 * cr;            // rotateZ
    const k = Dp / (Dp - z2); return [cx + x3 * k * sc, cy + y3 * k * sc];
  };
  // düzlemin eğimi: merkezdeki eğik (perspektif) yansımanın doğrusal karşılığıyla tek parça çizilir (dikiş olmasın)
  const C0 = proj(IZ_PW / 2, IZ_PH / 2), X1 = proj(IZ_PW / 2 + 50, IZ_PH / 2), Y1 = proj(IZ_PW / 2, IZ_PH / 2 + 50);
  const ma = (X1[0] - C0[0]) / 50, mb = (X1[1] - C0[1]) / 50, mc = (Y1[0] - C0[0]) / 50, md = (Y1[1] - C0[1]) / 50;
  g.save(); g.imageSmoothingEnabled = true;
  g.setTransform(ma, mb, mc, md, C0[0] - ma * IZ_PW / 2 - mc * IZ_PH / 2, C0[1] - mb * IZ_PW / 2 - md * IZ_PH / 2);
  g.drawImage(IZ.off, 0, 0, IZ_PW, IZ_PH);
  g.restore(); g.setTransform(1, 0, 0, 1, 0, 0);
  // son bölümün sonunda ekran kararır (telefon kapandı)
  const last = secs[secs.length - 1];
  if (last && last.kind === 'pil' && T > last.tEnd){ g.fillStyle = 'rgba(2,3,9,' + clamp((T - last.tEnd) / 1.6, 0, .92).toFixed(3) + ')'; g.fillRect(0, 0, VW, VH); }
}
