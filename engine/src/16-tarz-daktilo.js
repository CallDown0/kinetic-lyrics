/* ---------- Daktilo ----------
   Sözler eski bir daktiloyla kâğıda harf harf vurulur. Yazma noktası sabit kalır, şaryo (kâğıt ve merdane) her harfte sola kayar;
   satır bitince sağa geri döner ve kâğıt bir satır yukarı sarılır. Alttaki tuşlar vurulan harfle birlikte basılır, harf kolu
   kâğıda kalkar, mürekkep her harfte biraz farklı tutar. Nakarat iki renkli şeridin kırmızı tarafıyla yazılır.
   Bazen yanlış yazılır: kelime x'lerle üstü çizilip yeniden yazılır. Şarkının bölümü değişince kâğıt çıkarılıp yenisi takılır. */
const DKT = {key: '', plan: null, paper: null, paperKey: ''};
const dktFont = fs => '400 ' + fs.toFixed(1) + 'px "Courier Prime", "Courier New", monospace';
const DKT_ROWS = ['QWERTYUIOPĞÜ', 'ASDFGHJKLŞİ', 'ZXCVBNMÖÇ.'];
function dktUp(ch){ return ch === 'i' ? 'İ' : ch === 'ı' ? 'I' : ch.toLocaleUpperCase('tr'); }
function dktPaper(){
  if (DKT.paper) return DKT.paper;
  const c = document.createElement('canvas'); c.width = 512; c.height = 512; const x = c.getContext('2d'), d = x.createImageData(512, 512);
  for (let j = 0; j < 512; j++) for (let i = 0; i < 512; i++){ const k = (j * 512 + i) * 4, n = (hash01(j * 512 + i) - .5) * 10 + (hash01((j >> 2) * 131 + (i >> 3)) - .5) * 6;
    d.data[k] = 243 + n; d.data[k + 1] = 236 + n; d.data[k + 2] = 220 + n * .8; d.data[k + 3] = 255; }
  x.putImageData(d, 0, 0);
  x.globalAlpha = .05; x.strokeStyle = '#8a7a5a'; for (let k = 0; k < 120; k++){ const a = hash01(k) * 512, b = hash01(k + 9) * 512, l = 6 + hash01(k + 3) * 14, an = hash01(k + 5) * 6.28; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(an) * l, b + Math.sin(an) * l); x.stroke(); }
  DKT.paper = g.createPattern(c, 'repeat'); return DKT.paper;
}
// plan: her satırın vuruşları (zaman, satır, sütun, harf, renk, üstüne vurma), kâğıt (bölüm) değişimleri
function dktPlan(maxC){
  const key = (M.key || '') + ':' + lineWords.length + ':' + maxC; if (DKT.plan && DKT.key === key) return DKT.plan;
  const sheets = []; let sh = null, prevCh = null, prevEnd = -9, typoUsed = -1;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return;
    const ch = isChorusLi(li), newSec = prevCh === null || ch !== prevCh || lw[0].t - prevEnd > 5;
    if (!sh || (newSec && sh.lines.length)){ sh = {lines: [], strikes: [], row: 0, idx: sheets.length}; sheets.push(sh); }
    if (newSec) typoUsed = -1;
    const words = lw.map(w => (w.raw || '').trim()), times = lw.map(w => w.t - EARLY);
    const line = {li, ch, t0: times[0], row0: sh.row, rows: 1};
    let col = 0, row = sh.row;
    words.forEach((w, k) => {
      const nt = times[k + 1] != null ? times[k + 1] : times[k] + .6, d = clamp(nt - times[k], .18, .9) * .82;
      let typo = !ch && typoUsed < 0 && w.length >= 6 && k > 0 && hash01(li * 31 + k) < .5;
      const need = (typo ? 4 : 0) + w.length;
      if (col > 0 && col + 1 + need > maxC){ row++; col = 0; line.rows++; } else if (col > 0) col++;
      let t = times[k]; const per = d / (w.length + (typo ? 7 : 0));
      if (typo){ typoUsed = li;   // ilk iki harf doğru, üçüncü yanlış; geri gelip üstünü x'le çizer, boşluk bırakıp doğrusunu yazar
        const bad = w.slice(0, 2) + (w[2] === 'a' ? 'e' : 'a');
        for (let j = 0; j < 3; j++){ sh.strikes.push({t, row, col: col + j, ch: bad[j], red: ch, li}); t += per; }
        for (let j = 0; j < 3; j++){ sh.strikes.push({t, row, col: col + j, ch: 'x', red: ch, li, over: 1}); t += per; }
        col += 4; }
      for (let j = 0; j < w.length; j++){ sh.strikes.push({t, row, col: col + j, ch: w[j], red: ch, li}); t += per; }
      col += w.length;
    });
    sh.row = row + 1; prevCh = ch; prevEnd = lw[lw.length - 1].t; sh.lines.push(line);
  });
  sheets.forEach((s, i) => { s.t0 = s.strikes.length ? s.strikes[0].t : 0; s.tEnd = s.strikes.length ? s.strikes[s.strikes.length - 1].t : 0; s.strikes.forEach((k, n) => { k.h = hash01(n * 17 + i * 101); }); });
  sheets.forEach((s, i) => { const nx = sheets[i + 1]; s.out = nx ? Math.max(s.tEnd + .3, nx.t0 - 1.1) : 1e9; s.outEnd = nx ? nx.t0 - .15 : 1e9; });
  DKT.plan = sheets; DKT.key = key; return sheets;
}
function drawDaktilo(T, P, VW, VH, li){
  const wide = VW >= VH, fs = wide ? VH * .064 : VW * .062, maxC = wide ? 32 : 20;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.font = dktFont(fs); const cw = g.measureText('M').width, lh = fs * 1.5;
  const sheets = dktPlan(maxC);
  // masa ve duvar
  const bgG = g.createLinearGradient(0, 0, 0, VH); bgG.addColorStop(0, '#2c241c'); bgG.addColorStop(1, '#17120d'); g.fillStyle = bgG; g.fillRect(0, 0, VW, VH);
  const lamp = g.createRadialGradient(VW * .5, VH * .2, 0, VW * .5, VH * .3, Math.max(VW, VH) * .75); lamp.addColorStop(0, 'rgba(255,214,150,.24)'); lamp.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = lamp; g.fillRect(0, 0, VW, VH);
  // hangi kâğıt
  let si = 0; for (let i = 0; i < sheets.length; i++) if (T >= (i ? sheets[i - 1].outEnd : -1e9)) si = i;
  const sh = sheets[si];
  let tx = VW * .5; const ty = VH * (wide ? .56 : .54);   // yazma noktası (uzun satırda satır başı ekrandan çıkmasın diye sağa kayabilir)
  // son vuruş: şaryo ve satır konumu
  let last = null, lastIdx = -1; if (sh) for (let i = 0; i < sh.strikes.length; i++){ if (sh.strikes[i].t <= T){ last = sh.strikes[i]; lastIdx = i; } else break; }
  const next = sh && sh.strikes[lastIdx + 1];
  let colF = last ? last.col + 1 : 0, rowF = last ? last.row : (sh ? 0 : 0);
  // yeni satıra geçiş: sonraki vuruş yeni satırdaysa, ondan .35 sn önce şaryo geri döner ve kâğıt sarılır
  if (next && last && next.row > last.row){ const q = clamp((T - (next.t - .38)) / .3, 0, 1), e = q * q * (3 - 2 * q); colF = colF + (next.col - colF) * e; rowF = last.row + (next.row - last.row) * e; }
  if (!last && next){ colF = next.col; rowF = next.row; }
  // her harf sonrası şaryo küçük bir sıçrama ile kayar
  const since = last ? T - last.t : 9, jolt = since < .05 ? (1 - since / .05) : 0;
  let px = tx - colF * cw - cw * .5 * (1 - Math.min(1, since / .04)) * (last ? 1 : 0), py = ty - rowF * lh + jolt * 1.5;
  const minX = VW * .5 - Math.min(VW * .45, maxC * cw * .5) - (wide ? 0 : cw); if (px < minX){ tx += minX - px; px = minX; }
  // kâğıt değişimi: eski kâğıt yukarı çekilir, yenisi merdaneden çıkar
  let sheetOff = 0; if (sh && si > 0 && T < sh.t0){ const prevS = sheets[si - 1]; const q = clamp((T - prevS.outEnd + .0) / .6, 0, 1); sheetOff = (1 - q) * VH * .5; }
  let outOff = 0; if (sh && T >= sh.out){ const q = clamp((T - sh.out) / Math.max(.3, sh.outEnd - sh.out), 0, 1); outOff = -q * q * VH * 1.1; }
  const pw = (maxC + 9) * cw, pLeft = px - cw * 4.5, ptop = py - lh * (sh ? sh.row + 6 : 6) - VH, pBottom = ty + fs * 1.6;
  g.save(); g.translate(0, outOff + sheetOff);
  // kâğıt
  g.fillStyle = dktPaper(); g.save(); g.translate(pLeft, 0); g.fillRect(0, ptop, pw, pBottom - ptop + VH); g.restore();
  g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(pLeft - 2, ptop, 2, pBottom - ptop + VH); g.fillRect(pLeft + pw, ptop, 3, pBottom - ptop + VH);
  // vurulmuş harfler
  if (sh){ g.font = dktFont(fs); g.textBaseline = 'alphabetic';
    for (let i = 0; i <= lastIdx; i++){ const s = sh.strikes[i], xx = px + s.col * cw, yy = py + s.row * lh; if (yy < -lh || yy > VH + lh) continue;
      const ink = .72 + s.h * .28, fresh = clamp((T - s.t) / .08, 0, 1);
      g.save(); g.translate(xx + (s.h - .5) * fs * .04, yy + (hash01(i * 3 + 1) - .5) * fs * .05); g.rotate((s.h - .5) * .035);
      g.globalAlpha = ink * (.6 + .4 * fresh); g.fillStyle = s.red ? '#a8231b' : '#1d1a17'; g.fillText(s.ch, 0, 0);
      if (s.h > .86){ g.globalAlpha = .25; g.fillText(s.ch, fs * .02, -fs * .015); }   // çift vuruş izi
      g.restore(); } }
  g.restore();
  // merdaneye yakın kâğıt kıvrımı gölgesi
  const cg = g.createLinearGradient(0, ty + fs * .35, 0, ty + fs * 1.6); cg.addColorStop(0, 'rgba(0,0,0,0)'); cg.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = cg; g.fillRect(pLeft, ty + fs * .35, pw, fs * 1.25);
  // merdane (şaryo ile kayar)
  const ry = ty + fs * 1.55, rr = fs * .95, rx0 = pLeft - cw * 2.5, rx1 = pLeft + pw + cw * 2.5;
  const rg = g.createLinearGradient(0, ry - rr, 0, ry + rr); rg.addColorStop(0, '#3a3a3a'); rg.addColorStop(.3, '#141414'); rg.addColorStop(.55, '#050505'); rg.addColorStop(1, '#1e1e1e');
  g.fillStyle = rg; g.fillRect(rx0, ry - rr, rx1 - rx0, rr * 2); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(rx0, ry - rr * .7, rx1 - rx0, rr * .12);
  [rx0 - fs * .9, rx1 + fs * .1].forEach(kx => { const kg = g.createLinearGradient(0, ry - rr * 1.25, 0, ry + rr * 1.25); kg.addColorStop(0, '#5a5a5a'); kg.addColorStop(.5, '#1a1a1a'); kg.addColorStop(1, '#3a3a3a');
    g.fillStyle = kg; g.beginPath(); g.roundRect(kx, ry - rr * 1.25, fs * .8, rr * 2.5, fs * .2); g.fill(); g.fillStyle = 'rgba(255,255,255,.15)'; for (let k = 0; k < 6; k++) g.fillRect(kx + fs * .1, ry - rr * 1.1 + k * rr * .42, fs * .6, 2); });
  // şerit ve yazı kılavuzu (sabit)
  const strike = since < .09 && last && !last.over ? 1 - since / .09 : since < .09 && last ? .6 : 0, red = last && last.red;
  g.fillStyle = '#111'; g.fillRect(tx - cw * 2.2, ty + fs * .25, cw * 4.4, fs * .5);
  g.fillStyle = red ? '#a8231b' : '#1d1a17'; g.fillRect(tx - cw * 1.6, ty + fs * .08 - strike * fs * .45, cw * 3.2, fs * .3);
  g.fillStyle = '#c9c9c9'; g.beginPath(); g.moveTo(tx - cw * 2.4, ty + fs * .25); g.lineTo(tx - cw * .7, ty + fs * .25); g.lineTo(tx - cw * .5, ty - fs * .05); g.lineTo(tx + cw * .5, ty - fs * .05); g.lineTo(tx + cw * .7, ty + fs * .25); g.lineTo(tx + cw * 2.4, ty + fs * .25); g.lineTo(tx + cw * 2.4, ty + fs * .55); g.lineTo(tx - cw * 2.4, ty + fs * .55); g.closePath(); g.fill();
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(tx - cw * 2.4, ty + fs * .5, cw * 4.8, fs * .05);
  // harf kolu: vuruş anında aşağıdan kâğıda kalkar
  if (strike > 0){ g.save(); g.strokeStyle = '#9a9a9a'; g.lineWidth = Math.max(2, fs * .09); g.lineCap = 'round'; const ang = (1 - strike) * .9;
    const bx = tx + Math.sin(((last ? last.col : 0) % 7 - 3) * .1) * fs, byy = ty + fs * 4.2; g.beginPath(); g.moveTo(bx, byy); g.lineTo(tx + Math.sin(ang) * fs * 2, ty + fs * .3 + (1 - Math.cos(ang)) * fs * 3); g.stroke(); g.restore(); }
  // gövde ve tuşlar
  const kyTop = ty + fs * 2.7;
  const body = g.createLinearGradient(0, kyTop - fs * .6, 0, VH); body.addColorStop(0, '#2d3b33'); body.addColorStop(.05, '#1f2a24'); body.addColorStop(1, '#0d1310');
  g.fillStyle = body; g.beginPath(); g.moveTo(0, kyTop); g.quadraticCurveTo(VW / 2, kyTop - fs * 1.2, VW, kyTop); g.lineTo(VW, VH); g.lineTo(0, VH); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(210,180,110,.55)'; g.lineWidth = Math.max(1, fs * .04); g.beginPath(); g.moveTo(0, kyTop + fs * .15); g.quadraticCurveTo(VW / 2, kyTop - fs * 1.05, VW, kyTop + fs * .15); g.stroke();
  const kr = wide ? Math.min(VH * .036, VW * .021) : VW * .03, kgap = kr * 2.55, pressed = since < .12 && last ? dktUp(last.ch) : '';
  DKT_ROWS.forEach((row, ri) => { const ky = kyTop + fs * 1.1 + ri * kr * 2.4, kx0 = VW / 2 - (row.length - 1) * kgap / 2 + ri * kr * .5;
    for (let i = 0; i < row.length; i++){ const k = row[i], down = k === pressed ? 1 : 0, kx = kx0 + i * kgap, yy = ky + down * kr * .25;
      g.fillStyle = '#05070a'; g.beginPath(); g.arc(kx, ky + kr * .35, kr * 1.02, 0, 6.283); g.fill();
      const kg = g.createRadialGradient(kx - kr * .3, yy - kr * .3, kr * .1, kx, yy, kr); kg.addColorStop(0, down ? '#cfc6b0' : '#f2ead6'); kg.addColorStop(1, down ? '#8c836e' : '#b8ae96');
      g.fillStyle = '#c8c8c8'; g.beginPath(); g.arc(kx, yy, kr, 0, 6.283); g.fill(); g.fillStyle = kg; g.beginPath(); g.arc(kx, yy, kr * .84, 0, 6.283); g.fill();
      g.fillStyle = '#1d1a17'; g.font = '700 ' + (kr * .95).toFixed(1) + 'px "Courier Prime", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, kx, yy + kr * .05); }
  });
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  const vg = g.createRadialGradient(VW / 2, VH * .45, Math.min(VW, VH) * .3, VW / 2, VH / 2, Math.hypot(VW, VH) * .62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
  g.restore();
}
