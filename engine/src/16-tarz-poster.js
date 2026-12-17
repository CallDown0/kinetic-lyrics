/* ---------- 2D poster tarzları (riso'nun kardeşleri, fotoğraf kullanmaz) ----------
   bauhaus: krem kâğıt, kırmızı-sarı-mavi-siyah geometrik şekiller; kelimeler bloklardan kayarak açılır, sayfa yandan gelir
   isvicre: beyaz kâğıtta ince ızgara, kırmızı satır numarası ve satır ilerleme çubuğu; sola yaslı küçük harf yazı
            satır çizgisinden yukarı süzülür, sayfa kırmızı bir perdeyle değişir
   damga:   kraft kâğıt; her kelime pürüzlü mürekkeple vurulmuş bir lastik damga (hafif eğik, vuruşta sarsılır),
            kırmızı çerçeve damgası; yeni sayfa hafif dönerek üstüne düşer */
const PST = {lay: {}, li: -9, prev: -1, t: 0, pat: {}};
function pstLayout(st, k, lw, VW, VH, font, upper, maxRows, sp, lead){
  const key = st + k + ':' + VW + 'x' + VH; if (PST.lay[key]) return PST.lay[key];
  const mx = VW * .08, maxW = VW - 2 * mx;
  g.font = font(100);
  const ws = lw.map(w => ({w, s: upper ? (w.raw || '').toLocaleUpperCase(UPL) : (w.raw || '').toLocaleLowerCase(UPL)}));
  const nRows = Math.min(ws.length, maxRows), per = Math.ceil(ws.length / nRows), rows = [];
  for (let i = 0; i < ws.length; i += per) rows.push(ws.slice(i, i + per));
  rows.forEach(r => { r.w100 = r.reduce((a, o) => a + g.measureText(o.s).width, 0) + sp * (r.length - 1); r.fs = Math.min(100 * maxW / r.w100, VH * .28); });
  const tot = rows.reduce((a, r) => a + r.fs * lead, 0), lim = VH * (VW > VH ? .6 : .55), k2 = tot > lim ? lim / tot : 1;
  let y = (VH - Math.min(tot, lim)) / 2;
  rows.forEach((r, ri) => {
    r.fs *= k2; y += r.fs * lead; const sc = r.fs / 100; let x = mx;
    r.forEach((o, oi) => { o.fs = r.fs; o.x = x; o.y = y; o.ri = ri; o.oi = oi; o.ww = g.measureText(o.s).width * sc; x += o.ww + sp * sc; });
  });
  const out = {rows, mx};
  PST.lay[key] = out; const ks = Object.keys(PST.lay); if (ks.length > 16) delete PST.lay[ks[0]];
  return out;
}
const pstWordQ = (o, T, d) => clamp((T - o.w.t + EARLY) / d, 0, 1);
const pstEase = q => 1 - Math.pow(1 - q, 3);
function pstFooter(VW, VH, k, ink, font, al){
  const m = Math.min(VW, VH), u = m * .022;
  g.save(); g.globalAlpha = al; g.fillStyle = ink; g.font = font(m * .024); g.textBaseline = 'alphabetic';
  const nm = ((M.artist ? M.artist + ' — ' : '') + (M.title || ''));
  g.textAlign = 'left'; g.fillText(String(k + 1).padStart(2, '0'), u * 2, VH - u * 1.4);
  g.textAlign = 'right'; g.fillText(nm.length > 50 ? nm.slice(0, 49) + '…' : nm, VW - u * 2, VH - u * 1.4);
  g.restore();
}

