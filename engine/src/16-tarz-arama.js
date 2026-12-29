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
// sonuçlar: aranan satıra göre gerçekçi bir sonuç listesi (site, adres, başlık, açıklama) ve "Diğer sorular"
function araResults(done, ls, dj){
  if (done.res) return done.res;
  const art = M.artist || 'Sanatçı', ttl = M.title || 'Şarkı', slug = s => s.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 26);
  const prev = ls[dj - 1], next = ls[dj + 1], h = k => hash01(done.li * 13 + k);
  const sites = [['sarkisozleri', 'Şarkı Sözleri'], ['muzikdefteri', 'Müzik Defteri'], ['dizeler', 'Dizeler'], ['akorlar', 'Akorlar'], ['sozanlami', 'Söz Anlamı']];
  const pick = k => sites[Math.floor(h(k) * sites.length + k) % sites.length];
  const r = [];
  let s0 = pick(0); r.push({site: s0[1], url: s0[0] + '.com › ' + slug(art) + ' › ' + slug(ttl), title: art + ' - ' + ttl + ' Şarkı Sözleri', snip: [prev ? prev.text : '', done.text, next ? next.text : ''].filter(Boolean).join(' … ')});
  s0 = pick(1); r.push({site: s0[1], url: s0[0] + '.net › soz › ' + slug(done.text), title: '"' + done.text + '" sözü hangi şarkıda?', snip: '"' + done.text + '" dizesi ' + art + ' tarafından seslendirilen ' + ttl + ' şarkısında geçer.'});
  s0 = pick(2); r.push({site: s0[1], url: s0[0] + '.org › ' + slug(ttl) + ' › anlam', title: ttl + ' sözlerinin anlamı', snip: (dj + 1) + '. dize: ' + done.text + (next ? '. Ardından gelen dize: ' + next.text + '.' : '.')});
  s0 = pick(3); r.push({site: s0[1], url: s0[0] + '.com › ' + slug(art), title: art + ' - Tüm şarkıları ve sözleri', snip: 'En çok dinlenen şarkılar arasında ' + ttl + ' yer alıyor.'});
  done.res = {list: r, qs: [done.text + ' ne demek?', done.text + ' hangi şarkı?', art + ' kimdir?'], n: done.n, sec: done.sec};
  return done.res;
}
function drawArama(T, P, VW, VH, li){
  const ls = araLines(), wide = VW >= VH * 1.1, u = wide ? Math.min(VW, VH * 1.7) / 100 : VW / 100;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = ARA_C.bg; g.fillRect(0, 0, VW, VH);
  let i = -1; for (let k = 0; k < ls.length; k++) if (T >= ls[k].times[0] - .35) i = k;
  let dj = -1; for (let k = 0; k < ls.length; k++) if (T >= ls[k].tEnd + .25) dj = k;
  const l = ls[i], done = ls[dj], typing = l && T < l.tEnd + .25, chorus = l && l.ch;
  const fs = wide ? u * 2.15 : u * 3.9;
  // ana sayfa → sonuç sayfası geçişi (ilk aramada bir kez)
  const r0 = ls[0] ? ls[0].tEnd + .25 : 1e9, q = clamp((T - r0) / .55, 0, 1), m = q * q * (3 - 2 * q);
  const homeW = wide ? VW * .5 : VW * .88, resW = wide ? VW * .46 : VW * .9, bh = fs * (wide ? 2.6 : 2.5);
  const homeX = (VW - homeW) / 2, homeY = VH * .42, resX = wide ? VW * .075 + fs * 10.5 : VW * .05, resY = wide ? VH * .055 : VH * .07;
  const bw = homeW + (resW - homeW) * m, bx = homeX + (resX - homeX) * m, by = homeY + (resY - homeY) * m;
  // logo: şarkının adı; ana sayfada büyük ortada, sonuçta küçük solda
  { const lf = fs * (3.4 - 2.2 * m), lx = (VW / 2) * (1 - m) + (wide ? VW * .075 : VW * .05) * m, ly = (homeY - fs * 2.2) * (1 - m) + (resY + bh / 2) * m;
    g.font = araF(lf, 500); g.textBaseline = 'middle'; g.textAlign = m < .5 ? 'center' : 'left';
    const tt = araFit((S.aramaLogo || M.title || 'Arama'), araF(lf, 500), wide && m > .5 ? fs * 9.8 : homeW); const tw = g.measureText(tt).width, x0 = m < .5 ? lx - tw / 2 : lx;
    if (!wide && m > .5){} else { // arama motoru logosu gibi: harf harf mavi, kırmızı, sarı, mavi, yeşil, kırmızı
      const LC = ['#4285f4', '#ea4335', '#fbbc05', '#4285f4', '#34a853', '#ea4335']; g.textAlign = 'left'; let xx = x0, n = 0;
      for (const ch of tt){ if (ch !== ' '){ g.fillStyle = LC[n % LC.length]; n++; } g.fillText(ch, xx, ly); xx += g.measureText(ch).width; } } }
  // sonuç sayfası
  if (done){
    const res = araResults(done, ls, dj), lx = wide ? resX : VW * .05, colW = wide ? Math.min(VW * .5, fs * 34) : VW * .9, st = done.tEnd + .25, rq = clamp((T - st) / .35, 0, 1), re = 1 - Math.pow(1 - rq, 3);
    let yy = by + bh + fs * 1.9;
    // sekmeler
    g.globalAlpha = m; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; g.font = araF(fs * .78, 500);
    let tx = lx; ['Tümü', 'Görseller', 'Videolar', 'Haberler', 'Daha fazla'].forEach((tb, k) => { g.fillStyle = k ? ARA_C.sub : ARA_C.txt; g.fillText(tb, tx, yy); const tw = g.measureText(tb).width; if (!k){ g.fillStyle = ARA_C.acc; g.fillRect(tx, yy + fs * .55, tw, Math.max(2, fs * .12)); } tx += tw + fs * 1.6; });
    g.fillStyle = ARA_C.line; g.fillRect(0, yy + fs * .7, VW, 1); yy += fs * 2.1;
    // yükleniyor çizgisi
    const ld = clamp((T - st) / .5, 0, 1); if (ld < 1){ g.fillStyle = ARA_C.acc; g.fillRect(0, 0, VW * ld, Math.max(2, fs * .12)); }
    g.globalAlpha = re * m;
    g.fillStyle = ARA_C.sub; g.font = araF(fs * .66, 400); g.fillText('Yaklaşık ' + res.n.toLocaleString('tr-TR') + ' sonuç (' + res.sec + ' saniye)', lx, yy); yy += fs * 1.9;
    if (done.ch){ g.font = araF(fs * .9, 400); g.fillStyle = '#f28b82'; const a = 'Bunu mu demek istediniz: '; g.fillText(a, lx, yy); const aw = g.measureText(a).width; g.font = 'italic ' + araF(fs * .9, 700); g.fillStyle = ARA_C.acc; g.fillText(araFit(done.text, 'italic ' + araF(fs * .9, 700), colW - aw), lx + aw, yy); yy += fs * 2; }
    const one = (rr, k) => {
      if (yy > VH - fs) return; const a0 = clamp((T - st - k * .08) / .3, 0, 1); g.globalAlpha = a0 * m; const dy = (1 - a0) * fs * .6;
      g.fillStyle = '#303134'; g.beginPath(); g.arc(lx + fs * .6, yy - fs * .3 + dy, fs * .6, 0, 6.283); g.fill(); g.fillStyle = ARA_C.txt; g.font = araF(fs * .6, 700); g.textAlign = 'center'; g.fillText(rr.site[0], lx + fs * .6, yy - fs * .1 + dy); g.textAlign = 'left';
      g.fillStyle = ARA_C.txt; g.font = araF(fs * .72, 500); g.fillText(rr.site, lx + fs * 1.6, yy - fs * .45 + dy); g.fillStyle = ARA_C.url; g.font = araF(fs * .62, 400); g.fillText(araFit(rr.url, araF(fs * .62, 400), colW - fs * 2), lx + fs * 1.6, yy + fs * .25 + dy);
      yy += fs * 1.75; g.fillStyle = ARA_C.acc; g.font = araF(fs * 1.12, 400); const tt = araFit(rr.title, araF(fs * 1.12, 400), colW); g.fillText(tt, lx, yy + dy);
      yy += fs * 1.25; g.font = araF(fs * .78, 400);
      // açıklama: en fazla iki satır, aranan kelimeler kalın
      const words = rr.snip.split(' '), hit = new Set(done.words.map(w => w.toLocaleLowerCase('tr'))); let x0 = lx, rn = 0;
      for (const w of words){ const b = hit.has(w.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]/gu, '')); g.font = araF(fs * .78, b ? 700 : 400); g.fillStyle = b ? ARA_C.url : ARA_C.sub; const ww = g.measureText(w + ' ').width;
        if (x0 + ww > lx + colW){ if (++rn > 1){ g.fillText('…', x0, yy + dy); break; } x0 = lx; yy += fs * 1.15; } g.fillText(w, x0, yy + dy); x0 += ww; }
      yy += fs * 2.3;
    };
    one(res.list[0], 0);
    // diğer sorular
    if (yy < VH - fs * 6){ const a0 = clamp((T - st - .1) / .3, 0, 1); g.globalAlpha = a0 * m; g.fillStyle = ARA_C.txt; g.font = araF(fs * 1.02, 500); g.fillText('Diğer kullanıcılar şunları da sordu', lx, yy); yy += fs * .9;
      res.qs.forEach(qq => { g.fillStyle = ARA_C.line; g.fillRect(lx, yy, colW, 1); yy += fs * 1.75; g.fillStyle = ARA_C.txt; g.font = araF(fs * .85, 400); g.fillText(araFit(qq, araF(fs * .85, 400), colW - fs * 2), lx, yy - fs * .35);
        g.strokeStyle = ARA_C.sub; g.lineWidth = 1.5; g.beginPath(); g.moveTo(lx + colW - fs * .9, yy - fs * .75); g.lineTo(lx + colW - fs * .55, yy - fs * .4); g.lineTo(lx + colW - fs * .2, yy - fs * .75); g.stroke(); yy += fs * .35; });
      g.fillStyle = ARA_C.line; g.fillRect(lx, yy, colW, 1); yy += fs * 2.2; }
    res.list.slice(1).forEach((rr, k) => one(rr, k + 1));
    g.globalAlpha = 1;
  }
  // ana sayfada kutunun altında iki düğme
  if (m < 1 && !(typing && araTyped(l, T).length)){ g.globalAlpha = 1 - m; g.textAlign = 'center'; g.font = araF(fs * .8, 400); ['Şarkıda Ara', 'Şansıma Dizeler'].forEach((t, k) => { const w2 = g.measureText(t).width + fs * 2, cx = VW / 2 + (k ? 1 : -1) * (w2 / 2 + fs * .5), cy = homeY + bh + fs * 2.6;
      g.fillStyle = '#303134'; g.beginPath(); g.roundRect(cx - w2 / 2, cy - fs * 1.1, w2, fs * 2.2, fs * .35); g.fill(); g.fillStyle = ARA_C.txt; g.fillText(t, cx, cy); }); g.textAlign = 'left'; g.globalAlpha = 1; }
  // arama kutusu ve öneriler (sonuçların üstüne açılır)
  const typed = typing ? araTyped(l, T) : done ? done.text : '', open = typing && typed.length > 0, sugN = wide ? 5 : 4, ih = bh * .8, dropH = open ? ih * sugN + bh * .25 : 0;
  g.save(); g.shadowColor = chorus ? 'rgba(138,180,255,.5)' : 'rgba(0,0,0,.55)'; g.shadowBlur = bh * .5; g.fillStyle = open ? '#303134' : ARA_C.box; g.beginPath(); g.roundRect(bx, by, bw, bh + dropH, open ? [bh / 2, bh / 2, bh * .4, bh * .4] : bh / 2); g.fill(); g.restore();
  g.strokeStyle = chorus ? 'rgba(138,180,255,.6)' : '#5f6368'; g.lineWidth = 1; g.beginPath(); g.roundRect(bx, by, bw, bh + dropH, open ? [bh / 2, bh / 2, bh * .4, bh * .4] : bh / 2); g.stroke();
  araIcon(bx + bh * .55, by + bh / 2, bh * .2, 'ara', ARA_C.sub);
  g.font = araF(fs, 400); g.textAlign = 'left'; g.textBaseline = 'middle'; const tx = bx + bh * 1.05, maxT = bw - bh * 2.4;
  let shown = typed; while (shown.length > 1 && g.measureText(shown).width > maxT) shown = shown.slice(1); if (shown !== typed) shown = '…' + shown.slice(1);
  if (typed){ g.fillStyle = ARA_C.txt; g.fillText(shown, tx, by + bh / 2); }
  if ((typing || !done) && Math.floor(T * 2.4) % 2 === 0){ const cx = tx + g.measureText(shown).width + 2; g.fillStyle = ARA_C.txt; g.fillRect(cx, by + bh * .28, Math.max(1.5, fs * .06), bh * .44); }
  if (typed){ g.strokeStyle = ARA_C.sub; g.lineWidth = 1.6; const cx = bx + bw - bh * 1.25, cy = by + bh / 2, r = bh * .13; g.beginPath(); g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); g.moveTo(cx + r, cy - r); g.lineTo(cx - r, cy + r); g.stroke(); g.fillStyle = '#5f6368'; g.fillRect(bx + bw - bh * .95, by + bh * .25, 1, bh * .5); }
  g.fillStyle = ARA_C.acc; { const cx = bx + bw - bh * .5, cy = by + bh / 2, r = bh * .15; g.beginPath(); g.roundRect(cx - r * .45, cy - r, r * .9, r * 1.35, r * .45); g.fill(); g.strokeStyle = ARA_C.acc; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, r * .75, .3, Math.PI - .3); g.moveTo(cx, cy + r * .75); g.lineTo(cx, cy + r * 1.1); g.stroke(); }
  if (open){
    g.strokeStyle = '#5f6368'; g.lineWidth = 1; g.beginPath(); g.moveTo(bx + bh * .4, by + bh); g.lineTo(bx + bw - bh * .4, by + bh); g.stroke();
    const sug = [{t: l.text, k: 'ara'}]; for (let j = i + 1; j < ls.length && sug.length < sugN - 1; j++) if (!sug.some(s2 => s2.t === ls[j].text)) sug.push({t: ls[j].text, k: 'ara'});
    for (let j = i - 1; j >= 0 && sug.length < sugN; j--) if (!sug.some(s2 => s2.t === ls[j].text)) sug.push({t: ls[j].text, k: 'gecmis'});
    sug.forEach((s2, j) => { const yy = by + bh + bh * .12 + ih * (j + .5);
      if (j === 0){ g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(bx, yy - ih / 2, bw, ih); }
      araIcon(bx + bh * .55, yy, bh * .16, s2.k, ARA_C.sub);
      const fsS = fs * .92, full = araFit(s2.t.toLocaleLowerCase('tr'), araF(fsS, 400), bw - bh * 1.8), low = typed.toLocaleLowerCase('tr');
      const pre = full.startsWith(low) ? full.slice(0, typed.length) : '', rest = full.slice(pre.length), col = s2.k === 'gecmis' ? '#c58af9' : ARA_C.txt;
      g.font = araF(fsS, 400); g.fillStyle = col; g.fillText(pre, tx, yy); const pw2 = g.measureText(pre).width; g.font = araF(fsS, pre ? 700 : 400); g.fillStyle = pre && s2.k !== 'gecmis' ? ARA_C.bold : col; g.fillText(rest, tx + pw2, yy);
      if (s2.k === 'gecmis'){ g.font = araF(fs * .7, 400); g.fillStyle = ARA_C.sub; g.textAlign = 'right'; g.fillText('Kaldır', bx + bw - bh * .5, yy); g.textAlign = 'left'; } });
  }
  g.restore();
}
