/* ---------- riso baskı (2D tema) ----------
   Yazılar motorun standart kinetik animasyonlarıyla çizilir; tema yalnız zemini ve renkleri verir:
   dokulu kâğıt, satır rengindeki noktalı tram dolgulu bir şekil (daire, ışınlı yarım daire, eğik bant ya da dönen kare;
   vuruşta nefes alır, satır değişince yenisine yumuşakça geçer), köşelerde baskı kayıt işaretleri, altta künye.
   3D arka plan ve mekânlar bu temada açılmaz. */
const RISO = {pat: {}, li: -9, prev: -9, t: 0};
function risoPat(col){   // tram: mürekkep renginde nokta deseni
  if (!RISO.pat[col]){
    const c = document.createElement('canvas'); c.width = c.height = 10; const x = c.getContext('2d');
    x.fillStyle = col; x.beginPath(); x.arc(2.5, 2.5, 1.9, 0, Math.PI * 2); x.arc(7.5, 7.5, 1.9, 0, Math.PI * 2); x.fill();
    RISO.pat[col] = g.createPattern(c, 'repeat');
  }
  return RISO.pat[col];
}
function risoShape(k, VW, VH, ink, T, beat, al){
  if (al <= .01) return;
  const m = Math.min(VW, VH), sh = Math.floor(modH(k, 33) * 4), cx = VW * (.2 + modH(k, 34) * .6), cy = VH * (.2 + modH(k, 35) * .6), pu = 1 + beat * .035;
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = risoPat(ink); g.globalAlpha = .85 * al;
  g.beginPath();
  if (sh === 0) g.arc(cx, cy, m * .36 * pu, 0, Math.PI * 2);
  else if (sh === 1){
    const by = VH * .8; g.arc(VW / 2, by, m * .42 * pu, Math.PI, 0); g.closePath();
    for (let i = 0; i < 9; i++){ const a = Math.PI + Math.PI * (i + .5) / 9, r0 = m * .48, r1 = m * (.75 + .05 * Math.sin(T * 1.3 + i));
      g.moveTo(VW / 2 + Math.cos(a - .04) * r0, by + Math.sin(a - .04) * r0); g.lineTo(VW / 2 + Math.cos(a) * r1, by + Math.sin(a) * r1); g.lineTo(VW / 2 + Math.cos(a + .04) * r0, by + Math.sin(a + .04) * r0); }
  } else if (sh === 2){ g.save(); g.translate(VW / 2, cy); g.rotate(-.32); g.rect(-VW, -m * .16 * pu, VW * 2, m * .32 * pu); g.restore(); }
  else { g.save(); g.translate(cx, cy); g.rotate(.3 + T * .05); const r = m * .3 * pu; g.rect(-r, -r, r * 2, r * 2); g.restore(); }
  g.fill(); g.restore();
}
function drawRisoBg(T, P, VW, VH, li){
  const beat = S.beatflash !== false ? (L.beat || 0) : 0, now = nowS(), m = Math.min(VW, VH);
  if (li !== RISO.li){ RISO.prev = RISO.li; RISO.li = li; RISO.t = now; }
  g.fillStyle = P.bg; g.fillRect(0, 0, VW, VH);
  g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = gzPaper(); g.fillRect(0, 0, VW, VH); g.restore();
  if (mode === 'lyrics' && li >= 0){
    const q = REDUCED ? 1 : clamp((now - RISO.t) / .9, 0, 1), e = q * q * (3 - 2 * q);
    if (RISO.prev >= 0) risoShape(RISO.prev, VW, VH, pal(RISO.prev).ac, T, beat, 1 - e);
    risoShape(li, VW, VH, P.ac, T, beat, e);
  }
  // kayıt işaretleri ve künye
  const u = m * .022;
  g.save(); g.strokeStyle = P.fg; g.lineWidth = Math.max(1, m * .002); g.globalAlpha = .45;
  for (const [x, y] of [[u * 1.6, u * 1.6], [VW - u * 1.6, u * 1.6], [u * 1.6, VH - u * 1.6], [VW - u * 1.6, VH - u * 1.6]]){
    g.beginPath(); g.arc(x, y, u * .45, 0, Math.PI * 2); g.moveTo(x - u, y); g.lineTo(x + u, y); g.moveTo(x, y - u); g.lineTo(x, y + u); g.stroke(); }
  g.globalAlpha = .6; g.fillStyle = P.fg; g.font = '500 ' + (m * .024).toFixed(1) + 'px "Big Shoulders Display", sans-serif'; g.textBaseline = 'alphabetic';
  const nm = ((M.artist ? M.artist + ' — ' : '') + (M.title || '')).toLocaleUpperCase(UPL);
  g.textAlign = 'left'; g.fillText('NO. ' + String(Math.max(0, li) + 1).padStart(2, '0'), u * 3.2, VH - u * 1.35);
  g.textAlign = 'right'; g.fillText(nm.length > 48 ? nm.slice(0, 47) + '…' : nm, VW - u * 3.2, VH - u * 1.35);
  g.restore();
}