/* --- bauhaus --- */
const BH_C = ['#d7262e', '#f2b705', '#1f4e9c', '#111111'];
const bhFont = s => '900 ' + s.toFixed(1) + 'px "Big Shoulders Display", Impact, sans-serif';
function bauhausSheet(k, T, VW, VH, dx, beat){
  const lw = modLine(k); if (!lw) return;
  const m = Math.min(VW, VH), L = pstLayout('bh', k, lw, VW, VH, bhFont, true, VW > VH ? 3 : 4, 24, .86);
  g.save(); g.translate(dx, 0);
  g.fillStyle = '#efe6d2'; g.fillRect(0, 0, VW, VH);
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = gzPaper(); g.fillRect(0, 0, VW, VH); g.restore();
  // şekiller: dört renkten, satıra göre yerleşen daire, üçgen, çeyrek daire ve çubuk
  const pu = 1 + beat * .03, c0 = Math.floor(modH(k, 41) * 3);
  g.fillStyle = BH_C[c0]; g.beginPath(); g.arc(VW * (.2 + modH(k, 42) * .6), VH * (.18 + modH(k, 43) * .2), m * .26 * pu, 0, Math.PI * 2); g.fill();
  g.fillStyle = BH_C[(c0 + 1) % 3]; g.beginPath(); const tx = VW * (.15 + modH(k, 44) * .7), ty = VH * .82;
  g.moveTo(tx, ty - m * .3 * pu); g.lineTo(tx + m * .26 * pu, ty + m * .15); g.lineTo(tx - m * .26 * pu, ty + m * .15); g.closePath(); g.fill();
  g.fillStyle = BH_C[(c0 + 2) % 3]; g.beginPath(); const qx = modH(k, 45) < .5 ? 0 : VW; g.moveTo(qx, VH * .55); g.arc(qx, VH * .55, m * .3, qx ? Math.PI * .5 : -Math.PI * .5, qx ? Math.PI * 1.5 : Math.PI * .5, !!qx); g.closePath(); g.fill();
  g.fillStyle = '#111'; g.save(); g.translate(VW / 2, VH * (.3 + modH(k, 46) * .4)); g.rotate((modH(k, 47) - .5) * .8); g.fillRect(-VW, -m * .012, VW * 2, m * .024); g.restore();
  // kelimeler: siyah blok üstünde krem ya da kırmızı; blok soldan açılır, yazı arkasından çıkar
  for (const r of L.rows) for (const o of r){
    const q = pstWordQ(o, T, .4); if (q <= 0) continue;
    const e = pstEase(q), pad = o.fs * .08, bw = (o.ww + pad * 2) * e, top = o.y - o.fs * .78 - pad, hh = o.fs * .86 + pad * 1.4;
    const red = (o.ri + o.oi) % 3 === 1;
    g.fillStyle = red ? '#d7262e' : '#111'; g.fillRect(o.x - pad, top, bw, hh);
    g.save(); g.beginPath(); g.rect(o.x - pad, top, bw, hh); g.clip();
    g.font = bhFont(o.fs); g.fillStyle = '#efe6d2'; g.textBaseline = 'alphabetic'; g.fillText(o.s, o.x - (1 - e) * o.ww * .4, o.y); g.restore();
  }
  pstFooter(VW, VH, k, '#111', s => '800 ' + s.toFixed(1) + 'px "Big Shoulders Display", sans-serif', .75);
  g.restore();
}

