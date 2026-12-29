/* ---------- Mesajlaşma ----------
   Şarkı bir telefon sohbeti olarak akar. Kıtalar karşı taraftan gelir: önce "yazıyor…" ve zıplayan üç nokta, sonra balon açılır
   ve kelimeler söylendikçe balonun içine yazılır. Nakaratı sen yazarsın: kelimeler alttaki yazma kutusuna düşer, satır bitince
   gönderilir ve balon yukarı uçar; tikler önce gri, okununca renklenir. Uzun müzik aralarında karşı taraf sesli mesaj atar
   (dalga ritimle oynar). Sevgi sözcüklerine kalp tepkisi gelir. Yatay ekranda telefon ortada, arkada fotoğrafın bulanık hâli. */
const MSJ = {key: '', msgs: null, wcache: {}, bgKey: '', bg: null, pat: null};
const MSJ_C = {bg: '#0b0d12', head: '#13161d', them: '#1f232b', me0: '#6d5cf6', me1: '#9a5cf0', txt: '#eef0f4', sub: '#8a90a0', acc: '#a99bff', read: '#7fd3ff'};
const MSJ_LOVE = /^(sev\w*|aşk\w*|kalb\w*|kalp\w*|canım|bebeğim|love|heart)$/i;
const msjF = (s, w) => (w || 500) + ' ' + s.toFixed(1) + 'px "Inter", "Segoe UI", system-ui, sans-serif';
function msjPlan(){
  const key = (M.key || '') + ':' + lineWords.length; if (MSJ.msgs && MSJ.key === key) return MSJ.msgs;
  const msgs = []; let anyCh = false; lineWords.forEach((lw, li) => { if (lw && lw.length && isChorusLi(li)) anyCh = true; });
  let sec = 0, prevEnd = -9, prevCh = null;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return;
    const ch = isChorusLi(li), t0 = lw[0].t - EARLY;
    if (prevCh !== null && (ch !== prevCh || t0 - prevEnd > 4)) sec++;
    // uzun müzik arası: sesli mesaj
    if (prevEnd > 0 && t0 - prevEnd > 6.5) msgs.push({kind: 'ses', who: 'o', show: prevEnd + 1.2, dur: Math.min(t0 - prevEnd - 2.4, 14), li: -1});
    const who = anyCh ? (ch ? 'ben' : 'o') : (sec % 2 ? 'ben' : 'o');
    const words = lw.map(w => (w.raw || '').trim()), times = lw.map(w => w.t - EARLY), tEnd = times[times.length - 1] + .35;
    const love = words.some(w => MSJ_LOVE.test(w.toLocaleLowerCase('tr').replace(/[^\p{L}]/gu, '')));
    msgs.push({kind: 'yazi', who, words, times, t0, tEnd, show: who === 'ben' ? tEnd + .25 : t0, love, li});
    prevEnd = times[times.length - 1]; prevCh = ch;
  });
  // yazıyor… aralığı (karşı taraf): bir önceki mesajdan sonra, kendi mesajından önce
  msgs.forEach((m, i) => { if (m.who !== 'o' || m.kind !== 'yazi') return; const pv = msgs[i - 1]; const from = Math.max(pv ? pv.show + .4 : 0, m.t0 - 1.6); m.typeFrom = m.t0 - from > .45 ? from : null; });
  MSJ.msgs = msgs; MSJ.key = key; MSJ.wcache = {}; return msgs;
}
function msjClock(){ const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
// kelimeleri satırlara dizer: [{rows:[[i..]], w, h}]
function msjWrap(words, n, fs, maxW){
  g.font = msjF(fs); const sp = g.measureText(' ').width, ws = words.slice(0, n).map(w => g.measureText(w).width);
  const rows = [[]]; let cx = 0, mw = 0;
  ws.forEach((w, i) => { if (rows[rows.length - 1].length && cx + sp + w > maxW){ rows.push([]); cx = 0; } cx += (rows[rows.length - 1].length ? sp : 0) + w; rows[rows.length - 1].push(i); mw = Math.max(mw, cx); });
  return {rows, w: mw, ws, sp};
}
function msjBg(VW, VH, im){
  const key = VW + 'x' + VH + ':' + (im ? im.src.length : 0); if (MSJ.bg && MSJ.bgKey === key) return MSJ.bg;
  const c = document.createElement('canvas'); c.width = VW; c.height = VH; const x = c.getContext('2d');
  if (im){ const t = document.createElement('canvas'); t.width = 48; t.height = 27; const tx = t.getContext('2d'); modCrop(tx, im, 0, 0, 48, 27, 1, .5, .5); x.imageSmoothingEnabled = true; x.drawImage(t, -VW * .05, -VH * .05, VW * 1.1, VH * 1.1); x.fillStyle = 'rgba(8,9,14,.55)'; x.fillRect(0, 0, VW, VH); }
  else { const gr = x.createLinearGradient(0, 0, VW, VH); gr.addColorStop(0, '#1d1a3a'); gr.addColorStop(.5, '#0f1222'); gr.addColorStop(1, '#2a1630'); x.fillStyle = gr; x.fillRect(0, 0, VW, VH);
    for (let k = 0; k < 14; k++){ const cx = hash01(k * 5) * VW, cy = hash01(k * 7 + 1) * VH, r = (.08 + hash01(k * 3) * .2) * Math.max(VW, VH), rg = x.createRadialGradient(cx, cy, 0, cx, cy, r);
      rg.addColorStop(0, ['rgba(120,90,255,.18)', 'rgba(255,90,170,.12)', 'rgba(80,200,255,.12)'][k % 3]); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(cx - r, cy - r, r * 2, r * 2); } }
  MSJ.bg = c; MSJ.bgKey = key; return c;
}
function msjPattern(u){
  const key = Math.round(u); if (MSJ.pat && MSJ.patKey === key) return MSJ.pat;
  const s = Math.max(40, Math.round(u * 18)), c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
  x.strokeStyle = 'rgba(255,255,255,.035)'; x.lineWidth = Math.max(1, u * .18); x.lineCap = 'round';
  for (let k = 0; k < 5; k++){ const cx = hash01(k * 3) * s, cy = hash01(k * 3 + 1) * s, r = s * (.05 + hash01(k * 3 + 2) * .05); x.beginPath();
    if (k % 3 === 0) x.arc(cx, cy, r, 0, 6.283); else if (k % 3 === 1){ x.moveTo(cx - r, cy); x.lineTo(cx + r, cy); x.moveTo(cx, cy - r); x.lineTo(cx, cy + r); } else { x.moveTo(cx - r, cy + r); x.quadraticCurveTo(cx, cy - r * 1.6, cx + r, cy + r); } x.stroke(); }
  MSJ.pat = g.createPattern(c, 'repeat'); MSJ.patKey = key; return MSJ.pat;
}
function msjTicks(x, X, Y, s, state, T){
  x.strokeStyle = state === 2 ? MSJ_C.read : 'rgba(235,235,255,.7)'; x.lineWidth = s * .16; x.lineCap = 'round'; x.lineJoin = 'round';
  const tick = ox => { x.beginPath(); x.moveTo(X + ox, Y); x.lineTo(X + ox + s * .35, Y + s * .35); x.lineTo(X + ox + s, Y - s * .45); x.stroke(); };
  tick(0); if (state >= 1) tick(s * .45);
}
function drawMesaj(T, P, VW, VH, li){
  const msgs = msjPlan(), wide = VW > VH * 1.05, im = filmImage();
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  // telefon çerçevesi (yatayda) ya da tam ekran (dikeyde)
  let sx = 0, sy = 0, sw = VW, sh = VH, rad = 0;
  if (wide){
    g.drawImage(msjBg(VW, VH, im), 0, 0);
    // yatay: sohbet ortada geniş bir sütun (okunaklı), iki yanda fotoğrafın bulanık hâli
    sw = Math.min(VW * .58, VH * 1.02); sh = VH; sx = (VW - sw) / 2; sy = 0; rad = 0;
    g.save(); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = sw * .08; g.fillStyle = '#05060a'; g.fillRect(sx, -10, sw, VH + 20); g.restore();
  }
  g.save(); g.beginPath(); g.roundRect(sx, sy, sw, sh, rad); g.clip();
  const u = sw / 100, fs = Math.max(11, u * (wide ? 4.1 : 4.6));
  g.fillStyle = MSJ_C.bg; g.fillRect(sx, sy, sw, sh); g.fillStyle = msjPattern(u); g.fillRect(sx, sy, sw, sh);
  // üst çubuk ve başlık
  const stH = u * 6.5, hdH = u * 15, inH = u * 15, chatTop = sy + stH + hdH, chatBot = sy + sh - inH;
  // mesaj durumu: yazıyor mu?
  let typing = null, meTyping = null;
  msgs.forEach(m => { if (m.who === 'o' && m.typeFrom != null && T >= m.typeFrom && T < m.t0) typing = m; if (m.who === 'ben' && m.kind === 'yazi' && T >= m.t0 && T < m.show) meTyping = m; });
  // sohbet alanı: en yeniden geriye doğru diz
  g.save(); g.beginPath(); g.rect(sx, chatTop, sw, chatBot - chatTop); g.clip();
  const maxW = sw * .68, padX = u * 3.4, padY = u * 2.3, lh = fs * 1.34, small = fs * .62, gap = u * 1.6;
  let y = chatBot - u * 2.5;
  const items = msgs.filter(m => T >= m.show).slice(-14).reverse();
  if (typing) items.unshift({kind: 'nokta', who: 'o', show: typing.typeFrom});
  for (const m of items){
    const age = T - m.show, e = clamp(age / .24, 0, 1), ee = 1 - Math.pow(1 - e, 3);
    let bw, bh, wr = null, n = 0;
    if (m.kind === 'yazi'){ n = m.who === 'o' ? m.times.filter(t => T >= t).length : m.words.length; n = Math.max(1, n); wr = msjWrap(m.words, n, fs, maxW - padX * 2);
      bw = Math.max(wr.w + padX * 2, fs * 4.2 + padX); bh = wr.rows.length * lh + padY * 2 + small * 1.1; }
    else if (m.kind === 'ses'){ bw = maxW * .92; bh = fs * 3.4; }
    else { bw = fs * 3.6; bh = fs * 2.3; }
    const hh = (bh + gap) * (m.kind === 'yazi' && m.who === 'ben' ? ee : Math.min(1, ee * 1.2)); y -= hh; if (y + bh < chatTop - 40) break;
    const mine = m.who === 'ben', bx = mine ? sx + sw - u * 3 - bw : sx + u * 3, by = y + (mine ? (1 - ee) * fs * 2.5 : 0);
    g.save(); g.globalAlpha = ee; const sc = .9 + .1 * ee; g.translate(mine ? bx + bw : bx, by + bh); g.scale(sc, sc); g.translate(-(mine ? bx + bw : bx), -(by + bh));
    // balon
    if (mine){ const gr = g.createLinearGradient(bx, by, bx + bw, by + bh); gr.addColorStop(0, MSJ_C.me0); gr.addColorStop(1, MSJ_C.me1); g.fillStyle = gr; } else g.fillStyle = MSJ_C.them;
    const r = fs * .95; g.beginPath(); g.roundRect(bx, by, bw, bh, [r, r, mine ? r * .25 : r, mine ? r : r * .25]); g.fill();
    if (m.kind === 'yazi'){
      g.fillStyle = MSJ_C.txt; g.font = msjF(fs); g.textBaseline = 'alphabetic';
      wr.rows.forEach((row, ri) => { let xx = bx + padX; row.forEach(i => { const wa = m.who === 'o' ? clamp((T - m.times[i]) / .18, 0, 1) : 1; g.globalAlpha = ee * (.25 + .75 * wa);
        g.fillText(m.words[i], xx, by + padY + fs * .98 + ri * lh + (1 - wa) * fs * .2); xx += wr.ws[i] + wr.sp; }); });
      g.globalAlpha = ee * .75; g.font = msjF(small, 500); g.fillStyle = mine ? 'rgba(255,255,255,.75)' : MSJ_C.sub; g.textAlign = 'right';
      const tx = bx + bw - padX * (mine ? 1.9 : .8), tyy = by + bh - padY * .7; g.fillText(MSJ.clk || msjClock(), tx, tyy); g.textAlign = 'left';
      if (mine){ const st = age > 1.6 ? 2 : age > .5 ? 1 : 0; msjTicks(g, tx + small * .3, tyy - small * .35, small * .85, st, T); }
      // kalp tepkisi
      if (m.love && m.who === 'o' ? T > m.tEnd + .2 : m.love && age > .9){ const ra = clamp(((m.who === 'o' ? T - m.tEnd - .2 : age - .9)) / .25, 0, 1), pop = ra < 1 ? 1 + Math.sin(ra * Math.PI) * .35 : 1;
        g.globalAlpha = ee; const hx = mine ? bx + fs * .4 : bx + bw - fs * .4, hy = by + bh + fs * .1, hr = fs * .78 * pop;
        g.fillStyle = '#2a2e38'; g.beginPath(); g.arc(hx, hy, hr, 0, 6.283); g.fill(); g.fillStyle = '#ff4d6d'; g.font = '700 ' + (hr * 1.05).toFixed(1) + 'px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('\u2764', hx, hy + hr * .05); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; }
    } else if (m.kind === 'ses'){
      const pr = clamp(age / m.dur, 0, 1), cx = bx + fs * 1.6, cy = by + bh / 2;
      g.fillStyle = MSJ_C.acc; g.beginPath(); g.arc(cx, cy, fs * .95, 0, 6.283); g.fill();
      g.fillStyle = '#14121f'; if (pr < 1){ g.fillRect(cx - fs * .32, cy - fs * .38, fs * .22, fs * .76); g.fillRect(cx + fs * .1, cy - fs * .38, fs * .22, fs * .76); } else { g.beginPath(); g.moveTo(cx - fs * .28, cy - fs * .42); g.lineTo(cx + fs * .45, cy); g.lineTo(cx - fs * .28, cy + fs * .42); g.fill(); }
      const wx0 = cx + fs * 1.5, wx1 = bx + bw - fs * 2.6, nb = Math.floor((wx1 - wx0) / (fs * .32));
      for (let k = 0; k < nb; k++){ const f = k / nb, on = f <= pr, hgt = fs * (.25 + .9 * hash01(k * 7 + 3)) * (on && f > pr - .08 ? 1 + (L.beat || 0) * .5 : 1);
        g.fillStyle = on ? MSJ_C.acc : 'rgba(255,255,255,.28)'; g.beginPath(); g.roundRect(wx0 + k * fs * .32, cy - hgt / 2, fs * .18, hgt, fs * .09); g.fill(); }
      g.fillStyle = MSJ_C.sub; g.font = msjF(small); const rem = Math.max(0, m.dur * (1 - pr)); g.fillText('0:' + String(Math.ceil(pr < 1 ? rem : m.dur)).padStart(2, '0'), wx0, by + bh - fs * .35);
      g.textAlign = 'right'; g.fillText(MSJ.clk || msjClock(), bx + bw - fs * .6, by + bh - fs * .35); g.textAlign = 'left';
    } else {
      for (let k = 0; k < 3; k++){ const ph = (T * 3.2 - k * .18) % 1, j = ph < .4 ? Math.sin(ph / .4 * Math.PI) : 0; g.fillStyle = 'rgba(220,224,235,' + (.45 + .5 * j).toFixed(2) + ')'; g.beginPath(); g.arc(bx + bw / 2 + (k - 1) * fs * .78, by + bh / 2 - j * fs * .28, fs * .26, 0, 6.283); g.fill(); }
    }
    g.restore();
  }
  // "Bugün" ayıracı (sohbetin en başında)
  if (y > chatTop + fs * 2){ g.fillStyle = 'rgba(255,255,255,.08)'; const t = 'Bugün'; g.font = msjF(small, 600); const tw = g.measureText(t).width + fs * 1.4; g.beginPath(); g.roundRect(sx + sw / 2 - tw / 2, y - fs * 2.2, tw, fs * 1.3, fs * .65); g.fill(); g.fillStyle = MSJ_C.sub; g.textAlign = 'center'; g.fillText(t, sx + sw / 2, y - fs * 1.25); g.textAlign = 'left'; }
  g.restore();
  // durum çubuğu
  g.fillStyle = MSJ_C.head; g.fillRect(sx, sy, sw, stH + hdH);
  MSJ.clk = msjClock(); g.fillStyle = MSJ_C.txt; g.font = msjF(u * 3.4, 700); g.textBaseline = 'middle'; g.fillText(MSJ.clk, sx + u * 5, sy + stH * .58);
  g.fillStyle = MSJ_C.txt; const bx2 = sx + sw - u * 9; g.fillRect(bx2, sy + stH * .58 - u * 1.1, u * 4.6, u * 2.2); g.fillRect(bx2 + u * 4.6, sy + stH * .58 - u * .5, u * .5, u * 1); g.fillStyle = MSJ_C.head; g.fillRect(bx2 + u * 3.4, sy + stH * .58 - u * .75, u * .9, u * 1.5);
  for (let k = 0; k < 4; k++) { g.fillStyle = MSJ_C.txt; g.fillRect(bx2 - u * 6.5 + k * u * 1.1, sy + stH * .58 + u * 1 - k * u * .55, u * .7, k * u * .55 + u * .4); }
  // başlık: geri oku, avatar, ad, durum
  const hy = sy + stH + hdH / 2; g.strokeStyle = MSJ_C.acc; g.lineWidth = u * .7; g.lineCap = 'round'; g.beginPath(); g.moveTo(sx + u * 6.2, hy - u * 2.4); g.lineTo(sx + u * 3.8, hy); g.lineTo(sx + u * 6.2, hy + u * 2.4); g.stroke();
  const ar = u * 5, ax = sx + u * 14.5; g.save(); g.beginPath(); g.arc(ax, hy, ar, 0, 6.283); g.clip();
  if (im) modCrop(g, im, ax - ar, hy - ar, ar * 2, ar * 2, 1, .5, .4); else { const ag = g.createLinearGradient(ax - ar, hy - ar, ax + ar, hy + ar); ag.addColorStop(0, '#ff7a90'); ag.addColorStop(1, '#7a5cff'); g.fillStyle = ag; g.fillRect(ax - ar, hy - ar, ar * 2, ar * 2);
    g.fillStyle = '#fff'; g.font = msjF(ar * .9, 700); g.textAlign = 'center'; g.fillText(((M.artist || '?').trim()[0] || '?').toLocaleUpperCase('tr'), ax, hy + ar * .05); g.textAlign = 'left'; }
  g.restore();
  const name = (M.artist || M.title || 'Biri').slice(0, 22); g.fillStyle = MSJ_C.txt; g.font = msjF(u * 4.3, 700); g.fillText(name, ax + ar + u * 3, hy - u * 2);
  const lastO = msgs.filter(m => m.who === 'o' && T >= m.show).pop(), stTxt = typing ? 'yazıyor…' : lastO && T - (lastO.tEnd || lastO.show + (lastO.dur || 0)) < 20 ? 'çevrimiçi' : 'son görülme ' + MSJ.clk;
  g.fillStyle = typing ? MSJ_C.acc : MSJ_C.sub; g.font = msjF(u * 3.2, 500); g.fillText(stTxt, ax + ar + u * 3, hy + u * 2.6);
  // sağda arama simgeleri
  g.strokeStyle = MSJ_C.acc; g.lineWidth = u * .55; const ix = sx + sw - u * 9; g.beginPath(); g.roundRect(ix - u * 4.5, hy - u * 1.8, u * 4.4, u * 3.6, u * .8); g.moveTo(ix + u * .2, hy - u * .6); g.lineTo(ix + u * 2, hy - u * 1.6); g.lineTo(ix + u * 2, hy + u * 1.6); g.lineTo(ix + u * .2, hy + u * .6); g.stroke();
  // yazma kutusu
  const iy = chatBot + u * 2.2, ih = inH - u * 5.5; g.fillStyle = MSJ_C.head; g.fillRect(sx, chatBot, sw, inH);
  const fx0 = sx + u * 3, fw = sw - u * 18; g.fillStyle = '#1c2029'; g.beginPath(); g.roundRect(fx0, iy, fw, ih, ih / 2); g.fill();
  let sendPulse = 0;
  if (meTyping){ const n = meTyping.times.filter(t => T >= t).length, str = meTyping.words.slice(0, n).join(' '); g.font = msjF(fs); g.fillStyle = MSJ_C.txt;
    let s2 = str; while (s2.length > 1 && g.measureText(s2).width > fw - ih * .9) s2 = s2.slice(1); if (s2 !== str) s2 = '…' + s2.slice(1);
    g.fillText(s2, fx0 + ih * .45, iy + ih / 2 + fs * .05); const cxp = fx0 + ih * .45 + g.measureText(s2).width + 2; if (Math.floor(T * 2.2) % 2) { g.fillStyle = MSJ_C.acc; g.fillRect(cxp, iy + ih * .25, Math.max(1.5, u * .35), ih * .5); }
    sendPulse = 1; }
  else { g.font = msjF(fs); g.fillStyle = MSJ_C.sub; g.fillText('Mesaj', fx0 + ih * .45, iy + ih / 2 + fs * .05); }
  // gönder / mikrofon düğmesi
  const justSent = msgs.some(m => m.who === 'ben' && T >= m.show && T - m.show < .25), bcx = sx + sw - u * 8, bcy = iy + ih / 2, br = ih * .52 * (justSent ? .88 : 1);
  const bgr = g.createLinearGradient(bcx - br, bcy - br, bcx + br, bcy + br); bgr.addColorStop(0, MSJ_C.me0); bgr.addColorStop(1, MSJ_C.me1); g.fillStyle = bgr; g.beginPath(); g.arc(bcx, bcy, br, 0, 6.283); g.fill();
  g.fillStyle = '#fff'; if (sendPulse){ g.beginPath(); g.moveTo(bcx - br * .42, bcy - br * .38); g.lineTo(bcx + br * .5, bcy); g.lineTo(bcx - br * .42, bcy + br * .38); g.lineTo(bcx - br * .25, bcy); g.closePath(); g.fill(); }
  else { g.beginPath(); g.roundRect(bcx - br * .16, bcy - br * .42, br * .32, br * .55, br * .16); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = br * .09; g.beginPath(); g.arc(bcx, bcy - br * .05, br * .3, .2, Math.PI - .2); g.moveTo(bcx, bcy + br * .25); g.lineTo(bcx, bcy + br * .42); g.stroke(); }
  g.textBaseline = 'alphabetic';
  g.restore();
  g.restore();
}
