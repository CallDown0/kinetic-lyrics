/* ---------- Dracula ve Yıldız temaları (16-tarz-hece.js) ----------
   Yıldız: siyah zeminde her kelime altın bir yıldız olur, söylenen büyür ve parlar, kelimeler takımyıldız çizgileriyle bağlanır.
   "Kinetik Dracula" dosyasının Dracula sahnesi (wallpaper/hece.js) bizim sözlerimiz ve sesimizle çizilir: seçim imleci,
   harita rotası, fotoğraf yığını, kamera vizörü, tuval, kelime çarkı, mesajlaşma (her söz grubu sıradaki).
   Sözler HECE biçimine çevrilir (satır + kelime zamanları), HECE kendi gruplarına böler; ses 48 bantlık spektrumdan gelir. */
const HC = {key: '', groups: [], stage: null, w: 0, h: 0, t: 0}, HC_LEAD = .06;   // kelimeler söylenmeden ne kadar önce (sn)
function hcGroups(){
  const H = window.HECE, key = (M.key || '') + ':' + lineWords.length + ':' + (M.dur || 0);
  if (HC.key === key) return HC.groups;
  const rows = [];
  lineWords.forEach(lw => {
    if (!lw || !lw.length) return;
    const ws = lw.map(w => (w.raw || '').trim()), wt = []; let ok = true;
    lw.forEach((w, i) => { const a = w.t - HC_LEAD, b = (lw[i + 1] ? lw[i + 1].t : w.t + .55) - HC_LEAD; if (!isFinite(a)) ok = false; wt.push([a, Math.max(a + .05, b)]); });
    for (let i = 1; i < wt.length; i++) if (wt[i][0] < wt[i - 1][0]) ok = false;
    rows.push(ok ? {t: wt[0][0], words: ws, wt} : {t: lw[0].t - HC_LEAD, words: ws});
  });
  let gs = rows.length ? H.score(rows, M.dur || 0) : [];
  // Dracula'da her grup yeni bir kart: HECE uzun satırları 2-3 kelimelik parçalara böldüğü için kartlar saniyede bir
  // değişiyor, yazı okunmuyordu. Burada bir satır tek kart olur; çok kısa ardışık satırlar (toplam en çok 6 kelime) birleşir.
  if (TH.mod === 'dracula' && gs.length){
    const out = [];
    gs.forEach(g => { const p = out[out.length - 1];
      if (p && (p.line === g.line || (p.words.length + g.words.length <= 6 && g.start - p.stop < .9 && p.lines < 2))){ if (p.line !== g.line) p.lines++; p.line = g.line; p.words = p.words.concat(g.words); p.stop = g.stop; }
      else out.push({words: g.words.slice(), start: g.start, stop: g.stop, line: g.line, lines: 1}); });
    const dur = M.dur || 0;
    out.forEach((g, i) => { g.index = i; const next = out[i + 1] ? out[i + 1].start : (dur > g.start ? dur : Infinity); g.until = next - g.stop > 3.8 ? g.stop + 1.1 : next; });
    gs = out;
  }
  HC.key = key + ':' + TH.mod; HC.groups = gs; return HC.groups;
}
function drawHece(T, P, VW, VH, li){
  const H = window.HECE;
  if (!H || !H.Stage){ g.fillStyle = '#100f14'; g.fillRect(0, 0, VW, VH); return; }
  if (!HC.stage) HC.stage = new H.Stage(cv);
  if (HC.w !== VW || HC.h !== VH){ HC.w = VW; HC.h = VH; HC.stage.clear(); }
  const now = nowS(), dt = clamp(now - (HC.t || now), 0, .1); HC.t = now;
  const groups = hcGroups(), any = spStep(dt), bands = any ? Array.from(SP.v) : [];
  const mx = (a, b) => { let m = 0; for (let i = a; i < b && i < bands.length; i++) m = Math.max(m, bands[i]); return m; };
  const scene = ['yildiz', 'prizma'].includes(TH.mod) ? TH.mod : 'dracula';
  const data = {t: T, groups, duration: M.dur || 0, title: (M.title || '').trim(), artist: (M.artist || '').trim(), bands,
    strength: .8, bass: clamp(mx(0, 5) * .8, 0, 1), high: clamp(mx(19, 43) * .8, 0, 1), turkish: true, motion: .85, hud: false,
    low: APP, scene};
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if ('filter' in g) g.filter = 'none';
  try { HC.stage.render(data); } catch (e){ diag('hece', {m: String(e && e.message).slice(0, 160)}); }
  g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); if ('letterSpacing' in g) g.letterSpacing = '0px'; g.textAlign = 'left';
}