/* --- isviçre ızgarası --- */
const swFont = s => '700 ' + s.toFixed(1) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
function isvicreSheet(k, T, VW, VH, dy, beat){
  const lw = modLine(k); if (!lw) return;
  const m = Math.min(VW, VH), L = pstLayout('sw', k, lw, VW, VH, swFont, false, VW > VH ? 3 : 4, 22, .92);
  g.save(); g.translate(0, dy);
  g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, VW, VH);
  // ızgara: 12 sütun ince çizgi
  g.strokeStyle = 'rgba(0,0,0,.08)'; g.lineWidth = 1; g.beginPath();
  for (let i = 0; i <= 12; i++){ const x = L.mx + (VW - 2 * L.mx) * i / 12; g.moveTo(x, 0); g.lineTo(x, VH); } g.stroke();
  // büyük kırmızı satır numarası, üstte künye iki sütun
  g.fillStyle = '#e3241b'; g.font = swFont(m * .2); g.textBaseline = 'top'; g.fillText(String(k + 1).padStart(2, '0'), L.mx - m * .01, m * .1);
  g.fillStyle = '#111'; g.font = '400 ' + (m * .022).toFixed(1) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.textAlign = 'right'; g.fillText((M.artist || '').toLocaleLowerCase(UPL), VW - L.mx, m * .12); g.fillText((M.title || '').toLocaleLowerCase(UPL), VW - L.mx, m * .15); g.textAlign = 'left';
  // satır ilerleme çubuğu (kırmızı)
  const t0 = lw[0].t - EARLY, nx = modLine(k + 1), t1 = nx ? nx[0].t - EARLY : lw[lw.length - 1].t + 2, f = clamp((T - t0) / Math.max(.5, t1 - t0), 0, 1);
  g.fillStyle = '#e3241b'; g.fillRect(L.mx, VH * .86, (VW - 2 * L.mx) * f, m * .012 * (1 + beat * .6));
  g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(L.mx + (VW - 2 * L.mx) * f, VH * .86 + m * .0045, (VW - 2 * L.mx) * (1 - f), 1);
  // kelimeler: satır çizgisinin altından yukarı süzülür (maskeli)
  g.textBaseline = 'alphabetic';
  for (const r of L.rows) for (const o of r){
    const q = pstWordQ(o, T, .5); if (q <= 0) continue;
    const e = pstEase(q);
    g.save(); g.beginPath(); g.rect(o.x - 4, o.y - o.fs * 1.05, o.ww + 8, o.fs * 1.35); g.clip();
    g.font = swFont(o.fs); g.fillStyle = '#111'; g.fillText(o.s, o.x, o.y + (1 - e) * o.fs * 1.1); g.restore();
  }
  g.restore();
}

/* --- damga --- */
const dmFont = s => '900 ' + s.toFixed(1) + 'px "Big Shoulders Display", Impact, sans-serif';
function dmInk(col){   // pürüzlü mürekkep: rengin içinde rastgele boşluklar
  if (!PST.pat[col]){
    const c = document.createElement('canvas'); c.width = c.height = 96; const x = c.getContext('2d');
    x.fillStyle = col; x.fillRect(0, 0, 96, 96); x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 420; i++){ x.globalAlpha = .3 + Math.random() * .7; x.beginPath(); x.arc(Math.random() * 96, Math.random() * 96, .4 + Math.random() * 1.6, 0, Math.PI * 2); x.fill(); }
    PST.pat[col] = g.createPattern(c, 'repeat');
  }
  return PST.pat[col];
}
function damgaSheet(k, T, VW, VH, drop, beat){
  const lw = modLine(k); if (!lw) return;
  const m = Math.min(VW, VH), L = pstLayout('dm', k, lw, VW, VH, dmFont, true, VW > VH ? 3 : 4, 30, .95);
  g.save();
  if (drop > 0){ g.translate(VW / 2, VH / 2); g.rotate(drop * .08); g.scale(1 + drop * .06, 1 + drop * .06); g.translate(-VW / 2, -VH / 2 - drop * VH * .05); }
  g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = drop > 0 ? m * .05 : 0;
  g.fillStyle = '#c9a27a'; g.fillRect(0, 0, VW, VH); g.shadowColor = 'transparent';
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = gzPaper(); g.fillRect(0, 0, VW, VH); g.globalAlpha = .25; g.fillStyle = gzPaper(); g.fillRect(0, 0, VW, VH); g.restore();
  // kırmızı çerçeve damgası ve numara
  g.save(); g.translate(VW * .82, VH * .14); g.rotate(-.18); g.strokeStyle = dmInk('#b3261e'); g.lineWidth = m * .012;
  g.strokeRect(-m * .14, -m * .055, m * .28, m * .11); g.fillStyle = dmInk('#b3261e'); g.font = dmFont(m * .07); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('NO. ' + String(k + 1).padStart(2, '0'), 0, m * .005); g.restore();
  // kelimeler: her biri vurulan damga (büyükten küçülerek yere iner, sarsılır)
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  for (const r of L.rows) for (const o of r){
    const q = pstWordQ(o, T, .22); if (q <= 0) continue;
    const sc = 1 + (1 - q) * .45, rot = (modH(o.w.idx || o.oi, 7) - .5) * .09, sh = q < 1 ? 0 : Math.max(0, 1 - (T - o.w.t + EARLY - .22) / .25) * m * .004;
    const red = modH(o.w.idx || o.oi, 9) < .18;
    g.save(); g.translate(o.x + o.ww / 2 + (Math.random() - .5) * sh, o.y - o.fs * .35 + (Math.random() - .5) * sh + beat * m * .002); g.rotate(rot); g.scale(sc, sc);
    g.globalAlpha = Math.min(1, q * 3) * .92; g.font = dmFont(o.fs); g.fillStyle = dmInk(red ? '#b3261e' : '#1d1a17');
    g.fillText(o.s, -o.ww / 2, o.fs * .35); g.restore();
  }
  pstFooter(VW, VH, k, '#1d1a17', s => '800 ' + s.toFixed(1) + 'px "Big Shoulders Display", sans-serif', .7);
  g.restore();
}

