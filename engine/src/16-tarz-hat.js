/* ---------- Hat ----------
   Şarkı bir metro hattıdır: her kelime bir durak. Hat metro haritaları gibi yatay ve 45 derecelik parçalarla çizilir,
   her söz satırında yön değiştirir. Tren kelime söylenirken durağa varır; o anki durağın adı büyük ve parlak yazılır, geçilen
   duraklar sönük kalır. Nakarat başka renkli hatta aktarmadır. Arkada silik başka hatlar, köşede hat rozeti ve "sonraki durak". */
const HAT = {key: '', plan: null, tile: null, cam: null, lastT: null};
const HAT_COL = ['#ff5a3c', '#3cc4ff', '#ffc53c', '#a77bff', '#34d399', '#ff6fb1'];
const hatF = (s, w) => (w || 600) + ' ' + s.toFixed(1) + 'px "Inter", "Segoe UI", system-ui, sans-serif';
function hatPlan(){
  const key = (M.key || '') + ':' + lineWords.length; if (HAT.plan && HAT.key === key) return HAT.plan;
  g.save(); g.font = hatF(30, 500);
  const st = [], pts = [], dirs = [0, -1, 0, 1];   // her satır: düz, yukarı çapraz, düz, aşağı çapraz
  let x = 0, y = 0, sec = 0, prevCh = null, prevEnd = -9, n = 0; pts.push({x, y, c: 0});
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return;
    const ch = isChorusLi(li); if (prevCh !== null && (ch !== prevCh || lw[0].t - prevEnd > 5)) sec++;
    const col = HAT_COL[sec % HAT_COL.length], d = dirs[n++ % dirs.length], ang = d * Math.PI / 4, ux = Math.cos(ang), uy = Math.sin(ang);
    // satır başında kısa bir düz parça (dönüş köşesi)
    x += 60; pts.push({x, y, c: col});
    lw.forEach((w, k) => {
      const word = (w.raw || '').trim(), sp = Math.max(170, g.measureText(word).width + 90);
      x += ux * sp; y += uy * sp; pts.push({x, y, c: col});
      st.push({x, y, nx: -uy, ny: ux, word, t: w.t - EARLY, li, col, side: st.length % 2 ? 1 : -1, sec, ch, first: k === 0 && prevCh !== null && ch !== prevCh});
    });
    prevCh = ch; prevEnd = lw[lw.length - 1].t;
  });
  g.restore();
  HAT.plan = {st, pts}; HAT.key = key; return HAT.plan;
}
function hatTile(){
  if (HAT.tile) return HAT.tile;
  const s = 900, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
  x.lineCap = 'round'; x.lineJoin = 'round';
  for (let k = 0; k < 7; k++){ x.strokeStyle = 'rgba(255,255,255,' + (.035 + hash01(k) * .03).toFixed(3) + ')'; x.lineWidth = 6 + hash01(k + 9) * 5;
    let px = hash01(k * 3) * s, py = hash01(k * 3 + 1) * s; x.beginPath(); x.moveTo(px, py);
    for (let j = 0; j < 6; j++){ const a = Math.floor(hash01(k * 17 + j) * 8) * Math.PI / 4, l = 80 + hash01(k * 13 + j) * 220; px += Math.cos(a) * l; py += Math.sin(a) * l; x.lineTo(px, py); }
    x.stroke(); }
  x.fillStyle = 'rgba(255,255,255,.05)'; for (let k = 0; k < 40; k++){ x.beginPath(); x.arc(hash01(k * 7) * s, hash01(k * 7 + 3) * s, 5, 0, 6.283); x.fill(); }
  HAT.tile = g.createPattern(c, 'repeat'); return HAT.tile;
}
function drawHat(T, P, VW, VH, li){
  const {st, pts} = hatPlan(), wide = VW >= VH, K = (wide ? VH : VW * 1.25) / 1000;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#0b0d12'; g.fillRect(0, 0, VW, VH);
  // tren nerede: son varılan durak ile sonraki arasında
  let i = -1; for (let k = 0; k < st.length; k++) if (T >= st[k].t) i = k;
  const nx = st[i + 1], cur = st[i];
  let tx = 0, ty = 0, moving = 0;
  if (!cur){ const a = st[0]; if (a){ const u = clamp(1 - (a.t - T) / 1.2, 0, 1); tx = a.x * u * u; ty = a.y * u * u; } }
  else if (nx){ const travel = Math.min(.7, (nx.t - cur.t) * .8), u = clamp((T - (nx.t - travel)) / travel, 0, 1), e = u * u * (3 - 2 * u); moving = u > 0 && u < 1 ? 1 : 0;
    // köşelerden geçerek ilerle: iki durak arasındaki kırık çizgi üzerinde
    const a = pts.findIndex(p => p.x === cur.x && p.y === cur.y), b = pts.findIndex(p => p.x === nx.x && p.y === nx.y), seg = pts.slice(a, b + 1);
    let L2 = 0; const ls = []; for (let j = 1; j < seg.length; j++){ const l = Math.hypot(seg[j].x - seg[j - 1].x, seg[j].y - seg[j - 1].y); ls.push(l); L2 += l; }
    let want = L2 * e, j = 0; while (j < ls.length - 1 && want > ls[j]){ want -= ls[j]; j++; }
    const p0 = seg[j] || cur, p1 = seg[j + 1] || nx, f = ls[j] ? want / ls[j] : 0; tx = p0.x + (p1.x - p0.x) * f; ty = p0.y + (p1.y - p0.y) * f; }
  else { tx = cur.x; ty = cur.y; }
  // kamera trenin biraz önünde, yumuşak takip
  const dt = HAT.lastT == null || Math.abs(T - HAT.lastT) > 1 ? 1 : clamp((T - HAT.lastT) * 2.6, 0, 1); HAT.lastT = T;
  const look = nx ? {x: tx + (nx.x - tx) * .25, y: ty + (nx.y - ty) * .25} : {x: tx, y: ty};
  HAT.cam = HAT.cam && dt < 1 ? {x: HAT.cam.x + (look.x - HAT.cam.x) * dt, y: HAT.cam.y + (look.y - HAT.cam.y) * dt} : look;
  const zoom = K * (1.05 + .05 * Math.sin(T * .15)), cx = VW * (wide ? .46 : .5), cy = VH * .54;
  // arka plandaki silik hatlar (paralaks)
  g.save(); g.translate(cx - HAT.cam.x * zoom * .45, cy - HAT.cam.y * zoom * .45); g.scale(zoom * .9, zoom * .9); g.fillStyle = hatTile(); g.fillRect(HAT.cam.x * .5 - 3000, HAT.cam.y * .5 - 3000, 6000, 6000); g.restore();
  g.save(); g.translate(cx, cy); g.rotate(-.06); g.scale(zoom, zoom); g.translate(-HAT.cam.x, -HAT.cam.y);
  // hat: geçilen kısım dolu renk, gelecek kısım soluk
  g.lineCap = 'round'; g.lineJoin = 'round';
  const vis = p => Math.abs(p.x - HAT.cam.x) < 2600 / (zoom / K) && Math.abs(p.y - HAT.cam.y) < 2000;
  for (let j = 1; j < pts.length; j++){ const a = pts[j - 1], b = pts[j]; if (!vis(a) && !vis(b)) continue;
    const passed = b.x <= tx + .01 && (b.x !== a.x || b.y <= ty + .01) ? 1 : (a.x < tx ? .5 : 0);
    g.strokeStyle = '#05060a'; g.lineWidth = 26; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    g.strokeStyle = b.c || HAT_COL[0]; g.globalAlpha = passed ? 1 : .28; g.lineWidth = 16; g.beginPath(); g.moveTo(a.x, a.y);
    if (passed === .5){ g.lineTo(tx, ty); g.stroke(); g.globalAlpha = .28; g.beginPath(); g.moveTo(tx, ty); } g.lineTo(b.x, b.y); g.stroke(); g.globalAlpha = 1; }
  // duraklar
  st.forEach((s, k) => {
    if (!vis(s)) return; const done = k <= i, now = k === i, age = now ? T - s.t : 9;
    if (s.first){ g.fillStyle = '#05060a'; g.beginPath(); g.roundRect(s.x - 34, s.y - 20, 68, 40, 20); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.roundRect(s.x - 30, s.y - 16, 60, 32, 16); g.stroke(); }
    if (now && age < 1.2){ g.strokeStyle = s.col; g.globalAlpha = (1 - age / 1.2) * .8; g.lineWidth = 4; g.beginPath(); g.arc(s.x, s.y, 18 + age * 60, 0, 6.283); g.stroke(); g.globalAlpha = 1; }
    g.fillStyle = done ? '#fff' : '#0b0d12'; g.strokeStyle = done ? s.col : 'rgba(255,255,255,.35)'; g.lineWidth = 6; g.beginPath(); g.arc(s.x, s.y, now ? 15 : 11, 0, 6.283); g.fill(); g.stroke();
    // durak adı
    const big = now, sz = big ? 92 : 30, lift = big ? 1 - Math.pow(1 - clamp(age / .3, 0, 1), 3) : 1;
    const off = big ? 88 : 44; g.save(); g.translate(s.x + s.nx * s.side * off, s.y + s.ny * s.side * off); g.rotate(.06);
    g.font = hatF(sz, big ? 700 : 500); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (big){ g.globalAlpha = lift; g.shadowColor = s.col; g.shadowBlur = 40; g.fillStyle = '#fff'; g.fillText(s.word, 0, (1 - lift) * 20 * -s.side); g.shadowBlur = 0; }
    else { g.globalAlpha = done ? .45 : .22; g.fillStyle = done ? '#cfd3dc' : '#8a90a0'; g.fillText(s.word, 0, 0); }
    g.restore();
  });
  // tren
  if (st.length){ const nxp = nx || cur || st[0], ang = Math.atan2((nxp.y - ty) || 0, (nxp.x - tx) || 1);
    g.save(); g.translate(tx, ty); g.rotate(ang); g.fillStyle = '#fff'; g.shadowColor = 'rgba(255,255,255,.7)'; g.shadowBlur = 25; g.beginPath(); g.roundRect(-34, -13, 68, 26, 13); g.fill(); g.shadowBlur = 0;
    g.fillStyle = (cur || st[0]).col; g.fillRect(-26, -4, 52, 8); g.fillStyle = '#ffeaa0'; g.globalAlpha = moving ? 1 : .6; g.beginPath(); g.arc(30, 0, 4, 0, 6.283); g.fill(); g.restore(); }
  g.restore();
  // köşe bilgileri: hat rozeti, yön; sonraki durak
  const u = Math.min(VW, VH) / 100, c0 = cur || st[0];
  if (c0){ g.fillStyle = c0.col; g.beginPath(); g.roundRect(u * 4, u * 4, u * 9, u * 9, u * 2); g.fill(); g.fillStyle = '#0b0d12'; g.font = hatF(u * 5.4, 800); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('M' + (c0.sec + 1), u * 8.5, u * 8.7);
    g.textAlign = 'left'; g.fillStyle = 'rgba(238,240,244,.92)'; g.font = hatF(u * 3.2, 600); g.fillText((M.title || 'Hat').slice(0, 28) + ' yönü', u * 15.5, u * 7.2);
    g.fillStyle = 'rgba(238,240,244,.5)'; g.font = hatF(u * 2.4, 500); g.fillText(M.artist || '', u * 15.5, u * 11); }
  if (nx){ const lbl = 'Sonraki durak', w2 = nx.word; g.font = hatF(u * 2.4, 500); const a = g.measureText(lbl).width; g.font = hatF(u * 3.4, 700); const b = g.measureText(w2).width, bw = Math.max(a, b) + u * 6;
    g.fillStyle = 'rgba(255,255,255,.06)'; g.beginPath(); g.roundRect(VW - bw - u * 4, VH - u * 15, bw, u * 11, u * 2); g.fill();
    g.fillStyle = nx.col; g.fillRect(VW - bw - u * 4, VH - u * 15, u * .8, u * 11);
    g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillStyle = 'rgba(238,240,244,.55)'; g.font = hatF(u * 2.4, 500); g.fillText(lbl, VW - bw - u * 1.5, VH - u * 10);
    g.fillStyle = '#fff'; g.font = hatF(u * 3.4, 700); g.fillText(w2, VW - bw - u * 1.5, VH - u * 6); }
  const vg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .35, VW / 2, VH / 2, Math.hypot(VW, VH) * .6); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
  g.restore();
}
