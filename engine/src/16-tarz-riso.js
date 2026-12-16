/* ---------- riso baskı (2D tema, fotoğraf kullanmaz) ----------
   Her satır, iki renkli risograf baskıyla basılmış yeni bir poster sayfasıdır: kâğıt üstünde üst üste binen (çarpılan)
   iki mürekkep, hafif kayık baskı (renk kaydırma), noktalı tram dolgulu geometrik şekiller ve sayfayı dolduran dar, kalın harfler.
   Kelimeler söylendikçe "basılır": iki mürekkep önce kayık gelir, sonra yerine oturur. Vuruşta şekiller nefes alır,
   satır değişince yeni sayfa alttan kayarak eskinin üstüne gelir. Köşelerde kayıt işaretleri, altta künye satırı. */
const RISO_INK = [['#ff4f8b', '#2f5bd3'], ['#ff6b2b', '#1f8a70'], ['#ffd23f', '#e0245e'], ['#2f5bd3', '#ff7a59'], ['#7b4fd6', '#ffcf3f']];
const RISO = {pat: {}, lay: {}, li: -9, tLi: 0, prev: -1};
function risoPat(col){   // tram: mürekkep renginde nokta deseni
  if (!RISO.pat[col]){
    const c = document.createElement('canvas'); c.width = c.height = 10; const x = c.getContext('2d');
    x.fillStyle = col; x.beginPath(); x.arc(2.5, 2.5, 1.9, 0, Math.PI * 2); x.arc(7.5, 7.5, 1.9, 0, Math.PI * 2); x.fill();
    RISO.pat[col] = g.createPattern(c, 'repeat');
  }
  return RISO.pat[col];
}
function risoInks(k){ return RISO_INK[Math.floor(modH(k, 31) * RISO_INK.length)]; }
// satırın yerleşimi: kelimeler sıra sıra, her sıra sayfa genişliğini doldurur (poster gibi farklı boylarda)
function risoLayout(k, lw, VW, VH){
  const key = k + ':' + VW + 'x' + VH; if (RISO.lay[key]) return RISO.lay[key];
  const fam = '"Big Shoulders Display", Impact, "Arial Narrow", sans-serif', mx = VW * .08, maxW = VW - 2 * mx;
  g.font = '900 100px ' + fam;
  const ws = lw.map(w => ({w, s: (w.raw || '').toLocaleUpperCase(UPL)}));
  const nRows = Math.min(ws.length, VW > VH ? 3 : 4), per = Math.ceil(ws.length / nRows), rows = [];
  for (let i = 0; i < ws.length; i += per) rows.push(ws.slice(i, i + per));
  const sp = 26;
  rows.forEach(r => { r.w100 = r.reduce((a, o) => a + g.measureText(o.s).width, 0) + sp * (r.length - 1); r.fs = Math.min(100 * maxW / r.w100, VH * .3); });
  const tot = rows.reduce((a, r) => a + r.fs * .86, 0), lim = VH * (VW > VH ? .62 : .56), k2 = tot > lim ? lim / tot : 1;
  let y = (VH - Math.min(tot, lim)) / 2 - VH * .03;
  const ali = modH(k, 32) < .5 ? 'sol' : 'orta';
  rows.forEach(r => {
    r.fs *= k2; y += r.fs * .86; const sc = r.fs / 100, rw = r.w100 * sc;
    let x = ali === 'sol' ? mx : (VW - rw) / 2;
    r.forEach(o => { o.fs = r.fs; o.x = x; o.y = y; o.ww = g.measureText(o.s).width * sc; x += o.ww + sp * sc; });
  });
  const out = {rows, fam, ali, shape: Math.floor(modH(k, 33) * 4), sx: .25 + modH(k, 34) * .5, sy: .25 + modH(k, 35) * .5};
  RISO.lay[key] = out; const ks = Object.keys(RISO.lay); if (ks.length > 12) delete RISO.lay[ks[0]];
  return out;
}
function risoShape(L, VW, VH, ink, T, beat){
  const m = Math.min(VW, VH), cx = VW * L.sx, cy = VH * L.sy, pu = 1 + beat * .035;
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = risoPat(ink); g.globalAlpha = .9;
  g.beginPath();
  if (L.shape === 0) g.arc(cx, cy, m * .36 * pu, 0, Math.PI * 2);   // dolu daire
  else if (L.shape === 1){   // yarım daire ve ışınlar
    g.arc(VW / 2, VH * .78, m * .42 * pu, Math.PI, 0); g.closePath();
    for (let i = 0; i < 9; i++){ const a = Math.PI + Math.PI * (i + .5) / 9, r0 = m * .48, r1 = m * (.75 + .05 * Math.sin(T * 1.3 + i));
      g.moveTo(VW / 2 + Math.cos(a - .04) * r0, VH * .78 + Math.sin(a - .04) * r0); g.lineTo(VW / 2 + Math.cos(a) * r1, VH * .78 + Math.sin(a) * r1); g.lineTo(VW / 2 + Math.cos(a + .04) * r0, VH * .78 + Math.sin(a + .04) * r0); }
  } else if (L.shape === 2){   // eğik bant
    g.save(); g.translate(VW / 2, cy); g.rotate(-.32); g.rect(-VW, -m * .16 * pu, VW * 2, m * .32 * pu); g.restore();
  } else {   // dönen kare
    g.save(); g.translate(cx, cy); g.rotate(.3 + T * .05); const r = m * .3 * pu; g.rect(-r, -r, r * 2, r * 2); g.restore();
  }
  g.fill(); g.restore();
}
function risoSheet(k, T, VW, VH, dy, beat){
  const lw = modLine(k); if (!lw) return;
  const L = risoLayout(k, lw, VW, VH), [inkA, inkB] = risoInks(k), m = Math.min(VW, VH);
  g.save(); g.translate(0, dy);
  g.fillStyle = '#f3ede1'; g.fillRect(0, 0, VW, VH);
  if (MOD.pp || gzPaper()){ g.fillStyle = MOD.pp; g.fillRect(0, 0, VW, VH); }
  risoShape(L, VW, VH, inkB, T, beat);
  // kelimeler: söylenince basılır; iki mürekkep kayık gelip yerine oturur, sonra hafif kayık kalır (riso)
  g.globalCompositeOperation = 'multiply'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const reg = m * .009;
  for (const r of L.rows) for (const o of r){
    const q = clamp((T - o.w.t + EARLY) / .45, 0, 1); if (q <= 0) continue;
    const e = 1 - Math.pow(1 - q, 3), off = reg + (1 - e) * m * .05 + beat * reg * .8, ang = modH(o.w.idx || 0, 3) * 6.28;
    g.font = '900 ' + o.fs.toFixed(1) + 'px ' + L.fam;
    g.globalAlpha = Math.min(1, q * 2.2) * .92;
    g.fillStyle = inkB; g.fillText(o.s, o.x + Math.cos(ang) * off, o.y + Math.sin(ang) * off);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = inkA; g.fillText(o.s, o.x - Math.cos(ang) * off * .35, o.y - Math.sin(ang) * off * .35); g.globalCompositeOperation = 'multiply';   // üst mürekkep temiz, alttaki kayık kenar olarak görünür
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // kayıt işaretleri ve künye
  const u = m * .022, ink = '#2a2a2a';
  g.strokeStyle = ink; g.lineWidth = Math.max(1, m * .002); g.globalAlpha = .55;
  for (const [x, y] of [[u * 1.6, u * 1.6], [VW - u * 1.6, u * 1.6], [u * 1.6, VH - u * 1.6], [VW - u * 1.6, VH - u * 1.6]]){
    g.beginPath(); g.arc(x, y, u * .45, 0, Math.PI * 2); g.moveTo(x - u, y); g.lineTo(x + u, y); g.moveTo(x, y - u); g.lineTo(x, y + u); g.stroke(); }
  g.globalAlpha = .7; g.fillStyle = ink; g.font = '500 ' + (m * .024).toFixed(1) + 'px "Big Shoulders Display", sans-serif';
  const no = 'NO. ' + String(k + 1).padStart(2, '0'), nm = ((M.artist ? M.artist + ' — ' : '') + (M.title || '')).toLocaleUpperCase(UPL);
  g.textAlign = 'left'; g.fillText(no, u * 3.2, VH - u * 1.35);
  g.textAlign = 'right'; g.fillText(nm.length > 48 ? nm.slice(0, 47) + '…' : nm, VW - u * 3.2, VH - u * 1.35);
  g.globalAlpha = 1; g.textAlign = 'left';
  g.restore();
}
function drawRiso(T, P, VW, VH, li){
  const beat = S.beatflash !== false ? (L.beat || 0) : 0;
  if (li !== RISO.li){ RISO.prev = RISO.li; RISO.li = li; RISO.tLi = nowS(); }
  if (li < 0 || !modLine(li)){   // söz yokken: boş kâğıt ve ortada şarkı adı
    g.fillStyle = '#f3ede1'; g.fillRect(0, 0, VW, VH); g.fillStyle = gzPaper(); g.fillRect(0, 0, VW, VH);
    if (M.title){ const m = Math.min(VW, VH), [a, b] = risoInks(0); g.globalCompositeOperation = 'multiply'; g.textAlign = 'center';
      g.font = '900 ' + (m * .14).toFixed(1) + 'px "Big Shoulders Display", Impact, sans-serif'; const s = M.title.toLocaleUpperCase(UPL);
      g.fillStyle = b; g.fillText(s, VW / 2 + m * .006, VH / 2 + m * .006); g.fillStyle = a; g.fillText(s, VW / 2, VH / 2);
      g.globalCompositeOperation = 'source-over'; g.textAlign = 'left'; }
    return;
  }
  // sayfa değişimi: yeni sayfa alttan kayarak gelir, eskisi hafifçe yukarı itilir ve kararır
  const q = REDUCED ? 1 : clamp((nowS() - RISO.tLi) / .7, 0, 1), e = 1 - Math.pow(1 - q, 3);
  if (q < 1 && RISO.prev >= 0 && modLine(RISO.prev)){
    risoSheet(RISO.prev, T, VW, VH, -e * VH * .25, beat);
    g.globalAlpha = e * .35; g.fillStyle = '#000'; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1;
    g.save(); g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = Math.min(VW, VH) * .04; g.shadowOffsetY = -Math.min(VW, VH) * .01;
    g.fillStyle = '#f3ede1'; g.fillRect(0, (1 - e) * VH, VW, VH); g.restore();
  }
  risoSheet(li, T, VW, VH, (1 - e) * VH, beat);
}