/* --- ortak: sayfa değişimi ve söz yokken görünüm --- */
function drawPoster(st, T, P, VW, VH, li){
  const beat = S.beatflash !== false ? (L.beat || 0) : 0, m = Math.min(VW, VH);
  if (li !== PST.li){ PST.prev = PST.li; PST.li = li; PST.t = nowS(); }
  const sheet = st === 'bauhaus' ? bauhausSheet : st === 'isvicre' ? isvicreSheet : damgaSheet;
  if (li < 0 || !modLine(li)){
    g.fillStyle = st === 'bauhaus' ? '#efe6d2' : st === 'isvicre' ? '#f4f4f1' : '#c9a27a'; g.fillRect(0, 0, VW, VH);
    if (M.title){ g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = st === 'isvicre' ? '#111' : '#1d1a17';
      g.font = st === 'isvicre' ? swFont(m * .09) : dmFont(m * .13);
      g.fillText(st === 'isvicre' ? M.title.toLocaleLowerCase(UPL) : M.title.toLocaleUpperCase(UPL), VW / 2, VH / 2); g.textAlign = 'left'; }
    return;
  }
  const q = REDUCED ? 1 : clamp((nowS() - PST.t) / (st === 'isvicre' ? .9 : .7), 0, 1), e = pstEase(q), old = q < 1 && PST.prev >= 0 && modLine(PST.prev);
  if (st === 'bauhaus'){   // yeni sayfa sağdan kayar, eskisi sola itilir
    if (old) bauhausSheet(PST.prev, T, VW, VH, -e * VW * .35, beat);
    g.save(); if (old){ g.shadowColor = 'rgba(0,0,0,.3)'; g.shadowBlur = m * .04; } bauhausSheet(li, T, VW, VH, old ? (1 - e) * VW : 0, beat); g.restore();
  } else if (st === 'isvicre'){   // kırmızı perde aşağıdan yukarı geçer, arkasından yeni sayfa
    if (old && q < .5) isvicreSheet(PST.prev, T, VW, VH, 0, beat); else isvicreSheet(li, T, VW, VH, 0, beat);
    if (old){ const a = q < .5 ? pstEase(q * 2) : 1, b = q < .5 ? 0 : pstEase((q - .5) * 2); g.fillStyle = '#e3241b'; g.fillRect(0, VH * (1 - a), VW, VH * (a - b)); }
  } else {   // yeni kraft sayfa hafif dönerek üstüne düşer
    if (old) damgaSheet(PST.prev, T, VW, VH, 0, beat);
    damgaSheet(li, T, VW, VH, old ? 1 - e : 0, beat);
  }
}
