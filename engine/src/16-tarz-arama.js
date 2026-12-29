/* ---------- Arama ----------
   Koyu, sade bir arama sayfası. Sözler arama kutusuna kelime kelime yazılır; altında öneriler açılır: ilk öneri satırın
   tamamıdır (yazılan kısım ince, tamamlanacak kısım kalın), sonra şarkının gelecek satırları ve saatli simgeyle geçmiş satırlar.
   Satır bitince arama yapılır: öneriler kapanır, sonuç sayısı ve satırın kendisi başlık olarak sonuçta görünür, açıklamada
   bir önceki satır. Nakaratta kutu renkli parlar ve "Bunu mu demek istediniz" satırı çıkar. Kamera hafif eğik, yazarken yaklaşır. */
const ARA = {key: '', lines: null, z: 1, lastT: null};
const ARA_C = {bg: '#0f1013', box: '#1c1d22', line: '#2c2e35', txt: '#e8eaed', sub: '#9aa0a6', acc: '#8ab4ff', bold: '#ffffff', url: '#bdc1c6'};
const araF = (s, w) => (w || 400) + ' ' + s.toFixed(1) + 'px "Inter", "Segoe UI", system-ui, sans-serif';
function araLines(){
  const key = (M.key || '') + ':' + lineWords.length; if (ARA.lines && ARA.key === key) return ARA.lines;
  const ls = []; lineWords.forEach((lw, li) => { if (!lw || !lw.length) return; const words = lw.map(w => (w.raw || '').trim()), times = lw.map(w => w.t - EARLY);
    const last = times.length - 1, tEnd = times[last] + clamp(((lw[last].e || lw[last].t + .5) - lw[last].t) * .8, .25, .6); ls.push({li, words, times, tEnd, ch: isChorusLi(li), text: words.join(' ')}); });
  ls.forEach((l, i) => { const nx = ls[i + 1]; l.next = nx ? nx.times[0] - .35 : l.tEnd + 6; l.n = Math.round(1000 + hash01(l.li * 7) * 9e6); l.sec = (.2 + hash01(l.li * 3) * .6).toFixed(2).replace('.', ','); });
  ARA.lines = ls; ARA.key = key; return ls;
}
function araTyped(l, T){   // kelime kelime, harf harf yazılan metin
  let s = '';
  l.words.forEach((w, k) => { const t = l.times[k], nt = l.times[k + 1] != null ? l.times[k + 1] : t + .5, d = clamp(nt - t, .12, .6) * .8;
    if (T < t) return; const n = Math.min(w.length, Math.ceil((T - t) / d * w.length)); s += (k ? ' ' : '') + w.slice(0, n); });
  return s;
}
function araFit(text, font, maxW){ g.font = font; if (g.measureText(text).width <= maxW) return text; let s = text; while (s.length > 1 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…'; }
function araIcon(x, y, r, kind, col){
  g.strokeStyle = col; g.lineWidth = Math.max(1.5, r * .22); g.lineCap = 'round';
  if (kind === 'ara'){ g.beginPath(); g.arc(x - r * .15, y - r * .15, r * .62, 0, 6.283); g.moveTo(x + r * .3, y + r * .3); g.lineTo(x + r * .8, y + r * .8); g.stroke(); }
  else { g.beginPath(); g.arc(x, y, r * .78, 0, 6.283); g.moveTo(x, y - r * .42); g.lineTo(x, y); g.lineTo(x + r * .32, y + r * .22); g.stroke(); }
}
function drawArama(T, P, VW, VH, li){
  const ls = araLines(), wide = VW >= VH, u = wide ? Math.min(VW, VH * 1.7) / 100 : VW / 100;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = ARA_C.bg; g.fillRect(0, 0, VW, VH);
  let i = -1; for (let k = 0; k < ls.length; k++) if (T >= ls[k].times[0] - .35) i = k;
  const l = ls[i], prev = ls[i - 1], nxt = ls[i + 1];
  const typing = l && T < l.tEnd + .25, results = l && T >= l.tEnd + .25 && T < l.next, chorus = l && l.ch;
  // ortam ışığı
  const gl = g.createRadialGradient(VW / 2, VH * .3, 0, VW / 2, VH * .3, Math.max(VW, VH) * .7); gl.addColorStop(0, chorus ? 'rgba(138,180,255,.12)' : 'rgba(255,255,255,.04)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, VW, VH);
  // kamera: yazarken yaklaşır, sonuçta uzaklaşır
  const dt = ARA.lastT == null || Math.abs(T - ARA.lastT) > 1 ? 1 : clamp((T - ARA.lastT) * 2.2, 0, 1); ARA.lastT = T;
  const zt = typing ? 1.08 : results ? .96 : 1; ARA.z = dt >= 1 ? zt : ARA.z + (zt - ARA.z) * dt;
  const bw = wide ? Math.min(VW * .8, u * 74) : VW * .9, bh = u * (wide ? 7 : 12.5), fs = bh * .42, bx = -bw / 2, by = results ? -VH * .3 : -VH * .12;
  g.translate(VW / 2, VH * .45); g.rotate(-.025); g.scale(ARA.z, ARA.z);
  // başlık: şarkının adı ince ve büyük (sonuçta küçülüp sola kayar)
  const rs = results ? 1 : 0, ttl = M.title || 'Arama';
  g.fillStyle = ARA_C.txt; g.textBaseline = 'alphabetic';
  if (!results){ g.font = araF(fs * 2.3, 300); g.textAlign = 'center'; g.globalAlpha = .9; g.fillText(araFit(ttl, araF(fs * 2.3, 300), bw), 0, by - bh * .9); g.globalAlpha = 1; }
  else { g.font = araF(fs * 1.05, 500); g.textAlign = 'left'; g.globalAlpha = .9; g.fillText(araFit(ttl, araF(fs * 1.05, 500), bw * .4), bx, by - bh * .55); g.globalAlpha = 1; }
  // arama kutusu
  const open = typing && l && araTyped(l, T).length > 0, sugN = 4, ih = bh * .86, dropH = open ? ih * sugN + bh * .3 : 0;
  g.save(); if (chorus){ g.shadowColor = 'rgba(138,180,255,.55)'; g.shadowBlur = bh * .5; } else { g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = bh * .4; }
  g.fillStyle = ARA_C.box; g.beginPath(); g.roundRect(bx, by, bw, bh + dropH, open ? [bh / 2, bh / 2, bh * .35, bh * .35] : bh / 2); g.fill(); g.restore();
  g.strokeStyle = chorus ? 'rgba(138,180,255,.6)' : ARA_C.line; g.lineWidth = 1.5; g.beginPath(); g.roundRect(bx, by, bw, bh + dropH, open ? [bh / 2, bh / 2, bh * .35, bh * .35] : bh / 2); g.stroke();
  araIcon(bx + bh * .55, by + bh / 2, bh * .22, 'ara', ARA_C.sub);
  // yazılan metin ve imleç
  const typed = typing ? araTyped(l, T) : results ? l.text : '';
  g.font = araF(fs, 400); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = ARA_C.txt;
  let shown = typed, tx = bx + bh * 1.05, maxT = bw - bh * 2.1; while (shown.length > 1 && g.measureText(shown).width > maxT) shown = shown.slice(1);
  if (shown !== typed) shown = '…' + shown.slice(1);
  if (!typed){ g.fillStyle = ARA_C.sub; g.fillText(prev ? 'Bir sonraki satırı ara' : 'Şarkıda ara', tx, by + bh / 2); }
  else g.fillText(shown, tx, by + bh / 2);
  if (typing && Math.floor(T * 2.4) % 2 === 0){ const cx = tx + g.measureText(shown).width + 2; g.fillStyle = ARA_C.acc; g.fillRect(cx, by + bh * .26, Math.max(2, u * .18), bh * .48); }
  // sağda temizle ve mikrofon
  if (typed){ g.strokeStyle = ARA_C.sub; g.lineWidth = 2; const cx = bx + bw - bh * 1.15, cy = by + bh / 2, r = bh * .14; g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); g.stroke(); }
  g.fillStyle = ARA_C.acc; { const cx = bx + bw - bh * .55, cy = by + bh / 2, r = bh * .16; g.beginPath(); g.roundRect(cx - r * .45, cy - r, r * .9, r * 1.35, r * .45); g.fill(); g.strokeStyle = ARA_C.acc; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r * .75, .3, Math.PI - .3); g.moveTo(cx, cy + r * .75); g.lineTo(cx, cy + r * 1.1); g.stroke(); }
  // öneriler
  if (open){
    g.strokeStyle = ARA_C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(bx + bh * .4, by + bh); g.lineTo(bx + bw - bh * .4, by + bh); g.stroke();
    const sug = [{t: l.text, k: 'ara'}];
    if (nxt) sug.push({t: nxt.text, k: 'ara'}); const n2 = ls[i + 2]; if (n2) sug.push({t: n2.text, k: 'ara'});
    for (let j = i - 1; j >= 0 && sug.length < sugN; j--) sug.push({t: ls[j].text, k: 'gecmis'});
    sug.slice(0, sugN).forEach((s, j) => { const yy = by + bh + bh * .15 + ih * (j + .5);
      if (j === 0){ g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(bx, yy - ih / 2, bw, ih); }
      araIcon(bx + bh * .55, yy, bh * .18, s.k, ARA_C.sub);
      const fsS = fs * .92, full = araFit(s.t, araF(fsS, 400), bw - bh * 1.6), low = typed.toLocaleLowerCase('tr');
      const pre = full.toLocaleLowerCase('tr').startsWith(low) ? full.slice(0, typed.length) : '', rest = full.slice(pre.length);
      g.font = araF(fsS, s.k === 'gecmis' ? 400 : 400); g.fillStyle = s.k === 'gecmis' ? '#c58af9' : ARA_C.txt; g.fillText(pre, tx, yy);
      const pw = g.measureText(pre).width; g.font = araF(fsS, pre ? 700 : 400); g.fillStyle = s.k === 'gecmis' ? '#c58af9' : pre ? ARA_C.bold : ARA_C.txt; g.fillText(rest, tx + pw, yy); });
  }
  // sonuçlar
  if (results){
    const q = clamp((T - l.tEnd - .25) / .35, 0, 1), e = 1 - Math.pow(1 - q, 3), ry = by + bh * 1.9 + (1 - e) * bh * .6;
    g.globalAlpha = e; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    g.fillStyle = ARA_C.sub; g.font = araF(fs * .62, 400); g.fillText('Yaklaşık ' + l.n.toLocaleString('tr-TR') + ' sonuç (' + l.sec + ' saniye)', bx + bh * .3, ry);
    let yy = ry + fs * 1.4;
    if (chorus){ g.font = araF(fs * .95, 400); g.fillStyle = ARA_C.sub; g.fillText('Bunu mu demek istediniz: ', bx + bh * .3, yy); const w0 = g.measureText('Bunu mu demek istediniz: ').width; g.font = 'italic ' + araF(fs * .95, 700); g.fillStyle = ARA_C.acc; g.fillText(araFit(l.text, 'italic ' + araF(fs * .95, 700), bw - w0 - bh), bx + bh * .3 + w0, yy); yy += fs * 1.7; }
    // sonuç kartı
    const site = (M.title || 'sarki').toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 24);
    g.fillStyle = '#303134'; g.beginPath(); g.arc(bx + bh * .3 + fs * .55, yy - fs * .25, fs * .55, 0, 6.283); g.fill(); g.fillStyle = ARA_C.acc; g.font = araF(fs * .55, 700); g.textAlign = 'center'; g.fillText((M.artist || '♪').trim()[0] || '♪', bx + bh * .3 + fs * .55, yy - fs * .05); g.textAlign = 'left';
    g.fillStyle = ARA_C.txt; g.font = araF(fs * .7, 500); g.fillText(M.artist || 'Sözler', bx + bh * .3 + fs * 1.45, yy - fs * .4);
    g.fillStyle = ARA_C.url; g.font = araF(fs * .6, 400); g.fillText('sözler › ' + site + ' › ' + (i + 1) + '. dize', bx + bh * .3 + fs * 1.45, yy + fs * .25);
    yy += fs * 1.75; g.fillStyle = ARA_C.acc; g.font = araF(fs * 1.35, 400); g.fillText(araFit(l.text, araF(fs * 1.35, 400), bw - bh * .6), bx + bh * .3, yy);
    // alt çizgi: başlık yazılırken çizilir
    const tw = Math.min(bw - bh * .6, g.measureText(l.text).width); g.fillRect(bx + bh * .3, yy + fs * .2, tw * e, Math.max(1, fs * .05));
    yy += fs * 1.25; g.font = araF(fs * .8, 400); g.fillStyle = ARA_C.sub;
    const snip = (prev ? prev.text + ' … ' : '') + l.text; const words = snip.split(' '), low = new Set(l.words.map(w => w.toLocaleLowerCase('tr')));
    let x0 = bx + bh * .3, rowN = 0; for (const w of words){ g.font = araF(fs * .8, low.has(w.toLocaleLowerCase('tr')) ? 700 : 400); g.fillStyle = low.has(w.toLocaleLowerCase('tr')) ? ARA_C.url : ARA_C.sub; const ww = g.measureText(w + ' ').width;
      if (x0 + ww > bx + bw){ x0 = bx + bh * .3; yy += fs * 1.15; if (++rowN > 1) break; } g.fillText(w, x0, yy); x0 += ww; }
    // ikinci sonuç (soluk)
    if (nxt){ yy += fs * 2.2; g.globalAlpha = e * .45; g.fillStyle = ARA_C.acc; g.font = araF(fs * 1.1, 400); g.fillText(araFit(nxt.text, araF(fs * 1.1, 400), bw - bh * .6), bx + bh * .3, yy); }
    g.globalAlpha = 1;
  }
  g.restore();
  const vg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .35, VW / 2, VH / 2, Math.hypot(VW, VH) * .62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
}
