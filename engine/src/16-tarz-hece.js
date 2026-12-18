/* ---------- Dracula ve HECE temaları (16-tarz-hece.js) ----------
   "Kinetik Dracula" dosyasının sahneleri (wallpaper/hece.js) bizim sözlerimiz ve sesimizle çizilir.
   dracula: Dracula sahnesi (seçim imleci, harita rotası, fotoğraf yığını, kamera vizörü, tuval, kelime çarkı, mesajlaşma);
   hece: on sahne (Dracula, B Yüzü, Kadraj, Eksen, Yalın, Peron, Turna, Matbaa, Ufuk, Yörünge) her dört söz grubunda sıradakine geçer.
   Sözler HECE biçimine çevrilir (satır + kelime zamanları), HECE kendi gruplarına böler; ses 48 bantlık spektrumdan gelir. */
const HC = {key: '', groups: [], stage: null, w: 0, h: 0, t: 0};
const HC_SCENES = ['dracula', 'byuzu', 'kadraj', 'eksen', 'yalin', 'peron', 'turna', 'matbaa', 'ufuk', 'yorunge'];
function hcGroups(){
  const H = window.HECE, key = (M.key || '') + ':' + lineWords.length + ':' + (M.dur || 0);
  if (HC.key === key) return HC.groups;
  const rows = [];
  lineWords.forEach(lw => {
    if (!lw || !lw.length) return;
    const ws = lw.map(w => (w.raw || '').trim()), wt = []; let ok = true;
    lw.forEach((w, i) => { const a = w.t - EARLY, b = (lw[i + 1] ? lw[i + 1].t : w.t + .55) - EARLY; if (!isFinite(a)) ok = false; wt.push([a, Math.max(a + .05, b)]); });
    for (let i = 1; i < wt.length; i++) if (wt[i][0] < wt[i - 1][0]) ok = false;
    rows.push(ok ? {t: wt[0][0], words: ws, wt} : {t: lw[0].t - EARLY, words: ws});
  });
  HC.key = key; HC.groups = rows.length ? H.score(rows, M.dur || 0) : []; return HC.groups;
}
function drawHece(T, P, VW, VH, li){
  const H = window.HECE;
  if (!H || !H.Stage){ g.fillStyle = '#100f14'; g.fillRect(0, 0, VW, VH); return; }
  if (!HC.stage) HC.stage = new H.Stage(cv);
  if (HC.w !== VW || HC.h !== VH){ HC.w = VW; HC.h = VH; HC.stage.clear(); }
  const now = nowS(), dt = clamp(now - (HC.t || now), 0, .1); HC.t = now;
  const groups = hcGroups(), any = spStep(dt), bands = any ? Array.from(SP.v) : [];
  const mx = (a, b) => { let m = 0; for (let i = a; i < b && i < bands.length; i++) m = Math.max(m, bands[i]); return m; };
  let scene = 'dracula';
  if (TH.mod === 'hece'){
    const s = groups.length ? H.sample(groups, T) : null, k0 = Math.floor(hash01(strHash(M.key || M.title || '') + 11) * HC_SCENES.length);
    const idx = s ? Math.floor(s.g.index / 4) : 0; scene = HC_SCENES[(k0 + idx) % HC_SCENES.length];
    if (typeof window.__hcScene === 'string') scene = window.__hcScene;   // örnek sayfası için
  }
  const data = {t: T, groups, duration: M.dur || 0, title: (M.title || '').trim(), artist: (M.artist || '').trim(), bands,
    strength: .8, bass: clamp(mx(0, 5) * .8, 0, 1), high: clamp(mx(19, 43) * .8, 0, 1), turkish: true, motion: .85, hud: false,
    low: APP, scene};
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if ('filter' in g) g.filter = 'none';
  try { HC.stage.render(data); } catch (e){ diag('hece', {m: String(e && e.message).slice(0, 160)}); }
  g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); if ('letterSpacing' in g) g.letterSpacing = '0px'; g.textAlign = 'left';
}
