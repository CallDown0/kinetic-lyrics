/* ---------- Kaset çalar ----------
   Odada rafın üstünde eski bir radyolu kasetçalar. Sözler kasetçaların turuncu LCD ekranında, nokta vuruşlu harflerle yanar
   (söylenen kelime yanar, gelmeyenler sönük hayalet olarak durur). Kamera şarkıya göre çekim değiştirir: satır söylenirken
   ekrana yakın, aralarda dönen makaralara, VU ibrelerine ya da bütün cihaza. Hoparlör zarları ritimde atar, bant soldan sağa sarılır.
   Nakaratta ekran yeşile döner ve ekranın altında ekolayzır çubukları oynar. */
const KST = {bg: null, bgKey: '', segs: null, segKey: '', vu: [0, 0], cam: null};
const KST_F = s => s.toFixed(1) + 'px "VT323", "Courier New", monospace';
// cihaz tasarım birimleriyle (gövde -500..500 x -270..270) çekim kutuları: [merkez x, merkez y, genişlik]
const KST_SHOT = {genis: [0, -10, 1180], lcd: [0, -118, 372], kaset: [0, 96, 360], vu: [0, -228, 330], hop: [-330, 40, 420]};
function kstRoom(VW, VH){
  const key = VW + 'x' + VH; if (KST.bg && KST.bgKey === key) return KST.bg;
  const c = document.createElement('canvas'); c.width = VW; c.height = VH; const x = c.getContext('2d');
  const w = x.createLinearGradient(0, 0, 0, VH); w.addColorStop(0, '#3a2a22'); w.addColorStop(.62, '#2b1f19'); w.addColorStop(.62, '#4a3020'); w.addColorStop(1, '#2a1a10');
  x.fillStyle = w; x.fillRect(0, 0, VW, VH);
  // duvar kâğıdı çizgileri
  x.globalAlpha = .06; x.fillStyle = '#e8c9a0'; const sw = Math.max(8, VW / 48); for (let i = 0; i < VW; i += sw * 2) x.fillRect(i, 0, sw * .35, VH * .62); x.globalAlpha = 1;
  // raf tahtası çizgileri
  x.globalAlpha = .12; x.strokeStyle = '#1a0e06'; for (let k = 0; k < 14; k++){ const y = VH * .62 + hash01(k + 3) * VH * .38; x.beginPath(); x.moveTo(0, y); x.lineTo(VW, y + (hash01(k) - .5) * 10); x.stroke(); } x.globalAlpha = 1;
  // lamba ışığı
  const l = x.createRadialGradient(VW * .2, VH * .1, 0, VW * .2, VH * .1, Math.max(VW, VH) * .9); l.addColorStop(0, 'rgba(255,200,130,.28)'); l.addColorStop(.5, 'rgba(255,170,90,.07)'); l.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = l; x.fillRect(0, 0, VW, VH);
  KST.bg = c; KST.bgKey = key; return c;
}
// çekim planı: satır söylenirken LCD, aralarda sırayla kaset / bütün cihaz / VU / hoparlör
function kstSegs(){
  const key = (M.key || '') + ':' + lineWords.length; if (KST.segs && KST.segKey === key) return KST.segs;
  const segs = [{t: -1e9, s: 'genis'}], gaps = ['kaset', 'genis', 'vu', 'hop'];
  let gi = 0, lastEnd = 0;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return; const a = lw[0].t - EARLY - .35, b = lw[lw.length - 1].t + .9;
    if (a - lastEnd > 1.6 && lastEnd > 0) segs.push({t: lastEnd, s: gaps[gi++ % gaps.length]});
    segs.push({t: a, s: 'lcd', li}); lastEnd = b;
  });
  segs.push({t: lastEnd, s: 'genis'});
  KST.segs = segs; KST.segKey = key; return segs;
}
function kstCam(T, VW, VH){
  const segs = kstSegs(); let i = 0; while (i + 1 < segs.length && T >= segs[i + 1].t) i++;
  const cur = segs[i], prev = segs[i - 1] || cur, q = clamp((T - cur.t) / .75, 0, 1), e = q * q * (3 - 2 * q);
  const A = KST_SHOT[prev.s], B = KST_SHOT[cur.s], lerp = (a, b) => a + (b - a) * e;
  // aynı çekim art arda gelirse (LCD → LCD) hafif kayma ile canlı tut
  const drift = Math.sin(T * .21) * 6, cx = lerp(A[0], B[0]) + drift, cy = lerp(A[1], B[1]), bw = lerp(A[2], B[2]) * (1 - .015 * Math.sin(T * .17));
  const fit = VW >= VH ? VW / bw : VW / bw * .98;
  return {cx, cy, s: Math.min(fit, VH / (bw * .62)), shot: cur.s};
}
function kstSpeaker(x, cx, cy, R, beat){
  x.fillStyle = '#121215'; x.beginPath(); x.arc(cx, cy, R, 0, 6.283); x.fill();
  // ızgara: delik deseni
  x.save(); x.beginPath(); x.arc(cx, cy, R * .97, 0, 6.283); x.clip();
  const cone = x.createRadialGradient(cx, cy, 0, cx, cy, R); cone.addColorStop(0, '#3c3c42'); cone.addColorStop(.25, '#1f1f24'); cone.addColorStop(.7, '#2a2a30'); cone.addColorStop(1, '#141417');
  const k = 1 + beat * .05; x.translate(cx, cy); x.scale(k, k); x.translate(-cx, -cy); x.fillStyle = cone; x.fillRect(cx - R, cy - R, R * 2, R * 2);
  x.restore();
  x.fillStyle = 'rgba(0,0,0,.55)'; const st = R / 11;
  for (let yy = -R; yy <= R; yy += st) for (let xx = -R; xx <= R; xx += st){ if (xx * xx + yy * yy > R * R * .92) continue; x.beginPath(); x.arc(cx + xx + ((Math.round(yy / st) % 2) ? st / 2 : 0), cy + yy, st * .3, 0, 6.283); x.fill(); }
  x.strokeStyle = '#8d8d95'; x.lineWidth = R * .05; x.beginPath(); x.arc(cx, cy, R, 0, 6.283); x.stroke();
  x.strokeStyle = 'rgba(255,255,255,.18)'; x.lineWidth = R * .02; x.beginPath(); x.arc(cx, cy, R * .985, 3.6, 5.3); x.stroke();
}
function kstReel(x, cx, cy, amt, ang){
  const rp = 26 + 52 * amt;
  const tp = x.createRadialGradient(cx, cy, 20, cx, cy, rp); tp.addColorStop(0, '#2a170c'); tp.addColorStop(1, '#4a2a16');
  x.fillStyle = tp; x.beginPath(); x.arc(cx, cy, rp, 0, 6.283); x.fill();
  x.strokeStyle = 'rgba(255,220,180,.07)'; x.lineWidth = 1; for (let r = 30; r < rp; r += 5){ x.beginPath(); x.arc(cx, cy, r, 0, 6.283); x.stroke(); }
  x.fillStyle = '#e9e4d8'; x.beginPath(); x.arc(cx, cy, 22, 0, 6.283); x.fill();
  x.save(); x.translate(cx, cy); x.rotate(ang); x.fillStyle = '#2b2b2b';
  x.beginPath(); x.arc(0, 0, 11, 0, 6.283); x.fill(); x.fillStyle = '#e9e4d8'; for (let k = 0; k < 6; k++){ x.rotate(6.283 / 6); x.fillRect(-2.5, -13, 5, 6); }
  x.fillStyle = 'rgba(0,0,0,.25)'; for (let k = 0; k < 3; k++){ x.rotate(6.283 / 3); x.beginPath(); x.arc(0, -17, 3, 0, 6.283); x.fill(); }
  x.restore();
}
function kstVu(x, cx, cy, w, h, v, lab){
  const bg = x.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); bg.addColorStop(0, '#f4e6c2'); bg.addColorStop(1, '#dcc896');
  x.fillStyle = '#111'; x.beginPath(); x.roundRect(cx - w / 2 - 4, cy - h / 2 - 4, w + 8, h + 8, 6); x.fill();
  x.fillStyle = bg; x.beginPath(); x.roundRect(cx - w / 2, cy - h / 2, w, h, 4); x.fill();
  const px = cx, py = cy + h * .62, R = h * .9;
  x.strokeStyle = '#3a2c18'; x.lineWidth = 1.2; x.beginPath(); x.arc(px, py, R * .82, -2.35, -.79); x.stroke();
  x.strokeStyle = '#c0261c'; x.lineWidth = 3; x.beginPath(); x.arc(px, py, R * .82, -1.12, -.79); x.stroke();
  for (let k = 0; k <= 10; k++){ const a = -2.35 + k * .156; x.strokeStyle = k > 7 ? '#c0261c' : '#3a2c18'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(px + Math.cos(a) * R * .82, py + Math.sin(a) * R * .82); x.lineTo(px + Math.cos(a) * R * .72, py + Math.sin(a) * R * .72); x.stroke(); }
  x.fillStyle = '#3a2c18'; x.font = KST_F(h * .26); x.textAlign = 'center'; x.fillText(lab, cx, cy + h * .38);
  const a = -2.25 + v * 1.4; x.strokeStyle = '#1a1a1a'; x.lineWidth = 1.6; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * R * .9, py + Math.sin(a) * R * .9); x.stroke();
  x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.roundRect(cx - w / 2, cy - h / 2, w, h * .35, 4); x.fill();
}
function kstLcd(x, T, lx, ly, lw, lh, chorus){
  const lit = chorus ? '#86ffbf' : '#ffb547', glow = chorus ? 'rgba(134,255,191,' : 'rgba(255,181,71,';
  x.fillStyle = '#0d0905'; x.beginPath(); x.roundRect(lx - 6, ly - 6, lw + 12, lh + 12, 8); x.fill();
  const bg = x.createLinearGradient(0, ly, 0, ly + lh); bg.addColorStop(0, chorus ? '#06140d' : '#1a0f04'); bg.addColorStop(1, chorus ? '#020a06' : '#0f0802');
  x.fillStyle = bg; x.fillRect(lx, ly, lw, lh);
  // durum satırı
  const fsS = lh * .13, pos = Math.max(0, T), mm = Math.floor(pos / 60), ss = Math.floor(pos % 60);
  x.font = KST_F(fsS); x.textBaseline = 'top'; x.textAlign = 'left'; x.fillStyle = glow + '.85)';
  x.fillText('SIDE A  \u25B6 PLAY', lx + lw * .04, ly + lh * .05);
  x.textAlign = 'right'; x.fillText(String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0'), lx + lw * .96, ly + lh * .05);
  return {lit, glow};
}
function drawKaset(T, P, VW, VH, li){
  const bg = kstRoom(VW, VH), cam = kstCam(T, VW, VH), beat = L.beat || 0;
  // söylenen satır
  let L0 = -1; for (let k = 0; k < lineWords.length; k++){ const lw = lineWords[k]; if (lw && lw.length && T >= lw[0].t - EARLY - .35) L0 = k; }
  const lw = L0 >= 0 ? lineWords[L0] : null, chorus = L0 >= 0 && isChorusLi(L0), endT = lw ? lw[lw.length - 1].t + 1.1 : -1;
  const show = lw && T < endT + 2;
  // VU ibreleri yumuşak
  const tg = [clamp(L.low * 1.3 + beat * .25, 0, 1), clamp(L.mid * 1.5 + beat * .2, 0, 1)]; KST.vu = KST.vu.map((v, i) => v + (tg[i] - v) * (tg[i] > v ? .5 : .12));
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(bg, 0, 0);
  g.translate(VW / 2, VH * (VW >= VH ? .52 : .5)); g.scale(cam.s, cam.s); g.translate(-cam.cx, -cam.cy);
  const x = g;
  // gölge ve gövde
  x.fillStyle = 'rgba(0,0,0,.45)'; x.beginPath(); x.ellipse(0, 285, 520, 26, 0, 0, 6.283); x.fill();
  x.fillStyle = '#b9b9c0'; x.beginPath(); x.roundRect(-320, -352, 640, 30, 15); x.fill(); x.fillStyle = 'rgba(255,255,255,.5)'; x.fillRect(-300, -349, 600, 6);
  x.fillStyle = '#5a5a62'; [-290, 290].forEach(px => { x.beginPath(); x.roundRect(px - 18, -335, 36, 70, 8); x.fill(); });
  const body = x.createLinearGradient(0, -270, 0, 270); body.addColorStop(0, '#45454d'); body.addColorStop(.08, '#303036'); body.addColorStop(1, '#19191d');
  x.fillStyle = body; x.beginPath(); x.roundRect(-500, -270, 1000, 540, 46); x.fill();
  x.strokeStyle = 'rgba(255,255,255,.12)'; x.lineWidth = 3; x.beginPath(); x.roundRect(-497, -267, 994, 534, 44); x.stroke();
  // üst gümüş panel
  const sp = x.createLinearGradient(0, -262, 0, -196); sp.addColorStop(0, '#d8d8de'); sp.addColorStop(1, '#9a9aa2');
  x.fillStyle = sp; x.beginPath(); x.roundRect(-480, -262, 960, 66, 30); x.fill();
  x.fillStyle = '#2a2a30'; x.font = '700 18px "Inter", sans-serif'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText('STEREO RADIO CASSETTE', -440, -229);
  x.textAlign = 'right'; x.font = '500 15px "Inter", sans-serif'; x.fillText('2 BAND \u00B7 AUTO STOP', 440, -229);
  kstVu(x, -80, -229, 140, 52, KST.vu[0], 'L'); kstVu(x, 80, -229, 140, 52, KST.vu[1], 'R');
  // hoparlörler
  [-330, 330].forEach((sx, i) => { kstSpeaker(x, sx, 52, 150, beat * (i ? .9 : 1)); x.fillStyle = '#121215'; x.beginPath(); x.arc(sx, -132, 30, 0, 6.283); x.fill();
    const tw = x.createRadialGradient(sx - 6, -138, 2, sx, -132, 30); tw.addColorStop(0, '#9a9aa2'); tw.addColorStop(.4, '#3a3a40'); tw.addColorStop(1, '#141417'); x.fillStyle = tw; x.beginPath(); x.arc(sx, -132, 26 * (1 + beat * .03), 0, 6.283); x.fill(); });
  // LCD
  const lx = -170, ly = -180, lwd = 340, lh = 124, lcd = kstLcd(x, T, lx, ly, lwd, lh, chorus);
  // frekans şeridi
  x.fillStyle = '#0e0e10'; x.fillRect(-170, -42, 340, 30); x.fillStyle = '#c9c9cf'; x.font = KST_F(15); x.textAlign = 'center'; x.textBaseline = 'middle';
  [88, 92, 96, 100, 104, 108].forEach((f, k) => { const fx = -150 + k * 60; x.fillText(String(f), fx, -27); x.fillRect(fx - .5, -40, 1, 5); });
  x.fillStyle = '#ff3b2a'; const nx = -150 + ((Math.sin(T * .05) + 1) / 2) * 300; x.fillRect(nx - 1.5, -42, 3, 30);
  // kaset bölmesi
  x.fillStyle = '#0c0c0e'; x.beginPath(); x.roundRect(-172, 2, 344, 182, 10); x.fill();
  const shell = x.createLinearGradient(0, 12, 0, 176); shell.addColorStop(0, '#3b3b44'); shell.addColorStop(1, '#25252c'); x.fillStyle = shell; x.beginPath(); x.roundRect(-158, 12, 316, 164, 8); x.fill();
  x.fillStyle = '#efe6cf'; x.beginPath(); x.roundRect(-148, 20, 296, 70, 5); x.fill();
  x.strokeStyle = 'rgba(160,60,40,.45)'; x.lineWidth = 1; for (let k = 0; k < 3; k++){ x.beginPath(); x.moveTo(-108, 42 + k * 16); x.lineTo(140, 42 + k * 16); x.stroke(); }
  x.fillStyle = '#b3261e'; x.font = '700 34px "Inter", sans-serif'; x.textAlign = 'center'; x.fillText('A', -128, 52);
  x.fillStyle = '#1d3b8a'; x.font = '700 26px "Caveat", cursive'; x.textAlign = 'left'; const tl = (M.title || 'Kaset').slice(0, 26); x.fillText(tl, -104, 38); x.font = '700 19px "Caveat", cursive'; x.fillStyle = '#334'; x.fillText((M.artist || '').slice(0, 30), -104, 62);
  // pencere ve makaralar (bant soldan sağa sarılır; sarılan taraf yavaş döner)
  x.fillStyle = 'rgba(20,14,10,.9)'; x.beginPath(); x.roundRect(-120, 96, 240, 70, 30); x.fill();
  const prog = M.dur ? clamp(T / M.dur, 0, 1) : .3, aL = 1 - prog, aR = prog, sp2 = T * 3.2;
  x.save(); x.beginPath(); x.roundRect(-120, 96, 240, 70, 30); x.clip();
  kstReel(x, -66, 131, aL, -sp2 * 78 / (26 + 52 * aL)); kstReel(x, 66, 131, aR, -sp2 * 78 / (26 + 52 * aR));
  x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(-120, 96, 240, 20); x.restore();
  x.strokeStyle = 'rgba(255,255,255,.2)'; x.lineWidth = 2; x.beginPath(); x.roundRect(-120, 96, 240, 70, 30); x.stroke();
  // tuşlar (PLAY basılı)
  const keys = ['\u25CF', '\u25C0\u25C0', '\u25B6', '\u25B6\u25B6', '\u25A0', '\u2016'];
  keys.forEach((k, i) => { const bx = -168 + i * 57, down = i === 2; x.fillStyle = down ? '#7a7a82' : '#b6b6be'; x.beginPath(); x.roundRect(bx, 196 + (down ? 6 : 0), 51, 46 - (down ? 6 : 0), 5); x.fill();
    x.fillStyle = down ? 'rgba(0,0,0,.2)' : 'rgba(255,255,255,.45)'; x.fillRect(bx + 3, 198 + (down ? 6 : 0), 45, 5); x.fillStyle = i === 0 ? '#c0261c' : '#222'; x.font = '700 16px "Inter", sans-serif'; x.textAlign = 'center'; x.fillText(k, bx + 25.5, 222 + (down ? 3 : 0)); });
  // LCD yazısı: nokta vuruşlu harfler; gelmeyen kelimeler sönük
  if (show){
    const words = lw.map(w => (w.raw || '').trim()), times = lw.map(w => w.t - EARLY), str = words.join(' ');
    // satıra sığacak yazı boyu: 1–3 satır
    let fs = lh * .36, rows;
    x.font = KST_F(100); const cwr = x.measureText('M').width / 100 * 1.08;
    for (;;){ const per = Math.max(4, Math.floor(lwd * .92 / (fs * cwr))); rows = []; let cur = ''; words.forEach((w, k) => { const add = (cur ? cur + ' ' : '') + w; if (add.length > per && cur){ rows.push(cur); cur = w; } else cur = add; }); if (cur) rows.push(cur);
      if (rows.length * fs * .92 <= lh * (chorus ? .62 : .74) || fs < 10) break; fs *= .9; }
    const lineH = fs * .92, y0 = ly + lh * (chorus ? .52 : .58) - (rows.length - 1) * lineH / 2, fade = clamp((endT + 2 - T) / .4, 0, 1);
    // hangi harf yanık: kelime zamanına göre
    let ci = 0; const litTo = []; words.forEach((w, k) => { for (let j = 0; j < w.length; j++) litTo.push(T >= times[k]); litTo.push(T >= times[k]); });
    x.font = KST_F(fs); x.textBaseline = 'middle'; x.textAlign = 'left';
    rows.forEach((r, ri) => { const cw = fs * cwr, rx = lx + lwd / 2 - r.length * cw / 2, yy = y0 + ri * lineH;
      for (let j = 0; j < r.length; j++){ const ch = r[j]; if (ch === ' '){ ci++; continue; } const on = litTo[ci++];
        x.fillStyle = on ? lcd.lit : lcd.glow + '.08)'; x.globalAlpha = on ? fade * (.92 + .08 * Math.sin(T * 50 + j)) : fade; x.fillText(ch, rx + j * cw, yy); }
      ci++; });
    x.globalAlpha = 1;
  }
  // nakaratta ekolayzır çubukları
  if (chorus){ for (let b = 0; b < 24; b++){ const v = clamp((b < 6 ? L.low : b < 16 ? L.mid : L.high) * 1.4 * (.6 + .4 * Math.sin(T * (5 + b * .7) + b)) + beat * .2, .05, 1);
    x.fillStyle = 'rgba(134,255,191,.55)'; for (let s = 0; s < Math.round(v * 3); s++) x.fillRect(lx + 14 + b * 13.2, ly + lh - 7 - s * 4, 10, 2.5); } }
  // ekran camı yansıması (tarama çizgileri)
  x.fillStyle = 'rgba(0,0,0,.18)'; for (let yy = ly; yy < ly + lh; yy += 3) x.fillRect(lx, yy, lwd, 1);
  const gl = x.createLinearGradient(lx, ly, lx + lwd, ly + lh); gl.addColorStop(0, 'rgba(255,255,255,.09)'); gl.addColorStop(.4, 'rgba(255,255,255,0)'); x.fillStyle = gl; x.fillRect(lx, ly, lwd, lh);
  g.restore();
  // yakın çekimde hafif alan derinliği hissi: kenar karartması
  const vg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .3, VW / 2, VH / 2, Math.hypot(VW, VH) * .6); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)');
  g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
}
