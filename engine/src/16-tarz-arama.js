/* ---------- Arama ----------
   Şarkı bir tarayıcıda gezinti olarak akar; tarayıcı penceresi 3D bir düzlemdir, kamera eğik açılarla hareket eder.
   Sözler sırayla iki şekilde gelir:
   · Arama satırı: kelimeler arama kutusuna (ilk satırda ana sayfadaki kutuya, sonra adres çubuğuna) yazılır, öneriler açılır,
     satır bitince sonuç sayfası yüklenir.
   · Sayfa satırı: imleç sonuçlardan bir sonraki satırın başlığına gider ve tıklar; o satırın sayfası açılır. Sayfada satır büyük
     başlıktır, kelimeler söylendikçe işaretlenir; sayfa okunur gibi aşağı kayar.
   Nakaratta "Bunu mu demek istediniz" çıkar ve vurgu rengi değişir. Logo yazısı ayarlanabilir (S.aramaLogo). */
const ARA = {key: '', lines: null, cv: null, three: null, cam: null, lastT: null};
const ARA_C = {bg: '#202124', chrome: '#35363a', box: '#303134', line: '#3c4043', txt: '#e8eaed', sub: '#9aa0a6', acc: '#8ab4ff', bold: '#ffffff', url: '#bdc1c6', vis: '#c58af9'};
const ARA_LOGO = ['#4285f4', '#ea4335', '#fbbc05', '#4285f4', '#34a853', '#ea4335'];
const araF = (s, w) => (w || 400) + ' ' + s.toFixed(1) + 'px "Inter", "Segoe UI", system-ui, sans-serif';
const araSlug = s => s.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 28);
const araName = () => S.aramaLogo || 'Coocle';
function araLines(){
  const key = (M.key || '') + ':' + lineWords.length; if (ARA.lines && ARA.key === key) return ARA.lines;
  const ls = []; lineWords.forEach((lw, li) => { if (!lw || !lw.length) return; const words = lw.map(w => (w.raw || '').trim()), times = lw.map(w => w.t - EARLY), last = times.length - 1;
    ls.push({li, words, times, t0: times[0], tEnd: times[last] + .45, ch: isChorusLi(li), text: words.join(' ')}); });
  // çiftler: arama satırı (çift sıra) + sayfa satırı (tek sıra)
  ls.forEach((l, i) => { l.kind = i % 2 ? 'sayfa' : 'arama'; l.n = Math.round(1000 + hash01(l.li * 7) * 9e6); l.sec = (.2 + hash01(l.li * 3) * .6).toFixed(2).replace('.', ','); });
  ls.forEach((l, i) => { if (l.kind !== 'arama') return; const p = ls[i + 1]; l.res = l.tEnd + .1; l.click = p ? Math.max(l.tEnd + .6, p.t0 - .4) : 1e9; if (p) p.open = l.click + .15; });
  ARA.lines = ls; ARA.key = key; return ls;
}
function araTyped(l, T){
  let s = '';
  l.words.forEach((w, k) => { const t = l.times[k], nt = l.times[k + 1] != null ? l.times[k + 1] : t + .5, d = clamp(nt - t, .12, .6) * .8;
    if (T < t) return; const n = Math.min(w.length, Math.ceil((T - t) / d * w.length)); s += (k ? ' ' : '') + w.slice(0, n); });
  return s;
}
function araFit(c, text, font, maxW){ c.font = font; if (c.measureText(text).width <= maxW) return text; let s = text; while (s.length > 1 && c.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…'; }
function araIcon(c, x, y, r, kind, col){
  c.strokeStyle = col; c.lineWidth = Math.max(1.5, r * .22); c.lineCap = 'round'; c.beginPath();
  if (kind === 'ara'){ c.arc(x - r * .15, y - r * .15, r * .62, 0, 6.283); c.moveTo(x + r * .3, y + r * .3); c.lineTo(x + r * .8, y + r * .8); }
  else if (kind === 'gecmis'){ c.arc(x, y, r * .78, 0, 6.283); c.moveTo(x, y - r * .42); c.lineTo(x, y); c.lineTo(x + r * .32, y + r * .22); }
  else if (kind === 'geri'){ c.moveTo(x + r * .6, y); c.lineTo(x - r * .6, y); c.moveTo(x - r * .1, y - r * .5); c.lineTo(x - r * .6, y); c.lineTo(x - r * .1, y + r * .5); }
  else if (kind === 'ileri'){ c.moveTo(x - r * .6, y); c.lineTo(x + r * .6, y); c.moveTo(x + r * .1, y - r * .5); c.lineTo(x + r * .6, y); c.lineTo(x + r * .1, y + r * .5); }
  else if (kind === 'yenile'){ c.arc(x, y, r * .55, -.4, 4.6); c.moveTo(x + r * .55, y - r * .55); c.lineTo(x + r * .5, y - .1 * r); c.lineTo(x + r * .1, y - r * .2); }
  else if (kind === 'kilit'){ c.rect(x - r * .4, y - r * .05, r * .8, r * .6); c.moveTo(x - r * .25, y - r * .05); c.arc(x, y - r * .2, r * .25, Math.PI, 0); }
  c.stroke();
}
function araLogo(c, text, x, y, size, align){
  c.font = araF(size, 500); c.textBaseline = 'middle'; let tw = 0; for (const ch of text) tw += c.measureText(ch).width;
  let xx = align === 'center' ? x - tw / 2 : x, n = 0; c.textAlign = 'left';
  for (const ch of text){ if (ch !== ' '){ c.fillStyle = ARA_LOGO[n % ARA_LOGO.length]; n++; } c.fillText(ch, xx, y); xx += c.measureText(ch).width; }
  return tw;
}
// sonuç listesi (ilk sonuç: bir sonraki satırın sayfası; imleç ona tıklar)
function araResults(l, ls, i){
  if (l.rs) return l.rs;
  const art = M.artist || 'Sanatçı', ttl = M.title || 'Şarkı', nx = ls[i + 1], pv = ls[i - 1], h = k => hash01(l.li * 13 + k);
  const sites = [['sozlerim', 'Sözlerim'], ['muzikdefteri', 'Müzik Defteri'], ['dizeler', 'Dizeler'], ['akorlar', 'Akorlar'], ['sozanlami', 'Söz Anlamı']];
  const pick = k => sites[(Math.floor(h(k) * 5) + k) % 5], r = [];
  let s0 = pick(0); if (nx) r.push({site: s0[1], url: s0[0] + '.com › ' + araSlug(art) + ' › ' + araSlug(nx.text), title: nx.text, snip: l.text + ' … ' + nx.text + (ls[i + 2] ? ' … ' + ls[i + 2].text : ''), go: 1});
  s0 = pick(1); r.push({site: s0[1], url: s0[0] + '.net › soz › ' + araSlug(l.text), title: '"' + l.text + '" sözü hangi şarkıda?', snip: '"' + l.text + '" dizesi ' + art + ' tarafından seslendirilen ' + ttl + ' şarkısında geçer.'});
  s0 = pick(2); r.push({site: s0[1], url: s0[0] + '.org › ' + araSlug(ttl) + ' › anlam', title: ttl + ' sözlerinin anlamı', snip: (pv ? pv.text + ' … ' : '') + l.text + '.'});
  s0 = pick(3); r.push({site: s0[1], url: s0[0] + '.com › ' + araSlug(art), title: art + ' - Tüm şarkıları ve sözleri', snip: 'En çok dinlenen şarkılar arasında ' + ttl + ' yer alıyor.'});
  l.rs = {list: r, qs: [l.text + ' ne demek?', l.text + ' hangi şarkı?', art + ' kimdir?']}; return l.rs;
}
/* ---------- tarayıcı arayüzü (2D tuval; 3D düzleme doku olur) ---------- */
function araUI(c, W, H, T, st){
  const p = W < H, s = p ? W / 900 : W / 1600, f = v => v * s;
  c.save(); c.fillStyle = ARA_C.bg; c.fillRect(0, 0, W, H);
  const tabH = f(46), barH = f(56), top = tabH + barH;
  c.save(); c.beginPath(); c.rect(0, top, W, H - top); c.clip(); c.translate(0, top - f(st.scroll));
  if (st.page === 'ana') araHome(c, W, H - top, f, st, T);
  else if (st.page === 'sonuc') araSerp(c, W, H - top, f, st, T, p);
  else araSite(c, W, H - top, f, st, T, p);
  c.restore();
  if (st.load > 0 && st.load < 1){ c.fillStyle = ARA_C.acc; c.fillRect(0, top - f(3), W * st.load, f(3)); }
  // sekme çubuğu
  c.fillStyle = '#1a1b1e'; c.fillRect(0, 0, W, tabH);
  const tw = Math.min(W * .4, f(320)); c.fillStyle = ARA_C.chrome; c.beginPath(); c.roundRect(f(12), f(8), tw, tabH - f(8), [f(10), f(10), 0, 0]); c.fill();
  c.fillStyle = st.page === 'site' ? '#34a853' : '#4285f4'; c.beginPath(); c.arc(f(32), tabH / 2 + f(4), f(7), 0, 6.283); c.fill();
  c.fillStyle = ARA_C.txt; c.font = araF(f(15), 500); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(araFit(c, st.tabTitle, araF(f(15), 500), tw - f(60)), f(48), tabH / 2 + f(4));
  c.strokeStyle = ARA_C.sub; c.lineWidth = f(1.6); c.beginPath(); c.moveTo(f(12) + tw - f(24), tabH / 2); c.lineTo(f(12) + tw - f(16), tabH / 2 + f(8)); c.moveTo(f(12) + tw - f(16), tabH / 2); c.lineTo(f(12) + tw - f(24), tabH / 2 + f(8)); c.stroke();
  // adres çubuğu
  c.fillStyle = ARA_C.chrome; c.fillRect(0, tabH, W, barH);
  ['geri', 'ileri', 'yenile'].forEach((k, j) => araIcon(c, f(28 + j * 40), tabH + barH / 2, f(11), k, j === 1 ? '#6f7377' : ARA_C.txt));
  const ox = f(140), ow = W - ox - f(70), oy = tabH + f(9), oh = barH - f(18), omFocus = st.omni != null, dd = omFocus && st.sug && st.sug.length ? st.sug.length * f(44) + f(10) : 0;
  c.fillStyle = '#202124'; c.beginPath(); c.roundRect(ox, oy, ow, oh + dd, omFocus && dd ? [oh / 2, oh / 2, f(12), f(12)] : oh / 2); c.fill();
  if (omFocus){ c.strokeStyle = ARA_C.acc; c.lineWidth = f(2); c.stroke(); }
  c.font = araF(f(16), 400); c.textBaseline = 'middle';
  if (omFocus){ araIcon(c, ox + f(22), oy + oh / 2, f(8), 'ara', ARA_C.sub); c.fillStyle = ARA_C.txt; const tt = st.omni; let sh = tt; while (sh.length > 1 && c.measureText(sh).width > ow - f(80)) sh = sh.slice(1); c.fillText(sh, ox + f(44), oy + oh / 2);
    if (Math.floor(T * 2.4) % 2 === 0) c.fillRect(ox + f(46) + c.measureText(sh).width, oy + oh * .25, f(1.6), oh * .5);
    (st.sug || []).forEach((sg, j) => { const yy = oy + oh + f(5) + f(44) * (j + .5); if (!j){ c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(ox, yy - f(22), ow, f(44)); }
      araIcon(c, ox + f(22), yy, f(8), sg.k, ARA_C.sub); const low = tt.toLocaleLowerCase('tr'), full = araFit(c, sg.t.toLocaleLowerCase('tr'), araF(f(16), 400), ow - f(90)), pre = full.startsWith(low) ? full.slice(0, tt.length) : '';
      c.font = araF(f(16), 400); c.fillStyle = sg.k === 'gecmis' ? ARA_C.vis : ARA_C.txt; c.fillText(pre, ox + f(44), yy); const pw = c.measureText(pre).width; c.font = araF(f(16), pre ? 700 : 400); c.fillText(full.slice(pre.length), ox + f(44) + pw, yy);
      c.font = araF(f(13), 400); c.fillStyle = ARA_C.sub; c.textAlign = 'right'; c.fillText(sg.k === 'gecmis' ? 'Kaldır' : '', ox + ow - f(18), yy); c.textAlign = 'left'; }); }
  else { araIcon(c, ox + f(22), oy + oh / 2, f(8), 'kilit', ARA_C.sub); c.fillStyle = ARA_C.txt; const u = st.url, dot = u.indexOf('/'); c.fillText(dot > 0 ? u.slice(0, dot) : u, ox + f(44), oy + oh / 2);
    if (dot > 0){ const w0 = c.measureText(u.slice(0, dot)).width; c.fillStyle = ARA_C.sub; c.fillText(araFit(c, u.slice(dot), araF(f(16), 400), ow - f(100) - w0), ox + f(44) + w0, oy + oh / 2); } }
  c.fillStyle = '#8ab4ff'; c.beginPath(); c.arc(W - f(34), tabH + barH / 2, f(13), 0, 6.283); c.fill(); c.fillStyle = '#202124'; c.font = araF(f(13), 700); c.textAlign = 'center'; c.fillText('K', W - f(34), tabH + barH / 2 + f(1)); c.textAlign = 'left';
  // imleç
  if (st.cur){ const [cx, cy] = st.cur; c.save(); c.translate(cx, cy);
    if (st.clickA > 0){ c.strokeStyle = 'rgba(138,180,255,' + (st.clickA * .8).toFixed(2) + ')'; c.lineWidth = f(2.5); c.beginPath(); c.arc(0, 0, f(10) + (1 - st.clickA) * f(26), 0, 6.283); c.stroke(); }
    c.scale(f(1.15), f(1.15)); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.4; c.beginPath();
    if (st.hand){ c.moveTo(0, 0); c.lineTo(0, 15); c.lineTo(-4, 11); c.lineTo(-7, 13); c.lineTo(-3, 5); c.lineTo(-3, 18); c.lineTo(9, 18); c.lineTo(11, 9); c.lineTo(3, 6); c.lineTo(3, 0); }
    else { c.moveTo(0, 0); c.lineTo(0, 19); c.lineTo(4.5, 14.5); c.lineTo(8, 22); c.lineTo(11, 20.5); c.lineTo(7.5, 13.5); c.lineTo(13.5, 13.5); }
    c.closePath(); c.fill(); c.stroke(); c.restore(); }
  c.restore();
}
function araHome(c, W, H, f, st, T){
  const bw = Math.min(W * .62, f(640)), bh = f(52), bx = (W - bw) / 2, by = H * .4;
  araLogo(c, araName(), W / 2, by - f(80), f(84), 'center');
  const dd = st.sug && st.sug.length ? st.sug.length * f(44) + f(10) : 0;
  c.fillStyle = ARA_C.box; c.beginPath(); c.roundRect(bx, by, bw, bh + dd, dd ? [bh / 2, bh / 2, f(14), f(14)] : bh / 2); c.fill(); c.strokeStyle = '#5f6368'; c.lineWidth = f(1); c.stroke();
  araIcon(c, bx + f(26), by + bh / 2, f(9), 'ara', ARA_C.sub); c.font = araF(f(18), 400); c.textBaseline = 'middle'; c.fillStyle = ARA_C.txt; c.textAlign = 'left';
  const tt = st.homeTyped || ''; c.fillText(tt, bx + f(52), by + bh / 2); if (Math.floor(T * 2.4) % 2 === 0) c.fillRect(bx + f(54) + c.measureText(tt).width, by + bh * .28, f(1.6), bh * .44);
  (st.sug || []).forEach((sg, j) => { const yy = by + bh + f(5) + f(44) * (j + .5); araIcon(c, bx + f(26), yy, f(8), sg.k, ARA_C.sub); const low = tt.toLocaleLowerCase('tr'), full = araFit(c, sg.t.toLocaleLowerCase('tr'), araF(f(17), 400), bw - f(80)), pre = full.startsWith(low) ? full.slice(0, tt.length) : '';
    c.font = araF(f(17), 400); c.fillStyle = sg.k === 'gecmis' ? ARA_C.vis : ARA_C.txt; c.fillText(pre, bx + f(52), yy); const pw = c.measureText(pre).width; c.font = araF(f(17), pre ? 700 : 400); c.fillText(full.slice(pre.length), bx + f(52) + pw, yy); });
  if (!dd){ c.font = araF(f(15), 400); c.textAlign = 'center'; ['Şarkıda Ara', 'Şansıma Dizeler'].forEach((t, k) => { const w2 = c.measureText(t).width + f(34), cx = W / 2 + (k ? 1 : -1) * (w2 / 2 + f(8)), cy = by + bh + f(52);
    c.fillStyle = '#303134'; c.beginPath(); c.roundRect(cx - w2 / 2, cy - f(18), w2, f(36), f(6)); c.fill(); c.fillStyle = ARA_C.txt; c.fillText(t, cx, cy); }); c.textAlign = 'left'; }
}
function araSerp(c, W, H, f, st, T, p){
  const l = st.l, rs = st.rs, lx = p ? f(28) : f(180), colW = p ? W - f(56) : Math.min(W * .48, f(680));
  araLogo(c, araName(), p ? W / 2 : f(30), f(46), f(30), p ? 'center' : 'left');
  const bx = p ? f(20) : lx, by = p ? f(78) : f(24), bw = p ? W - f(40) : f(620), bh = f(46);
  c.fillStyle = ARA_C.box; c.beginPath(); c.roundRect(bx, by, bw, bh, bh / 2); c.fill(); c.strokeStyle = '#5f6368'; c.lineWidth = f(1); c.stroke();
  c.font = araF(f(16), 400); c.fillStyle = ARA_C.txt; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(araFit(c, l.text, araF(f(16), 400), bw - f(90)), bx + f(22), by + bh / 2); araIcon(c, bx + bw - f(28), by + bh / 2, f(9), 'ara', ARA_C.acc);
  let yy = by + bh + f(42); c.textBaseline = 'alphabetic'; c.font = araF(f(14), 500);
  let tx = lx; ['Tümü', 'Görseller', 'Videolar', 'Haberler', 'Daha fazla'].forEach((tb, k) => { c.fillStyle = k ? ARA_C.sub : ARA_C.txt; c.fillText(tb, tx, yy); const tw = c.measureText(tb).width; if (!k){ c.fillStyle = ARA_C.acc; c.fillRect(tx, yy + f(11), tw, f(3)); } tx += tw + f(26); });
  c.fillStyle = ARA_C.line; c.fillRect(0, yy + f(14), W, 1); yy += f(48);
  c.globalAlpha = st.resA;
  c.fillStyle = ARA_C.sub; c.font = araF(f(13), 400); c.fillText('Yaklaşık ' + l.n.toLocaleString('tr-TR') + ' sonuç (' + l.sec + ' saniye)', lx, yy); yy += f(36);
  if (l.ch){ c.font = araF(f(17), 400); c.fillStyle = '#f28b82'; const a = 'Bunu mu demek istediniz: '; c.fillText(a, lx, yy); const aw = c.measureText(a).width; c.font = 'italic ' + araF(f(17), 700); c.fillStyle = ARA_C.acc; c.fillText(araFit(c, l.text, 'italic ' + araF(f(17), 700), colW - aw), lx + aw, yy); yy += f(40); }
  rs.list.forEach((r, k) => {
    if (k === 1 && !p){ c.fillStyle = ARA_C.txt; c.font = araF(f(20), 500); c.fillText('Diğer kullanıcılar şunları da sordu', lx, yy); yy += f(16);
      rs.qs.forEach(q => { c.fillStyle = ARA_C.line; c.fillRect(lx, yy, colW, 1); yy += f(36); c.fillStyle = ARA_C.txt; c.font = araF(f(16), 400); c.fillText(araFit(c, q, araF(f(16), 400), colW - f(40)), lx, yy - f(8));
        c.strokeStyle = ARA_C.sub; c.lineWidth = f(1.6); c.beginPath(); c.moveTo(lx + colW - f(18), yy - f(18)); c.lineTo(lx + colW - f(11), yy - f(11)); c.lineTo(lx + colW - f(4), yy - f(18)); c.stroke(); yy += f(6); });
      c.fillStyle = ARA_C.line; c.fillRect(lx, yy, colW, 1); yy += f(42); }
    c.fillStyle = '#303134'; c.beginPath(); c.arc(lx + f(13), yy - f(6), f(13), 0, 6.283); c.fill(); c.fillStyle = ARA_C.txt; c.font = araF(f(12), 700); c.textAlign = 'center'; c.fillText(r.site[0], lx + f(13), yy - f(2)); c.textAlign = 'left';
    c.font = araF(f(14), 500); c.fillText(r.site, lx + f(34), yy - f(10)); c.fillStyle = ARA_C.url; c.font = araF(f(12), 400); c.fillText(araFit(c, r.url, araF(f(12), 400), colW - f(40)), lx + f(34), yy + f(6));
    yy += f(34); const tf = araF(f(21), 400), tt = araFit(c, r.title, tf, colW); c.font = tf; c.fillStyle = r.go && st.clicked ? ARA_C.vis : ARA_C.acc; c.fillText(tt, lx, yy);
    if (r.go){ const tw = c.measureText(tt).width; st.hit = [lx + Math.min(tw * .5, f(200)), yy - f(7)]; if (st.hover) c.fillRect(lx, yy + f(4), tw, f(1.5)); }
    yy += f(24); c.font = araF(f(14), 400);
    const words = r.snip.split(' '), hit = new Set(l.words.map(w => w.toLocaleLowerCase('tr'))); let x0 = lx, rn = 0;
    for (const w of words){ const b = hit.has(w.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]/gu, '')); c.font = araF(f(14), b ? 700 : 400); c.fillStyle = b ? ARA_C.url : ARA_C.sub; const ww = c.measureText(w + ' ').width;
      if (x0 + ww > lx + colW){ if (++rn > 1){ c.fillText('…', x0, yy); break; } x0 = lx; yy += f(21); } c.fillText(w, x0, yy); x0 += ww; }
    yy += f(46);
  });
  // sağda bilgi kartı (yatayda)
  if (!p){ const kx = lx + colW + f(70), kw = W - kx - f(60); if (kw > f(260)){ let ky = f(130); c.strokeStyle = ARA_C.line; c.lineWidth = 1; c.beginPath(); c.roundRect(kx, ky, kw, f(330), f(12)); c.stroke();
    const im = filmImage(); if (im){ c.save(); c.beginPath(); c.roundRect(kx + f(1), ky + f(1), kw - f(2), f(150), [f(12), f(12), 0, 0]); c.clip(); modCrop(c, im, kx, ky, kw, f(150), 1, .5, .4); c.restore(); }
    else { const gr = c.createLinearGradient(kx, ky, kx + kw, ky + f(150)); gr.addColorStop(0, '#3b2f6b'); gr.addColorStop(1, '#6b2f4f'); c.fillStyle = gr; c.beginPath(); c.roundRect(kx, ky, kw, f(150), [f(12), f(12), 0, 0]); c.fill(); }
    ky += f(190); c.fillStyle = ARA_C.txt; c.font = araF(f(26), 500); c.fillText(araFit(c, M.title || 'Şarkı', araF(f(26), 500), kw - f(40)), kx + f(20), ky); ky += f(28); c.fillStyle = ARA_C.sub; c.font = araF(f(15), 400); c.fillText('Şarkı · ' + (M.artist || ''), kx + f(20), ky);
    ky += f(40); c.fillStyle = ARA_C.txt; c.font = araF(f(14), 400); c.fillText(araFit(c, '“' + l.text + '”', araF(f(14), 400), kw - f(40)), kx + f(20), ky); ky += f(34); c.fillStyle = ARA_C.acc; c.fillText('Sözlerin tamamını göster', kx + f(20), ky); } }
  c.globalAlpha = 1;
}
function araSite(c, W, H, f, st, T, p){
  const l = st.l, col = l.ch ? '#ffcf5a' : '#8ab4ff', mx = p ? f(28) : Math.max(f(60), (W - f(1100)) / 2), cw = p ? W - f(56) : Math.min(f(1100), W - f(120));
  c.fillStyle = '#17181b'; c.fillRect(0, 0, W, f(70)); c.fillStyle = col; c.font = araF(f(24), 800); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(st.dom.split('.')[0], mx, f(35));
  if (!p){ c.font = araF(f(15), 500); c.fillStyle = ARA_C.sub; let x = mx + f(220); ['Şarkılar', 'Sanatçılar', 'Albümler', 'Listeler'].forEach(t => { c.fillText(t, x, f(35)); x += c.measureText(t).width + f(30); }); }
  let yy = f(120); c.textBaseline = 'alphabetic'; c.font = araF(f(13), 400); c.fillStyle = ARA_C.sub; c.fillText('Ana sayfa  ›  ' + (M.artist || 'Sanatçı') + '  ›  ' + (M.title || 'Şarkı'), mx, yy);
  const imW = p ? 0 : f(300), tw = cw - imW - (p ? 0 : f(50));
  yy += f(70); let fsH = f(p ? 56 : 62); c.font = araF(fsH, 800); while (c.measureText(l.text).width > tw * 1.9 && fsH > f(30)){ fsH *= .92; c.font = araF(fsH, 800); }
  const sp = c.measureText(' ').width; let x = mx, row = 0; const rowH = fsH * 1.18; st.wordAt = null;
  l.words.forEach((w, k) => { c.font = araF(fsH, 800); const ww = c.measureText(w).width; if (x > mx && x + ww > mx + tw){ x = mx; row++; }
    const on = T >= l.times[k], a = clamp((T - l.times[k]) / .2, 0, 1), y = yy + row * rowH;
    if (on){ c.fillStyle = col; c.globalAlpha = .22 * a; c.fillRect(x - f(4), y - fsH * .82, (ww + f(8)) * a, fsH * 1.02); c.globalAlpha = 1; }
    c.fillStyle = on ? '#ffffff' : 'rgba(232,234,237,.35)'; c.fillText(w, x, y); if (k === Math.max(0, st.k0)) st.wordAt = [x + ww * .5, y - fsH * .35];
    x += ww + sp; });
  yy += row * rowH + f(40);
  c.font = araF(f(15), 500); c.fillStyle = ARA_C.sub; c.fillText((M.artist || 'Sanatçı') + ' · ' + (M.title || 'Şarkı') + ' · ' + (st.idx + 1) + '. dize', mx, yy);
  if (!p){ const ix = mx + cw - imW, iy = f(150), ih = imW * 1.1, im = filmImage(); c.save(); c.beginPath(); c.roundRect(ix, iy, imW, ih, f(14)); c.clip();
    if (im) modCrop(c, im, ix, iy, imW, ih, 1, .5, .4); else { const gr = c.createLinearGradient(ix, iy, ix + imW, iy + ih); gr.addColorStop(0, '#2d3a6b'); gr.addColorStop(1, '#6b2d58'); c.fillStyle = gr; c.fillRect(ix, iy, imW, ih); c.fillStyle = 'rgba(255,255,255,.85)'; c.font = araF(f(90), 300); c.textAlign = 'center'; c.fillText('♪', ix + imW / 2, iy + ih / 2 + f(30)); c.textAlign = 'left'; }
    c.restore(); }
  yy += f(50); c.fillStyle = col; c.fillRect(mx, yy - f(24), f(4), f(130)); const ctx2 = [st.ls[st.idx - 1], l, st.ls[st.idx + 1], st.ls[st.idx + 2]].filter(Boolean);
  ctx2.forEach(ln => { const me = ln === l; c.font = araF(f(me ? 22 : 20), me ? 600 : 400); c.fillStyle = me ? ARA_C.txt : ARA_C.sub; c.fillText(araFit(c, ln.text, c.font, tw - f(30)), mx + f(26), yy); yy += f(34); });
  yy += f(40); c.fillStyle = ARA_C.txt; c.font = araF(f(22), 600); c.fillText('Bu şarkıdan diğer dizeler', mx, yy); yy += f(20);
  st.ls.forEach((ln, j) => { if (j === st.idx || yy > H + f(st.scroll) + f(200)) return; yy += f(38); c.fillStyle = j < st.idx ? ARA_C.vis : ARA_C.acc; c.font = araF(f(18), 400); const tt = araFit(c, ln.text, c.font, tw); c.fillText(tt, mx, yy); c.fillRect(mx, yy + f(5), c.measureText(tt).width, f(1)); });
}
// sayfa durumu: sayfa satırı için kaydırma, başlık, imleç
function araSiteState(l, ls, idx, T, s, W){
  const dom = ['sozlerim.com', 'muzikdefteri.net', 'dizeler.org', 'akorlar.com'][Math.floor(hash01(l.li * 5) * 4)];
  let k0 = -1; l.words.forEach((w, k) => { if (T >= l.times[k]) k0 = k; });
  const age = T - (l.open != null ? l.open : l.t0), scroll = clamp(age - 1.4, 0, 30) * 26;
  return {page: 'site', l, idx, k0, dom, url: dom + '/' + araSlug(M.artist || 'sanatci') + '/' + araSlug(l.text), tabTitle: l.text + ' | ' + dom.split('.')[0], load: clamp(age / .45, 0, 1), scroll: Math.min(scroll, 380), ls,
    cur: [W * .72 + Math.sin(T * .7) * 40 * s, 560 * s + Math.cos(T * .5) * 30 * s], hand: false};
}
/* ---------- 3D: arayüz tuvali eğik bir düzlem ---------- */
function araThree(W, H){
  if (ARA.three === false) return false;
  if (ARA.three && ARA.three.W === W && ARA.three.H === H) return ARA.three;
  try {
    if (!window.THREE) throw 0;
    const r = ARA.three && ARA.three.r ? ARA.three.r : new THREE.WebGLRenderer({antialias: true, alpha: false, preserveDrawingBuffer: true}); r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene(); sc.background = new THREE.Color('#0a0b0e'); sc.fog = new THREE.Fog('#0a0b0e', 18, 46);
    const cam = new THREE.PerspectiveCamera(38, 16 / 9, .1, 200);
    const tex = new THREE.CanvasTexture(ARA.cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = r.capabilities.getMaxAnisotropy(); tex.minFilter = THREE.LinearMipmapLinearFilter;
    const pw = 16, ph = pw * H / W, plane = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({map: tex})); sc.add(plane);
    const mk = (stops, add) => { const cv2 = document.createElement('canvas'); cv2.width = cv2.height = 128; const x2 = cv2.getContext('2d'), gr = x2.createRadialGradient(64, 64, 6, 64, 64, 64); stops.forEach(([o, col]) => gr.addColorStop(o, col)); x2.fillStyle = gr; x2.fillRect(0, 0, 128, 128);
      return new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv2), transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending}); };
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(pw * 1.35, ph * 1.35), mk([[0, 'rgba(0,0,0,.85)'], [1, 'rgba(0,0,0,0)']])); shadow.position.set(.6, -.8, -1.6); sc.add(shadow);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(pw * 2.2, ph * 2.2), mk([[0, 'rgba(110,140,255,.35)'], [1, 'rgba(110,140,255,0)']], true)); halo.position.z = -4; sc.add(halo);
    const grid = new THREE.GridHelper(140, 70, 0x1c2030, 0x141722); grid.position.y = -ph / 2 - 3; sc.add(grid);
    ARA.three = {r, sc, cam, tex, plane, pw, ph, W, H, halo}; return ARA.three;
  } catch (e){ ARA.three = false; return false; }
}
function drawArama(T, P, VW, VH, li){
  const ls = araLines(), port = VW < VH, W = port ? 900 : 1600, H = port ? 1600 : 1000;
  if (!ARA.cv || ARA.cv.width !== W || ARA.cv.height !== H){ ARA.cv = document.createElement('canvas'); ARA.cv.width = W; ARA.cv.height = H; if (ARA.three) ARA.three = {r: ARA.three.r}; }
  const c = ARA.cv.getContext('2d'), s = port ? W / 900 : W / 1600, top = (46 + 56) * s;
  let i = -1; for (let k = 0; k < ls.length; k++) if (T >= ls[k].t0 - .35) i = k;
  const st = {page: 'ana', scroll: 0, load: 0, url: araName().toLocaleLowerCase('tr') + '.com', tabTitle: araName(), omni: null, sug: null, cur: null, clickA: 0, hand: false, ls};
  const sugFor = (l, j) => { const out = [{t: l.text, k: 'ara'}]; for (let q = j + 2; q < ls.length && out.length < 4; q += 2) if (!out.some(o => o.t === ls[q].text)) out.push({t: ls[q].text, k: 'ara'});
    for (let q = j - 2; q >= 0 && out.length < 5; q -= 2) if (!out.some(o => o.t === ls[q].text)) out.push({t: ls[q].text, k: 'gecmis'}); return out; };
  let sj = -1; for (let k = 0; k <= i; k++) if (ls[k].kind === 'arama') sj = k;
  const S1 = ls[sj], P1 = ls[sj + 1];
  let focus = [W / 2, top + (H - top) * .4], mode = 'ana';
  if (S1){
    const typed = araTyped(S1, T), prevP = ls[sj - 1];
    if (T < S1.tEnd){
      if (!prevP){ st.homeTyped = typed; st.sug = typed ? sugFor(S1, sj) : null; mode = 'yaz'; }
      else { Object.assign(st, araSiteState(prevP, ls, sj - 1, T, s, W)); st.cur = null; st.omni = typed; st.sug = typed ? sugFor(S1, sj) : null; focus = [W * .36, (46 + 28) * s + 150 * s]; mode = 'yaz'; }
    } else if (!P1 || T < P1.open){
      st.page = 'sonuc'; st.l = S1; st.rs = araResults(S1, ls, sj); st.resA = clamp((T - S1.res) / .3, 0, 1); st.load = clamp((T - S1.tEnd) / .45, 0, 1);
      st.url = araName().toLocaleLowerCase('tr') + '.com/search?q=' + araSlug(S1.text).replace(/-/g, '+'); st.tabTitle = S1.text + ' - ' + araName(); mode = 'sonuc';
      st.clicked = P1 && T >= S1.click; if (st.clicked) st.clickA = clamp(1 - (T - S1.click) / .35, 0, 1);
      // ilk çizimde başlığın yerini öğren, sonra imleci oraya götür
      araUI(c, W, H, T, st); const hit = st.hit ? [st.hit[0], st.hit[1] + top] : [W * .3, H * .4];
      const from = [W * .8, H * .8], mv = P1 ? clamp((T - (S1.click - .6)) / .55, 0, 1) : 0, e = mv * mv * (3 - 2 * mv);
      st.cur = [from[0] + (hit[0] - from[0]) * e, from[1] + (hit[1] - from[1]) * e - Math.sin(e * Math.PI) * 60 * s]; st.hover = mv > .92; st.hand = mv > .92;
      focus = mv > 0 ? st.cur.slice() : [W * .38, top + 300 * s];
    } else { Object.assign(st, araSiteState(P1, ls, sj + 1, T, s, W)); mode = 'sayfa'; }
  }
  araUI(c, W, H, T, st);
  if (mode === 'sayfa') focus = st.wordAt ? [st.wordAt[0], st.wordAt[1] + top - st.scroll * s] : [W * .4, top + 250 * s];
  const TH3 = araThree(W, H);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  if (!TH3){ g.fillStyle = '#0a0b0e'; g.fillRect(0, 0, VW, VH); const k = Math.min(VW / W, VH / H) * .94; g.drawImage(ARA.cv, (VW - W * k) / 2, (VH - H * k) / 2, W * k, H * k); g.restore(); return; }
  const r = TH3.r, rw = Math.round(VW * (APP ? .8 : 1)), rh = Math.round(VH * (APP ? .8 : 1)), sz = r.getSize(new THREE.Vector2());
  if (sz.x !== rw || sz.y !== rh){ r.setSize(rw, rh, false); TH3.cam.aspect = rw / rh; TH3.cam.updateProjectionMatrix(); }
  TH3.tex.needsUpdate = true;
  // kamera: odak noktasına bakar; her durumda farklı açı, yavaş salınım
  const fx = (focus[0] / W - .5) * TH3.pw, fy = -(focus[1] / H - .5) * TH3.ph;
  const dist = {ana: port ? 30 : 12, yaz: port ? 24 : 10.8, sonuc: port ? 25 : 10, sayfa: port ? 23 : 9.2}[mode], yawB = {ana: 0, yaz: -.26, sonuc: .36, sayfa: -.28}[mode], pitB = {ana: .06, yaz: .22, sonuc: -.12, sayfa: .15}[mode];
  const want = {x: fx * .85, y: fy * .85, d: dist, yaw: yawB + Math.sin(T * .13) * .12, pit: pitB + Math.sin(T * .09) * .06};
  const dt = ARA.lastT == null || Math.abs(T - ARA.lastT) > 1 ? 1 : clamp((T - ARA.lastT) * 2.4, 0, 1); ARA.lastT = T;
  ARA.cam = !ARA.cam || dt >= 1 ? want : Object.fromEntries(Object.keys(want).map(k => [k, ARA.cam[k] + (want[k] - ARA.cam[k]) * dt]));
  const C = ARA.cam, cam = TH3.cam;
  cam.position.set(C.x + Math.sin(C.yaw) * C.d, C.y + Math.sin(C.pit) * C.d, Math.cos(C.yaw) * Math.cos(C.pit) * C.d);
  cam.lookAt(C.x, C.y, 0); cam.rotation.z += Math.sin(T * .07) * .015;
  TH3.halo.material.opacity = .6 + .4 * (L.beat || 0);
  r.render(TH3.sc, cam);
  g.drawImage(r.domElement, 0, 0, VW, VH);
  const vg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .35, VW / 2, VH / 2, Math.hypot(VW, VH) * .62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
  g.restore();
}
