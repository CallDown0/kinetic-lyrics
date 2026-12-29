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
function araPage(done, ls, dj, x, y, w, h, fs, T, q, tSearch){
  // açılan sayfa: tarayıcı kartı, adres çubuğu (yüklenme çizgisi), sayfada satır başlık ve dizeler paragraf
  const e = 1 - Math.pow(1 - q, 3);
  g.save(); g.globalAlpha = e; g.translate(0, (1 - e) * fs * 1.2);
  g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = fs * 1.6; g.fillStyle = '#17181c'; g.beginPath(); g.roundRect(x, y, w, h, fs * .7); g.fill(); g.restore();
  g.strokeStyle = '#2c2e35'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(x, y, w, h, fs * .7); g.stroke();
  const ah = fs * 2.1; g.fillStyle = '#202227'; g.beginPath(); g.roundRect(x, y, w, ah, [fs * .7, fs * .7, 0, 0]); g.fill();
  [0, 1, 2].forEach(k => { g.fillStyle = ['#ff6058', '#ffbd2e', '#28c940'][k]; g.globalAlpha = e * .8; g.beginPath(); g.arc(x + fs * (.9 + k * .75), y + ah / 2, fs * .22, 0, 6.283); g.fill(); }); g.globalAlpha = e;
  const site = (M.title || 'sarki').toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 22);
  g.fillStyle = '#2b2d33'; g.beginPath(); g.roundRect(x + fs * 3.3, y + ah * .2, w - fs * 4.1, ah * .6, ah * .3); g.fill();
  g.fillStyle = ARA_C.url; g.font = araF(fs * .6, 400); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(araFit('sözler/' + site + '/dize-' + (dj + 1), araF(fs * .6, 400), w - fs * 5.2), x + fs * 3.8, y + ah / 2);
  const ld = clamp((T - tSearch) / .45, 0, 1); if (ld < 1){ g.fillStyle = ARA_C.acc; g.fillRect(x, y + ah - 2, w * ld, 3); }
  // sayfa içeriği
  const px = x + fs * 1.3, pw = w - fs * 2.6; let yy = y + ah + fs * 1.6;
  g.textBaseline = 'alphabetic'; g.fillStyle = ARA_C.sub; g.font = araF(fs * .62, 600); g.fillText(((M.artist || 'Sözler') + ' · ' + (dj + 1) + '. dize').toLocaleUpperCase('tr'), px, yy);
  yy += fs * 1.9; g.fillStyle = '#ffffff'; let hf = fs * 1.55; g.font = araF(hf, 700); while (hf > fs * .9 && g.measureText(done.text).width > pw) { hf *= .92; g.font = araF(hf, 700); }
  const hw = Math.min(pw, g.measureText(done.text).width), rv = clamp((T - tSearch - .2) / .5, 0, 1);
  g.save(); g.beginPath(); g.rect(px, yy - hf * 1.1, hw * rv + 2, hf * 1.5); g.clip(); g.fillText(done.text, px, yy); g.restore();
  yy += fs * .9; g.fillStyle = ARA_C.acc; g.fillRect(px, yy, fs * 2.2 * rv, Math.max(2, fs * .1));
  // dizeler: önceki, bu, sonraki (bu satır işaretli)
  yy += fs * 1.8; const lines = [ls[dj - 2], ls[dj - 1], done, ls[dj + 1], ls[dj + 2]].filter(Boolean);
  g.font = araF(fs * .82, 400);
  for (const ln of lines){ if (yy > y + h - fs * .8) break; const me = ln === done, tt = araFit(ln.text, araF(fs * .82, me ? 600 : 400), pw);
    if (me){ g.font = araF(fs * .82, 600); const tw = g.measureText(tt).width; g.fillStyle = 'rgba(138,180,255,.18)'; g.fillRect(px - fs * .2, yy - fs * .78, (tw + fs * .4) * rv, fs * 1.08); g.fillStyle = ARA_C.txt; }
    else { g.font = araF(fs * .82, 400); g.fillStyle = ARA_C.sub; }
    g.fillText(tt, px, yy); yy += fs * 1.35; }
  g.restore();
}
function drawArama(T, P, VW, VH, li){
  const ls = araLines(), wide = VW >= VH * 1.1, u = wide ? Math.min(VW, VH * 1.7) / 100 : VW / 100;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = ARA_C.bg; g.fillRect(0, 0, VW, VH);
  let i = -1; for (let k = 0; k < ls.length; k++) if (T >= ls[k].times[0] - .35) i = k;
  let dj = -1; for (let k = 0; k < ls.length; k++) if (T >= ls[k].tEnd + .25) dj = k;
  const l = ls[i], done = ls[dj], typing = l && T < l.tEnd + .25, chorus = l && l.ch;
  const gl = g.createRadialGradient(VW / 2, VH * .3, 0, VW / 2, VH * .3, Math.max(VW, VH) * .7); gl.addColorStop(0, chorus ? 'rgba(138,180,255,.12)' : 'rgba(255,255,255,.04)'); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl; g.fillRect(0, 0, VW, VH);
  // yerleşim: yatayda solda arama, sağda açılan sayfa; dikeyde üstte arama, altta sayfa
  const fs = wide ? u * 2.5 : u * 4.4, bh = fs * 2.4, pad = wide ? VW * .05 : VW * .05;
  const bw = wide ? VW * .42 : VW - pad * 2, bx = pad, by = wide ? VH * .2 : VH * .1;
  const pgx = wide ? VW * .52 : pad, pgy = wide ? VH * .12 : by + bh + VH * .32, pgw = wide ? VW * .43 : VW - pad * 2, pgh = wide ? VH * .76 : VH - pgy - VH * .05;
  g.translate(VW / 2, VH / 2); g.rotate(-.015); g.translate(-VW / 2, -VH / 2);
  // başlık
  g.fillStyle = ARA_C.txt; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = araF(fs * 1.6, 300); g.globalAlpha = .92; g.fillText(araFit(M.title || 'Arama', araF(fs * 1.6, 300), bw), bx + fs * .3, by - fs * 1.1); g.globalAlpha = 1;
  // açılan sayfa (önce: öneriler üstüne açılır)
  if (done){ const ts = done.tEnd + .25; araPage(done, ls, dj, pgx, pgy, pgw, pgh, wide ? fs * 1.25 : fs * 1.05, T, clamp((T - ts) / .4, 0, 1), ts); }
  else { g.fillStyle = 'rgba(255,255,255,.03)'; g.beginPath(); g.roundRect(pgx, pgy, pgw, pgh, fs * .7); g.fill(); g.fillStyle = ARA_C.sub; g.font = araF(fs * .8, 400); g.textAlign = 'center'; g.fillText('Bir satır ara, sayfası burada açılsın', pgx + pgw / 2, pgy + pgh / 2); g.textAlign = 'left'; }
  // kutu + öneriler
  const typed = typing ? araTyped(l, T) : done ? done.text : '', open = typing && typed.length > 0, sugN = wide ? 5 : 3, ih = bh * .78, dropH = open ? ih * sugN + bh * .25 : 0;
  g.save(); g.shadowColor = chorus ? 'rgba(138,180,255,.55)' : 'rgba(0,0,0,.5)'; g.shadowBlur = bh * .5; g.fillStyle = ARA_C.box; g.beginPath(); g.roundRect(bx, by, bw, bh + dropH, open ? [bh / 2, bh / 2, bh * .35, bh * .35] : bh / 2); g.fill(); g.restore();
  g.strokeStyle = chorus ? 'rgba(138,180,255,.6)' : ARA_C.line; g.lineWidth = 1.5; g.beginPath(); g.roundRect(bx, by, bw, bh + dropH, open ? [bh / 2, bh / 2, bh * .35, bh * .35] : bh / 2); g.stroke();
  araIcon(bx + bh * .55, by + bh / 2, bh * .2, 'ara', ARA_C.sub);
  g.font = araF(fs, 400); g.textAlign = 'left'; g.textBaseline = 'middle'; const tx = bx + bh * 1.05, maxT = bw - bh * 2.1;
  let shown = typed; while (shown.length > 1 && g.measureText(shown).width > maxT) shown = shown.slice(1); if (shown !== typed) shown = '…' + shown.slice(1);
  if (!typed){ g.fillStyle = ARA_C.sub; g.fillText('Şarkıda ara', tx, by + bh / 2); } else { g.fillStyle = typing ? ARA_C.txt : ARA_C.sub; g.fillText(shown, tx, by + bh / 2); }
  if (typing && Math.floor(T * 2.4) % 2 === 0){ const cx = tx + g.measureText(shown).width + 2; g.fillStyle = ARA_C.acc; g.fillRect(cx, by + bh * .26, Math.max(2, fs * .07), bh * .48); }
  g.fillStyle = ARA_C.acc; { const cx = bx + bw - bh * .55, cy = by + bh / 2, r = bh * .15; g.beginPath(); g.roundRect(cx - r * .45, cy - r, r * .9, r * 1.35, r * .45); g.fill(); g.strokeStyle = ARA_C.acc; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r * .75, .3, Math.PI - .3); g.moveTo(cx, cy + r * .75); g.lineTo(cx, cy + r * 1.1); g.stroke(); }
  if (open){
    g.strokeStyle = ARA_C.line; g.lineWidth = 1; g.beginPath(); g.moveTo(bx + bh * .4, by + bh); g.lineTo(bx + bw - bh * .4, by + bh); g.stroke();
    const sug = [{t: l.text, k: 'ara'}]; for (let j = i + 1; j < ls.length && sug.length < sugN - 1; j++) if (!sug.some(s2 => s2.t === ls[j].text)) sug.push({t: ls[j].text, k: 'ara'});
    for (let j = i - 1; j >= 0 && sug.length < sugN; j--) if (!sug.some(s2 => s2.t === ls[j].text)) sug.push({t: ls[j].text, k: 'gecmis'});
    sug.forEach((s2, j) => { const yy = by + bh + bh * .12 + ih * (j + .5);
      if (j === 0){ g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(bx, yy - ih / 2, bw, ih); }
      araIcon(bx + bh * .55, yy, bh * .16, s2.k, ARA_C.sub);
      const fsS = fs * .9, full = araFit(s2.t, araF(fsS, 400), bw - bh * 1.6), low = typed.toLocaleLowerCase('tr');
      const pre = full.toLocaleLowerCase('tr').startsWith(low) ? full.slice(0, typed.length) : '', rest = full.slice(pre.length), col = s2.k === 'gecmis' ? '#c58af9' : ARA_C.txt;
      g.font = araF(fsS, 400); g.fillStyle = col; g.fillText(pre, tx, yy); const pw2 = g.measureText(pre).width; g.font = araF(fsS, pre ? 700 : 400); g.fillStyle = pre && s2.k !== 'gecmis' ? ARA_C.bold : col; g.fillText(rest, tx + pw2, yy); });
  }
  // nakaratta "bunu mu demek istediniz"
  if (chorus && !open && wide){ g.textBaseline = 'alphabetic'; g.font = araF(fs * .85, 400); g.fillStyle = ARA_C.sub; const a = 'Bunu mu demek istediniz: '; g.fillText(a, bx + fs * .3, by + bh + fs * 1.7); g.font = 'italic ' + araF(fs * .85, 700); g.fillStyle = ARA_C.acc; g.fillText(araFit(l.text, 'italic ' + araF(fs * .85, 700), bw - g.measureText(a).width), bx + fs * .3 + (g.font = araF(fs * .85, 400), g.measureText(a).width), by + bh + fs * 1.7); }
  g.restore();
  const vg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .35, VW / 2, VH / 2, Math.hypot(VW, VH) * .62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
}
