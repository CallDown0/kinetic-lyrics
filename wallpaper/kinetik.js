/* Kinetik Klip Canlı — Wallpaper Engine web duvar kâğıdı.
   Çalan şarkıyı Wallpaper Engine'in medya entegrasyonundan (Windows medya oturumu: Spotify, tarayıcıda YouTube…) alır,
   zamanlı sözleri LRCLIB'den çeker ve şarkının konumuna göre kinetik tipografiyle oynatır.
   Ritim, Wallpaper Engine'in gönderdiği canlı ses spektrumundan (128 bant, ~30/sn) çıkarılır. */
(function(){
'use strict';
// ===== src/01-temel.js =====
const $ = id => document.getElementById(id);
const clamp = (v,a,b) => v < a ? a : v > b ? b : v;
const lerp = (a,b,t) => a + (b - a) * t;
// GSAP eğrileri: tuval animasyonları da GSAP'ın eğrileriyle (expo/back/bounce) yumuşak oturur; gsap yüklenemezse eski formüller
const gez = (n, fb) => window.gsap ? window.gsap.parseEase(n) : fb;
const easeOut = gez('expo.out', p => 1 - Math.pow(1 - p, 3));
const easeBack = window.gsap ? window.gsap.parseEase('back.out(1.9)') : p => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3*Math.pow(p-1,3) + c1*Math.pow(p-1,2); };
const noise1 = x => Math.sin(x)*.6 + Math.sin(x*2.31+1.7)*.3 + Math.sin(x*5.13+.3)*.1;
const hash01 = n => { n = (n ^ 61) ^ (n >>> 16); n = Math.imul(n, 9); n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
function rngFrom(seed){ let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const nowS = () => performance.now() / 1000;
// mobil uygulamanın sahnesi (stage.html KK.uygulama): konum kesin ve sık gelir, dokunuş senkron düzeltmesi değildir
const APP = !!(window.KK && window.KK.uygulama);

const S = { theme:'oto', res:1, cat:'', move:.7, shake:.5, rot:.55, upper:true, off:0, info:true, status:true, clock:true, particles:true, bg:'oto', semantic:true, breath:true, poster:true, mouse:true, rap:true,
  exit:'oto', wordMix:true, layout:'oto', icons:true, hold:true, freq:true, beatcut:true, wipe:true, split:true, bg3:'oto', cine:true, cineAmt:.6,
  // ai: yerel yapay zeka servisi (kelime senkronu); Wallpaper Engine'de "yapayzeka" özelliğiyle gelir, varsayılanı orada kapalı
  // diag: tanı kayıtları (kkdiag, kkhb); "tani" özelliğiyle açılır
  // spec: ses spektrumu (kapali | tel | izler | cetvel | yarimton | halka), specSize: boyut çarpanı; record: şarkı kartındaki kapak plak gibi döner
  sehMix:true, sehRenk:true, ai:true, diag:false, spec:'tel', specSize:1, record:true, bloom:true, beatflash:true, clockKind:'dijital', weather:true, depth:true, distort:true, filter:'kapali' };
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
if (REDUCED) S.shake = 0;
let UPL = 'tr'; // sözlerin dili (büyük/küçük harf kuralı); setMode sözlerden tahmin eder
const up = s => typeof TH !== 'undefined' && TH.film && !TH.mod ? s.toLocaleLowerCase(UPL) : S.upper ? s.toLocaleUpperCase(UPL) : s;   // film teması hep küçük harf
// Türkçeye özgü harf yoksa ve İngilizce sık kelimeler varsa İngilizce say
function guessLang(text){
  const t = (text || '').toLowerCase(), tr = (t.match(/[çğışöü]/g) || []).length, en = (t.match(/\b(the|you|and|i|i'm|me|my|your|to|it|is|don't|can't|won't|of|in|on|we|love|baby|never|know)\b/g) || []).length;
  if (/ə/.test(t)) return 'az';
  return tr === 0 && en >= 2 ? 'en' : tr > 0 ? 'tr' : (en ? 'en' : 'tr');
}

const cv = $('cv'), g = cv.getContext('2d');
// 3D yazı stilleri: GSAP + three.js + troika + gömülü fontlar gerekir (biri yüklenemezse bu stiller kapalı)
const HAS_G3 = !!(window.gsap && window.THREE && window.PP && window.TT && window.KKFONTS);
// 2D yazı da gömülü fontları kullanır (fonts.js): tema fontları için internet gerekmez. Tarayıcı fontu ilk istendiğinde çözer.
if (window.KKFONTS && window.FontFace){
  const FAM = {jetbrainsmono: 'JetBrains Mono', gloock: 'Gloock', caveat: 'Caveat', anybody: 'Anybody', bigshouldersdisplay: 'Big Shoulders Display', instrumentserif: 'Instrument Serif', unbounded: 'Unbounded', anton: 'Anton', greatvibes: 'Great Vibes', montserrat: 'Montserrat', bodonimoda: 'Bodoni Moda', pixelifysans: 'Pixelify Sans'};
  for (const k in window.KKFONTS){
    const m = /^(.+)-(\d+)(-i)?$/.exec(k), fam = m && FAM[m[1]]; if (!fam) continue;
    try { document.fonts.add(new FontFace(fam, 'url(' + window.KKFONTS[k] + ')', {weight: m[2], style: m[3] ? 'italic' : 'normal'})); } catch(_){}
  }
}
let snapCam = true;
let aspClass = '', relayoutHook = null; // relayout aşağıda tanımlanınca bağlanır
function resize(){
  // 4K ve üstünde tuval en çok 3840×2160 piksel (yazı keskin kalır, kare süresi patlamaz)
  // telefonda tuval CSS pikselinin en çok 1.25 katı (yazılar büyük, keskin kalır; kare süresi yarıya iner)
  let d = Math.min(devicePixelRatio || 1, APP ? (window.KK.dpr || 1.25) : 1.5) * S.res; // KK.dpr: uygulama video kaydı sırasında tuvali büyütür
  d = Math.min(d, Math.sqrt(3840 * 2160 / Math.max(1, innerWidth * innerHeight)));
  cv.width = Math.round(innerWidth * d); cv.height = Math.round(innerHeight * d); snapCam = true;
  // ekran oranı sınıfı değişince (dikey ↔ yatay ↔ ultra geniş) satırlar yeniden dizilir
  const a = cv.width / Math.max(1, cv.height), c = a < .9 ? 'd' : a < 1.4 ? 'k' : a > 2.1 ? 'u' : 'y';
  if (c !== aspClass){ const was = aspClass; aspClass = c; if (was && relayoutHook) relayoutHook(); }
}
addEventListener('resize', resize); resize();

/* ================= Durum yazısı ================= */
let stTimer;
function status(msg, sticky){
  const el = $('st'); el.textContent = msg || ''; el.hidden = !msg || !S.status;
  clearTimeout(stTimer); if (msg && !sticky) stTimer = setTimeout(() => el.hidden = true, 7000);
}

// ===== src/02-ses.js =====
/* ================= Canlı ses (Wallpaper Engine spektrumu) ================= */
// 128 değer: 0–63 sol, 64–127 sağ kanal; düşük indeks bas. Her bant kendi tepe değerine göre normalize edilir.
const L = { low:0, mid:0, high:0, lowSlow:0, intensity:0, pLo:.05, pMi:.05, pHi:.05, prevLo:0, fluxAvg:.03,
  lastOn:-9, ivs:[], bpm:120, drops:[], hist:[], lastDrop:-99, onset:false, packets:0, beat:0 };
function onAudio(a){
  const t = nowS(); L.packets++;
  spAudio(a);
  let lo = 0, mi = 0, hi = 0;
  for (let i = 0; i < 64; i++){
    const v = Math.min(1, ((a[i] || 0) + (a[i + 64] || 0)) / 2);
    if (i < 5) lo += v; else if (i < 24) mi += v; else hi += v;
  }
  lo /= 5; mi /= 19; hi /= 40;
  L.pLo = Math.max(lo, L.pLo * .9985, .03); L.pMi = Math.max(mi, L.pMi * .9985, .02); L.pHi = Math.max(hi, L.pHi * .9985, .015);
  const nlo = lo / L.pLo, nmi = mi / L.pMi, nhi = hi / L.pHi;
  L.low = nlo; L.mid = nmi; L.high = nhi;
  L.lowSlow += (nlo - L.lowSlow) * .12;
  L.intensity += ((nlo + nmi + nhi) / 3 - L.intensity) * .04;
  // Atak: bastaki ani artış. Ataklar arası sürelerden tempo tahmini (70–180 BPM'e katlanır, medyan).
  const flux = Math.max(0, nlo - L.prevLo); L.prevLo = nlo;
  L.fluxAvg += (flux - L.fluxAvg) * .06;
  if (flux > L.fluxAvg * 2 + .12 && t - L.lastOn > .22){
    let iv = t - L.lastOn;
    if (iv < 2){
      while (iv < 60 / 180) iv *= 2;
      while (iv > 60 / 90) iv /= 2; // yarım tempoya düşmesin
      L.ivs.push(iv); if (L.ivs.length > 24) L.ivs.shift();
      const s = [...L.ivs].sort((x, y) => x - y); L.bpm = 60 / s[s.length >> 1];
    }
    L.lastOn = t; L.onset = true; L.beat = Math.min(1, .55 + flux); L.beatN = (L.beatN || 0) + 1; // görsel vuruş darbesi (karede söner)
  }
  // Patlama: ~2.5 sn sakinliğin ardından gelen yüksek yoğunluk
  L.hist.push(L.intensity); if (L.hist.length > 75) L.hist.shift();
  if (L.hist.length >= 60 && L.intensity > .62 && t - L.lastDrop > 8){
    let mn = 9; for (const v of L.hist) if (v < mn) mn = v;
    if (mn < .3){ L.lastDrop = t; L.drops.push(curT()); if (L.drops.length > 8) L.drops.shift(); }
  }
}

// ===== src/03-medya.js =====
/* ================= Medya oturumu ================= */
const MI = window.wallpaperMediaIntegration || {};
const M = { enabled:null, title:'', artist:'', playing:false, pos:0, at:0, dur:0, lastRep:null, hasTl:false, thumb:'', key:'' };
const songT = () => M.pos + (M.playing ? nowS() - M.at : 0);
const RZ = {at: -99, paused: false}; // son uykudan dönüş anı (bkz. resume)
let idleT0 = nowS();
let SO = 0; // şarkıya özel elle senkron düzeltmesi (sn)
function curT(){ return mode === 'idle' ? nowS() - idleT0 : songT() + S.off + SO; }

const cleanTitle = s => (s || '')
  .replace(/\s*[([][^)\]]*(official|video|audio|lyric|lyrics|klip|remaster|hd|4k|mv|visuali[sz]er|live|söz)[^)\]]*[)\]]/gi, '')
  .replace(/\s+(ft\.?|feat\.?|featuring)\s.*$/i, '').replace(/\s*\|.*$/, '').trim();
const cleanArtist = s => (s || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').replace(/\s+Official$/i, '').trim();

// tanı kaydı: WE'den gelen medya olayları (son 60) yerel kayıtta 'kkdiag' anahtarında; diskteki leveldb'den okunur.
// Yalnız "Tanı kayıtları" ayarı açıkken tutulur (varsayılan kapalı).
const DIAG = [];
function diag(k, o){ if (!S.diag) return; DIAG.push(Object.assign({k, at: +nowS().toFixed(2), est: +songT().toFixed(2), pl: M.playing ? 1 : 0}, o)); if (DIAG.length > 60) DIAG.shift(); try { localStorage.setItem('kkdiag', JSON.stringify(DIAG)); } catch(_){} }
function onProps(e){
  diag('pr', {ti: (e && e.title || '').slice(0, 30)});
  const title = (e && e.title) || '', artist = (e && e.artist) || '';
  const key = artist + '\u0001' + title;
  if (key === M.key) return;
  M.genres = (e && e.genres) || '';
  // yeni şarkı: renkler/tema değişir. Saat ekranındaysak arama bitene dek saat eski renklerinde kalır (CLK_HOLD),
  // sözler gelince ya da söz yoksa tek geçişle yeni şarkıya geçilir (art arda iki geçiş olmasın)
  if (mode === 'idle' && S.clock && title) CLK_HOLD = CLK_HOLD || pal(0); else screenFade();
  M.key = key; M.title = title; M.artist = artist; M.stopped = false; M.colors = null; M.thumb = ''; // önceki şarkının kapağı kalmasın
  M.pos = 0; M.at = nowS(); M.hasTl = false; M.lastRep = null; M.dur = 0; M.playing = true; M.silFrozen = false; M.silAt = 0;
  // duvar kâğıdı yeniden yüklendiyse: aynı şarkı için kaydedilen saatten devam (WE'nin ilk konumu bayat olabilir)
  // yalnız sayfa açıldıktan sonraki ilk şarkıda (sonradan durdurup yeniden başlatılan şarkı baştan başlar)
  M.restore = null; const first = !M.seenKey; M.seenKey = true;
  try { const r = JSON.parse(localStorage.getItem('kkpos') || 'null'), age = r ? (Date.now() - r.w) / 1000 : 1e9;
    if (first && r && r.k === key && age < 900){ M.restore = r.p + (r.pl ? age : 0); M.pos = M.restore; } } catch(_){}
  L.drops = [];
  // şarkı bilgisinden önce gelen konum (yüklemede WE önce konumu yolluyor) bu şarkıya uygulanır
  const pend = M.pendTl; M.pendTl = null;
  if (pend && nowS() - pend.at < 3) onTimeline(pend.e, nowS() - pend.at);
  info();
  if (!title){ setMode('idle'); return; }
  startTrack(key);
}
function onPlayback(e){
  diag('pb', {st: e && e.state});
  const st = e && e.state;
  const playingNow = MI.PLAYBACK_PLAYING !== undefined ? st === MI.PLAYBACK_PLAYING : st === 1;
  const stopped = MI.PLAYBACK_STOPPED !== undefined && st === MI.PLAYBACK_STOPPED;
  if (playingNow && !M.playing){ M.pos = songT(); M.at = nowS(); M.playing = true; M.silFrozen = false; }
  else if (!playingNow && M.playing){ M.pos = songT(); M.at = nowS(); M.playing = false; }
  if (stopped && mode !== 'idle'){ setMode('idle'); M.stopped = true; info(); }
  // durdurulan şarkı yeniden çalarsa (özellikler tekrar gelmeyebilir) sözleri geri getir
  else if (playingNow && M.stopped && M.title){ M.stopped = false; info(); startTrack(M.key); }
}
function onTimeline(e, late){
  diag('tl', {p: e && e.position, d: e && e.duration});
  if (!e || typeof e.position !== 'number') return;
  if (!M.key){ M.pendTl = {e, at: nowS()}; return; }
  if (late && M.playing) e = Object.assign({}, e, {position: e.position + late});
  if (e.duration > 0) M.dur = e.duration;
  // aynı değer art arda (1.5 sn içinde) gelirse kopyadır; daha sonra gelen aynı değer gerçek sarmadır (ör. başa alma)
  if (e.position === M.lastRep && M.hasTl && nowS() - M.lastRepAt < 1.5) return;
  M.lastRepAt = nowS();
  // WE konumu tam saniyeye yuvarlıyor ve olaylar ~1 sn'lik tikte geliyor: ±1 sn'lik fark gürültüdür.
  // Yalnızca bariz fark (sarma) saati atlatır; küçük fark yavaş yavaş emilir.
  const est = songT(), d = e.position - est;
  // uykudan dönüşün ilk saniyelerinde geri atlama bayat konum olabilir (Chrome konumu yalnız olayda günceller):
  // ikinci bir konum onu doğrulamadan (aradaki süre kadar ilerlemiş olmalı) saati geri alma
  if (M.hasTl && d < -1.6 && nowS() - RZ.at < 5){
    // aynı bayat değerin tekrarı doğrulama sayılmasın: en az 1.5 sn arayla ve ±1 sn içinde ilerlemiş olmalı
    const pb = M.pendBack, el = pb ? nowS() - pb.at : 0;
    if (!pb || el < 1.5 || Math.abs(e.position - pb.p - el) > 1){ if (!pb || el >= 1.5) M.pendBack = {p: e.position, at: nowS()}; diag('rb', {d: +d.toFixed(1)}); return; }
  }
  M.pendBack = null;
  // yüklemeden sonraki ilk konum: Chrome konumu yalnız olaylarda (oynat/duraklat/sarma) günceller, WE bu bayat değeri
  // gönderir; bayat değer hep geridedir. Kayıttaki tahminden gerideyse yok say, ileride ise (arada sarılmış) ona geç.
  if (!M.hasTl && M.restore != null){
    M.restore = null; M.lastRep = e.position; M.hasTl = true;
    if (d < 0 && !(e.duration > 0 && est > e.duration)){ diag('rs', {}); return; }
  }
  // uygulamada konum hassas (4 kez/sn): yarım saniyelik fark bile düzeltilir, küçük fark hızla emilir
  const jump = APP ? .5 : 1.6;
  if (!M.hasTl || Math.abs(d) > jump){ M.pos = e.position; M.at = nowS(); if (Math.abs(d) > jump) snapCam = true; }
  else { M.pos = est + d * (APP ? .5 : .25); M.at = nowS(); }
  M.lastRep = e.position; M.hasTl = true;
}
// saati saniyede bir kaydet (yeniden yüklemede kaldığı yerden devam için)
setInterval(() => { if (M.key && M.title && !M.stopped) try { localStorage.setItem('kkpos', JSON.stringify({k: M.key, p: songT(), w: Date.now(), pl: M.playing ? 1 : 0})); } catch(_){} }, 1000);
// Duraklatma yalnız WE'nin oynatma olayından (PAUSED) alınır. Sessizlikten tahmin denendi ve kaldırıldı:
// şarkı başı/reklam sessizliğinde saat donuyor, WE duvar kâğıdını uyutunca da donuk kalıyordu.
function onThumb(e){
  if (!e) return;
  M.thumb = e.thumbnail || '';
  const old = M.colors ? M.colors.bg + M.colors.fg + M.colors.ac : '';
  const P = M.colors = M.colors || {}, norm = c => { if (!c) return null; const x = document.createElement('canvas').getContext('2d'); x.fillStyle = '#000001'; x.fillStyle = c; return x.fillStyle === '#000001' ? null : x.fillStyle; };
  const bg = norm(e.primaryColor), fg = norm(e.textColor) || norm(e.highContrastColor);
  if (!bg){ if (old && !CLK_HOLD) screenFade(); M.colors = null; info(); applyLook(); return; }
  P.bg = bg; P.fg = fg || (lum(bg) > .45 ? '#111111' : '#FFFFFF');
  // okunurluk: kapağın yazı rengi zemine yakınsa siyah ya da beyaz (hangisi daha çok ayrışıyorsa)
  if (contrast(P.fg, P.bg) < 4.5) P.fg = contrast('#111111', P.bg) >= contrast('#FFFFFF', P.bg) ? '#111111' : '#FFFFFF';
  // vurgu: arka planla en iyi ayrışan ikincil renk, yoksa yazı rengi
  const cands = [norm(e.secondaryColor), norm(e.tertiaryColor)].filter(Boolean).sort((a, b) => contrast(b, P.bg) - contrast(a, P.bg));
  P.ac = cands.length && contrast(cands[0], P.bg) > 2.2 ? cands[0] : P.fg;
  if (P.bg + P.fg + P.ac !== old && !CLK_HOLD) screenFade(); // kapak renkleri gelince zemin bir karede değişmesin
  info(); applyLook();
}
function lum(hex){ const n = parseInt(hex.slice(1), 16), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126*f(n >> 16) + .7152*f((n >> 8) & 255) + .0722*f(n & 255); }
function contrast(a, b){ const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }

// ===== src/04-sozler.js =====
/* ================= LRCLIB'den zamanlı sözler ================= */
const norm = s => (s || '').toLocaleLowerCase('tr').replace(/official|video|lyrics?|audio|remaster(ed)?|klip/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const fold = s => s.replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
function sim(a, b){ const A1 = new Set(norm(a).map(fold)), B1 = new Set(norm(b).map(fold)); if (!A1.size || !B1.size) return 0; let n = 0; A1.forEach(x => { if (B1.has(x)) n++; }); return n / Math.max(A1.size, B1.size); }
async function lrclib(params){
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch('https://lrclib.net/api/search?' + new URLSearchParams(params), {signal: ctl.signal});
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(to); }
}
function cacheGet(k){ try { const v = JSON.parse(localStorage.getItem('kk4:' + k)); if (v && (v.lrc || Date.now() - v.ts < 864e5)) return v; } catch(e){} return null; }
function cacheSet(k, v){
  const d = JSON.stringify(Object.assign({ts: Date.now()}, v));
  try { localStorage.setItem('kk4:' + k, d); cachePrune(CACHE_MAX); }
  catch(e){ // depo dolu: eski şarkılar atılır, bir kez daha denenir
    cachePrune(CACHE_MAX >> 1); try { localStorage.setItem('kk4:' + k, d); } catch(_){} }
}
// Önbellek sınırı: en çok CACHE_MAX şarkının sözü saklanır; aşılınca en eskiler çevirileriyle birlikte silinir.
// Zamanlı sözü olmayan kayıtlar bir gün sonra zaten geçersizdir (cacheGet), onlar da atılır.
// Elle yapılan senkron düzeltmeleri (kk2a, kk4o) küçüktür ve emek ister: silinmez.
const CACHE_MAX = 300;
function cachePrune(max){
  try {
    const all = [];
    for (let i = 0; i < localStorage.length; i++){
      const k = localStorage.key(i); if (!k || !k.startsWith('kk4:')) continue;
      let ts = 0, dead = false;
      try { const v = JSON.parse(localStorage.getItem(k)); ts = v && v.ts || 0; dead = !v || (!v.lrc && Date.now() - ts > 864e5); } catch(_){ dead = true; }
      all.push({k: k.slice(4), ts, dead});
    }
    all.sort((a, b) => a.ts - b.ts);
    const cut = Math.max(0, all.length - max);
    all.forEach((x, i) => { if (i < cut){ localStorage.removeItem('kk4:' + x.k); localStorage.removeItem('kk4t:' + x.k); } else if (x.dead) localStorage.removeItem('kk4:' + x.k); });
  } catch(_){}
}
/* ---- lrcmux: kelime kelime zamanlı sözler (açık kaynak toplayıcı; KuGou, Deezer vb.) ---- */
// Yabancı şarkıların çoğunda, bilinen Türkçe şarkıların bir kısmında her kelimenin zamanı hazır gelir: kelime senkronu
// için sesi çözümlemeye (yerel servis) gerek kalmaz. Sonuç gelişmiş LRC'ye çevrilir, kalan her şey aynı yoldan yürür.
// Kelime parçaları hece hece gelebilir ("y" + "üzden "); sonu boşlukla biten parça kelimeyi kapatır.
function muxToLrc(lines){
  const out = [];
  for (const l of lines){
    if (l.start == null || !(l.text || '').trim()) continue;
    const ws = (l.words || []).filter(w => w && w.text && w.start != null);
    let s = '[' + lrcTag(l.start / 1000) + '] ';
    if (ws.length){
      let yeni = true, son = l.start;
      for (const w of ws){ if (yeni) s += '<' + lrcTag(w.start / 1000) + '>'; s += w.text; yeni = /\s$/.test(w.text); son = w.end != null ? w.end : son; }
      s = s.trimEnd() + ' <' + lrcTag(Math.max(son, ws[ws.length - 1].start + 20) / 1000) + '>';
    } else s += l.text.trim();
    out.push(s);
  }
  return out.join('\n');
}
async function lrcmux(q){
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 6000);
  try {
    const p = {title: q.t, format: 'json', level: 'word'}; if (q.a) p.artist = q.a; if (M.dur) p.duration = String(Math.round(M.dur));
    const r = await fetch('https://api.lrcmux.dev/get?' + new URLSearchParams(p), {signal: ctl.signal});
    if (r.status === 404) return {none: true}; // kesin yok (hız sınırı ve ağ hatası kesin değil: null)
    if (!r.ok) return null;
    const j = await r.json(), tr = j.track || {}, lines = j.lines || [];
    // başka şarkı gelmesin: ad tutmalı, sanatçı verilmişse o da
    if (lines.length < 4 || sim(tr.title, q.t) < .6 || (q.a && tr.artist && sim(tr.artist, q.a) < .5)) return {none: true};
    const word = lines.filter(l => l.words && l.words.length).length > lines.length * .6;
    const lrc = muxToLrc(lines); if (!lrc) return {none: true};
    return {lrc, word, name: (tr.title || q.t) + ' · ' + (tr.artist || q.a || ''), srcDur: tr.duration || 0};
  } catch(e){ return null; } finally { clearTimeout(to); }
}
async function findLyrics(key){
  // mx: kelime zamanlı kaynağa soruldu. Ondan önce saklanmış satır zamanlı sözler bir kez yeniden aranır.
  const c = cacheGet(key); if (c && (c.mx || /<\d+:\d+/.test(c.lrc || ''))) return c;
  const t0 = cleanTitle(M.title), a0 = cleanArtist(M.artist);
  // YouTube başlığı çoğu zaman "Sanatçı - Şarkı" olur, kanal adı ise sanatçı değildir
  const cands = [];
  const sp = t0.split(/\s[-–—]\s/);
  if (sp.length >= 2) cands.push({t: sp.slice(1).join(' - ').trim(), a: sp[0].trim()});
  cands.push({t: t0, a: a0});
  const muxP = lrcmux(cands[0]); // LRCLIB ile aynı anda sorulur, beklemeyi uzatmaz
  let all = [], net = false;
  for (const q of cands){
    try {
      const res = await lrclib(q.a ? {track_name: q.t, artist_name: q.a} : {track_name: q.t});
      net = true; res.forEach(x => x._q = q); all = all.concat(res);
      if (res.some(x => x.syncedLyrics)) break;
    } catch(e){}
  }
  if (!all.some(x => x.syncedLyrics)){
    try { const res = await lrclib({q: (sp.length >= 2 ? t0 : t0 + ' ' + a0)}); net = true; res.forEach(x => x._q = cands[0]); all = all.concat(res); } catch(e){}
  }
  const D = M.dur;
  // süre farkı: video sürümü uzun olabilir; aynı şarkıyı elemesin diye ceza en fazla 1 puan
  const scoreOf = x => { const dd = D ? Math.abs(x.duration - D) : 0; return 2 * sim(x.trackName, x._q.t) + (x._q.a ? sim(x.artistName, x._q.a) : .5) - Math.min(dd, 30) / 30; };
  const pick = has => all.filter(x => has(x) && !x.instrumental).map(x => (x._score = scoreOf(x), x)).sort((x, y) => y._score - x._score)[0];
  const best = pick(x => x.syncedLyrics), plain = pick(x => x.plainLyrics);
  let v = best && best._score >= 1.2 ? {lrc: best.syncedLyrics, name: best.trackName + ' · ' + best.artistName, srcDur: best.duration} : null;
  // kelime zamanlı söz varsa o kullanılır (LRCLIB'in kendi sözü zaten kelime damgalıysa o kalır);
  // süresi çalan parçadan çok farklıysa (başka sürüm) ve LRCLIB'inki daha yakınsa LRCLIB kalır
  let mux = await muxP; const mx = mux ? 1 : 0; if (mux) net = true; if (mux && mux.none) mux = null;
  const far = x => D && x.srcDur ? Math.abs(x.srcDur - D) : 0;
  if (mux && mux.word && !(v && /<\d+:\d+/.test(v.lrc)) && !(v && far(mux) > 4 && far(v) < far(mux))) v = mux;
  else if (mux && !v) v = mux; // satır zamanlı da olsa LRCLIB'de olmayan şarkı
  // LRCLIB'de zamanlı söz yoksa YouTube Music (LyricFind/Musixmatch; YouTube'un "Şarkı sözleri" sekmesindeki sözler)
  let yt = null;
  if (!v){ try { yt = await ytLyrics(sp.length >= 2 ? t0 : (a0 + ' ' + t0).trim(), cands[0]); net = true; } catch(e){} }
  if (!v && yt && yt.lrc) v = yt;
  if (!v && plain && plain._score >= 1.2) v = {plain: plain.plainLyrics, name: plain.trackName + ' · ' + plain.artistName}; // zamansız düz söz
  if (!v && yt && yt.plain) v = yt;
  if (!v && !net) return c || {error: true};
  if (c && c.lrc && !(v && v.lrc)) v = c; // yeniden aramada daha iyisi çıkmadı: eldeki söz kalır
  v = v || {lrc: null};
  if (mx) v.mx = 1;
  cacheSet(key, v); return v;
}

/* ================= YouTube Music'ten sözler ================= */
// İç arayüz (youtubei) kaynağı "null" olan isteklere CORS izni veriyor; WE duvar kâğıdı dosyadan açıldığı için kaynağı null.
// Android Music istemcisi satır zamanlı sözü (cueRange), web istemcisi düz metni verir. Şarkı başına bir kez sorulur, sonuç önbellekte.
const YTM = 'https://music.youtube.com/youtubei/v1/';
const YT_WEB = {clientName: 'WEB_REMIX', clientVersion: '1.20251001.01.00', hl: 'tr', gl: 'TR'};
const YT_AND = {clientName: 'ANDROID_MUSIC', clientVersion: '7.27.52', androidSdkVersion: 34, hl: 'tr', gl: 'TR'};
async function ytm(ep, client, body){
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 10000);
  try {
    // text/plain: ön kontrol (preflight) isteği gerektirmeyen basit istek
    const r = await fetch(YTM + ep + '?prettyPrint=false', {method: 'POST', credentials: 'omit', signal: ctl.signal,
      headers: {'Content-Type': 'text/plain;charset=UTF-8'}, body: JSON.stringify(Object.assign({context: {client}}, body))});
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(to); }
}
function findAll(o, pred, out){ out = out || []; if (o && typeof o === 'object'){ if (pred(o)) out.push(o); for (const k in o) findAll(o[k], pred, out); } return out; }
const runsText = r => r ? (r.runs ? r.runs.map(x => x.text).join('') : r.simpleText || '') : '';
const durOf = s => { const m = /\b(\d{1,2}):(\d\d)(?::(\d\d))?\b/.exec(s || ''); return m ? (m[3] ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2]) : 0; };
const lrcTag = t => { const m = Math.floor(t / 60), s = t - m * 60; return String(m).padStart(2, '0') + ':' + s.toFixed(2).padStart(5, '0'); };
async function ytLyrics(query, q){
  // aday: şarkılar ve videolar; süresi çalan parçaya en yakın, adı en çok tutan
  const cands = [];
  for (const params of ['EgWKAQIIAWoKEAkQBRAKEAMQBA==', 'EgWKAQIQAWoKEAkQChAFEAMQBA==']){
    try {
      const j = await ytm('search', YT_WEB, {query, params});
      findAll(j, o => o.musicResponsiveListItemRenderer).slice(0, 4).forEach(x => {
        const it = x.musicResponsiveListItemRenderer, cols = (it.flexColumns || []).map(c => runsText(c.musicResponsiveListItemFlexColumnRenderer && c.musicResponsiveListItemFlexColumnRenderer.text));
        const vid = (it.playlistItemData && it.playlistItemData.videoId) || (findAll(it, o => typeof o.videoId === 'string')[0] || {}).videoId;
        if (vid) cands.push({vid, title: cols[0] || '', sub: cols.slice(1).join(' '), dur: durOf(cols.slice(1).join(' '))});
      });
    } catch(e){}
  }
  if (!cands.length) return null;
  const D = M.dur;
  // sanatçı: aranan sanatçı kelimelerinin alt satırda ("Sanatçı ve Sanatçı • Albüm • 2:38") geçme oranı
  const cover = (hay, need) => { const H = new Set(norm(hay).map(fold)), N2 = norm(need).map(fold).filter(x => x !== 'x' && x !== 've' && x !== 'feat' && x !== 'ft'); return N2.length ? N2.filter(x => H.has(x)).length / N2.length : .5; };
  cands.forEach(c => { c.score = 2 * sim(c.title, q.t) + cover(c.sub, q.a || '') - (D && c.dur ? Math.min(Math.abs(c.dur - D), 30) / 30 : .3); });
  cands.sort((a, b) => b.score - a.score);
  for (const c of cands.slice(0, 3)){
    if (c.score < .9) break;
    const nx = await ytm('next', YT_WEB, {videoId: c.vid, isAudioOnly: true});
    const be = findAll(nx, o => typeof o.browseId === 'string' && o.browseId.startsWith('MPLY'))[0];
    if (!be) continue;
    const name = c.title + ' · YouTube Music';
    try {
      const a = await ytm('browse', YT_AND, {browseId: be.browseId});
      const cues = findAll(a, o => typeof o.lyricLine === 'string' && o.cueRange && o.cueRange.startTimeMilliseconds != null);
      if (cues.length > 3){
        // video ile şarkı sürümünün süresi farklıysa aradaki fark baştaki giriş kabul edilir
        return {lrc: cues.map(x => '[' + lrcTag(+x.cueRange.startTimeMilliseconds / 1000) + '] ' + x.lyricLine.trim()).join('\n'), name, srcDur: c.dur};
      }
    } catch(e){}
    const b = await ytm('browse', YT_WEB, {browseId: be.browseId});
    const sh = findAll(b, o => o.musicDescriptionShelfRenderer)[0];
    const txt = sh ? runsText(sh.musicDescriptionShelfRenderer.description) : '';
    if (txt.trim()) return {plain: txt, name};
  }
  return null;
}

/* ================= Zamansız sözler: tahmini akış + tıklayarak düzeltme ================= */
// Düz sözler hece sayısına göre şarkıya yayılır (kıta araları nefes). Her tıklama sıradaki satırı o ana
// sabitler; sabitlenmemiş satırlar en yakın sabit noktayla birlikte kayar. Tıklamalar şarkıya özel saklanır.
let PL = null;
function plainLines(plain, dur){
  const D = dur || 210, items = plain.split(/\r?\n/).map(s => s.trim());
  const syl = s => Math.max(2, (s.match(/[aeıioöuüâîûAEIİOÖUÜ]/g) || []).length);
  const ws = items.map(s => s ? syl(s) + 1.5 : 5);
  const t0 = Math.max(8, D * .07), t1 = D - Math.max(8, D * .06), tot = ws.reduce((a, b) => a + b, 0) || 1;
  let acc = 0; const out = [];
  items.forEach((s, i) => { if (s) out.push({t: t0 + (t1 - t0) * acc / tot, words: s.split(/\s+/), text: s}); acc += ws[i]; });
  return out;
}
const anchorIdx = () => Object.keys(PL.anchors).map(Number).sort((x, y) => x - y);
const nextTap = () => { const k = anchorIdx(); return k.length ? k[k.length - 1] + 1 : 0; };
function plainTimed(){
  const b = PL.base, A = PL.anchors, idx = anchorIdx();
  return b.map((ln, i) => {
    let t = b[i].t;
    if (A[i] != null) t = A[i];
    else {
      let p = null, n = null; for (const j of idx){ if (j < i) p = j; else if (n == null) n = j; }
      if (p != null && n != null) t = A[p] + (A[n] - A[p]) * (b[i].t - b[p].t) / ((b[n].t - b[p].t) || 1);
      else if (p != null) t = b[i].t + (A[p] - b[p].t);
      else if (n != null) t = b[i].t + (A[n] - b[n].t);
    }
    return {t, words: ln.words};
  });
}
function plainStatus(){
  const n = nextTap();
  if (n >= PL.base.length) status('Senkron tamam; bu şarkı için kaydedildi.');
  else status((anchorIdx().length ? 'Düzeltiliyor. ' : 'Bu şarkının zamanlı sözü yok, tahmini akıyor. ') + 'Sıradaki satır söylenmeye başlarken ekrana tıkla: “' + PL.base[n].text + '”', true);
}
function applyPlain(keepCam){ setMode('lyrics', plainTimed(), keepCam); plainStatus(); }
function loadAnchors(key){ try { return JSON.parse(localStorage.getItem('kk2a:' + key)) || {}; } catch(e){ return {}; } }
function saveAnchors(){ try { localStorage.setItem('kk2a:' + PL.key, JSON.stringify(PL.anchors)); } catch(e){} }
function onTap(undo){
  if (APP) return; // telefonda ekrana dokunmak kontrolleri açar, senkronu kaydırmaz
  if (!PL && mode === 'lyrics' && M.syncHint){
    // zamanlı söz + video sürümü farklı: ekrandaki satır söylenirken tıklanır, o satır şimdiye oturur (orta tık sıfırlar)
    if (undo) SO = 0;
    else {
      const T = curT(), ai = activeIndex(T); if (ai < 0) return;
      const first = words.find(w => w.li === words[ai].li);
      SO += first.t + .15 - T; // tıklama tepki payı
    }
    try { localStorage.setItem('kk4o:' + M.key, String(SO)); } catch(e){}
    snapCam = true; status(undo ? 'Senkron düzeltmesi sıfırlandı.' : 'Senkron düzeltildi (' + (SO >= 0 ? '+' : '') + SO.toFixed(1) + ' sn); bu şarkı için kaydedildi.');
    return;
  }
  if (!PL || PL.key !== M.key || mode !== 'lyrics') return;
  if (undo){ const k = anchorIdx(); if (!k.length) return; delete PL.anchors[k[k.length - 1]]; }
  else {
    if (!M.playing) return;
    const i = nextTap(); if (i >= PL.base.length) return;
    PL.anchors[i] = Math.max(0, songT() - .15); // tıklama tepki payı
  }
  saveAnchors(); applyPlain(true);
}
// Sol tık: sıradaki satırı şimdiye sabitle. Orta tık: son sabitlemeyi geri al.
addEventListener('mousedown', e => { if (e.button === 0) onTap(false); else if (e.button === 1) onTap(true); });

async function startTrack(key){
  const t = cleanTitle(M.title), a = cleanArtist(M.artist);
  // arama sırasında boşta ekranı kalır (şarkı adı ekrana yazılmaz, kart gösteriyor); sözler bulununca tek geçişle gelir
  if (mode !== 'idle') setMode('idle');
  pickTheme(); ensureFont();
  status('Sözler aranıyor…', true);
  await new Promise(r => setTimeout(r, 900)); // süre bilgisi gelsin, özellikler parça parça gelebilir
  if (key !== M.key) return;
  const r = await findLyrics(key);
  if (key !== M.key) return;
  PL = null; SO = 0; M.syncHint = false;
  // söz yoksa saat ekranına dön (şarkı kartı ve ritim tepkisi sürer)
  if (r.error){ setMode('idle'); status('LRCLIB\'e ulaşılamadı; saat gösteriliyor.'); }
  else if (r.lrc){
    // sözler şarkı kaydına göre; video daha uzunsa fark girişte kabul edilir (klipler çoğunlukla bir sahneyle açılır)
    const diff = M.dur && r.srcDur ? M.dur - r.srcDur : 0, intro = !APP && diff > 2 && diff < 150 ? diff : 0; // uygulamada şarkı sürümü çalınır: fark genelde sondaki sessizlik
    M.syncHint = Math.abs(diff) > 2;
    try { SO = APP ? 0 : +(localStorage.getItem('kk4o:' + key) || 0) || 0; } catch(e){ SO = 0; }
    const src = parseLrc(r.lrc).map(l => l.wt ? {t: l.t + intro, words: l.words, wt: l.wt.map(x => [x[0] + intro, x[1] + intro])} : {t: l.t + intro, words: l.words});
    // sözlerin kendi kelime damgaları varsa (gelişmiş LRC) kelime senkronu servisine gerek yok
    const ownWt = src.some(l => l.wt) && src.every(l => !l.words.length || l.wt);
    setMode('lyrics', src);
    status(M.syncHint ? 'Sözler: ' + r.name + '. Video şarkıdan ' + Math.round(Math.abs(diff)) + ' sn ' + (diff > 0 ? 'uzun' : 'kısa') + '; kayma varsa ekrandaki satır söylenirken ekrana tıkla.' : 'Sözler: ' + r.name, M.syncHint);
    if (ownWt){ WS_LAST = null; if (!M.syncHint) status('Sözler: ' + r.name + ' (kelime zamanlı)'); } else wordSync(key, src, true);
  }
  else if (r.plain){ PL = {key, base: plainLines(r.plain, M.dur), anchors: loadAnchors(key)}; applyPlain(false); wordSync(key, PL.base, false); }
  else {
    // hiçbir yerde söz yok: servis vokali ayırıp Whisper'ın duyduğunu söz yapar (servis kapalıysa saat kalır)
    setMode('idle'); status('Bu şarkının sözü bulunamadı; saat gösteriliyor.');
    wordSync(key, null, false); return;
  }
  loadTranslation(key);
}

/* ================= Kelime senkronu (yerel servis) ================= */
// server/kinetic_server.py: şarkıyı YouTube'dan bulur, vokali ayırır, Whisper ile her kelimenin
// zamanını çıkarır. Sözler önce satır zamanlı gösterilir; kelime zamanları gelince aynı sözler onlarla yeniden dizilir.
// Servis kapalıysa ya da sözler sesle tutmazsa hiçbir şey değişmez. İlk kez ~30 sn sürer, sonra servisin önbelleğinden anında.
// src null: şarkının sözü hiç bulunamadı; servis duyduğu metni satırlarıyla (j.lines) yollar.
// sayfa sunucudan açıldıysa (tarayıcı oynatıcısı) aynı sunucu; Wallpaper Engine dosyadan açar, o zaman varsayılan port
const WS_URL = (/^https?:/.test(location.protocol) ? location.origin : 'http://127.0.0.1:8778') + '/senkron';
// WS_LAST: son istenen senkron; yapay zeka araçları şarkı ortasında açılınca aynı şarkı için yeniden başlatılır
let WS_LAST = null;
async function wordSync(key, src, timed){
  if (APP) return; // telefonda yerel servis yok
  WS_LAST = {key, src, timed};
  if (!S.ai) return; // yapay zeka araçları kapalı: sözler satır zamanlı kalır
  if (!M.dur) await new Promise(r => setTimeout(r, 1500)); // süre şarkı sürümünü seçmek için gerekli
  for (let i = 0; i < 60; i++){
    if (key !== M.key || !S.ai) return;
    let j;
    try {
      // text/plain: ön kontrol (preflight) isteği gerektirmeyen basit istek
      const r = await fetch(WS_URL, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=UTF-8'},
        body: JSON.stringify({key, title: M.title, artist: M.artist, dur: M.dur, lines: src ? src.map(l => l.words) : null, lt: src && timed ? src.map(l => l.t) : null,
          lang: src ? guessLang(src.map(l => l.words.join(' ')).join(' ')) : null,
          audio: window.KKP && window.KKP.audio || null})}); // tarayıcı oynatıcısı: ses sunucuda, YouTube'da aranmaz
      j = await r.json();
    } catch(e){ diag('ws', {s: 'yok'}); return; } // servis çalışmıyor: satır zamanlı devam
    if (j.state === 'done'){
      // uygulama hatası sessizce kaybolmasın: tanı kaydına (kkdiag) yazılır
      try { applyWordSync(key, src, j); diag('ws', {s: 'ok', n: j.wt.length, a: j.asr ? 1 : 0}); }
      catch(e){ diag('ws', {s: 'err', e: String(e).slice(0, 80)}); }
      return;
    }
    if (j.state !== 'working'){
      diag('ws', {s: j.state, r: (j.reason || '').slice(0, 40)});
      if (!src && mode === 'idle') status('Bu şarkının sözü bulunamadı; saat gösteriliyor.');
      return;
    }
    // söz yoksa beklerken ne olduğu görünsün (servis çalışıyor, sözler sesten çıkarılıyor)
    if (!i && !src && mode === 'idle') status('Bu şarkının sözü yok; sözler sesten çıkarılıyor…', true);
    await new Promise(r => setTimeout(r, 4000));
  }
}
function applyWordSync(key, src, j){
  if (key !== M.key || !j.wt) return;
  if (!src){
    // sesten çıkarılan sözler (saat ekranından sözlere geçilir)
    if (!j.lines || j.lines.length !== j.wt.length || M.stopped) return;
    PL = null; M.syncHint = !!j.approx; SO = 0;
    setMode('lyrics', j.lines.map((ws, i) => ({t: j.wt[i][0][0], words: ws, wt: j.wt[i]})));
    loadTranslation(key);
    return status('Sözler sesten çıkarıldı.');
  }
  if (mode !== 'lyrics' || j.wt.length !== src.length) return;
  const off = j.off || 0;
  // boş satırlar (LRC'de müzik arası damgaları) kelimesizdir: zamanları olduğu gibi kalır
  const lines = src.map((l, i) => { const wt = j.wt[i]; return wt && wt.length && wt.length === l.words.length
    ? {t: wt[0][0] + off, words: l.words, wt: wt.map(x => [x[0] + off, x[1] + off])} : {t: l.t, words: l.words}; });
  // kelime zamanları sesten: tahmini akış ve tıklama düzeltmesi artık gerekmez (sürüm farklıysa tıklama düzeltmesi açık kalır)
  PL = null; M.syncHint = !!j.approx; if (!j.approx) SO = 0;
  // kelimeler aynıysa yalnız zamanlar yerinde güncellenir: yeniden dizme (blok/3D yazı kurulumu) şarkı ortasında takılma yapıyordu.
  // Bloklar satır başlamadan hemen önce kurulduğu için gelecek satırlar yeni zamanlarla kurulur.
  const nw = lyricWords(lines);
  if (nw.length === words.length && nw.every((w, i) => w.raw === words[i].raw && w.li === words[i].li)){
    nw.forEach((w, i) => { const o = words[i]; o.t = w.t; if (w.hold) o.hold = w.hold; else delete o.hold; });
  } else { setMode('lyrics', lines, true); loadTranslation(key); }
  status('Kelime senkronu hazır.');
}

// ===== src/05-kelimeler.js =====
/* ================= Kelimeler ================= */
let mode = 'idle', words = [], blocks = [], gen = null, assigned = -1;
function parseLrc(lrc){
  const re = /^\[(\d+):(\d+(?:[.,]\d+)?)\]\s*(.*)$/;
  return lrc.split(/\r?\n/).map(l => l.trim().match(re)).filter(Boolean).map(m => {
    const t = lrcSec(m[1], m[2]), words = m[3].replace(/<\d+:\d+(?:[.,]\d+)?>/g, ' ').split(/\s+/).filter(Boolean);
    const wt = m[3].includes('<') ? lrcWordTimes(m[3], t) : null;
    return wt && wt.length === words.length ? {t, words, wt} : {t, words};
  });
}
const lrcSec = (m, s) => +m * 60 + parseFloat(s.replace(',', '.'));
// Gelişmiş LRC: satır içinde kelimelerin önünde <dd:ss.xx> damgaları ("<00:12.30> kelime <00:12.80> kelime").
// Her kelimeye [başlangıç, bitiş] verir (kelime senkronu servisinin biçimi); damgalar tutarsızsa null (satır zamanlı kalır).
function lrcWordTimes(text, t0){
  const parts = text.split(/<(\d+):(\d+(?:[.,]\d+)?)>/), segs = [];
  let tags = 0;
  for (let i = 0; i < parts.length; i += 3){
    const t = i ? lrcSec(parts[i - 2], parts[i - 1]) : t0, ws = parts[i].split(/\s+/).filter(Boolean);
    if (i) tags++;
    if (!isFinite(t) || (segs.length && t < segs[segs.length - 1].t)) return null;
    segs.push({t, n: ws.length});
  }
  if (tags < 2) return null;
  const out = [];
  segs.forEach((s, i) => {
    if (!s.n) return;
    // bölümün bitişi sıradaki damga; satır sonunda damga yoksa konuşma hızında tahmin
    const end = i + 1 < segs.length ? segs[i + 1].t : s.t + s.n * .35, d = Math.max(.02, end - s.t) / s.n;
    for (let k = 0; k < s.n; k++) out.push([s.t + k * d, s.t + (k + 1) * d]);
  });
  return out;
}
function lyricWords(src){
  // wt: kelime senkronu servisinden gelen kelime başına [başlangıç, bitiş] (varsa satır içi tahmin yerine kullanılır)
  const lines = src.map(l => ({t: l.t, words: l.words, wt: l.wt})).sort((a, b) => a.t - b.t);
  const out = []; let prevT = -1, li = 0, lastSpk = '';
  lines.forEach((ln, i) => {
    // düet etiketi ("Ezhel: …") satırdan ayrılır, konuşan değişince bölünmüş ekran açılabilir (etiketsiz satır öncekinin)
    let ws = ln.words, wt = ln.wt && ln.wt.length === ln.words.length ? ln.wt : null;
    const tag = /^(\p{Lu}[\p{L}.'&-]{1,18}):$/u.exec(ws[0] || '');
    if (tag && ws.length > 1){ lastSpk = tag[1].toLocaleLowerCase('tr'); ws = ws.slice(1); if (wt) wt = wt.slice(1); }
    const spk = lastSpk;
    const n = ws.length; if (!n) return;
    const t1 = i + 1 < lines.length ? lines[i+1].t : ln.t + n * .6 + 1;
    // arka vokal: satırın tamamı parantez içinde
    const paren = /^[(（]/.test(ws[0]) && /[)）][.,!?…]*$/.test(ws[n - 1]);
    // satır içindeki kelimeler konuşma hızında yayılır
    const span = Math.min(Math.max(.2, t1 - ln.t) * .85, n * .55 + .4);
    ws.forEach((w, wi) => {
      let t = wt ? wt[wi][0] : ln.t + wi * span / n; if (t <= prevT) t = prevT + .03; prevT = t;
      const o = {raw: w, text: up(w), t, li, wi, idx: out.length, spk, paren};
      // uzatılan hece: kelime zamanı varsa kelimenin kendi süresinden, yoksa son kelimeden sıradaki satıra kadarki boşluktan
      if (wt){ if (wi === n - 1 && wt[wi][1] - t > 1.3) o.hold = Math.min(wt[wi][1] - t - .3, 4); }
      else if (wi === n - 1 && i + 1 < lines.length && t1 - t > 1.3) o.hold = Math.min(t1 - t - .3, 4);
      out.push(o);
    });
    li++;
  });
  guessSpeakers(out);
  return out;
}
// Düet tahmini: sözlerde konuşan etiketi yoksa ve şarkıcı alanında birden fazla isim varsa ("Sibel Can ve Eypio"),
// sözler uzun boşluklardan bölümlere ayrılır. Hızlı (rap) ve yavaş (şarkı) bölümler varsa hız grubuna göre, yoksa
// bölüm bölüm sırayla bir şarkıcıya verilir. Konuşan değişince bölünmüş ekran açılır.
function guessSpeakers(out){
  if (!out.length || out.some(w => w.spk)) return;
  const arts = cleanArtist(M.artist).split(/\s*(?:,|&|\+|\/|\bve\b|\bx\b|\bvs\.?|\bfeat\.?|\bft\.?|\bile\b|\bwith\b)\s*/i).map(s => s.trim()).filter(Boolean);
  if (arts.length < 2) return;
  const lines = []; out.forEach(w => { (lines[w.li] = lines[w.li] || []).push(w); });
  // hız: hece/sn (Türkçe rapte kelimeler uzun, kelime sayısı yanıltır); bölüm hızı satırların ortancası
  const syl = lw => lw.reduce((x, w) => x + Math.max(1, (w.raw.match(/[aeıioöuüâîûAEIİOÖUÜÂÎÛ]/g) || []).length), 0);
  const L2 = lines.filter(Boolean).map((lw, i, a) => { const t0 = lw[0].t, t1 = a[i + 1] ? a[i + 1][0].t : t0 + lw.length * .6; return {lw, t0, rate: t1 - t0 > 6 ? 0 : syl(lw) / Math.max(.6, t1 - t0)}; });
  const secs = []; L2.forEach((l, i) => { if (!i || l.t0 - L2[i - 1].t0 > 5.5) secs.push([]); secs[secs.length - 1].push(l); });
  const sr = secs.map(s => { const r = s.map(l => l.rate).filter(Boolean).sort((a, b) => a - b); return r.length ? r[r.length >> 1] : 0; });
  const real = sr.filter((r, k) => r && secs[k].length >= 3), mx = Math.max(0, ...real), mn = Math.min(1e9, ...real), split = real.length >= 2 && mx >= mn * 1.35;
  // belirgin hızlı (rap) bölüm varsa ikinci isim ona, değilse bölümler sırayla
  secs.forEach((s, k) => { const who = split ? arts[sr[k] >= (mx + mn) / 2 ? 1 : 0] : arts[k % 2]; s.forEach(l => l.lw.forEach(w => w.spk = who.toLocaleLowerCase('tr'))); });
}
let VLOOK = '', CLK_HOLD = null;
function setMode(m, data, keepCam){
  // görünüm değişince (saat ↔ şarkı adı ↔ sözler) ekran bir karede değişmesin: eski kare yumuşakça söner
  const look = m === 'idle' && !S.clock ? 'idleK' : m;
  if (look !== VLOOK || CLK_HOLD){ if (VLOOK) screenFade(); VLOOK = look; }
  CLK_HOLD = null;
  UPL = m === 'lyrics' ? guessLang(data.map(l => l.words.join(' ')).join(' ')) : m === 'gen' ? guessLang(data.map(l => l.join(' ')).join(' ') + ' ' + (M.title || '')) : 'tr';
  mode = m; words = []; assigned = -1; snapCam = !keepCam; layoutReset();
  if (m === 'lyrics'){ words = lyricWords(data); relayoutFrom(words); gen = null; }
  else if (m === 'gen') gen = {lines: data, k: 0, lastT: -99};
  else { idleT0 = nowS(); gen = {clock: true, last: '', lastT: -99, k: 0}; status(M.enabled === false ? 'Wallpaper Engine ayarlarında medya entegrasyonu kapalı.' : ''); }
}
function appendLine(tokens, t0){
  const li = words.length ? words[words.length - 1].li + 1 : 0, bd = 60 / L.bpm / 2;
  const lw = tokens.map((w, i) => ({raw: w, text: up(w), t: t0 + i * bd, li, wi: i, idx: words.length + i}));
  words.push(...lw); layoutLine(lw);
  if (words.length > 300){ const keep = words.slice(-40); words = []; layoutReset(); assigned = -1; keep.forEach(w => w.li -= keep[0].li); relayoutFrom(keep); snapCam = true; }
}
const DAYS = ['PAZAR','PAZARTESİ','SALI','ÇARŞAMBA','PERŞEMBE','CUMA','CUMARTESİ'];
const MONTHS = ['OCAK','ŞUBAT','MART','NİSAN','MAYIS','HAZİRAN','TEMMUZ','AĞUSTOS','EYLÜL','EKİM','KASIM','ARALIK'];
function genStep(T){
  if (!gen) return;
  if (words.length && T < words[words.length - 1].t - 2){ words = []; layoutReset(); assigned = -1; snapCam = true; gen.lastT = -99; } // geri sarıldı
  if (gen.clock){
    // saat açıkken kinetik satır üretilmez: saat sabit durur, render() ekran koruyucuyu çizer (drawIdleClock)
    if (!S.clock){ if (!words.length) appendLine(['KİNETİK', 'KLİP'], T + .2); return; }
  } else if (gen.lines.length){
    if (T - gen.lastT > 5 || (L.onset && T - gen.lastT > 2.8)){ appendLine(gen.lines[gen.k++ % gen.lines.length], T); gen.lastT = T; }
  }
}

// ===== src/06-stiller.js =====
/* ================= Kinetik tipografi motoru ================= */
// Araştırmadan çıkan kurallar:
//  · Her kelime kendi vokal anında gelir; satır bütün hâlde gelmez.                       (TuneClip lyric video rehberi)
//  · Bölümler arası kontrast: sakin kıtada küçük/yumuşak, nakarat ve patlamada büyük/sert;
//    ardışık iki satır aynı sahne stilini kullanmaz.                                          (TuneClip)
//  · Enerji ← boyut, hız, ivme, hareket miktarı; ruh hâli ← saydamlık, yön, düzen.           (kinetik tipografi ve duygu çalışması)
//  · Kamera tek düğümlü, yay çizerek gider, hareketler örtüşür, uzun yavaşlayarak durur,
//    sesten birkaç kare önce kalkar; hareket okunsun diye zeminde silik doku.                  (School of Motion, Kinetic Typography)
//  · Okunurluk: yazı kadrajdan taşmaz; vurgu kelimeleri daha büyük ve daha uzun kalır.
// Performans: kelime başına tek fillText (harf animasyonunda harf başına), gölge/bulanıklık yok; 3D yalnızca kamera ve düzlem dönüşü.
const W = 1000; // blok genişliği (dünya birimi)

/* ---------- vektör ---------- */
const vadd = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
const vsub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const vmul = (a, s) => [a[0]*s, a[1]*s, a[2]*s];
const vdot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
const vcross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const vlen = a => Math.hypot(a[0], a[1], a[2]);
const vnorm = a => { const l = vlen(a) || 1; return [a[0]/l, a[1]/l, a[2]/l]; };
function vrot(v, k, th){
  if (!th) return v;
  const c = Math.cos(th), s = Math.sin(th), kv = vcross(k, v), d = vdot(k, v) * (1 - c);
  return [v[0]*c + kv[0]*s + k[0]*d, v[1]*c + kv[1]*s + k[1]*d, v[2]*c + kv[2]*s + k[2]*d];
}
const easeBounce = window.gsap ? window.gsap.parseEase('bounce.out') : p => { const n = 7.5625, d = 2.75; if (p < 1/d) return n*p*p; if (p < 2/d) return n*(p-=1.5/d)*p + .75; if (p < 2.5/d) return n*(p-=2.25/d)*p + .9375; return n*(p-=2.625/d)*p + .984375; };
function strHash(s){ let h = 2166136261; for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/* ---------- temalar (renk + yazı tipi) ---------- */
const THEMES = {
  manset:   {bg:['#0B0B0C'], fg:['#F2EFE6'], ac:['#FF3B1F'], big:{f:'Big Shoulders Display', w:900}, small:{f:'Big Shoulders Display', w:500}},
  kontrast: {bg:['#F4F1EA'], fg:['#111111'], ac:['#FFD400'], big:{f:'Anybody', w:900}, small:{f:'Instrument Serif', w:400, it:true}},
  pop:      {bg:['#FF5A36', '#2C5BFF', '#14C38E', '#FFB800', '#9B3BFF'], fg:['#FFFFFF', '#FFFFFF', '#0B0B0C', '#0B0B0C', '#FFFFFF'], ac:['#111111', '#FFD400', '#FFFFFF', '#FFFFFF', '#FFD400'],
             big:{f:'Unbounded', w:900}, small:{f:'Unbounded', w:400}, perLine:true},
  zarif:    {bg:['#EFE8DA'], fg:['#2A2420'], ac:['#B5462B'], big:{f:'Instrument Serif', w:400}, small:{f:'Instrument Serif', w:400, it:true}},
  gece:     {bg:['#0E0F12'], fg:['#ECE9E2'], ac:['#E8553A'], big:{f:'Big Shoulders Display', w:800}, small:{f:'Big Shoulders Display', w:400}},
  kobalt:   {bg:['#1C2B8F'], fg:['#F1EFEA'], ac:['#FFD23F'], big:{f:'Unbounded', w:700}, small:{f:'Unbounded', w:400}},
  orman:    {bg:['#12241C'], fg:['#E7E4D9'], ac:['#E9A23B'], big:{f:'Anybody', w:800}, small:{f:'Anybody', w:400}},
  beyaz:    {bg:['#F2F3F1'], fg:['#131416'], ac:['#2B4BFF'], big:{f:'Anybody', w:800}, small:{f:'Anybody', w:400}},
  neon:     {bg:['#07060D'], fg:['#F2F0FF'], ac:['#FF2E88'], big:{f:'Unbounded', w:800}, small:{f:'Unbounded', w:400}},
  asit:     {bg:['#C6FF3D'], fg:['#0A0A0A'], ac:['#5B21FF'], big:{f:'Big Shoulders Display', w:900}, small:{f:'Big Shoulders Display', w:500}}
};
const THEME_KEYS = ['manset', 'kontrast', 'pop', 'zarif', 'beyaz'];   // otomatik temanın seçtiği renkler (gece, kobalt, orman, neon, asit kaldırıldı)
// film teması (otomatik seçime girmez): kapak fotoğrafı tam ekranda, üstünde küçük harfli kalın serif (Gloock) yazı; harfler
// bulanıklıktan tek tek belirir, satır pas rengiyle krem arasında yumuşak geçişli boyanır, yazı fotoğrafa yarı saydam karışır
// fotoğraflı tarzlar: yazıyı 16-tarzlar.js çizer (film bayrağı: sabit kadraj, geçiş/bozulma/poster kapalı, arkada fotoğraf)
THEMES.polaroid = {bg:['#1b1714'], fg:['#26252e'], ac:['#ff9a4a'], big:{f:'Caveat', w:600}, small:{f:'Caveat', w:600}, film: true, mod: 'polaroid'};
THEMES.gazete = {bg:['#e8e1d2'], fg:['#141414'], ac:['#c8202a'], big:{f:'Gloock', w:400}, small:{f:'Gloock', w:400}, film: true, mod: 'gazete'};
// Satır Arası: tek kod teması; 10 konsept şarkının bölümlerinde sırayla gelir (16-tarz-kod.js)
THEMES.kod = {bg:['#e6f3fc'], fg:['#1e3146'], ac:['#04689e'], big:{f:'JetBrains Mono', w:500}, small:{f:'JetBrains Mono', w:500}, film: true, mod: 'kod'};
THEMES.iz = {bg:['#141519'], fg:['#ffffff'], ac:['#0a82fa'], big:{f:'Big Shoulders Display', w:800}, small:{f:'Big Shoulders Display', w:500}, film: true, mod: 'iz'};
THEMES.teeth = {bg:['#fff4dc'], fg:['#680627'], ac:['#f49991'], big:{f:'Montserrat', w:800}, small:{f:'Montserrat', w:800}, film: true, mod: 'teeth'};
THEMES.dracula = {bg:['#eeecf0'], fg:['#100f14'], ac:['#a681ff'], big:{f:'Big Shoulders Display', w:800}, small:{f:'Big Shoulders Display', w:500}, film: true, mod: 'dracula'};
THEMES.yildiz = {bg:['#050507'], fg:['#ffde7b'], ac:['#ffc239'], big:{f:'Big Shoulders Display', w:800}, small:{f:'Big Shoulders Display', w:500}, film: true, mod: 'yildiz'};
THEMES.prizma = {bg:['#fffcf3'], fg:['#151424'], ac:['#ed5530'], big:{f:'Big Shoulders Display', w:800}, small:{f:'Big Shoulders Display', w:500}, film: true, mod: 'prizma'};
THEMES.blok = {bg:['#79a6ff'], fg:['#b28a58'], ac:['#f0c64a'], big:{f:'Pixelify Sans', w:500}, small:{f:'Pixelify Sans', w:500}, film: true, mod: 'blok'};
THEMES.altyazi = {bg:['#000000'], fg:['#f5f3ee'], ac:['#ffd27a'], big:{f:'Gloock', w:400}, small:{f:'Gloock', w:400}, film: true, mod: 'altyazi'};
THEMES.film = {bg:['#17100D'], fg:['#EDE8E1'], ac:['#C2562C'], big:{f:'Gloock', w:400}, small:{f:'Gloock', w:400}, film: true};
// özel tema (ayar tema = ozel): renkler ve yazı tipi ayarlardan gelir; otomatik seçime girmez
const OZEL_FONTS = {
  bigshoulders: [{f:'Big Shoulders Display', w:900}, {f:'Big Shoulders Display', w:500}],
  anybody:      [{f:'Anybody', w:800}, {f:'Anybody', w:400}],
  unbounded:    [{f:'Unbounded', w:800}, {f:'Unbounded', w:400}],
  serif:        [{f:'Instrument Serif', w:400}, {f:'Instrument Serif', w:400, it:true}]
};
THEMES.ozel = {bg:['#0E0F12'], fg:['#ECE9E2'], ac:['#E8553A'], big: OZEL_FONTS.bigshoulders[0], small: OZEL_FONTS.bigshoulders[1]};
// Wallpaper Engine renk değeri "r g b" (0–1) → #rrggbb
function weHex(v){ const c = String(v || '').trim().split(/\s+/).map(Number); if (c.length < 3 || c.some(x => !isFinite(x))) return null; return '#' + c.slice(0, 3).map(x => Math.round(clamp(x, 0, 1) * 255).toString(16).padStart(2, '0')).join(''); }
// otomatik temada şarkının türü biliniyorsa (Wallpaper Engine her oynatıcıdan almaz) yazı tipi ona uygun temalardan seçilir
const GENRE_TH = [
  [/metal|rock|punk|grunge/, ['manset', 'kontrast']],
  [/hip.?hop|rap|trap|drill/, ['manset', 'pop']],
  [/electro|dance|edm|house|techno|synth|disco/, ['pop', 'manset']],
  [/jazz|caz|classical|klasik|blues|folk|acoustic|akustik|soul|türkü/, ['zarif', 'kontrast']],
  [/pop/, ['pop', 'beyaz', 'kontrast']]
];
let TH = THEMES.manset, TH_KEY = 'manset';
function pickTheme(){
  let pool = THEME_KEYS;
  const gn = (M.genres || '').toLowerCase(); if (gn){ const m = GENRE_TH.find(x => x[0].test(gn)); if (m) pool = m[1]; }
  TH_KEY = S.theme === 'oto' ? pool[strHash(M.key || 'idle') % pool.length] : (THEMES[S.theme] ? S.theme : 'manset');
  TH = THEMES[TH_KEY];
}
function basePal(li){
  // otomatik tema ya da albüm renkleri: renkler çalan şarkının kapağından (yazı tipi temadan)
  if (S.theme === 'oto' && M.colors && M.colors.bg) return {bg: M.colors.bg, fg: M.colors.fg, ac: M.colors.ac};
  const n = TH.perLine ? TH.bg.length : 1, k = TH.perLine ? ((li || 0) % n + n) % n : 0;
  return {bg: TH.bg[k], fg: TH.fg[k], ac: TH.ac[k]};
}
// nakarat satırı mı (satır başına bir kez hesaplanır)
function isChorusLi(li){ const lw = lineWords[li]; if (!lw) return false; if (lw._ch === undefined) lw._ch = chorusSet.has(lineKey(lw)); return lw._ch; }
// renk bloğu silme açıkken nakarat ters renklerle gelir (zemin ↔ yazı); vurgu yeni zeminde seçilmiyorsa eski zemin rengi
function invPal(p){ return {bg: p.fg, fg: p.bg, ac: contrast(p.ac, p.fg) >= 2 ? p.ac : p.bg}; }
function pal(li){
  const p = basePal(li);
  return S.wipe && !TH.film && mode === 'lyrics' && li != null && isChorusLi(li) ? invPal(p) : p;   // film: nakarat ters renge dönmez
}
const pre = () => pal(curLine);
// yazı tipi sabit: Big Shoulders Display (manşet fontu; 400/500/800/900 gömülü). Tema yalnız kalınlığı belirler; eğik ve karışık font kullanılmaz.
const bsW = w => w >= 850 ? 900 : w >= 650 ? 800 : w >= 450 ? 500 : 400;
const msFont = w => bsW(w) + ' 100px "Big Shoulders Display", "Arial Narrow", Impact, sans-serif';
const fontStr = sm => TH.film ? '400 100px "Gloock", Georgia, "Times New Roman", serif' : msFont(sm ? 500 : 900);
const fontList = () => [fontStr(false), fontStr(true)];

/* ---------- müzik enerjisi (uzun pencere, şarkının kendi aralığına göre 0–1) ---------- */
const EN = {s: .4, max: .6, min: .2};
function energy(){
  const i = clamp(L.intensity, 0, 1.5);
  return L.packets < 30 ? .5 : clamp((EN.s - EN.min) / Math.max(.12, EN.max - EN.min), 0, 1) * .8 + clamp(i, 0, 1) * .2;
}
function energyTick(dt){
  const k = Math.min(1, dt / 2.5);
  EN.s += (L.intensity - EN.s) * k;
  EN.max = Math.max(EN.s, EN.max - dt * .01); EN.min = Math.min(EN.s, EN.min + dt * .01);
}

/* ---------- sahne stilleri ---------- */
// tier: 0 sakin (kıta), 1 yükseliş, 2 nakarat/patlama
const STYLES = {
  sakin:   {tier: 0}, // bulanıklıktan beliren, hafif yükselen kelimeler; yavaş itme
  daktilo: {tier: 0}, // harf harf yazılır, imleç
  dolan:   {tier: 0, tier2: 1}, // satır içi boş (kontur) görünür, söylenen kelime soldan dolar (karaoke)
  poster:  {tier: 1}, // poster gibi yığılır, kelimeler sırayla iki yandan kayar
  tabela:  {tier: 1}, // havaalanı tabelası: harfler yatay eksende dönerek açılır (3D)
  donus:   {tier: 1, tier2: 2}, // blok 3D kart gibi dönerek gelir, kelimeler patlar
  dusen:   {tier: 2}, // kelimeler yukarıdan düşer, sekerek oturur
  dev:     {tier: 2, single: true}, // nakarat: tek dev kelime, öncekisi kameranın içinden geçer, zemin vuruşta döner
  bukum:   {tier: 1, tier2: 2}, // harfler zarfa göre bükülür: ortası şişkin, kenarları basık
  perspektif: {tier: 1, tier2: 0}, // düzlem geriye yatar, yazı kaçış noktasına doğru daralır
  kontur:  {tier: 0, tier2: 1}, // önce içi boş kontur, söylenince alttan dolar
  glitch:  {tier: 2, tier2: 1}, // yatay dilimler kayarak ve renk kanalları ayrılarak girer
  tekrar:  {tier: 1, tier2: 2, single: true}, // stomp: kelime ortada dolu, üstünde ve altında kontur kopyaları
  kesik:   {tier: 1, tier2: 2}, // kelime çapraz kesilir, iki yarı zıt yönden kayıp birleşir
  halka:   {tier: 1, tier2: 2, whole: true}, // satır dönen 3D halkaya sarılır; arkadaki harfler ters ve soluk
  serit:   {tier: 2, whole: true}, // satır çapraz şeritlerde tekrar eder, şeritler ters yönlere akar
  patlama: {tier: 2, tier2: 1}, // harfler dağınık 3D konumlardan dönerek toplanır
  maske:   {tier: 0, tier2: 1}, // kelime görünmez bir çizginin arkasından yükselir, altında vurgu çizgisi çekilir
  // kelime bazlı efektler
  derin:   {tier: 2, tier2: 1}, // kelime derinden (kameranın karşısından) hızla yerine uçar
  esnek:   {tier: 1, tier2: 2}, // ezilip uzayan yay: basık gelir, uzar, sönümlü salınımla oturur
  kabarcik:{tier: 1, tier2: 0}, // harfler sırayla sıfırdan şişerek çıkar
  rulet:   {tier: 1, tier2: 0}, // her harf slot makinesi makarası gibi döner ve yerine kilitlenir
  sarkac:  {tier: 0, tier2: 1}, // kelime sol üst köşesinden asılı gibi sallanarak oturur
  dilim:   {tier: 2, tier2: 1}, // dikey dilimler sırayla yukarıdan ve aşağıdan kayıp birleşir
  neon:    {tier: 0, tier2: 2}, // neon tabela gibi titreşerek yanar
  coz:     {tier: 0, tier2: 1}, // şifre çözme: rastgele harfler soldan sağa doğru harflere dönüşür
  kilit:   {tier: 1, tier2: 2}, // editoryal kilit: dev küçük harfli ana kelime, üstünde küçük satır, altta imza
  hiz:     {tier: 2, tier2: 1}, // kelime hızla kayıp gelir: çizgi film gibi uzar, arkasında hız çizgileri
  origami: {tier: 1, tier2: 0}, // harfler kâğıt gibi: önce alt yarı kalkar, sonra üst yarı katlanmışken açılır
  duman:   {tier: 0, tier2: 1}, // harfler yukarıda dalgalanan soluk kopyalardan süzülerek yerine iner
  murekkep:{tier: 1, tier2: 0}, // kelime, birkaç noktadan yayılan mürekkep lekelerinin içinden görünür
  elyazisi:{tier: 0, tier2: 1}, // harflerin konturu sırayla çizilir, çizilen harf ardından dolar
  // GSAP 3D stilleri (DOM katmanı, bkz. G3STYLE)
  kup:     {tier: 2, tier2: 1, single: true, dom: true, noIcon: true}, // kelimeler dönen küpün yüzlerinde, küp kelime başına yuvarlanır
  koridor: {tier: 2, tier2: 1, dom: true}, // harfler derinden sırayla uçar, biten satır kameranın yanından geçer
  sayfa:   {tier: 0, tier2: 1, dom: true}, // satır kâğıt sayfası gibi kenarından açılır, kelimeler kalkar, sayfa çevrilir
  sarmal:  {tier: 1, tier2: 2, dom: true, noIcon: true}, // harfler dönen sarmal silindirde, söylenen kelime öne döner
  toplanma:{tier: 1, tier2: 2, dom: true}, // uzayda süzülen soluk harfler söylenince dönerek yerine kilitlenir
  pano:    {tier: 1, tier2: 0, dom: true}, // havaalanı tabelası: harfler takla atarak başka harflerden geçip oturur
  yildiz:  {tier: 1, tier2: 2, dom: true, bg: 'parcacik'}, // harfler yıldız gibi derinde parlar, söylenince sarmal çizerek yerine akar
  arazi:   {tier: 1, tier2: 0, dom: true, bg: 'zemin', noIcon: true}, // kelimeler zeminde yatık, sırası gelen kalkar; kamera kelimeden kelimeye ileri uçar
  // mekân sahneleri (arka plan 'sehir', 'liman', 'stadyum', 'otoyol', 'metro'): satır mekânın bir yüzeyine yazılır; 2D tuvalde ve yazı katmanında çizilmez (bkz. 14-sehir.js)
  sehir:   {tier: 1, dom: true, city: true, bg: 'sehir', auto: false, noIcon: true},
  film:    {tier: 0, auto: false}, // film teması: harfler bulanıklıktan tek tek belirir (bkz. drawFilm)
  rap:     {tier: 2, single: true, auto: false} // hızlı satır: kelimeler tek tek sert kesmeyle çakılır (otomatik algılanır)
};
if (!HAS_G3) for (const k in STYLES) if (STYLES[k].dom) STYLES[k].auto = false;
// noIcon: kelimeleri yerleşimden başka yere taşıyan 3D stiller; nesne çizimleri tuvalde eski yerde kalacağı için çizilmez
const STYLE_KEYS = Object.keys(STYLES);
// menüdeki animasyon türleri: benzer stiller tek kategoride (seçilince otomatik seçim yalnız bu havuzdan yapılır)
const CATS = {
  sade:  ['sakin', 'daktilo', 'dolan', 'maske', 'kontur', 'sarkac', 'duman', 'elyazisi'],
  kayan: ['poster', 'dusen', 'hiz', 'derin', 'esnek'],
  harf:  ['kabarcik', 'rulet', 'coz', 'neon', 'origami', 'dilim', 'tabela', 'murekkep'],
  uc:    ['donus', 'halka', 'perspektif', 'bukum', 'kup', 'koridor', 'sayfa', 'sarmal', 'toplanma', 'pano', 'yildiz', 'arazi'],
  sert:  ['glitch', 'kesik', 'patlama', 'tekrar', 'dev', 'serit', 'kilit']
};
const catPool = () => S.cat && CATS[S.cat] ? CATS[S.cat] : null;
// kelime başına karışık animasyon: satırın stili yerleşimi ve kamerayı belirler, her kelime girişini bu havuzdan ayrı seçer
// (dolan, dev, tekrar, kilit, rap, halka, şerit, perspektif, büküm satırın bütününe bağlı olduğu için karışmaz)
const MIX = ['sakin', 'daktilo', 'poster', 'tabela', 'dusen', 'derin', 'hiz', 'esnek', 'kabarcik', 'rulet', 'sarkac', 'dilim', 'neon', 'coz', 'origami', 'kesik', 'glitch', 'patlama', 'maske', 'kontur', 'donus', 'duman', 'murekkep', 'elyazisi'];
// nakarat: gösterişli stiller; aynı nakarat satırı şarkı boyunca hep aynı stille gelir (şarkının yapısı hissedilir)
const CHORUS_STYLES = ['dev', 'tekrar', 'serit', 'halka', 'donus', 'glitch', 'kesik', 'bukum', 'patlama', 'derin', 'esnek', 'dilim', 'neon', 'kilit', 'hiz', 'kup', 'koridor', 'sarmal', 'toplanma', 'yildiz'];
let prevStyle = '', USE = {}, useKey = '', CHS = {}; // USE: şarkı boyunca stil kullanım sayıları, CHS: nakarat satırı → stil
function chooseStyle(li, lw, isChorus){
  if (useKey !== M.key){ useKey = M.key; USE = {}; CHS = {}; } // yeni şarkıda sayaç sıfırlanır
  const seh = sehirOn();
  if (seh && sehIsPlace(li)) return 'sehir'; // mekân sahnesi açıkken satır mekânın yüzeyinde (karışık düzende yalnız mekân bölümlerinin satırları)
  if (TH.film) return 'film';
  // rap modu: satırda kelimeler saniyede ~4'ten sık geliyorsa okunur kalsın diye tek tek sert kesme
  if (S.rap && mode !== 'idle' && lw.length >= 4){ const iv = (lw[lw.length - 1].t - lw[0].t) / (lw.length - 1); if (iv > 0 && iv < .24) return 'rap'; }
  const lk = isChorus && mode !== 'idle' ? lineKey(lw) : '';
  if (lk && CHS[lk] && !(CHS[lk] === 'dev' && lw.length > 7)) return CHS[lk];
  // kategori seçiliyse yalnız onun stilleri; art arda aynı stil gelmez
  let pool = (catPool() || STYLE_KEYS).filter(k => STYLES[k].auto !== false);
  if (seh) pool = pool.filter(k => !STYLES[k].dom); // mekân açıkken ana sahne satırları 2D tuvalde: 3D yazı katmanı mekânın kamerasıyla çakışır
  if (!pool.length) pool = ['poster'];
  if (lk){ const f = pool.filter(k => CHORUS_STYLES.includes(k)); if (f.length) pool = f; }
  let cands = pool.filter(k => k !== prevStyle);
  if (mode === 'idle') cands = ['sakin', 'tabela', 'dolan', 'poster', 'donus', 'maske'].filter(k => k !== prevStyle);
  if (lw.length > 7) cands = cands.filter(k => k !== 'dev');
  if (!cands.length) cands = pool.length ? [pool[0]] : ['poster'];
  // ruh hali: o anki enerjiye uyan seviyedeki stiller öne çıkar; az gösterilmiş stiller de (her stil sırayla gelir)
  const e = energy(), want = e < .35 ? 0 : e < .7 ? 1 : 2, least = Math.min(...cands.map(k => USE[k] || 0));
  const score = k => { const s = STYLES[k], d = Math.min(Math.abs(s.tier - want), s.tier2 != null ? Math.abs(s.tier2 - want) : 9);
    // kelime bazlı efektler öncelikli: bütün satırı tek parça oynatan stiller seyrek gelir
    // 3D arka plan açıkken ona uyan stil (galaksi → yildiz, arazi → arazi) üç kat sık gelir
    return 1 / (1 + d * 1.6) * (s.whole ? .2 : 1) * (s.bg && B3.want && B3.kind === s.bg ? 3 : 1) * ((USE[k] || 0) === least ? 1 : (USE[k] || 0) === least + 1 ? .3 : .05); };
  let tot = 0; const sc = cands.map(k => tot += score(k));
  const r = Math.random() * tot, pick = cands[Math.max(0, sc.findIndex(v => v >= r))];
  USE[pick] = (USE[pick] || 0) + 1;
  if (lk) CHS[lk] = pick;
  return pick;
}

// ===== src/07-dizilis.js =====
/* ---------- satırlar ve yerleşim ---------- */
// blocks[li]: satır başına blok, gerektiğinde (satır başlamadan hemen önce) o anki enerjiyle kurulur
let lineWords = [], chorusSet = new Set(), curLine = 0, lastBg = '', LS = null;
const lineKey = lw => lw.map(w => w.raw).join(' ').toLocaleLowerCase('tr').replace(/[^\p{L}\p{N} ]/gu, '');
function layoutReset(){ fxReset(); RLI = -1; WP = SPL = null; SPLS = VOX = 0; blocks = []; if (!words.length) lineWords = []; LS = {heading: 0, prevRot: 0}; prevStyle = ''; pickTheme(); ensureFont(); }
function inkOf(text){ const m = g.measureText(text), a = m.actualBoundingBoxAscent, d = m.actualBoundingBoxDescent; return {w: Math.max(1, m.width), asc: a > 0 ? a : 74, desc: d > 0 ? d : 4}; }
function layoutLine(lw){ lineWords[lw[0].li] = lw; } // kurulum tembel: ensureBlock
function relayoutFrom(list){
  words = list; lineWords = [];
  list.forEach((w, i) => { w.idx = i; (lineWords[w.li] = lineWords[w.li] || []).push(w); });
  // nakarat: şarkıda iki ve daha çok geçen satırlar
  const cnt = {}; lineWords.forEach(lw => { if (lw){ const k = lineKey(lw); cnt[k] = (cnt[k] || 0) + 1; } });
  chorusSet = new Set(Object.keys(cnt).filter(k => cnt[k] >= 2));
  layoutReset();
}
function relayout(){ words.forEach(w => w.text = up(w.raw)); const keepSet = chorusSet; relayoutFrom(words); chorusSet = keepSet; snapCam = true; }
relayoutHook = relayout;
function measureWords(lw, noSmall){
  let icN = 0;
  lw.forEach(w => {
    w.small = !noSmall && lw.length > 2 && [...w.text].length <= 3; w.rot = 0; w.rcx = w.rcy = null; w.colk = null; w.adv = 0; w.spr = null; w.shards = null; w.exK = 0;
    w.font = fontStr(w.small); g.font = w.font;
    const chars = [...w.text], offs = []; let acc = '';
    chars.forEach(c => { offs.push(g.measureText(acc).width); acc += c; });
    const ink = inkOf(w.text);
    w.chars = chars; w.offs = offs; w.w100 = ink.w; w.asc = ink.asc; w.desc = ink.desc;
    w.icon = S.icons && icN < 2 ? iconOf(w.raw) : null; if (w.icon) icN++;
    w.ix = w.icon ? w.asc * 1.05 + 30 : 0; w.icOn = false; // çizim payı (100 px yazı biriminde); yer ayrılan dizilişlerde icOn
  });
}
/* ---------- dizilişler (kinetik kompozisyon) ----------
   satir: eski düz sıralar. dikey: en uzun kelime 90° dönük, kalan kelimelerin sıra yığınının yanına kenetlenir (6+ kelimede
   ikinci dikey kelime öbür yanda). kamera: kelimeler okuma sırası yerine dağınık yerlerde, farklı boy ve açılarda durur;
   kamera her kelimeye ayrı uçup yakınlaşır (dönük kelimede yan yatar), satır sonunda geri çekilip bütün kompozisyonu gösterir.
   merdiven: her kelime öncekinin altında ve biraz sağında başlar (çapraz basamak).
   Dönük kelimenin kutusu (lx, y, w, h) dönmemiş hâlidir; dönüş kutunun merkezi etrafında çizimde uygulanır (w.rot, WR). */
let prevLayout = '';
function pickLayout(style, lw){
  if (style === 'film') return 'satir';
  if (lw.length < 2 || STYLES[style].single || STYLES[style].whole || style === 'kilit' || style === 'bukum' || style === 'tekrar') return 'satir';
  const n = lw.length, iv = (lw[n - 1].t - lw[0].t) / (n - 1), camOk = iv >= .45 && n <= 6;
  const tot = lw.reduce((a, w) => a + w.w100, 0), mx = Math.max(...lw.map(w => w.w100));
  // dikey kelime yalnız satırın ilk ya da son kelimesi olur (okuma sırası bozulmaz); uygun kenar kelimesi var mı
  const edgeOk = n >= 3 && [lw[0], lw[n - 1]].some(w => [...w.raw].length >= 4 && w.w100 < tot * .45);
  const stairOk = n <= 5 && mx < tot * .5;
  // GSAP katmanı kelime dönüşünü bilmez: kilit ya da merdiven
  if (STYLES[style].dom) return (S.layout === 'merdiven' || (S.layout === 'oto' && Math.random() < .3)) && stairOk ? 'merdiven' : 'satir';
  if (S.layout !== 'oto'){
    const ok = {kamera: camOk, dikey: edgeOk, merdiven: stairOk, satir: true}[S.layout];
    return ok ? S.layout : 'satir';
  }
  // otomatik: ağırlıklı rastgele, art arda aynı özel diziliş gelmez (kilit tekrar edebilir)
  const wt = {satir: 1.6, dikey: edgeOk ? 1 : 0, merdiven: stairOk ? .7 : 0, kamera: camOk ? .9 : 0};
  if (prevLayout && prevLayout !== 'satir') wt[prevLayout] = 0;
  let t = 0; for (const k in wt) t += wt[k];
  let r = Math.random() * t; for (const k in wt){ r -= wt[k]; if (r <= 0) return k; }
  return 'satir';
}
// Kilit (lockup): kelimeler okuma sırasıyla sıralara bölünür. Her satır rastgele bir çeşitle kurulur (okuma sırası ve
// çakışmama sabit, gerisi değişir): hizalama (iki yana yaslı / sola / sağa / orta / zikzak), vurgu (rastgele bir kelime
// kendi sırasında dev, kalanı küçük), istif (yan yana iki kısa kelime üst üste), eğim (sıralar zıt yönlere hafif yatık),
// kalınlık karşıtlığı (kısa kelimeler ince yazı tipiyle). Sıralara bölmenin iyi yollarından biri rastgele seçilir.
function lockOpts(rnd, dom){
  const r = rnd(), align = r < .28 ? 'justify' : r < .46 ? 'left' : r < .6 ? 'right' : r < .76 ? 'center' : 'stagger';
  // vpair: küçük kelime 90° dönük, yanındaki büyük kelimenin boyunca dikey; tiltAll: bütün blok belirgin eğik; colors: her kelime ayrı renk
  const tiltAll = !dom && rnd() < .3;
  return {align, emph: rnd() < .4, stack: rnd() < .4, tilt: !dom && !tiltAll && rnd() < .25, weight: rnd() < .35,
    vpair: !dom && rnd() < .5, tiltAll: tiltAll ? (rnd() < .5 ? -1 : 1) * (.12 + rnd() * .12) : 0, colors: rnd() < .55};
}
function lockup(ws, Wr, rnd, lead, o){
  o = o || {align: 'justify'};
  const n = ws.length, sp = 30, asp = clamp(cv.width / Math.max(1, cv.height), .6, 2.4), A = clamp(asp * .95, .75, 2.1);
  const sm = w => [...w.raw].length <= 3;
  // birimler: istif açıksa yan yana iki kısa kelime tek birim (üst üste, yarım boy)
  const units = [];
  for (let i = 0; i < n;){
    if (o.vpair && i + 1 < n && [...ws[i].raw].length <= 4 && [...ws[i + 1].raw].length >= 4 && rnd() < .75){ units.push({ws: [ws[i], ws[i + 1]], vpair: true}); i += 2; }
    else if (o.stack && n > 2 && i + 1 < n && sm(ws[i]) && sm(ws[i + 1])){ units.push({ws: [ws[i], ws[i + 1]], stack: true}); i += 2; }
    else { units.push({ws: [ws[i]]}); i++; }
  }
  units.forEach(u => {
    if (u.vpair){
      // dikey küçük kelimenin boyu büyük kelimenin yüksekliği kadar (en çok onun %45'i kalınlıkta)
      const [a, b] = u.ws, H = b.asc + b.desc; u.kv = Math.min(H / a.w100, H * .45 / (a.asc + a.desc)); u.thick = (a.asc + a.desc) * u.kv; u.gap = 14;
      u.w100 = u.thick + u.gap + b.w100 + (b.ix || 0); u.asc = b.asc; u.desc = b.desc; return;
    }
    u.w100 = u.stack ? Math.max(...u.ws.map(w => w.w100)) * .5 : u.ws[0].w100 + (u.ws[0].ix || 0); u.asc = Math.max(...u.ws.map(w => w.asc)); u.desc = Math.max(...u.ws.map(w => w.desc)); });
  if (units.some(u => u.vpair)) o.tilt = false; // dikey çift sıra eğimiyle birleşmez (bütün blok eğimi olur)
  const m = units.length;
  // vurgu: rastgele bir içerik kelimesi (≥4 harf) kendi sırasında, öbür sıralar küçük
  let em = -1;
  if (o.emph && m >= 3){ const c = units.map((u, k) => k).filter(k => !units[k].stack && !units[k].vpair && [...units[k].ws[0].raw].length >= 5); if (c.length) em = c[Math.floor(rnd() * c.length)]; }
  const pre = [0]; units.forEach((u, i) => pre.push(pre[i] + u.w100));
  const rowOf = (i, j) => { const seg = units.slice(i, j); return {i, j, w100: pre[j] - pre[i] + sp * (j - i - 1), asc: Math.max(...seg.map(u => u.asc)), desc: Math.max(...seg.map(u => u.desc))}; };
  const cands = [];
  const tryRows = rows => {
    let h = 0, smin = 1e9, smax = 0, pen = 0;
    rows.forEach((r, ri) => {
      const isEm = em >= 0 && r.i === em && r.j === em + 1;
      if (em >= 0 && !isEm && r.i <= em && r.j > em) pen += 50; // vurgulu kelime başkasıyla aynı sırada olmaz
      let sc = Wr / r.w100; if (sc > 3.4){ pen += (sc / 3.4 - 1) * 1.5; sc = 3.4; }
      if (isEm) sc = Math.min(sc, 2.3); // vurgulu kelime dev ama kadrajı taşırmaz
      if (em >= 0 && !isEm) sc *= .6;
      r.s = sc; if (!(em >= 0)){ smin = Math.min(smin, sc); smax = Math.max(smax, sc); }
      h += (r.asc + r.desc) * sc + (ri ? r.asc * sc * lead : 0);
      const k = r.j - r.i;
      if (k === 1 && !units[r.i].stack && !units[r.i].vpair && sm(units[r.i].ws[0]) && m > 1) pen += 2;
      if (k > 4) pen += (k - 4) * .8;
    });
    pen += Math.pow(Math.log((Wr / h) / A), 2) * 4;
    if (smax) pen += Math.pow(Math.max(0, Math.log(smax / smin / 2.4)), 2) * 6;
    cands.push({rows: rows.map(r => Object.assign({}, r)), pen});
  };
  if (m > 12){ const rows = []; for (let i = 0; i < m; i += 3) rows.push(rowOf(i, Math.min(m, i + 3))); tryRows(rows); }
  else { const rec = (i, rows) => { if (i === m){ tryRows(rows); return; } for (let j = i + 1; j <= Math.min(m, i + 5); j++){ rows.push(rowOf(i, j)); if (rows.length <= 6) rec(j, rows); rows.pop(); } }; rec(0, []); }
  // iyi bölmelerden rastgele biri (en iyiye yakın olanlar, iyi olan daha olası)
  cands.sort((a, b) => a.pen - b.pen);
  const good = cands.filter(c => c.pen <= cands[0].pen + .9).slice(0, 6);
  let tw = 0; good.forEach(c => tw += 1 / (1 + c.pen - cands[0].pen)); let rr = rnd() * tw, best = good[0];
  for (const c of good){ rr -= 1 / (1 + c.pen - cands[0].pen); if (rr <= 0){ best = c; break; } }
  const boxes = []; let y = 0;
  best.rows.forEach((r, ri) => {
    let sc = r.s;
    const isEm = em >= 0 && r.i === em && r.j === em + 1;
    if (o.align !== 'justify' && !isEm) sc *= .8 + rnd() * .2;          // hizasız çeşitlerde sıra boyları biraz oynar
    if (ri) y += r.asc * sc * lead;
    const rowW = r.w100 * sc, Hr = (r.asc + r.desc) * sc, free = Wr - rowW;
    const al = isEm ? 'center' : o.align;
    const x0 = al === 'left' ? free * rnd() * .15 : al === 'right' ? free * (1 - rnd() * .15) : al === 'stagger' ? (ri % 2 ? free : 0) : free / 2;
    const ang = o.tilt ? (ri % 2 ? 1 : -1) * (.035 + rnd() * .05) : 0, rc = [x0 + rowW / 2, y + Hr / 2];
    let x = x0;
    for (let q = r.i; q < r.j; q++){
      const u = units[q], uw = u.w100 * sc;
      if (u.vpair){
        const [a, b] = u.ws, bs = y + r.asc * sc, bcy = bs + (b.desc - b.asc) * sc / 2, as = u.kv * sc;
        const abw = a.w100 * as, abh = (a.asc + a.desc) * as, acx = x + u.thick * sc / 2;
        a.icOn = false;
        boxes.push({w: a, s: as, rot: -Math.PI / 2, cx: acx, cy: bcy, bw: abw, bh: abh, base: bcy - (a.desc - a.asc) * as / 2, bb: [x, bcy - abw / 2, x + abh, bcy + abw / 2]});
        const bx = x + (u.thick + u.gap) * sc, bbw = b.w100 * sc, bwT = (b.w100 + (b.ix || 0)) * sc; b.icOn = !!b.icon;
        boxes.push({w: b, s: sc, rot: 0, cx: bx + bbw / 2, cy: bcy, bw: bbw, bh: (b.asc + b.desc) * sc, base: bs, bb: [bx, bs - b.asc * sc, bx + bwT, bs + b.desc * sc]});
        x += uw + sp * sc; continue;
      }
      const parts = u.stack ? u.ws.map((w, k) => ({w, s: sc * .5, base: y + Hr * .5 * k + u.asc * sc * .5})) : [{w: u.ws[0], s: sc, base: y + r.asc * sc}];
      parts.forEach(p => {
        const w = p.w, bw = w.w100 * p.s, top = p.base - w.asc * p.s, bot = p.base + w.desc * p.s;
        const bwT = u.stack ? bw : (w.w100 + (w.ix || 0)) * p.s; w.icOn = !u.stack && !!w.icon;
        const box = {w, s: p.s, rot: ang, cx: x + bw / 2, cy: (top + bot) / 2, bw, bh: bot - top, base: p.base, rc: ang ? rc : null};
        if (bwT > bw) box.bb = [x, top, x + bwT, bot];
        if (ang){ // eğik sıranın çerçevesi (sığdırma için)
          let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9; const c = Math.cos(ang), sn = Math.sin(ang);
          for (const [px, py] of [[x, top], [x + bwT, top], [x + bwT, bot], [x, bot]]){ const dx = px - rc[0], dy = py - rc[1], X = rc[0] + dx * c - dy * sn, Y = rc[1] + dx * sn + dy * c; a0 = Math.min(a0, X); a1 = Math.max(a1, X); b0 = Math.min(b0, Y); b1 = Math.max(b1, Y); }
          box.bb = [a0, b0, a1, b1];
        }
        boxes.push(box);
      });
      x += uw + sp * sc;
    }
    y += Hr * (ang ? 1.12 : 1);
  });
  if (o.tiltAll){
    const g0 = o.tiltAll, c = Math.cos(g0), sn = Math.sin(g0), C = [Wr / 2, y / 2];
    for (const q of boxes){
      const dx = q.cx - C[0], dy = q.cy - C[1], nx = C[0] + dx * c - dy * sn, ny = C[1] + dx * sn + dy * c, sx = nx - q.cx, sy = ny - q.cy;
      const left = q.cx - q.bw / 2, right = q.bb && !q.rot ? q.bb[2] : q.cx + q.bw / 2; // çizim payı dahil
      q.cx = nx; q.cy = ny; q.base += sy; q.rot += g0; q.rc = null;
      // çerçeve: kutunun köşeleri kendi merkezinde toplam açıyla döner
      const t = q.rot, ct = Math.cos(t), st = Math.sin(t), L0 = left - (q.cx - sx), R0 = right - (q.cx - sx), T0 = -q.bh / 2, B0 = q.bh / 2;
      let a0 = 1e9, b0 = 1e9, a1 = -1e9, b1 = -1e9;
      for (const [px, py] of [[L0, T0], [R0, T0], [R0, B0], [L0, B0]]){ const X = q.cx + px * ct - py * st, Y = q.cy + px * st + py * ct; a0 = Math.min(a0, X); a1 = Math.max(a1, X); b0 = Math.min(b0, Y); b1 = Math.max(b1, Y); }
      q.bb = [a0, b0, a1, b1];
    }
  }
  // çok renk: her kelimeye paletten bir renk sırası (art arda aynısı yok); renk çizimde temadan türetilir
  if (o.colors){ let pv = -1; for (const w of ws){ let k = Math.floor(rnd() * 4); if (k === pv) k = (k + 1) % 4; w.colk = pv = k; } } else ws.forEach(w => w.colk = null);
  return {boxes, h: y};
}
// çok renkli paletten renk: yazı, vurgu ve vurgunun iki renk çemberi kardeşi; zeminden ayrışmayan renk yazı rengine doğru açılır
const MCC = {key: '', list: null};
function hueShift(hex, deg){
  const n = parseInt(hex.slice(1), 16); let r = (n >> 16) / 255, g2 = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g2, b), mn = Math.min(r, g2, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, sat = 0;
  if (d){ sat = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? ((g2 - b) / d + (g2 < b ? 6 : 0)) : mx === g2 ? (b - r) / d + 2 : (r - g2) / d + 4; h /= 6; }
  h = (h + deg / 360) % 1; sat = Math.max(sat, .65);
  const f = (p, q, t) => { t = (t + 1) % 1; return t < 1/6 ? p + (q - p) * 6 * t : t < .5 ? q : t < 2/3 ? p + (q - p) * (2/3 - t) * 6 : p; };
  const q2 = l < .5 ? l * (1 + sat) : l + sat - l * sat, p2 = 2 * l - q2, L2 = clamp(l, .45, .62);
  const q3 = L2 < .5 ? L2 * (1 + sat) : L2 + sat - L2 * sat, p3 = 2 * L2 - q3;
  const to = v => Math.round(clamp(v, 0, 1) * 255).toString(16).padStart(2, '0');
  return '#' + to(f(p3, q3, h + 1/3)) + to(f(p3, q3, h)) + to(f(p3, q3, h - 1/3));
}
function mcol(P, k){
  const key = P.bg + P.fg + P.ac;
  if (MCC.key !== key){
    MCC.key = key;
    MCC.list = [P.fg, P.ac, hueShift(P.ac, 125), hueShift(P.ac, 235)].map(c => { let x = c; for (let i = 0; i < 4 && contrast(x, P.bg) < 3; i++) x = mixHex(x, P.fg, .45); return x; });
  }
  return MCC.list[k % 4];
}
function composeLine(lw, lay, rnd, style){
  // kilit ve dikeyde tek yazı tipi (küçük kelimeler ayrı yazı tipine geçmez; boy farkını sıralar verir)
  const lo = lockOpts(rnd, STYLES[style] && STYLES[style].dom);
  if (lay === 'satir' || lay === 'dikey') measureWords(lw, !lo.weight);
  const n = lw.length, long = lw.reduce((m, w) => w.w100 > m.w100 ? w : m, lw[0]);
  lw.forEach(w => { w.rot = 0; w.k = (w.small ? .5 : 1) * (w === long ? 1.3 : 1); });
  const fp = (w, sc, rot) => { const fw = (w.w100 + (rot ? 0 : w.ix || 0)) * sc, fh = (w.asc + w.desc) * sc, c = Math.abs(Math.cos(rot)), sn = Math.abs(Math.sin(rot)); return [c * fw + sn * fh, sn * fw + c * fh]; };
  const boxes = [];
  if (lay === 'merdiven'){
    lw.forEach(w => { if (w.small) w.k = .72; });
    let x = 0, y = 0, span = 0; lw.forEach(w => span = Math.max(span, w.w100 * w.k)); span *= 2.1;
    lw.forEach((w, i) => {
      const sc = w.k, [bw, bh] = fp(w, sc, 0);
      if (i && x + bw > span) x = i % 2 ? bw * .08 : 0; // çok uzarsa basamak başa döner (zikzak)
      boxes.push({w, s: sc, rot: 0, cx: x + bw / 2, cy: y + bh / 2, bw, bh});
      x += bw * .42 + 20 * sc; y += bh * 1.04; // basamaklar arası küçük boşluk (üst üste binmez)
    });
  } else if (lay === 'kamera'){
    lw.forEach((w, i) => {
      const sc = w.k * (.75 + rnd() * .7), r = rnd();
      const rot = r < .3 ? (rnd() < .5 ? -1 : 1) * Math.PI / 2 : r < .55 ? (rnd() < .5 ? -1 : 1) * (.12 + rnd() * .18) : 0;
      const [bw, bh] = fp(w, sc, rot);
      if (!i){ boxes.push({w, s: sc, rot, cx: 0, cy: 0, bw, bh}); return; }
      const pb = boxes[i - 1], gap = 40 * sc, dirs = [[1, 0], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, 0], [0, -1]];
      let best = null, bd = 1e18;
      for (let k = 0; k < 18; k++){
        const d = dirs[Math.floor(rnd() * dirs.length)];
        const cx = pb.cx + d[0] * (pb.bw / 2 + bw / 2 + gap) + (d[0] ? 0 : (rnd() - .5) * pb.bw * .6);
        const cy = pb.cy + d[1] * (pb.bh / 2 + bh / 2 + gap) + (d[1] ? 0 : (rnd() - .5) * pb.bh * .6);
        const hit = boxes.some(q => Math.abs(q.cx - cx) < (q.bw + bw) / 2 + gap * .5 && Math.abs(q.cy - cy) < (q.bh + bh) / 2 + gap * .5);
        // çakışmasız ve toplu (kompozisyon dağılmasın) olan yer
        const sc2 = (hit ? 1e12 : 0) + Math.hypot(cx, cy * 1.5) + rnd() * 200;
        if (sc2 < bd){ bd = sc2; best = {cx, cy}; }
      }
      boxes.push({w, s: sc, rot, cx: best.cx, cy: best.cy, bw, bh});
    });
  } else if (lay === 'satir'){
    boxes.push(...lockup(lw, 1000, rnd, style === 'bukum' ? .6 : .16, lo).boxes);
  } else {
    // kenar dikeyi: satırın ilk kelimesi solda ya da son kelimesi sağda dikey (kitap sırtı gibi aşağıdan yukarı okunur);
    // kalan kelimeler kilit olarak yanında; dikey kelimenin boyu kilidin yüksekliği kadar
    const tot = lw.reduce((a, w) => a + w.w100, 0), ok = w => [...w.raw].length >= 4 && w.w100 < tot * .45;
    const first = ok(lw[0]), last = ok(lw[n - 1]);
    const left = first && (!last || rnd() < .5), v = left ? lw[0] : lw[n - 1], rest = left ? lw.slice(1) : lw.slice(0, -1);
    lo.tilt = false; lo.tiltAll = 0; // kenar dikeyi kendi açısında kalır
    const Wr = 1000, L = lockup(rest, Wr, rnd, .16, lo), Hs = Math.max(L.h, 200);
    boxes.push(...L.boxes);
    const H = v.asc + v.desc, sc = Math.min(Hs / v.w100, Wr * .4 / H), rot = -Math.PI / 2;
    const [bw, bh] = fp(v, sc, rot), gap = Math.max(40, bw * .22);
    boxes.push({w: v, s: sc, rot, cx: left ? -gap - bw / 2 : Wr + gap + bw / 2, cy: Hs / 2, bw, bh});
  }
  // çok renk bütün dizilişlerde (kilit kendi sırasında atadı; kalan kelimeler)
  if (lo.colors){ let pv = -1; for (const w of lw){ if (w.colk == null){ let k = Math.floor(rnd() * 4); if (k === pv) k = (k + 1) % 4; w.colk = k; } pv = w.colk; } }
  // merdiven/kamera: çizim payı kutunun sağında; metin merkezi sola kayar
  if (lay === 'merdiven' || lay === 'kamera') boxes.forEach(q => { const ix = q.rot ? 0 : (q.w.ix || 0); q.w.icOn = !!(ix && q.w.icon); if (ix){ q.bb = [q.cx - q.bw / 2, q.cy - q.bh / 2, q.cx + q.bw / 2, q.cy + q.bh / 2]; q.cx -= ix * q.s / 2; } });
  // blok genişliğine sığdır (yükseklik ölçülü kalsın; kamera dizilişinde kamera zaten kelimeye gider)
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  boxes.forEach(q => { const bb = q.bb || [q.cx - q.bw / 2, q.cy - q.bh / 2, q.cx + q.bw / 2, q.cy + q.bh / 2]; x0 = Math.min(x0, bb[0]); y0 = Math.min(y0, bb[1]); x1 = Math.max(x1, bb[2]); y1 = Math.max(y1, bb[3]); });
  let k = W / Math.max(1, x1 - x0); const hMax = W * 1.25;
  if ((y1 - y0) * k > hMax && lay !== 'kamera') k = hMax / (y1 - y0);
  const ox = (W - (x1 - x0) * k) / 2;
  boxes.forEach(q => {
    const w = q.w, sc = q.s * k, cx = (q.cx - x0) * k + ox, cy = (q.cy - y0) * k;
    w.s = sc; w.rot = q.rot; w.w = w.w100 * sc; w.h = (w.asc + w.desc) * sc; w.lx = cx - w.w / 2; w.row = 0;
    if (q.rc){ w.rcx = (q.rc[0] - x0) * k + ox; w.rcy = (q.rc[1] - y0) * k; } else w.rcx = w.rcy = null;
    if (q.base != null){ w.base = (q.base - y0) * k; w.y = w.base - w.asc * sc; } else { w.y = cy - w.h / 2; w.base = w.y + w.asc * sc; }
  });
  return (y1 - y0) * k;
}
function ensureBlock(li){
  if (blocks[li] || !lineWords[li]) return blocks[li];
  if (!blocks[li - 1] && blocks.some(Boolean)){ blocks = []; LS = {heading: 0, prevRot: 0}; } // atlandı: dünyayı sıfırla
  const lw = lineWords[li], rnd = rngFrom(0x9E3779B1 ^ Math.imul(li + 1, 7919) ^ strHash(M.key || ''));
  const isChorus = chorusSet.has(lineKey(lw));
  const style = chooseStyle(li, lw, isChorus); prevStyle = style;
  let h, cap = null, lay = 'satir';
  if (style === 'kilit'){
    // editoryal kilit dizgisi: satırın en uzun kelimesi dev ve küçük harf, kalanı küçük yazıyla onun x-yüksekliğinin
    // üstündeki boşluğa sağa yaslı oturur; altta minik imza (sanatçı ® yıl). Satırın son kelimesiyse sonuna nokta.
    let bi = 0; lw.forEach((w, i) => { if ([...w.raw].length >= [...lw[bi].raw].length) bi = i; });
    lw.forEach((w, i) => { w.big = i === bi; w.text = w.raw.toLocaleLowerCase(UPL) + (w.big && i === lw.length - 1 && !/[.!?,…]$/.test(w.raw) ? '.' : ''); });
    measureWords(lw, true);
    const big = lw[bi], rest = lw.filter(w => !w.big);
    g.font = fontStr(false); const xh = g.measureText('x').actualBoundingBoxAscent || big.asc * .7;
    const sb = Math.min(W / big.w100, 4.2), yB = 0;
    // küçük sıra: yüksekliği dev kelimenin çıkıntı payına (asc − x) sığar, genişliği bloğun en çok %78'i
    const sp = 26, rw100 = rest.reduce((s, w) => s + w.w100, 0) + sp * Math.max(0, rest.length - 1);
    const rAsc = rest.length ? Math.max(...rest.map(w => w.asc)) : 0;
    big.s = sb; big.w = big.w100 * sb; big.lx = (W - big.w) / 2;
    const fitH = rest.length ? Math.max(.25, (big.asc - xh) * sb * .78 / Math.max(1, rAsc)) : 0;
    // küçük satır, ana kelimede çıkıntısız harflerin (x-yüksekliğinde kalanların) en geniş aralığının üstüne oturur
    g.font = big.font; let run = null, cur = null;
    big.chars.forEach((ch, i) => {
      const short = ch === '.' || (g.measureText(ch).actualBoundingBoxAscent || 0) < xh * 1.3;
      if (short){ if (!cur) cur = {i0: i, i1: i}; else cur.i1 = i; } else cur = null;
      if (cur){ const x0 = big.offs[cur.i0], x1 = (cur.i1 + 1 < big.chars.length ? big.offs[cur.i1 + 1] : big.w100); if (!run || x1 - x0 >= run.w * .95) run = {x0, x1, w: x1 - x0}; }
    });
    let ss = fitH, sBase = yB - xh * sb * 1.1, right = W * .985;
    const spanW = run ? run.w * sb : 0;
    if (rest.length && spanW > big.w * .28 && spanW * .96 / rw100 > fitH * .45){
      ss = Math.min(fitH, spanW * .96 / rw100); right = big.lx + run.x1 * sb - spanW * .02;
    } else if (rest.length){
      // aralık yoksa ana kelimenin tamamen üstünde (çıkıntıların da üstünde)
      ss = Math.min(fitH * 1.2, W * .78 / rw100); sBase = yB - big.asc * sb - (big.asc + big.desc) * sb * .05;
    }
    const rowW = rw100 * ss;
    let x = right - rowW;
    rest.forEach(w => { w.s = ss; w.lx = x; w.base = sBase; w.y = sBase - w.asc * ss; w.h = (w.asc + w.desc) * ss; w.w = w.w100 * ss; w.row = 0; x += (w.w100 + sp) * ss; });
    big.base = yB; big.y = yB - big.asc * sb; big.h = (big.asc + big.desc) * sb; big.row = 1;
    let top = Math.min(big.y, ...rest.map(w => w.y)), bottom = big.y + big.h;
    const who = ''; // şarkı/sanatçı adı ekrana yazılmaz (kart gösteriyor)
    if (who){
      const ct = who + ' ® ' + new Date().getFullYear(); g.font = fontStr(false); const cm = inkOf(ct), cs = sb * .085;
      cap = {text: ct, s: cs, x: W * .985 - cm.w * cs, base: bottom + cm.asc * cs + big.h * .03};
      bottom = cap.base + cm.desc * cs;
    }
    // bloğun üstü 0 olacak şekilde kaydır
    lw.forEach(w => { w.y -= top; w.base -= top; }); if (cap) cap.base -= top;
    h = bottom - top;
  } else { lw.forEach(w => w.big = false); measureWords(lw); }
  if (style === 'kilit'){ /* yukarıda yerleşti */ }
  else if (STYLES[style].single){
    // her kelime tek başına bloğu doldurur, hepsi aynı yerde (biri çıkarken öteki gelir)
    let hmax = 0;
    lw.forEach(w => { w.s = Math.min(W / w.w100, 4.2); w.w = w.w100 * w.s; w.h = (w.asc + w.desc) * w.s; hmax = Math.max(hmax, w.h); });
    lw.forEach(w => { w.lx = (W - w.w) / 2; w.y = (hmax - w.h) / 2; w.base = w.y + w.asc * w.s; w.row = 0; });
    h = hmax;
  } else if (style === 'film'){
    // film: kelimeler eşit boyda, ortalı sıralar (dikey ekranda 2–4, yatayda 1–3 sıra); sıralar sıkı aralıklı
    measureWords(lw, true);
    const sp = 30, tot = lw.reduce((q, w) => q + w.w100, 0) + sp * (lw.length - 1), asp = cv.width / Math.max(1, cv.height);
    const nr = clamp(Math.ceil(tot / (asp < .9 ? 480 : asp < 1.4 ? 900 : 1250)), 1, Math.min(4, lw.length)), lim = tot / nr * 1.12, rows = [];
    let cur = [], cw = 0;
    lw.forEach(w => { const add = (cur.length ? sp : 0) + w.w100; if (cur.length && cw + add > lim && rows.length < nr - 1){ rows.push(cur); cur = []; cw = 0; } cw += (cur.length ? sp : 0) + w.w100; cur.push(w); });
    rows.push(cur);
    const rwOf = rw => rw.reduce((q, w) => q + w.w100, 0) + sp * (rw.length - 1), s = Math.min(W * .9 / Math.max(...rows.map(rwOf)), 2.6);
    let y = 0;
    rows.forEach((rw, ri) => {
      const asc = Math.max(...rw.map(w => w.asc)), desc = Math.max(...rw.map(w => w.desc));
      if (ri) y -= (asc + desc) * s * .03;
      let x = (W - rwOf(rw) * s) / 2;
      rw.forEach(w => { w.s = s; w.lx = x; w.y = y; w.base = y + asc * s; w.h = (asc + desc) * s; w.w = w.w100 * s; w.row = ri; x += (w.w100 + sp) * s; });
      y += (asc + desc) * s;
    });
    h = y; lay = 'satir';
  } else if (!STYLES[style].whole && style !== 'bukum'){
    lay = pickLayout(style, lw); h = composeLine(lw, lay, rnd, style); prevLayout = lay;
  } else {
    // sıralar: en uzun kelime kadar genişlik dolana dek kelimeler yan yana; her sıra blok genişliğine yaslanır
    // ekran oranına göre sıra genişliği: dikey ekranda her kelime kendi sırasında (yazı büyür, yükseklik dolar),
    // ultra genişte daha çok kelime yan yana
    const asp = cv.width / Math.max(1, cv.height), wrapK = asp < .9 ? 0 : asp < 1.4 ? .75 : asp > 2.1 ? 1.7 : 1.08;
    const sp = 30, maxW = Math.max(...lw.map(w => w.w100)), rows = [];
    let cur = [], cw = 0;
    // baskın kelime (satırın yarısından uzun) kendi sırasında: kalanlar ayrı sırada tam genişliğe büyür (yoksa hepsi tek sırada minicik kalır)
    const tot100 = lw.reduce((q, w) => q + w.w100, 0), dom = lw.length > 1 && maxW > tot100 * .5 ? lw.find(w => w.w100 === maxW) : null;
    const rest = lw.filter(w => w !== dom), lim = !dom ? maxW * wrapK : rest.length <= 4 ? 1e9 : Math.max(...rest.map(w => w.w100)) * Math.max(2.2, wrapK * 2);
    lw.forEach(w => { const add = (cur.length ? sp : 0) + w.w100; if (cur.length && (cw + add > lim || w === dom || cur[cur.length - 1] === dom)){ rows.push(cur); cur = []; cw = 0; } cw += (cur.length ? sp : 0) + w.w100; cur.push(w); });
    rows.push(cur);
    let y = 0;
    rows.forEach((rw, ri) => {
      const rw100 = rw.reduce((s, w) => s + w.w100, 0) + sp * (rw.length - 1);
      const asc = Math.max(...rw.map(w => w.asc)), desc = Math.max(...rw.map(w => w.desc));
      const s = Math.min(W / rw100, 3.4), rowW = rw100 * s, x0 = rowW < W * .97 ? (ri % 2 ? W - rowW : 0) : 0;
      // bükülmede harfler yukarı uzar: sıralar arası açık
      if (ri) y += asc * s * (style === 'bukum' ? .6 : .14);
      let x = x0;
      rw.forEach(w => { w.s = s; w.lx = x; w.y = y; w.base = y + asc * s; w.h = (asc + desc) * s; w.w = w.w100 * s; w.row = ri; x += (w.w100 + sp) * s; });
      y += (asc + desc) * s;
    });
    h = y;
  }
  if (STYLES[style].whole) h = Math.max(h, style === 'halka' ? W * .3 : W * .8); // halka: kadraj ön yüze; şerit: bloğun tamamı
  if (style === 'sarmal') h = W * .45; // sarmal kendi tek sırasını kurar; satır sıralarının yüksekliği kamerayı gereksiz geri çekerdi
  if (style === 'tekrar'){ const ex = h * 1.3; lw.forEach(w => { w.y += ex; w.base += ex; }); h += 2 * ex; } // üst/alt konturlara yer
  lw.forEach(w => w.bi = li);
  // her kelime farklı animasyon (ayar kelimekarma)
  lw.forEach(w => { w.anim = null; w.g3a = null; });
  if (S.wordMix && MIX.includes(style)){ const cp = catPool(), mix = cp && cp.some(k => MIX.includes(k)) ? MIX.filter(k => cp.includes(k)) : MIX; let pv = style; lw.forEach(w => { const c = mix.filter(k => k !== pv); w.anim = pv = c[Math.floor(rnd() * c.length)]; }); }
  if (S.wordMix && STYLES[style].dom && style !== 'kup' && style !== 'sarmal'){ let pv = ''; lw.forEach(w => { const c = G3ENTER.filter(k => k !== pv); w.g3a = pv = c[Math.floor(rnd() * c.length)]; }); }
  // yön: düz ya da ±90° (klasik çevirme); hafif 3D eğim ve derinlik farkı
  let rot = 0;
  const fr = TH.film ? .15 : 1;   // film: düz, sakin kadraj
  if (!TH.film && blocks[li - 1] && rnd() < S.rot * .55) rot = (rnd() < .5 ? -1 : 1) * Math.PI / 2;
  if (rot && Math.abs(rot - LS.prevRot) < .01) rot = -rot;
  const yaw = (rnd() - .5) * .45 * S.rot * fr, pitch = (rnd() - .5) * .25 * S.rot * fr;
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const hw = (Math.abs(cs) * W + Math.abs(sn) * h) / 2, hh = (Math.abs(sn) * W + Math.abs(cs) * h) / 2;
  let cx = 0, cy = 0;
  const pb = blocks[li - 1];
  if (pb && !TH.film){   // film: bütün satırlar aynı yerde, kamera yerinde kalır (satır yerinde değişir)
    const gap = W * .25, side = rnd() < .5 ? 1 : -1, tall = cv.height > cv.width * 1.1;
    // dikey ekran: satırlar alt alta akar (ekranın yüksekliği kullanılır)
    if (tall && Math.abs(Math.sin(LS.heading)) < .5) LS.heading = Math.PI / 2;
    const order = tall ? [0, 2, side, -side] : rnd() < .45 ? [0, side, -side, 2] : [side, 0, -side, 2];
    const others = blocks.filter(Boolean);
    const free = (nx, ny) => !others.some(b => Math.abs(b.cx - nx) < b.hw + hw + gap * .6 && Math.abs(b.cy - ny) < b.hh + hh + gap * .6);
    let placed = false;
    for (const k of [0, 1, 2, 3.5, 6, 10]){
      for (const o of order){
        const hd = LS.heading + o * Math.PI / 2, dx = Math.round(Math.cos(hd)), dy = Math.round(Math.sin(hd));
        const dist = (dx ? pb.hw + hw : pb.hh + hh) + gap + k * W * .45, nx = pb.cx + dx * dist, ny = pb.cy + dy * dist;
        if (free(nx, ny)){ cx = nx; cy = ny; LS.heading = hd; placed = true; break; }
      }
      if (placed) break;
    }
    if (!placed){ cx = pb.cx + W * 30; cy = pb.cy; }
  }
  LS.prevRot = rot;
  // düzlem eksenleri: U yazı yönü, V aşağı, N okurdan uzağa (dünya: y aşağı, z ileri)
  let U = [cs, sn, 0], V = [-sn, cs, 0], N = [0, 0, 1];
  if (yaw){ U = vrot(U, V, yaw); N = vrot(N, V, yaw); }
  if (pitch){ V = vrot(V, U, pitch); N = vrot(N, U, pitch); }
  const C = [cx, cy, (rnd() - .5) * W * .5 * S.rot * fr];
  return blocks[li] = {li, style, words: lw, t0: lw[0].t, h, cx, cy, hw, hh, C, U, V, N, chorus: isChorus, cap, layout: lay, exit: lw.some(w => w.rot) ? '' : exitKind(style, rot)};
}
// çıkış efekti: satır biterken kum gibi savrulur, erir, domino gibi devrilir ya da cam gibi kırılır
let prevExit = '';
function exitKind(style, rot){
  if (STYLES[style].whole || STYLES[style].dom) return ''; // DOM stillerinin çıkışı kendi çizelgesinde
  if (S.exit === 'yok') return '';
  if (style === 'film') return S.exit === 'oto' ? '' : S.exit;   // film: varsayılan çıkış yavaş sönme (satır sonu efekti seçilirse o)
  // 90° dönük satırda erime ve domino yazının kendi "aşağısına", yani ekranda yana akar: yerine ekran yerçekimli kırılma
  if (S.exit !== 'oto') return rot && (S.exit === 'erime' || S.exit === 'domino') ? 'kirilma' : S.exit;
  // otomatik: art arda aynısı gelmez; sakin bölümde erime/kum, enerjik bölümde kırılma/domino öne çıkar; arada düz sönme
  const e = energy(), wt = {kum: 1, erime: e < .45 ? 1.6 : .7, domino: e > .4 ? 1.2 : .7, kirilma: e > .55 ? 1.6 : .6, buhar: e < .45 ? 1.3 : .5, piksel: e > .5 ? 1.2 : .5, yanma: .9, '': .9};
  const c = Object.keys(wt).filter(k => k !== prevExit || k === '');
  let tot = 0; c.forEach(k => tot += wt[k]);
  let r = Math.random() * tot, pick = '';
  for (const k of c){ r -= wt[k]; if (r <= 0){ pick = k; break; } }
  if (rot && (pick === 'erime' || pick === 'domino')) pick = Math.random() < .5 ? 'kum' : 'kirilma';
  prevExit = pick; return pick;
}
// blok yerel noktası (x sağa, y aşağı; 0..W, 0..h) → dünya
const bpt = (b, x, y, U, V) => vadd(b.C, vadd(vmul(U || b.U, x - W / 2), vmul(V || b.V, y - b.h / 2)));

// ===== src/08-kamera.js =====
/* ---------- kamera (3D, tek düğüm, kritik sönümlü yay) ---------- */
const CAM = {p: null, t: null, u: null, vp: [0,0,0], vt: [0,0,0], vu: [0,0,0], f: [0,0,1], r: [1,0,0], up: [0,-1,0], F: 1000, pull: 0};
const FOV = .9;
function activeIndex(T){
  let a = 0, b = words.length - 1, r = -1;
  while (a <= b){ const m = (a + b) >> 1; if (words[m].t <= T){ r = m; a = m + 1; } else b = m - 1; }
  return r;
}
// en fazla bir kelime önden hazırlık: sıradaki kelimenin satırı LEAD sn önce kurulur ve kamera yola çıkar;
// kelime yine tam zamanında belirir, eski satır kamera giderken ekranda kalır (boş ekran yok)
const LEAD = .28; // kamera vuruşa otursun diye çok az erken kalkar; fazlası eski satır çıkıp yeni gelmeden boş kare yapar
function frontIdx(T){ const ai = activeIndex(T), n = ai + 1; return n < words.length && T >= words[n].t - LEAD ? n : Math.max(0, ai); }
// şarkı sonu posteri: kamera bütün satırları tek kadraja alacak kadar geri çekilir (hafif yörüngeyle)
let POSTER = 0;
function posterGoal(T, VW, VH){
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const b of blocks) if (b){ x0 = Math.min(x0, b.cx - b.hw); x1 = Math.max(x1, b.cx + b.hw); y0 = Math.min(y0, b.cy - b.hh); y1 = Math.max(y1, b.cy + b.hh); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, asp = VW / VH;
  const d = Math.max((x1 - x0) / 2 / asp, (y1 - y0) / 2) / Math.tan(FOV / 2) * 1.12;
  const yo = Math.sin(T * .15) * .08, back = vrot([0, 0, -1], [0, 1, 0], yo);
  return {p: vadd([cx, cy, 0], vmul(back, d)), t: [cx, cy, 0], u: [0, -1, 0]};
}
function camGoal(T, VW, VH){
  if (POSTER > 0) return posterGoal(T, VW, VH);
  // sesten biraz önce kalk: hedef 0.12 sn ileriden seçilir
  // satır içinde kamera sıradaki kelimeye CAMLEAD sn önce döner (kelime söylenirken kadrajda olsun); satır geçişi LEAD ile
  let ai = frontIdx(T); { const a0 = activeIndex(T), nx = words[a0 + 1]; if (a0 >= 0 && nx && nx.li === words[a0].li && T >= nx.t - CAMLEAD) ai = a0 + 1; }
  const w = words[ai], b = ensureBlock(w.li);
  const single = STYLES[b.style].single || STYLES[b.style].whole || STYLES[b.style].dom || b.style === 'kilit';
  let f = mode === 'idle' || single || b.style === 'film' ? 0 : .15 + .35 * S.move, fk = .5, dW = W / 2;   // film: kamera bütün satırı tutar
  // kelime kelime kamera: her kelimeye tam odak; satırın son kelimesinden biraz sonra geri çekilip bütün kompozisyon
  CAMK = b.layout === 'kamera' && mode !== 'idle' ? 2.2 : 1.45; // okunurluk: kamera kelimeye/satıra çabuk varır
  if (b.layout === 'kamera' && mode !== 'idle'){ f = w.wi === b.words.length - 1 && T - w.t > .7 ? 0 : 1; fk = 1; dW = Math.max(w.w * .62, W * .2); }
  // merdiven uzun bir çapraz: kamera basamakları izler (söylenen kelime ve çevresi kadrajda), satır sonunda bütün merdiven
  else if (b.layout === 'dikey' && mode !== 'idle') f = .1;
  else if (b.layout === 'satir' && mode !== 'idle' && b.words.length > 1) f = Math.min(f, .24); // kilit bir bütün: sıraya fazla yakınlaşıp üst/alt sırayı kesme
  else if (b.layout === 'merdiven' && mode !== 'idle'){ f = w.wi === b.words.length - 1 && T - w.t > .7 ? 0 : .8; fk = 1; dW = Math.max(w.w * .75, W * .38); }
  // kelime kelime kamerada dönük kelimeye gelince kamera yan yatar (kelime ekranda yatay okunur)
  const roll = b.layout === 'kamera' && f > 0 && w.rot ? w.rot : 0, swap = Math.abs(Math.sin(roll)) > .7;
  const fx = lerp(W / 2, w.lx + w.w / 2, f * fk), fy = lerp(b.h / 2, w.y + w.h / 2, f);
  const tgt = bpt(b, fx, fy);
  // bölünmüş ekranda ana sahne sağ yarıya sığar
  const tan = Math.tan(FOV / 2), asp = VW / (1 + SPLS) / (VH * (VOY ? .82 : 1));
  const marg = asp < .9 ? 1.14 : 1.25; // dikey ekranda dar kenar boşluğu (yazı genişliğe dayalı, büyük kalsın)
  const dBlock = (swap ? Math.max(b.h / 2 / asp, W / 2) : Math.max(W / 2 / asp, b.h / 2)) / tan * marg;
  const dRow = Math.max(dW / asp, w.h * 1.1) / tan * marg;
  let d = Math.exp(lerp(Math.log(dBlock), Math.log(Math.min(dBlock, dRow)), f));
  // etkin kamera: satır boyunca yavaşça yaklaşır (itme), her kelimede hafif eğik açı (Hollanda açısı) ve yörünge
  const nb = lineWords[b.li + 1], span = Math.max(.8, (nb && nb[0] ? nb[0].t : b.words[b.words.length - 1].t + 1.5) - b.t0);
  if (mode !== 'idle' && b.layout !== 'kamera') d *= 1 - (b.layout === 'merdiven' ? .1 : .06) * S.move * easeOut(clamp((T - b.t0) / span, 0, 1)); // bütün blok kadrajda kalacak kadar
  const dutch = mode === 'idle' || TH.film ? 0 : (hash01(w.idx * 2654435761 + 7) - .5) * .13 * S.move * (b.chorus ? 1.4 : 1);
  // sürekli hafif yörünge (3D parallax), enerjiyle büyür
  const e = energy(), fk2 = TH.film ? .25 : 1, yo = Math.sin(T * .21) * (.09 + .16 * e) * S.rot * fk2, po = Math.sin(T * .16 + 1) * (.06 + .1 * e) * S.rot * fk2;
  let back = vmul(b.N, -1); back = vrot(back, b.V, yo); back = vrot(back, b.U, po);
  return {p: vadd(tgt, vmul(back, d)), t: tgt, u: vrot(vmul(b.V, -1), b.N, ROLLS * roll + dutch)};
}
const CAMLEAD = .32;
let CAMK = 1; // kamera yayının çevikliği (kelime kelime kamerada kamera kelimeye çabuk varır)
const ROLLS = 1; // kamera yan yatma yönü (kelimenin dönüşüyle aynı yönde: yazı ekranda yatay)
const finite3 = v => v && isFinite(v[0]) && isFinite(v[1]) && isFinite(v[2]);
function camStep(T, dt, VW, VH){
  let G = camGoal(T, VW, VH);
  if (!finite3(G.p) || !finite3(G.t) || !finite3(G.u)){
    if (!CAM.bad){ CAM.bad = true; const w = words[frontIdx(T)]; diag('nan', {li: w && w.li, st: w && blocks[w.li] && blocks[w.li].style}); }
    G = CAM.p && finite3(CAM.p) ? {p: CAM.p.slice(), t: CAM.t.slice(), u: CAM.u.slice()} : {p: [0, 0, -1000], t: [0, 0, 0], u: [0, -1, 0]};
  } else CAM.bad = false;
  if (CAM.p && !(finite3(CAM.p) && finite3(CAM.t) && finite3(CAM.u) && finite3(CAM.vp))) snapCam = true;
  if (snapCam || !CAM.p){ CAM.p = G.p; CAM.t = G.t; CAM.u = G.u; CAM.vp = [0,0,0]; CAM.vt = [0,0,0]; CAM.vu = [0,0,0]; CAM.pull = 0; snapCam = false; }
  else {
    const om = 2 * Math.PI * (.35 + .6 * S.move) * clamp(L.bpm / 120, .8, 1.25) * CAMK, steps = Math.ceil(dt / .01), h = dt / steps;
    const spring = (x, v, g) => { for (let k = 0; k < 3; k++){ v[k] += (om * om * (g[k] - x[k]) - 2 * om * v[k]) * h; x[k] += v[k] * h; } };
    for (let i = 0; i < steps; i++){ spring(CAM.p, CAM.vp, G.p); spring(CAM.t, CAM.vt, G.t); spring(CAM.u, CAM.vu, G.u); }
  }
  // yolculukta geri çekil (yay çizen hareket): hız arttıkça kamera geriye açılır
  const sp = vlen(CAM.vt), goal = Math.min(sp * .22, 900);
  CAM.pull += (goal - CAM.pull) * Math.min(1, dt * 4);
  // sağ = ileri × yukarı (dünyada y aşağı); yukarı = sağ × ileri
  let f = vnorm(vsub(CAM.t, CAM.p)), r = vnorm(vcross(f, vnorm(CAM.u))), u = vcross(r, f);
  // fare: kamera imlece doğru birkaç derece bakar (ekranda y aşağı, kamerada yukarı: işaret ters)
  mouseTilt(dt);
  if (Math.abs(MFX.tx) + Math.abs(MFX.ty) > .002){ f = vnorm(vadd(f, vadd(vmul(r, MFX.tx * .035), vmul(u, -MFX.ty * .028)))); r = vnorm(vcross(f, u)); u = vcross(r, f); }
  CAM.f = f; CAM.r = r; CAM.up = u; CAM.F = VH / (2 * Math.tan(FOV / 2));
  CAM.eye = vsub(CAM.p, vmul(f, CAM.pull));
}
let SX = 0, SY = 0, XF = 0, XFL = 0; // XF: karede başarılı çizim dönüşümü sayısı (test)
let VOY = 0; // çeviri açıkken sahnenin dikey kayması (px): alt şerit çeviriye kalır
let VOX = 0, SPLS = 0; // bölünmüş ekran: görüntü merkezinin yatay kayması (px) ve açıklık (0–1)
// fare: imleç yakınındaki kelime ekranda imleçten uzağa itilir (PX/PY, setXform'a eklenir), imleç gidince yaylanıp döner
let PX = 0, PY = 0;
const MOUSE = {x: -1e4, y: -1e4, t: -99};
addEventListener('mousemove', ev => { MOUSE.x = ev.clientX * cv.width / innerWidth; MOUSE.y = ev.clientY * cv.height / innerHeight; MOUSE.t = nowS(); });
function mousePush(b, w){
  PX = PY = 0;
  if (!S.mouse) return;
  let tx = 0, ty = 0;
  if (nowS() - MOUSE.t < 2.5){
    // uzaklık kelimenin ekrandaki kutusuna (içindeyse 0); itme yönü imleçten kelime merkezine
    const q = [bpt(b, w.lx, w.y), bpt(b, w.lx + w.w, w.y), bpt(b, w.lx + w.w, w.y + w.h), bpt(b, w.lx, w.y + w.h)].map(proj);
    if (q.every(Boolean)){
      const xs = q.map(p => p[0]), ys = q.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const R = Math.min(cv.width, cv.height) * .22, d = Math.hypot(Math.max(x0 - MOUSE.x, 0, MOUSE.x - x1), Math.max(y0 - MOUSE.y, 0, MOUSE.y - y1));
      if (d < R){ const dx = (x0 + x1) / 2 - MOUSE.x, dy = (y0 + y1) / 2 - MOUSE.y, l = Math.hypot(dx, dy) || 1, mag = Math.pow(1 - d / R, 2) * R * .45; tx = dx / l * mag; ty = dy / l * mag; }
    }
  }
  // yaylı yaklaşma (biraz salınarak geri döner)
  w.pvx = (w.pvx || 0) * Math.exp(-RDT * 9) + (tx - (w.px || 0)) * RDT * 60; w.pvy = (w.pvy || 0) * Math.exp(-RDT * 9) + (ty - (w.py || 0)) * RDT * 60;
  w.px = (w.px || 0) + w.pvx * RDT; w.py = (w.py || 0) + w.pvy * RDT;
  PX = w.px; PY = w.py;
}
function proj(p){
  const d = vsub(p, CAM.eye), z = vdot(d, CAM.f);
  if (z < 15) return null;
  const k = CAM.F * CAM.zoom / z;
  return [cv.width / 2 + SX + VOX + vdot(d, CAM.r) * k, cv.height / 2 + SY + VOY - vdot(d, CAM.up) * k, z];
}
// yerel yazı koordinatı (100 px yazı) → ekran afin dönüşümü. A: çapa (dünya), U/V: eksenler, s: birim/px, pv: pivot px
let WR = null; // çizilen kelimenin dönüşü: {ang, c (dünya merkezi)}; drawWord kurar, setXform uygular
function setXform(A, U, V, s, pvx, pvy){
  let P = vadd(A, vadd(vmul(U, pvx * s), vmul(V, pvy * s)));
  if (WR){ const n = vnorm(vcross(U, V)); P = vadd(WR.c, vrot(vsub(P, WR.c), n, WR.ang)); U = vrot(U, n, WR.ang); V = vrot(V, n, WR.ang); }
  const c = proj(P); if (!c) return null;
  const k = 60, cu = proj(vadd(P, vmul(U, k * s))), cvv = proj(vadd(P, vmul(V, k * s)));
  if (!cu || !cvv) return null;
  const a = (cu[0] - c[0]) / k, b = (cu[1] - c[1]) / k, cc = (cvv[0] - c[0]) / k, d = (cvv[1] - c[1]) / k;
  if (Math.abs(a * d - b * cc) > 900) return null; // kameraya çok yakın
  XF++;
  g.setTransform(a, b, cc, d, c[0] - a * pvx - cc * pvy + PX, c[1] - b * pvx - d * pvy + PY);
  return Math.sqrt(Math.abs(a * d - b * cc)); // ekran px / yazı px
}

// ===== src/09-kelime-cizimi.js =====
/* ---------- kelime çizimi ---------- */
function assignAnim(w, fresh){ w.kick = fresh ? clamp((L.low - L.lowSlow) * 2.4, 0, 1) : 0; }
// değişken yazı tiplerinde harfler üst üste binen parçalardan oluşur; düz strokeText iç çizgileri de gösterir.
// Çift kalın kontur ayrı bir tuvale çizilir, harfin içi oradan silinir (destination-out) ve sonuç ana tuvale basılır:
// yalnızca dış hat kalır, harfin içi gerçekten boş olur (arka plan efektleri içinden görünür; zemin renkli dolgu yok).
const OL = document.createElement('canvas'), olg = OL.getContext('2d');
function outline(text, x, y, color, bg, lw, alpha){
  const m = g.getTransform(), tm = g.measureText(text), pad = lw * 2 + 4;
  const x0 = x - pad, x1 = x + tm.width + pad, y0 = y - (tm.actualBoundingBoxAscent || 80) - pad, y1 = y + (tm.actualBoundingBoxDescent || 20) + pad;
  // yerel kutunun ekrandaki sınırları
  let sx0 = 1e9, sy0 = 1e9, sx1 = -1e9, sy1 = -1e9;
  for (const [px, py] of [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]){ const X = m.a * px + m.c * py + m.e, Y = m.b * px + m.d * py + m.f; sx0 = Math.min(sx0, X); sy0 = Math.min(sy0, Y); sx1 = Math.max(sx1, X); sy1 = Math.max(sy1, Y); }
  sx0 = Math.max(0, Math.floor(sx0)); sy0 = Math.max(0, Math.floor(sy0)); sx1 = Math.min(cv.width, Math.ceil(sx1)); sy1 = Math.min(cv.height, Math.ceil(sy1));
  const w = sx1 - sx0, h = sy1 - sy0; if (w < 1 || h < 1) return;
  if (OL.width < w || OL.height < h){ OL.width = Math.max(OL.width, w); OL.height = Math.max(OL.height, h); }
  olg.setTransform(1, 0, 0, 1, 0, 0); olg.globalCompositeOperation = 'source-over'; olg.clearRect(0, 0, w, h);
  olg.setTransform(m.a, m.b, m.c, m.d, m.e - sx0, m.f - sy0); olg.font = g.font;
  olg.lineWidth = lw * 2; olg.lineJoin = 'round'; olg.strokeStyle = color; olg.strokeText(text, x, y);
  olg.globalCompositeOperation = 'destination-out'; olg.fillStyle = '#000'; olg.fillText(text, x, y);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.drawImage(OL, 0, 0, w, h, sx0, sy0, w, h); g.restore();
}
/* ---------- anlam efektleri: kelimenin anlamı hareketine yansır ---------- */
// Türkçe ekler kökün arkasına geldiği için kök başlangıcıyla eşlenir (düştüm, düşerken, düşüyor…); İngilizce de var.
const SEM = [
  ['dus',    /^(düş(?!ün)|yıkıl|çök|fall|fell|drop|down$)/],
  ['yuksel', /^(yüksel|uç(?!ak|urum)|uçu|havalan|gökyüz|göğe|fly|flying|rise|rising|high$|sky)/],
  ['don',    /^(dön(?!em)|çevir|döndür|spin|turn|around$|round$)/],
  ['kir',    /^(kırıl|kırdı|kırar|kırma|kırık|paramparça|parçala|dağıl|break|broke|shatter|crash)/],
  ['yan',    /^(yanıyor|yandı|yanar|yanma|yangın|yaktı|yakar|yakıyor|ateş|alev|burn|fire|flame)/],
  ['titre',  /^(titre|kork|sarsıl|deprem|shake|shaking|shiver|trembl|scared|fear)/],
  ['sus',    /^(sus(?!a)|sessiz|fısıl|whisper|quiet|silence|silent)/],
  ['bagir',  /^(bağır|çığlık|haykır|isyan|scream|shout|yell|loud)/],
  ['kalp',   /^(kalp|kalb|sev(?!iye)|aşk|aşık|love|heart)/],
  ['kos',    /^(koş|kaçıyor|kaçtı|kaçar|hızlı|acele|run|running|fast|speed|rush)/],
  ['agla',   /^(ağla|gözyaş|yağmur|cry|crying|tears|rain)/]
];
function semOf(raw){
  const s = (raw || '').toLocaleLowerCase('tr').replace(/[^\p{L}]/gu, '');
  if (s.length < 3) return '';
  for (const [k, re] of SEM) if (re.test(s)) return k;
  return mlSem(raw) || '';
}
let IMP = 0; // bağırma: kamera sarsıntısı darbesi
function drawSem(b, w, age, P, active, a, U, V, N, anchor, col, kick, e){
  const A = w.asc, D = w.desc, H = A + D, n = w.chars.length, cx = w.w100 / 2, cy = (D - A) / 2, sg = w.idx % 2 ? 1 : -1;
  const expo = q => q >= 1 ? 1 : 1 - Math.pow(2, -10 * q);
  let off = [0, 0, 0], sc = 1, rot = 0, sy = 1, skew = 0, c = col;
  const k = w.sem;
  if (k === 'dus'){ const q = clamp(age / .5, 0, 1); off = vmul(V, -(1 - easeBounce(q)) * H * w.s * 1.6); rot = sg * .07 * easeOut(clamp((age - .5) / .3, 0, 1)); } // okunurluk: kısa düşüş, üst satırın üstünden geçmez
  else if (k === 'don'){ const q = clamp(age / .5, 0, 1); rot = (1 - easeOut(q)) * Math.PI * 2 * sg; sc = .45 + .55 * easeOut(q); }
  else if (k === 'sus'){ sc = .62; c = mixHex(P.bg, col, .55); a *= clamp(age / .6, 0, 1); }
  else if (k === 'bagir'){ const q = clamp(age / .35, 0, 1); sc = 1.6 - .6 * easeOut(q); if (!w.shouted){ w.shouted = true; IMP = 1; } c = P.ac; }
  else if (k === 'kalp'){ const ph = (age * 1.25) % 1, pulse = Math.pow(Math.max(0, Math.sin(ph * Math.PI * 2)), 6) + .6 * Math.pow(Math.max(0, Math.sin((ph - .18) * Math.PI * 2)), 6); sc = (.7 + .3 * easeBack(clamp(age / .4, 0, 1))) * (1 + .1 * pulse); c = P.ac; }
  else if (k === 'kos'){ const q = expo(clamp(age / .4, 0, 1)); off = vmul(U, -(1 - q) * W * 1.3); skew = -.4 * (1 - q); }
  const A2 = vadd(anchor, off);
  if (!setXform(A2, vmul(U, sc), vmul(V, sc * sy), w.s, cx, cy)) return;
  g.font = w.font; g.fillStyle = c; g.globalAlpha = a;
  if (rot || skew){ g.translate(cx, cy); if (rot) g.rotate(rot); if (skew) g.transform(1, 0, skew, 1, 0, 0); g.translate(-cx, -cy); }
  if (k === 'yuksel'){
    // harfler sırayla aşağıdan süzülür; sonra kelime çok hafif yukarı doğru uçmaya devam eder
    const drift = Math.min(age, 3) * H * .06;
    for (let i = 0; i < n; i++){ const qi = clamp((age - i * .025) / .4, 0, 1); if (qi <= 0) continue; g.globalAlpha = a * Math.min(1, qi * 3); g.fillText(w.chars[i], w.offs[i], (1 - expo(qi)) * H * 1.6 - drift); }
    return;
  }
  if (k === 'kir'){
    // önce bütün belirir, 0.35 sn sonra çapraz çatlaktan iki parçaya ayrılıp hafifçe kayar
    const q = easeOut(clamp((age - .35) / .5, 0, 1)), tilt = H * .3, L2 = -30, R2 = w.w100 + 30, T2 = -A - 14, B2 = D + 14, m = (T2 + B2) / 2;
    const half = (top, dx, dy, r) => { g.save(); g.translate(cx, cy); g.rotate(r); g.translate(-cx, -cy); g.beginPath();
      if (top){ g.moveTo(L2, T2); g.lineTo(R2, T2); g.lineTo(R2, m - tilt); g.lineTo(L2, m + tilt); } else { g.moveTo(L2, m + tilt); g.lineTo(R2, m - tilt); g.lineTo(R2, B2); g.lineTo(L2, B2); }
      g.closePath(); g.clip(); g.fillText(w.text, dx, dy); g.restore(); };
    g.globalAlpha = a * Math.min(1, age * 8);
    half(true, -w.w100 * .03 * q, -H * .12 * q, -.04 * q); half(false, w.w100 * .03 * q, H * .12 * q, .04 * q);
    return;
  }
  if (k === 'yan'){
    // alev: harfler titreşir, yukarı doğru kıpırdar, bazıları vurgu renginde parlar
    const fr = Math.floor(age * 16);
    for (let i = 0; i < n; i++){ const h = hash01(w.idx * 37 + i * 11 + fr); g.globalAlpha = a * (.65 + .35 * h); g.fillStyle = h < .35 ? P.ac : c; g.fillText(w.chars[i], w.offs[i], -Math.abs(noise1(age * 9 + i * 1.7)) * H * .07); }
    return;
  }
  if (k === 'titre'){
    // korku: her harf ayrı ayrı sarsılır (söylenirken güçlü, sonra hafif)
    const amp = (active ? 1 : .35) * H * .05;
    for (let i = 0; i < n; i++){ g.save(); const mx = w.offs[i]; g.translate(noise1(age * 41 + i * 3) * amp, noise1(age * 37 + i * 5 + 2) * amp); g.fillText(w.chars[i], mx, 0); g.restore(); }
    return;
  }
  if (k === 'agla'){
    // gözyaşı: bazı harfler yavaşça aşağı akar ve hafif solar
    for (let i = 0; i < n; i++){ const h = hash01(w.idx * 19 + i * 7), q = h < .4 ? clamp((age - .4 - h * .6) / 1.4, 0, 1) : 0; g.globalAlpha = a * (1 - q * .45); g.fillText(w.chars[i], w.offs[i], q * q * H * .4); }
    return;
  }
  g.fillText(w.text, 0, 0);
}

// kelime girişleri (konum kayması, ölçek, saydamlık); age harf gecikmesiyle de çağrılır
const STAG = {sakin: 1, poster: 1, dusen: 1, donus: 1, derin: 1, hiz: 1}, STG = .02;
const TRAIL = {poster: 1, dusen: 1, derin: 1, hiz: 1};
// okunurluk: giriş kelimenin söylenme anından bu kadar önce başlar (söylendiğinde kelime okunur hâldedir)
const EARLY = .2;
function entr(style, w, age, dur, e, U, V, N, H){
  const p = clamp(age / dur, 0, 1), ep = easeOut(p);
  let off = [0, 0, 0], sc = 1, a = 1;
  switch (style){
    case 'sakin': off = vmul(V, (1 - ep) * H * w.s * .35); a = ep; break;
    case 'poster': off = vmul(U, (w.idx % 2 ? 1 : -1) * (1 - ep) * W * (.35 + .4 * e)); a = Math.min(1, p * 2); break;
    case 'dusen': { const q = clamp(age / (dur * 1.6), 0, 1); off = vmul(V, -(1 - easeBounce(q)) * H * w.s * 2.6); a = Math.min(1, q * 5); break; }
    case 'donus': sc = .55 + .45 * easeBack(p); a = Math.min(1, p * 2.5); break;
    case 'dev': sc = 1 + .5 * Math.pow(1 - ep, 2); a = Math.min(1, p * 4); break;
    case 'derin': { const q = clamp(age / (dur * 1.3), 0, 1); off = vmul(N, Math.pow(1 - easeOut(q), 2) * W * 3.2); a = Math.min(1, q * 4); break; }
    case 'rap': sc = 1 + .3 * Math.pow(1 - clamp(age / .14, 0, 1), 2); break; // geçişsiz, kısa çakma darbesi
    case 'hiz': { const q = clamp(age / (dur * .9), 0, 1), x = q >= 1 ? 1 : 1 - Math.pow(2, -10 * q); off = vmul(U, (w.idx % 2 ? 1 : -1) * (1 - x) * W * 1.4); a = Math.min(1, q * 6); break; }
  }
  return {off, sc, a};
}
function drawWord(b, w, T, P, st, alpha, e, kick, swing){ try { return drawWord0(b, w, T, P, st, alpha, e, kick, swing); } finally { WR = null; } }
function drawWord0(b, w, T, P, st, alpha, e, kick, swing){
  const age = T - w.t + EARLY, style = w.anim || b.style, A = w.asc, D = w.desc, H = A + D, n = w.chars.length;
  const dur = lerp(.42, .28, e) * (w.chorus ? .85 : 1), p = clamp(age / dur, 0, 1), ep = easeOut(p);
  let U = swing ? swing.U : b.U, V = swing ? swing.V : b.V, N = swing ? swing.N : b.N;
  WR = w.rot ? {ang: w.rot, c: w.rcx != null ? bpt(b, w.rcx, w.rcy, U, V) : bpt(b, w.lx + w.w / 2, w.y + w.h / 2, U, V)} : null;
  const anchor = bpt(b, w.lx, w.base, U, V);
  let off = [0, 0, 0], sc = 1, a = alpha;
  const active = st === 2, future = st === 0;
  // fosforlu kalem: yazı kalemin üstünde okunmuyorsa (kapak renklerinde olabilir) zemin rengine döner
  // söylenen kelime vurgu renginde; vurgu zeminden yeterince ayrışmıyorsa (kapak renklerinde olur) normal yazı rengi.
  // Fosforlu kalem kutusu kaldırıldı: koyu kapak renklerinde kutu ile yazı aynı tona düşüp okunmuyordu.
  let col = w.colk != null ? mcol(P, w.colk) : active && contrast(P.ac, P.bg) >= 2.5 ? P.ac : P.fg;
  // frekans tepkisi: vokal (orta bant) yükselince söylenen kelimenin rengi parlar (koyu zeminde beyaza, açıkta siyaha doğru)
  if (active && S.freq && FQ.mi > .55) col = mixHex(col, lum(P.bg) < .4 ? '#FFFFFF' : '#000000', Math.min(.4, (FQ.mi - .55) * .7));
  if (style === 'film'){ drawFilm(b, w, age, P, st, a, U, V, anchor); return; }
  // anlamlı kelime (düş, uç, dön, kırıl, yan…): stilin girişi yerine anlamını taşıyan hareket
  if (w.sem === undefined) w.sem = semOf(w.raw);
  if (w.sem && S.semantic && !future && !STYLES[style].whole && style !== 'kilit' && style !== 'rap'){
    drawSem(b, w, age, P, active, a, U, V, N, anchor, col, kick, e); return;
  }
  // girişler
  if (!future){ const r = entr(style, w, age, dur, e, U, V, N, H); off = r.off; sc = r.sc; a *= r.a; }
  // harf harf kademeli giriş (GSAP stagger gibi): hareketli girişlerde her harf kendi gecikmesiyle gelir, bitince bütün kelime çizilir
  const stg = Math.min(STG, .1 / Math.max(1, n));
  if (!future && STAG[style] && age < dur * 1.7 + n * stg){
    g.font = w.font; g.fillStyle = col; const cy = (D - A) / 2;
    for (let i = 0; i < n; i++){
      const ag = age - i * stg; if (ag <= 0) continue;
      const r = entr(style, w, ag, dur, e, U, V, N, H), ad = (i + 1 < n ? w.offs[i + 1] : w.w100) - w.offs[i];
      // kelime izi (ayar derinlik): hızlı kayan girişlerde harfin arkasında sönen iki kopya kalır
      if (S.depth && TRAIL[style] && ag < dur) for (const tk of [2, 1]){
        const r2 = entr(style, w, Math.max(.001, ag - tk * .035), dur, e, U, V, N, H);
        if (!setXform(vadd(anchor, r2.off), vmul(U, r2.sc), vmul(V, r2.sc), w.s, w.offs[i] + ad / 2, cy)) continue;
        g.globalAlpha = alpha * r2.a * (tk === 1 ? .28 : .14); g.fillText(w.chars[i], w.offs[i], 0);
      }
      if (!setXform(vadd(anchor, r.off), vmul(U, r.sc), vmul(V, r.sc), w.s, w.offs[i] + ad / 2, cy)) continue;
      g.globalAlpha = alpha * r.a; g.fillText(w.chars[i], w.offs[i], 0);
    }
    return;
  }
  // vurgu: etkin kelime vuruşta büyür (enerjiyle orantılı)
  if (active) sc *= 1 + kick * (.03 + .07 * e) * (.4 + S.shake);
  // frekans tepkisi: bas seviyesi kelimeyi büyütür, tizler hafifçe titretir
  if (active && S.freq){
    sc *= 1 + clamp(FQ.lo - .35, 0, 1) * .07;
    const jit = H * w.s * .018 * clamp(FQ.hi - .45, 0, 1);
    if (jit > 0) off = vadd(off, vadd(vmul(U, noise1(T * 47 + w.idx) * jit), vmul(V, noise1(T * 53 + w.idx * 3) * jit)));
  }
  const A2 = vadd(anchor, off), cx = w.w100 / 2, cy = (D - A) / 2;
  const scr = setXform(A2, vmul(U, sc), vmul(V, sc), w.s, cx, cy); if (!scr) return;
  g.font = w.font;
  // kontrast teması: fosforlu kalem
  g.globalAlpha = a; g.fillStyle = col;
  if (style === 'dolan'){
    // karaoke: boş kontur, söylenen kısım soldan dolar
    outline(w.text, 0, 0, P.fg, P.bg, 2.2 / Math.max(.05, scr), alpha * (future ? .55 : .9));
    if (!future){
      const nx = words[w.idx + 1], span = nx && nx.li === w.li ? Math.max(.15, nx.t - w.t) : .5;
      const fw = w.w100 * clamp(age / span, 0, 1);
      g.save(); g.beginPath(); g.rect(-6, -A - 10, fw + 6, H + 20); g.clip(); g.globalAlpha = alpha; g.fillStyle = active ? P.ac : P.fg; g.fillText(w.text, 0, 0); g.restore();
    }
    return;
  }
  if (style === 'sakin' && p < 1){
    // bulanıklıktan belirme: iki soluk, büyük kopya içe doğru toplanır
    for (const k of [1, 2]){ const s2 = 1 + (1 - ep) * .12 * k; g.save(); g.translate(cx, cy); g.scale(s2, s2); g.translate(-cx, -cy); g.globalAlpha = a * .22 * (1 - ep); g.fillText(w.text, 0, 0); g.restore(); }
    g.globalAlpha = a;
  }
  if (style === 'duman' && p < 1){
    for (let i = 0; i < n; i++){
      const h1 = hash01(w.idx * 31 + i * 7), q = clamp(p * 1.25 - i / n * .25, 0, 1), eq = easeOut(q), rest = 1 - eq;
      const ad = (i + 1 < n ? w.offs[i + 1] : w.w100) - w.offs[i], lx = w.offs[i] + ad / 2;
      for (const k of [2, 1, 0]){
        const dy = -rest * H * (.35 + .5 * h1) * (1 + k * .5), dx = Math.sin(age * 7 + i * 1.7 + k) * rest * H * .12 * (1 + k), s2 = 1 + rest * .35 * (1 + k * .6);
        g.save(); g.translate(lx + dx, cy + dy); g.scale(s2, s2); g.translate(-lx, -cy);
        g.globalAlpha = a * (k ? .16 * rest : eq); g.fillText(w.chars[i], w.offs[i], 0); g.restore();
      }
    }
    return;
  }
  if (style === 'murekkep' && age < .7){
    // lekeler kelime kutusunun içindeki sabit noktalardan farklı hızlarla büyür; sonunda hepsi bütün kelimeyi kaplar
    const q = easeOut(clamp(age / .7, 0, 1)), R = Math.hypot(w.w100, H) * 1.02;
    g.save(); g.beginPath();
    for (let k = 0; k < 5; k++){
      const x = hash01(w.idx * 17 + k * 3) * w.w100, y = -A + hash01(w.idx * 29 + k * 5 + 1) * H, r = R * Math.pow(q, 1 + hash01(w.idx + k * 11) * 1.6);
      g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832);
    }
    g.clip(); g.fillText(w.text, 0, 0); g.restore();
    return;
  }
  if (style === 'elyazisi' && age < dur * 2.2){
    const tot = dur * 2.2, per = H * 7;
    g.lineWidth = 2.6 / Math.max(.05, scr); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = col;
    for (let i = 0; i < n; i++){
      const u = age / tot * (n + 1.5) - i; if (u <= 0) break;
      const q = clamp(u / 1.5, 0, 1), f = clamp((u - 1) / .8, 0, 1);
      if (f < 1){ g.globalAlpha = a * (1 - f * .6); g.setLineDash([per * q, per]); g.strokeText(w.chars[i], w.offs[i], 0); }
      if (f > 0){ g.globalAlpha = a * f; g.fillText(w.chars[i], w.offs[i], 0); }
    }
    g.setLineDash([]);
    return;
  }
  if (style === 'daktilo' && p < 1){
    const c = Math.min(n, Math.ceil(p * n * 1.1));
    for (let i = 0; i < c; i++) g.fillText(w.chars[i], w.offs[i], 0);
    g.fillRect((c < n ? w.offs[c] : w.w100) + 4, -A, 8, H);
    return;
  }
  if (style === 'bukum'){
    // zarf bükülmesi: her harf tabanından, ortaya doğru artan oranda uzar; giriş yayla açılır
    const amt = (.55 + .25 * e) * (p < 1 ? easeBack(p) : 1);
    for (let i = 0; i < n; i++){
      const env = Math.sin(Math.PI * (i + .5) / n), k = Math.max(.05, 1 + amt * (env - .45));
      const ach = vadd(bpt(b, w.lx + w.offs[i] * w.s, w.base, U, V), off);
      if (!setXform(ach, vmul(U, sc), vmul(V, k * sc), w.s, 0, 0)) continue;
      g.globalAlpha = a; g.fillStyle = col; g.fillText(w.chars[i], 0, 0);
    }
    return;
  }
  if (style === 'kontur'){
    // içi boş kontur; söylenince alttan yukarı dolar
    outline(w.text, 0, 0, col, P.bg, 2.4 / Math.max(.05, scr), a);
    const q = easeOut(clamp(age / .5, 0, 1));
    g.save(); g.beginPath(); g.rect(-8, D + 6 - (H + 12) * q, w.w100 + 16, (H + 12) * q); g.clip();
    g.fillStyle = col; g.fillText(w.text, 0, 0); g.restore();
    return;
  }
  if (style === 'tekrar'){
    // üstte ve altta konturlar: giriş anında kelimeden açılır, vuruşta hafifçe aralanır
    const gap = (H + 14) * (p < 1 ? ep : 1) * (1 + kick * .08);
    for (let k = 3; k >= 1; k--){
      const ka = a * (.62 - k * .16), lw = 1.8 / Math.max(.05, scr);
      outline(w.text, 0, -gap * k, col, P.bg, lw, ka); outline(w.text, 0, gap * k, col, P.bg, lw, ka);
    }
    g.globalAlpha = a; g.fillStyle = col; g.fillText(w.text, 0, 0);
    return;
  }
  if (style === 'kesik' && p < 1){
    // çapraz kesik: üst yarı soldan, alt yarı sağdan gelir; kesik çizgisi boyunca kayar
    const sh = (1 - ep) * w.w100 * .7, tilt = H * .35, L2 = -30, R2 = w.w100 + 30, T2 = -A - 12, B2 = D + 12, m = (T2 + B2) / 2;
    const half = (top, dx) => {
      g.save(); g.beginPath();
      if (top){ g.moveTo(L2, T2); g.lineTo(R2, T2); g.lineTo(R2, m - tilt); g.lineTo(L2, m + tilt); }
      else { g.moveTo(L2, m + tilt); g.lineTo(R2, m - tilt); g.lineTo(R2, B2); g.lineTo(L2, B2); }
      g.closePath(); g.clip(); g.fillText(w.text, dx, 0); g.restore();
    };
    g.globalAlpha = a * Math.min(1, p * 3); g.fillStyle = col;
    half(true, -sh); half(false, sh);
    return;
  }
  if (style === 'glitch' && p < 1){
    // yatay dilimler sağa sola kayar; iki renk kanalı ayrık başlayıp üst üste oturur
    const sl = 7, hs = (H + 16) / sl, jit = (1 - ep) * w.w100 * .35, rgb = (1 - ep) * 18;
    for (let j = 0; j < sl; j++){
      const dx = (hash01(w.idx * 31 + j * 7 + Math.floor(age * 24)) - .5) * 2 * jit;
      g.save(); g.beginPath(); g.rect(-20, -A - 8 + j * hs, w.w100 + 40, hs + .5); g.clip();
      g.globalAlpha = a * .55; g.fillStyle = P.ac; g.fillText(w.text, dx - rgb, 0);
      g.fillStyle = P.fg; g.fillText(w.text, dx + rgb, 0);
      g.globalAlpha = a; g.fillStyle = col; g.fillText(w.text, dx, 0);
      g.restore();
    }
    return;
  }
  if (style === 'tabela' && p < 1){
    // havaalanı tabelası: her harf yatay ekseni etrafında döner (gerçek perspektif)
    for (let i = 0; i < n; i++){
      const pi = clamp((age - i * .035) / .3, 0, 1); if (pi <= 0) continue;
      const ang = -Math.PI / 2 * (1 - easeBack(pi));
      const V2 = vrot(V, U, ang), cw = (i + 1 < n ? w.offs[i + 1] : w.w100) - w.offs[i];
      const ach = bpt(b, w.lx + w.offs[i] * w.s, w.base, U, V);
      if (!setXform(ach, U, V2, w.s, cw / 2, cy)) continue;
      g.globalAlpha = a * (.35 + .65 * Math.cos(ang)); g.fillStyle = col;
      g.fillText(w.chars[i], 0, 0);
    }
    return;
  }
  const cwOf = i => (i + 1 < n ? w.offs[i + 1] : w.w100) - w.offs[i];
  if (style === 'kilit'){
    // akıcı giriş: ana kelimenin harfleri tabandaki maskenin altından sırayla süzülür (üstel yavaşlama),
    // nokta en son düşer; küçük kelimeler yumuşakça yükselip belirir
    const expo = q => q >= 1 ? 1 : 1 - Math.pow(2, -10 * q);
    if (w.big){
      g.save(); g.beginPath(); g.rect(-40, -A - 60, w.w100 + 80, A + D + 60); g.clip();
      for (let i = 0; i < n; i++){
        const dot = w.chars[i] === '.', pi = clamp((age - i * .05 - (dot ? .12 : 0)) / (dot ? .45 : .7), 0, 1); if (pi <= 0) continue;
        const q = dot ? easeBounce(pi) : expo(pi), y = dot ? -(1 - q) * H * .9 : (1 - q) * (H + 30);
        g.globalAlpha = a * Math.min(1, pi * 3); g.fillText(w.chars[i], w.offs[i], y);
      }
      g.restore();
    } else {
      const q = expo(clamp(age / .55, 0, 1));
      g.globalAlpha = a * q; g.fillText(w.text, 0, (1 - q) * H * .7);
    }
    return;
  }
  if (style === 'esnek' && age < 1.2){
    // ezilip uzama: tabandan basık başlar, sönümlü yayla salınıp oturur
    const k = Math.exp(-age * 6.5) * Math.cos(age * 21), sy = Math.max(.05, 1 - k * .85), sx = 1 + k * .45;
    g.save(); g.translate(cx, D); g.scale(sx, sy); g.translate(-cx, -D); g.globalAlpha = a * Math.min(1, age * 10); g.fillText(w.text, 0, 0); g.restore();
    return;
  }
  if (style === 'kabarcik' && p < 1.6){
    // harfler sırayla sıfırdan şişer (hafif yana yatmış başlar)
    for (let i = 0; i < n; i++){
      const pi = clamp((age - i * .045) / .32, 0, 1); if (pi <= 0) continue;
      const k = easeBack(pi), mx = w.offs[i] + cwOf(i) / 2, my = -A * .4, r = (hash01(w.idx * 17 + i) - .5) * .8 * (1 - pi);
      g.save(); g.translate(mx, my); g.rotate(r); g.scale(k, k); g.translate(-mx, -my);
      g.globalAlpha = a * Math.min(1, pi * 3); g.fillText(w.chars[i], w.offs[i], 0); g.restore();
    }
    return;
  }
  if (style === 'rulet' && age < .2 + n * .035){
    // slot makarası: her harfin üstünde rastgele harfler kayar, soldan sağa sırayla kilitlenir
    const step = H + 14, ABC = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ0123456789';
    for (let i = 0; i < n; i++){
      const pi = clamp(age / (.2 + i * .035), 0, 1), shift = (1 - easeOut(pi)) * step * 4;
      g.save(); g.beginPath(); g.rect(w.offs[i] - 4, -A - 7, cwOf(i) + 8, H + 14); g.clip();
      for (let k = 0; k < 5; k++){
        const y = shift - k * step; if (y < -step || y > step) continue;
        const ch = k === 0 ? w.chars[i] : ABC[Math.floor(hash01(w.idx * 131 + i * 17 + k) * ABC.length)];
        g.globalAlpha = a * (k === 0 ? 1 : .5); g.fillText(k === 0 ? ch : up(ch), w.offs[i], y);
      }
      g.restore();
    }
    return;
  }
  if (style === 'sarkac' && age < 2){
    // sol üst köşeden asılı: sönümlü sarkaç salınımı
    const sg = w.idx % 2 ? 1 : -1, ang = sg * .75 * Math.exp(-age * 3.2) * Math.cos(age * 9);
    g.save(); g.translate(0, -A); g.rotate(ang); g.translate(0, A); g.globalAlpha = a * Math.min(1, age * 8); g.fillText(w.text, 0, 0); g.restore();
    return;
  }
  if (style === 'dilim' && p < 1){
    // dikey dilimler: sırayla bir yukarıdan bir aşağıdan kayıp birleşir
    const sl = Math.max(4, Math.min(9, n * 2)), sw = (w.w100 + 20) / sl;
    for (let j = 0; j < sl; j++){
      const pj = easeOut(clamp((age - j * .025) / (dur * .9), 0, 1)); if (pj <= 0) continue;
      const dy = (1 - pj) * (H + 30) * 1.3 * (j % 2 ? 1 : -1);
      g.save(); g.beginPath(); g.rect(-10 + j * sw, -A - 12, sw + .6, H + 24); g.clip();
      g.globalAlpha = a * Math.min(1, pj * 2); g.fillText(w.text, 0, dy); g.restore();
    }
    return;
  }
  if (style === 'neon' && age < .32){
    // neon tabela: düzensiz yanıp söner, sonra sabit yanar
    const on = hash01(w.idx * 7 + Math.floor(age * 22)) < .45 + age * 2.5;
    g.globalAlpha = a * (on ? 1 : .12); g.fillText(w.text, 0, 0);
    if (on){ g.globalAlpha = a * .25; g.fillStyle = P.ac; g.fillText(w.text, -3, -3); g.fillText(w.text, 3, 3); }
    return;
  }
  if (style === 'coz' && age < .12 + n * .025){
    // şifre çözme: henüz çözülmemiş harfler her karede değişen rastgele harfler (vurgu renginde)
    const ABC = 'ABCDEFGHIJKLMNOPRSTUVYZ#%&@$*+=?<>', fr = Math.floor(age * 18);
    for (let i = 0; i < n; i++){
      const done = age > .06 + i * .025;
      if (done){ g.globalAlpha = a; g.fillStyle = col; g.fillText(w.chars[i], w.offs[i], 0); }
      else if (age > i * .01){ g.globalAlpha = a * .8; g.fillStyle = P.ac; g.fillText(ABC[Math.floor(hash01(w.idx * 53 + i * 11 + fr * 7) * ABC.length)], w.offs[i], 0); }
    }
    return;
  }
  if (style === 'patlama' && p < 1){
    // harfler dağınık 3D konumlardan (öne/arkaya, yana) dönerek yerine toplanır; her harf biraz gecikmeli
    for (let i = 0; i < n; i++){
      const pi = clamp((age - i * .025) / (dur * 1.2), 0, 1), q = 1 - easeOut(pi);
      const h1 = hash01(w.idx * 97 + i * 13), h2 = hash01(w.idx * 57 + i * 29 + 5), h3 = hash01(w.idx * 31 + i * 41 + 9);
      const cw = (i + 1 < n ? w.offs[i + 1] : w.w100) - w.offs[i];
      const sp = H * w.s * (2.2 + 2 * e);
      const ach = vadd(bpt(b, w.lx + w.offs[i] * w.s, w.base, U, V), vadd(vmul(U, (h1 - .5) * sp * 1.6 * q), vadd(vmul(V, (h2 - .5) * sp * q), vmul(N, (h3 - .35) * sp * 3 * q))));
      const ang = (h1 - .5) * 5 * q, U2 = vrot(U, N, ang), V2 = vrot(V, N, ang);
      if (!setXform(ach, U2, V2, w.s, cw / 2, cy)) continue;
      g.globalAlpha = a * Math.min(1, pi * 3); g.fillStyle = col; g.fillText(w.chars[i], 0, 0);
    }
    return;
  }
  if (style === 'maske'){
    // görünmez çizginin (taban + alt boşluk) arkasından yükselir; altta vurgu çizgisi soldan çekilir
    const q = clamp(age / (dur * 1.1), 0, 1), rise = (1 - easeBack(q)) * (H + 20);
    g.save(); g.beginPath(); g.rect(-30, -A - 40, w.w100 + 60, H + 40 + D * .2 + 10); g.clip();
    g.fillText(w.text, 0, rise); g.restore();
    const lq = easeOut(clamp((age - .05) / .35, 0, 1));
    if (!future){ g.globalAlpha = a * (active ? 1 : .35); g.fillStyle = P.ac; g.fillRect(0, D + 10, w.w100 * lq, Math.max(4, H * .06)); }
    return;
  }
  if (style === 'rap'){
    // her kelime farklı eğim ve boyda; her üç kelimeden biri vurgu renginde
    const r = (hash01(w.idx * 13 + 5) - .5) * .32, s2 = .85 + hash01(w.idx * 7 + 1) * .25;
    g.save(); g.translate(cx, cy); g.rotate(r); g.scale(s2, s2); g.translate(-cx, -cy);
    g.fillStyle = w.idx % 3 === 0 ? P.ac : P.fg; g.fillText(w.text, 0, 0); g.restore();
    return;
  }
  if (style === 'hiz' && age < dur * .9){
    // çizgi film hız izi: hızlıyken kelime hareket yönünde uzar ve eğilir, arkasında vurgu renginde hız çizgileri
    const q = clamp(age / (dur * .9), 0, 1), spd = Math.pow(2, -10 * q), sg = w.idx % 2 ? 1 : -1;
    if (spd > .02){
      g.fillStyle = P.ac;
      for (let k = 0; k < 5; k++){
        const h1 = hash01(w.idx * 29 + k * 7), len = spd * w.w100 * (1.4 + h1 * 1.6), y = -A + (k + .5) * H / 5 + (h1 - .5) * H * .08, th = H * (.025 + h1 * .02);
        const x0 = sg > 0 ? w.w100 + H * .1 : -H * .1 - len;
        g.globalAlpha = a * Math.min(1, spd * 3); g.fillRect(x0, y - th / 2, len, th);
      }
    }
    g.save(); g.translate(cx, cy); g.transform(1, 0, sg * spd * .45, 1, 0, 0); g.scale(1 + spd * 1.1, 1 - spd * .2); g.translate(-cx, -cy);
    g.globalAlpha = a; g.fillStyle = col; g.fillText(w.text, 0, 0); g.restore();
    return;
  }
  if (style === 'origami' && age < .35 + n * .025){
    // kâğıt katlama: her harfin alt yarısı tabandan yatık hâlden kalkar, üst yarısı ortadan katlanmışken açılır;
    // kâğıdın arka yüzü görünürken renk zemine doğru koyulaşır
    const mid = (D - A) / 2;
    for (let i = 0; i < n; i++){
      const pi = clamp((age - i * .025) / .32, 0, 1); if (pi <= 0) continue;
      const cw = cwOf(i), base = vadd(bpt(b, w.lx + w.offs[i] * w.s, w.base, U, V), off);
      const angB = (1 - easeOut(clamp(pi / .45, 0, 1))) * 1.35, Vb = vrot(V, U, angB);
      g.globalAlpha = a * Math.min(1, pi * 5);
      if (setXform(base, U, Vb, w.s, cw / 2, mid)){
        g.save(); g.beginPath(); g.rect(-6, mid, cw + 12, D - mid + 14); g.clip();
        g.fillStyle = mixHex(P.bg, col, .55 + .45 * Math.cos(angB)); g.fillText(w.chars[i], 0, 0); g.restore();
      }
      const angT = (1 - easeOut(clamp((pi - .3) / .7, 0, 1))) * Math.PI * .97, Vt = vrot(Vb, U, -angT);
      const midW = vadd(base, vmul(Vb, mid * w.s)), At = vsub(midW, vmul(Vt, mid * w.s));
      if (setXform(At, U, Vt, w.s, cw / 2, mid)){
        g.save(); g.beginPath(); g.rect(-6, -A - 14, cw + 12, mid + A + 14); g.clip();
        g.fillStyle = mixHex(P.bg, col, .3 + .7 * Math.abs(Math.cos(angT)) * (Math.cos(angT) > 0 ? 1 : .6)); g.fillText(w.chars[i], 0, 0); g.restore();
      }
    }
    return;
  }
  if (active && drawHold(w, age, b)) return;
  if (active && breathe(w, cx)) return;
  g.fillText(w.text, 0, 0);
}

// ===== src/10-kelime-efektleri.js =====
/* ---------- uzatılan hece: şarkıcı satır sonundaki kelimeyi uzatırken son sesli harf gerilir ---------- */
// sesli harf yatayda uzar (uzatma boyunca 1 → 3,4 kat), sonraki harfler kayar; yer yoksa bütün kelime yatayda sıkışır.
// harf vokale göre hafif titrer (vibrato).
const VOWELS = /[aeıioöuüâîûAEIİOÖUÜÂÎÛ]/;
function drawHold(w, age, b){
  if (!S.hold || !w.hold) return false;
  const t0 = .25, s = easeOut(clamp((age - t0) / Math.max(.4, w.hold - t0), 0, 1)); if (s <= 0) return false;
  let vi = -1; for (let i = w.chars.length - 1; i >= 0; i--) if (VOWELS.test(w.chars[i])){ vi = i; break; }
  if (vi < 0) return false;
  const n = w.chars.length, cw = (vi + 1 < n ? w.offs[vi + 1] : w.w100) - w.offs[vi];
  // sağdaki boş yer (yerel yazı birimi): tek kelimelik stillerde kelime ortalı, iki yana da yer var
  const room = Math.max(0, (W * .985 - (w.lx + w.w)) / w.s) + (b && STYLES[b.style].single ? w.lx / w.s : 0);
  // yer yoksa uzama kısılır: kelime en fazla %25 sıkışır (diğer harfler okunur kalsın)
  const extra = Math.min(cw * 2.4 * s, room + w.w100 * .33 * s), k = 1 + extra / Math.max(1, cw);
  const fx = extra > room ? (w.w100 + room) / (w.w100 + extra) : 1, A = w.asc, H = A + w.desc;
  const vib = Math.sin(age * 32) * H * .012 * (.4 + FQ.mi);
  const tx = b && STYLES[b.style].single && fx === 1 ? -Math.min(extra, w.lx / w.s) / 2 : 0;
  g.save(); if (tx) g.translate(tx, 0); g.scale(fx, 1);
  for (let i = 0; i < n; i++){
    if (i < vi) g.fillText(w.chars[i], w.offs[i], 0);
    else if (i > vi) g.fillText(w.chars[i], w.offs[i] + extra, 0);
    else { g.save(); g.translate(w.offs[i], vib); g.scale(k, 1); g.fillText(w.chars[i], 0, 0); g.restore(); }
  }
  g.restore();
  return true;
}
/* ---------- kelime görüntüsü (çıkış efektleri parça parça çizer) ---------- */
// k: yerel yazı birimi başına piksel; görüntü kelimeye bağlı saklanır (renk ya da çözünürlük değişirse yeniden çizilir)
function wordSprite(w, col, k){
  const key = col + '|' + k; if (w.spr && w.sprKey === key) return w.spr;
  const pad = 14, cw = Math.max(1, Math.ceil((w.w100 + pad * 2) * k)), ch = Math.max(1, Math.ceil((w.asc + w.desc + pad * 2) * k));
  const c = w.spr && w.spr.width >= cw && w.spr.height >= ch ? w.spr : document.createElement('canvas');
  c.width = cw; c.height = ch;
  const x = c.getContext('2d'); x.setTransform(k, 0, 0, k, pad * k, (pad + w.asc) * k); x.font = w.font; x.fillStyle = col; x.fillText(w.text, 0, 0);
  w.spr = c; w.sprKey = key; w.sprPad = pad; w.sprK = k; return c;
}
function drawPosterBlock(b, T, P, e){
  // satırın son hâli: bütün kelimeler (tek kelimelik stillerde yalnız sonuncusu), poster belirdikçe görünür
  const list = STYLES[b.style].single ? [b.words[b.words.length - 1]] : b.words;
  for (const w of list){ w.chorus = b.chorus; drawWord(b, w, T, P, 1, POSTER, e, 0, null); PX = PY = 0; }
  if (b.cap && setXform(bpt(b, b.cap.x, b.cap.base), b.U, b.V, b.cap.s, 0, 0)){ g.font = fontStr(false); g.globalAlpha = POSTER * .85; g.fillStyle = P.fg; g.fillText(b.cap.text, 0, 0); }
}
/* ---------- çıkış efektleri: yeni satır başlayınca eski satır EXD sn içinde gösteriyle gider ---------- */
const EXD = 1, EXL = .35;
function drawExit(b, T, q, P){
  const list = STYLES[b.style].single ? [b.words.filter(w => w.t <= T).pop() || b.words[b.words.length - 1]] : b.words;
  for (const w of list){
    const A = w.asc, D = w.desc, H = A + D, n = w.chars.length, col = P.fg;
    const scr = setXform(bpt(b, w.lx, w.base), b.U, b.V, w.s, 0, 0); if (!scr) continue;
    g.font = w.font; g.fillStyle = col;
    // ekranın aşağı yönü yerel yazı uzayında (satır dönük olsa da parçalar ekranda aşağı düşer)
    const m = g.getTransform(), det = (m.a * m.d - m.b * m.c) || 1; let gx = -m.c / det, gy = m.a / det; const gl = Math.hypot(gx, gy) || 1; gx /= gl; gy /= gl;
    if (b.exit === 'kum' || b.exit === 'erime' || b.exit === 'buhar' || b.exit === 'piksel' || b.exit === 'yanma'){
      // görüntü bir kez çizilir, parçaları drawImage ile taşınır (harf başına fillText'ten çok ucuz)
      if (!w.exK) w.exK = clamp(Math.round(scr * 2) / 2, 1, Math.min(4, 4096 / (w.w100 + 28)));
      const k = w.exK, spr = wordSprite(w, col, k), pad = w.sprPad, x0 = -pad, y0 = -A - pad, BW = w.w100 + 2 * pad, BH = H + 2 * pad;
      if (b.exit === 'kum'){
        // kum: soldan sağa doğru taneler kopar, rüzgârla sağa ve yukarı savrulur, küçülerek kaybolur
        const cols = clamp(Math.round(n * 4.5), 10, 34), rows = 6, cw = BW / cols, ch = BH / rows;
        for (let i = 0; i < cols; i++){
          const cd = i / cols * .5;
          if (q <= cd){ g.globalAlpha = 1; g.drawImage(spr, i * cw * k, 0, cw * k, spr.height, x0 + i * cw, y0, cw + .3, BH); continue; }
          for (let j = 0; j < rows; j++){
            const h1 = hash01(w.idx * 131 + i * 17 + j * 7), pc = clamp((q - cd - h1 * .12) / .45, 0, 1), x = x0 + i * cw, y = y0 + j * ch;
            if (pc <= 0){ g.globalAlpha = 1; g.drawImage(spr, i * cw * k, j * ch * k, cw * k, ch * k, x, y, cw + .3, ch + .3); continue; }
            const wind = pc * pc * (H * 1.4 + h1 * H * 2.2), lift = pc * H * (.3 + h1 * .9) - Math.sin(pc * 6 + h1 * 9) * H * .08, sz = 1 - pc * .7;
            g.globalAlpha = 1 - pc;
            g.drawImage(spr, i * cw * k, j * ch * k, cw * k, ch * k, x + wind - gx * lift + cw * (1 - sz) / 2, y - gy * lift + ch * (1 - sz) / 2, cw * sz, ch * sz);
          }
        }
      } else if (b.exit === 'buhar'){
        // buharlaşma: dikey şeritler dalgalanarak yukarı süzülür, incelip söner
        const st = clamp(Math.round(n * 6), 12, 44), sw = BW / st;
        for (let i = 0; i < st; i++){
          const h1 = hash01(w.idx * 61 + i * 19), dq = clamp((q - h1 * .25) / .75, 0, 1), up = dq * dq * H * (.9 + h1 * 1.6), wob = Math.sin(dq * 7 + h1 * 9) * H * .12 * dq;
          g.globalAlpha = 1 - dq;
          g.drawImage(spr, i * sw * k, 0, sw * k, spr.height, x0 + i * sw + wob - gx * up, y0 - gy * up - dq * BH * .25, (sw + .4) * (1 - dq * .5), BH * (1 + dq * .5));
        }
      } else if (b.exit === 'piksel'){
        // piksellere dağılma: kareler rastgele sırayla yerinden kopar, her yöne saçılıp küçülür
        const cols = clamp(Math.round(n * 3.5), 8, 30), rows = 5, cw = BW / cols, ch = BH / rows;
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++){
          const h1 = hash01(w.idx * 97 + i * 13 + j * 29), h2 = hash01(w.idx * 43 + i * 31 + j * 7), pc = clamp((q - h1 * .45) / .55, 0, 1), x = x0 + i * cw, y = y0 + j * ch;
          if (pc <= 0){ g.globalAlpha = 1; g.drawImage(spr, i * cw * k, j * ch * k, cw * k, ch * k, x, y, cw + .3, ch + .3); continue; }
          const a = h2 * 6.2832, dist = pc * pc * H * (1 + h1 * 2), sz = 1 - pc * .8, sn = Math.round(pc * 3) / 3; // konum basamaklı: piksel hissi
          g.globalAlpha = 1 - pc;
          g.drawImage(spr, i * cw * k, j * ch * k, cw * k, ch * k, x + Math.cos(a) * dist * (.4 + sn) + cw * (1 - sz) / 2, y + Math.sin(a) * dist * (.4 + sn) + gy * pc * pc * H * .8 + ch * (1 - sz) / 2, cw * sz, ch * sz);
        }
      } else if (b.exit === 'yanma'){
        // yanma: ateş soldan sağa ilerler; yanan yer vurgu renginde kor olup yukarı savrulur, geride bir şey kalmaz
        const cols = clamp(Math.round(n * 5), 12, 40), rows = 6, cw = BW / cols, ch = BH / rows;
        for (let i = 0; i < cols; i++){
          const cd = i / cols * .6;
          if (q <= cd){ g.globalAlpha = 1; g.drawImage(spr, i * cw * k, 0, cw * k, spr.height, x0 + i * cw, y0, cw + .3, BH); continue; }
          for (let j = 0; j < rows; j++){
            const h1 = hash01(w.idx * 151 + i * 23 + j * 11), pc = clamp((q - cd - h1 * .08) / .32, 0, 1), x = x0 + i * cw, y = y0 + j * ch;
            if (pc <= 0){ g.globalAlpha = 1; g.drawImage(spr, i * cw * k, j * ch * k, cw * k, ch * k, x, y, cw + .3, ch + .3); continue; }
            if (pc >= 1 || !(j >= 1 && j <= 4)) continue; // kenar boşlukları kor üretmez
            const up = pc * H * (.5 + h1 * 1.5), sz = Math.min(cw, ch) * (1 - pc) * .7;
            g.globalAlpha = 1 - pc * pc; g.fillStyle = P.ac;
            g.fillRect(x + Math.sin(pc * 8 + h1 * 9) * H * .08 - gx * up, y - gy * up, sz, sz);
          }
        }
        g.fillStyle = col;
      } else {
        // erime: dikey şeritler farklı hızlarda aşağı akıp uzar, sonda söner
        const st = clamp(Math.round(n * 6), 12, 44), sw = BW / st, fade = 1 - clamp((q - .65) / .35, 0, 1);
        for (let i = 0; i < st; i++){
          const h1 = hash01(w.idx * 71 + i * 13), dq = clamp((q - h1 * .15) / .85, 0, 1), drip = dq * dq * (.55 + h1 * .9);
          g.globalAlpha = fade;
          g.drawImage(spr, i * sw * k, 0, sw * k, spr.height, x0 + i * sw, y0 + drip * H * .5, sw + .4, BH * (1 + drip * 1.2));
        }
      }
      continue;
    }
    if (b.exit === 'domino'){
      // harfler soldan sağa sırayla sağ alt köşelerinin üstünde devrilir, sonra aşağı düşüp söner
      for (let i = 0; i < n; i++){
        const pi = clamp((q - i / n * .4) / .38, 0, 1), cw = (i + 1 < n ? w.offs[i + 1] : w.w100) - w.offs[i];
        if (pi <= 0){ g.globalAlpha = 1; g.fillText(w.chars[i], w.offs[i], 0); continue; }
        const ang = Math.pow(Math.min(1, pi * 1.3), 2) * Math.PI / 2, drop = pi > .77 ? Math.pow((pi - .77) / .23, 2) * H * 1.2 : 0, px = w.offs[i] + cw;
        g.save(); g.globalAlpha = 1 - clamp((pi - .7) / .3, 0, 1); g.translate(px, D + drop); g.rotate(ang); g.translate(-px, -D); g.fillText(w.chars[i], w.offs[i], 0); g.restore();
      }
      continue;
    }
    if (b.exit === 'kirilma'){
      // cam gibi kırılma: önce çatlaklar belirir, sonra üçgen parçalar dışarı ve aşağı savrulup döner
      if (!w.shards){
        const C2 = 4, R2 = 2, L0 = -8, R0 = w.w100 + 8, T0 = -A - 8, B0 = D + 8, P2 = [];
        for (let j = 0; j <= R2; j++) for (let i = 0; i <= C2; i++){ const inner = i && j && i < C2 && j < R2, h1 = hash01(w.idx * 53 + i * 7 + j * 31), h2 = hash01(w.idx * 37 + i * 11 + j * 3);
          P2.push([L0 + (R0 - L0) * (i + (inner ? (h1 - .5) * .6 : 0)) / C2, T0 + (B0 - T0) * (j + (inner ? (h2 - .5) * .6 : 0)) / R2]); }
        const id = (i, j) => P2[j * (C2 + 1) + i], mx = w.w100 / 2, my = (D - A) / 2; w.shards = [];
        for (let j = 0; j < R2; j++) for (let i = 0; i < C2; i++){
          const a1 = id(i, j), b1 = id(i + 1, j), c1 = id(i + 1, j + 1), d1 = id(i, j + 1), flip = hash01(w.idx * 13 + i * 5 + j) < .5;
          for (const tri of flip ? [[a1, b1, c1], [a1, c1, d1]] : [[a1, b1, d1], [b1, c1, d1]]){
            const cx2 = (tri[0][0] + tri[1][0] + tri[2][0]) / 3, cy2 = (tri[0][1] + tri[1][1] + tri[2][1]) / 3, h = hash01(w.idx * 97 + w.shards.length * 19);
            const dx = cx2 - mx, dy = cy2 - my, l = Math.hypot(dx, dy) || 1, sp = H * (1 + h * 1.6);
            w.shards.push({tri, cx: cx2, cy: cy2, vx: dx / l * sp, vy: dy / l * sp * .6, rs: (hash01(w.idx * 41 + w.shards.length * 23) - .5) * 5});
          }
        }
      }
      if (q < .12){
        g.globalAlpha = 1; g.fillText(w.text, 0, 0);
        g.strokeStyle = P.bg; g.lineWidth = H * .025; g.globalAlpha = q / .12; g.beginPath();
        for (const s of w.shards){ g.moveTo(s.tri[0][0], s.tri[0][1]); g.lineTo(s.tri[1][0], s.tri[1][1]); g.lineTo(s.tri[2][0], s.tri[2][1]); g.closePath(); }
        g.stroke(); continue;
      }
      const t = (q - .12) / .88, fall = t * t * H * 3.2;
      for (const s of w.shards){
        g.save(); g.globalAlpha = 1 - Math.pow(t, 1.5);
        g.translate(s.cx + s.vx * t + gx * fall, s.cy + s.vy * t + gy * fall); g.rotate(s.rs * t); g.translate(-s.cx, -s.cy);
        g.beginPath(); g.moveTo(s.tri[0][0], s.tri[0][1]); g.lineTo(s.tri[1][0], s.tri[1][1]); g.lineTo(s.tri[2][0], s.tri[2][1]); g.closePath(); g.clip();
        g.fillText(w.text, 0, 0); g.restore();
      }
    }
  }
}
/* ---------- nefes alan harfler: söylenen kelimenin kalınlığı canlı sesle değişir (değişken yazı tipi) ---------- */
// genişlik değişince kelime yerinden taşmasın diye yatayda eski genişliğe ölçeklenir
let BRE = 0;
function breathe(w, cx){
  const F = TH.big;
  if (!S.breath || w.small || F.f === 'Instrument Serif') return false;
  // temanın kendi kalınlığı çevresinde (sessizde biraz incelir, vokal/basta kalınlaşır); yüklenen aralık 400–900
  const wt = Math.round(clamp(F.w - 160 + 300 * BRE, 400, 900) / 10) * 10;
  const f2 = msFont(wt);
  if (!w.adv) w.adv = g.measureText(w.text).width; // g.font şu an kelimenin kendi yazı tipi
  g.font = f2; const nw = g.measureText(w.text).width || w.adv;
  g.save(); g.translate(cx, 0); g.scale(w.adv / nw, 1); g.translate(-cx, 0); g.fillText(w.text, 0, 0); g.restore();
  g.font = w.font;
  return true;
}

/* ---------- bütün satır efektleri: halka ve şerit ---------- */
// satırın harfleri tek dizi hâlinde (ana yazı tipi), ölçüler bloğa bir kez yazılır
function lineGlyphs(b){
  if (b.gl) return b.gl;
  g.font = fontStr(false);
  const sp = g.measureText(' ').width, list = [];
  let x = 0;
  b.words.forEach((w, k) => { if (k) x += sp; for (const ch of w.chars){ const cw = g.measureText(ch).width; list.push({ch, x, cw, w}); x += cw; } });
  const m = inkOf(b.words.map(w => w.text).join(' '));
  return b.gl = {list, len: Math.max(1, x), asc: m.asc, desc: m.desc};
}
function glyphColor(w, T, ai, P){ return w.idx === ai ? P.ac : P.fg; }
function drawRing(b, T, P, ai, ba, e, kick){
  // eğik halka; söylenen kelime hep önde durur (halka ona doğru yumuşakça döner), arka yüz çok silik
  // harf boyutu sabit; uzun satırda halka büyür (kenarları kadrajdan taşabilir, öndeki kelime hep aynı büyüklükte)
  const G = lineGlyphs(b), s = W * .16 / G.asc, R0 = Math.max(W * .42, G.len * s / (2 * Math.PI * .82)), q = easeOut(clamp((T - b.t0 + LEAD) / .8, 0, 1));
  const R = R0 * (.6 + .4 * q) * (1 + kick * .03);
  const tilt = .3;
  // hedef açı: etkin (yoksa ilk) kelimenin ortası önde
  const aw = b.words.find(w => w.idx === ai) || b.words.filter(w => w.t <= T).pop() || b.words[0];
  const its = G.list.filter(it => it.w === aw), mid = its.length ? (its[0].x + its[its.length - 1].x + its[its.length - 1].cw) / 2 : G.len / 2;
  const goal = -(mid - G.len / 2) * s / R0;
  if (b.rr == null) b.rr = goal;
  b.rr += (goal - b.rr) * (1 - Math.exp(-RDT * 4)); // yumuşak dönüş
  const rot = b.rr + Math.sin(T * .35) * .04;
  const U = b.U, V = vrot(b.V, b.U, tilt), N = vrot(b.N, b.U, tilt);
  // halka merkezi geride: ön yüz tam kameranın baktığı noktada (blok merkezi) durur
  const RC = vadd(b.C, vmul(N, R));
  const items = G.list.map(it => { const th = rot + (it.x + it.cw / 2 - G.len / 2) * s / R; return {it, th, c: Math.cos(th)}; });
  items.sort((x, y) => x.c - y.c); // arkadakiler önce
  g.font = fontStr(false);
  const yb = (G.asc - G.desc) / 2;
  for (const {it, th, c} of items){
    const sn = Math.sin(th), pos = vadd(RC, vadd(vmul(U, sn * R), vmul(N, -c * R)));
    const tU = vadd(vmul(U, c), vmul(N, sn));
    if (!setXform(pos, tU, V, s, 0, 0)) continue;
    const sung = it.w.t <= T;
    // ön yüz: yana döndükçe hafif söner; arka yüz: çok silik
    const face = c > 0 ? .35 + .65 * c : .08;
    g.globalAlpha = ba * q * face * (sung ? 1 : .45);
    g.fillStyle = glyphColor(it.w, T, ai, P);
    g.fillText(it.ch, -it.cw / 2, yb);
  }
}function drawBands(b, T, P, ai, ba, e){
  // üç çapraz bant: satır tekrar eder, bantlar sırayla yandan girer ve ters yönlere akar
  const G = lineGlyphs(b), txt = b.words.map(w => w.text).join(' ') + '   ';
  g.font = fontStr(false);
  const tw = g.measureText(txt).width, s = W * .085 / G.asc, H2 = G.asc + G.desc, pad = H2 * .28;
  const cols = [[P.fg, P.bg], [P.ac, P.bg], [P.bg, P.fg]], angs = [-.32, .26, -.08];
  const L2 = W * 1.6 / s;
  for (let k = 0; k < 3; k++){
    const q = easeOut(clamp((T - b.t0 + LEAD - k * .1) / .7, 0, 1)); if (q <= 0) continue;
    const ang = angs[k] * (.6 + .4 * S.rot), U2 = vrot(b.U, b.N, ang), V2 = vrot(b.V, b.N, ang);
    const Ck = vadd(b.C, vmul(b.V, (k - 1) * W * .2));
    if (!setXform(Ck, U2, V2, s, 0, 0)) continue;
    const dir = k % 2 ? 1 : -1, slide = (1 - q) * L2 * 2 * dir;
    const scroll = ((T * (60 + 90 * e) * dir) % tw + tw) % tw;
    g.globalAlpha = ba;
    g.fillStyle = cols[k][0]; g.fillRect(-L2 + slide, -G.asc - pad, 2 * L2, H2 + 2 * pad);
    g.fillStyle = cols[k][1];
    for (let x = -L2 - tw + scroll + slide; x < L2 + slide; x += tw) g.fillText(txt, x, 0);
  }
}
/* ---------- zemin dokusu: kamera hareketi okunsun diye silik 3D noktalar ---------- */
const DOTS = (() => { const r = rngFrom(7), o = []; for (let i = 0; i < 160; i++) o.push([(r() - .5) * 9000, (r() - .5) * 9000, r() * 3000 + 400]); return o; })();
function drawDots(P, kick){
  const B = 9000, e = CAM.eye;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = P.fg;
  for (const s of DOTS){
    const p = [e[0] + ((s[0] - e[0]) % B + B * 1.5) % B - B / 2, e[1] + ((s[1] - e[1]) % B + B * 1.5) % B - B / 2, s[2]];
    const q = proj(p); if (!q) continue;
    const nr = mouseNear(q[0], q[1], cv.height * .22), r = Math.max(1, 1600 / q[2] * (1 + kick * .5)) * cv.height / 1080 * (1 + nr * 2.2); // imlecin çevresinde büyür
    g.globalAlpha = .1 + kick * .06 + nr * .3; g.fillRect(q[0] - r, q[1] - r, r * 2, r * 2);
  }
}

/* ---------- frekans bantları (yumuşatılmış): bas, orta (vokal), tiz ---------- */
const FQ = {lo: 0, mi: 0, hi: 0};
function fqTick(dt){
  const on = L.packets > 30;
  for (const [k, v] of [['lo', L.low], ['mi', L.mid], ['hi', L.high]]){ const x = on ? clamp(v, 0, 1) : 0; FQ[k] += (x - FQ[k]) * Math.min(1, dt * (x > FQ[k] ? 16 : 5)); }
}

// ===== src/11-gecisler.js =====
/* ---------- geçişler ---------- */
// Satır değişiminde (yeni satırın ilk karesinde) bir geçiş seçilir: nakarata giriş/çıkışta renk bloğu silme, düet/arka vokalde
// bölünmüş ekran. Geçişler eski karenin görüntüsünü (SNAP) kullanır.
const SNAP = document.createElement('canvas'), sng = SNAP.getContext('2d');
// ekran geçişi: saat ↔ sözler ya da yeni şarkı. Eski kare (XS) hareketle ekrandan çıkar, yeni ekran (canlı kare, NS)
// hafif büyükten yerine oturur. Türler: bol (ekran ikiye bölünüp ayrılır), zoom (eskinin içine dalış), jaluzi (şeritler),
// kayma (yeni ekran eskisini iter), sade (eski yumuşak söner). Geçiş sürerken gelen yeni tetik görmezden gelinir:
// eski ekran gerçek eski ekran kalır, alttaki yeni ekran zaten canlı güncellenir (art arda iki geçiş olmaz).
const XS = document.createElement('canvas'), xsg = XS.getContext('2d');
const NS = document.createElement('canvas'), nsg = NS.getContext('2d');
const TRANS = ['bol', 'zoom', 'jaluzi', 'kayma', 'murekkep', 'iris', 'sayfa'];
let FADE = null, lastTrans = '';
const trIO = q => q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;   // yavaş başla, hızlan, yavaş otur
const trOut = q => q >= 1 ? 1 : 1 - Math.pow(2, -9 * q);                      // hızlı gel, yumuşak otur
function screenFade(){
  if (!last || !cv.width) return; // henüz hiç kare çizilmedi
  if (FADE && nowS() - FADE.t0 < FADE.dur * .7) return;
  if (XS.width !== cv.width || XS.height !== cv.height){ XS.width = cv.width; XS.height = cv.height; }
  xsg.setTransform(1, 0, 0, 1, 0, 0); xsg.clearRect(0, 0, XS.width, XS.height); xsg.drawImage(cv, 0, 0);
  let k = S.trans || 'oto';
  if (k === 'oto'){ const c = TRANS.filter(x => x !== lastTrans); k = c[Math.floor(Math.random() * c.length)]; }
  lastTrans = k;
  // bölme çizgisi: dikey, yatay ya da çapraz
  const ang = [Math.PI / 2, 0, .38, -.38][Math.floor(Math.random() * 4)];
  FADE = {t0: nowS(), k, ang, dir: Math.random() < .5 ? 1 : -1, ac: pre().ac, seeds: Array.from({length: 7}, () => [Math.random(), Math.random(), Math.random()]),
    dur: k === 'sade' ? .9 : k === 'jaluzi' ? 1.25 : k === 'bol' ? 1.15 : k === 'zoom' ? .95 : k === 'iris' ? 1.2 : k === 'murekkep' ? 1.15 : 1.05};
}
function drawFade(){
  if (!FADE) return;
  const VW = cv.width, VH = cv.height, q = (nowS() - FADE.t0) / FADE.dur, k = FADE.k;
  if (q >= 1 || q < 0 || XS.width !== VW || XS.height !== VH){ FADE = null; return; }
  const sc = (s, ox, oy) => g.setTransform(s, 0, 0, s, VW / 2 * (1 - s) + (ox || 0), VH / 2 * (1 - s) + (oy || 0));
  g.save(); g.globalAlpha = 1;
  if (k === 'sade'){
    const e = q * q * (3 - 2 * q); sc(1 + .04 * e); g.globalAlpha = 1 - e; g.drawImage(XS, 0, 0); g.restore(); return;
  }
  // yeni ekranın kopyası (bu karede çizilmiş hâli); altta büyükten oturur
  if (NS.width !== VW || NS.height !== VH){ NS.width = VW; NS.height = VH; }
  nsg.setTransform(1, 0, 0, 1, 0, 0); nsg.drawImage(cv, 0, 0);
  if (k === 'bol'){
    // önce ortada vurgu renginde ince bir çatlak açılır, sonra iki yarı birbirinden uzaklaşıp hafifçe döner
    const p = clamp((q - .14) / .86, 0, 1), e = trIO(p);
    sc(1 + .1 * (1 - trOut(p))); g.drawImage(NS, 0, 0);
    const a = FADE.ang, nx = -Math.sin(a), ny = Math.cos(a), R = Math.hypot(VW, VH), cx = VW / 2, cy = VH / 2;
    const tx = Math.cos(a) * R, ty = Math.sin(a) * R, m = Math.min(VW, VH);
    const crack = q < .14 ? Math.sin(q / .14 * Math.PI / 2) * m * .006 : m * .006;
    const dist = crack + e * R * .62;
    for (const sd of [1, -1]){
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.translate(cx + nx * dist * sd, cy + ny * dist * sd); g.rotate(sd * .06 * e * FADE.dir); g.translate(-cx, -cy);
      g.save();
      g.beginPath(); g.moveTo(cx - tx, cy - ty); g.lineTo(cx + tx, cy + ty);
      g.lineTo(cx + tx + nx * R * sd, cy + ty + ny * R * sd); g.lineTo(cx - tx + nx * R * sd, cy - ty + ny * R * sd); g.closePath();
      g.clip(); g.drawImage(XS, 0, 0);
      // kesik kenarı vurgu renginde (yarıya kırpıldığı için her parçada ince bir şerit kalır)
      g.strokeStyle = FADE.ac; g.lineWidth = m * .012; g.beginPath(); g.moveTo(cx - tx, cy - ty); g.lineTo(cx + tx, cy + ty); g.stroke();
      g.restore();
    }
  } else if (k === 'zoom'){
    // eski ekranın içine dalış: eski hızla büyüyüp saydamlaşır (iki kat hayalet = hız hissi), yeni büyükten oturur
    sc(1.18 - .18 * trOut(q)); g.drawImage(NS, 0, 0);
    const o = q * q, al = clamp(1 - q * 1.5, 0, 1);
    sc(1 + .9 * o); g.globalAlpha = al; g.drawImage(XS, 0, 0);
    sc(1 + 1.15 * o); g.globalAlpha = al * .35; g.drawImage(XS, 0, 0);
  } else if (k === 'jaluzi'){
    // eski ekran dikey şeritlere ayrılır, şeritler sırayla (bir yandan öbür yana) aşağı-yukarı kayıp çıkar
    sc(1.07 - .07 * trOut(q)); g.drawImage(NS, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const n = VW > VH * 1.1 ? 9 : 6, w = VW / n, st = .045;
    for (let i = 0; i < n; i++){
      const j = FADE.dir > 0 ? i : n - 1 - i, p = clamp((q - j * st) / (1 - st * (n - 1)), 0, 1);
      if (p >= 1) continue;
      const off = (i % 2 ? 1 : -1) * trIO(p) * VH * 1.05, x0 = Math.floor(i * w), x1 = Math.ceil((i + 1) * w);
      g.drawImage(XS, x0, 0, x1 - x0, VH, x0, off, x1 - x0, VH);
    }
  } else if (k === 'murekkep'){
    // mürekkep: yeni ekran, farklı hızlarda büyüyen lekelerin içinden görünür; lekelerin kenarı vurgu renginde
    const e = trIO(q), R = Math.hypot(VW, VH) * 1.02, bw = Math.min(VW, VH) * .012 * (1 - q);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(XS, 0, 0);
    const blobs = grow => { g.beginPath(); for (const s of FADE.seeds){ const r = R * Math.pow(e, 1 + s[2] * 1.8) + grow; if (r <= 0) continue; const x = s[0] * VW, y = s[1] * VH; g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832); } };
    if (bw > .5){ blobs(bw); g.fillStyle = FADE.ac; g.fill(); }
    blobs(0); g.clip(); g.drawImage(NS, 0, 0);
  } else if (k === 'iris'){
    // iris: eski ekran ortaya doğru kapanan dairede kalır, sonra yeni ekran aynı daireden açılır; dışarısı vurgu renginde
    const R = Math.hypot(VW, VH) / 2 * 1.02, close = q < .5, r = close ? R * (1 - trIO(q / .5)) : R * trIO((q - .5) / .5);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (close) g.drawImage(XS, 0, 0); // açılırken tuvalde zaten yeni ekran var
    g.beginPath(); g.rect(0, 0, VW, VH); g.arc(VW / 2, VH / 2, Math.max(0, r), 0, 6.2832, true); g.fillStyle = FADE.ac; g.fill('evenodd');
  } else if (k === 'sayfa'){
    // sayfa çevirme: eski ekran sağdan sola kıvrılarak açılır; kıvrımın arkası açık renkli, önünde ince gölge
    const e = trIO(q), d = FADE.dir, sl = VH * .12, edge = lerp(VW + sl, -sl - VW * .2, e), fw = Math.min(VW * .2, (VW + sl - edge) * .5), P0 = pre();
    g.setTransform(d > 0 ? 1 : -1, 0, 0, 1, d > 0 ? 0 : VW, 0);
    const poly = (xa, xb) => { g.beginPath(); g.moveTo(xa + sl, 0); g.lineTo(xb + sl, 0); g.lineTo(xb - sl, VH); g.lineTo(xa - sl, VH); g.closePath(); };
    g.save(); poly(-VW, edge); g.clip(); if (d < 0) g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(XS, 0, 0); g.restore();
    g.fillStyle = mixHex(P0.bg, '#000000', .3); poly(edge + fw, edge + fw + Math.min(VW, VH) * .012); g.fill();
    g.fillStyle = mixHex(P0.bg, P0.fg, .82); poly(edge, edge + fw); g.fill();
  } else {
    // kayma: yeni ekran yandan gelip eskisini iter; eski geri çekilirken biraz küçülür, arada vurgu renginde ince şerit
    const e = trIO(q), d = FADE.dir, bw = Math.min(VW, VH) * .012;
    const s = 1 - .08 * e;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = mixHex(pre().bg, '#000000', .35); g.fillRect(0, 0, VW, VH);
    g.setTransform(s, 0, 0, s, VW / 2 * (1 - s) - d * e * VW, VH / 2 * (1 - s)); g.drawImage(XS, 0, 0);
    const nxp = d * (1 - e) * (VW + bw);
    g.setTransform(1, 0, 0, 1, nxp, 0); g.drawImage(NS, 0, 0);
    g.fillStyle = FADE.ac; g.fillRect(d > 0 ? -bw : VW, 0, bw, VH);
  }
  g.restore();
}
function snapshot(){ if (SNAP.width !== cv.width || SNAP.height !== cv.height){ SNAP.width = cv.width; SNAP.height = cv.height; } sng.setTransform(1, 0, 0, 1, 0, 0); sng.drawImage(cv, 0, 0); }
let RLI = -1, WP = null, SPL = null, SPLlast = -99;
const BC = {n: 0, last: -9, cut: -9};

// renk bloğu silme: eğik iki renkli bant ekranı süpürür; bandın önünde eski kare, arkasında yeni (ters renkli) sahne
function drawWipe(T, P){
  const q = clamp((T - WP.t0) / WP.dur, 0, 1); if (q >= 1 || T < WP.t0 - .1){ WP = null; return; }
  const VW = cv.width, VH = cv.height, s = VH * .35, b1 = VW * .16, b2 = VW * .05;
  const e2 = q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2, xL = lerp(-s, VW + s + b1 + b2, e2);
  const poly = (xa, xb) => { g.beginPath(); g.moveTo(xa + s, 0); g.lineTo(xb + s, 0); g.lineTo(xb, VH); g.lineTo(xa, VH); g.closePath(); };
  g.save(); g.globalAlpha = 1;
  if (WP.dir < 0) g.setTransform(-1, 0, 0, 1, VW, 0); else g.setTransform(1, 0, 0, 1, 0, 0);
  g.save(); poly(xL, VW + s + 10); g.clip(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(SNAP, 0, 0); g.restore();
  g.fillStyle = P.ac; poly(xL - b1, xL); g.fill();
  g.fillStyle = P.fg; poly(xL - b1 - b2, xL - b1); g.fill();
  g.restore();
}
// bölünmüş ekran: arka vokal cevabı, düette konuşan değişimi ya da hızlı kısa karşılıklı satırlar.
// Sol panelde önceki satır (ters renklerle, kendi kamerasıyla), sağda yeni satır; ayraç eğik vurgu çizgisi.
function splitWanted(pb, cb, T){
  if (!S.split || cv.width < cv.height * 1.2 || POSTER > 0) return false;
  if (STYLES[pb.style].whole || STYLES[cb.style].whole || STYLES[pb.style].dom || STYLES[cb.style].dom) return false;
  const a = pb.words, c = cb.words;
  if (c[0].paren && !a[0].paren) return true;
  if (a[0].spk && c[0].spk && a[0].spk !== c[0].spk) return true;
  return a.length <= 4 && c.length <= 4 && cb.t0 - pb.t0 < 2.6 && T - SPLlast > 20 && Math.random() < .35;
}
function splitAmt(T){
  if (!SPL) return 0;
  let s = easeOut(clamp((T - SPL.t0) / .45, 0, 1));
  if (SPL.endT != null){ const c = clamp((T - SPL.endT) / .45, 0, 1); if (c >= 1 || T < SPL.t0){ SPL = null; return 0; } s *= 1 - easeOut(c); }
  return s;
}
function drawSplit(T, P, e){
  const A = blocks[SPL.a]; if (!A) return;
  const VW = cv.width, VH = cv.height, sl = VH * .12, xd = lerp(-sl - VW * .01, VW / 2, SPLS), Pi = invPal(P);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  g.beginPath(); g.moveTo(0, 0); g.lineTo(xd + sl, 0); g.lineTo(xd - sl, VH); g.lineTo(0, VH); g.closePath(); g.clip();
  g.fillStyle = Pi.bg; g.fillRect(0, 0, VW, VH);
  // geçici kamera: blok sol panele sığar ve tam karşıdan görünür
  const keep = [CAM.eye, CAM.f, CAM.r, CAM.up, CAM.zoom, VOX, SX, SY];
  const tan = Math.tan(FOV / 2), asp = VW / 2 / VH, d = Math.max(W / 2 / asp, A.h / 2) / tan * 1.3, f = A.N, r = vnorm(vcross(f, vmul(A.V, -1)));
  CAM.eye = vsub(A.C, vmul(f, d)); CAM.f = f; CAM.r = r; CAM.up = vcross(r, f); CAM.zoom = 1 + L.beat * .015;
  VOX = xd / 2 - VW / 2 - VW * .25 * (1 - SPLS); SX = SY = 0;
  for (const w of STYLES[A.style].single ? [A.words[A.words.length - 1]] : A.words){ w.chorus = A.chorus; drawWord(A, w, T, Pi, 1, 1, e, 0, null); PX = PY = 0; }
  [CAM.eye, CAM.f, CAM.r, CAM.up, CAM.zoom, VOX, SX, SY] = keep;
  g.restore();
  const lw = VW * .005; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = P.ac;
  g.beginPath(); g.moveTo(xd + sl - lw, 0); g.lineTo(xd + sl + lw, 0); g.lineTo(xd - sl + lw, VH); g.lineTo(xd - sl - lw, VH); g.closePath(); g.fill();
}
// vuruşa kesme: tempo güvenilirken, sıradaki satır 0.3 sn içinde başlayacaksa ve vuruş geldiyse satır vuruşa çekilir,
// kamera yolculuk yerine sert kesmeyle yeni satıra geçer (klip montajı). Art arda iki kesme olmaz, enerjik bölümde ya da nakaratta.
function beatSure(){
  if (L.ivs.length < 6) return false;
  const s = [...L.ivs].sort((a, b) => a - b), med = s[s.length >> 1];
  return (s[(s.length * 3) >> 2] - s[s.length >> 2]) / med < .2;
}
function beatCut(T, ai){
  if (ai < 0 || POSTER > 0) return;
  const nx = words[ai + 1]; if (!nx || nx.wi !== 0) return;
  const dn = nx.t - T; if (dn <= 0 || dn > .3) return;
  if (BC.last === nx.li - 1 || !beatSure() || (energy() < .5 && !isChorusLi(nx.li)) || Math.random() > .6) return;
  nx.t = Math.max(T, words[ai].t + .01); if (blocks[nx.li]) blocks[nx.li].t0 = nx.t;
  BC.last = nx.li; BC.cut = nx.li; L.beat = 1;
}
function lineChange(pb, cb, T){
  if (BC.cut === cb.li) snapCam = true; // vuruşa kesme
  if (TH.film){ if (SPL && SPL.endT == null) SPL.endT = T; return; }   // film: satır yerinde değişir; ekran geçişi, bölünmüş ekran, renk bloğu yok
  // düet/arka vokal: bölünmüş ekran (renk bloğundan önce gelir; nakarat sınırına denk gelse de konuşan değişimi gösterilir)
  if (splitWanted(pb, cb, T)){ SPL = {a: pb.li, b: cb.li, t0: SPL && SPL.endT == null ? SPL.t0 : T, endT: null}; SPLlast = T; return; }
  // karışık düzen: mekân ↔ ana sahne geçişinde renk değişimini sis taşır (renk bloğu süpürmesi araya girmez)
  if (!STYLES[pb.style].city !== !STYLES[cb.style].city){ if (SPL && SPL.endT == null) SPL.endT = T; return; }
  // nakarata giriş/çıkış: paletler değişir, değişim renk bloğuyla süpürülür
  if (S.wipe && pb.chorus !== cb.chorus){ snapshot(); WP = {t0: T, dur: .6, dir: cb.chorus ? 1 : -1}; if (SPL && SPL.endT == null) SPL.endT = T; return; }
  if (SPL && SPL.endT == null) SPL.endT = T;
}

// ===== src/12-yazi3d.js =====
/* ---------- 3D yazı stilleri (three.js + troika yazısı, GSAP çizelgeleri) ----------
   Bu stillerde harfler gerçek 3D nesnedir: WebGL katmanında, sözlerin kamerasıyla birebir aynı kamerayla çizilir ve
   sinema efektlerinden geçer. Her blok bir düğüm ağacıdır (blok → sahne → kelime → harf → iç): düğümlerin CSS'e benzer
   değerleri (x, y, z px; rotationX/Y/Z derece; scale; autoAlpha) ve dönme merkezi vardır, GSAP onları düz nesne olarak
   oynatır, her karede matrise çevrilir. Zaman çizelgeleri duraklatılmış kurulur ve her karede şarkı saatine göre konumlanır
   (tl.time): sarma, duraklatma ve uykudan dönüş kendiliğinden doğru olur. Blok düzleminin yerel koordinatları
   (x sağa U, y aşağı V, z okura −N) dünyaya, dünya three'ye (x, −y, −z) çevrilir.
   Stiller: kup (kelimeler dönen küpün yüzlerinde), koridor (harfler derinden uçar, biten satır kameranın yanından geçer),
   sayfa (satır kâğıt gibi kenarından açılır ve çevrilip gider), sarmal (harfler dönen sarmal silindirde, söylenen öne döner),
   toplanma (uzayda süzülen harfler söylenince dönerek yerine kilitlenir), pano (havaalanı tabelası gibi takla atan harfler),
   sahneyle bütünleşenler: yildiz (galaksi), arazi (zeminden kalkan kelimeler). */
const G3 = new Map(); // blok → {root, st, tl, ws, ls, upd, fade}
const G3PRE = 1.2; // çizelgenin 0 anı satır başlangıcından bu kadar önce (süzülme / hazırlık için)
const D2R = Math.PI / 180;
const fbC = {};
function fbMet(font){ if (!fbC[font]){ g.font = font; const m = g.measureText('HÇg'); const a = m.fontBoundingBoxAscent || m.actualBoundingBoxAscent * 1.25 || 90; fbC[font] = [a, m.fontBoundingBoxDescent || a * .3]; } return fbC[font]; }

// CSS 3D benzeri düğüm. Kutu: (left, top) köşesi, bw × bh boyutu; dönme merkezi (ox, oy) kutuya göre (varsayılan orta).
// Yerel matris = T(left, top) · T(o) · T(x, y, z) · Rz · Ry · Rx · S · base · T(−o)   (base: değişmeyen ek dönüşüm)
class N3 {
  constructor(parent, left, top, bw, bh){
    this.x = this.y = this.z = this.rotationX = this.rotationY = this.rotationZ = 0; this.scale = this.autoAlpha = this.opacity = 1;
    this.left = left || 0; this.top = top || 0; this.bw = bw || 0; this.bh = bh || 0; this.ox = this.bw / 2; this.oy = this.bh / 2;
    this.base = null; this.hidden = false; this.kids = []; this.mesh = null;
    if (parent) parent.kids.push(this);
  }
}
let Y3 = null; // three nesneleri (ilk kullanımda kurulur)
function y3Init(){
  if (Y3) return Y3.ok;
  const T3 = window.THREE, TT = window.TT;
  Y3 = {ok: false};
  if (!T3 || !TT || !window.KKFONTS || !bg3Init() || !B3.fxOk){ for (const k in STYLES) if (STYLES[k].dom) STYLES[k].auto = false; return false; }
  Y3.scene = new T3.Scene();
  Y3.cam = new T3.PerspectiveCamera(50, 16 / 9, 10, 2e5);
  Y3.m = [new T3.Matrix4(), new T3.Matrix4(), new T3.Matrix4(), new T3.Matrix4()];
  Y3.flip = new T3.Matrix4().makeScale(1, -1, 1);
  Y3.v = [new T3.Vector3(), new T3.Vector3(), new T3.Vector3()];
  Y3.mat = new T3.MeshBasicMaterial({side: T3.DoubleSide, transparent: true, depthWrite: false, toneMapped: false});
  // yazı katmanı: 2D dokunun üstünde, yalnız derinlik temizlenerek (3D sahnenin derinliği yazıyı örtmesin)
  Y3.clear = new window.PP.ClearPass(false, true, false);
  Y3.pass = new window.PP.RenderPass(Y3.scene, Y3.cam); Y3.pass.clearPass.enabled = false;
  const ps = B3.comp.passes, at = ps.indexOf(B3.pov) + 1;
  B3.comp.addPass(Y3.clear, at); B3.comp.addPass(Y3.pass, at + 1);
  // fontlar arka planda önceden işlenir: ilk 3D satırın ilk kelimesi font hazırlanırken kaybolmasın
  const CH = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZabcçdefgğhıijklmnoöprsştuüvyz0123456789';
  for (const k in window.KKFONTS) TT.preloadFont({font: window.KKFONTS[k], characters: CH}, () => {});
  return Y3.ok = true;
}
// w.font ("900 100px \"Big Shoulders Display\", …") → gömülü font (yoksa ailenin en yakın ağırlığı)
const fontUrlC = {};
function fontUrl(font){
  if (fontUrlC[font]) return fontUrlC[font];
  const m = /^(italic )?(\d+) 100px "([^"]+)"/.exec(font) || [], fam = (m[3] || 'Big Shoulders Display').replace(/ /g, '').toLowerCase();
  const wt = +(m[2] || 900), it = m[1] ? '-i' : '', keys = Object.keys(window.KKFONTS);
  let best = null, bd = 1e9;
  for (const k of keys){ const x = /^(.+)-(\d+)(-i)?$/.exec(k); if (!x || x[1] !== fam) continue; const d = Math.abs(+x[2] - wt) + ((x[3] || '') === it ? 0 : 500); if (d < bd){ bd = d; best = k; } }
  return fontUrlC[font] = window.KKFONTS[best || keys[0]];
}
// harf yazısı: taban çizgisi düğümün (0, asc) noktasında; three'nin y'si yukarı olduğu için çizimde dikeyde çevrilir
function y3Glyph(node, ch, font, size, asc){
  const t = new window.TT.Text();
  t.text = ch; t.font = fontUrl(font); t.fontSize = size; t.anchorX = 'left'; t.anchorY = 'bottom-baseline';
  t.material = Y3.mat; t.matrixAutoUpdate = false; t.frustumCulled = false; t.color = new window.THREE.Color(1, 1, 1);
  t.sync(); Y3.scene.add(t);
  node.mesh = t; node.asc = asc;
  return t;
}
const g3n = (parent, left, top, bw, bh) => new N3(parent, left, top, bw, bh);
function g3Build(b){
  const root = g3n(null, 0, 0, W, b.h), st = g3n(root, 0, 0, W, b.h);
  const ws = [], ls = [];
  for (const w of b.words){
    const we = g3n(st, 0, 0, W, b.h), [fa, fd] = fbMet(w.font), fs = 100 * w.s, bh = (fa + fd) * w.s;
    const wo = {w, el: we, ls: [], col: '', fs};
    w.chars.forEach((ch, i) => {
      const adv = ((i + 1 < w.chars.length ? w.offs[i + 1] : w.w100) - w.offs[i]) * w.s;
      const x = w.lx + w.offs[i] * w.s, y = w.base - fa * w.s;
      const ce = g3n(we, x, y, Math.max(1, adv), bh), ci = g3n(ce, 0, 0, Math.max(1, adv), bh);
      if (ch.trim()) y3Glyph(ci, ch, w.font, fs, fa * w.s);
      const lo = {el: ce, in: ci, ch, cur: ch, w, i, cx: x + adv / 2, cy: w.base - w.asc * w.s / 2, adv};
      wo.ls.push(lo); ls.push(lo);
    });
    ws.push(wo);
  }
  const o = {root, st, ws, ls, tl: gsap.timeline({paused: true}), upd: null, fade: 1};
  const nx = lineWords[b.li + 1], R = rngFrom(0xA5A5 ^ Math.imul(b.li + 1, 2654435761) ^ strHash(M.key || ''));
  const wt = w => w.t - b.t0 + G3PRE;
  const exitAt = nx && nx[0] ? nx[0].t - b.t0 + G3PRE : null;
  G3STYLE[b.style](b, o, wt, exitAt, R);
  o.tl.set({}, {}, (exitAt != null ? exitAt : wt(b.words[b.words.length - 1]) + 2) + 1.5); // çizelge sonu
  return o;
}
// kelime girişleri: koridor/sayfa/toplanma/pano stillerinde her kelime (karışık açıkken) bunlardan birini alır
const G3ENTER = ['derin', 'kalk', 'toplan', 'takla', 'don', 'dus'];
function g3Enter(o, wo, t, kind, R){
  const tl = o.tl, els = wo.ls.map(l => l.el), w = wo.w;
  if (kind === 'derin'){
    // derinden, hafif savrularak ve dönerek sırayla uçar
    wo.ls.forEach(l => tl.set(l.el, {z: -2200 - R() * 900, x: (R() - .5) * 500, y: (R() - .5) * 300, rotationY: (R() - .5) * 120, rotationX: (R() - .5) * 60, autoAlpha: 0}, 0));
    tl.to(els, {z: 0, x: 0, y: 0, rotationY: 0, rotationX: 0, autoAlpha: 1, duration: .55, ease: 'expo.out', stagger: Math.min(.03, .12 / els.length)}, Math.max(0, t - .1));
  } else if (kind === 'kalk'){
    // kelime yatık hâlden taban çizgisi üstünde kalkar
    wo.el.ox = w.lx + w.w / 2; wo.el.oy = w.base;
    tl.set(wo.el, {rotationX: -85, autoAlpha: 0}, 0);
    tl.to(wo.el, {rotationX: 0, autoAlpha: 1, duration: .5, ease: 'back.out(1.7)'}, Math.max(0, t - .06));
  } else if (kind === 'toplan'){
    // uzayda soluk süzülen harfler söylenince dönerek yerine kilitlenir
    const t1 = Math.max(.05, t - .08);
    wo.ls.forEach(l => tl.set(l.el, {x: (R() - .5) * W * 1.1, y: (R() - .5) * W * .6, z: -1500 + R() * 1700, rotationX: (R() - .5) * 360, rotationY: (R() - .5) * 360, rotationZ: (R() - .5) * 180, autoAlpha: .16}, 0));
    tl.to(els, {rotationZ: '+=50', z: '+=260', duration: t1, ease: 'none'}, 0);
    tl.to(els, {x: 0, y: 0, z: 0, rotationX: 0, rotationY: 0, rotationZ: 0, autoAlpha: 1, duration: .55, ease: 'expo.out', stagger: {each: Math.min(.02, .1 / els.length), from: 'center'}}, t1);
  } else if (kind === 'takla'){
    // tabela: harfler birkaç kez takla atar, her taklada başka harf (pano'nun upd'si harfleri değiştirir)
    const F = .07, N = 2;
    wo.ls.forEach((l, i) => {
      l.f0 = Math.max(0, t - .08 + i * Math.min(.02, .1 / wo.ls.length)); l.f1 = l.f0 + F * (N + 1);
      l.el.oy = l.el.bh * .55;
      tl.set(l.el, {rotationX: -90, autoAlpha: 0}, 0);
      tl.set(l.el, {autoAlpha: 1}, l.f0);
      tl.fromTo(l.el, {rotationX: -90}, {rotationX: 0, duration: F, ease: 'power1.out', repeat: N, immediateRender: false}, l.f0);
    });
  } else if (kind === 'don'){
    // kelime dikey eksende neredeyse tam tur dönerek küçükten büyür
    wo.el.ox = w.lx + w.w / 2; wo.el.oy = w.base - w.asc * w.s / 2;
    tl.set(wo.el, {rotationY: -270, scale: .3, autoAlpha: 0}, 0);
    tl.to(wo.el, {rotationY: 0, scale: 1, autoAlpha: 1, duration: .5, ease: 'power3.out'}, Math.max(0, t - .12));
  } else {
    // harfler yukarıdan öne devrilerek düşer ve seker
    wo.ls.forEach(l => { l.el.oy = l.el.bh; tl.set(l.el, {y: -W * .5, rotationX: 120, autoAlpha: 0}, 0); });
    tl.to(els, {y: 0, rotationX: 0, autoAlpha: 1, duration: .5, ease: 'bounce.out', stagger: Math.min(.025, .1 / els.length)}, Math.max(0, t - .1));
  }
}
// pano'nun harf değiştirme döngüsü (takla girişli harfler)
function g3FlapUpd(o){
  const F = .07, POOL = 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ0123456789';
  return lt => { for (const l of o.ls){
    let ch = l.ch;
    if (l.f0 != null && lt >= l.f0 && lt < l.f1 - F && l.ch.trim()){ const k = Math.floor((lt - l.f0) / F); ch = POOL[Math.floor(hash01(l.i * 131 + l.w.idx * 977 + k * 31) * POOL.length)]; if (!S.upper) ch = ch.toLocaleLowerCase('tr'); }
    if (ch !== l.cur && l.in.mesh){ l.cur = ch; l.in.mesh.text = ch; l.in.mesh.sync(); } } };
}
const G3STYLE = {
  kup(b, o, wt, exitAt){
    // her kelime küpün bir yüzünde (yüz i: rotateX(−90i) translateZ(d)); küp kelime başına 90° yuvarlanır
    const T3 = window.THREE, d = b.h / 2, n = o.ws.length;
    o.ws.forEach((wo, i) => { wo.el.base = new T3.Matrix4().makeRotationX(-90 * i * D2R).multiply(new T3.Matrix4().makeTranslation(0, 0, d)); });
    o.tl.set(o.st, {z: -d, rotationX: -90, autoAlpha: 0}, 0);
    o.tl.to(o.st, {rotationX: 0, autoAlpha: 1, duration: .45, ease: 'back.out(1.4)'}, Math.max(0, wt(o.ws[0].w) - .32));
    for (let i = 1; i < n; i++) o.tl.to(o.st, {rotationX: 90 * i, duration: .42, ease: 'back.out(1.5)'}, wt(o.ws[i].w) - .14);
    if (exitAt != null) o.tl.to(o.st, {rotationX: 90 * n, autoAlpha: 0, duration: .4, ease: 'power2.in'}, exitAt - .05);
    // yüzler dönerken ışık: öne bakan yüz parlak, yana dönen kararır; uzak yüzler gizli
    o.upd = () => { const r = o.st.rotationX;
      o.ws.forEach((wo, i) => { const a = (r - 90 * i) * D2R, c = Math.cos(a), v = c > .02 && Math.abs(a) < 2.2;
        wo.el.hidden = !v; if (v) wo.el.opacity = Math.pow(c, .7); }); };
  },
  koridor(b, o, wt, exitAt, R){
    // harfler koridorun derinliğinden, hafif yana savrularak ve dönerek sırayla uçar; biten satır kameranın yanından geçer
    for (const wo of o.ws) g3Enter(o, wo, wt(wo.w), wo.w.g3a || 'derin', R);
    if (o.ws.some(wo => wo.w.g3a === 'takla')) o.upd = g3FlapUpd(o);
    if (exitAt != null) o.tl.to(o.ls.map(l => l.el), {z: 1250, x: i => (o.ls[i].cx - W / 2) * 1.1, y: i => (o.ls[i].cy - b.h / 2) * 1.1, autoAlpha: 0, duration: .55, ease: 'power2.in', stagger: {each: .01, from: 'center'}}, exitAt - .3);
  },
  sayfa(b, o, wt, exitAt, R){
    // sayfa sol kenarından menteşeli: açılarak gelir, kelimeler alttan kalkarak yazılır, sonunda sayfa çevrilir
    o.st.ox = 0;
    o.tl.set(o.st, {rotationY: 100, autoAlpha: 0}, 0);
    o.tl.to(o.st, {rotationY: 0, autoAlpha: 1, duration: .9, ease: 'power3.out'}, Math.max(0, wt(o.ws[0].w) - .4));
    for (const wo of o.ws) g3Enter(o, wo, wt(wo.w), wo.w.g3a || 'kalk', R);
    if (o.ws.some(wo => wo.w.g3a === 'takla')) o.upd = g3FlapUpd(o);
    if (exitAt != null) o.tl.to(o.st, {rotationY: -110, autoAlpha: 0, duration: .7, ease: 'power2.in'}, exitAt - .4);
  },
  sarmal(b, o, wt, exitAt){
    // bütün harfler tek sırada sarmal bir silindire sarılır; söylenen kelime öne döner, sarmal onu dikeyde ortaya getirir
    const T3 = window.THREE, span = Math.PI * 2 * .82, gap = 30;
    let tot = 0; o.ws.forEach((wo, k) => { tot += wo.w.w100 + (k ? gap : 0); });
    const Rr = Math.max(W * .34, tot * 1.7 / span);
    const s0 = Math.min(span * Rr / tot, (b.h * .55) / 100, 2.6), pitch = b.h * .35 / Math.PI;
    let acc = 0; const wc = [];
    o.ws.forEach((wo, k) => {
      if (k) acc += gap;
      const w = wo.w, [fa, fd] = fbMet(w.font);
      wo.ls.forEach((l, i) => {
        const adv = ((i + 1 < w.chars.length ? w.offs[i + 1] : w.w100) - w.offs[i]) * s0, xc = (acc + w.offs[i]) * s0 + adv / 2;
        l.th = xc / Rr - span / 2;
        const e = l.el, bh = (fa + fd) * s0;
        e.left = W / 2 - adv / 2; e.top = b.h / 2 - fa * s0 + w.asc * s0 / 2; e.bw = l.in.bw = adv; e.bh = l.in.bh = bh;
        e.ox = l.in.ox = adv / 2; e.oy = l.in.oy = bh / 2;
        e.base = new T3.Matrix4().makeRotationY(l.th).multiply(new T3.Matrix4().makeTranslation(0, l.th * pitch, Rr));
        if (l.in.mesh){ l.in.mesh.fontSize = 100 * s0; l.in.asc = fa * s0; l.in.mesh.sync(); }
      });
      wc.push(((acc + w.w100 / 2) * s0) / Rr - span / 2);
      acc += w.w100;
    });
    const deg = th => -th * 180 / Math.PI;
    o.tl.set(o.st, {z: -Rr, rotationY: deg(wc[0]) + 70, y: -wc[0] * pitch, autoAlpha: 0}, 0);
    o.tl.to(o.st, {rotationY: deg(wc[0]), autoAlpha: 1, duration: .8, ease: 'power3.out'}, Math.max(0, wt(o.ws[0].w) - .45));
    o.ws.forEach((wo, k) => {
      if (k) o.tl.to(o.st, {rotationY: deg(wc[k]), y: -wc[k] * pitch, duration: .6, ease: 'power3.inOut'}, wt(wo.w) - .22);
      o.tl.set(wo.ls.map(l => l.in), {autoAlpha: 0, scale: .2, y: 40}, 0);
      o.tl.to(wo.ls.map(l => l.in), {autoAlpha: 1, scale: 1, y: 0, duration: .45, ease: 'back.out(2.2)', stagger: .03}, Math.max(0, wt(wo.w) - .04));
    });
    if (exitAt != null) o.tl.to(o.st, {rotationY: '-=150', scale: 1.25, autoAlpha: 0, duration: .65, ease: 'power2.in'}, exitAt - .35);
    // arkada kalan harfler soluk (ayna görüntüsü), yana dönenler kararır
    o.upd = () => { const r = o.st.rotationY * D2R; for (const l of o.ls){ const c = Math.cos(l.th + r); l.el.opacity = c > 0 ? .3 + .7 * c : .14; } };
  },
  toplanma(b, o, wt, exitAt, R){
    // harfler uzayda dağınık ve soluk süzülür; kelime söylenince her harf dönerek yerine kilitlenir, sonunda dağılır
    for (const wo of o.ws) g3Enter(o, wo, wt(wo.w), wo.w.g3a || 'toplan', R);
    if (o.ws.some(wo => wo.w.g3a === 'takla')) o.upd = g3FlapUpd(o);
    if (exitAt != null) o.tl.to(o.ls.map(l => l.el), {x: () => (R() - .5) * W * 1.4, y: () => (R() - .5) * W * .8, z: () => 300 + R() * 700, rotationX: () => (R() - .5) * 540, rotationY: () => (R() - .5) * 540, autoAlpha: 0, duration: .6, ease: 'power3.in', stagger: {each: .008, from: 'random'}}, exitAt - .32);
  },
  pano(b, o, wt, exitAt, R){
    // havaalanı tabelası: her harf yatay eksende birkaç kez takla atar, her taklada başka harf görünür, sonra yerine oturur
    for (const wo of o.ws) g3Enter(o, wo, wt(wo.w), wo.w.g3a || 'takla', R);
    if (exitAt != null) o.tl.to(o.ls.map(l => l.el), {rotationX: 90, autoAlpha: 0, duration: .25, ease: 'power2.in', stagger: .016}, exitAt - .3);
    o.upd = g3FlapUpd(o);
  },
  yildiz(b, o, wt, exitAt, R){
    // harfler derinlikte yıldız gibi dağınık parlar; kelime söylenince her harf sarmal çizerek yerine akar, satır bitince
    // sarmal kollar boyunca kameranın yanından savrulup gider (konum upd'de sp.p'den hesaplanır: 0 yıldız, 1 yerinde, 2 gitti)
    for (const l of o.ls){ l.sp = {p: 0}; l.a0 = R() * 6.2832; l.r0 = 250 + R() * 900; l.z0 = -1200 - R() * 2600; l.tw = R() * 6.2832; }
    for (const wo of o.ws){
      const t = wt(wo.w), n = wo.ls.length;
      wo.ls.forEach((l, i) => {
        o.tl.to(l.sp, {p: .12, duration: Math.max(.05, t - .5), ease: 'none'}, 0);
        o.tl.to(l.sp, {p: 1, duration: .7, ease: 'power3.out'}, Math.max(.05, t - .35 + i * Math.min(.025, .12 / n)));
      });
    }
    if (exitAt != null) o.ls.forEach((l, i) => o.tl.to(l.sp, {p: 2, duration: .8, ease: 'power2.in'}, exitAt - .4 + (i % 7) * .012));
    o.upd = lt => { for (const l of o.ls){
      const q = l.sp.p, e = l.el;
      if (q <= 1){
        const k = 1 - q, a = l.a0 + k * 4.5;
        e.x = Math.cos(a) * l.r0 * k; e.y = Math.sin(a) * l.r0 * k * .55; e.z = l.z0 * k; e.rotationZ = k * 200;
        e.scale = .18 + .82 * q * q; e.autoAlpha = (.3 + .7 * q) * (q < .99 ? .75 + .25 * Math.sin(lt * 5 + l.tw) : 1);
      } else {
        const k = q - 1, a = l.a0 - k * 2.5;
        e.x = Math.cos(a) * l.r0 * k * 1.6; e.y = Math.sin(a) * l.r0 * k; e.z = k * 1500; e.rotationZ = -k * 120;
        e.scale = 1; e.autoAlpha = 1 - k;
      } } };
  },
  arazi(b, o, wt, exitAt, R){
    // kelimeler zeminde yatık durur, sırası gelen taban çizgisi üstünde ayağa kalkar; kelimeler derinlik boyunca sağa sola
    // dizilidir, kamera kelimeden kelimeye ileri uçar, geçilen kelimeler kameranın yanından geride kalıp söner
    const Dz = 1100, gy = b.h * .6;
    let side = R() < .5 ? 1 : -1;
    const pos = o.ws.map((wo, k) => { const x = k ? side * (W * .22 + R() * W * .08) : 0; if (k) side = -side; return {x, s: clamp((W * .55) / Math.max(1, wo.w.w), .6, 1.5)}; });
    o.ws.forEach((wo, k) => {
      const w = wo.w, e = wo.el, p = pos[k];
      e.left = W / 2 + p.x - (w.lx + w.w / 2); e.top = gy - w.base; e.z = -k * Dz; e.scale = p.s;
      e.ox = w.lx + w.w / 2; e.oy = w.base;
      o.tl.set(e, {rotationX: -88, autoAlpha: .35}, 0);
      o.tl.to(e, {rotationX: 0, autoAlpha: 1, duration: .55, ease: 'back.out(1.6)'}, Math.max(0, wt(w) - .15));
    });
    o.st.ox = W / 2; o.st.oy = gy;
    o.tl.set(o.st, {x: -pos[0].x, z: 0}, 0);
    o.ws.forEach((wo, k) => { if (k) o.tl.to(o.st, {x: -pos[k].x, z: k * Dz, duration: .7, ease: 'power3.inOut'}, wt(wo.w) - .45); });
    if (exitAt != null) o.tl.to(o.st, {z: '+=' + Dz, autoAlpha: 0, duration: .6, ease: 'power2.in'}, exitAt - .35);
    o.upd = () => { o.ws.forEach((wo, k) => { const zr = o.st.z - k * Dz; wo.el.opacity = zr > 0 ? clamp(1 - zr / (Dz * .7), 0, 1) : 1; }); };
  }
};
function g3Dispose(o){ o.tl.kill(); for (const l of o.ls) if (l.in.mesh){ Y3.scene.remove(l.in.mesh); l.in.mesh.dispose(); } }

// düğüm ağacını matrise çevirir: P (üst matris, blok yerelinden three dünyasına), a (üstten gelen saydamlık), d derinlik.
// Geçici matrisler derinlik başına bir kez üretilir (her karede yüzlerce nesne çöp toplayıcıyı tetikleyip takılma yapıyordu).
const G3MS = [], G3P = {v: null, near: 0};
function g3Apply(n, P, a, col, d){
  const T3 = window.THREE; d = d || 0;
  const M0 = G3MS[d * 2] || (G3MS[d * 2] = new T3.Matrix4()), M1 = G3MS[d * 2 + 1] || (G3MS[d * 2 + 1] = new T3.Matrix4());
  a *= n.autoAlpha * n.opacity;
  const vis = !n.hidden && a > .005;
  M0.copy(P).multiply(M1.makeTranslation(n.left + n.ox, n.top + n.oy, 0)).multiply(M1.makeTranslation(n.x, n.y, n.z));
  if (n.rotationZ) M0.multiply(M1.makeRotationZ(n.rotationZ * D2R));
  if (n.rotationY) M0.multiply(M1.makeRotationY(n.rotationY * D2R));
  if (n.rotationX) M0.multiply(M1.makeRotationX(n.rotationX * D2R));
  if (n.scale !== 1) M0.multiply(M1.makeScale(n.scale, n.scale, n.scale));
  if (n.base) M0.multiply(n.base);
  M0.multiply(M1.makeTranslation(-n.ox, -n.oy, 0));
  if (n.mesh){
    const t = n.mesh; t.visible = vis;
    if (vis){ t.matrix.copy(M0).multiply(M1.makeTranslation(0, n.asc, 0)).multiply(Y3.flip);
      // kameraya çok yaklaşan harf söner, iki katı boyuna ulaşmadan (çıkışta kameranın içinden geçen harfler ekranı kaplamasın)
      const p = G3P.v.setFromMatrixPosition(t.matrix).applyMatrix4(Y3.cam.matrixWorldInverse), vz = -p.z;
      const k = clamp((vz - G3P.near * .45) / (G3P.near * .25), 0, 1); t.visible = k > .01; t.fillOpacity = a * k; if (t.curCol !== col){ t.curCol = col; t.color.setHex(parseInt(col.slice(1), 16), T3.LinearSRGBColorSpace); } }
  }
  for (const k of n.kids) g3Apply(k, M0, vis ? a : 0, n.col || col, d + 1);
}
// blok yerelinden (x sağa U, y aşağı V, z okura −N; px) three dünyasına: dünya = C + U(x − W/2) + V(y − h/2) − N z → (x, −y, −z)
function g3BlockMatrix(b, M){
  const U = b.U, V = b.V, N = b.N, O = bpt(b, 0, 0);
  M.set(U[0], V[0], -N[0], O[0],
       -U[1], -V[1], N[1], -O[1],
       -U[2], -V[2], N[2], -O[2],
        0, 0, 0, 1);
  return M;
}
// yazı kamerası = sözlerin kamerası (aynı göz, yön, odak uzaklığı ve ekran kayması)
function y3Camera(){
  const c = Y3.cam, v = Y3.v, VW = cv.width, VH = cv.height;
  if (!CAM.eye || !finite3(CAM.eye) || !finite3(CAM.f)) return false;
  c.position.set(CAM.eye[0], -CAM.eye[1], -CAM.eye[2]);
  v[0].set(CAM.r[0], -CAM.r[1], -CAM.r[2]); v[1].set(CAM.up[0], -CAM.up[1], -CAM.up[2]); v[2].set(-CAM.f[0], CAM.f[1], CAM.f[2]);
  c.quaternion.setFromRotationMatrix(Y3.m[2].makeBasis(v[0], v[1], v[2]));
  c.fov = 2 * Math.atan(VH / 2 / (CAM.F * CAM.zoom)) / D2R; c.aspect = VW / VH;
  c.setViewOffset(VW, VH, -(SX + VOX), -(SY + VOY), VW, VH);
  c.updateMatrixWorld(); c.updateProjectionMatrix();
  return true;
}
function g3Frame(T){
  const want = new Set(), li = curLine;
  if (HAS_G3 && !B3.lost && mode !== 'idle' && POSTER === 0 && y3Init()) for (const b of [blocks[li - 1], blocks[li]]) if (b && STYLES[b.style].dom && !STYLES[b.style].city && T >= b.t0 - G3PRE) want.add(b);
  // artık gerekmeyen blok 0.3 sn'de söner, sonra silinir
  for (const [b, o] of G3) if (!want.has(b) && !o.dying){ o.dying = true; gsap.to(o, {fade: 0, duration: .3, ease: 'power1.out', onComplete: () => { G3.delete(b); g3Dispose(o); }}); }
  if (Y3 && Y3.ok) Y3.pass.enabled = Y3.clear.enabled = G3.size > 0 || want.size > 0;
  if (!G3.size && !want.size) return;
  if (!y3Camera()) return;
  const ai = activeIndex(T), P = pal(li), acc = contrast(P.ac, P.bg) >= 2.5 ? P.ac : P.fg;
  for (const b of want){
    let o = G3.get(b); if (!o){ o = g3Build(b); G3.set(b, o); }
    const lt = Math.max(.001, T - b.t0 + G3PRE + EARLY);
    o.tl.time(Math.min(lt, o.tl.duration()));
    if (o.upd) o.upd(lt);
    const Pb = TH.perLine ? pal(b.li) : P;
    for (const wo of o.ws) wo.el.col = wo.w.colk != null ? mcol(Pb, wo.w.colk) : wo.w.idx === ai ? (TH.perLine ? (contrast(Pb.ac, Pb.bg) >= 2.5 ? Pb.ac : Pb.fg) : acc) : Pb.fg;
  }
  // sönme mesafesi: kameranın satır düzlemine uzaklığı
  G3P.v = G3P.v || new window.THREE.Vector3();
  for (const [b, o] of G3){ G3P.near = Math.max(200, vdot(vsub(b.C, CAM.eye), CAM.f)); g3Apply(o.root, g3BlockMatrix(b, Y3.m[0]), o.fade, '#ffffff'); }
}

// ===== src/13-nesneler.js =====
/* ---------- nesne çizimleri: para, altın, su, ateş… kelimelerinin yanında küçük çizim ----------
   Kelime ekli hâlleriyle de tanınır (Türkçe harfler sadeleştirilip kök kalıbına bakılır; İngilizce karşılıklar da).
   Dizilişte kelimenin sağında çizime yer ayrılır (w.ix, 100 px yazı biriminde), çizim kelimenin dönüşüne uyar.
   Çizimler 0..100 kutusunda; vurgu renginde, kelimeyle birlikte pop ederek gelir, vuruşta hafif nabız atar. */
const icPoly = (pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
const icLine = (...seg) => { g.beginPath(); for (let i = 0; i < seg.length; i += 2) i ? g.lineTo(seg[i], seg[i + 1]) : g.moveTo(seg[i], seg[i + 1]); g.stroke(); };
const icCirc = (x, y, r) => { g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832); };
const icCloud = () => { g.beginPath(); icCirc(30, 58, 18); icCirc(52, 44, 24); icCirc(74, 58, 18); g.rect(30, 52, 44, 24); g.fill('nonzero'); };
const ICONS = [
  ['para', /^(para|paralar\w*|paray\w*|paran\w*|parada\w*|paramiz|dolar\w*|money|cash|dollars?|bucks?|zengin\w*|rich)$/, () => {
    g.lineWidth = 10; g.beginPath(); g.moveTo(72, 26); g.bezierCurveTo(62, 12, 28, 12, 28, 32); g.bezierCurveTo(28, 52, 72, 46, 72, 68); g.bezierCurveTo(72, 90, 34, 90, 26, 74); g.stroke(); icLine(50, 4, 50, 96); }],
  ['altin', /^(altin|altinlar\w*|altini|altinim|altinin|gold|golden)$/, () => {
    icPoly([[8, 92], [48, 92], [42, 70], [14, 70]]); g.fill(); icPoly([[52, 92], [92, 92], [86, 70], [58, 70]]); g.fill(); icPoly([[30, 66], [70, 66], [64, 44], [36, 44]]); g.fill();
    g.lineWidth = 5; icLine(80, 12, 80, 32); icLine(70, 22, 90, 22); }],
  ['damla', /^(su|suyu|suyun|sular\w*|suda|sudan|suya|water|waters|damla\w*|gozyas\w*|tears?|teardrops?)$/, () => {
    g.beginPath(); g.moveTo(50, 4); g.bezierCurveTo(64, 28, 84, 46, 84, 66); g.bezierCurveTo(84, 86, 68, 96, 50, 96); g.bezierCurveTo(32, 96, 16, 86, 16, 66); g.bezierCurveTo(16, 46, 36, 28, 50, 4); g.fill(); }],
  ['ates', /^(ates\w*|alev\w*|fire|flames?|burn\w*)$/, () => {
    g.beginPath(); g.moveTo(52, 2); g.bezierCurveTo(60, 26, 86, 40, 84, 66); g.bezierCurveTo(82, 88, 66, 98, 50, 98); g.bezierCurveTo(30, 98, 16, 86, 18, 66); g.bezierCurveTo(20, 50, 32, 46, 36, 30); g.bezierCurveTo(44, 40, 46, 46, 46, 54); g.bezierCurveTo(56, 40, 56, 20, 52, 2); g.fill(); }],
  ['kalp', /^(kalp\w*|kalb\w*|sevda\w*|heart\w*|love|loved|lover)$/, () => {
    g.beginPath(); g.moveTo(50, 90); g.bezierCurveTo(10, 62, 4, 36, 24, 22); g.bezierCurveTo(37, 13, 48, 21, 50, 32); g.bezierCurveTo(52, 21, 63, 13, 76, 22); g.bezierCurveTo(96, 36, 90, 62, 50, 90); g.fill(); }],
  ['kalp', /^(ask|aski|askim\w*|askin\w*|aska|askla)$/, null, 'tr'],
  ['yildiz', /^(yildiz\w*|stars?|starlight)$/, () => {
    g.beginPath(); for (let i = 0; i < 10; i++){ const r = i % 2 ? 19 : 46, a = -1.5708 + i * .62832; i ? g.lineTo(50 + r * Math.cos(a), 54 + r * Math.sin(a)) : g.moveTo(50 + r * Math.cos(a), 54 + r * Math.sin(a)); } g.closePath(); g.fill(); }],
  ['ay', /^(ay|aya|ayin|ayi|mehtap\w*|moon\w*|gece\w*|night\w*|tonight)$/, () => {
    g.beginPath(); g.arc(50, 50, 42, -1, 1, true); g.arc(88, 50, 38.5, 1.98, 4.3, false); g.closePath(); g.fill();
    g.lineWidth = 5; icLine(82, 18, 82, 34); icLine(74, 26, 90, 26); }],
  ['gunes', /^(gunes\w*|sun|sunshine|sunlight|sunny)$/, () => {
    g.beginPath(); icCirc(50, 50, 20); g.fill(); g.lineWidth = 8; for (let i = 0; i < 8; i++){ const a = i * .7854; icLine(50 + 31 * Math.cos(a), 50 + 31 * Math.sin(a), 50 + 45 * Math.cos(a), 50 + 45 * Math.sin(a)); } }],
  ['yagmur', /^(yagmur\w*|rain\w*)$/, () => { g.save(); g.translate(0, -12); icCloud(); g.restore(); g.lineWidth = 7; icLine(32, 76, 26, 94); icLine(52, 76, 46, 94); icLine(72, 76, 66, 94); }],
  ['bulut', /^(bulut\w*|clouds?)$/, () => icCloud()],
  ['deniz', /^(deniz\w*|okyanus\w*|sea|seas|ocean\w*|waves?|dalga\w*)$/, () => {
    g.lineWidth = 8; for (let k = 0; k < 3; k++){ const y = 30 + k * 22; g.beginPath(); g.moveTo(6, y); g.quadraticCurveTo(17, y - 10, 28, y); g.quadraticCurveTo(39, y + 10, 50, y); g.quadraticCurveTo(61, y - 10, 72, y); g.quadraticCurveTo(83, y + 10, 94, y); g.stroke(); } }],
  ['cicek', /^(cicek\w*|gul|gulum|guller\w*|gulu|roses?|flowers?)$/, (c, bg) => {
    g.lineWidth = 7; icLine(50, 66, 50, 98); g.beginPath(); for (let i = 0; i < 5; i++){ const a = -1.5708 + i * 1.2566; icCirc(50 + 20 * Math.cos(a), 42 + 20 * Math.sin(a), 15); } g.fill('nonzero');
    g.fillStyle = bg; g.beginPath(); icCirc(50, 42, 9); g.fill(); }],
  ['kus', /^(kus|kuslar\w*|kusum|kusun|birds?)$/, () => { g.lineWidth = 8; g.beginPath(); g.moveTo(8, 42); g.quadraticCurveTo(30, 22, 50, 50); g.quadraticCurveTo(70, 22, 92, 42); g.stroke(); }],
  ['goz', /^(goz|gozler\w*|gozum\w*|gozun\w*|gozu|eyes?)$/, () => {
    g.lineWidth = 8; g.beginPath(); g.moveTo(6, 50); g.quadraticCurveTo(50, 6, 94, 50); g.quadraticCurveTo(50, 94, 6, 50); g.stroke(); g.beginPath(); icCirc(50, 50, 15); g.fill(); }],
  ['ev', /^(ev|evim\w*|eve|evde|evden|evin|home|house)$/, () => { g.lineWidth = 8; icLine(10, 48, 50, 12, 90, 48); g.strokeRect(22, 46, 56, 46); g.fillRect(42, 64, 16, 28); }],
  ['araba', /^(araba\w*|car|cars)$/, (c, bg) => {
    icPoly([[6, 72], [6, 56], [24, 52], [36, 32], [66, 32], [80, 52], [94, 56], [94, 72]]); g.fill();
    g.beginPath(); icCirc(28, 74, 11); icCirc(72, 74, 11); g.fill(); g.fillStyle = bg; g.beginPath(); icCirc(28, 74, 4); icCirc(72, 74, 4); g.fill(); }],
  ['telefon', /^(telefon\w*|phone\w*)$/, () => { g.lineWidth = 8; g.beginPath(); if (g.roundRect) g.roundRect(28, 6, 44, 88, 9); else g.rect(28, 6, 44, 88); g.stroke(); icLine(44, 80, 56, 80); }],
  ['muzik', /^(muzik\w*|sarki\w*|nota\w*|music|songs?|melod\w*)$/, () => {
    g.lineWidth = 8; icLine(36, 22, 36, 74); icLine(80, 12, 80, 66); icPoly([[36, 18], [80, 8], [80, 24], [36, 34]]); g.fill();
    g.beginPath(); g.ellipse(25, 76, 13, 9, -.4, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(69, 68, 13, 9, -.4, 0, 6.2832); g.fill(); }],
  ['saat', /^(saat\w*|zaman\w*|time|times|clock\w*)$/, () => { g.lineWidth = 8; g.beginPath(); g.arc(50, 50, 42, 0, 6.2832); g.stroke(); icLine(50, 26, 50, 50, 68, 60); }],
  ['tac', /^(kral\w*|krali\w*|tac|taci\w*|king\w*|queen\w*|crown\w*|prens\w*)$/, () => { icPoly([[10, 76], [14, 28], [32, 50], [50, 18], [68, 50], [86, 28], [90, 76]]); g.fill(); g.fillRect(10, 81, 80, 11); }],
  ['elmas', /^(elmas\w*|pirlanta\w*|diamonds?)$/, () => {
    g.lineWidth = 7; icPoly([[18, 38], [33, 16], [67, 16], [82, 38], [50, 90]]); g.stroke(); g.lineWidth = 4; icLine(18, 38, 82, 38); icLine(33, 16, 42, 38, 50, 90, 58, 38, 67, 16); }],
  ['simsek', /^(simsek\w*|yildirim\w*|lightning|thunder\w*)$/, () => { icPoly([[60, 2], [20, 56], [46, 56], [36, 98], [82, 40], [55, 40], [68, 2]]); g.fill(); }],
  ['kar', /^(kar|kari|karlar\w*|snow\w*)$/, () => { g.lineWidth = 8; for (let i = 0; i < 3; i++){ const a = i * 1.0472; icLine(50 - 44 * Math.cos(a), 50 - 44 * Math.sin(a), 50 + 44 * Math.cos(a), 50 + 44 * Math.sin(a)); } }],
  ['anahtar', /^(anahtar\w*|keys?)$/, () => { g.lineWidth = 8; g.beginPath(); g.arc(26, 50, 17, 0, 6.2832); g.stroke(); icLine(43, 50, 94, 50); icLine(78, 50, 78, 66); icLine(91, 50, 91, 62); }],
  ['dunya', /^(dunya\w*|world\w*|earth)$/, () => { g.lineWidth = 7; g.beginPath(); g.arc(50, 50, 42, 0, 6.2832); g.stroke(); g.beginPath(); g.ellipse(50, 50, 17, 42, 0, 0, 6.2832); g.stroke(); icLine(8, 50, 92, 50); }],
  ['sehir', /^(sehir|sehre|sehri\w*|sehrin\w*|sehirde|city|town)$/, () => { g.fillRect(6, 46, 18, 50); g.fillRect(28, 22, 20, 74); g.fillRect(52, 40, 16, 56); g.fillRect(72, 12, 20, 84); }],
  ['dag', /^(dag|daglar\w*|dagin\w*|dagi|mountains?)$/, () => { icPoly([[2, 94], [38, 28], [58, 60], [70, 42], [98, 94]]); g.fill(); }],
  ['agac', /^(agac\w*|trees?|orman\w*|forest)$/, () => { icPoly([[50, 4], [88, 70], [12, 70]]); g.fill(); g.fillRect(43, 70, 14, 26); }],
  ['kahve', /^(kahve\w*|coffee)$/, () => {
    icPoly([[14, 40], [72, 40], [66, 90], [20, 90]]); g.fill(); g.lineWidth = 7; g.beginPath(); g.arc(74, 60, 12, -1.3, 1.3); g.stroke();
    g.lineWidth = 5; g.beginPath(); g.moveTo(34, 32); g.bezierCurveTo(26, 22, 42, 16, 34, 4); g.stroke(); g.beginPath(); g.moveTo(52, 32); g.bezierCurveTo(44, 22, 60, 16, 52, 4); g.stroke(); }],
  ['sarap', /^(sarap\w*|kadeh\w*|wine|raki\w*)$/, () => {
    g.beginPath(); g.moveTo(24, 6); g.lineTo(76, 6); g.quadraticCurveTo(78, 52, 50, 56); g.quadraticCurveTo(22, 52, 24, 6); g.fill(); g.lineWidth = 7; icLine(50, 56, 50, 88); icLine(30, 92, 70, 92); }]
];
// duygu yüzleri: kelimenin anına göre canlı (t = kelime girişinden beri geçen sn). Yüz çemberi + gözler + ağız;
// gülümseme ağzı kıvrılır ve göz kırpar, şaşırma zıplar ve ağzı O olur, kahkaha sallanır, ağlama gözyaşı akıtır…
const faceRing = () => { g.lineWidth = 7; g.beginPath(); g.arc(50, 52, 40, 0, 6.2832); g.stroke(); };
const blinkK = t => { const ph = (t + .6) % 2.8; return ph < .12 ? Math.abs(ph - .06) / .06 : 1; }; // 1 açık, 0 kapalı
const eyes = (t, r) => { const k = blinkK(t); g.beginPath(); g.ellipse(36, 44, r, Math.max(1, r * k), 0, 0, 6.2832); g.ellipse(64, 44, r, Math.max(1, r * k), 0, 0, 6.2832); g.fill(); };
const EMO = [
  ['gulumse', /^(gulumse\w*|gulus\w*|tebessum\w*|smil\w*|happy|mutlu\w*|sevin\w*)$/, (c, bg, t) => {
    const k = easeBack(clamp(t / .55, 0, 1)), bob = Math.sin(t * 3.2) * 2 * Math.min(1, t);
    g.translate(0, bob); faceRing(); eyes(t, 5.5);
    g.lineWidth = 7; g.beginPath(); g.moveTo(31, 62); g.quadraticCurveTo(50, 62 + 22 * k, 69, 62); g.stroke(); }],
  ['kahkaha', /^(gul(uyor|dum|dun|du|duk|duler|mek|meye|elim|eriz|uyorum|uyorsun|uyoruz|unce)\w*|kahkaha\w*|haha\w*|laugh\w*|lol)$/, (c, bg, t) => {
    const sh = Math.sin(t * 18) * 4 * Math.max(.25, 1 - t * .6);
    g.translate(0, -Math.abs(sh)); g.rotate(sh * .012); faceRing();
    g.lineWidth = 6; g.beginPath(); g.moveTo(28, 46); g.quadraticCurveTo(36, 36, 44, 46); g.moveTo(56, 46); g.quadraticCurveTo(64, 36, 72, 46); g.stroke();
    const o = clamp(t / .3, 0, 1); g.beginPath(); g.moveTo(28, 58); g.lineTo(72, 58); g.quadraticCurveTo(70, 58 + 26 * o, 50, 58 + 26 * o); g.quadraticCurveTo(30, 58 + 26 * o, 28, 58); g.fill(); }],
  ['sasir', /^(sasir\w*|saski\w*|hayret\w*|vay|vay+|wow+|surpris\w*|shock\w*|amanin)$/, (c, bg, t) => {
    const j = t < .45 ? Math.sin(t / .45 * Math.PI) * 14 : 0; g.translate(0, -j); faceRing();
    const k = easeBack(clamp(t / .35, 0, 1));
    g.beginPath(); icCirc(36, 44, 6.5); icCirc(64, 44, 6.5); g.fill();
    g.lineWidth = 5; const br = 8 * k; icLine(28, 32 - br, 42, 30 - br); icLine(58, 30 - br, 72, 32 - br);
    g.lineWidth = 6; g.beginPath(); g.ellipse(50, 70, 3 + 6 * k, 3 + 9 * k, 0, 0, 6.2832); g.stroke();
    if (t > .15){ g.globalAlpha *= Math.min(1, (t - .15) * 4); g.lineWidth = 7; icLine(94, 6, 94, 22); g.beginPath(); icCirc(94, 31, 3.5); g.fill(); } }],
  ['aglama', /^(agla\w*|cry\w*|crie[sd]|sad|uzgun\w*|huzun\w*)$/, (c, bg, t) => {
    faceRing(); g.lineWidth = 5; icLine(28, 40, 42, 36); icLine(58, 36, 72, 40); eyes(t, 4.5);
    const k = easeOut(clamp(t / .5, 0, 1)); g.lineWidth = 7; g.beginPath(); g.moveTo(33, 76); g.quadraticCurveTo(50, 76 - 18 * k, 67, 76); g.stroke();
    // gözyaşı: iki gözden sırayla süzülen damlalar
    for (const [x, ph] of [[36, 0], [64, .5]]){ const q = ((t * 1.1 + ph) % 1), y = 50 + q * 34; g.globalAlpha *= 1; g.beginPath(); g.moveTo(x, y - 7); g.quadraticCurveTo(x + 5, y, x, y + 4); g.quadraticCurveTo(x - 5, y, x, y - 7); g.fill(); } }],
  ['kizgin', /^(kiz(gin|di|dim|dik|iyor|iyorum|arim)\w*|ofke\w*|sinir\w*|angry|mad|rage)$/, (c, bg, t) => {
    g.translate(Math.sin(t * 45) * 3 * Math.max(0, 1 - t * 1.2), 0); faceRing();
    g.lineWidth = 6; icLine(26, 32, 44, 40); icLine(56, 40, 74, 32); g.beginPath(); icCirc(37, 48, 4.5); icCirc(63, 48, 4.5); g.fill();
    g.lineWidth = 7; g.beginPath(); g.moveTo(34, 74); g.quadraticCurveTo(50, 64, 66, 74); g.stroke(); }],
  ['asik', /^(asik\w*|asig\w*|vurgun\w*|crush\w*|inlove)$/, (c, bg, t) => {
    faceRing(); const p = 1 + .18 * Math.max(0, Math.sin(t * 7)) * Math.min(1, t * 2);
    for (const x of [36, 64]){ g.save(); g.translate(x, 44); g.scale(.17 * p, .17 * p); g.translate(-50, -55); g.beginPath(); g.moveTo(50, 90); g.bezierCurveTo(10, 62, 4, 36, 24, 22); g.bezierCurveTo(37, 13, 48, 21, 50, 32); g.bezierCurveTo(52, 21, 63, 13, 76, 22); g.bezierCurveTo(96, 36, 90, 62, 50, 90); g.fill(); g.restore(); }
    g.lineWidth = 7; g.beginPath(); g.moveTo(33, 64); g.quadraticCurveTo(50, 80, 67, 64); g.stroke(); }],
  ['uyku', /^(uyku\w*|uyu(du|dum|yor|mak|yamam|yamiyorum|yan)\w*|uykusuz\w*|sleep\w*|tired|yorgun\w*|dream\w*|ruya\w*)$/, (c, bg, t) => {
    g.save(); g.translate(-8, 6); g.scale(.82, .82); faceRing(); g.lineWidth = 6; icLine(28, 46, 44, 46); icLine(56, 46, 72, 46); g.beginPath(); g.ellipse(50, 68, 5, 4, 0, 0, 6.2832); g.fill(); g.restore();
    // havaya süzülen Z'ler
    g.lineWidth = 4;
    for (let i = 0; i < 3; i++){ const q = ((t * .55 + i / 3) % 1), x = 74 + q * 16, y = 40 - q * 38, z = 6 + q * 6, a = g.globalAlpha;
      g.globalAlpha = a * Math.sin(q * Math.PI); icLine(x, y, x + z, y, x, y + z, x + z, y + z); g.globalAlpha = a; } }]
];
ICONS.unshift(...EMO);
// kalp için Türkçe "aşk" (İngilizce "ask" ile karışmasın): çizimi yukarıdaki kalpten al
ICONS.forEach(e => { if (!e[2]) e[2] = ICONS.find(x => x[0] === e[0] && x[2])[2]; });
function iconOf(raw){
  // şapka ve işaretler ayrılıp atılır (â→a, ş→s, ü→u…); harf dışı her şey silinir
  const k = fold((raw || '').toLocaleLowerCase(UPL)).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
  if (!k) return mlIcon(raw) || null; // Latin dışı yazı (Rusça, Arapça, Korece, Japonca): yalnız çok dilli kökler
  // "para" (İsp./Port. için), "su" (İsp./İt. onun), "ay" (İsp. ünlem)… Türkçe olmayan şarkıda çizim yapmaz
  const trOnly = UPL !== 'tr' && UPL !== 'az' && /^(ay|aya|ayi|ayin|su|suda|suya|suyu|para|paran\w*|parada|ev|eve|evde|kar|kari|gul|gulu|gulum|dag|dagi|tac|ates)$/.test(k);
  if (!trOnly) for (const [name, re, draw, lang] of ICONS) if ((!lang || lang === UPL) && re.test(k)) return name;
  return mlIcon(raw) || null;
}
const iconDraw = name => ICONS.find(x => x[0] === name)[2];
function drawIcons(T, li, P, cb){
  if (!S.icons || POSTER > 0) return;
  const col = contrast(P.ac, P.bg) >= 2.5 ? P.ac : P.fg;
  for (const b of [blocks[li - 1], cb]){
    if (!b || STYLES[b.style].noIcon) continue;
    const ba = b === cb ? 1 : Math.max(0, 1 - clamp((T - cb.t0) / 1, 0, 1));
    if (ba < .02) continue;
    for (const w of b.words){
      if (!w.icOn || !w.icon) continue;
      const age = T - w.t + EARLY; if (age < 0) continue;
      const p = clamp(age / .45, 0, 1), sz = w.asc * w.s * 1.05;
      WR = w.rot ? {ang: w.rot, c: w.rcx != null ? bpt(b, w.rcx, w.rcy) : bpt(b, w.lx + w.w / 2, w.y + w.h / 2)} : null;
      const ok = setXform(bpt(b, w.lx + w.w + 14 * w.s, w.base - sz * .98), b.U, b.V, sz / 100, 50, 50);
      WR = null;
      if (!ok) continue;
      const sc = easeBack(p) * (1 + L.beat * .1), bob = Math.sin(T * 2.3 + w.idx) * 3 * p;
      g.translate(50, 50 + bob); g.rotate((1 - easeOut(p)) * -.7); g.scale(sc, sc); g.translate(-50, -50);
      g.globalAlpha = ba * Math.min(1, p * 3); g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
      iconDraw(w.icon)(col, P.bg, age, T);
    }
  }
  g.globalAlpha = 1; g.lineCap = 'butt'; g.lineJoin = 'miter';
}

/* ---------- çok dilli kelime kökleri (çizimler, duygu yüzleri, anlam efektleri) ----------
   Türkçe/İngilizce kalıplar yukarıda; burada İspanyolca, Portekizce, Fransızca, Almanca, İtalyanca, Rusça, Azerice, Kürtçe,
   Arapça, Korece, Japonca kökler. Kelime ve kök aynı biçimde sadeleştirilir (küçük harf, aksan/işaret silinir, ı→i).
   "kök" ile başlayan kelime eşleşir; sonunda = olan kök yalnız tam kelime (kısa ya da başka anlamı olan kelimeler için).
   Latin dışı yazılarda (Arapça, Korece, Japonca, Rusça) kök kelimenin içinde geçerse eşleşir (Japoncada boşluk yok). */
const mlNorm = s => (s || '').toLocaleLowerCase(UPL).replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}]/gu, '');
const ML_ICON = {
  gulumse: 'sonri feliz alegr sorri sourir heureu joie= lachel glucklich froh= sorris sorrid felic улыб счаст рад= gulumsə xosbəxt ابتسام سعيد 미소 행복 笑顔 幸せ',
  kahkaha: 'reir riendo risa jaja rir= rindo riso= rire= rient lachen lacht lachte ridere rido= risata смех смея смеш хаха ضحك ههه 웃 ㅋㅋ 笑',
  sasir: 'sorpres asombr surpres espant surpris etonn uberrasch staun stupi удивл вау= təəccub مفاجأ 놀라 驚',
  aglama: 'llor chor= chora choro chorar chorando triste pleur weine weint traurig piang плак плач груст печал kədər بكاء يبكي حزين 슬프 슬픔 泣 悲し',
  kizgin: 'enfad enoj furia rabia raiva colere furieu wut= wutend zorn arrabbi злой злост злюсь гнев ярост qəzəb hirs غضب 화나 분노 怒',
  asik: 'enamor apaixon amoureu verliebt innamor влюбл asiq عاشق 반했 恋',
  uyku: 'dormi sueno cansad dormir dorme duerm sono= sonho sommeil reve= reves fatigu schlaf mude traum sonno sogno stanco stanca сон= сна= спать сплю спит устал мечт yuxu نوم نائم حلم 잠= 자고 꿈 眠 夢 寝',
  para: 'dinero plata= dinheiro grana= argent= fric= geld soldi denaro деньг бабк pul= pullar pere= مال= فلوس 돈= お金',
  altin: 'oro= ouro= золот qizil zer= ذهب 금= 黄金',
  damla: 'agua lagrim eau= larme wasser trane acqua lacrim вода= воды= воду= слез hesir ماء دموع 물= 눈물 水= 涙',
  ates: 'fuego fogo chama= feu= flamme feuer flamm fuoco fiamm огон огн пламя atəs alov agir= نار 불= 火 炎',
  kalp: 'corazon amor coracao coeur cœur amour herz liebe cuore amore сердц любов люблю urək urəy sevgi قلب حب حبيب 사랑 마음 愛 心 好き',
  yildiz: 'estrell estrel etoile sterne sternen stell звезд ulduz ster= نجم نجوم 별= 星',
  ay: 'luna= lua= lune= mond luna= луна луну луны hiv= heyv قمر 달= 月 noche noite nuit nacht notte ночь ночи gecə ليل 밤= 夜',
  gunes: 'sol= soleil sonne солнц gunəs roj= شمس 태양 太陽',
  yagmur: 'lluvia llov chuva chov pluie pleu regen pioggia piov дожд yagis baran مطر 비= 雨',
  bulut: 'nube nuvem nuage wolke nuvol облак туч bulud ewr غيم سحاب 구름 雲',
  deniz: 'mar= oceano ola= olas= onda mer= ocean meer ozean welle море океан волн dəniz derya behr بحر 바다 海',
  cicek: 'flor rosa= fleur blume fiore fiori цветок цветы роза gul= وردة ورد زهرة 꽃 장미 花 薔薇',
  kus: 'pajaro ave= aves= passaro oiseau vogel uccell птиц qus teyr طير عصفور 새= 鳥',
  goz: 'ojo= ojos= olho yeux= oeil œil auge= augen occhi occhio глаз cav= عين عيون 瞳',
  ev: 'casa= hogar lar= maison haus= heim= zuhause дом= дома= домой بيت 집= 家',
  araba: 'coche carro voiture wagen macchina машин masin سيارة 車',
  telefon: 'telefono movil telefone celular telephone телефон هاتف 전화 電話',
  muzik: 'musica cancion cancao musique chanson musik canzon музык песн musiqi mahni stran موسيق أغني 노래 음악 音楽 歌',
  saat: 'tiempo reloj hora= tempo= relogio temps= heure horloge zeit= uhr= orologio время часы= vaxt وقت ساعة 시간 時間 時計',
  tac: 'rey= reina corona rei= rainha coroa roi= reine couronne konig koenig krone regina корол царь корон ملك تاج 왕= 여왕 女王',
  elmas: 'diamante diamant алмаз бриллиант almaz ماس 다이아 ダイヤ',
  simsek: 'rayo= trueno relampago raio= trovao eclair tonnerre foudre blitz donner fulmine tuono молни гром= ildirim simsək برق رعد 번개 雷',
  kar: 'nieve neve neige schnee снег qar= berf ثلج 雪',
  anahtar: 'llave chave cle= clef schlussel chiave ключ acar مفتاح 열쇠 鍵',
  dunya: 'mundo tierra terra monde terre welt= erde= mondo мир= мира= земл dinya cihan عالم دنيا 세상 세계 世界',
  sehir: 'ciudad cidade ville= cite= stadt citta город səhər bajar مدينة 도시 都市',
  dag: 'montana montanha montagne berg= berge= montagn гор= горы= ciya جبل 산= 山',
  agac: 'arbol bosque arvore floresta arbre foret baum= baume wald= albero alberi bosco foresta дерев лес= леса= məsə شجر غابة 나무 숲 森 木=',
  kahve: 'cafe= caffe kaffee кофе qəhvə قهوة 커피 コーヒー',
  sarap: 'vino= vinho vin= wein= вино вина= sərab نبيذ 와인 ワイン'
};
const ML_SEM = {
  dus: 'caer cae= caigo cayo cair cai= caiu tomb fallen sturz cade cadere caduto пада упал yixil',
  yuksel: 'volar vuelo cielo voar voo= ceu= voler ciel= envol flieg himmel vola cielo лета небо неба goy سماء',
  don: 'girar gira= vuelta volta tourn dreh круж верт',
  kir: 'romp roto= quebr casse briser brise brech bricht kaputt zerbro rotto spezz слом разбит ломат qir',
  yan: 'quem arde brul brenn brucia горит сгора',
  titre: 'tembl miedo treme tremer tremo medo= peur= zitter angst= paura дрож страх боюсь',
  sus: 'silencio calla cala= tais chut= leise ruhe= silenzio zitto тиш молч',
  bagir: 'grita gritar grito cri= cris= crie= hurl schrei grida gridare urla крич крик',
  kalp: 'corazon amor coracao coeur cœur amour herz liebe cuore amore сердц любов люблю urək urəy sevgi قلب حب 사랑 愛',
  kos: 'corre corri correr courir cours= lauf renn бег беж',
  agla: 'llor lluvia chor= chora choro chorar chorando chuva pleur pluie weine regen piang pioggia плак плач дожд'
};
const mlPrep = o => Object.keys(o).map(k => [k, o[k].split(/\s+/).filter(Boolean).map(t => { const ex = t.endsWith('='), st = mlNorm(ex ? t.slice(0, -1) : t); return {st, ex, latin: /^[a-z0-9]+$/.test(st)}; })]);
let MLI = null, MLS = null;
function mlFind(raw, table){
  const k = mlNorm(raw); if (!k) return '';
  for (const [key, stems] of table) for (const s of stems){
    if (s.ex ? k === s.st : s.latin ? (s.st.length >= 3 && k.startsWith(s.st)) : k.includes(s.st)) return key;
  }
  return '';
}
const mlIcon = raw => { if (!MLI) MLI = mlPrep(ML_ICON); return mlFind(raw, MLI); };
const mlSem = raw => { if (!MLS) MLS = mlPrep(ML_SEM); return mlFind(raw, MLS); };

// ===== src/14-arka3d.js =====
/* ---------- 3D arka plan ve sinema efektleri (three.js + postprocessing; WebGL tuvali #bg3) ---------- */
// Sözler 2D tuvalde kalır. 3D açıkken 2D tuval zemini boyamaz (şeffaf), 2D arka plan efektleri ve nokta dokusu çizilmez.
// Saat ekranı opak olduğu için orada 3D hiç çizilmez. Sahneler tamamen shader'da (kare başına birkaç çizim çağrısı):
// parcacik (kollarıyla dönen galaksi), zemin (müzikle kabaran tel kafes arazi), tunel (içinden geçilen ızgara tünel),
// su (dalgalanan deniz yüzeyi), bulut (kubbede süzülen bulutlar), spektrum (ses manzarası: müziğin geçmişi sıra sıra tepeler).
// Mekân sahneleri (sehir, liman, stadyum, otoyol, metro: 14-sehir.js) bunlardan ayrıdır: ışıklı ağ örgüsü, kendi kamerası,
// sözler mekânın yüzeylerinde; yalnız ayardan seçilince gelir ve ilk seçildiğinde kurulur.
// Renkler zemine karıştırılır ki yazı okunur kalsın; bas, enerji ve vuruşa tepki verir. Kamera, sözlerin kamerasının
// yönelimini kısılmış ve yumuşatılmış olarak izler: yazı dönerken arka plan da onunla döner.
const B3 = {tried: false, ok: false, want: false, shown: false, kind: '', key: null, prevKind: '', off: 0, bgCol: '#000000'};
const BG3_KINDS = ['parcacik', 'zemin', 'tunel', 'su', 'bulut', 'spektrum'];
const B3_NOISE = `
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ return vnoise(p) * .6 + vnoise(p * 2.1 + 3.7) * .3 + vnoise(p * 4.3 + 9.1) * .1; }`;

function bg3Init(){
  if (B3.tried) return B3.ok; B3.tried = true;
  const T3 = window.THREE, el = $('bg3'); if (!T3 || !el) return false;
  try { B3.r = new T3.WebGLRenderer({canvas: el, antialias: true, powerPreference: 'high-performance'}); }
  catch(e){ diag('b3', {m: String(e && e.message).slice(0, 160)}); return false; }
  // WebGL bağlamı kaybolabilir (sürücü sıfırlanması, uykudan dönüş, ekran kartı belleğini alan oyun). Sözler ekranında 2D tuval
  // gizli olduğu ve kare WebGL'den geçtiği için kayıpta bütün yazılar kaybolurdu: kayıp sürerken 2D tuvale dönülür.
  el.addEventListener('webglcontextlost', e => { e.preventDefault(); b3Lost(true); });
  el.addEventListener('webglcontextrestored', () => b3Lost(false));
  B3.r.setPixelRatio(1);
  // renk dönüşümü kapalı: 2D tuvalin renkleri doku olarak aynen geçer (sahne shader'ları da ham değer yazar)
  B3.r.outputColorSpace = T3.LinearSRGBColorSpace;
  B3.clr = new T3.Color(0, 0, 0); B3.clrT = new T3.Color();
  B3.scene = new T3.Scene();
  B3.cam = new T3.PerspectiveCamera(62, 16 / 9, .1, 500);
  // bütün malzemeler aynı uniform nesnelerini paylaşır: karede bir kez güncellenir
  B3.u = {uT: {value: 0}, uOff: {value: 0}, uBass: {value: 0}, uBeat: {value: 0}, uE: {value: .5}, uPx: {value: 1},
    uBg: {value: new T3.Color()}, uFg: {value: new T3.Color()}, uAc: {value: new T3.Color()}};
  B3.tBg = new T3.Color(); B3.tFg = new T3.Color(); B3.tAc = new T3.Color();
  B3.q = new T3.Quaternion(); B3.qt = new T3.Quaternion(); B3.q0 = new T3.Quaternion(); B3.m = new T3.Matrix4();
  B3.qp = new T3.Quaternion(); B3.ax = new T3.Vector3(1, 0, 0);
  B3.v = [new T3.Vector3(), new T3.Vector3(), new T3.Vector3()];
  B3.objs = {parcacik: b3Galaxy(T3), zemin: b3Terrain(T3), tunel: b3Tunnel(T3), su: b3Water(T3), bulut: b3Clouds(T3), spektrum: b3Spectrum(T3)}; Object.assign(B3.objs, sehShells(T3));
  for (const k in B3.objs) B3.scene.add(B3.objs[k]);
  // shader'lar açılışta derlenir (sahne ilk göründüğü karede derlenince takılma oluyordu)
  try { B3.r.compile(B3.scene, B3.cam); } catch(_){}
  for (const k in B3.objs) B3.objs[k].visible = false;
  B3.fxOk = fxInit(T3);
  if (B3.fxOk) try { B3.comp.render(0); } catch(_){}
  return B3.ok = true;
}

// galaksi: üç kollu sarmal disk + kameranın çevresinde seyrek yıldızlar; iç kısım dış kısımdan hızlı döner
function b3Galaxy(T3){
  const n = 14000, pos = new Float32Array(n * 3), aR = new Float32Array(n * 2);
  for (let i = 0; i < n; i++){
    let x, y, z;
    if (i < n * .8){
      const r = 2 + Math.pow(Math.random(), .55) * 70, a = (i % 3) * 2.094 + r * .11 + (Math.random() - .5) * (.5 + 16 / (r + 6));
      x = Math.cos(a) * r; z = Math.sin(a) * r; y = (Math.random() - .5) * (1.5 + 9 * Math.exp(-r / 10));
    } else { // çevre yıldızları: kamera hangi yöne dönerse dönsün boş kalmasın
      const u = Math.random() * 2 - 1, t = Math.random() * 6.2832, r = 60 + Math.random() * 90, s = Math.sqrt(1 - u * u);
      x = Math.cos(t) * s * r; y = u * r; z = Math.sin(t) * s * r;
    }
    pos.set([x, y, z], i * 3); aR[i * 2] = Math.random(); aR[i * 2 + 1] = Math.random();
  }
  const geo = new T3.BufferGeometry();
  geo.setAttribute('position', new T3.BufferAttribute(pos, 3)); geo.setAttribute('aR', new T3.BufferAttribute(aR, 2));
  const mat = new T3.ShaderMaterial({uniforms: B3.u, transparent: true, depthWrite: false, blending: T3.AdditiveBlending,
    vertexShader: `uniform float uT, uOff, uBass, uBeat, uPx; attribute vec2 aR; varying float vK, vA;
      void main(){
        vec3 p = position; float r = length(p.xz);
        float ang = uOff * (.02 + .5 / (r + 3.)); float c = cos(ang), s = sin(ang);
        p.xz = mat2(c, -s, s, c) * p.xz; p *= 1. + uBeat * .035;
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        float tw = .55 + .45 * sin(uT * (1.5 + aR.y * 2.) + aR.y * 40.);
        gl_PointSize = (1.4 + aR.x * aR.x * 4.) * (1. + uBass * .9) * uPx / max(1., -mv.z) * 130.;
        vK = aR.x; vA = tw; }`,
    fragmentShader: `uniform vec3 uFg, uAc, uBg; uniform float uBeat; varying float vK, vA;
      void main(){
        float d = length(gl_PointCoord - .5); if (d > .5) discard;
        vec3 c = vK > .8 ? uAc : uFg;
        gl_FragColor = vec4(c * smoothstep(.5, 0., d) * vA * (.75 + uBeat * .35), 1.); }`});
  const pts = new T3.Points(geo, mat); pts.frustumCulled = false;
  const grp = new T3.Group(); grp.add(pts); grp.position.set(0, -2, -48); grp.rotation.x = .55; grp.rotation.z = -.25;
  return grp;
}

// tel kafes arazi: ortası kameranın geçtiği vadi, yanlar basla kabaran tepeler; ızgara çizgileri ekran türeviyle keskin
function b3Terrain(T3){
  const geo = new T3.PlaneGeometry(220, 220, 200, 200); geo.rotateX(-Math.PI / 2);
  const mat = new T3.ShaderMaterial({uniforms: B3.u,
    vertexShader: B3_NOISE + `uniform float uOff, uBass, uE; varying vec2 vG; varying float vD, vH;
      void main(){
        vec3 p = position; vec2 w = vec2(p.x, p.z - uOff);
        float side = smoothstep(3., 26., abs(p.x));
        float h = fbm(w * .055) * (6. + uBass * 9. + uE * 4.) * side + fbm(w * .2) * .35;
        p.y += h; vG = w; vH = h;
        vec4 mv = modelViewMatrix * vec4(p, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uBg, uFg, uAc; uniform float uBeat, uBass; varying vec2 vG; varying float vD, vH;
      void main(){
        vec2 g = vG / 2.5, a = abs(fract(g - .5) - .5) / fwidth(g);
        float line = 1. - min(min(a.x, a.y), 1.);
        float fog = smoothstep(105., 12., vD);
        vec3 lc = mix(uFg, uAc, clamp(vH / 11., 0., 1.));
        vec3 c = mix(uBg, lc, line * fog * (.5 + uBeat * .3));
        gl_FragColor = vec4(mix(c, uFg, .025 * fog), 1.); }`});
  const m = new T3.Mesh(geo, mat); m.position.y = -4.5; m.frustumCulled = false;
  return m;
}

// bağlam kaybı / geri gelişi: kayıpta 3D yazı stilleri havuzdan çıkar ve satırlar 2D stillerle yeniden dizilir;
// geri gelince three kaynaklarını kendisi yeniden kurar, 2D karenin dokusu yeniden ayrılır
function b3Lost(lost){
  if (!!B3.lost === lost) return;
  B3.lost = lost; diag('gl', {lost: lost ? 1 : 0});
  if (lost){ B3.domOff = []; for (const k in STYLES) if (STYLES[k].dom && STYLES[k].auto !== false){ STYLES[k].auto = false; B3.domOff.push(k); } }
  else { for (const k of B3.domOff || []) delete STYLES[k].auto; B3.domOff = null; B3.texW = 0; B3.pf = null; }
  CHS = {}; // nakarat satırına atanmış 3D stil kalmasın
  if (mode === 'lyrics' && words.length) relayout();
}
// tünel: kamera ekseninde akan ızgara boru; her sekizinci halka vurgu renginde, basla nefes alır
function b3Tunnel(T3){
  const geo = new T3.CylinderGeometry(16, 16, 320, 48, 1, true); geo.rotateX(Math.PI / 2);
  const mat = new T3.ShaderMaterial({uniforms: B3.u, side: T3.BackSide,
    vertexShader: `uniform float uBass; varying vec2 vU; varying float vD;
      void main(){
        vU = uv; vec3 p = position; p.xy *= 1. + uBass * .1 * sin(p.z * .11);
        vec4 mv = modelViewMatrix * vec4(p, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uBg, uFg, uAc; uniform float uOff, uBeat; varying vec2 vU; varying float vD;
      void main(){
        vec2 g = vec2(vU.x * 24., vU.y * 40. + uOff / 8.), a = abs(fract(g - .5) - .5) / fwidth(g);
        float line = 1. - min(min(a.x, a.y) * .6, 1.), ring = 1. - min(a.y * .3, 1.);
        float acc = step(mod(floor(g.y + .5), 8.), .5) * ring;
        float fog = smoothstep(150., 6., vD);
        vec3 c = mix(uBg, uFg, line * fog * (.8 + uBeat * .2));
        gl_FragColor = vec4(mix(c, uAc, acc * fog), 1.); }`});
  const m = new T3.Mesh(geo, mat); m.position.z = -150; m.frustumCulled = false;
  return m;
}

// deniz: kameraya doğru akan dalgalar; yatay tarama çizgileri, dalga tepeleri vurgu renginde, basla kabarır
function b3Water(T3){
  const geo = new T3.PlaneGeometry(240, 240, 180, 180); geo.rotateX(-Math.PI / 2);
  const mat = new T3.ShaderMaterial({uniforms: B3.u,
    vertexShader: B3_NOISE + `uniform float uOff, uBass, uE; varying vec2 vG; varying float vD, vH;
      void main(){
        vec3 p = position; vec2 w = vec2(p.x, p.z - uOff);
        float h = sin(w.y * .16 + w.x * .04) * 1.1 + sin(w.y * .31 - w.x * .13) * .55
          + (fbm(w * .07) - .5) * (2.5 + uBass * 7. + uE * 2.5);
        p.y += h; vG = w; vH = h;
        vec4 mv = modelViewMatrix * vec4(p, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uBg, uFg, uAc; uniform float uBeat; varying vec2 vG; varying float vD, vH;
      void main(){
        float g = vG.y / 1.7, a = abs(fract(g - .5) - .5) / fwidth(g);
        float line = 1. - min(a * .6, 1.), fog = smoothstep(110., 10., vD);
        float crest = smoothstep(.7, 2.4, vH);
        vec3 lc = mix(uFg, uAc, crest);
        vec3 c = mix(uBg, lc, line * fog * (.65 + crest * .35));
        gl_FragColor = vec4(mix(c, lc, (.05 + crest * .22 + uBeat * .05) * fog), 1.); }`});
  const m = new T3.Mesh(geo, mat); m.position.y = -5; m.frustumCulled = false;
  return m;
}

// bulutlar: kamerayı saran kubbede iki katman süzülen gürültü; yoğun yerler vurgu rengine çalar
function b3Clouds(T3){
  const mat = new T3.ShaderMaterial({uniforms: B3.u, side: T3.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: B3_NOISE + `uniform vec3 uBg, uFg, uAc; uniform float uOff, uBass, uBeat; varying vec3 vP;
      void main(){
        vec3 d = normalize(vP);
        vec2 q = d.xy / (abs(d.z) * .6 + .5) * 1.7;
        float n = fbm(q + vec2(uOff * .05, uOff * .012)), n2 = fbm(q * 2.3 - vec2(uOff * .08, 0.) + 7.3);
        float cl = smoothstep(.34, .78, n * .7 + n2 * .3);
        vec3 c = mix(uBg, uFg, cl * (.55 + uBass * .2));
        gl_FragColor = vec4(mix(c, uAc, smoothstep(.45, .85, n2) * cl * (.6 + uBeat * .3)), 1.); }`});
  const m = new T3.Mesh(new T3.SphereGeometry(220, 40, 20), mat); m.frustumCulled = false;
  return m;
}

// ses manzarası: spektrumun her anı bir sıra tepe; yeni sıra ufukta doğar, kameraya doğru akar ve altından geçer.
// Bas ortada, tizler iki yanda. Yüzey zemin rengiyle opaktır: öndeki sıra arkadakini örter (yalnız sırt çizgileri görünür).
// Ufuktaki sıralar daha yüksek çizilir ki müziğe tepki hemen görünsün; kameranın önü vadi kalır (yazının arkası sakin).
// Veri: SP.s, 30 sıra/sn, 128 sıralık halka doku (tek kanal); köşe shader'ı kendi sırasının dokusunu okur.
const SP3_N = 128, SP3_DZ = 220 / (SP3_N - 1);
function b3Spectrum(T3){
  const data = B3.spData = new Uint8Array(SPN * SP3_N), tex = B3.spTex = new T3.DataTexture(data, SPN, SP3_N, T3.RedFormat, T3.UnsignedByteType);
  tex.magFilter = tex.minFilter = T3.LinearFilter; tex.wrapT = T3.RepeatWrapping; tex.generateMipmaps = false; tex.needsUpdate = true;
  B3.spHead = 0; B3.spAcc = 0; B3.uSp = {uSp: {value: tex}, uHead: {value: 0}, uFr: {value: 0}};
  const geo = new T3.PlaneGeometry(520, 220, 260, SP3_N - 1); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -104); // z: −214 (ufuk) … 6
  const mat = new T3.ShaderMaterial({uniforms: Object.assign({}, B3.u, B3.uSp),
    vertexShader: `uniform sampler2D uSp; uniform float uHead, uFr, uBass, uE; varying float vR, vD, vH;
      void main(){
        vec3 p = position; float r = floor((p.z + 214.) / ${SP3_DZ.toFixed(5)} + .5);
        p.z += uFr * ${SP3_DZ.toFixed(5)};
        float u = abs(p.x) / 150.;
        float a = texture2D(uSp, vec2(min(u, 1.) * ${((SPN - 1) / SPN).toFixed(5)} + ${(.5 / SPN).toFixed(5)}, (uHead - r + .5) / ${SP3_N}.)).r;
        a *= 1. - smoothstep(.8, 1.05, u);
        float dist = -p.z;
        float valley = mix(smoothstep(2., 18., abs(p.x)), 1., smoothstep(30., 80., dist));
        float h = a * (7.5 + uE * 3.) * (.8 + uBass * .45) * mix(.7, 3., smoothstep(20., 210., dist)) * valley;
        p.y += h; vH = a * valley; vR = r;
        vec4 mv = modelViewMatrix * vec4(p, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uBg, uFg, uAc; uniform float uBeat; varying float vR, vD, vH;
      void main(){
        float fw = fwidth(vR), a = abs(fract(vR - .5) - .5) / fw;
        float line = mix(1. - min(a * .75, 1.), .22, smoothstep(.35, .9, fw)); // uzakta çizgiler birleşince düz parlaklığa döner
        float fog = smoothstep(216., 190., vD) * (.6 + .4 * smoothstep(170., 15., vD)) * smoothstep(1., 9., vD);
        vec3 lc = mix(uFg, uAc, smoothstep(.3, .85, vH));
        vec3 c = mix(uBg, lc, line * fog * (.72 + .28 * vH + uBeat * .12));
        gl_FragColor = vec4(mix(c, lc, vH * .07 * fog), 1.); }`});
  const m = new T3.Mesh(geo, mat); m.position.y = -5.5; m.frustumCulled = false;
  return m;
}
// ses manzarasına yeni sıralar ekler (kare hızından bağımsız 30 sıra/sn; duraklatılmışken akış yavaşlar)
function b3SpStep(dt){
  spStep(dt);
  B3.spAcc += dt * 30 * (M.playing === false ? .25 : 1);
  let n = 0;
  while (B3.spAcc >= 1 && n++ < 4){
    B3.spAcc -= 1; B3.spHead = (B3.spHead + 1) % SP3_N;
    const o = B3.spHead * SPN; for (let b = 0; b < SPN; b++) B3.spData[o + b] = Math.round(clamp(SP.s[b], 0, 1) * 255);
    B3.spTex.needsUpdate = true;
  }
  if (B3.spAcc >= 1) B3.spAcc = 0;
  B3.uSp.uHead.value = B3.spHead; B3.uSp.uFr.value = B3.spAcc;
}

// render() karede bir kez sorar: 3D arka plan bu karede çizilecek mi (saat ekranında değil, ayar açık, WebGL var)
// arka plan 'Otomatik' ise her şarkıda yarı yarıya 3D sahne ya da 2D efekt
function bg3Want(){
  if (S.bg3 === 'kapali' || (mode === 'idle' && S.clock) || !bg3Init() || B3.lost) return false;
  if (TH.film) return false;   // fotoğraflı temalar (Film, Polaroid, Gazete, Altyazı): 3D arka plan ve mekânlar hiç açılmaz
  if (S.bg3 !== 'oto') return true;
  if (B3.autoKey !== M.key){ B3.autoKey = M.key; B3.auto = Math.random() < .5; }
  return B3.auto;
}
function bg3Kind(){
  if (S.bg3 === 'mekan') return sehKindAt(curT()); // otomatik mekân
  if (S.bg3 && S.bg3 !== 'oto' && B3.objs[S.bg3]) return S.bg3;
  if (B3.key !== M.key){ B3.key = M.key; const c = BG3_KINDS.filter(k => k !== B3.prevKind); B3.prevKind = c[Math.floor(Math.random() * c.length)]; }
  return B3.prevKind;
}
// 3D sahnenin bu kareki durumu: renkler, müzik değerleri, kamera (çizim glFrame'de)
function bg3Update(T, dt){
  const k = bg3Kind();
  if (k === 'spektrum') b3SpStep(dt);
  if (k !== B3.kind){ for (const n in B3.objs) B3.objs[n].visible = n === k; if (SEH.W[k] || SEH.W[B3.kind]) sehKind(SEH.W[k] ? k : null); B3.kind = k; }
  // renkler: zemin aynen (2D tuvalin altında görünen zemin bu), çizgiler zemine doğru kısık
  const P = pre(), kc = 1 - Math.exp(-dt * 3);
  B3.tBg.set(B3.bgCol); B3.tFg.set(mixHex(P.bg, P.fg, .55)); B3.tAc.set(mixHex(P.bg, P.ac, .8));
  const U = B3.u, e = energy(), bass = clamp(L.low, 0, 1.5) / 1.5;
  U.uBg.value.lerp(B3.tBg, kc); U.uFg.value.lerp(B3.tFg, kc); U.uAc.value.lerp(B3.tAc, kc);
  B3.off += dt * (k === 'parcacik' ? 1.2 + 2.5 * e : k === 'bulut' ? 1 + 2 * e : k === 'tunel' ? 9 + 24 * e : 5 + 16 * e) * (M.playing === false ? .25 : 1);
  U.uT.value = T; U.uOff.value = B3.off; U.uE.value += (e - U.uE.value) * kc;
  U.uBass.value += (bass - U.uBass.value) * Math.min(1, dt * (bass > U.uBass.value ? 14 : 4));
  U.uBeat.value = L.beat; U.uPx.value = cv.height / 1080;
  if (SEH.W[k]){ sehUpdate(T, dt, P); return; } // mekân sahneleri kendi kamerasını kullanır
  // kamera: sözlerin kamerasının yönelimi (dünya y aşağı → three y yukarı: x, −y, −z), %55'i alınır, yumuşak izlenir
  const f = CAM.f || [0, 0, 1], rt = CAM.r || [1, 0, 0], up = CAM.up || [0, -1, 0], v = B3.v;
  if (finite3(f) && finite3(rt) && finite3(up)){
    v[0].set(rt[0], -rt[1], -rt[2]); v[1].set(up[0], -up[1], -up[2]); v[2].set(-f[0], f[1], f[2]);
    B3.qt.setFromRotationMatrix(B3.m.makeBasis(v[0], v[1], v[2])); B3.qt.slerpQuaternions(B3.q0, B3.qt, .55);
  }
  B3.qp.setFromAxisAngle(B3.ax, k === 'zemin' || k === 'spektrum' ? -.1 : k === 'su' ? -.13 : k === 'parcacik' ? -.05 : 0); B3.qt.multiply(B3.qp);
  if (snapCam) B3.q.copy(B3.qt); else B3.q.slerp(B3.qt, 1 - Math.exp(-dt * 3.5));
  B3.cam.quaternion.copy(B3.q);
  B3.cam.position.set(Math.sin(T * .13) * .8, Math.sin(T * .17) * .4 + (k === 'zemin' || k === 'su' || k === 'spektrum' ? 1.2 : 0), 0);
}

/* ---------- sinema efektleri (ayar sinema + sinemasiddet) ----------
   Sözler ekranındayken 2D tuval gizlenir; her kare doku olarak WebGL'e alınır, 3D sahnenin üstüne konur ve efekt
   zincirinden geçer: şok dalgası (büyük düşüşte ve nakarat girişinde), film greni + kenar kararması, vuruşta renk kanalı kayması, kamera hızlı dönerken hareket bulanıklığı.
   Saat ekranında kapalı (boşta GPU harcamasın). 3D kategorisindeki sayfa öğesi stillerin harfleri efekt dışında kalır. */
function fxInit(T3){
  const PP = window.PP; if (!PP) return false;
  try {
    B3.ov = new T3.Scene(); B3.ocam = new T3.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    B3.tex = new T3.CanvasTexture(cv); B3.tex.minFilter = B3.tex.magFilter = T3.LinearFilter; B3.tex.generateMipmaps = false;
    B3.ov.add(new T3.Mesh(new T3.PlaneGeometry(2, 2), new T3.MeshBasicMaterial({map: B3.tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false})));
    const C = B3.comp = new PP.EffectComposer(B3.r);
    B3.p3 = new PP.RenderPass(B3.scene, B3.cam); B3.pov = new PP.RenderPass(B3.ov, B3.ocam);
    B3.wave = new PP.ShockWaveEffect(B3.cam, new T3.Vector3(), {speed: 1.4, maxRadius: .9, waveSize: .22, amplitude: .05});
    B3.noise = new PP.NoiseEffect({blendFunction: PP.BlendFunction.OVERLAY});
    B3.vig = new PP.VignetteEffect({offset: .3, darkness: .4});
    B3.chroma = new PP.ChromaticAberrationEffect({offset: new T3.Vector2(), radialModulation: true, modulationOffset: .2});
    // hareket bulanıklığı: kamera açısal hızı yönünde 9 örnek (dir = 0 iken örnekleme yok)
    B3.blur = new PP.Effect('kkBlur', `uniform vec2 dir;
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
        if (dot(dir, dir) < 1e-8){ outputColor = inputColor; return; }
        vec4 c = vec4(0.);
        for (int i = 0; i < 9; i++) c += texture2D(inputBuffer, uv + dir * (float(i) / 8. - .5));
        outputColor = c / 9.; }`, {attributes: PP.EffectAttribute.CONVOLUTION, uniforms: new Map([['dir', new T3.Uniform(new T3.Vector2())]])});
    // parlama (ayar parlama): yalnız koyu zeminde, parlak yazı ve vurgu ışık halesi verir; kapalıyken geçidi de kapalı (GPU harcamaz)
    if (PP.BloomEffect){ B3.bloom = new PP.BloomEffect({intensity: 0, luminanceThreshold: .62, luminanceSmoothing: .25, mipmapBlur: true, radius: .7}); B3.pbloom = new PP.EffectPass(B3.cam, B3.bloom); B3.pbloom.enabled = false; }
    // ekran filtresi ve bozulmalar (ayar filtre / bozulma): tek efekt, hepsi sıfırken geçidi kapalı.
    // VHS (tarama çizgileri, hafif kavis, kayan bant), yarım ton (baskı noktaları), bas dalgası (merkezden yayılan dalgalanma),
    // glitch (büyük düşüşte yatay yırtılma), kaleydoskop (nakarat girişinde kısa aynalanma).
    B3.scr = new PP.Effect('kkScreen', `uniform float uRip, uGl, uKal, uVhs, uHalf, uT;
      void mainUv(inout vec2 uv){
        if (uVhs > 0.){ vec2 c = uv - .5; uv = .5 + c * (1. + uVhs * .07 * dot(c, c)); }
        if (uKal > 0.){ vec2 c = uv - .5; c.x *= aspect; float a = atan(c.y, c.x), r = length(c); a = abs(mod(a, 2.0944) - 1.0472);
          vec2 k = vec2(cos(a), sin(a)) * r; k.x /= aspect; uv = mix(uv, k + .5, uKal); }
        if (uRip > 0.){ vec2 c = uv - .5; float r = length(c); uv += c / (r + 1e-4) * sin(r * 42. - uT * 9.) * uRip * .006 * smoothstep(0., .25, r); }
        if (uGl > 0.){ float band = floor(uv.y * 16. + uT * 2.), h = fract(sin(band * 91.7 + floor(uT * 18.) * 7.3) * 43758.5453); uv.x += (h - .5) * step(.5, h) * uGl * .14; }
      }
      void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
        vec3 c = inputColor.rgb;
        if (uVhs > 0.){
          float sl = .5 + .5 * sin(uv.y * resolution.y * 1.6), bar = smoothstep(.06, 0., abs(fract(uv.y + uT * .09) - .5));
          c *= 1. - uVhs * (.2 * sl + .1 * bar); c = mix(c, c * vec3(1.06, 1., .94), uVhs);
          vec2 e = abs(uv - .5) * 2.; c *= 1. - uVhs * .5 * smoothstep(.75, 1.05, max(e.x, e.y));
        }
        if (uHalf > 0.){
          vec2 q = mat2(.7071, -.7071, .7071, .7071) * (uv * resolution / (resolution.y / 140.));
          float d = length(fract(q) - .5), l = dot(c, vec3(.299, .587, .114)), dotv = 1. - smoothstep(-.08, .08, d - (.16 + .4 * l));
          c = mix(c, c * (.68 + .5 * dotv), uHalf);
        }
        outputColor = vec4(c, inputColor.a);
      }`, {uniforms: new Map(['uRip', 'uGl', 'uKal', 'uVhs', 'uHalf', 'uT'].map(k => [k, new T3.Uniform(0)]))});
    B3.pscr = new PP.EffectPass(B3.cam, B3.scr); B3.pscr.enabled = false;
    for (const p of [B3.p3, B3.pov, B3.pbloom, new PP.EffectPass(B3.cam, B3.wave, B3.noise, B3.vig), B3.pscr, new PP.EffectPass(B3.cam, B3.chroma), new PP.EffectPass(B3.cam, B3.blur)]) if (p) C.addPass(p); // son geçit hep açık olmalı: ekrana o yazar
  } catch(e){ diag('fx', {m: String(e && e.message).slice(0, 160)}); return false; }
  return true;
}
function fxWave(){
  if (!S.cine) return;
  const v = B3.v[0]; B3.cam.getWorldDirection(v).multiplyScalar(8).add(B3.cam.position);
  B3.wave.position.copy(v); B3.wave.amplitude = .05 * S.cineAmt; B3.wave.explode();
}
function fxUpdate(T, dt){
  const a = S.cine ? S.cineAmt : 0, cb = blocks[curLine], kick = clamp((L.low - L.lowSlow) * 2.4, 0, 1);
  const co = (L.beat * .006 + kick * .0025) * a; B3.chroma.offset.set(co, co * .5);
  B3.noise.blendMode.opacity.value = .12 * a; B3.vig.darkness = .5 * a;
  if (B3.scr){
    const U = B3.scr.uniforms, sm = (k, tg, sp) => { const u = U.get(k); u.value += (tg - u.value) * Math.min(1, dt * sp); return u.value; };
    const dOn = S.distort && !REDUCED && !SEH.cur && !TH.film;   // mekân sahnesinde ekran bükülmez (kaleydoskop, yırtılma ve bas dalgası orada aynalanma hatası gibi görünüyor)
    // glitch: büyük düşüşten sonraki 0.35 sn; kaleydoskop: nakarata girişin ilk 0.5 sn'si (yarım sinüs); bas dalgası: güçlü basta
    let gl = 0, kal = 0;
    const drS = L.drops.length ? L.drops[L.drops.length - 1] : null;
    if (dOn && drS != null){ const x = T - drS; if (x >= 0 && x < .35) gl = 1 - x / .35; }
    if (dOn && cb && cb.chorus && T >= cb.t0 && T - cb.t0 < .5){ const pb = blocks[cb.li - 1]; if (!pb || !pb.chorus) kal = Math.sin((T - cb.t0) / .5 * Math.PI) * .85; }
    U.get('uGl').value = gl; U.get('uKal').value = kal; U.get('uT').value = nowS() % 1000;
    const rip = sm('uRip', dOn ? clamp((L.lowSlow - .5) * 2.2, 0, 1) * (.5 + .5 * energy()) : 0, 5);
    const vhs = sm('uVhs', S.filter === 'vhs' ? 1 : 0, 3), half = sm('uHalf', S.filter === 'yarimton' ? 1 : 0, 3);
    B3.pscr.enabled = gl + kal + rip + vhs + half > .004;
    if (gl > 0) B3.chroma.offset.x += gl * .012; // yırtılmayla birlikte renk kanalları da ayrılır
  }
  if (B3.bloom){
    const bg = pre().bg, tg = S.bloom && /^#[0-9a-f]{6}$/i.test(bg) && lum(bg) < .1 ? .55 + L.beat * .45 : 0;
    B3.bloomI = (B3.bloomI || 0) + (tg - (B3.bloomI || 0)) * Math.min(1, dt * 4);
    B3.bloom.intensity = B3.bloomI; B3.pbloom.enabled = B3.bloomI > .02;
  }
  // şok dalgası: büyük düşüş ya da nakarata giriş
  const dr = L.drops.length ? L.drops[L.drops.length - 1] : null;
  if (dr !== B3.drSeen){ B3.drSeen = dr; if (dr != null && Math.abs(T - dr) < .5) fxWave(); }
  if (cb && cb.chorus && B3.chB !== cb && T >= cb.t0 && T - cb.t0 < .3){ B3.chB = cb; const pb = blocks[cb.li - 1]; if (!pb || !pb.chorus) fxWave(); }
  // hareket bulanıklığı: sözlerin kamerasının bakış yönündeki değişim (ekran eksenlerine izdüşüm), kısa enstantane
  const f = CAM.f, dir = B3.blur.uniforms.get('dir').value;
  if (finite3(f) && B3.pf && dt > 0 && !snapCam && !(B3.want && SEH.W[B3.kind])){ // mekân sahnelerinde sözlerin kamerası görünmez: bulanıklık yok
    const d = vsub(f, B3.pf), s = Math.min(1, 1 / 50 / dt) * 1.4 * a;
    dir.set(vdot(d, CAM.r) * s * cv.height / cv.width, vdot(d, CAM.up) * s);
    const l = dir.length(); if (l < .002) dir.set(0, 0); else if (l > .04) dir.multiplyScalar(.04 / l);
  } else dir.set(0, 0);
  B3.pf = finite3(f) ? f.slice() : null;
}

// kare sonu: sözler ekranında 2D kare WebGL'den geçer (3D arka plan, 3D yazı, sinema efektleri; efektler kapalıysa şiddet 0);
// saat ekranında yalnız 3D arka plan (varsa) 2D tuvalin altında çizilir
function glFrame(T, dt){
  // olay gelmeden kaybolan bağlam da yakalansın
  if (B3.r && !B3.lost && B3.r.getContext().isContextLost()) b3Lost(true);
  // hafif 2D: fotoğraflı / 2D temalarda (3D sahne zaten yok) kare WebGL'e yüklenmez, 2D tuval doğrudan görünür;
  // gren ve kenar kararması 2D'de ucuz bir katmanla verilir (telefonlarda her karede doku yükleme ve efekt geçitleri kasıyordu)
  const lite = TH.film && (S.lite2d != null ? S.lite2d : APP);
  if (lite && mode === 'lyrics') lite2dFx(T);
  const el = $('bg3'), fx = !!(mode === 'lyrics' && !lite && bg3Init() && B3.fxOk && !B3.lost);
  const on = B3.want || fx;
  if (on !== B3.shown){ B3.shown = on; el.hidden = !on; }
  if (fx !== B3.fxOn){ B3.fxOn = fx; cv.style.visibility = fx ? 'hidden' : ''; if (fx) B3.pf = null; }
  if (!on) return;
  const r = B3.r, VW = cv.width, VH = cv.height;
  if (el.width !== VW || el.height !== VH){ if (B3.comp) B3.comp.setSize(VW, VH, false); else r.setSize(VW, VH, false); B3.cam.aspect = VW / VH; B3.cam.updateProjectionMatrix(); }
  if (B3.want){
    bg3Update(T, dt);
    // temizleme rengi ham sRGB değeriyle (çıktı dönüşümü kapalı: 2D yazının renkleri olduğu gibi kalsın)
    B3.clrT.setHex(parseInt(B3.bgCol.slice(1), 16), window.THREE.LinearSRGBColorSpace); B3.clr.lerp(B3.clrT, 1 - Math.exp(-dt * 3));
  }
  r.setClearColor(B3.clr, 1);
  if (!fx){ r.render(B3.scene, B3.cam); return; }
  fxUpdate(T, dt);
  // tuval boyutu değişince (pencere ya da otomatik çözünürlük düşürme) doku yeniden ayrılmalı: three dokunun belleğini
  // ilk boyutla ayırıyor, küçülen kare yalnız bir köşesine yazılıyor ve üst/sağ şeritte eski kare donuk kalıyordu
  if (B3.texW !== cv.width || B3.texH !== cv.height){ if (B3.texW || B3.texH) B3.tex.dispose(); B3.texW = cv.width; B3.texH = cv.height; }
  B3.tex.needsUpdate = true;
  B3.p3.enabled = B3.want; B3.pov.clearPass.enabled = !B3.want;
  B3.comp.render(dt);
}

// hafif 2D katman: kenar kararması (önbellekte) ve kayan gren; sinema efektleri ayarı ve şiddetine uyar
const LITE = {vig: null, vk: '', grain: null, gp: null};
function lite2dFx(T){
  const a = S.cine ? S.cineAmt : 0; if (a <= 0) return;
  const W = cv.width, H = cv.height, k = W + 'x' + H;
  if (LITE.vk !== k){ LITE.vk = k; LITE.vig = document.createElement('canvas'); LITE.vig.width = 256; LITE.vig.height = Math.max(32, Math.round(256 * H / W));
    const x = LITE.vig.getContext('2d'), w = LITE.vig.width, h = LITE.vig.height, gr = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .25, w / 2, h / 2, Math.hypot(w, h) * .55);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); x.fillStyle = gr; x.fillRect(0, 0, w, h); }
  if (!LITE.grain){ LITE.grain = document.createElement('canvas'); LITE.grain.width = LITE.grain.height = 256; const x = LITE.grain.getContext('2d'), d = x.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4){ const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); LITE.gp = g.createPattern(LITE.grain, 'repeat'); }
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .42 * a; g.drawImage(LITE.vig, 0, 0, W, H);
  g.globalAlpha = .05 * a; g.globalCompositeOperation = 'overlay'; const sc = Math.max(1, Math.min(W, H) / 700);
  g.translate(-((T * 977) % 256) * sc, -((T * 613) % 256) * sc); g.scale(sc, sc); g.fillStyle = LITE.gp; g.fillRect(0, 0, W / sc + 256, H / sc + 256);
  g.restore();
}

// ===== src/14-sahne.js =====
/* ---------- sahne ---------- */
let RDT = .016; // son kare süresi (halka gibi kare-zamanlı yumuşatmalar için)
function render(T, dt){
  XFL = XF; XF = 0;
  const VW = cv.width, VH = cv.height;
  RDT = dt;
  energyTick(dt);
  const ai = activeIndex(T), aw = ai >= 0 ? words[ai] : null;
  if (L.beatN !== BC.n){ BC.n = L.beatN; if (S.beatcut && mode === 'lyrics') beatCut(T, ai); }
  // sıradaki kelimenin satırı LEAD sn önceden sahnede hazır olur (kelime görünmez, yalnız yer ve kamera hazırlanır)
  const pi = ai + 1 < words.length && T >= words[ai + 1].t - LEAD ? ai + 1 : -1;
  const fw = pi >= 0 ? words[pi] : aw || words[0], li = fw ? fw.li : 0;
  // sıradaki satır 1 sn kala kurulur (o anki enerjiyle)
  if (aw){ ensureBlock(li); const nx = words.find(w => w.li > li); if (nx && nx.t - T < 1) ensureBlock(nx.li); }
  else if (words.length) ensureBlock(li);
  curLine = li;
  const P = CLK_HOLD && mode === 'idle' ? CLK_HOLD : pal(li), kick = clamp((L.low - L.lowSlow) * 2.4, 0, 1), e = energy();
  if (P.bg !== lastBg){ lastBg = P.bg; applyLook(); }
  const cb = blocks[li];
  // satır değişimi: geçiş seçimi (tuval hâlâ önceki kareyi tutuyor, kamera da önceki karede)
  if (li !== RLI){ const was = RLI; RLI = li; if (mode === 'lyrics' && li === was + 1 && blocks[was] && cb && T - cb.t0 < 1) lineChange(blocks[was], cb, T); }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  B3.want = false;
  if (mode === 'idle' && S.clock){ mouseTilt(dt); drawIdleClock(T, dt, P, VW, VH); drawMouseFx(P, VW, VH); return; }
  B3.want = bg3Want(); // 3D arka plan: 2D tuval zemin boyamaz, şeffaf kalır
  // zemin: Pop'ta yeni satır rengi ortadan daire; dev stilinde vuruşta zemin/yazı rengi yer değiştirir
  let bgCol = P.bg, fgSwap = false;
  if (cb && cb.style === 'dev' && aw && aw.li === li && e > .45 && aw.wi % 2 === 1){ bgCol = P.ac; fgSwap = true; }
  const tr = cb ? clamp((T - cb.t0) / .45, 0, 1) : 1;
  if (B3.want){ g.clearRect(0, 0, VW, VH); B3.bgCol = bgCol; }
  else if (TH.perLine && tr < 1 && li > 0){
    g.fillStyle = pal(li - 1).bg; g.fillRect(0, 0, VW, VH);
    g.fillStyle = bgCol; g.beginPath(); g.arc(VW / 2, VH / 2, Math.hypot(VW, VH) / 2 * easeOut(tr), 0, Math.PI * 2); g.fill();
  } else { g.fillStyle = bgCol; g.fillRect(0, 0, VW, VH); }
  let flash = 0; for (const d of L.drops){ const x = T - d; if (x >= 0 && x < .25) flash = Math.max(flash, 1 - x / .25); }
  // nakarat girişi: kısa vurgu rengi parlaması
  if (!S.wipe && cb && cb.chorus && mode === 'lyrics' && !(blocks[li - 1] && blocks[li - 1].chorus)){ const x = T - cb.t0; if (x >= 0 && x < .3) flash = Math.max(flash, (1 - x / .3) * .7); }
  if (flash){ g.globalAlpha = flash * .45; g.fillStyle = P.ac; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; }
  // vuruş ışığı: güçlü vuruşta ekran kenarlarından içeri vurgu renginde kısa ışık (ortası boş: yazı etkilenmez)
  if (S.beatflash && !REDUCED && L.beat > .06 && /^#[0-9a-f]{6}$/i.test(P.ac)){
    const gr = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .42, VW / 2, VH / 2, Math.hypot(VW, VH) * .56);
    gr.addColorStop(0, P.ac + '00'); gr.addColorStop(1, P.ac + 'ff');
    g.globalAlpha = Math.min(.3, L.beat * (.1 + .22 * e)); g.fillStyle = gr; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1;
  }
  L.beat *= Math.exp(-dt * 7);
  // nefes: vokal bölgesi (orta) + bas; hızlı yükselir, yavaş iner
  { const tg = clamp(L.mid * .55 + L.low * .45, 0, 1); BRE += (tg - BRE) * Math.min(1, dt * (tg > BRE ? 14 : 5)); }
  fqTick(dt);
  // ara bölüm ekranı (şarkı adı + ses çubukları) kullanıcı isteğiyle kaldırıldı: sözsüz kısımda son satır kalır
  if (!words.length || !cb){ drawTranslation(T, ai, P, VW, VH); return; }
  // şarkı sonu posteri: son sözden 3 sn sonra (en az 3 satır kurulduysa)
  const lastT = words[words.length - 1].t;
  POSTER = S.poster && !TH.film && mode === 'lyrics' && ai === words.length - 1 && blocks.filter(Boolean).length >= 3 ? clamp((T - lastT - 3) / 1.5, 0, 1) : 0;
  SPLS = POSTER > 0 ? 0 : splitAmt(T); VOX = SPLS * VW / 4;
  const trOn = S.translate && TR && TR.key === M.key && mode === 'lyrics'; VOY = trOn ? -VH * .06 : 0;
  camStep(T, dt, VW, VH);
  // vuruş: yakınlaşma darbesi (nakaratta daha güçlü); sert stillerde kamera sarsıntısı
  const hard = cb.style === 'dev' || cb.style === 'dusen' || cb.style === 'patlama' || cb.style === 'rap';
  CAM.zoom = 1 + (kick * (.02 + .04 * e) + L.beat * (cb.chorus ? .05 : .022)) * (.4 + S.shake);
  const amp = (hard ? 1 : .25) * S.shake * kick * e * VW * .006 + IMP * VW * .012 * (.3 + S.shake);
  IMP *= Math.exp(-dt * 6);
  SX = noise1(T * 11) * amp; SY = noise1(T * 13 + 5) * amp;
  const Pd = fgSwap ? {bg: P.ac, fg: P.bg, ac: P.bg} : P;
  if (!B3.want){ drawBackground(T, dt, Pd, VW, VH, li, cb, e); drawDots(fgSwap ? {fg: P.bg} : P, kick); }
  drawLeak(T, dt, Pd, VW, VH, e);
  drawSpectrum(Pd, VW, VH, dt);
  // destek efektleri: yeni kelimede parçacık patlaması, vuruşta kıvılcım (yılan çizgiler denendi, kullanıcı beğenmedi)
  if (aw && aw.idx !== FX.last){ FX.last = aw.idx; wxWord(aw); const b = blocks[aw.li]; if (b && !STYLES[b.style].whole && !STYLES[b.style].city && b.style !== 'sarmal' && T - aw.t < .4) fxWord(b, aw, e); }
  if (aw && L.beatN !== FX.beatN){ FX.beatN = L.beatN; const b = blocks[aw.li]; if (b && !TH.film && !STYLES[b.style].whole && !STYLES[b.style].city && b.style !== 'sarmal' && S.particles) burst(b, aw, 4 + Math.round(8 * e), .5); }
  fxStep(dt);
  for (const b of POSTER > 0 ? blocks.filter(Boolean) : [blocks[li - 1], cb]){
    if (!b || b.t0 > T + LEAD + .01) continue;
    const back = li - b.li;
    // bölünmüş ekranın sol panelindeki satır ana sahnede çizilmez
    if (back !== 0 && POSTER === 0 && SPL && b.li === SPL.a) continue;
    // posterde eski satırlar son hâlleriyle (bütün kelimeler yerinde) belirir
    if (POSTER > 0 && back > 1){ if (!STYLES[b.style].whole && !STYLES[b.style].dom) drawPosterBlock(b, T, TH.perLine ? pal(b.li) : Pd, e); continue; }
    // önceki satır son kelimesi bitene dek tam görünür; yeni satır başlayınca 1 sn içinde söner (kamera yoldayken ikisi de görünür)
    // dikey ekranda önceki satır tamamen sönmez, soluk kalarak üst boşluğu doldurur
    let ba = Math.max(POSTER, back === 0 ? (b.style === 'film' ? filmFade(b, T) : 1) : b.style === 'film' ? 0 : Math.max(VH > VW * 1.1 ? .22 : 0, 1 - clamp((T - cb.t0) / 1, 0, 1)));
    // karışık düzen: mekâna dönülürken ana sahnenin yazısı sis açıldıkça söner
    if (SEH.cur && !STYLES[b.style].city) ba *= sehOut(T);
    // mekân açıkken kinetik stille kurulmuş satır kalmışsa (3D katman geç hazır olduysa, ekran kartı bağlamı gidip geldiyse) satırlar mekân stiliyle yeniden kurulur
    if (SEH.cur && !STYLES[b.style].city && sehirOn() && sehIsPlace(b.li)){ blocks = []; LS = {heading: 0, prevRot: 0}; prevStyle = ''; break; }
    if (SEH.cur && !STYLES[b.style].city && back === 0 && ba > SEH.ana) SEH.ana = ba; // güvence: ana sahne satırı ekrandaysa mekân sisin ardında kalır (bkz. sehUpdate)
    if (ba < .01) continue;
    const Pb = back === 0 ? Pd : (TH.perLine ? pal(b.li) : P);
    // dönüş stili: blok 3D kart gibi dikey eksende dönerek gelir
    if (STYLES[b.style].dom) continue; // 3D yazı katmanında çizilir (g3Frame)
    if (STYLES[b.style].whole){ if (b.style === 'halka') drawRing(b, T, Pb, ai, ba, e, kick); else drawBands(b, T, Pb, ai, ba, e); continue; }
    // çıkış efekti: yeni satırın ilk kelimesi gelince eski satır gösteriyle gider (dikey ekranda soluk kalma sürer)
    // kamera kalkmadan görünsün diye sıradaki satırdan EXL sn önce başlar (uzatılan son hecenin sonuna denk gelir)
    const nb = blocks[b.li + 1], es = nb ? nb.t0 - EXL : 1e9;
    if (POSTER === 0 && b.exit && T >= es && (VH <= VW * 1.1 || b.style === 'film') && !(b.style === 'rap')){ const q = (T - es) / EXD; if (q < 1) drawExit(b, T, q, Pb); continue; }
    let swing = null;
    if (b.style === 'perspektif'){
      // geriye yatma: dik başlar, okunur ama belirgin bir eğimde kalır
      const q = clamp((T - b.t0 + LEAD) / .9, 0, 1), ang = -(1.25 - .4 * easeOut(q));
      swing = {U: b.U, V: vrot(b.V, b.U, ang), N: vrot(b.N, b.U, ang)};
    }
    if (b.style === 'donus' && back === 0){
      const q = clamp((T - b.t0 + LEAD) / .75, 0, 1), ang = (1 - easeOut(q)) * 1.25 * (b.li % 2 ? 1 : -1);
      if (ang) swing = {U: vrot(b.U, b.V, ang), V: b.V, N: vrot(b.N, b.V, ang)};
    }
    // derinlik bulanıklığı (ayar derinlik): sönmekte olan önceki satır bulanıklaşır, söylenen satır net kalır
    const dblur = S.depth && back !== 0 && POSTER === 0 && ba < .97 ? (1 - ba) * Math.min(VW, VH) * .007 : 0;
    if (dblur > .4) g.filter = 'blur(' + dblur.toFixed(1) + 'px)';
    for (const w of b.words){
      const st = w.idx === ai ? 2 : w.t <= T + EARLY ? 1 : 0;
      if (STYLES[b.style].single){
        // tek dev kelime; öncekisi kameraya doğru büyüyüp geçer.
        // önceki satırın söylenmekte olan kelimesi, yeni satırın ilk kelimesi gelene dek kalır (kamera erken kalkınca boş kare olmasın)
        if (back !== 0 && st !== 2) continue;
        if (st === 1){
          if (b.style === 'rap') continue; // sert kesme: önceki kelime anında gider
          const nx = words[w.idx + 1], x = nx ? T - nx.t : 9;
          if (x > .28 || x < 0) continue;
          const q = x / .28, A2 = vadd(bpt(b, w.lx, w.base), vmul(b.N, -q * 900));
          if (!setXform(A2, b.U, b.V, w.s, w.w100 / 2, (w.desc - w.asc) / 2)) continue;
          g.font = w.font; g.globalAlpha = (1 - q) * .8; g.fillStyle = Pb.fg; g.fillText(w.text, 0, 0);
          continue;
        }
        if (st === 0) continue;
      } else if (st === 0 && b.style !== 'dolan') continue;
      if (st === 0 && back !== 0) continue;
      w.chorus = b.chorus;
      mousePush(b, w); drawWord(b, w, T, Pb, st, ba, e, kick, swing); PX = PY = 0;
    }
    if (dblur > .4) g.filter = 'none';
    // kilit imzası: satır başlarken yavaşça belirir
    if (b.cap && setXform(bpt(b, b.cap.x, b.cap.base), b.U, b.V, b.cap.s, 0, 0)){
      g.font = fontStr(false); g.globalAlpha = ba * .85 * clamp((T - b.t0 - .3) / .8, 0, 1); g.fillStyle = Pb.fg; g.fillText(b.cap.text, 0, 0);
    }
  }
  drawIcons(T, li, Pd, cb);
  drawParticles(Pd);
  drawMouseFx(Pd, VW, VH);
  drawWeather(T, dt, Pd, VW, VH, e, cb, li);
  if (SPL && SPLS > 0) drawSplit(T, P, e);
  if (WP) drawWipe(T, P);
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  drawTranslation(T, ai, P, VW, VH);
}

/* ---------- arka plan efektleri (ekran uzayında, opak; kelimelerin çevresi boş bırakılır) ---------- */
// türler: cizgi (incelip kalınlaşan düz çizgiler), halka (vuruşta büyüyen halkalar), sekil (süzülen geometrik şekiller),
// izgara (kayan ızgara), serit (kayan çapraz şeritler). Otomatikte her şarkıda biri rastgele seçilir.
// Saydamlık yok: soluk görünmesi gerekenler zemin ile yazı renginin karışımı olan düz renkle çizilir; kaybolurken
// incelir/küçülür/geri çekilir.
const BG_KINDS = ['cizgi', 'halka', 'sekil', 'izgara', 'serit', 'kapak', 'isin'];
const BR = {list: [], timer: .5, lastLi: -1, kind: '', key: null, beatN: 0, t: 0};
function mixHex(a, b, t){
  const p = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  if (!/^#[0-9a-f]{6}$/i.test(a) || !/^#[0-9a-f]{6}$/i.test(b)) return b;
  const x = p(a), y = p(b), c = i => Math.round(x[i] + (y[i] - x[i]) * t).toString(16).padStart(2, '0');
  return '#' + c(0) + c(1) + c(2);
}
function inQuad(q, x, y){
  // dışbükey dörtgen içinde mi (kenar çarpımlarının işareti aynı)
  let s = 0;
  for (let i = 0; i < 4; i++){ const a = q[i], b = q[(i + 1) % 4], c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]); if (c){ const sg = c > 0 ? 1 : -1; if (s && sg !== s) return false; s = sg; } }
  return true;
}
function wordHoles(b, pad){
  // kelime kutularının ekran dörtgenleri (pad: kelime yüksekliğine oranla boşluk)
  const out = [], whole = STYLES[b.style].whole || b.style === 'tekrar'; // tekrar: üst/alt kopyalarla tüm blok
  const quad = (x0, y0, x1, y1) => { const q = [bpt(b, x0, y0), bpt(b, x1, y0), bpt(b, x1, y1), bpt(b, x0, y1)].map(proj); if (q.every(Boolean)) out.push(q); };
  if (whole){ const m = b.h * .25; quad(-W * .35, -m - b.h * .5, W * 1.35, b.h * 1.5 + m); return out; }
  for (const w of b.words){ const p = w.h * pad; quad(w.lx - p, w.y - p, w.lx + w.w + p, w.y + w.h + p); }
  return out;
}
function bgKind(){
  if (TH.film) return 'film';   // film teması: kapak fotoğrafı tam ekran
  if (S.bg !== 'oto') return S.bg;
  // otomatik: şarkı değişince rastgele yeni tür (bir önceki şarkınınkinden farklı)
  if (BR.key !== M.key){ BR.key = M.key; const c = BG_KINDS.filter(k => k !== BR.kind); BR.kind = c[Math.floor(Math.random() * c.length)]; BR.list.length = 0; BR.timer = .3; }
  return BR.kind === 'kapak' && !M.thumb ? 'sekil' : BR.kind; // otomatikte kapak seçildi ama resim yok
}

/* çizgi: kenar şeritlerinde kıvrımlı, kalınlığı incelip kalınlaşan düz çizgi; baştan çizilir, sonda geri çekilir */
function linePath(VW, VH, e){
  const r = Math.random, side = r() < (VH > VW ? .45 : .28);
  let ang, len, cx, cy;
  if (!side){ ang = (r() - .5) * .5 + (r() < .5 ? 0 : Math.PI); len = VW * (.7 + r() * .6); cx = VW * (.2 + r() * .6); cy = r() < .5 ? VH * (.08 + r() * .12) : VH * (.8 + r() * .12); }
  else { ang = Math.PI / 2 + (r() - .5) * .5; len = VH * (.6 + r() * .4); cy = VH * (.3 + r() * .4); cx = r() < .5 ? VW * (.04 + r() * .08) : VW * (.88 + r() * .08); }
  const dx = Math.cos(ang), dy = Math.sin(ang), nx = -dy, ny = dx, m = Math.min(VW, VH);
  const bend = (r() - .5) * m * .14, wav = m * (.015 + r() * .03), wf = 1.5 + r() * 2.5, ph = r() * 6, pts = [];
  for (let i = 0; i <= 80; i++){
    const t = i / 80, u = (t - .5) * len, o = Math.sin(t * Math.PI) * bend + Math.sin(t * Math.PI * wf + ph) * wav;
    pts.push([cx + dx * u + nx * o, cy + dy * u + ny * o]);
  }
  return {pts, base: m * (.008 + r() * .014) * (.8 + .5 * e), k: 1.5 + r() * 2.5, ph: r() * 6, age: 0, life: 6 + r() * 4, draw: 1 + r() * .6, ac: r() < .6};
}
function lineWidthAt(s, t){
  // incelip kalınlaşan (yumuşak) gövde, uçlarda kısa sivrilme
  const end = Math.min(1, t / .06, (1 - t) / .06);
  return s.base * (.35 + .65 * (.5 + .5 * Math.sin(t * Math.PI * s.k + s.ph))) * Math.max(0, end);
}
function drawLineItem(s, P){
  const n = s.pts.length - 1, head = easeOut(clamp(s.age / s.draw, 0, 1)) * n;
  const tail = easeOut(clamp((s.age - (s.life - s.draw)) / s.draw, 0, 1)) * n; // sonda geri çekilir
  if (head - tail < 1) return;
  const L2 = [], R2 = [];
  for (let i = Math.floor(tail); i <= Math.ceil(head); i++){
    const a = s.pts[Math.max(0, i - 1)], c = s.pts[Math.min(n, i + 1)], p = s.pts[Math.min(n, i)];
    let tx = c[0] - a[0], ty = c[1] - a[1]; const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
    // uçlar (çizilen baş ve çekilen kuyruk) yuvarlak incelir
    const edge = Math.min(1, (head - i) / 3, (i - tail) / 3), wv = lineWidthAt(s, i / n) * Math.max(.15, edge) / 2;
    L2.push([p[0] - ty * wv, p[1] + tx * wv]); R2.push([p[0] + ty * wv, p[1] - tx * wv]);
  }
  g.fillStyle = s.ac ? P.ac : mixHex(P.bg, P.fg, .45);
  g.beginPath(); g.moveTo(L2[0][0], L2[0][1]);
  for (const p of L2) g.lineTo(p[0], p[1]);
  for (let i = R2.length - 1; i >= 0; i--) g.lineTo(R2[i][0], R2[i][1]);
  g.closePath(); g.fill();
}

/* şekil: kenarlarda süzülen daire, kare, üçgen, artı; pop ile girer, küçülerek çıkar, vuruşta nabız */
function shapeItem(VW, VH, e){
  const r = Math.random, m = Math.min(VW, VH), band = r();
  const x = band < .5 ? VW * (.05 + r() * .9) : (r() < .5 ? VW * (.03 + r() * .12) : VW * (.85 + r() * .12));
  const y = band < .5 ? (r() < .5 ? VH * (.06 + r() * .16) : VH * (.78 + r() * .16)) : VH * (.2 + r() * .6);
  return {x, y, size: m * (.02 + r() * .045) * (.8 + .4 * e), type: Math.floor(r() * 4), rot: r() * 6, vr: (r() - .5) * 1.2,
    vx: (r() - .5) * m * .02, vy: (r() - .5) * m * .02, fill: r() < .55, ac: r() < .6, age: 0, life: 6 + r() * 5};
}
function drawShapeItem(s, P, VW){
  const pin = easeBack(clamp(s.age / .5, 0, 1)), pout = 1 - easeOut(clamp((s.age - s.life + .6) / .6, 0, 1));
  const sz = s.size * pin * pout * (1 + L.beat * .15); if (sz < .5) return;
  const col = s.ac ? P.ac : mixHex(P.bg, P.fg, .4);
  g.save(); g.translate(s.x + s.vx * s.age, s.y + s.vy * s.age); g.rotate(s.rot + s.vr * s.age);
  g.beginPath();
  if (s.type === 0) g.arc(0, 0, sz, 0, 6.2832);
  else if (s.type === 1) g.rect(-sz * .85, -sz * .85, sz * 1.7, sz * 1.7);
  else if (s.type === 2){ for (let k = 0; k < 3; k++){ const a = k * 2.0944 - 1.5708; k ? g.lineTo(Math.cos(a) * sz, Math.sin(a) * sz) : g.moveTo(Math.cos(a) * sz, Math.sin(a) * sz); } g.closePath(); }
  else { const t = sz * .32; g.rect(-sz, -t, sz * 2, t * 2); g.rect(-t, -sz, t * 2, sz * 2); }
  if (s.fill || s.type === 3){ g.fillStyle = col; g.fill('nonzero'); }
  else { g.strokeStyle = col; g.lineWidth = Math.max(2, sz * .18); g.stroke(); }
  g.restore();
}

// ===== src/14-sehir-dunyalar.js =====
/* ---------- 3D mekânlar: şehir, liman, stadyum, otoyol, metro ----------
   Her kurucu (dn…) mekânın geometrisini, yazı yüzeylerini ve hareketlilerini tanımlar; ortak işleyiş 14-sehir.js'te.
   Birimler metre gibidir; +y yukarı. Yüzeylerde r okuma yönü, u yazının yukarısıdır (bakan kameranın sağı ve yukarısı).
   Ton tarifleri W.mat(kD, kL): koyu temada yazı rengine kD, diğerlerinde yazı renginden uzağa kL karışır (bkz. sehUpdate). */
const DN_X = [1, 0, 0], DN_Y = [0, 1, 0], DN_Z = [0, 0, 1], DN_NX = [-1, 0, 0], DN_NZ = [0, 0, -1];
function dnEo(p){ p = clamp(p, 0, 1); return 1 - Math.pow(1 - p, 3); }
function dnSm(p){ p = clamp(p, 0, 1); return p * p * (3 - 2 * p); }
// ızgara dokusu: açık zemin üstünde koyu kutucuklar (pencere) ya da ince derzler (karo); bütün yüzeyler tek dokuyu paylaşır
function dnTex(T3, draw){
  const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d');
  q.fillStyle = '#ffffff'; q.fillRect(0, 0, 256, 256); draw(q);
  const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.colorSpace = T3.NoColorSpace; t.anisotropy = B3.r.capabilities.getMaxAnisotropy(); return t;
}

/* ================= ŞEHİR: dağınık binalar, cadde, yan sokaklar, meydan, trafik, uçak ================= */
function dnSehir(T3, W){
  const R = W.R, TILE = 9, off = W.off, at = W.at;
  const ftex = dnTex(T3, q => { for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++){ q.fillStyle = (r + k) % 5 === 0 ? '#9d9d9d' : '#bcbcbc'; q.fillRect(k * 64 + 14, r * 85.3 + 22, 36, 44); } });
  const mBina = W.mat(.2, .18, {map: ftex}), mCati = W.mat(.24, .26), mYer = W.mat(.1, .34, {roughness: 1}, null, true), mYol = W.mat(.05, .5, {roughness: .85}, null, true),
    mKald = W.mat(.14, .26), mCizgi = W.mat(.05, .5, off(3), ['fg', .3], true), mDirek = W.mat(.3, .55, {roughness: .7}), mYaprak = W.mat(.13, .45, {roughness: 1, flatShading: true}),
    mKoyu = W.mat(.32, .8, {roughness: .6}), mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true), mKepenk = W.mat(.26, .34, Object.assign({side: T3.DoubleSide}, off(2)), null, true),
    mAraba = [W.mat(0, 0, {roughness: .5}, ['fg', .55]), W.mat(.3, .7, {roughness: .5}), W.mat(0, 0, {roughness: .5}, ['ac', .7])];
  // binalar: yüksekler kademelenir, çatılarda su deposu / klima kutusu / anten
  const placed = [];
  const building = (x, z, w, d, h, rot, plain) => {
    const P = at(x, 0, z, rot), put = (m, gm, lx, ly, lz) => W.putM(m, gm, P.clone().multiply(at(lx, ly, lz)));
    put(mBina, W.tbox(w, h, d, TILE), 0, h / 2, 0); placed.push({x, z, r: .5 * Math.hypot(w, d)});
    if (plain) return;
    let top = h, tw = w, td = d;
    if (h > 24){
      for (let t = 0, n = h > 38 ? 2 : 1; t < n; t++){ tw *= .68; td *= .68; const th = h * (.18 + R() * .14); put(mBina, W.tbox(tw, th, td, TILE), 0, top + th / 2, 0); top += th; }
      if (R() < .6) put(mCati, new T3.CylinderGeometry(.07, .1, 7 + R() * 6, 5), 0, top + 4, 0);
    }
    if (h <= 13){ const g = W.cati(mCati, w + .5, d + .5, 2 + R() * 2.2, 0, 0, 0); W.mats.find(q => q.m === mCati).m.userData.L.pop(); put(mCati, g, 0, h, 0); }
    if (h > 13){
      if (R() < .55){ const tx = (R() - .5) * tw * .5, tz = (R() - .5) * td * .5; put(mCati, new T3.CylinderGeometry(.85, .85, 1.7, 10), tx, top + 1.5, tz); put(mCati, W.bx(1.3, .7, 1.3), tx, top + .35, tz); }
      for (let i = 0, n = Math.floor(R() * 3); i < n; i++) put(mCati, W.bx(.9 + R() * 1.3, .6 + R() * .7, .9 + R() * 1.3), (R() - .5) * tw * .7, top + .4, (R() - .5) * td * .7);
    }
  };
  building(27, -46, 28, 32, 30, 0, true);   // duvar afişi + çatı yazısı
  building(62, -40, 14, 16, 34, 0, true);   // reklam panosu
  building(-62, -46, 14, 30, 26, 0, true);  // boyalı duvar (meydana bakar)
  building(22, 8, 18, 22, 20, 0, true);     // kayan yazı (caddeye bakar)
  building(-22, 62, 18, 16, 16, 0, true);   // kepenkli dükkân (caddeye bakar)
  const TOW = [{x: 100, z: -63, w: 13, h: 72}, {x: 104, z: -40, w: 14, h: 90}, {x: 100, z: -17, w: 13, h: 64}];
  for (const t of TOW) building(t.x, t.z, t.w, t.w, t.h, 0, true);
  const CROSS = [-110, -20, 30], nearCross = (z, m) => CROSS.some(c => Math.abs(z - c) < m);
  for (let tries = 0; tries < 2200 && placed.length < 230; tries++){
    const w = 6 + R() * 12, d = 6 + R() * 12; let h = 6 + Math.pow(R(), 1.7) * 48;
    const side = R() < .5 ? -1 : 1, x = side * (13 + Math.pow(R(), 1.3) * 125), z = 110 - R() * 330, r = .5 * Math.hypot(w, d), rr = R();
    const rot = rr < .4 ? 0 : rr < .75 ? (R() - .5) * .7 : Math.PI / 4 + (R() - .5) * .3;
    if (Math.abs(x) - r < 13.6) continue;                                             // cadde
    if (CROSS.some(c => Math.abs(z - c) - r < 8)) continue;                          // yan sokaklar
    if (x < 0 && x > -80 && z > -175 && z < 25) h = Math.min(h, x > -50 ? 5 + R() * 7 : 20); // kamera tarafında alçak çatılar
    if (x < 0 && x + r > -44 && z - r < -24 && z + r > -70) continue;                // meydan
    if (x > 41 && x < 135 && z > -92 && z < 12) h = Math.min(h, 10 + R() * 14);      // pano ve kuleler görünür kalsın
    if (x < -20 && x > -75 && z < -60 && z > -140 && h > 30) h = 30;
    if (placed.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r + .8)) continue;
    building(x, z, w, d, h, rot);
  }
  // zemin, cadde, yan sokaklar, kaldırımlar, meydan, yol çizgileri, yaya geçitleri
  W.flat(mYer, 1000, 1000, 0, 0, 0);
  W.flat(mYol, 20, 600, 0, .02, -80); for (const c of CROSS) W.flat(mYol, 600, 14, 0, .021, c);
  const segs = [[220, 37], [23, -13], [-27, -103], [-117, -380]];
  for (const x of [-11.6, 11.6]) for (const sg of segs) W.box(mKald, 3.2, .3, sg[0] - sg[1], x, .15, (sg[0] + sg[1]) / 2);
  W.flat(mKald, 31, 44, -28.5, .022, -47);
  for (const x of [-5, 0, 5]) for (let z = 215; z > -375; z -= 7.5){ if ((z < -52 && z > -134) || nearCross(z, 9)) continue; W.flat(mCizgi, .22, 3.2, x, .035, z); }
  for (const sg of segs) for (const x of [-9.6, 9.6]) W.flat(mCizgi, .2, sg[0] - sg[1], x, .035, (sg[0] + sg[1]) / 2);
  for (const c of CROSS){
    for (let cx = -290; cx < 290; cx += 7.5) if (Math.abs(cx) > 14) W.flat(mCizgi, 3.2, .22, cx, .036, c);
    for (const zz of [c + 10.2, c - 10.2]){ if (zz < -52 && zz > -134) continue; for (let x = -8.4; x <= 8.5; x += 1.4) W.flat(mCizgi, .7, 3.2, x, .036, zz); }
  }
  // sokak lambaları ve ağaçlar (afişli duvarın ve dükkânın önü boş kalır)
  const tree = (x, z, k) => { const m = at(x, .3, z).scale(new T3.Vector3(k, k, k));
    W.putM(mDirek, new T3.CylinderGeometry(.13, .17, 2.4, 5), m.clone().multiply(at(0, 1.2, 0)));
    W.putM(mYaprak, new T3.IcosahedronGeometry(1.5, 0), m.clone().multiply(at(0, 3.3, 0, R() * 3)).scale(new T3.Vector3(1, 1.15, 1))); };
  for (let lz = 205; lz > -360; lz -= 22) for (const sd of [-1, 1]){
    const z = lz + (sd > 0 ? 11 : 0), clear = z2 => (sd === 1 && z2 < -26 && z2 > -66) || (sd === -1 && z2 > 51 && z2 < 73);
    if (!nearCross(z, 9) && !clear(z))W.M.lamba(W.yap(sd * 10.6, .3, z), 6.8, -sd);
    for (const o of [7, 14]) if (!nearCross(z + o, 9) && !clear(z + o)) tree(sd * 12, z + o, .8 + R() * .4);
  }
  for (const p of [[-42, -28], [-42, -66], [-30, -67], [-18, -67], [-30, -26.5], [-18, -26.5]]) tree(p[0], p[1], .9 + R() * .5);
  // reklam panosu, kayan yazının şeridi, dükkânın içi
  W.box(mKoyu, .5, 10.1, 22.7, 55, 42.2, -40); for (const dz of [-7, 7]) W.box(mKoyu, .4, 4, .4, 55.4, 35.6, -40 + dz);
  { const gm = new T3.PlaneGeometry(22, 9.4); gm.rotateY(-Math.PI / 2); W.put(mKumas, gm, 54.7, 42.2, -40); }
  W.box(mKoyu, .3, 4, 17.6, 12.9, 13, 8);
  W.box(mKoyu, .16, 7.6, 14.6, -12.96, 4.1, 62);
  // afişler ve kepenk
  const bWall = W.banner([12.96, 24.5, -46], DN_Z, DN_Y, 19.5, 18.3, mKumas, mKoyu, 'asagi');
  const bTow = TOW.map((t, i) => W.banner([t.x - t.w / 2 - .04, t.h - 2, t.z], DN_Z, DN_Y, i === 1 ? 10.4 : 8.6, i === 1 ? 36 : 28, mKumas, mKoyu, 'asagi'));
  const bShop = W.banner([-12.78, 7.9, 62], DN_NZ, DN_Y, 14.4, 7.5, mKepenk, mKoyu, 'kepenk');
  // pankart çeken uçak ve otobüs (hareketli)
  const plane = new T3.Group(); plane.position.set(30, 78, -400); W.grp.add(plane);
  W.mesh(mKoyu, [[W.bx(.06, .06, 4), at(0, .3, 17)], [W.bx(.25, 8.2, .25), at(0, 0, 15.1)]], plane); W.M.ucak(W.yap(plane), W.cm('#c8453a')).end();
  { const cg = new T3.PlaneGeometry(30, 7.8); cg.rotateY(-Math.PI / 2); W.mesh(mKumas, [[cg, at(0, 0, 0)]], plane, false); }
  const bus = new T3.Group(); bus.position.set(7.5, 0, 230); W.grp.add(bus);
  W.mesh(mKumas, [[W.bx(2.5, 3, 11), at(0, 1.9, 0)]], bus); W.mesh(mAraba[0], [[W.bx(2.54, .8, 9.6), at(0, 2.75, 0)]], bus, false);
  W.M.otobusEk(W.yap(bus)).end();
  // yan sokaklarda trafik
  mAraba.push(W.cm('#3e6fb0'), W.cm('#e3b23c'), W.cm('#eef0f2', .8));
  const cars = [];
  for (const cz of [-20, 30]) [[-4.7, 1], [-2.3, 1], [2.3, -1], [4.7, -1]].forEach((ln, li) => {
    for (let i = 0; i < 3; i++){
      const m = new T3.Group(), ic = new T3.Group(); ic.rotation.y = ln[1] > 0 ? -Math.PI / 2 : Math.PI / 2; m.add(ic); W.grp.add(m); m.position.z = cz + ln[0];
      (R() < .2 ? W.M.van : W.M.oto)(W.yap(ic), mAraba[Math.floor(R() * mAraba.length)]).end();
      cars.push({m, dir: ln[1], off: i * 175 + R() * 90 + li * 37, v: 9 + R() * 5});
    }
  });
  // yüzeyler
  // doğal renkler, bulutlar, insanlar
  W.renk(mBina, '#c9a783', .75); W.renk(mCati, '#b5553c'); W.renk(mYer, '#8a9a78', .6); W.renk(mYol, '#59606b', .7); W.renk(mKald, '#b9b0a2', .7); W.renk(mDirek, '#6b7480'); W.renk(mYaprak, '#4f9a4a', .9, .25);
  W.renk(mKoyu, '#39424f', .8); W.renk(mKumas, '#2f5f9e'); W.renk(mKepenk, '#4f86a8'); W.renk(mAraba[1], '#c8453a', .9, .3);
  { const mBulut = W.bulutM(); for (const p of [[-150, 95, -250, 1.2], [130, 112, -310, 1.5], [210, 100, 60, 1.3], [-230, 105, 90, 1.4], [0, 125, -430, 1.6], [70, 118, 270, 1.2], [-90, 130, 330, 1.5]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk();
    for (const q of [[-42.4, -30], [-43.2, -31.2], [-20, -25.4], [-16, -68], [-17.3, -67.2], [-43.6, -60]]) W.kisi(H, q[0], .03, q[1], R() * 6);
    for (const q of [[12.4, 30], [12.6, 31.2], [-12.5, -8], [12.5, -90], [-12.4, -120], [-12.7, -121.2], [12.5, 120], [-12.5, 150]]) W.kisi(H, q[0], .3, q[1], R() * 6);
    [[11.2, 84, 11.2, 200, 1.3], [-11.2, 84, -11.2, 200, 1.1], [11.2, -100, 11.2, -72, 1.2], [-11.2, -350, -11.2, -140, 1.4], [11.2, -330, 11.2, -120, 1], [-11.2, -9, -11.2, 20, .9]].forEach((q, i) => W.yaya(H, q[0], .3, q[1], q[2], q[3], q[4], i * 37)); }
  for (const c of [-20, 30]) for (const q of [[-10.4, c + 8.4], [10.4, c - 8.4]]) W.M.trafik(W.yap(q[0], .3, q[1]));                       // trafik ışıkları, banklar, çöp kutuları
  for (const z of [-38, -55]) W.M.bank(W.yap(-43.5, .03, z), 2.6); W.M.bank(W.yap(-24, .03, -68.6, -Math.PI / 2), 2.6); W.M.cop(W.yap(-43.5, .03, -46)); W.M.cop(W.yap(-14.8, .03, -26.2));
  W.yuzey('yol', 'karaoke', [0, .06, -97], DN_Z, DN_X, 56, 11, 2, .3, {a: [[-53, 60, -143], [0, 0, -100]], b: [[-50, 54, -127], [0, 0, -94]], zl: .68}, {toz: mYol});
  W.yuzey('duvar', 'karaoke', [12.86, 15.3, -46], DN_Z, DN_Y, 17.4, 15.6, 4, .3, {a: [[-22, 16, -47.5], [13, 15.5, -46]], b: [[-17, 15, -44], [13, 16, -46]]}, {ban: [bWall]});
  W.yuzey('cati', 'sablon', [21, 30.06, -46], DN_Z, DN_X, 21, 14, 3, 0, {a: [[-5, 60, -45], [24, 30, -46]], b: [[-3, 65, -47], [24, 30, -46]]});
  W.yuzey('pano', 'lamel', [54.6, 42.2, -40], DN_Z, DN_Y, 20, 7.8, 2, 0, {a: [[19, 46, -42.5], [55, 42.2, -40]], b: [[22, 47, -42], [57, 43, -40]]});
  W.yuzey('kule', 'karaoke', [96.86, 70, -40], DN_Z, DN_Y, 9, 33, 8, .3, {a: [[8, 70, -40], [98, 56, -40]], b: [[-2, 78, -40], [98, 53, -40]]}, {ban: bTow});
  W.yuzey('boya', 'boya', [-54.9, 13, -46], DN_NZ, DN_Y, 15, 16, 5, 0, {a: [[-22, 9, -39], [-55, 13, -46]], b: [[-26, 13, -51], [-55, 13, -46]]});
  W.yuzey('kayan', 'kayan', [12.7, 13, 8], DN_Z, DN_Y, 16.6, 3, 1, .32, {a: [[-12.6, 9, 9.5], [13, 12.5, 8]], b: [[-12.6, 10.5, 17], [13, 12.5, 9]]});
  W.yuzey('meydan', 'damga', [-28.5, .08, -47], DN_X, DN_NZ, 24, 30, 6, 0, {a: [[-28.5, 54, -31], [-28.5, 0, -48]], b: [[-28.5, 45, -34], [-28.5, 0, -48]], roll: [-.22, .04]}, {toz: mKald});
  const sUcak = W.yuzey('ucak', 'karaoke', [-.1, 0, 0], DN_Z, DN_Y, 28, 6.2, 2, .35, {a: [[-52, -28, -8], [0, 0, 0]], b: [[-48, -24, -4], [0, 0, 0]]}, {parent: plane, rel: plane});
  W.yuzey('vitrin', 'karaoke', [-12.88, 4.1, 62], DN_NZ, DN_Y, 11, 6.2, 3, .3, {a: [[6, 4, 55], [-13, 4.2, 62]], b: [[5, 4.6, 67], [-13, 4.2, 62]]}, {ban: [bShop]});
  const sBus = W.yuzey('otobus', 'kayan', [-1.27, 1.25, 0], DN_Z, DN_Y, 9.8, 1.5, 1, .32, {a: [[-15.5, 3.2, -3], [-1.3, 1.6, 0]], b: [[-16, 3.6, 3], [-1.3, 1.6, 0]]}, {parent: bus, rel: bus, wp: 6.4});
  W.tick((T, ct, tt) => {
    // uçak satırı başlamadan az önce şehrin üstüne girer; otobüs caddenin kuzeyinden gelir
    const fl = sUcak.cur; plane.position.z = fl ? clamp(-62 + 6 * (T - fl.t0), -400, 400) : -400;
    plane.position.y = 78 + Math.sin(tt * .7) * .5; plane.rotation.z = Math.sin(tt * .9) * .025;
    const bl = sBus.cur; bus.position.z = bl ? clamp(150 - 9 * (T - bl.t0), 45, 230) : 230;
    for (const cr of cars){ const x = ((cr.off + ct * cr.v) % 520) - 260; cr.m.position.x = cr.dir > 0 ? x : -x; }
  });
}

/* ================= LİMAN: konteyner sahası, rıhtım, yanaşan gemi, vinçler, depo ================= */
function dnLiman(T3, W){
  const R = W.R, off = W.off, at = W.at, kt = W.M.konteynerDoku(), KB = W.yap(0, 0, 0); W.sun = [34, 55, 30];
  const mDock = W.mat(.05, .46, {roughness: 1}, null, true), mSu = W.mat(.03, .6, {roughness: .6}, null, true), mK = [W.mat(.2, .3, {map: kt}), W.mat(.3, .16, {map: kt}), W.mat(.14, .42, {map: kt}), W.mat(.24, .24, {map: kt}), W.mat(.18, .36, {map: kt})], mYuk = W.mat(.07, .68, {map: kt}), mGemi = W.mat(.07, .68, {roughness: .6}),
    mKoyu = W.mat(.32, .8, {roughness: .6}), mCizgi = W.mat(.05, .46, off(3), ['fg', .35], true), mDepo = W.mat(.22, .22), mCati = W.mat(.16, .4);
  W.box(mDock, 260, 3, 520, -110, -1.5, 0); W.flat(mSu, 300, 520, 170, -1.2, 0);
  for (let z = -240; z < 240; z += 9) W.flat(mCizgi, .4, 5, 19, .03, z);
  // konteyner yığınları (x = -10 sırasının ortası düz bir duvar: yazı onun üstünde)
  [-10, -13.2, -22, -25.2, -34, -37.2, -46, -49.2].forEach((x, ri) => {
    for (let z = -117; z <= 117; z += 13){
      if (ri > 1 && Math.abs(z) < 30 && x < -40) continue;
      const wall = ri === 0 && Math.abs(z) < 20, n = wall ? 4 : 1 + Math.floor(R() * 4);
      for (let k = 0; k < n; k++) W.M.konteyner(KB, mK[Math.floor(R() * mK.length)], x, 1.3 + k * 2.6, z, !wall && R() < .5);
    }
  });
  // depo (çatısına yazılır) ve iki rıhtım vinci
  W.box(mDepo, 34, 12, 60, -80, 6, 0); W.box(mCati, 35, .5, 61, -80, 12.25, 0);
  for (const zc of [-62, 30]) W.M.vinc(W.yap(0, 0, zc), W.cm('#d98a1f'));
  for (const z of [-20, 0, 20]) W.box(W.cm('#4f7fa6'), .3, 7, 8, -62.9, 3.5, z);                                   // depo kapıları, saçak, üst pencereler
  W.box(W.M.gri(), 3, .3, 56, -61.6, 7.6, 0); for (let z = -24; z <= 24; z += 8) W.box(W.M.cam(), .3, 1.2, 4, -62.9, 10, z);
  for (let z = -230; z <= 230; z += 20) W.M.baba(KB, 19.5, 0, z);                                                   // babalar, forkliftler, aydınlatma direkleri
  for (const q of [[10, -88, .6], [-2, 52, 2], [12, 96, -1]]) W.M.forklift(W.yap(q[0], 0, q[1], q[2]), W.cm('#e07b2a'));
  for (const z of [-140, 140]) W.M.projektor(W.yap(13, 0, z, Math.PI / 2), 24);
  // gemi (borda rıhtıma bakar)
  const ship = new T3.Group(); ship.position.set(33, 0, 75); W.grp.add(ship);
  W.mesh(mGemi, [[W.bx(14, 10, 72), at(0, 3.5, 6)], [W.kama(14, 10, 20, .06, -1, .7), at(0, 3.5, -40)], [W.kama(14, 10, 6, .7, 1, .4), at(0, 3.5, 45)], [new T3.CylinderGeometry(1.5, 1.9, 6, 8), at(0, 19.5, 38)], [W.bx(15.4, .5, 13), at(0, 16.9, 36)]], ship);
  { const g = W.M, SB = W.yap(ship);                                                                                  // köprü üstü, su hattı, güverte, baca şeridi, direk, filikalar
    SB.g(g.ak(), W.yamuk(12, 8, 12, .9, .86), 0, 12.5, 36).b(g.cam(), 11.5, 1.2, 11, 0, 14.6, 36, 0, 0).b(g.kir(), 14.08, 1.5, 72, 0, -.7, 6, 0, 0).b(g.gri(), 13.4, .3, 70, 0, 8.55, 5, 0, 0);
    SB.c(g.kir(), 1.72, 1.82, 1.3, 8, 0, 20.6, 38).b(g.gri(), .2, 7, .2, 0, 21, 31, 0, 0).b(g.gri(), 3, .12, .12, 0, 23, 31, 0, 0);
    for (const sx of [-1, 1]) SB.b(W.cm('#e07b2a'), 1.2, .9, 3.4, sx * 5.9, 10.2, 27).b(g.ak(), .12, 1, .12, sx * 6.7, 9.2, -20, 0, 0);
    SB.end(); }
  { const ps = [[], [], []]; for (let sz = -40; sz < 26; sz += 13) for (let sx = -4; sx <= 4; sx += 2.8) for (let k = 0, n = 1 + Math.floor(R() * 2); k < n; k++) ps[Math.floor(R() * 3)].push([sehBox(T3, 2.44, 2.6, 12, 2.6, 0), at(sx, 9.8 + k * 2.6, sz)]);
    ps.forEach((p, i) => { if (p.length) W.mesh(mK[i], p, ship); }); }
  // vincin taşıdığı konteyner: araba + halatlar + konteyner
  const load = new T3.Group(); load.position.set(33, 24, 30); W.grp.add(load);
  W.mesh(mYuk, [[sehBox(T3, 2.6, 2.6, 12, 2.6, 0), at(0, 0, 0)]], load);
  const trolley = W.mesh(mKoyu, [[W.bx(4, 1.2, 4), at(0, 0, 0)]]); trolley.position.set(33, 29.6, 30);
  const cab = [[-1, -5], [1, -5], [-1, 5], [1, 5]].map(p => { const c = W.mesh(mKoyu, [[W.bx(.08, 1, .08), at(0, 0, 0)]], null, false); c.userData.o = p; return c; });
  W.renk(mDock, '#9c968c', .7); W.renk(mSu, '#2f7fb5', .9, .2); W.renk(mK[0], '#c8553a'); W.renk(mK[1], '#2f8f86'); W.renk(mK[2], '#d9a441'); W.renk(mK[3], '#3e6fb0'); W.renk(mK[4], '#c9c7bd'); W.renk(mGemi, '#27456b'); W.renk(mYuk, '#35609a'); W.renk(mKoyu, '#39424f', .8); W.renk(mDepo, '#b7a58c', .7); W.renk(mCati, '#8a5a48');
  { const mBulut = W.bulutM(); for (const p of [[190, 90, -220, 1.4], [260, 105, 40, 1.6], [170, 96, 250, 1.3], [-200, 110, -160, 1.4], [-180, 100, 200, 1.5], [40, 125, -380, 1.5]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk();
    for (const q of [[14, -60], [15.1, -61], [3, -72], [12, 62], [13.2, 63], [2, 76], [-3, -92], [-4.2, -93], [16, 110]]) W.kisi(H, q[0], 0, q[1], R() * 6);
    [[15.5, -220, 15.5, -48, 1.2], [15.5, 50, 15.5, 220, 1.1], [-5, 60, -5, 200, 1.3]].forEach((q, i) => W.yaya(H, q[0], 0, q[1], q[2], q[3], q[4], i * 41)); }
  W.yuzey('zemin', 'karaoke', [6, .06, 0], DN_Z, DN_X, 38, 9, 2, .3, {a: [[-30, 48, -30], [6, 0, 0]], b: [[-24, 38, -12], [5, 0, 4]], zl: .8}, {wp: 25, toz: mDock});
  W.yuzey('konteyner', 'sablon', [-8.64, 5.2, 0], DN_NZ, DN_Y, 30, 9, 3, 0, {a: [[18, 7, -20], [-8.7, 5.6, -3]], b: [[17, 8, 12], [-8.7, 5.6, 2]]}, {wp: 17});
  const sGemi = W.yuzey('gemi', 'karaoke', [-7.06, 3.6, -8], DN_Z, DN_Y, 30, 4.8, 2, .3, {a: [[-4, 6, 14], [26, 4, -2]], b: [[-7, 9, -9], [26, 4.5, -9]]}, {parent: ship, wp: 19});
  const sVinc = W.yuzey('vinc', 'karaoke', [1.34, 0, 0], DN_NZ, DN_Y, 10.6, 2.1, 2, .3, {a: [[20, -3, -12], [0, 0, 0]], b: [[19, 3.5, -14], [0, .5, 0]], zl: .6}, {parent: load, rel: load});
  W.yuzey('depo', 'boya', [-79, 12.56, 0], DN_NZ, DN_NX, 46, 24, 3, 0, {a: [[-40, 52, -6], [-78, 12, 0]], b: [[-44, 46, 6], [-78, 12, 0]]}, {wp: 26});
  W.tick(T => {
    // gemi satırından önce yanaşır, bitince açılır; vinç konteyneri satırdan önce rıhtımın üstüne getirir, satır boyunca indirir
    const g1 = sGemi.cur; ship.position.z = !g1 ? 75 : T < g1.t0 ? 75 * (1 - dnEo((T - (g1.t0 - 3.4)) / 3.2)) : T > g1.t1 + 1.2 ? -90 * Math.pow(clamp((T - g1.t1 - 1.2) / 4, 0, 1), 2) : 0;
    const v1 = sVinc.cur; load.position.x = v1 ? lerp(33, -4, dnSm((T - (v1.t0 - 3)) / 2.8)) : 33;
    load.position.y = v1 ? lerp(24, 1.32, dnSm((T - v1.t0) / Math.max(1.5, v1.t1 - v1.t0))) : 24;
    trolley.position.x = load.position.x;
    for (const c of cab){ const len = 29 - (load.position.y + 1.3); c.scale.y = len; c.position.set(load.position.x + c.userData.o[0], 29 - len / 2, 30 + c.userData.o[1]); }
  });
}

/* ================= STADYUM: saha, tribünler, skor tabelası, dev ekran, saha kenarı panoları, tribün pankartı ================= */
function dnStadyum(T3, W){
  const off = W.off;
  const mDis = W.mat(.08, .5, {roughness: 1}, null, true), mCim = W.mat(.06, .42, {roughness: 1}, null, true), mCim2 = W.mat(.09, .34, Object.assign({roughness: 1}, off(1)), null, true),
    mCizgi = W.mat(.06, .42, off(3), ['fg', .7], true), mT1 = W.mat(.2, .4), mT2 = W.mat(.24, .48), mKoyu = W.mat(.32, .8, {roughness: .6}), mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true);
  W.flat(mDis, 900, 900, 0, -.02, 0); W.flat(mCim, 76, 113, 0, .01, 0);
  for (let i = 0; i < 14; i += 2) W.flat(mCim2, 68, 7.5, 0, .02, -48.75 + i * 7.5);
  const ln = (w, l, x, z) => W.flat(mCizgi, w, l, x, .03, z);
  ln(68, .3, 0, -52.5); ln(68, .3, 0, 52.5); ln(.3, 105, -34, 0); ln(.3, 105, 34, 0); ln(68, .3, 0, 0);
  for (const s of [-1, 1]){ ln(40, .3, 0, s * 36); ln(.3, 16.5, -20, s * 44.25); ln(.3, 16.5, 20, s * 44.25); ln(18, .3, 0, s * 47); ln(.3, 5.5, -9, s * 49.75); ln(.3, 5.5, 9, s * 49.75);
    W.M.kale(W.yap(0, 0, s * 52.6, s > 0 ? 0 : Math.PI)); }
  { const rg = new T3.RingGeometry(9, 9.3, 56); rg.rotateX(-Math.PI / 2); W.put(mCizgi, rg, 0, .03, 0); }
  for (let t = 0; t < 8; t++){ const h = 1.2 * (t + 1), m = t % 2 ? mT1 : mT2;
    W.box(m, 2, h, 96, 39 + 2 * t, h / 2, 0); W.box(m, 2, h, 96, -39 - 2 * t, h / 2, 0); W.box(m, 76, h, 2, 0, h / 2, 57.5 + 2 * t); W.box(m, 76, h, 2, 0, h / 2, -57.5 - 2 * t); }
  for (const p of [[-58, -76], [58, -76], [-58, 76], [58, 76]]) W.M.projektor(W.yap(p[0], 0, p[1], Math.atan2(p[0], p[1])), 34);
  for (const s of [-1, 1]){ W.box(mDis, 1.4, 12, 104, s * 55.6, 6, 0); W.box(mDis, 112.6, 12, 1.4, 0, 6, s * 74.2); }                              // dış duvar
  { const g = W.M, PB = W.yap(0, 0, 0), RK = [g.kir(), W.cm('#3e6fb0'), g.sari(), g.yesil(), g.ak()];
    for (const s of [-1, 1]){ for (let x = -30, k = 0; x <= 30; x += 10, k++) PB.b(RK[k % 5], 9.6, 1, .25, x, .5, s * 55.4, 0, 0);                  // kale arkası reklam panoları, köşe bayrakları, top
      for (const sx of [-1, 1]) PB.c(g.ak(), .03, .03, 1.5, 5, sx * 34, .75, s * 52.5).g(g.sari(), g.ucgen([[[sx * 34, 1.5, s * 52.5], [sx * 34, 1.1, s * 52.5], [sx * 34 + .5, 1.3, s * 52.5]]])); }
    PB.g(g.ak(), new T3.IcosahedronGeometry(.24, 1), 21, .26, 14); }
  for (const s of [-1, 1]){ W.box(mKoyu, 34, 11, 1, 0, 28, s * 77); W.box(mKoyu, 1, 23, 1, -12, 11.5, s * 77.4); W.box(mKoyu, 1, 23, 1, 12, 11.5, s * 77.4); }  // skor tabelası (kuzey), dev ekran (güney)
  W.box(mKoyu, .3, 1.5, 62, -36.7, .85, 0);                                                                                                         // saha kenarı ışıklı panoları
  const bTifo = W.banner([37.85, 1.71, 0], DN_Z, [-2, -1.2, 0], 54, 17, mKumas, null, 'yukari');
  W.renk(mDis, '#8f8b84', .6); W.renk(mCim, '#3f9a4c'); W.renk(mCim2, '#55ad58'); W.renk(mT1, '#3a67a8', .75); W.renk(mT2, '#c9c9c2', .6); W.renk(mKoyu, '#39424f', .8); W.renk(mKumas, '#c23b33');
  { const mBulut = W.bulutM(); for (const p of [[-190, 100, -230, 1.4], [170, 112, -260, 1.5], [230, 100, 90, 1.3], [-240, 108, 120, 1.5], [20, 125, 330, 1.6]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk(), R = W.R;   // tribünlerde seyirci (pankartın açıldığı doğu tribününün ortası boş), sahada oyuncular
    for (let t = 0; t < 8; t++){ const y = 1.2 * (t + 1);
      for (let z = -47; z <= 47; z += 1.05) for (const sd of [-1, 1]){ if ((sd > 0 && Math.abs(z) < 29.5) || R() > .72) continue; W.otur(H, sd * (39 + 2 * t + (R() - .5) * .5), y, z); }
      for (let x = -37; x <= 37; x += 1.05) for (const sd of [-1, 1]) if (R() < .72) W.otur(H, x, y, sd * (57.5 + 2 * t + (R() - .5) * .5)); }
    for (const q of [[0, 50.5], [0, -50.5], [-12, 30], [9, 26], [22, 17], [-25, 20], [-10, -28], [14, -33], [26, -18], [-24, -16], [3, 38], [-4, -40]]) W.kisi(H, q[0], .02, q[1], R() * 6, 1.05); }
  W.yuzey('saha', 'karaoke', [0, .15, 0], DN_X, DN_NZ, 46, 20, 2, .3, {a: [[0, 70, 92], [0, 0, 10]], b: [[0, 50, 64], [0, 0, 2]], zl: .6}, {toz: mCim});
  W.yuzey('skor', 'yanson', [0, 28, -76.44], DN_X, DN_Y, 30, 9, 2, 0, {a: [[0, 30, 22], [0, 27, -76]], b: [[2, 29, -20], [0, 28, -76]]});
  W.yuzey('tifo', 'karaoke', [45.08, 6.17, 0], DN_Z, [2, 1.2, 0], 46, 15, 2, .3, {a: [[-14, 34, -10], [46, 6, 0]], b: [[-26, 42, 8], [46, 6, 2]], zl: .75}, {ban: [bTifo], wp: 40});
  W.yuzey('reklam', 'kayan', [-36.5, .85, 0], DN_NZ, DN_Y, 17, 1.1, 1, .32, {a: [[-22, 2.2, -6], [-36.5, .9, 0]], b: [[-21, 2.6, 6], [-36.5, .9, 0]]}, {wp: 9});
  W.yuzey('ekran', 'lamel', [0, 28, 76.44], DN_NX, DN_Y, 30, 9, 2, 0, {a: [[0, 30, -22], [0, 27, 76]], b: [[-2, 29, 20], [0, 28, 76]]});
}

/* ================= OTOYOL: altı şerit, yön tabelası, yanında gidilen tır, yol yazısı, üst geçit afişi, yol kenarı panosu ================= */
function dnOtoyol(T3, W){
  const R = W.R, off = W.off, at = W.at;
  const mLevha = W.renk(W.mat(.07, .68), '#2f7d4f');
  const mYer = W.mat(.1, .2, {roughness: 1}, null, true), mYol = W.mat(.05, .5, {roughness: .85}, null, true), mCizgi = W.mat(.05, .5, off(3), ['fg', .5], true),
    mKaya = [W.mat(.2, .3, W.lp(), null, true), W.mat(.26, .42, W.lp(), null, true)], mKoyu = W.mat(.32, .8, {roughness: .6}), mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true),
    mDorse = W.mat(.07, .68), mAraba = [W.mat(0, 0, {roughness: .5}, ['fg', .55]), W.mat(.3, .7, {roughness: .5}), W.mat(0, 0, {roughness: .5}, ['ac', .7])];
  W.flat(mYer, 1200, 1200, 0, -.02, -190); W.flat(mYol, 24, 700, 0, .01, -190);
  for (const x of [-11.6, 11.6]){ W.flat(mCizgi, .25, 700, x, .03, -190); W.box(W.M.gri(), .1, .34, 700, x * 1.14, .72, -190); for (let z = 158; z > -538; z -= 4) W.box(W.M.gri(), .12, .75, .12, x * 1.14 + Math.sign(x) * .1, .37, z); }
  for (const x of [-8, -4, 0, 4, 8]) for (let z = 150; z > -530; z -= 9){ if (z < -190 && z > -212) continue; W.flat(mCizgi, .22, 4, x, .03, z); }
  for (let pz = 140; pz > -530; pz -= 24) for (const x of [-16, 16]){ if (x > 0 && pz < -100 && pz > -140) continue; W.M.lamba(W.yap(x, 0, pz), 8.6, x > 0 ? -1 : 1); }
  for (let i = 0; i < 90; i++){ const w = 10 + R() * 34, d = 10 + R() * 34, h = 5 + Math.pow(R(), 2) * 42, sd = R() < .5 ? -1 : 1;
    W.tepe(mKaya[i % 2], sd * (40 + w * .7 + R() * 170), -.6, 160 - R() * 720, w * .8, h * .75); }
  for (const x of [-13.6, 13.6]) W.box(mKoyu, .7, 13, .7, x, 6.5, -40);                    // yön tabelası (portal)
  W.M.kiris(W.yap(0, 13, -40), 27.9); W.box(mLevha, 20, 5.4, .4, 0, 9.8, -39.7);
  for (const dy of [-2.6, 2.6]) W.box(W.M.ak(), 19.6, .12, .06, 0, 9.8 + dy, -39.49); for (const dx of [-9.8, 9.8]) W.box(W.M.ak(), .12, 5.3, .06, dx, 9.8, -39.49);
  W.box(mKoyu, 70, 1.4, 9, 0, 12.7, -300); for (const x of [-14, 14, -30, 30]) W.box(mKoyu, 1.4, 12, 1.4, x, 6, -300);   // üst geçit
  for (const z of [-304.3, -295.7]){ W.box(W.M.gri(), 70, .08, .08, 0, 14.5, z); for (let x = -35; x <= 35; x += 2.5) W.box(W.M.gri(), .08, 1.1, .08, x, 13.95, z); }
  W.box(mKoyu, 16.6, 7, .4, 22, 9, -120.2); for (const dx of [-5, 5]) W.box(mKoyu, .5, 5.6, .5, 22 + dx, 2.8, -120.4);    // yol kenarı panosu
  W.box(W.M.gri(), 16.6, .1, .9, 22, 5.4, -119.7); for (const dx of [-5, 0, 5]){ W.box(mKoyu, .08, .08, 1.3, 22 + dx, 12.7, -119.5); W.box(W.M.isik(), .6, .12, .3, 22 + dx, 12.62, -118.9); }
  const bGecit = W.banner([0, 11.9, -295.4], DN_X, DN_Y, 20, 6.2, mKumas, mKoyu, 'asagi');
  const truck = new T3.Group(); truck.position.set(-10, 0, -480); W.grp.add(truck);
  W.mesh(mDorse, [[W.bx(2.6, 3.5, 13), at(0, 2.65, 2)]], truck); W.M.tirEk(W.yap(truck), mAraba[1]).end();
  const cars = []; mAraba.push(W.cm('#c8453a'), W.cm('#e3b23c'), W.cm('#eef0f2', .8));
  [[-6, 40, 22], [-2, -90, 19], [2, -230, 24], [-6, -340, 20], [2, 100, 26], [-2, -430, 23]].forEach((c, i) => {
    const m = new T3.Group(); W.grp.add(m); (i === 3 ? W.M.van : W.M.oto)(W.yap(m), mAraba[i % mAraba.length]).end(); m.position.x = c[0]; cars.push({m, z0: c[1], v: c[2]}); });
  W.renk(mYer, '#b9a26e', .7); W.renk(mYol, '#59606b', .7); W.renk(mKaya[0], '#7f9a5a', .8); W.renk(mKaya[1], '#9a8a5c', .8); W.renk(mKoyu, '#39424f', .8); W.renk(mKumas, '#2f7d4f'); W.renk(mDorse, '#c8553a'); W.renk(mAraba[1], '#3e6fb0', .9, .3);
  { const mBulut = W.bulutM(); for (const p of [[-180, 95, -330, 1.4], [160, 110, -420, 1.6], [220, 100, -120, 1.3], [-230, 108, -60, 1.5], [10, 125, -560, 1.7], [-120, 115, 120, 1.3]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const mGovde = W.renk(W.mat(.3, .6, W.lp()), '#7a5a3c'), mYap = W.renk(W.mat(.13, .45, W.lp()), '#4f9a4a', .9, .25), H = W.halk();
    for (let z = 130; z > -520; z -= 17) for (const sd of [-1, 1]){ if (R() < .35 || (sd > 0 && z < -84 && z > -146)) continue; W.agac(mGovde, mYap, sd * (22 + R() * 9), 0, z + R() * 8, .8 + R() * .7); }
    for (let i = 0; i < 26; i++) W.kaya(mKaya[1], (R() < .5 ? -1 : 1) * (19 + R() * 14), 0, 140 - R() * 660, .5 + R() * 1.2);
    for (const x of [-21, -19.6, -6, 8.5, 9.8, 24]) W.kisi(H, x, 13.4, -299 - R() * 2.4, R() * 6); }   // üst geçitte yürüyenler
  for (const q of [[14.8, 60], [-14.8, -160], [14.8, -380], [-14.8, -470]]){ const g = W.M; W.yap(q[0], 0, q[1]).c(g.gri(), .05, .05, 2.6, 5, 0, 1.3, 0).c(g.kir(), .56, .56, .05, 12, 0, 2.9, 0, 'z').c(g.ak(), .42, .42, .07, 12, 0, 2.9, 0, 'z'); }   // hız levhaları
  W.yuzey('tabela', 'yanson', [0, 9.8, -39.46], DN_X, DN_Y, 18, 4.6, 2, 0, {a: [[6, 3, 30], [0, 9, -40]], b: [[6, 3.4, -8], [0, 10.5, -40]]});
  const sTir = W.yuzey('tir', 'karaoke', [1.34, 2.65, 2], DN_NZ, DN_Y, 11.6, 2.8, 2, .3, {a: [[19, 3.2, 4], [1.3, 2.6, 0]], b: [[18, 4.5, -4], [1.3, 2.8, -1]]}, {parent: truck, rel: truck, wp: 9});
  W.yuzey('asfalt', 'karaoke', [2.5, .06, -201], DN_X, DN_NZ, 18, 9, 2, .3, {a: [[4, 30, -172], [0, 0, -200]], b: [[0, 54, -186], [0, 0, -206]], zl: .5}, {toz: mYol});
  W.yuzey('gecit', 'karaoke', [0, 8.8, -295.34], DN_X, DN_Y, 18, 5.2, 2, .3, {a: [[4, 5, -250], [0, 8.6, -296]], b: [[3, 6, -262], [0, 8.6, -296]]}, {ban: [bGecit], wp: 14});
  W.yuzey('pano', 'lamel', [22, 9, -119.94], DN_X, DN_Y, 14.6, 5.8, 2, 0, {a: [[8, 4, -92], [22, 9, -120]], b: [[9, 4.5, -104], [22, 9, -120]]});
  W.tick((T, ct) => {
    // tır satırı boyunca sabit hızla gider (kamera yanında); öbür araçlar yolu baştan sona dolaşır
    const t1 = sTir.cur; truck.position.z = t1 ? clamp(-60 - 16 * (T - t1.t0), -480, 60) : -480;
    for (const c of cars){ const z = (((c.z0 - ct * c.v) % 680) - 680) % 680 + 150; c.m.position.z = z; c.m.visible = !t1 || Math.abs(z - truck.position.z) > 34; } // tırın yanında kameranın önü açık kalır
  });
}

/* ================= METRO: peron, karşı duvar, asılı sefer panosu, gelen tren, peron zemini, ışıklı şerit ================= */
function dnMetro(T3, W){
  const off = W.off, at = W.at; W.sun = [-4, 40, 6]; W.fogD = .011; W.lift = 0; W.shadow = 40; W.gok = false;
  const karo = dnTex(T3, q => { q.strokeStyle = '#c4c4c4'; q.lineWidth = 6; q.strokeRect(0, 0, 256, 256); });
  const mPeron = W.mat(.06, .44, {map: karo, roughness: .8}), mRay = W.mat(.05, .52, {roughness: 1}, null, true), mDuvar = W.mat(.18, .12, {map: karo}), mTavan = W.mat(.22, .3, {}, null, true),
    mKoyu = W.mat(.32, .8, {roughness: .6}), mTunel = W.mat(.04, .62, {}, null, true), mIsik = W.mat(0, 0, {}, ['fg', .9], true), mSari = W.mat(.12, .22, off(3), ['ac', .8], true),
    mTren = W.mat(.07, .68, {roughness: .5}), mCam = W.mat(0, 0, {roughness: .3}, ['fg', .5]), mSerit = W.mat(0, 0, {}, ['ac', .75]);
  W.put(mPeron, W.tbox(10, 1.2, 160, 1.25), 5, -.6, 0);
  W.flat(mRay, 6.4, 560, 13.2, -1.2, 0); for (const x of [12.3, 13.7]) W.box(mKoyu, .12, .14, 560, x, -1.12, 0);
  W.put(mDuvar, W.tbox(.4, 7.9, 160, 1.25), 16.6, 2.75, 0); W.put(mDuvar, W.tbox(.4, 6.7, 160, 1.25), -.2, 3.35, 0);
  W.box(mTavan, 17.2, .4, 160, 8.2, 6.9, 0);
  for (const s of [-1, 1]){                                                                    // tünel: peronun iki ucundan öteye kapalı tüp
    W.box(mTunel, 10.2, 6.9, .4, 5, 3.45, s * 80.2); W.box(mTunel, .4, 6, 200, 9.9, 1.8, s * 180); W.box(mTunel, .4, 6, 200, 16.6, 1.8, s * 180); W.box(mTunel, 7, .4, 200, 13.2, 4.9, s * 180);
  }
  for (let z = -75; z <= 75; z += 10){ W.box(mIsik, .5, .08, 6, 5, 6.66, z); if (Math.abs(z + 55) > 9) W.box(mKoyu, .3, 6.7, .5, .18, 3.35, z + 5); }
  W.flat(mSari, .5, 160, 9.3, .02, 0);
  for (const z of [-66, -18, 44, 62]) W.M.bank(W.yap(.75, 0, z), 3.2);                                                        // banklar, otomatlar, çöp kutuları, duvar amblemleri
  W.M.otomat(W.yap(.55, 0, -72), '#c23b33'); W.M.otomat(W.yap(.55, 0, 54), '#3e6fb0'); for (const z of [-60, 38, 70]) W.M.cop(W.yap(.6, 0, z));
  for (const z of [-62, -32, 32, 62]){ const g = W.M; W.yap(16.38, 4.9, z).c(g.kir(), .75, .75, .06, 14, 0, 0, 0, 'x').b(g.ak(), .1, .32, 1.9, -.02, 0, 0, 0, 0); }
  W.box(mKoyu, 6, 1.8, .25, 5, 4.6, 20.14); for (const dx of [-2.4, 2.4]) W.box(mKoyu, .08, 1.4, .08, 5 + dx, 6.1, 20.14);        // asılı sefer panosu
  W.box(mKoyu, .2, 1.4, 12.8, .1, 4.2, -50);                                                                                         // ışıklı şerit
  // tren: üç vagon; yazı orta vagonun pencere altı bandında
  const train = new T3.Group(); train.position.set(13.2, 0, -260); W.grp.add(train);
  { const body = [], cam = [], ser = [];
    for (const dz of [-19.4, 0, 19.4]){ body.push([W.bx(2.9, 3.9, 18.6), at(0, 1.05, dz)]); cam.push([W.bx(2.94, .85, 16), at(0, 2, dz)]); ser.push([W.bx(2.93, .12, 18.6), at(0, 1.38, dz)]); }
    for (const dz of [-19.4, 0, 19.4]) body.push([W.yamuk(2.9, .45, 18.6, .7, .98), at(0, 3.2, dz)]);
    for (const sg of [-1, 1]){ body.push([W.kama(2.9, 3.9, 2.6, .55, sg, .35), at(0, 1.05, sg * 30)]); cam.push([W.bx(1.9, 1, .1), at(0, 2.05, sg * 30.9)]); }
    W.mesh(mTren, body, train); W.mesh(mCam, cam, train, false); W.mesh(mSerit, ser, train, false);
    const TB = W.yap(train); for (const dz of [-19.4, 0, 19.4]) for (const sx of [-1, 1]) for (const k of [-5.6, 5.6]) W.M.kapi(TB, sx * 1.475, .9, dz + k, 2.5);     // kapılar, farlar
    for (const sg of [-1, 1]) for (const sx of [-1, 1]) TB.b(W.M.isik(), .34, .2, .06, sx * .5, .1, sg * 31.32, 0, 0);
    TB.end(false); }
  W.renk(mPeron, '#b5aea3', .6); W.renk(mRay, '#5a5048'); W.renk(mDuvar, '#d9cdb4', .6); W.renk(mTavan, '#8a8f96', .6); W.renk(mKoyu, '#39424f', .8); W.renk(mTunel, '#2e3238', .6); W.renk(mTren, '#c23b33');
  { const H = W.halk(), R = W.R;
    for (const q of [[2.2, 44], [2.4, 62.6], [6.5, 30], [7.3, 31], [4, 52], [8.2, 68], [3, 72], [2.2, -66], [6.8, -70], [7.6, -62], [4.4, -74]]) W.kisi(H, q[0], 0, q[1], R() * 6);
    W.yaya(H, 7.6, 0, 26, 7.6, 76, 1.1, 5); W.yaya(H, 3.4, 0, 74, 3.4, 28, .9, 60); }
  W.yuzey('karo', 'boya', [16.38, 3.1, 0], DN_Z, DN_Y, 14, 4.2, 3, 0, {a: [[2, 2.2, -6], [16, 3, 0]], b: [[2.5, 2.6, 4], [16, 3, 0]], zl: 1.2}, {wp: 8.4});
  W.yuzey('sefer', 'lamel', [5, 4.6, 20], DN_NX, DN_Y, 5.5, 1.45, 2, 0, {a: [[5, 2, 5], [5, 4.5, 20]], b: [[5, 2.2, 9], [5, 4.5, 20]]});
  const sTren = W.yuzey('tren', 'kayan', [-1.47, .5, 0], DN_Z, DN_Y, 9, 1.2, 1, .3, {a: [[3, 1.8, -5], [11.6, .7, 0]], b: [[3.5, 2, 5], [11.6, .7, 0]], zl: 1.15}, {parent: train, wp: 6.4});
  W.yuzey('peron', 'damga', [5.5, .04, -30], DN_NX, DN_Z, 7, 5, 4, 0, {a: [[5.5, 5.6, -33.5], [5.5, 0, -30]], b: [[5.5, 5.2, -32], [5.5, 0, -29.5]], roll: [.15, -.05], zl: 1.5}, {wp: 3.3, toz: mPeron});
  W.yuzey('serit', 'kayan', [.22, 4.2, -50], DN_NZ, DN_Y, 8, 1.05, 1, .32, {a: [[8, 2.2, -46], [0, 4.2, -50]], b: [[8.5, 2.4, -54], [0, 4.2, -50]]}, {wp: 6});
  W.tick(T => {
    // tren satırından önce tünelden gelip durur, satır bitince öbür tünele girer
    const c = sTren.cur; train.position.z = !c ? -260 : T < c.t0 ? -260 * (1 - dnEo((T - (c.t0 - 3.6)) / 3.4)) : T > c.t1 + 1 ? 260 * Math.pow(clamp((T - c.t1 - 1) / 3.6, 0, 1), 2) : 0;
  });
}

// ===== src/14-sehir-dunyalar2.js =====
/* ---------- 3D mekânlar (2): sahil, çarşı, gar, konser sahnesi ----------
   Kurallar 14-sehir-dunyalar.js ile aynı: birimler metre gibi, +y yukarı; yüzeyde r okuma yönü (bakan kameranın sağı), u yazının yukarısı. */

/* ================= SAHİL: kum, deniz, iskele ve deniz feneri, dalgakıran duvarı, büfe tabelası, yelkenli ================= */
function dnSahil(T3, W){
  const R = W.R, off = W.off, at = W.at; W.sun = [44, 52, -26];
  const mKum = W.mat(.07, .34, {roughness: 1}, null, true), mSu = W.mat(.03, .62, {roughness: .5}, null, true), mKopuk = W.mat(.05, .2, off(2), ['fg', .45], true),
    mTahta = W.mat(.2, .5), mKoyu = W.mat(.32, .8, {roughness: .6}), mDuvar = W.mat(.16, .26), mKat = W.mat(.1, .42, {roughness: 1}), mEv = [W.mat(.2, .16), W.mat(.26, .3)],
    mSems = [W.mat(.1, .62), W.mat(0, 0, {}, ['ac', .6]), W.mat(.26, .12)], mHavlu = W.mat(.06, .56, off(1), null, true),
    mYelken = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true), mFener = W.mat(.08, .7), mSerit = W.mat(0, 0, {}, ['ac', .7]);
  const mCatiS = W.renk(W.mat(.26, .4, W.lp()), '#b5553c');
  // kum batıda, deniz doğuda: kıyı x = 26
  W.flat(mKum, 600, 800, -274, 0, 0); W.flat(mSu, 800, 800, 426, -.7, 0);
  W.box(mKum, 8, .8, 800, 26, -.42, 0);                                              // kıyının eğimi: kumun kenarı suya iner
  for (let i = 0; i < 520; i++){ const x = 30 + Math.pow(R(), 1.6) * 260, z = (R() - .5) * 560; W.box(mKopuk, .22 + R() * .2, .02, 2.5 + R() * 6, x, -.67, z, (R() - .5) * .5); }   // dalga çizgileri: kıyıya yakın sık, açıkta seyrek
  // iskele: kazıklar, döşeme, korkuluk; ucunda deniz feneri
  W.box(mTahta, 66, .5, 7, 49, 1.3, 0);
  for (let x = 20; x <= 80; x += 6){ for (const z of [-3.2, 3.2]) W.box(mKoyu, .5, 4.4, .5, x, -.2, z); W.box(mKoyu, .16, .16, 7, x, 1.56, 0); }
  for (const z of [-3.4, 3.4]){ W.box(mKoyu, 66, .12, .12, 49, 2.6, z); for (let x = 17; x <= 82; x += 3) W.box(mKoyu, .1, 1.1, .1, x, 2.1, z); }
  W.put(mDuvar, new T3.CylinderGeometry(7.5, 8.5, 3.6, 20), 90, .6, 0);
  W.put(mFener, new T3.CylinderGeometry(2.1, 3.3, 22, 18), 90, 13.4, 0); W.put(mSerit, new T3.CylinderGeometry(2.72, 2.95, 3, 18), 90, 12.4, 0);
  W.put(mKoyu, new T3.CylinderGeometry(3.3, 3.3, .5, 18), 90, 24.6, 0); W.put(mFener, new T3.CylinderGeometry(1.7, 1.7, 3, 14), 90, 26.4, 0); W.put(mKoyu, new T3.ConeGeometry(2.3, 2.4, 14), 90, 29.1, 0);
  // dalgakıran duvarı (yazı yüzü kuma bakar), üstünde yürüyüş yolu ve alçak evler
  W.box(mDuvar, 3, 5, 520, -42, 2.5, 0); W.box(mKat, 120, 5, 520, -103.5, 2.5, 0); W.box(mKoyu, .14, .14, 520, -40.8, 6.1, 0);
  for (let z = -256; z < 256; z += 4) W.box(mKoyu, .12, 1.1, .12, -40.8, 5.55, z);
  for (let z = -250; z < 250;){ const w = 10 + R() * 10, h = 6 + R() * 9, d = 12 + R() * 8; { const ex = -58 - d / 2 - R() * 4; W.box(mEv[R() < .5 ? 0 : 1], d, h, w, ex, 5 + h / 2, z + w / 2); { const n = Math.max(1, Math.floor(w / 4.2)); for (let k = 0; k < n; k++) for (let f = 0; f * 3.2 + 3.4 < h; f++) W.box(mKoyu, .14, 1.5, 1.3, ex + d / 2 + .02, 8.6 + f * 3.2, z + w / 2 + (k - (n - 1) / 2) * 3.6); W.box(mTahta, .14, 2.3, 1.3, ex + d / 2 + .02, 6.15, z + w / 2); } W.cati(mCatiS, d + .8, w + .8, 2.4 + R() * 2, ex, 5 + h, z + w / 2); W.box(mDuvar, .9, 2.2, .9, ex + (R() - .5) * d * .3, 5 + h + 1.1, z + w / 2 + (R() - .5) * w * .3); } z += w + 1.5 + R() * 5; }
  // büfe: tabelası kuma bakar
  W.box(mEv[1], 6, 3.4, 11, -22, 1.7, -112); W.box(mKoyu, 7.4, .3, 12.4, -21.6, 3.55, -112); W.box(mKoyu, .3, 2.4, 10.4, -18.9, 5, -112);
  for (const dz of [-4.6, 4.6]) W.box(mKoyu, .2, 1.4, .2, -18.9, 4, -112 + dz);
  const SC = [[W.M.kir(), W.M.ak()], [W.cm('#3e86b0'), W.M.ak()], [W.M.sari(), W.M.ak()], [W.cm('#e07b2a'), W.cm('#f3e2b8')]], HV = [W.cm('#3fa7a0'), W.cm('#e07b2a'), W.cm('#d0443c'), W.cm('#3e6fb0')];
  // şemsiyeler ve şezlonglar (kum yazısının ve durakların çevresi boş)
  for (let i = 0; i < 60; i++){
    const x = -34 + R() * 50, z = -230 + R() * 460;
    if ((Math.abs(z + 44) < 30 && x > -34) || (Math.abs(z - 30) < 30 && x < 2) || (Math.abs(z + 112) < 16 && x < 8) || (Math.abs(z) < 9 && x > 6)) continue;
    const sc = SC[Math.floor(R() * SC.length)], r = 1.9 + R() * .5;
    W.M.semsiye(W.yap(x, 0, z, R() * 3), sc[0], sc[1], r);
    W.M.sezlong(W.yap(x + 1.5, 0, z + (R() - .5), Math.PI + R() * .5 - .25), HV[Math.floor(R() * 4)]); if (R() < .6) W.M.sezlong(W.yap(x - 1.5, 0, z + (R() - .5), Math.PI + R() * .5 - .25), HV[Math.floor(R() * 4)]);
  }
  { const g = W.M, FB = W.yap(90, 0, 0);                                                                // fener: ek şeritler, kapı, fener camı, korkuluk; iskele lambaları
    FB.c(g.kir(), 3.03, 3.2, 3, 18, 0, 6.4, 0).c(g.kir(), 2.37, 2.55, 3, 18, 0, 18.4, 0).c(g.kir(), 2.74, 2.97, 3.04, 18, 0, 12.4, 0).b(g.tahta(), .3, 2, 1.1, -3.25, 3.4, 0, 0, 0).c(g.isik(), 1.74, 1.74, 1.7, 14, 0, 26.5, 0);
    for (let i = 0; i < 12; i++) FB.b(g.koyu(), .08, 1, .08, Math.cos(i * Math.PI / 6) * 3.1, 25.3, Math.sin(i * Math.PI / 6) * 3.1, 0, 0); }
  for (const x of [24, 48, 72]) W.M.lamba(W.yap(x, 1.55, -3.2, Math.PI / 2), 3.6, 1);
  W.M.tente(W.yap(-18.15, 3.25, -112), W.M.kir(), W.M.ak(), 10.4, -1);                                    // büfenin tentesi, cankurtaran kulesi, kayıklar, şamandıralar, toplar
  W.M.cankurtaran(W.yap(8, 0, 92, -Math.PI / 2));
  W.M.kayik(W.yap(18, .2, -150, .4), W.M.kir()); W.M.kayik(W.yap(17, .2, 124, 2.6), W.cm('#3e86b0')); W.M.kayik(W.yap(40, -.5, 15, 1.3), W.M.ak());
  for (const q of [[70, -60], [96, -130], [120, 40], [84, 96], [140, -20], [66, 170]]) W.M.samandira(W.yap(q[0], -.7, q[1]));
  for (const q of [[-4, -150, '#d0443c'], [10, 70, '#e3b23c'], [-20, 160, '#3e86b0'], [4, -190, '#e07b2a']]) W.put(W.cm(q[2]), new T3.IcosahedronGeometry(.36, 1), q[0], .36, q[1]);
  // yelkenli: fenerin açığından kıyıya paralel geçer, yelkeni kıyıya bakar
  const boat = new T3.Group(); boat.position.set(106, 0, 190); W.grp.add(boat);
  W.mesh(mTahta, [[W.bx(4.2, 2.2, 9), at(0, .3, 2)], [W.kama(4.2, 2.2, 7, .06, -1, .75), at(0, .3, -6)], [W.kama(4.2, 2.2, 2.4, .65, 1, .4), at(0, .3, 7.7)]], boat);
  W.mesh(mKoyu, [[W.bx(1.6, 1, 2.6), at(-.2, 1.9, 5)], [W.bx(.3, 17, .3), at(.36, 9.6, 0)], [W.bx(.2, .2, 13.4), at(.36, 3.4, .6)]], boat);
  W.mesh(mYelken, [[W.bx(.08, 11.6, 12.6), at(.1, 9.6, .6)]], boat);
  W.yap(boat).g(W.M.ak(), W.M.ucgen([[[.36, 17.6, -.3], [.36, 3.9, -.5], [.36, 4.1, -8.4]]])).b(W.M.kir(), 4.26, .32, 9, 0, 1, 2, 0, 0).g(W.M.kir(), W.M.ucgen([[[.36, 18.9, 0], [.36, 18.3, 0], [.36, 18.6, 1.1]]])).end();
  W.renk(mKum, '#d8bb7e', .85); W.renk(mSu, '#2f8fc0', .9, .2); W.renk(mTahta, '#9a6a42'); W.renk(mKoyu, '#39424f', .8); W.renk(mDuvar, '#a59d92', .6); W.renk(mKat, '#8d8779', .6); W.renk(mEv[0], '#e6d9c0', .8, .3); W.renk(mEv[1], '#d98f6a', .85, .3);
  W.renk(mSems[0], '#d94f4f', .9, .3); W.renk(mSems[2], '#f0e6d0', .8, .4); W.renk(mHavlu, '#3fa7a0', .9, .3); W.renk(mYelken, '#f2ead8', .5); W.renk(mFener, '#eef0f2', .8, .9);
  { const mBulut = W.bulutM(); for (const p of [[220, 90, -200, 1.4], [300, 108, 60, 1.7], [200, 98, 260, 1.3], [-200, 110, -180, 1.4], [-220, 102, 160, 1.5], [60, 125, -380, 1.5], [120, 120, 380, 1.4]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk(), mGovde = W.renk(W.mat(.3, .6, W.lp()), '#7a5a3c'), mYap = W.renk(W.mat(.13, .45, W.lp()), '#4f9a4a', .9, .25);
    for (let i = 0; i < 46; i++){ const x = -34 + R() * 50, z = -230 + R() * 460;
      if ((Math.abs(z + 44) < 30 && x > -34) || (Math.abs(z - 30) < 30 && x < 2) || (Math.abs(z + 112) < 16 && x < 8) || (Math.abs(z) < 9 && x > 6)) continue;
      W.kisi(H, x, 0, z, R() * 6); }
    for (const x of [62, 63.2, 70, 78]) W.kisi(H, x, 1.55, (R() - .5) * 4, R() * 6);                              // iskelenin ucunda
    [[20, -200, 20, -70, 1.2], [21, 60, 21, 200, 1], [-46, -220, -46, 220, 1.3], [-48, 200, -48, -200, 1.1]].forEach((q, i) => W.yaya(H, q[0], q[0] < -40 ? 5 : 0, q[1], q[2], q[3], q[4], i * 53));
    for (let z = -240; z <= 240; z += 30) W.M.palmiye(W.yap(-52, 5, z + R() * 6, R() * 6), 1.5 + R() * .5);
    for (const z of [-200, -170, -140, -85, -10, 75, 110, 150, 190]) W.M.palmiye(W.yap(-36 + R() * 3, 0, z, R() * 6), 1.3 + R() * .5);                 // yürüyüş yolunda ağaçlar
    for (let i = 0; i < 22; i++){ const z = (R() - .5) * 480; if (Math.abs(z) > 9) W.kaya(mDuvar, 23 + R() * 4, -.4, z, .6 + R() * 1.1); } }
  W.yuzey('kum', 'damga', [-8, .06, -44], DN_Z, DN_X, 26, 12, 3, 0, {a: [[-37, 31, -49], [-8, 0, -44]], b: [[-33, 27, -41], [-8, 0, -43]]}, {wp: 15, toz: mKum});
  W.yuzey('iskele', 'karaoke', [42, 1.6, 0], DN_X, DN_NZ, 30, 5.6, 2, .3, {a: [[32, 22, 26], [42, 1.5, 0]], b: [[48, 17, 21], [44, 1.5, 0]]}, {wp: 14});
  W.yuzey('duvar', 'boya', [-40.44, 2.6, 30], DN_NZ, DN_Y, 24, 4.2, 2, 0, {a: [[-18, 2.6, 23], [-40, 2.9, 30]], b: [[-20, 3.2, 37], [-40, 2.9, 31]]}, {wp: 10});
  W.yuzey('tabela', 'lamel', [-18.72, 5, -112], DN_NZ, DN_Y, 9.6, 2, 2, 0, {a: [[-2, 2.6, -106], [-18.7, 4.8, -112]], b: [[-4, 3, -117], [-18.7, 5, -112]]});
  const sY = W.yuzey('yelken', 'karaoke', [0, 9.6, .6], DN_Z, DN_Y, 11.4, 10.2, 3, .3, {a: [[-24, 6.5, -8], [0, 8.6, 0]], b: [[-22, 8, 6], [0, 9.2, 1]]}, {parent: boat, rel: boat, wp: 11.4});
  W.tick(T => {
    // yelkenli satırından önce süzülerek gelir, satır boyunca ağır ağır ilerler, bitince uzaklaşır
    const c = sY.cur; boat.position.z = !c ? 190 : T < c.t0 ? 44 + 146 * (1 - dnEo((T - (c.t0 - 4)) / 3.8)) : 44 - 1.6 * (Math.min(T, c.t1 + 1) - c.t0) - 190 * Math.pow(clamp((T - c.t1 - 1) / 6, 0, 1), 2);
    boat.rotation.z = Math.sin(T * .9) * .025;
  });
}

/* ================= ÇARŞI: iki yanı dükkânlı dar sokak, tenteler, tabela, kepenk, sokağa gerili bez, taş zemin ================= */
function dnCarsi(T3, W){
  const R = W.R, off = W.off, at = W.at; W.sun = [14, 60, 22]; W.fogD = .0085; W.lift = .3; W.shadow = 44;
  const ptex = dnTex(T3, q => { for (let k = 0; k < 2; k++){ q.fillStyle = '#b4b4b4'; q.fillRect(k * 128 + 30, 46, 68, 150); q.fillStyle = '#9a9a9a'; q.fillRect(k * 128 + 30, 46, 68, 12); } });
  const mTas = W.mat(.06, .44, {roughness: 1}, null, true), mDerz = W.mat(.1, .32, off(2), null, true), mBina = [W.mat(.2, .16, {map: ptex}), W.mat(.25, .28, {map: ptex}), W.mat(.16, .08, {map: ptex})],
    mKoyu = W.mat(.32, .8, {roughness: .6}), mVitrin = W.mat(.3, .62, {roughness: .4}), mTente = [W.mat(.1, .62), W.mat(0, 0, {}, ['ac', .6]), W.mat(.28, .1), W.mat(.14, .46)],
    mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true), mKepenk = W.mat(.12, .5, {roughness: .7}), mKasa = W.mat(.22, .4), mIsik = W.mat(0, 0, {}, ['fg', .85], true);
  const mCatiC = W.renk(W.mat(.26, .4, W.lp()), '#b5553c');
  W.flat(mTas, 500, 420, 0, 0, 0);
  for (let z = -160; z <= 160; z += 2.4) W.flat(mDerz, 9, .06, 0, .02, z); for (const x of [-3, -1.5, 0, 1.5, 3]) W.flat(mDerz, .06, 320, x, .02, 0);
  const KB = W.yap(0, 0, 0), UR = ['#d0443c', '#e07b2a', '#e3b23c', '#6aa84f', '#8e4a9e'], SG = [W.cm('#27456b'), W.cm('#7a3b2e'), W.cm('#2f5d50'), W.cm('#5a4a7a')],
    TC = [[W.cm('#c9473f'), W.cm('#f0e2c4')], [W.cm('#2f7d6a'), W.cm('#f0e2c4')], [W.cm('#3e6fb0'), W.cm('#eef0f2')], [W.cm('#e3b23c'), W.cm('#f0e2c4')]];
  // dükkânlar: 8 m'lik parseller; zemin katta vitrin ve tente, üstte pencereli kat(lar)
  const ozel = {'1:20': 'tabela', '-1:23': 'kepenk', '1:9': 'tezgah', '1:10': 'tezgah2'};
  for (const sd of [-1, 1]) for (let i = 0; i < 40; i++){
    const z = -156 + i * 8, h = 7 + Math.floor(R() * 3) * 3, d = 9 + R() * 4, tag = ozel[sd + ':' + i], x0 = sd * 4.5;
    W.put(mBina[Math.floor(R() * 3)], W.tbox(d, h, 7.8, 3.2), x0 + sd * d / 2, h / 2 + 3.4, z);
    W.cati(mCatiC, d + .4, 7.9, 1.8 + R() * 1.4, x0 + sd * d / 2, h + 3.4, z, 0, 0);          // üst katlar
    W.box(mKoyu, d, 3.4, 7.8, x0 + sd * (d / 2 + .5), 1.7, z);                                             // zemin kat: içeri çekik
    for (const dz of [-3.7, 3.7]) W.box(mBina[0], .9, 3.4, .5, x0 + sd * .3, 1.7, z + dz);                  // parsel arası ayaklar
    if (tag === 'kepenk'){ W.box(mKepenk, .12, 3.2, 6.6, x0 + sd * .42, 1.6, z); for (let y = .3; y < 3.2; y += .32) W.box(mKoyu, .05, .04, 6.6, x0 + sd * .34, y, z); continue; }
    W.box(mVitrin, .1, 2.2, 5.4, x0 + sd * .5, 1.5, z);
    if (tag === 'tabela'){ W.box(mKoyu, .3, 2, 7, x0 - sd * .1, 4.7, z); continue; }
    if (tag === 'tezgah' || tag === 'tezgah2') continue;
    { const tc = TC[Math.floor(R() * TC.length)]; W.M.tente(W.yap(x0 - sd * .85, 3.3, z), tc[0], tc[1], 6.8, sd); }   // çizgili tente, tabela, kapı
    W.box(SG[Math.floor(R() * SG.length)], .14, .8, 5.2, x0 - sd * .08, 4.2, z); W.box(W.M.tahta(), .1, 2.3, .62, x0 + sd * .5, 1.15, z + 3.08);
    if (R() < .75){ const n = 1 + Math.floor(R() * 3); for (let k = 0; k < n; k++) W.M.kasa(KB, UR[Math.floor(R() * UR.length)], x0 - sd * (.75 + R() * .4), k > 1 ? .5 : 0, z - 2 + (k > 1 ? 0 : k * 1.5), R() * .3); }
    else if (R() < .5) W.M.fici(KB, x0 - sd * .9, 0, z + 2.2);
    if (R() < .35) W.M.saksi(W.yap(x0 - sd * .7, 0, z - 3.25), 1);
  }
  // uzun tezgâh: iki parsel boyunca düz saçak, altında kasalar (saçağın alnı kayan yazı)
  W.box(mTente[0], 3, .14, 15.6, 3.1, 3.3, -80); W.box(mKoyu, .16, .8, 15.6, 1.68, 2.95, -80);
  for (const dz of [-7.5, 7.5]) W.box(mKoyu, .14, 3.3, .14, 1.75, 1.65, -80 + dz);
  W.box(W.M.tahta(), 1.7, .1, 15, 3.2, .75, -80); for (const dz of [-7, 0, 7]) for (const dx of [-.7, .7]) W.box(W.M.tahta(), .1, .75, .1, 3.2 + dx, .37, -80 + dz);
  for (let k = 0; k < 9; k++) W.M.kasa(KB, UR[k % 5], 3.2, .8, -86.6 + k * 1.65, 0);
  // sokağın üstünde ışık dizileri
  for (let z = -150; z <= 150; z += 12){ if (Math.abs(z + 40) < 8) continue; W.box(mKoyu, 9.2, .04, .04, 0, 6.6, z); for (let x = -4; x <= 4; x += 1) W.box(mIsik, .16, .2, .16, x, 6.46 - .1 * (4 - Math.abs(x)), z); }
  for (let z = -144; z <= 150; z += 24) if (Math.abs(z + 40) > 10) W.M.flamalar(KB, 8.6, 6.3, z);                    // üçgen bayrak dizileri
  // el arabası: sokak boyunca ağır ağır gider gelir
  const cart = new T3.Group(); cart.position.set(-2.6, 0, 100); W.grp.add(cart);
  W.mesh(mKasa, [[W.bx(1.3, .6, 2.2), at(0, .9, 0)], [W.bx(1, .5, .9), at(0, 1.45, -.4)]], cart);
  { const CB = W.yap(cart); for (const x of [-.74, .74]){ W.M.teker(CB, .4, .1, x, .4, .3); CB.b(W.M.tahta(), .06, .06, 1.5, x * .6, 1.1, 1.75, 0, 0).b(W.M.tahta(), .07, .6, .07, x * .6, .3, -.9, 0, 0); }
    for (let i = 0; i < 8; i++) CB.g(W.cm(UR[i % 5], .4), new T3.IcosahedronGeometry(.2, 0), ((i % 2) - .5) * .5, 1.36, -.6 + (i >> 1) * .42);
    CB.end(); }
  const bBez = W.banner([0, 7.5, -40], DN_X, DN_Y, 7.8, 3.5, mKumas, mKoyu, 'asagi');
  W.renk(mTas, '#a99e8e', .6); W.renk(mBina[0], '#dcb98e', .75); W.renk(mBina[1], '#c98d6b', .75); W.renk(mBina[2], '#b9a58f', .75); W.renk(mKoyu, '#39424f', .8); W.renk(mVitrin, '#6fa3b8');
  W.renk(mTente[0], '#c9473f', .9, .3); W.renk(mTente[2], '#f0e2c4', .8, .4); W.renk(mTente[3], '#2f7d6a', .9, .3); W.renk(mKumas, '#2f5f9e'); W.renk(mKepenk, '#5f8f8a'); W.renk(mKasa, '#b98a4f', .9, .2);
  { const mBulut = W.bulutM(); for (const p of [[40, 80, -260, 1.2], [-60, 90, 180, 1.3], [20, 100, 320, 1.4], [-30, 95, -60, 1.1]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk();
    for (const z of [-140, -126, -125, -110, -100, -60, -54, 14, 40, 46, 76, 84, 85.2, 96, 110, 124, 140]) W.kisi(H, (R() < .5 ? -1 : 1) * (2.9 + R() * .7), 0, z, R() * 6);
    W.yaya(H, 1.2, 0, 78, 1.2, 150, 1.1, 3); W.yaya(H, -1.4, 0, -150, -1.4, -96, 1.2, 40); W.yaya(H, .4, 0, 150, .4, 100, .9, 90); }
  W.yuzey('tabela', 'yanson', [4.23, 4.7, 4], DN_Z, DN_Y, 6.4, 1.7, 2, 0, {a: [[-3.3, 1.8, -1], [4.4, 4.5, 4]], b: [[-3.1, 2, 7], [4.4, 4.6, 4]]}, {wp: 3.6});
  W.yuzey('kepenk', 'boya', [-4.84, 1.75, 28], DN_NZ, DN_Y, 5.8, 2.6, 3, 0, {a: [[2.8, 1.7, 24], [-4.8, 1.7, 28]], b: [[3, 1.9, 31], [-4.8, 1.8, 28]]}, {wp: 4.4});
  W.yuzey('bez', 'karaoke', [0, 5.75, -39.92], DN_X, DN_Y, 7, 2.9, 2, .3, {a: [[.9, 1.9, -23], [0, 5.5, -40]], b: [[-.7, 2.3, -28], [0, 5.7, -40]]}, {ban: [bBez]});
  W.yuzey('tas', 'sablon', [0, .05, 60], DN_X, DN_NZ, 5.2, 5.4, 3, 0, {a: [[0, 12.5, 68.5], [0, 0, 59.6]], b: [[.5, 11, 67], [0, 0, 59.8]]}, {toz: mTas});
  W.yuzey('sacak', 'kayan', [1.58, 2.95, -80], DN_Z, DN_Y, 5.6, .62, 1, .32, {a: [[-3.5, 1.9, -76], [1.6, 2.8, -80]], b: [[-3.3, 2.1, -84], [1.6, 2.8, -80]]}, {wp: 6});
  W.tick((T, ct) => { const u = (ct * .5) % 280; cart.position.z = u < 140 ? 130 - u * 1.6 : -94 + (u - 140) * 1.6; cart.rotation.y = u < 140 ? 0 : Math.PI; });
}

/* ================= GAR: çatı kemerli hol, orta peron, iki yanda hat, asılı kalkış panosu, gelen tren, duvar afişi, flama ================= */
function dnGar(T3, W){
  const off = W.off, at = W.at; W.sun = [-34, 62, 18]; W.fogD = .0065; W.lift = .45; W.shadow = 62;
  const wtex = dnTex(T3, q => { q.fillStyle = '#b6b6b6'; q.fillRect(86, 30, 84, 190); q.beginPath(); q.arc(128, 30, 42, Math.PI, 0); q.fill(); });
  const karo = dnTex(T3, q => { q.strokeStyle = '#c8c8c8'; q.lineWidth = 5; q.strokeRect(0, 0, 256, 256); });
  const mPeron = W.mat(.06, .44, {map: karo, roughness: .85}), mBalast = W.mat(.05, .52, {roughness: 1}, null, true), mDuvar = W.mat(.18, .14, {map: wtex}), mDuz = W.mat(.2, .2),
    mKoyu = W.mat(.32, .8, {roughness: .6}), mCelik = W.mat(.26, .5, {roughness: .6}), mSari = W.mat(.12, .22, off(3), ['ac', .8], true), mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true),
    mVagon = W.mat(.07, .68, {roughness: .5}), mCam = W.mat(0, 0, {roughness: .3}, ['fg', .5]), mSerit = W.mat(0, 0, {}, ['ac', .75]), mCizgi = W.mat(.06, .44, off(3), ['fg', .5], true);
  W.flat(mBalast, 600, 700, 0, -1.2, 0);
  W.put(mPeron, W.tbox(12, 1.2, 300, 1.5), 0, -.6, 0);                                                  // orta peron
  for (const s of [-1, 1]){
    for (const dx of [-.72, .72]) W.box(mKoyu, .12, .16, 600, s * 9.4 + dx, -1.1, 0);                     // raylar
    for (let z = -300; z < 300; z += 1.4) W.box(mDuz, 2.4, .12, .26, s * 9.4, -1.16, z);                   // traversler
    W.flat(mSari, .45, 300, s * 5.5, .02, 0);
    W.put(mDuvar, W.tbox(1, 16, 300, 12), s * 17.5, 6.8, 0);                                               // yan duvarlar: kemerli pencereler
    W.box(mDuz, 1.6, 1.2, 300, s * 17.3, 15.4, 0);
  }
  // çatı: kemerli çelik makaslar, mahya ve aşıklar (aralarından gün ışığı düşer)
  const yay = [[-17, 16], [-13, 20.4], [-7, 23.6], [0, 24.8], [7, 23.6], [13, 20.4], [17, 16]];
  for (let z = -144; z <= 144; z += 12) for (let k = 0; k < 6; k++){
    const a = yay[k], b = yay[k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), g = W.bx(len + .3, .5, .5); g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]));
    W.put(mCelik, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
  }
  for (const p of yay) W.box(mCelik, .28, .28, 300, p[0], p[1] + .1, 0);
  for (let z = -138; z <= 138; z += 24) for (const k of [1, 4]){ const a = yay[k], b = yay[k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), g = W.bx(len, .12, 11.6); g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])); W.put(mDuz, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .4, z); }
  // gar binası (hattın bittiği uç), saat, tamponlar
  W.put(mDuvar, W.tbox(38, 26, 6, 12), 0, 11.8, -153); W.put(mKoyu, new T3.CylinderGeometry(2.6, 2.6, .5, 28).rotateX(Math.PI / 2), 0, 17, -149.8); W.put(mPeron, new T3.CylinderGeometry(2.25, 2.25, .56, 28).rotateX(Math.PI / 2), 0, 17, -149.8);
  W.box(mKoyu, .14, 1.7, .1, 0, 17.8, -149.45); { const g = W.bx(.14, 1.2, .1); g.rotateZ(-1.9); W.put(mKoyu, g, .55, 16.8, -149.45); }
  for (const s of [-1, 1]){ W.box(mKoyu, 2.6, 1.6, 1.2, s * 9.4, -.3, -148); for (const dx of [-.7, .7]) W.put(W.M.gri(), W.M.cyl(.3, .3, .4, 8, 'z'), s * 9.4 + dx, -.1, -147.3); }
  const GB = W.yap(0, 0, 0), VR = ['#c23b33', '#3e6fb0', '#e3b23c', '#4f7a70'];
  // peron: direkler, banklar, sarkıt lambalar, valizler, asılı kalkış panosu
  for (let z = -132; z <= 132; z += 24){ if (Math.abs(z - 36) < 14 || Math.abs(z + 60) < 6 || z === 84) continue; W.box(mCelik, .34, 6, .34, 0, 3, z); W.box(mCelik, 5, .16, .3, 0, 6, z); W.M.bank(W.yap(2.2, 0, z + 6), 2.8); W.M.bank(W.yap(-2.2, 0, z + 6, Math.PI), 2.8); for (const sx of [-2.3, 2.3]) W.M.sarkit(GB, sx, 5.2, z, .5);
    W.M.valiz(GB, VR[(z + 132) / 24 % 4 | 0], 3, 0, z + 8, .3); if (z % 48) W.M.valiz(GB, VR[(z + 156) / 24 % 4 | 0], -2.9, 0, z + 4.2, -.2); }
  W.box(mKoyu, 10, 4, .4, 0, 7.6, -60); for (const dx of [-4.2, 4.2]) W.box(mCelik, .1, 9.6, .1, dx, 14.4, -60);
  for (const z of [36 - 3.4, 36 + 3.4]) W.flat(mCizgi, 10, .12, 0, .03, z);
  // tren: lokomotif ve üç vagon, doğu hattına girer; yazı orta vagonun yanında
  const train = new T3.Group(); train.position.set(9.4, 0, 300); W.grp.add(train);
  { const body = [], cam = [], ser = [];
    for (const dz of [-21.4, 0, 21.4]){ body.push([W.bx(3, 3.7, 20.4), at(0, 1.25, dz)]); if (dz) cam.push([W.bx(3.04, .95, 17.4), at(0, 2.05, dz)]); ser.push([W.bx(3.03, .14, 20.4), at(0, .05, dz)]); }
    body.push([W.bx(3, 4.1, 15), at(0, 1.45, -40.6)], [W.bx(2.6, .7, 6), at(0, 3.85, -38)]); cam.push([W.bx(3.04, 1, 3.2), at(0, 2.5, -45.6)]);
    for (const dz of [-21.4, 0, 21.4]) body.push([W.yamuk(3, .5, 20.4, .68, .98), at(0, 3.35, dz)]);
    body.push([W.kama(3, 4.1, 3.4, .5, -1, .3), at(0, 1.45, -49.8)]); cam.push([W.bx(1.8, .9, .1), at(0, 2.6, -51.1)]);
    W.mesh(mVagon, body, train); W.mesh(mCam, cam, train, false); W.mesh(mSerit, ser, train, false);
    W.mesh(mKoyu, [[W.bx(2.4, .7, 84), at(0, -.75, -9)]], train, false);
    const TB = W.yap(train); for (const dz of [-21.4, 0, 21.4]) for (const sx of [-1, 1]) for (const k of [-8.8, 8.8]) W.M.kapi(TB, sx * 1.525, 1.1, dz + k, 2.6);   // kapılar, farlar, pantograf
    for (const sx of [-1, 1]){ TB.b(W.M.isik(), .3, .2, .06, sx * .45, .5, -51.52, 0, 0); const g = W.bx(.06, 1.5, .06, 0); g.rotateZ(sx * .7); TB.g(W.M.koyu(), g, sx * .45, 4.75, -40); }
    TB.b(W.M.koyu(), 2, .06, .06, 0, 5.32, -40, 0, 0).b(W.M.koyu(), 1.2, .14, 1.6, 0, 4.25, -40, 0, 0);
    TB.end(false); }
  { const g = W.M, KB = W.yap(0, 0, 120);                                                                 // peron büfesi, otomat, hat sonu sinyali
    KB.b(W.cm('#2f6f9a'), 2.4, 2.6, 3.6, 0, 1.3, 0, 0, .06).b(g.cam(), 2.44, .9, 3, 0, 1.75, 0, 0, 0).b(g.kir(), 3.4, .12, 4.4, 0, 2.68, 0, 0, .03);
    for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) KB.b(W.cm(VR[k % 4], .4), .05, .34, .28, sx * 1.24, 1.05, -1.2 + k * .6, 0, 0); }
  W.M.otomat(W.yap(0, 0, -96), '#c23b33'); W.M.trafik(W.yap(5.6, 0, 138));
  W.box(mDuz, .16, 6.6, 20.6, -16.92, 5.2, -20);                                                         // duvardaki afiş panosu
  const bFlama = W.banner([0, 14.6, 96], DN_NX, DN_Y, 8.4, 6.4, mKumas, mKoyu, 'asagi');
  for (const dx of [-3.9, 3.9]) W.box(mCelik, .08, 9.4, .08, dx, 19.4, 96);
  W.renk(mPeron, '#b5aea3', .6); W.renk(mBalast, '#7d6c5a'); W.renk(mDuvar, '#cfa77f', .7); W.renk(mDuz, '#b89880', .6); W.renk(mKoyu, '#39424f', .8); W.renk(mCelik, '#4f7a70'); W.renk(mKumas, '#2f5f9e'); W.renk(mVagon, '#2f6f9a');
  { const H = W.halk(), R = W.R;
    for (const q of [[3, 14], [3.9, 15], [-3.4, 20], [2.6, 26], [-2.8, 54], [-3.6, 55.2], [3.2, 62], [1, 66], [-3, 104], [3.4, 112], [2.4, 113], [-2, 126], [3, -70], [-3.2, -84], [-2.2, -85], [2.8, -100], [-3, -118]]) W.kisi(H, q[0], 0, q[1], R() * 6);
    W.yaya(H, 4.2, 0, 100, 4.2, 142, 1.2, 7); W.yaya(H, -4.2, 0, -138, -4.2, -66, 1.1, 30); W.yaya(H, -4.4, 0, 52, -4.4, 68, .8, 11); }
  W.yuzey('pano', 'lamel', [0, 7.6, -59.74], DN_X, DN_Y, 9.2, 3.4, 3, 0, {a: [[1.6, 2.2, -37], [0, 7, -60]], b: [[-1, 2.6, -43], [0, 7.3, -60]]});
  const sV = W.yuzey('vagon', 'karaoke', [-1.53, 1.45, 0], DN_Z, DN_Y, 11, 1.5, 1, .3, {a: [[-9.5, 2.6, -4], [7.9, 1.6, 0]], b: [[-8.8, 2.8, 4], [7.9, 1.7, 0]]}, {parent: train, wp: 8});
  W.yuzey('peron', 'sablon', [0, .05, 36], DN_X, DN_NZ, 9.4, 5.6, 3, 0, {a: [[0, 10.5, 48], [0, 0, 35]], b: [[.6, 8.6, 45], [0, 0, 35.6]], zl: 1.1}, {wp: 5.6, toz: mPeron});
  W.yuzey('afis', 'boya', [-16.82, 5.2, -20], DN_NZ, DN_Y, 19, 5.6, 3, 0, {a: [[2.4, 3, -27], [-17, 5, -20]], b: [[1.8, 3.4, -13], [-17, 5.2, -20]]}, {wp: 9});
  W.yuzey('flama', 'karaoke', [0, 11.5, 95.94], DN_NX, DN_Y, 7.6, 5.4, 3, .3, {a: [[1.2, 2.4, 73], [0, 10.6, 96]], b: [[-.9, 3, 78], [0, 11, 96]]}, {ban: [bFlama]});
  W.tick(T => {
    // tren satırından önce hole girip durur, satır bitince geri çıkar
    const c = sV.cur; train.position.z = !c ? 300 : T < c.t0 ? 300 * (1 - dnEo((T - (c.t0 - 4)) / 3.8)) : T > c.t1 + 1 ? 300 * Math.pow(clamp((T - c.t1 - 1) / 4.2, 0, 1), 2) : 0;
  });
}

/* ================= KONSER SAHNESİ: açık hava sahnesi, dev ekran, yan ekran, sahne zemini, sahne önü ışıklı şerit, seyircinin pankartı ================= */
function dnSahne(T3, W){
  const R = W.R, off = W.off, at = W.at; W.sun = [-26, 58, 44]; W.fogD = .0058; W.shadow = 74;
  const mCim = W.mat(.07, .36, {roughness: 1}, null, true), mSahne = W.mat(.05, .5, {roughness: .8}), mKoyu = W.mat(.32, .8, {roughness: .6}), mCelik = W.mat(.26, .5, {roughness: .6}),
    mCati = W.mat(.14, .46), mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true), mInsan = [W.mat(.2, .3), W.mat(.28, .5), W.mat(.14, .14), W.mat(0, 0, {}, ['ac', .5])],
    mTop = [W.mat(.08, .7), W.mat(0, 0, {}, ['ac', .7])], mIsik = W.mat(0, 0, {}, ['fg', .85], true), mCadir = [W.mat(.1, .6), W.mat(.26, .12)], mEkran = W.mat(.03, .85, {roughness: 1});
  W.flat(mCim, 900, 900, 0, 0, 40);
  // sahne: platform, dört kule, çatı, arka dev ekran, yan ekranlar, hoparlör kuleleri, ışık köprüsü
  W.box(mSahne, 46, 2.4, 22, 0, 1.2, -11); W.box(mKoyu, 46.4, .5, 22.4, 0, .25, -11);
  const SB = W.yap(0, 0, 0);
  for (const x of [-22, 22]) for (const z of [-1, -21]) W.M.kafes(W.yap(x, 2.4, z), 18.6);
  W.box(mCati, 48, .7, 24, 0, 21.6, -11); for (const z of [-1, -21]) W.M.kiris(W.yap(0, 20.6, z), 44); for (const x of [-22, 22]) W.M.kiris(W.yap(x, 20.6, -11, Math.PI / 2), 20);
  W.box(mEkran, 26.6, 11.6, .6, 0, 10, -20.6);
  for (const s of [-1, 1]){ W.box(mEkran, 9, 12.4, .6, s * 29.6, 9.4, -2); for (const dx of [-3.6, 3.6]) W.box(mCelik, .5, 3.4, .5, s * 29.6 + dx, 1.7, -2.2);
    for (let k = 0; k < 6; k++) W.M.hoparlor(SB, 2.4, 1.3, 2, s * 19.4, 18.6 - k * 1.4, .6 - k * .12); }
  for (let x = -18; x <= 18; x += 4) W.M.spot(SB, x, 19.5, -1);
  W.box(mEkran, 40, 1, .24, 0, 1.75, .12);                                                             // sahne önü ışıklı şerit
  for (const x of [-15, -8, 8, 15]) SB.g(W.M.koyu(), W.yamuk(1.6, .7, 1.1, 1, .5), x, 2.75, -1.5);
  for (let x = -16; x <= 16; x += 4) W.M.hoparlor(SB, 2, 1.1, 1.2, x, .55, 1.3);                        // sahne önü bas kabinleri                         // sahne monitörleri (zemin yazısının önünde)
  W.box(mKoyu, 5, 1, 2.6, 0, 2.9, -18); for (const sx of [-1, 1]) for (const k of [-1.1, 1.1]) W.M.hoparlor(SB, 2, 1.7, .9, sx * 11 + k, 3.25, -18);
  W.M.davul(W.yap(0, 3.4, -18.2)); for (const q of [[0, -1.9], [-17, -7.2], [17, -7.2]]) W.M.mikrofon(SB, q[0], 2.4, q[1]);
  SB.b(W.M.koyu(), 1.7, .12, .5, -9, 3.35, -2.2, 0, .03).b(W.M.gri(), .06, 1, .06, -9.6, 2.9, -2.2, 0, 0).b(W.M.gri(), .06, 1, .06, -8.4, 2.9, -2.2, 0, 0); // arkada davul yükseltisi ve kabinler
  const CC = [[W.M.kir(), W.M.ak()], [W.M.sari(), W.M.ak()], [W.cm('#3e86b0'), W.M.ak()], [W.cm('#e07b2a'), W.cm('#f3e2b8')]];
  // ses kulesi (seyircinin ortasında) ve kenarda çadırlar
  W.box(mKoyu, 8, 1, 6, 0, 3.6, 58); for (const p of [[-3.6, 55.4], [3.6, 55.4], [-3.6, 60.6], [3.6, 60.6]]) W.box(mCelik, .4, 7.4, .4, p[0], 3.7, p[1]); W.box(mCati, 9, .3, 7, 0, 7.5, 58);
  for (let i = 0; i < 14; i++){ const sd = i % 2 ? 1 : -1, z = 14 + (i >> 1) * 15 + R() * 4, x = sd * (58 + R() * 16); W.M.cadir(W.yap(x, 0, z, (sd > 0 ? -1 : 1) * Math.PI / 2 + (R() - .5) * .4), CC[i % 4][0], CC[i % 4][1]); }
  W.M.bariyer(W.yap(0, 0, 9), 56);
  for (let z = 16; z <= 126; z += 22) for (const sx of [-1, 1]) W.M.bayrak(W.yap(sx * 50, 0, z, sx > 0 ? Math.PI : 0), CC[(z / 22 | 0) % 4][0], 9);
  // seyirci: sahne önünden geriye seyrelen kalabalık (pankartın ve ses kulesinin çevresi boş)
  { const L = [[], [], [], [], []]; mInsan.push(W.renk(W.mat(.36, .1, W.lp()), '#e0b090', .9, .4)); for (const m of mInsan) m.flatShading = true;
    for (let i = 0; i < 2600; i++){
      const z = 13 + Math.pow(R(), 1.5) * 120, x = (R() - .5) * (56 + z * .7);
      if ((Math.abs(x) < 6.5 && Math.abs(z - 58) < 5.5) || (Math.abs(x) < 13 && Math.abs(z - 40.6) < 1.3)) continue;
      const h = 1.5 + R() * .4, k = Math.floor(R() * 4);
      L[k].push([new T3.CylinderGeometry(.2, .28, h - .3, 5), at(x, (h - .3) / 2, z, R() * 6)]); L[4].push([new T3.IcosahedronGeometry(.17, 0), at(x, h - .13, z)]);
      if (R() < .22) L[k].push([W.bx(.12, .7, .12), at(x + (R() < .5 ? -.28 : .28), h + .3, z)]);   // havaya kalkmış kol
    }
    L.forEach((p, k) => { if (p.length) W.mesh(mInsan[k], p, null, k === 0); }); }
  // seyircinin pankartı: iki sırık arasında, yüzü sahneye dönük; aşağıdan yukarı gerilir
  for (const dx of [-11.2, 11.2]) W.box(mCelik, .16, 9, .16, dx, 4.5, 40.6);
  const bPan = W.banner([0, 2.3, 40.5], DN_NX, [0, -1, 0], 22, 6.6, mKumas, null, 'yukari');
  // seyircinin üstünde gezen plaj topları
  const toplar = [0, 1, 2, 3].map(i => { const m = W.mesh(mTop[i % 2], [[new T3.IcosahedronGeometry(1.5 + (i % 2) * .5, 1), at(0, 0, 0)]]); m.userData = {x: -26 + i * 17, z: 66 + i * 9, f: .7 + i * .17}; return m; });
  W.renk(mCim, '#4f9a4a', .85); W.renk(mSahne, '#6a5646', .7); W.renk(mKoyu, '#39424f', .8); W.renk(mCelik, '#6b7480'); W.renk(mCati, '#39424f', .8); W.renk(mKumas, '#2f5f9e'); W.renk(mEkran, '#262b36', .6);
  W.renk(mInsan[0], '#3e6fb0', .9, .3); W.renk(mInsan[1], '#d0a040', .9, .3); W.renk(mInsan[2], '#c0503e', .9, .3); W.renk(mTop[0], '#d94f4f', .9, .3); W.renk(mCadir[0], '#e0b840', .9, .3); W.renk(mCadir[1], '#f0e6d0', .8, .4);
  { const mBulut = W.bulutM(); for (const p of [[-170, 95, -220, 1.4], [150, 110, -260, 1.6], [230, 100, 120, 1.3], [-240, 108, 160, 1.5], [0, 125, -380, 1.7], [60, 120, 330, 1.4]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk(), mGovde = W.renk(W.mat(.3, .6, W.lp()), '#7a5a3c'), mYap = W.renk(W.mat(.13, .45, W.lp()), '#4f9a4a', .9, .25), mTepe = W.renk(W.mat(.18, .26, W.lp(), null, true), '#6f9a6a', .8, .15);
    for (const q of [[-17, 2.4, -8], [17, 2.4, -8], [0, 3.4, -18], [0, 2.4, -2.6], [-9, 2.4, -3]]) W.kisi(H, q[0], q[1], q[2], 0, 1.05);     // sahnedeki grup
    for (let i = 0; i < 40; i++){ const sd = i % 2 ? 1 : -1; W.agac(mGovde, mYap, sd * (84 + R() * 40), 0, -30 + R() * 190, 1 + R() * .9); }
    for (const q of [[-170, -60, 60, 36], [-190, 60, 70, 44], [175, -40, 64, 40], [185, 90, 60, 34], [-80, -150, 70, 42], [40, -160, 80, 50], [130, -130, 56, 32]]) W.tepe(mTepe, q[0], -1, q[1], q[2], q[3]); }
  W.yuzey('ekran', 'yanson', [0, 10, -20.24], DN_X, DN_Y, 24.4, 9.8, 3, 0, {a: [[5, 5, 30], [0, 9.4, -20]], b: [[-3, 6.4, 20], [0, 9.8, -20]]}, {wp: 15});
  W.yuzey('zemin', 'karaoke', [0, 2.46, -9.5], DN_X, DN_NZ, 26, 10, 2, .3, {a: [[3, 31, 25], [0, 2, -9]], b: [[-4, 26, 19], [0, 2, -9.5]]}, {wp: 15, toz: mSahne});
  W.yuzey('yan', 'karaoke', [29.6, 9.4, -1.64], DN_X, DN_Y, 8.2, 11, 4, 0, {a: [[23, 4, 24], [29.6, 8.8, -2]], b: [[27, 4.8, 17], [29.6, 9.2, -2]]});
  W.yuzey('pankart', 'karaoke', [0, 5.6, 40.42], DN_NX, DN_Y, 20.4, 5.6, 2, .3, {a: [[4, 10, 13], [0, 5.2, 40]], b: [[-4, 11, 19], [0, 5.6, 40]], zl: .9}, {ban: [bPan], wp: 9.5});
  W.yuzey('serit', 'kayan', [0, 1.75, .26], DN_X, DN_Y, 13, .78, 1, .32, {a: [[-6, 2.7, 11.5], [0, 1.8, 0]], b: [[6, 2.9, 10.5], [0, 1.8, 0]]}, {wp: 10});
  W.tick((T, ct) => { for (const m of toplar){ const u = m.userData, ph = ct * u.f; m.position.set(u.x + Math.sin(ph * .31) * 16, 4.2 + Math.abs(Math.sin(ph * 1.3)) * 7, u.z + Math.cos(ph * .23) * 12); m.rotation.set(ph * .8, ph * .5, 0); } });
}

// ===== src/14-sehir-modeller.js =====
/* ---------- 3D mekânlar: low-poly model kitaplığı ----------
   Her model ne olduğu anlaşılacak kadar parçadan kurulur (araba: gövde, kaput, camlı kabin, teker, far; konteyner: oluklu sac, kapı kolları…).
   Parçalar bir "yapıcı" (W.yap) üstünden konur: sabit modeller mekânın birleştirilmiş geometrisine, hareketliler kendi grubuna girer.
   Renkler W.cm ile verilir: doğal renk (mekanrenk açıkken), kapalıyken temanın tek renk tonu. Birimler metre gibi; modelin önü -z. */
function sehModeller(T3, W){
  const at = W.at, PI = Math.PI, R = () => W.R();
  const cyl = (rt, rb, h, n, ax) => { const g = new T3.CylinderGeometry(rt, rb, h, n || 6); if (ax === 'x') g.rotateZ(PI / 2); else if (ax === 'z') g.rotateX(PI / 2); return g; };
  // iki yüzlü üçgenler (bayrak, yelken, şemsiye dilimi, çadır yüzü): [p, q, t] listesi
  const ucgen = L => { const P = []; for (const t of L){ P.push(...t[0], ...t[1], ...t[2], ...t[0], ...t[2], ...t[1]); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); g.setAttribute('uv', new T3.Float32BufferAttribute(new Float32Array(P.length / 3 * 2).fill(.004), 2)); return g; };
  const cache = {};
  // renkli süs malzemesi (yazı taşımaz): açıklığı da doğal renge yaklaşır
  W.cm = (hex, kl, o) => cache[hex + (kl || '')] || (cache[hex + (kl || '')] = W.renk(W.mat(.22, .36, W.lp(o)), hex, .92, kl == null ? .35 : kl));
  const koyu = () => W.cm('#2f3640', .2), cam = () => W.cm('#2b4257', .2, {roughness: .3}), isik = () => W.cm('#ffe9a8', .95), gri = () => W.cm('#8b929b'), ak = () => W.cm('#eef0f2', .8), tahta = () => W.cm('#9a6a42'), kir = () => W.cm('#d0443c'), sari = () => W.cm('#e3b23c'), yesil = () => W.cm('#4f9a4a');
  W.yap = (x, y, z, ry) => {
    const grp = x && x.isObject3D ? x : null, base = grp ? null : at(x || 0, y || 0, z || 0, ry || 0), L = new Map();
    const B = {
      g(m, gm, lx, ly, lz, lr){ const mt = at(lx || 0, ly || 0, lz || 0, lr || 0); if (grp){ if (!L.has(m)) L.set(m, []); L.get(m).push([gm, mt]); } else W.putM(m, gm, base.clone().multiply(mt)); return B; },
      b(m, w, h, d, lx, ly, lz, lr, r){ return B.g(m, W.bx(w, h, d, r == null ? Math.min(.08, Math.min(w, h, d) * .15) : r), lx, ly, lz, lr); },
      c(m, rt, rb, h, n, lx, ly, lz, ax){ return B.g(m, cyl(rt, rb, h, n, ax), lx, ly, lz); },
      end(cast){ for (const [m, parts] of L) W.mesh(m, parts, grp, cast !== false); return grp; }
    };
    return B;
  };
  const M = W.M = {cyl, ucgen, koyu, cam, isik, gri, ak, tahta, kir, sari, yesil};

  /* ---- taşıtlar ---- */
  M.teker = (B, r, w, x, y, z) => { B.g(koyu(), W.teker(r, w), x, y, z); B.g(gri(), W.teker(r * .5, w + .04), x, y, z); };
  // otomobil: m gövde rengi
  M.oto = (B, m) => {
    B.b(m, 1.9, .55, 4.3, 0, .62, 0, 0, .12).g(m, W.kama(1.84, .26, 1.25, .86, -1), 0, 1, -1.5).b(m, 1.84, .26, .95, 0, 1, 1.66, 0, .06);
    B.g(cam(), W.yamuk(1.74, .58, 2.2, .8, .62), 0, 1.3, .15).b(m, 1.34, .07, 1.3, 0, 1.61, .15, 0, .02);
    for (const x of [-.95, .95]) for (const z of [-1.38, 1.4]) M.teker(B, .36, .28, x, .36, z);
    for (const x of [-.62, .62]){ B.b(isik(), .36, .16, .06, x, .72, -2.16, 0, 0); B.b(kir(), .36, .14, .06, x, .74, 2.16, 0, 0); }
    for (const z of [-2.14, 2.14]) B.b(koyu(), 1.94, .18, .14, 0, .42, z, 0, .04);
    return B;
  };
  // minibüs / panelvan
  M.van = (B, m) => {
    B.b(m, 2, 1.9, 4.4, 0, 1.5, 1, 0, .12).b(m, 2, .95, 1.9, 0, 1.03, -2.1, 0, .1).g(cam(), W.yamuk(1.9, .9, 1.6, .92, .7), 0, 1.95, -2);
    for (const x of [-.98, .98]){ for (const z of [-2.2, 2.1]) M.teker(B, .44, .32, x, .44, z); B.b(cam(), .06, .6, 1.6, x * 1.03, 1.95, .2, 0, 0); }
    for (const x of [-.66, .66]){ B.b(isik(), .36, .18, .06, x, .95, -3.06, 0, 0); B.b(kir(), .22, .5, .06, x * 1.2, 1.5, 3.22, 0, 0); }
    B.b(koyu(), 2.04, .2, .14, 0, .5, -3.05, 0, .04).b(koyu(), 2.04, .2, .14, 0, .5, 3.2, 0, .04);
    return B;
  };
  // otobüsün ayrıntıları (gövdesi ve yazı bandı mekânda kurulur): tekerler, ön cam, çatı, kapılar, farlar, güzergâh kutusu, aynalar
  M.otobusEk = B => {
    for (const z of [-3.4, 3.4]) for (const x of [-1.2, 1.2]) M.teker(B, .55, .4, x, .55, z);
    B.b(cam(), 2.2, 1.5, .12, 0, 2.5, -5.5, 0, 0).g(ak(), W.yamuk(2.3, .3, 10.6, .8, .96), 0, 3.55, 0).b(koyu(), 1.6, .4, .1, 0, 3.2, -5.53, 0, 0);
    for (const z of [-3.9, 1.6]) for (const dz of [-.5, .5]) B.b(cam(), .06, 2.1, .9, 1.27, 1.6, z + dz, 0, 0);
    for (const x of [-.8, .8]){ B.b(isik(), .4, .2, .06, x, .9, -5.53, 0, 0); B.b(kir(), .3, .3, .06, x, 1, 5.53, 0, 0); B.b(koyu(), .1, .5, .3, x * 1.75, 2.7, -5.2); }
    B.b(koyu(), 2.56, .3, .2, 0, .55, -5.5, 0, .05).b(koyu(), 2.56, .3, .2, 0, .55, 5.5, 0, .05);
    return B;
  };
  // tırın çekicisi ve dorsenin altı (dorse kasası yazı yüzeyi olduğu için mekânda kurulur). m: kabin rengi
  M.tirEk = (B, m) => {
    B.b(m, 2.5, 1.6, 2.7, 0, 1.5, -6.2, 0, .12).g(m, W.kama(2.5, 1.5, 2.7, .9, -1, 0), 0, 3.05, -6.2).g(m, W.yamuk(2.4, .6, 2.4, .85, .6), 0, 4.1, -6);
    B.b(cam(), 2.3, .95, .1, 0, 3.05, -7.56, 0, 0).b(koyu(), 2.2, .7, .12, 0, 1.5, -7.56, 0, 0).b(koyu(), 2.6, .4, .3, 0, .6, -7.5, 0, .06);
    for (const x of [-.9, .9]){ B.b(isik(), .4, .22, .06, x, .95, -7.6, 0, 0); B.c(gri(), .1, .1, 2.6, 6, x * 1.36, 3.4, -4.7); B.c(gri(), .34, .34, 1.3, 8, x * 1.2, .9, -3.6, 'z'); B.b(koyu(), .1, .5, .3, x * 1.55, 3.2, -7.3); }
    for (const z of [-6.2, 3.6, 5.2, 6.8]) for (const x of [-1.2, 1.2]) M.teker(B, .52, .42, x, .52, z);
    B.b(koyu(), 2.5, .4, 14.6, 0, .72, 1.2, 0, .05).b(koyu(), .12, .9, .12, -.9, .45, -2.6).b(koyu(), .12, .9, .12, .9, .45, -2.6);
    for (const x of [-1.31, 1.31]) B.b(gri(), .05, .5, 6, x, .75, 0, 0, 0);
    for (const x of [-.8, .8]) B.b(kir(), .5, .2, .06, x, 1.2, 8.53, 0, 0);
    B.b(koyu(), .06, 3.3, .04, 0, 2.65, 8.52, 0, 0);
    return B;
  };
  // pervaneli küçük uçak (burnu +z): m gövde rengi
  M.ucak = (B, m) => {
    B.g(m, cyl(.75, .42, 7.4, 7, 'z'), 0, .4, 22.3).g(m, new T3.ConeGeometry(.75, 1.5, 7).rotateX(PI / 2), 0, .4, 26.75).g(cam(), W.yamuk(.9, .5, 1.8, .7, .6), 0, 1.1, 24.3);
    for (const s of [-1, 1]){ B.g(ak(), W.kama(1.7, .2, 5.2, .5, 1).rotateY(s * PI / 2), s * 3, 1.3, 24); B.b(gri(), .07, 1, .07, s * 1.6, .85, 24, 0, 0); B.g(ak(), W.kama(1, .14, 1.9, .5, 1).rotateY(s * PI / 2), s * 1.1, .7, 19.4); M.teker(B, .26, .16, s * .8, -.7, 24.4); B.b(gri(), .07, .8, .07, s * .8, -.3, 24.4, 0, 0); }
    B.b(m, .16, 1.6, 1.1, 0, 1.5, 19.3, 0, .04).b(koyu(), 2.6, .16, .06, 0, .4, 27.5, 0, 0).b(koyu(), .16, 2.6, .06, 0, .4, 27.5, 0, 0).c(gri(), .14, .22, .3, 6, 0, .4, 27.5, 'z');
    return B;
  };

  /* ---- liman ---- */
  M.konteynerDoku = () => dnTex(T3, q => { q.fillStyle = '#d6d6d6'; q.fillRect(0, 0, 256, 256); q.fillStyle = '#b3b3b3'; for (let k = 0; k < 4; k++) q.fillRect(k * 64 + 8, 14, 18, 228); q.fillStyle = '#a6a6a6'; q.fillRect(0, 0, 256, 10); q.fillRect(0, 246, 256, 10); });
  // konteyner: oluklu sac (dokulu), köşe dikmeleri, kapı kolları. m: dokulu renk malzemesi
  M.konteyner = (B, m, x, y, z, kapi) => {
    B.g(m, sehBox(T3, 2.44, 2.6, 12, 2.6, 0), x, y, z);
    if (kapi) for (const dx of [-.7, -.25, .25, .7]) B.b(koyu(), .05, 2.3, .05, x + dx, y, z + 6.03, 0, 0);
    return B;
  };
  // rıhtım vinci (STS): bacaklar x = -6 ve 18'de, kiriş y = 30.8'de x = -9…49; zc: vincin z'si
  M.vinc = (B, m) => {
    for (const x of [-6, 18]){
      for (const dz of [-5, 5]){ B.b(m, 1.1, 30, 1.1, x, 15, dz, 0, 0).b(koyu(), 1.8, .9, 2.6, x, .45, dz, 0, .1); for (const k of [-.8, .8]) B.c(koyu(), .42, .42, .5, 8, x, .42, dz + k, 'x'); }
      B.b(m, 1, 1, 11, x, 22, 0, 0, 0).b(m, 1, 1, 11, x, 8, 0, 0, 0);
      for (const s of [-1, 1]){ const g = W.bx(.4, 15.2, .4, 0); g.rotateX(s * .72); B.g(m, g, x, 15, 0); }
    }
    for (const dz of [-5, 5]){ B.b(m, 25, 1, 1, 6, 22, dz, 0, 0); const g = W.bx(27.8, .4, .4, 0); g.rotateZ(.53); B.g(m, g, 6, 15, dz); }
    for (const dz of [-1.5, 1.5]) B.b(m, 58, 1.3, .7, 20, 30.8, dz, 0, 0);
    for (let x = -8; x <= 48; x += 4) B.b(m, .35, .35, 3, x, 31.2, 0, 0, 0);
    for (const dz of [-1.5, 1.5]){ B.b(m, .7, 10, .7, 6, 36, dz, 0, 0); for (const tx of [49, -9]){ const dx = tx - 6, len = Math.hypot(dx, 9.4), g = W.bx(len, .22, .22, 0); g.rotateZ(Math.atan2(-9.4, dx)); B.g(koyu(), g, 6 + dx / 2, 36.2, dz); } }
    B.b(m, 1.6, .7, 3.7, 6, 41, 0, 0, 0).b(ak(), 9, 3.4, 5, 2, 33.6, 0, 0, .1).b(cam(), 9.04, 1, 3.6, 2, 34.2, 0, 0, 0);
    B.b(ak(), 2.6, 2.4, 2.6, 26, 28.4, 4.2, 0, .1).b(cam(), 2.64, 1, 2.2, 26, 28.7, 4.2, 0, 0).b(koyu(), .2, 1.2, .2, 26, 30, 4.2, 0, 0);
    return B;
  };
  M.forklift = (B, m) => {
    B.b(m, 1.3, .8, 2.2, 0, .7, .2, 0, .1).b(koyu(), 1.2, .5, .9, 0, 1.2, .9, 0, .08).b(koyu(), 1.3, .1, 1.5, 0, 2.3, 0, 0, .02);
    for (const x of [-.6, .6]){ for (const z of [-.75, .75]) B.b(koyu(), .08, 1.5, .08, x, 1.55, z, 0, 0); B.b(gri(), .12, 2.8, .12, x * .7, 1.5, -1.1, 0, 0); B.b(gri(), .12, .08, 1.3, x * .6, .16, -1.75, 0, 0); for (const z of [-.6, .8]) M.teker(B, .32, .26, x * 1.05, .32, z); }
    B.b(gri(), 1, .5, .08, 0, .5, -1.16, 0, 0).b(koyu(), .5, .6, .5, 0, 1.3, .1, 0, .08);
    return B;
  };
  M.baba = (B, x, y, z) => B.c(koyu(), .26, .34, .6, 8, x, y + .3, z).c(koyu(), .4, .4, .16, 8, x, y + .66, z);

  /* ---- sokak ---- */
  // sokak lambası: direk, kol, armatür. sd: kolun yönü (+1/-1, x ekseninde)
  M.lamba = (B, h, sd) => {
    B.c(gri(), .08, .13, h, 6, 0, h / 2, 0).c(gri(), .2, .24, .5, 6, 0, .25, 0);
    const g = W.bx(1.9, .1, .1, 0); g.rotateZ(sd * .22); B.g(gri(), g, sd * .9, h + .18, 0);
    return B.b(koyu(), .8, .14, .32, sd * 1.9, h + .36, 0, 0, .04).b(isik(), .6, .06, .24, sd * 1.9, h + .27, 0, 0, 0);
  };
  M.trafik = B => { B.c(koyu(), .07, .09, 3.4, 6, 0, 1.7, 0).b(koyu(), .36, 1, .3, 0, 3.7, 0, 0, .05);
    [['#d0443c', 4], ['#e3b23c', 3.7], ['#4f9a4a', 3.4]].forEach(q => { B.b(W.cm(q[0], .5), .2, .2, .06, 0, q[1], .17, 0, 0); B.b(W.cm(q[0], .5), .2, .2, .06, 0, q[1], -.17, 0, 0); }); return B; };
  // bank (uzunluğu z ekseninde, yüzü +x'e bakar)
  M.bank = (B, w) => { for (const dx of [.05, .28, .5]) B.b(tahta(), .2, .06, w, dx - .27, .48, 0, 0, .02);
    for (const dy of [.72, .95]) B.b(tahta(), .06, .18, w, -.3, dy, 0, 0, .02);
    for (const z of [-w / 2 + .25, w / 2 - .25]) B.b(koyu(), .56, .46, .07, 0, .23, z, 0, 0).b(koyu(), .07, 1.05, .07, -.3, .52, z, 0, 0); return B; };
  M.cop = B => B.c(yesil(), .26, .2, .7, 8, 0, .45, 0).c(koyu(), .28, .28, .06, 8, 0, .82, 0).c(koyu(), .05, .05, .2, 5, 0, .1, 0);
  M.saksi = (B, s) => B.c(W.cm('#b5653c'), .32 * s, .22 * s, .5 * s, 7, 0, .25 * s, 0).g(yesil(), new T3.IcosahedronGeometry(.42 * s, 0), 0, .78 * s, 0);
  // bayrak direği: m bayrak rengi
  M.bayrak = (B, m, h) => B.c(gri(), .05, .07, h, 5, 0, h / 2, 0).g(m, ucgen([[[0, h - .1, 0], [0, h - 1.3, 0], [1.9, h - .7, .2]]]));

  /* ---- sahil ---- */
  // plaj şemsiyesi: iki renkli sekiz dilim
  M.semsiye = (B, m1, m2, r) => {
    const A = [[], []]; for (let i = 0; i < 8; i++){ const a = i * PI / 4, b = (i + 1) * PI / 4; A[i % 2].push([[0, 2.95, 0], [Math.cos(a) * r, 2.3, Math.sin(a) * r], [Math.cos(b) * r, 2.3, Math.sin(b) * r]]); }
    return B.g(m1, ucgen(A[0])).g(m2, ucgen(A[1])).c(ak(), .04, .04, 2.95, 5, 0, 1.47, 0).c(ak(), .08, .02, .16, 5, 0, 3.02, 0);
  };
  // şezlong (başı +z'de kalkık): m havlu rengi
  M.sezlong = (B, m) => { B.b(ak(), .7, .08, 1.35, 0, .32, -.3, 0, .02); const g = W.bx(.7, .08, .8, .02); g.rotateX(-.6); B.g(ak(), g, 0, .54, .68);
    for (const z of [-.85, .25]) for (const x of [-.3, .3]) B.b(gri(), .05, .3, .05, x, .15, z, 0, 0); return B.b(m, .6, .03, 1.2, 0, .375, -.3, 0, 0); };
  // palmiye: eğik gövde, altı sarkık yaprak
  M.palmiye = (B, s) => {
    const mG = W.cm('#8a6a48'), lean = (R() - .5) * .5; let x = 0, y = 0;
    for (let i = 0; i < 4; i++){ const g = cyl((.2 - i * .025) * s, (.24 - i * .025) * s, 1.7 * s, 6); g.rotateZ(-lean * (i + 1) * .35); x += Math.sin(lean * (i + 1) * .35) * .85 * s; y += .82 * s; B.g(mG, g, x, y, 0); x += Math.sin(lean * (i + 1) * .35) * .85 * s; y += .82 * s; }
    for (let i = 0; i < 7; i++){ const a = i * PI * 2 / 7 + R() * .3, g = W.kama(.9 * s, .06 * s, 3.1 * s, .08, 1); g.translate(0, 0, 1.55 * s); g.rotateX(.5 + R() * .25); g.rotateY(a); B.g(yesil(), g, x, y, 0); }
    return B.g(W.cm('#6f5a34'), new T3.IcosahedronGeometry(.3 * s, 0), x, y - .1 * s, 0);
  };
  // cankurtaran kulesi
  M.cankurtaran = B => {
    for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) B.b(tahta(), .16, 3, .16, x, 1.5, z, 0, 0);
    B.b(tahta(), 2.9, .14, 2.9, 0, 3, 0, 0, .03).b(ak(), 2.2, 1.9, 2.2, 0, 4.02, 0, 0, .06).b(cam(), 2.24, .7, 1.4, 0, 4.3, 0, 0, 0).g(kir(), W.yamuk(2.9, .6, 2.9, .3, .3), 0, 5.3, 0);
    for (let k = 0; k < 6; k++) B.b(tahta(), .9, .06, .2, 0, .4 + k * .45, 1.6 + (5 - k) * .28, 0, 0);
    for (const x of [-.45, .45]){ const g = W.bx(.07, 3.5, .07, 0); g.rotateX(-.56); B.g(tahta(), g, x, 1.55, 2.3); }
    return B.c(gri(), .04, .04, 1.6, 5, 0, 6.4, 0).g(kir(), ucgen([[[0, 7.15, 0], [0, 6.55, 0], [.9, 6.85, 0]]]));
  };
  // kayık: m gövde rengi (pruva -z)
  M.kayik = (B, m) => B.b(m, 1.5, .55, 2.2, 0, .1, .4, 0, .08).g(m, W.kama(1.5, .55, 1.7, .08, -1, .6), 0, .1, -1.55).b(tahta(), 1.3, .06, .3, 0, .3, .2, 0, 0).b(tahta(), 1.3, .06, .3, 0, .3, 1, 0, 0);
  M.samandira = B => B.c(kir(), .45, .6, .8, 8, 0, -.3, 0).g(kir(), new T3.ConeGeometry(.45, .9, 8), 0, .55, 0).c(ak(), .47, .47, .16, 8, 0, .02, 0);

  /* ---- çarşı ---- */
  // çizgili tente: sokağa doğru eğimli, ucunda saçak. sd: sokağın hangi yanında (tente -sd yönüne uzanır), w: boyu (z)
  M.tente = (B, m1, m2, w, sd) => {
    const n = 8, dw = w / n;
    for (let i = 0; i < n; i++){ const g = W.bx(2.05, .07, dw + .01, 0); g.rotateZ(sd * .34); B.g(i % 2 ? m2 : m1, g, 0, 0, -w / 2 + dw * (i + .5)); B.b(i % 2 ? m2 : m1, .05, .26, dw + .01, -sd * .98, -.47, -w / 2 + dw * (i + .5), 0, 0); }
    for (const z of [-w / 2 + .1, w / 2 - .1]){ const g = W.bx(2.1, .05, .05, 0); g.rotateZ(sd * .34); B.g(koyu(), g, 0, -.06, z); }
    return B;
  };
  // manav kasası: tahta kasa + ürün. renk: ürün rengi
  M.kasa = (B, renk, x, y, z, ry) => {
    B.b(tahta(), .95, .5, 1.2, x, y + .25, z, ry, .03);
    for (let i = 0; i < 6; i++) B.g(W.cm(renk, .4), new T3.IcosahedronGeometry(.17, 0), x + ((i % 2) - .5) * .4 + (R() - .5) * .08, y + .56, z + (Math.floor(i / 2) - 1) * .36);
    return B;
  };
  M.fici = (B, x, y, z) => B.c(tahta(), .34, .34, .9, 8, x, y + .45, z).c(koyu(), .36, .36, .06, 8, x, y + .22, z).c(koyu(), .36, .36, .06, 8, x, y + .7, z);
  // sokağa gerili üçgen bayraklar (x boyunca)
  M.flamalar = (B, w, y, z) => { const C = [kir(), sari(), W.cm('#3e86b0'), yesil()], T = [[], [], [], []], n = Math.round(w / .8);
    for (let i = 0; i < n; i++){ const x = -w / 2 + (i + .5) * w / n, sag = .5 * (1 - Math.pow(2 * (i + .5) / n - 1, 2)); T[i % 4].push([[x - .3, y - sag, z], [x + .3, y - sag, z], [x, y - sag - .6, z]]); }
    T.forEach((t, i) => B.g(C[i], ucgen(t))); return B; };

  /* ---- gar / metro ---- */
  M.valiz = (B, renk, x, y, z, ry) => B.b(W.cm(renk), .5, .7, .26, x, y + .4, z, ry, .05).b(koyu(), .26, .05, .05, x, y + .8, z, ry, 0).b(koyu(), .52, .05, .28, x, y + .05, z, ry, 0);
  // sarkıt lamba: tavandan y yüksekliğine iner
  M.sarkit = (B, x, y, z, boy) => B.b(koyu(), .04, boy, .04, x, y + boy / 2 + .3, z, 0, 0).g(W.cm('#3f6b62'), new T3.ConeGeometry(.6, .45, 8), x, y + .22, z).c(isik(), .3, .3, .06, 8, x, y - .02, z);
  // otomat / bilet makinesi (yüzü +x)
  M.otomat = (B, renk) => B.b(W.cm(renk), .7, 1.9, 1.1, 0, .95, 0, 0, .05).b(cam(), .06, .9, .8, .36, 1.3, 0, 0, 0).b(koyu(), .06, .3, .7, .36, .45, 0, 0, 0).b(isik(), .06, .12, .7, .36, 1.84, 0, 0, 0);
  // tren burnu için farlar; kapılar (gövde yanında koyu çift kanat)
  M.kapi = (B, x, y, z, h) => { for (const dz of [-.36, .36]) B.b(koyu(), .05, h, .66, x, y, z + dz, 0, 0); return B; };

  /* ---- stadyum ---- */
  // kale (çizgi z = 0'da, file +z yönünde derinleşir)
  M.kale = B => { const m = ak();
    for (const x of [-3.7, 3.7]){ B.b(m, .14, 2.44, .14, x, 1.22, 0, 0, 0).b(m, .08, .08, 2, x, .04, 1, 0, 0); const g = W.bx(.07, 3.1, .07, 0); g.rotateX(.69); B.g(m, g, x, 1.22, 1); }
    B.b(m, 7.5, .14, .14, 0, 2.44, 0, 0, 0).b(m, 7.5, .08, .08, 0, .04, 2, 0, 0);
    for (let x = -3.2; x <= 3.3; x += .8){ const g = W.bx(.03, 3.1, .03, 0); g.rotateX(.69); B.g(gri(), g, x, 1.22, 1); }
    for (let k = 1; k < 4; k++) B.b(gri(), 7.4, .03, .03, 0, 2.44 - k * .61, k * .5, 0, 0);
    return B; };
  // ışık direği: h yüksekliğinde, tepesinde lamba ızgarası (yüzü -z'ye bakar)
  M.projektor = (B, h) => { B.c(gri(), .4, .7, h, 6, 0, h / 2, 0).b(koyu(), 7.4, 4.6, .5, 0, h + 1.6, 0, 0, .06);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) B.b(isik(), 1, 1, .12, -2.8 + i * 1.4, h + .3 + j * 1.3, -.3, 0, 0); return B; };

  /* ---- konser ---- */
  // kafes kule: dört dikme, kuşaklar ve çaprazlar (taban 1.2 x 1.2)
  M.kafes = (B, h, m) => { m = m || gri();
    for (const x of [-.5, .5]) for (const z of [-.5, .5]) B.b(m, .14, h, .14, x, h / 2, z, 0, 0);
    for (let y = 0; y <= h; y += 1.9){ for (const s of [-.5, .5]){ B.b(m, 1.1, .08, .08, 0, y, s, 0, 0).b(m, .08, .08, 1.1, s, y, 0, 0, 0); }
      if (y + 1.9 <= h + .01) for (const s of [-.5, .5]){ const g = W.bx(.07, 2.2, .07, 0); g.rotateZ(.5); B.g(m, g, 0, y + .95, s); const g2 = W.bx(.07, 2.2, .07, 0); g2.rotateX(.5); B.g(m, g2, s, y + .95, 0); } }
    return B; };
  // yatay kafes kiriş (x boyunca, uzunluk w)
  M.kiris = (B, w, m) => { m = m || gri(); for (const y of [-.4, .4]) for (const z of [-.4, .4]) B.b(m, w, .12, .12, 0, y, z, 0, 0);
    for (let x = -w / 2; x <= w / 2 + .01; x += 2){ B.b(m, .08, .9, .08, x, 0, .4, 0, 0).b(m, .08, .9, .08, x, 0, -.4, 0, 0).b(m, .08, .08, .9, x, .4, 0, 0, 0); } return B; };
  M.spot = (B, x, y, z) => B.c(koyu(), .26, .34, .7, 8, x, y, z).c(isik(), .28, .28, .06, 8, x, y - .37, z).b(koyu(), .08, .4, .08, x, y + .5, z, 0, 0);
  // hoparlör kabini: ön yüzü +z, iki koni
  M.hoparlor = (B, w, h, d, x, y, z) => { B.b(koyu(), w, h, d, x, y, z, 0, .06); const r = Math.min(w, h) * .3; for (const k of (w > h * 1.4 ? [-.25, .25] : [0])) B.c(gri(), r, r * .5, .12, 8, x + k * w, y, z + d / 2, 'z'); return B; };
  // davul takımı (seyirciye, +z'ye bakar)
  M.davul = B => { const mD = kir();
    B.c(mD, .56, .56, .5, 10, 0, .58, 0, 'z').c(ak(), .5, .5, .52, 10, 0, .58, 0, 'z');
    for (const x of [-.42, .42]) B.c(mD, .24, .24, .3, 8, x, 1.3, .1).c(ak(), .22, .22, .32, 8, x, 1.3, .1);
    B.c(mD, .34, .34, .6, 8, 1.05, .6, -.3).c(mD, .28, .28, .2, 8, -1, .85, -.2).c(gri(), .04, .04, .8, 5, -1, .4, -.2);
    for (const q of [[-1.5, 1.7, .1], [1.6, 1.8, 0], [-.9, 1.5, .6]]) B.c(sari(), .42, .42, .03, 10, q[0], q[1], q[2]).c(gri(), .03, .03, q[1], 5, q[0], q[1] / 2, q[2]);
    return B; };
  M.mikrofon = (B, x, y, z) => B.c(gri(), .03, .03, 1.5, 5, x, y + .75, z).c(koyu(), .2, .2, .04, 8, x, y + .02, z).g(koyu(), new T3.IcosahedronGeometry(.07, 0), x, y + 1.55, z);
  // festival çadırı: iki renkli piramit çatı, ön açıklık (+z yönüne bakar), tepe bayrağı
  M.cadir = (B, m1, m2) => {
    for (const x of [-3.3, 3.3]) for (const z of [-3.3, 3.3]) B.b(ak(), .14, 3, .14, x, 1.5, z, 0, 0);
    B.b(m2, 7, 3, .08, 0, 1.5, -3.4, 0, 0).b(m2, .08, 3, 6.8, -3.46, 1.5, 0, 0, 0).b(m2, .08, 3, 6.8, 3.46, 1.5, 0, 0, 0).b(tahta(), 6.4, 1, .7, 0, .5, 2.9, 0, .04);
    const c = [[-3.9, 3, -3.9], [3.9, 3, -3.9], [3.9, 3, 3.9], [-3.9, 3, 3.9]], A = [[], []]; for (let i = 0; i < 4; i++) A[i % 2].push([[0, 5.4, 0], c[i], c[(i + 1) % 4]]);
    return B.g(m1, ucgen(A[0])).g(m2, ucgen(A[1])).c(gri(), .04, .04, 1.2, 5, 0, 6, 0).g(m1, ucgen([[[0, 6.6, 0], [0, 6.1, 0], [.9, 6.35, 0]]]));
  };
  // seyirci bariyeri (x boyunca)
  M.bariyer = (B, w) => { for (let x = -w / 2; x < w / 2; x += 2.2){ B.b(gri(), 2.1, .06, .06, x + 1.1, 1.1, 0, 0, 0).b(gri(), 2.1, .06, .06, x + 1.1, .25, 0, 0, 0); for (let k = 0; k <= 6; k++) B.b(gri(), .04, .85, .04, x + .05 + k * .34, .67, 0, 0, 0); B.b(gri(), .06, .06, .7, x + .05, .03, 0, 0, 0); } return B; };
}

// ===== src/14-sehir.js =====
/* ---------- 3D mekân sahneleri (arka plan 'sehir', 'liman', 'stadyum', 'otoyol', 'metro' + satır stili 'sehir') ----------
   Tek renkli (temanın zemin renginin tonları) mekânlar. Sözler 2D tuvalde ya da yazı katmanında değil, mekânın yüzeylerinde
   durur: asfaltta, duvardaki afişte, konteynerde, skor tabelasında, tırın dorsesinde, metro vagonunda… Mekânların kendisi
   14-sehir-dunyalar.js'te kurulur; bu dosya hepsinin ortak işleyişidir:
   - Yüzey: yazının durduğu dikdörtgen (merkez, okuma yönü, yukarı yönü, alan) + kelimelerin geliş biçimi (an) + kameranın o yüzeye
     baktığı durak (a → b: durakta kalınan sürede yavaşça izlenen yol). Yüzey hareketli bir nesnedeyse (uçak, tır, otobüs) durak
     o nesneye göre verilir, kamera onunla birlikte gider.
   - Geliş biçimleri: karaoke (yazı yerinde durur, söylenen kelime parlar), sablon (kelime söylenince basılır), lamel (dönerek gelir),
     boya (soldan sağa rulo), damga (büyükten küçülerek basılır), kayan (tek satır kayar, söylenen kelime ortada), yanson (ışıklı
     tabela gibi kırpışarak yanar). Afişli yüzeylerde kumaş açılır: asagi (çatıdan iner), yukari (tribüne serilir), kepenk (kalkar).
   - Yüzey sırası şarkıya göre karışıktır (şarkının anahtarından tohumlanır: aynı şarkıda hep aynı sıra, sarınca değişmez).
   - Kamera satır başlamadan hemen önce o satırın yüzeyinin karşısında olur; duraklar arasında yay çizerek uçar (metroda düz gider).
     Satırlar çok sıksa kamera yerinde kalır, aynı yüzeydeki yazı değişir.
   Her şey şarkı saatinden (T) hesaplanır: sarma, duraklatma ve uykudan dönüş kendiliğinden doğru olur.
   Diğer 3D sahnelerden farkı: kendi kamerasını kullanır (sözlerin kamerasını izlemez) ve ışıkla gölgelendirilir.
   Mekânlar ilk seçildiklerinde kurulur (açılışta yalnız boş kabukları vardır). */
const SEH = {W: {}, cur: null, plan: null, wref: null, fkey: '', ct: 0, snap: false, port: false, veil: 0, mixRef: null, mixKey: '', mixA: [], mixBase: null, mixV: [], swRef: null, sw: [], autoKey: null, autoL: null, ana: 0, anaV: 0};
const SEH_KINDS = ['sehir', 'liman', 'stadyum', 'otoyol', 'metro', 'sahil', 'carsi', 'gar', 'sahne'];

// Otomatik mekân (arka plan 'mekan'): şarkının temposuna (saniyede kelime) göre üçlü bir takım seçilir; hızlı şarkılar konser
// sahnesi / stadyum / otoyol, ağır şarkılar sahil / liman / gar, ortalar şehir / çarşı / metro. Takımın hangisinden başlanacağı
// şarkının anahtarından gelir (aynı şarkı hep aynı mekânda açılır); art arda iki şarkı aynı mekânda açılmaz.
const SEH_TAKIM = [['sahne', 'stadyum', 'otoyol'], ['sehir', 'carsi', 'metro'], ['sahil', 'liman', 'gar']];
function sehAuto(){
  if (SEH.autoKey === M.key && SEH.autoL) return SEH.autoL;
  if (mode !== 'lyrics' || !words.length) return SEH.autoL || SEH_TAKIM[1];
  const wps = words.length / Math.max(1, words[words.length - 1].t - words[0].t), g = SEH_TAKIM[wps >= 2.4 ? 0 : wps < 1.5 ? 2 : 1];
  let i = strHash(M.key || '') % 3; if (SEH.autoL && g[i] === SEH.autoL[0]) i = (i + 1) % 3;
  SEH.autoKey = M.key; SEH.autoL = [g[i], g[(i + 1) % 3], g[(i + 2) % 3]];
  return SEH.autoL;
}
// Otomatik mekânda değişim anları: ana sahne bölümünün ortası. O sırada sis kapalıdır ve değişim anında iyice bastırır;
// kamera yeni mekânda, sıradaki satırın yüzeyine giden yolun ortasından devam eder. Sisin tam kapalı kaldığı süre 3 sn'den
// kısaysa (ya da karışık düzen kapalıysa) mekân değişmez.
function sehSwaps(){
  sehMix(); if (SEH.swRef === SEH.mixV) return SEH.sw;
  SEH.swRef = SEH.mixV; SEH.sw = SEH.mixV.filter(q => q.b < 1e8 && q.f0 - q.r1 >= 3).map(q => (q.r1 + q.f0) / 2);
  return SEH.sw;
}
// bu andaki mekân: elle seçildiyse o; otomatikte takımın o bölüme düşen üyesi (bkz. sehSwaps)
function sehKindAt(T){
  if (S.bg3 !== 'mekan') return S.bg3;
  const L = sehAuto(); let n = 0;
  if (mode === 'lyrics' && words.length) for (const t of sehSwaps()){ if (T >= t) n++; else break; }
  return L[n % 3];
}
function sehirOn(){ return mode === 'lyrics' && !TH.film && (SEH_KINDS.includes(S.bg3) || S.bg3 === 'mekan') && !!(window.TT && window.KKFONTS) && bg3Init() && !B3.lost; }

// açılışta: her mekân için boş bir grup + ortak ışık, sis ve yazı malzemesi
function sehShells(T3){
  const out = {};
  for (const k of SEH_KINDS){ const grp = new T3.Group(); out[k] = grp; SEH.W[k] = {k, grp, built: false, surf: [], mats: [], ticks: [], sun: [-30, 55, 38], fogD: .0052, lift: 1, shadow: 62}; }
  const env = SEH.env = new T3.Group(); env.visible = false; B3.scene.add(env);
  SEH.hemi = new T3.HemisphereLight(0xffffff, 0x000000, 1.9); env.add(SEH.hemi);
  const sun = SEH.sun = new T3.DirectionalLight(0xffffff, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 260; sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.shadow.radius = 3; env.add(sun); env.add(sun.target);
  SEH.fog = new T3.FogExp2(0, .0052);
  SEH.tm = new T3.MeshBasicMaterial({side: T3.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6});
  SEH.pa = {p: new T3.Vector3(), l: new T3.Vector3(), roll: 0, zl: 1}; SEH.pb = {p: new T3.Vector3(), l: new T3.Vector3(), roll: 0, zl: 1};
  SEH.tc = new T3.Color();
  return out;
}

// zemin taneleri: saydamlık dokusu (yazının üstüne serpilen toz, kum, çakıl)
function sehGrain(T3){
  if (SEH.grain) return SEH.grain;
  const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), R = rngFrom(977);
  q.fillStyle = '#000'; q.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3400; i++){ const x = R() * 256, y = R() * 256, r = .45 + R() * R() * 1.1, v = Math.round(110 + R() * 145); q.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]){ q.beginPath(); q.ellipse(x + ox, y + oy, r, r * (.5 + R() * .5), R() * 3, 0, 6.3); q.fill(); } }
  const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.colorSpace = T3.NoColorSpace; return SEH.grain = t;
}
// kenarları pahlı kutu (low-poly yumuşak görünüm): 6 yüz + 12 kenar şeridi + 8 köşe üçgeni, düz gölgeleme için köşeler yüz başına ayrı.
// tile verilirse yan yüzlerin dokusu boyuta göre tekrar eder (pencere sıraları, karolar), üst-alt ve pah yüzleri düz kalır
function sehBox(T3, w, h, d, tile, r){
  const mn = Math.min(w, h, d);
  if (r == null) r = mn < .14 ? 0 : Math.min(tile ? .35 : .5, mn * (tile ? .08 : .17));
  const a = w / 2, b = h / 2, c = d / 2, P = [], N = [], U = [];
  const tri = (p, q, t, uv) => {
    const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [t[0] - p[0], t[1] - p[1], t[2] - p[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    let L = [p, q, t], V = uv;
    if (n[0] * (p[0] + q[0] + t[0]) + n[1] * (p[1] + q[1] + t[1]) + n[2] * (p[2] + q[2] + t[2]) < 0){ L = [p, t, q]; V = [uv[0], uv[2], uv[1]]; n = [-n[0], -n[1], -n[2]]; }
    for (let i = 0; i < 3; i++){ P.push(L[i][0], L[i][1], L[i][2]); N.push(n[0], n[1], n[2]); U.push(V[i][0], V[i][1]); }
  };
  const quad = (p0, p1, p2, p3, u0, u1, u2, u3) => { tri(p0, p1, p2, [u0, u1, u2]); tri(p0, p2, p3, [u0, u2, u3]); };
  const px = (x, y, z) => [x * a, y * (b - r), z * (c - r)], py = (x, y, z) => [x * (a - r), y * b, z * (c - r)], pz = (x, y, z) => [x * (a - r), y * (b - r), z * c];
  const F = [.004, .004], ru = k => tile ? Math.max(1, Math.round(k / tile)) : 1, rv = ru(h);
  for (const s of [-1, 1]){
    { const k = ru(d); quad(px(s, -1, -1), px(s, -1, 1), px(s, 1, 1), px(s, 1, -1), [0, 0], [k, 0], [k, rv], [0, rv]); }
    { const k = ru(w); quad(pz(-1, -1, s), pz(1, -1, s), pz(1, 1, s), pz(-1, 1, s), [0, 0], [k, 0], [k, rv], [0, rv]); }
    if (tile) quad(py(-1, s, -1), py(1, s, -1), py(1, s, 1), py(-1, s, 1), F, F, F, F); else quad(py(-1, s, -1), py(1, s, -1), py(1, s, 1), py(-1, s, 1), [0, 0], [1, 0], [1, 1], [0, 1]);
  }
  if (r > 0) for (const i of [-1, 1]) for (const j of [-1, 1]){
    quad(px(i, j, 1), px(i, j, -1), py(i, j, -1), py(i, j, 1), F, F, F, F);
    quad(px(i, 1, j), px(i, -1, j), pz(i, -1, j), pz(i, 1, j), F, F, F, F);
    quad(py(1, i, j), py(-1, i, j), pz(-1, i, j), pz(1, i, j), F, F, F, F);
    for (const k of [-1, 1]) tri(px(i, j, k), py(i, j, k), pz(i, j, k), [F, F, F]);
  }
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2));
  return g;
}
// ton rengine doğal renk verir: renk tonu ve doygunluk doğal renkten, açıklık (yazının okunması için) tondan gelir; kl > 0 ise açıklık da doğal renge yaklaşır
function sehTint(tone, col, k, kl){
  const H = h => { const r = parseInt(h.slice(1, 3), 16) / 255, g = parseInt(h.slice(3, 5), 16) / 255, b = parseInt(h.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(hh * 60 + 360) % 360, s, l]; };
  const A = H(tone), B = H(col), hh = B[1] < .04 ? A[0] : B[0], ss = clamp(B[1] * (.55 + .45 * k), 0, 1), l = clamp(lerp(A[2], B[2], kl || 0), .16, .72);   // çok açık ya da çok koyu temada renk kaybolmasın
  const c = (1 - Math.abs(2 * l - 1)) * ss, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2, q = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
  const out = '#' + q.map(v => Math.round(clamp(v + m, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
  return mixHex(tone, out, k);
}

// aynı malzemeli parçaları tek geometride birleştirir (yüzlerce bina tek çizim çağrısı)
function sehMerge(T3, list){
  let nv = 0, ni = 0;
  for (const [gm] of list){ nv += gm.attributes.position.count; ni += gm.index ? gm.index.count : gm.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  const v = new T3.Vector3(), nm = new T3.Matrix3(); let vo = 0, io = 0;
  for (const [gm, m] of list){
    const p = gm.attributes.position, n = gm.attributes.normal, u = gm.attributes.uv; nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++){
      v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, (vo + i) * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(nor, (vo + i) * 3);
      if (u){ uv[(vo + i) * 2] = u.getX(i); uv[(vo + i) * 2 + 1] = u.getY(i); }
    }
    if (gm.index) for (let i = 0; i < gm.index.count; i++) idx[io++] = gm.index.getX(i) + vo; else for (let i = 0; i < p.count; i++) idx[io++] = vo + i;
    vo += p.count; gm.dispose();
  }
  const o = new T3.BufferGeometry();
  o.setAttribute('position', new T3.BufferAttribute(pos, 3)); o.setAttribute('normal', new T3.BufferAttribute(nor, 3)); o.setAttribute('uv', new T3.BufferAttribute(uv, 2));
  o.setIndex(new T3.BufferAttribute(idx, 1));
  return o;
}

// mekânı kurar: kurucuya (dnSehir, dnLiman…) yardımcıları verir, sonunda aynı malzemeli parçaları birleştirir
function sehBuild(W){
  const T3 = window.THREE, grp = W.grp;
  B3.r.shadowMap.enabled = true; B3.r.shadowMap.type = T3.PCFSoftShadowMap;
  W.R = rngFrom(11 + strHash(W.k));
  W.off = k => ({polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k});
  W.at = (x, y, z, ry) => { const m = new T3.Matrix4(); if (ry) m.makeRotationY(ry); return m.setPosition(x, y, z); };
  // malzeme: renk tarifiyle. kD: koyu temada yazı rengine karışım, kL: diğerlerinde yazı renginden uzağa karışım;
  // mix: ['fg' | 'ac', oran] o tonun üstüne yazı ya da vurgu rengi karıştırır. noCast: gölge düşürmez (zemin, çizgi, kumaş)
  W.mat = (kD, kL, o, mix, noCast) => { const m = new T3.MeshStandardMaterial(Object.assign({roughness: .9, metalness: 0}, o)); m.userData.L = []; m.userData.noCast = !!noCast; W.mats.push({m, kD, kL, mix}); return m; };
  W.putM = (m, gm, mtx) => { m.userData.L.push([gm, mtx]); };
  W.put = (m, gm, x, y, z, ry) => W.putM(m, gm, W.at(x, y, z, ry));
  W.bx = (w, h, d, r) => sehBox(T3, w, h, d, 0, r);
  // yapılar (bina, duvar, tribün, konteyner…) keskin kenarlı kalır; yalnız küçük nesnelerin kenarı hafif pahlıdır
  W.box = (m, w, h, d, x, y, z, ry) => W.put(m, W.bx(w, h, d, Math.max(w, h, d) > 6 ? 0 : Math.min(.1, Math.min(w, h, d) * .12)), x, y, z, ry);
  // doğal renk: malzemenin tonuna renk verir (ayar: mekanrenk). k: renk oranı, kl: açıklığın da doğal renge yaklaşma oranı (yazı taşıyan yüzeyde 0)
  W.renk = (m, col, k, kl) => { const q = W.mats.find(x => x.m === m); if (q){ q.col = col; q.ck = k == null ? .85 : k; q.cl = kl || 0; } return m; };
  W.lp = o => Object.assign({flatShading: true, roughness: 1}, o);
  // low-poly parçalar. kisi: ayakta insan (m: [gövde, bacak, ten]), agac, kaya, bulut, tepe
  // low-poly biçimler: yamuk (üstü daralan kutu), kama (bir ucuna doğru sivrilen kutu: burun, pruva), teker
  const sek = (g, fn) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++){ const v = fn(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, v[0], v[1], v[2]); } g.computeVertexNormals(); return g; };
  W.yamuk = (w, h, d, kx, kz, r) => sek(sehBox(T3, w, h, d, 0, r), (x, y, z) => { const t = (y + h / 2) / h; return [x * lerp(1, kx, t), y, z * lerp(1, kz == null ? 1 : kz, t)]; });
  W.kama = (w, h, d, k, dir, lift, r) => sek(sehBox(T3, w, h, d, 0, r), (x, y, z) => { const t = dir < 0 ? (d / 2 - z) / d : (z + d / 2) / d; return [x * lerp(1, k, t), y < 0 && lift ? y * (1 - lift * t) : y, z]; });
  W.teker = (r, w) => { const g = new T3.CylinderGeometry(r, r, w, 8); g.rotateZ(Math.PI / 2); return g; };
  // otomobil: gövde, camlı kabin, tekerler. yan: true ise boyu x ekseninde. {g: gövde, c: cam, k: koyu} parça listeleri döner
  W.oto = (yan, van) => {
    const o = {g: [], c: [], k: []}, P = (L, g, x, y, z) => { if (yan){ g.rotateY(Math.PI / 2); L.push([g, W.at(z, y, -x)]); } else L.push([g, W.at(x, y, z)]); };
    if (van){ P(o.g, W.bx(2, 1.9, 4.6), 0, 1.5, 1.2); P(o.g, W.bx(2, .9, 2), 0, 1, -2.2); P(o.c, W.yamuk(1.9, .9, 1.7, .9, .7), 0, 1.9, -2.1);
      for (const x of [-.98, .98]) for (const z of [-2.2, 2.2]) P(o.k, W.teker(.46, .34), x, .46, z); return o; }
    P(o.g, W.bx(1.9, .62, 4.3), 0, .68, 0); P(o.g, W.kama(1.8, .3, 1.2, .8, -1), 0, 1.02, -1.55); P(o.c, W.yamuk(1.74, .6, 2.3, .8, .66), 0, 1.28, .25); P(o.g, W.bx(1.36, .07, 1.5, .02), 0, 1.6, .25);
    for (const x of [-.94, .94]) for (const z of [-1.35, 1.4]) P(o.k, W.teker(.37, .3), x, .37, z);
    return o;
  };
  // kırma çatı: taban w x d, yükseklik h; mahya uzun kenar boyunca, uçları içeri çekik
  W.cati = (m, w, d, h, x, y, z, ry, ins) => {
    const lz = d >= w, a = (lz ? w : d) / 2, b = (lz ? d : w) / 2, e = b - (ins == null ? Math.min(b * .5, a * .8) : ins), P = [];
    const V = (u, yy, v) => lz ? [u, yy, v] : [v, yy, u], c = [0, h * .3, 0];
    const tri = (p, q, t) => { const n = [(q[1] - p[1]) * (t[2] - p[2]) - (q[2] - p[2]) * (t[1] - p[1]), (q[2] - p[2]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[2] - p[2]), (q[0] - p[0]) * (t[1] - p[1]) - (q[1] - p[1]) * (t[0] - p[0])];
      const out = n[0] * (p[0] - c[0]) + n[1] * (p[1] - c[1]) + n[2] * (p[2] - c[2]) >= 0; for (const k of (out ? [p, q, t] : [p, t, q])) P.push(k[0], k[1], k[2]); };
    const A = V(-a, 0, -b), B = V(a, 0, -b), C = V(a, 0, b), D = V(-a, 0, b), E = V(0, h, -e), F = V(0, h, e);
    tri(A, D, F); tri(A, F, E); tri(B, C, F); tri(B, F, E); tri(A, B, E); tri(D, C, F);
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); g.setAttribute('uv', new T3.Float32BufferAttribute(new Float32Array(P.length / 3 * 2).fill(.004), 2));
    W.put(m, g, x, y, z, ry); return g;
  };
  W.halk = () => ({g: ['#3e6fb0', '#d0a040', '#c0503e', '#3f9a7a', '#e8e0d0'].map((c, i) => W.renk(W.mat(.16 + i * .04, .2 + i * .1, W.lp()), c, .9, .3)), b: W.renk(W.mat(.3, .7, W.lp()), '#2f3540'), t: W.renk(W.mat(.36, .1, W.lp()), '#e0b090', .9, .4)});
  W.kisi = (H, x, y, z, ry, s, put) => {
    s = s || .92 + W.R() * .18; const mg = H.g[Math.floor(W.R() * H.g.length)], base = W.at(x, y, z, ry || 0);
    const P = (mm, gm, lx, ly, lz) => { gm.scale(s, s, s); const mt = base.clone().multiply(new T3.Matrix4().makeTranslation(lx * s, ly * s, lz * s)); if (put) put(mm, gm, mt); else W.putM(mm, gm, mt); };
    for (const dx of [-.11, .11]) P(H.b, new T3.CylinderGeometry(.1, .08, .82, 5), dx, .41, 0);
    P(mg, new T3.CylinderGeometry(.17, .25, .72, 6), 0, 1.16, 0);
    for (const dx of [-.29, .29]){ const g = new T3.CylinderGeometry(.065, .055, .62, 4); g.rotateZ(dx * .5); P(mg, g, dx, 1.14, 0); }
    P(H.t, new T3.IcosahedronGeometry(.17, 0), 0, 1.72, 0);
  };
  // oturan / kalabalıktaki insan: gövde + baş
  W.otur = (H, x, y, z) => { const mg = H.g[Math.floor(W.R() * H.g.length)]; W.put(mg, new T3.CylinderGeometry(.19, .27, .7, 5), x, y + .35, z, W.R() * 6); W.put(H.t, new T3.IcosahedronGeometry(.17, 0), x, y + .88, z); };
  // yürüyen insan: iki nokta arasında gider gelir
  W.yaya = (H, x0, y, z0, x1, z1, v, ph) => {
    const L = new Map(), gq = new T3.Group(); grp.add(gq);
    W.kisi(H, 0, 0, 0, 0, 0, (mm, gm, mt) => { if (!L.has(mm)) L.set(mm, []); L.get(mm).push([gm, mt]); });
    for (const [mm, parts] of L) W.mesh(mm, parts, gq);
    const len = Math.hypot(x1 - x0, z1 - z0) || 1;
    W.tick((T, ct) => { const u = (ct * v + ph) % (2 * len), k = (u < len ? u : 2 * len - u) / len; gq.position.set(lerp(x0, x1, k), y + Math.abs(Math.sin(ct * v * 3.2 + ph)) * .05, lerp(z0, z1, k)); gq.rotation.z = Math.sin(ct * v * 3.2 + ph) * .04; });
  };
  W.bulutM = () => W.renk(W.mat(.3, 0, W.lp(), null, true), '#ffffff', .85, .8);
  W.agac = (mG, mY, x, y, z, s) => { s = s || 1; const R = W.R;
    W.put(mG, new T3.CylinderGeometry(.22 * s, .34 * s, 3 * s, 5), x, y + 1.5 * s, z);
    for (let i = 0; i < 3; i++){ const g = new T3.IcosahedronGeometry((1.9 - i * .35) * s, 0); g.scale(1, .82, 1); g.rotateY(R() * 6); W.put(mY, g, x + (R() - .5) * 1.2 * s, y + (3.4 + i * 1.35) * s, z + (R() - .5) * 1.2 * s); } };
  W.kaya = (m, x, y, z, s) => { const g = new T3.DodecahedronGeometry(s, 0); g.scale(1, .6 + W.R() * .3, .8 + W.R() * .4); g.rotateY(W.R() * 6); W.put(m, g, x, y + s * .25, z); };
  W.bulut = (m, x, y, z, s) => { const R = W.R; for (let i = 0; i < 4; i++){ const g = new T3.IcosahedronGeometry((5 + R() * 4) * s, 0); g.scale(1.5, .55, 1); g.rotateY(R() * 6); W.put(m, g, x + (i - 1.5) * 7 * s + R() * 3, y + (R() - .5) * 2.4 * s, z + (R() - .5) * 6 * s); } };
  W.tepe = (m, x, y, z, r, h) => { const g0 = new T3.ConeGeometry(r, h, 7, 2), p = g0.attributes.position, hs = (a, b) => { const q = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return q - Math.floor(q); };
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) < h * .2){ const k = .78 + hs(Math.round(p.getX(i) * 50) + x, Math.round(p.getZ(i) * 50) + z) * .34; p.setXYZ(i, p.getX(i) * k, p.getY(i) + (k - .95) * h * .5, p.getZ(i) * k); }
    const g = g0.toNonIndexed(); g.computeVertexNormals(); g.rotateY(W.R() * 6); W.put(m, g, x, y + h / 2, z); };
  // döşemeli kutu: yan yüzlerin dokusu boyuta göre tekrar eder (pencere sıraları, karolar), üst ve alt yüz düz kalır
  W.tbox = (w, h, d, tile) => sehBox(T3, w, h, d, tile, 0);
  W.flat = (m, w, l, x, y, z) => { const gm = new T3.PlaneGeometry(w, l); gm.rotateX(-Math.PI / 2); W.put(m, gm, x, y, z); };
  // hareketli parça: kendi ağ örgüsü (birleştirilmez)
  W.mesh = (m, parts, parent, cast) => { const o = new T3.Mesh(sehMerge(T3, parts), m); o.castShadow = cast !== false; o.receiveShadow = true; (parent || grp).add(o); return o; };
  W.basis = (o, c, r, u) => { const rv = new T3.Vector3().fromArray(r).normalize(), uv = new T3.Vector3().fromArray(u).normalize();
    o.quaternion.setFromRotationMatrix(new T3.Matrix4().makeBasis(rv, uv, new T3.Vector3().crossVectors(rv, uv))); o.position.fromArray(c); return o; };
  // afiş: c kumaşın sabit kenarının ortası, r okuma yönü, u açılma yönünün tersi (kumaş -u'ya doğru açılır).
  // mode: 'asagi' çubuktan aşağı iner (alt ucunda rulo), 'yukari' alttan yukarı serilir, 'kepenk' yazının önünü kapatır ve kalkar
  W.banner = (c, r, u, w, H, mCloth, mDark, mode, parent) => {
    const gq = W.basis(new T3.Group(), c, r, u); (parent || grp).add(gq);
    const cg = new T3.PlaneGeometry(w, H); cg.translate(0, -H / 2, 0);
    const cloth = new T3.Mesh(cg, mCloth); cloth.receiveShadow = true; gq.add(cloth);
    let roll = null;
    if (mode !== 'yukari'){
      const bg = new T3.BoxGeometry(w + .6, .35, .35); const bar = new T3.Mesh(bg, mDark); bar.position.z = .16; bar.castShadow = true; gq.add(bar);
      const rg = new T3.CylinderGeometry(.34, .34, w + .6, 14); rg.rotateZ(Math.PI / 2); roll = new T3.Mesh(rg, mDark); roll.position.z = .34; roll.castShadow = true; gq.add(roll);
    }
    return {cloth, roll, H, mode: mode || 'asagi'};
  };
  // yüzey. k: ad, an: geliş biçimi, c/r/u: merkez, okuma yönü, yukarı yönü, w/h: alan, rows: en çok satır, dim: söylenmemiş kelimenin
  // saydamlığı, st: durak {a, b, zl, roll}, o: {ban: afişler, parent: bağlı olduğu nesne, wp: dikey ekranda alan genişliği, rel: durak bu nesneye göre}
  W.yuzey = (k, an, c, r, u, w, h, rows, dim, st, o) => {
    o = o || {}; const gq = W.basis(new T3.Group(), c, r, u); (o.parent || grp).add(gq);
    const sf = {k, an, grp: gq, w, wp: o.wp || w, h, rows, dim, st, rel: o.rel || null, ban: o.ban || [], ts: [], key: '', lines: [], cur: null, rowW: 0, lw: w};
    // toz: yazı zemine yazılıysa üstüne zeminin kendi renginde ince taneler serpilir (yazı toprağın, kumun, taşın içindeymiş gibi durur)
    if (o.toz){ const q = W.mats.find(x => x.m === o.toz), tx = sehGrain(T3); const mm = new T3.MeshStandardMaterial({roughness: 1, metalness: 0, transparent: true, opacity: .6, depthWrite: false, alphaMap: tx, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8});
      mm.userData.L = []; W.mats.push({m: mm, kD: q.kD, kL: q.kL, mix: q.mix, src: q});
      const gm = new T3.PlaneGeometry(w * 1.06, h * 1.1), uv = gm.attributes.uv, tl = clamp(h * .4, 1.5, 4), rx = w / tl, ry = h / tl; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
      const pl = new T3.Mesh(gm, mm); pl.position.z = .1; pl.renderOrder = 3; pl.receiveShadow = true; gq.add(pl); sf.toz = pl; }
    sf.tur = o.tur || SEH_TUR[W.k + ':' + k] || ''; if (sf.tur === 'tabela3b') sf.an = 'yanson';   // 'tabela3b': kabartma (3B) harfli dükkân tabelası, 'reklam': afiş/pano reklam yazısı, 'kagit': kâğıda yazar gibi
    W.surf.push(sf); return sf;
  };
  W.tick = fn => W.ticks.push(fn);
  sehModeller(T3, W);
  ({sehir: dnSehir, liman: dnLiman, stadyum: dnStadyum, otoyol: dnOtoyol, metro: dnMetro, sahil: dnSahil, carsi: dnCarsi, gar: dnGar, sahne: dnSahne})[W.k](T3, W);
  for (const q of W.mats){ const m = q.m; if (!m.userData.L.length) continue;
    const o = new T3.Mesh(sehMerge(T3, m.userData.L), m); o.castShadow = !m.userData.noCast; o.receiveShadow = true; grp.add(o); m.userData.L = []; }
  W.built = true;
}

// karışık düzen (S.sehMix): şarkı bölümlere ayrılır; bir bölümün satırları mekânın yüzeylerinde, sonrakinin satırları ana sahnede
// (2D kinetik yazı) oynar. Ana sahne bölümünde mekân kaybolmaz: sis yoğunlaşır, kamera bir yüzeyden sonrakine sisin içinden
// yavaşça süzülür, kinetik yazı o sisin önünde akar; bölüm biterken sis açılır ve kamera yeni yüzeyin karşısına iner.
// Bölüm sınırı iki satır arasında geçişe vakit olan yere konur; nakarat ana sahneye çekilir (gösterişli stiller orada).
// Sonuç şarkının anahtarından tohumlanır: aynı şarkıda hep aynı bölümler.
function sehMix(){
  // zamansız (tahmini akan, tıklamayla düzeltilen) sözlerde karışık düzen kapalı: satır zamanları kesin değilken geçiş kurulmaz
  const est = !!(PL && PL.key === M.key), ls = [];
  lineWords.forEach((lw, li) => { if (lw && lw.length) ls.push({li, t0: lw[0].t, tl: lw[lw.length - 1].t, t1: lw[lw.length - 1].t + .45}); });
  const key = [M.key || '', S.bg3, S.sehMix ? 1 : 0, est ? 1 : 0, ls.length].join('|');
  if (SEH.mixRef === words && SEH.mixKey === key) return SEH.mixA;
  let A;
  // aynı şarkıda kelime zamanları yenilenirse (kelime senkronu, kaydırma) bölümler yerinde kalır: şarkı ortasında satır taraf değiştirmez
  if (SEH.mixKey === key && SEH.mixBase) A = SEH.mixBase.slice();
  else {
    A = []; const R = rngFrom(strHash((M.key || '') + 'karma') ^ 0x71C3);
    let place = true, seg0 = ls.length ? ls[0].t0 : 0, target = 12 + R() * 8;
    ls.forEach((l, k) => {
      const pv = ls[k - 1];
      if (pv && S.sehMix && !est){
        // geçişe yetecek boşluk yoksa bölüm sürer (zorla geçilmez): ana sahneye .6 sn, mekâna 1 sn (sis açılır, kamera iner, eski yazı söner)
        const gap = l.t0 - pv.t1, dur = pv.t1 - seg0, need = place ? .6 : 1, ch = place && isChorusLi(l.li) && !isChorusLi(pv.li);
        if (gap >= need && (dur >= target || (dur >= target * .5 && (gap >= 2.5 || ch)))){ place = !place; seg0 = l.t0; target = place ? 12 + R() * 8 : 9 + R() * 7; }
      }
      A[l.li] = place;
    });
    SEH.mixBase = A.slice();
  }
  // senkron koruması: geçiş pencereleri satır zamanlarından kurulur ve denetlenir; bir kelimenin söylendiği anı örtecek
  // bölüm mekâna geri çevrilir (o satırlar yüzeyde oynar), kalan bölümler yeniden kurulur
  let veils = [];
  for (let pass = 0; pass < 16; pass++){
    veils = sehWindows(ls, A); const bad = veils.find(q => !sehSegOk(q));
    if (!bad) break;
    for (const l of ls) if (l.li >= bad.liM && l.li <= bad.liE) A[l.li] = true;
    diag('km', {li: bad.liM, e: bad.liE});
  }
  diag('kmp', {v: veils.map(q => [q.liM, q.liE, +q.r0.toFixed(2), +q.r1.toFixed(2), q.b < 1e8 ? +q.f0.toFixed(2) : -1, q.b < 1e8 ? +q.f1.toFixed(2) : -1])});
  SEH.mixRef = words; SEH.mixKey = key; SEH.mixA = A; SEH.mixV = veils; SEH.plan = null;
  return A;
}
// ana sahne bölümleri ve geçiş pencereleri. a / aw: önceki mekân satırının bitişi / son kelimesi; m0: bölümün ilk kelimesi;
// e / ew: bölümün bitişi / son kelimesi; b: dönülen mekân satırının ilk kelimesi (yoksa şarkı ana sahnede biter)
function sehWindows(ls, A){
  const out = []; let seg = null, lastP = null;
  for (const l of ls){
    if (A[l.li] === false){
      if (!seg){ seg = {a: lastP ? lastP.t1 : -1e9, aw: lastP ? lastP.tl : -1e9, m0: l.t0, liM: l.li, b: 1e9, liB: -1}; out.push(seg); }
      seg.e = l.t1; seg.ew = l.tl; seg.liE = l.li;
    } else { if (seg){ seg.b = l.t0; seg.liB = l.li; seg = null; } lastP = l; }
  }
  for (const q of out){
    q.r0 = Math.max(q.a - .15, q.m0 - 1.7); q.r1 = Math.max(q.r0 + .8, q.m0 - .1);   // sis kapanır: son mekân kelimesinden en az .3 sn sonra başlar
    q.f1 = q.b - .35; q.f0 = Math.max(q.b - 2.4, q.ew + .35);                          // sis açılır: son kelime en az .35 sn tam görünür, mekân satırından .35 sn önce biter
  }
  return out;
}
// bölüm senkronu bozmadan oynar mı: sis yalnız kelimelerin arasında kapanır ve açılır
function sehSegOk(q){
  if (q.e - q.m0 < 2.5) return false;                         // bölüm geçişe değmeyecek kadar kısa
  if (q.aw > -1e8 && q.r0 < q.aw + .25) return false;         // son mekân kelimesi söylenirken sis bastırmaz
  if (q.b > 1e8) return true;                                 // şarkı ana sahnede bitiyor: dönüş yok
  if (q.f1 - q.f0 < .7) return false;                         // dönüşte sisin açılmasına ve eski yazının sönmesine vakit yok
  if (q.r1 > q.f0) return false;                              // sis tam kapanmadan açılmaya başlıyor
  return true;
}
// satır mekânın yüzeyinde mi (değilse ana sahnede, kendi kinetik stiliyle)
function sehIsPlace(li){ return sehMix()[li] !== false; }
// Geçişler (plan.veils): her ana sahne bölümü için {r0, r1: sisin kapandığı aralık, f0, f1: açıldığı aralık}.
// Kapanış bölümün ilk kelimesine, açılış dönülen mekân satırına yaslanır: arada boş ekran kalmaz. Aradaki boşluk uzunsa
// mekân o süre görünür kalır (son satır yüzeyinde), sis ancak ana sahnenin ilk kelimesinden hemen önce bastırır.
const sehSm = x => { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
function sehVeil(T){
  let v = 0;
  for (const q of SEH.plan.veils){ if (T < q.r1) break; if (T < q.f0) v = 1; }   // geçiş efekti yok: mekân ↔ ana sahne arası doğrudan kesme
  return v;
}
// ana sahnenin yazısının görünürlüğü: mekâna dönülürken sis açıldıkça söner (mekânın yazısıyla üst üste binmez)
function sehOut(T){
  if (!SEH.cur || !SEH.plan) return 1;
  for (const q of SEH.plan.veils) if (T >= q.f0 && T <= q.b + 1.2) return 0;
  return 1;
}
// geçişte renkler: sis kapanırken mekân, gelen ana sahne satırının renklerine; açılırken dönülen mekân satırının renklerine
// kademeli boyanır (nakarat ters renkle geldiğinde zemin bir anda değişmez)
function sehPal(T, P){
  for (const q of SEH.plan.veils){
    if (T < q.r0) break;
    let o = null, k = 0;
    if (T < q.m0 && q.liM >= 0){ o = pal(q.liM); k = sehSm((T - q.r0) / (q.r1 - q.r0)); }
    else if (T >= q.f0 && T < q.b && q.liB >= 0){ o = pal(q.liB); k = sehSm((T - q.f0) / (q.f1 - q.f0)); }
    if (o && k > 0) return {bg: mixHex(P.bg, o.bg, k), fg: mixHex(P.fg, o.fg, k), ac: mixHex(P.ac, o.ac, k)};
  }
  return P;
}

// şarkının planı: her satırın yüzeyi (karışık sırada) ve kameranın durak ziyaretleri. Sözler ya da mekân değişince yeniden kurulur.
function sehPlan(W){
  const ls = [], NS = W.surf.length, R = rngFrom(strHash((M.key || '') + W.k) ^ 0x5E41);
  const mix = sehMix(), veils = SEH.mixV;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length || mix[li] === false) return; // ana sahne satırı yüzeye yazılmaz
    const l = {li, lw, t0: lw[0].t, t1: lw[lw.length - 1].t + .45};
    l.seg = veils.find(q => q.liB === li) || null;      // ana sahne bölümünden dönülen satır
    ls.push(l);
  });
  let s = Math.floor(R() * NS), pvS = -1, st0 = ls.length ? ls[0].t0 : 0, cnt = 0; const vis = [];
  ls.forEach((l, k) => {
    const pv = ls[k - 1];
    if (!pv) l.fresh = true;
    else { // kameranın yola çıkacak vakti varsa başka bir yüzeye geçilir; satırlar sıkışıksa aynı yüzeyde kalınır
      const win = l.t0 - .3 - pv.t1;
      if (l.seg || win >= 1.8 || (win >= 1.2 && (cnt >= 3 || l.t0 - st0 >= 10))){
        const c = []; for (let i = 0; i < NS; i++) if (i !== s && i !== pvS) c.push(i); // son iki yüzey yeniden gelmez
        pvS = s; s = c[Math.floor(R() * c.length)]; l.fresh = true; st0 = l.t0; cnt = 0;
      }
    }
    cnt++; l.s = s;
    if (l.fresh){ if (l.seg && vis.length) vis[vis.length - 1].glide = l.seg; vis.push({s, arr: l.t0 - .35, dep: l.t1}); } else vis[vis.length - 1].dep = l.t1;
  });
  for (const sf of W.surf){ sf.lines = []; sf.key = '?'; }
  for (const l of ls){ const sf = W.surf[l.s], pv = sf.lines[sf.lines.length - 1]; l.tSwap = l.fresh ? (pv ? Math.min(l.t0 - 2, pv.t1 + 2.5) : -1e9) : l.t0 - .25; sf.lines.push(l); }
  SEH.plan = {vis, W, veils}; SEH.wref = words;
}
// durağın kamera duruşu: d (0…1) durakta geçen sürenin oranı; hareketli yüzeyde konumlar nesneyle birlikte kayar
function sehPose(W, i, d, o){
  const sf = W.surf[i], st = sf.st;
  for (let k = 0; k < 3; k++){ o.p.setComponent(k, lerp(st.a[0][k], st.b[0][k], d)); o.l.setComponent(k, lerp(st.a[1][k], st.b[1][k], d)); }
  if (sf.rel){ o.p.add(sf.rel.position); o.l.add(sf.rel.position); }
  o.roll = st.roll ? lerp(st.roll[0], st.roll[1], d) : 0; o.zl = st.zl || 1;
  return o;
}
// kameranın T anındaki duruşu (SEH.pa'ya yazılır): durakta yavaş kayma, duraklar arasında yay
function sehCam(W, T){
  const vis = SEH.plan.vis, A = SEH.pa, B = SEH.pb; if (!vis.length) return sehPose(W, 0, 0, A);
  let i = -1; for (let k = 0; k < vis.length; k++){ if (vis[k].arr <= T) i = k; else break; }
  if (i < 0) return sehPose(W, vis[0].s, 0, A);
  const v = vis[i], nx = vis[i + 1];
  if (T <= v.dep || !nx) return sehPose(W, v.s, clamp((T - v.arr) / Math.max(.5, v.dep - v.arr), 0, 1), A);
  // uzun arada kamera durakta bekler, yola 6 sn kala çıkar; ana sahne bölümünde sis kapanırken kalkar
  const t0 = v.glide ? Math.max(v.dep - .2, v.glide.r0) : Math.max(v.dep, nx.arr - 6);
  sehPose(W, v.s, 1, A); if (T <= t0) return A;
  sehPose(W, nx.s, 0, B);
  let q;
  if (v.glide){
    // üç evre, hızı kesintisiz: kalkış (sis kapanırken belirgin bir hamle), sisin içinde ağır süzülüş, iniş (sis açılırken
    // yolun yarısı: mekân kamera hareket hâlindeyken görünür). Her evre yükselip alçalan bir hız tümseği, süzülüş sabit hız.
    const D = Math.max(.4, nx.arr - t0), x = clamp(T - t0, 0, D), p1 = Math.min(2.2, D * .35), p3 = Math.min(3, D * .45);
    const R = u => u <= 0 ? 0 : u >= 1 ? 1 : u - Math.sin(u * 6.2832) / 6.2832;
    q = .26 * R(x / p1) + .2 * (x / D) + .54 * R((x - (D - p3)) / p3);
  } else { q = clamp((T - t0) / Math.max(.2, nx.arr - t0), 0, 1); q = q * q * q * (q * (6 * q - 15) + 10); }
  const cx = (A.p.x + B.p.x) / 2, cz = (A.p.z + B.p.z) / 2, top = Math.max(A.p.y, B.p.y);
  const cy = W.lift ? top + Math.min(40, .35 * Math.hypot(B.p.x - A.p.x, B.p.z - A.p.z)) * W.lift : (A.p.y + B.p.y) / 2; // kapalı mekânda (lift 0) düz çizgi
  const a = (1 - q) * (1 - q), b = 2 * q * (1 - q), c = q * q;
  A.p.set(a * A.p.x + b * cx + c * B.p.x, a * A.p.y + b * cy + c * B.p.y, a * A.p.z + b * cz + c * B.p.z);
  A.l.lerp(B.l, q); A.roll = lerp(A.roll, B.roll, q); A.zl = lerp(A.zl, B.zl, q);
  return A;
}

// yüzeyin yazısı: kelimeler alana en büyük sığacak sayıda satıra bölünür; her kelime ayrı yazı nesnesi (rengi ve saydamlığı ayrı)
function sehText(sf, l){
  for (const o of sf.ts){ sf.grp.remove(o.m); o.m.dispose(); if (o.dp) for (const d of o.dp){ sf.grp.remove(d); d.dispose(); } }
  sf.ts = []; if (!l){ if (sf.bar){ sf.grp.remove(sf.bar); sf.bar.geometry.dispose(); sf.bar = null; } if (sf.nb){ sf.grp.remove(sf.nb); sf.nb.geometry.dispose(); sf.nb = null; } return; }
  if (sf.bar){ sf.grp.remove(sf.bar); sf.bar.geometry.dispose(); sf.bar = null; }
  if (sf.nb){ sf.grp.remove(sf.nb); sf.nb.geometry.dispose(); sf.nb = null; }
  const font = sehFontOf(sf); g.font = font;
  const ws = l.lw.map(w => ({w, wd: Math.max(1, g.measureText(w.text).width)})), SP = 26, LH = 96, [fa] = fbMet(font), W0 = sf.lw * .9;   // kenarlarda pay kalır
  let best = null;
  for (let rows = 1; rows <= Math.min(sf.rows, ws.length); rows++){ // kayan yazı tek satırdır: genişliğe değil yüksekliğe sığar, taşan kısım kayar
    const tot = ws.reduce((q, x) => q + x.wd, 0) + SP * (ws.length - 1), out = [[]]; let run = 0;
    for (const x of ws){
      if (out[out.length - 1].length && out.length < rows && run + x.wd / 2 > tot / rows * out.length) out.push([]);
      out[out.length - 1].push(x); run += x.wd + SP;
    }
    const rw = out.map(r => r.reduce((q, x) => q + x.wd, 0) + SP * (r.length - 1)), sc = Math.min(W0 / Math.max(...rw), sf.h / (out.length * LH));   // her yüzeyde (kayan şeritler dahil) satır genişliğe de sığar
    if (!best || sc > best.sc * 1.04) best = {sc, out, rw};
  }
  const {sc, out, rw} = best, n = out.length; sf.rowW = rw[0] * sc;
  if (sf.tur === 'reklam'){   // reklam yazısı: altında söylendikçe uzayan vurgu çizgisi
    const T3 = window.THREE, bw = Math.max(...rw) * sc, bh = Math.max(.04, 100 * sc * .07), gm = new T3.PlaneGeometry(bw, bh); gm.translate(bw / 2, 0, 0);
    sf.bar = new T3.Mesh(gm, new T3.MeshBasicMaterial({transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6})); sf.bar.renderOrder = 2;
    sf.bar.position.set(-bw / 2, -n / 2 * LH * sc - bh * .2, .06); sf.grp.add(sf.bar); }
  out.forEach((r, k) => {
    let x = -rw[k] * sc / 2; const cy = ((n - 1) / 2 - k) * LH * sc, base = cy - fa * sc * .36;
    for (const o of r){
      const t = new window.TT.Text();
      t.text = o.w.text; t.font = fontUrl(font); t.fontSize = 100 * sc; t.anchorX = 'left'; t.anchorY = 'bottom-baseline';
      t.material = SEH.tm; t.color = new window.THREE.Color(1, 1, 1); t.frustumCulled = false; t.renderOrder = 2; t.fillOpacity = 0;
      t.position.set(x, base, .06); t.sync(); sf.grp.add(t);
      // top / bot: satırın üst ve alt kenarının yüzeyin üst ve alt kenarından uzaklığı (afiş açılırken satır satır görünür)
      if (l.neon){   // ışıklı tabela: yazının kendi renginde neon ışıması (ek renk yok)
        const fs = 100 * sc; t.outlineWidth = fs * .03; t.outlineBlur = fs * .2; t.outlineOpacity = 0; t.sync(); }
      const rec = {neon: !!l.neon, m: t, w: o.w, x, by: base, wd: o.wd * sc, fs: 100 * sc, top: sf.h / 2 - (cy + LH * sc / 2), bot: sf.h / 2 + (cy - LH * sc / 2)};
      if (sf.tur === 'tabela3b'){   // kabartma harf: ön yüzün arkasında koyu katmanlar (harfin derinliği)
        const dep = 100 * sc * .11, N = 6; rec.dp = [];
        for (let k = 0; k < N; k++){ const d = new window.TT.Text(); d.text = o.w.text; d.font = t.font; d.fontSize = t.fontSize; d.anchorX = 'left'; d.anchorY = 'bottom-baseline'; d.material = SEH.tm; d.color = new window.THREE.Color(0, 0, 0);
          d.frustumCulled = false; d.renderOrder = 1; d.fillOpacity = 0; d.position.set(x, base, .06 + dep * k / N); d.sync(); sf.grp.add(d); rec.dp.push(d); }
        t.position.z = .06 + dep; }
      sf.ts.push(rec);
      x += (o.wd + SP) * sc;
    }
  });
  sf.ts.forEach((o, i) => { const nx = sf.ts[i + 1]; o.dur = clamp(nx ? nx.w.t - o.w.t : .5, .22, 1.1); });   // kâğıda yazarken kelimenin yazılma süresi
}

// Uzun satır yüzeye küçücük sığdırılmaz: yüzeyin satır sayısına tam boyda sığan kelime gruplarına ("sayfa") bölünür,
// her sayfa kendi kelimeleri söylenirken yüzeyi doldurur. Sayfa, ilk kelimesinden hemen önce değişir.
function sehPages(sf, l){
  const font = sehFontOf(sf), ck = sf.k + '|' + sf.lw + '|' + l.lw.length + '|' + font;
  if (l._pg && l._pg.k === ck) return l._pg.p;
  g.font = font;
  const SP = 26, LH = 96, rowMax = sf.lw * .9 * LH * sf.rows / sf.h, P = [[]]; let rows = 1, run = 0;
  for (const w of l.lw){
    const wd = Math.max(1, g.measureText(w.text).width), cur = P[P.length - 1];
    if (cur.length && run + SP + wd > rowMax){ if (rows >= sf.rows){ P.push([]); rows = 1; } else rows++; run = 0; }
    P[P.length - 1].push(w); run += (run ? SP : 0) + wd;
  }
  const p = P.map((ws, i) => ({ws, t: i ? ws[0].t - Math.min(.18, Math.max(0, ws[0].t - P[i - 1][P[i - 1].length - 1].t) * .5) : -1e9}));
  l._pg = {k: ck, p}; return p;
}

// yüzeylerin türü (mekân:yüzey): yazının nasıl yazılacağını belirler
const SEH_TUR = {'sehir:pano': 'reklam', 'sehir:duvar': 'reklam', 'otoyol:pano': 'reklam', 'stadyum:reklam': 'reklam', 'carsi:tabela': 'tabela3b', 'sahil:tabela': 'tabela3b', 'sehir:vitrin': 'tabela3b',
  'gar:afis': 'kagit', 'carsi:bez': 'kagit', 'sahne:pankart': 'kagit', 'stadyum:tifo': 'kagit'};
// yüzeyin yazı tipi: Montserrat, kalınlık yüzeyin türüne göre (reklam en kalın, kabartma tabela kalın, kâğıt orta, ışıklı şerit yarı kalın)
function sehFontOf(sf){ return msFont(sf.tur === 'reklam' ? 900 : sf.tur === 'tabela3b' ? 800 : sf.tur === 'kagit' ? 500 : sf.an === 'kayan' ? 600 : sf.an === 'sablon' || sf.an === 'damga' ? 900 : sf.an === 'karaoke' || sf.an === 'lamel' ? 700 : 800); }
// tema fontu arka planda önceden işlenir (ilk satırın yazısı font hazırlanırken geç gelmesin)
function sehFont(){
  if (SEH.pf || !window.TT) return; SEH.pf = 1;
  for (const w of [500, 800, 900]) window.TT.preloadFont({font: fontUrl(msFont(w)), characters: 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZabcçdefgğhıijklmnoöprsştuüvyz0123456789'}, () => {});
}
// mekâna giriş / çıkış (k: girilen mekân ya da null)
function sehKind(k){
  const c = B3.cam, old = SEH.cur;
  if (old) for (const sf of old.surf){ sehText(sf, null); sf.key = '?'; }
  const W = k ? SEH.W[k] : null; SEH.cur = W; SEH.plan = null; SEH.env.visible = !!W; B3.scene.fog = W ? SEH.fog : null;
  if (!W){ c.fov = 62; c.near = .1; c.far = 500; c.updateProjectionMatrix(); return; }
  if (!W.built) sehBuild(W);
  SEH.fog.density = W.fogD; const sc = SEH.sun.shadow.camera; sc.left = sc.bottom = -W.shadow; sc.right = sc.top = W.shadow; sc.updateProjectionMatrix();
  c.near = .5; c.far = 700; SEH.snap = true; sehFont();
}

function sehUpdate(T, dt, P){
  const T3 = window.THREE, W = SEH.cur, ai = activeIndex(T); if (!W) return;
  if (SEH.wref !== words || !SEH.plan || SEH.plan.W !== W) sehPlan(W);
  { const Pm = sehPal(T, P); if (Pm !== P){ P = Pm; B3.bgCol = P.bg; } } // geçişte renkler kademeli
  const asp = cv.width / Math.max(1, cv.height), port = asp < 1;
  const fk = fontStr(false) + (S.upper ? 'U' : 'u') + (port ? 'p' : 'l');
  if (fk !== SEH.fkey){ SEH.fkey = fk; sehFont(); for (const sf of W.surf){ sf.key = '?'; } }
  // renkler: zemin renginin tonları. Koyu temada tonlar yazı rengine doğru açılır, diğerlerinde yazı renginden uzağa koyulur
  // (yazı her yüzeyde okunur kalsın). Çıktı dönüşümü kapalı olduğu için renkler ham sRGB değeriyle verilir.
  const dark = lum(P.bg) < .08, away = lum(P.fg) > .4 ? '#000000' : '#FFFFFF', kc = SEH.snap ? 1 : 1 - Math.exp(-dt * 3);
  const tn = (kD, kL) => dark ? mixHex(P.bg, P.fg, kD) : mixHex(P.bg, away, kL);
  const acc = contrast(P.ac, tn(.05, .5)) >= 2.5 ? P.ac : P.fg;
  const set = (m, hex) => { SEH.tc.setHex(parseInt(hex.slice(1), 16), T3.LinearSRGBColorSpace); m.color.lerp(SEH.tc, kc); };
  for (const q of W.mats){ let h = tn(q.kD, q.kL); const c = q.src || q; if (c.col && S.sehRenk) h = sehTint(h, c.col, c.ck, c.cl); if (q.mix) h = mixHex(h, q.mix[0] === 'ac' ? P.ac : P.fg, q.mix[1]); set(q.m, h); }
  SEH.veil = sehVeil(T);
  // güvence: plan ne derse desin, ekranda ana sahne (kinetik) satırı çiziliyorsa sis kapalıdır; mekân ile kinetik yazı asla üst üste binmez
  { const need = SEH.ana > .3 && sehOut(T) > .999 ? 1 : 0; SEH.ana = 0; if (sehOut(T) < .999) SEH.anaV = 0;   // planlı açılışa (mekâna dönüş) karışmaz
    SEH.anaV = need; if (SEH.anaV > SEH.veil) SEH.veil = SEH.anaV; }
  if (S.sehRenk && W.gok !== false) B3.bgCol = mixHex(sehTint(P.bg, '#9fd0ee', .9, dark ? .3 : .62), P.bg, SEH.veil);   // açık havada gökyüzü mavisi (ana sahne bölümünde tema rengine döner)
  SEH.fog.density = lerp(W.fogD, W.veilD || .022, Math.pow(SEH.veil, 1.5)); // ana sahne bölümünde sis perdesi
  { const k = sehSm((SEH.veil - .5) / .45); SEH.fog.density += .5 * k * k; }                              // perde kapanırken yakındaki nesneler de (kalabalık, insanlar, ağaçlar) tümüyle siste kaybolur
  SEH.env.visible = SEH.veil < .995;                                                                  // perde tam kapalıyken mekân hiç çizilmez
  if (S.bg3 === 'mekan'){
    let pz = 0;
    for (const t of sehSwaps()){
      pz = Math.max(pz, 1 - Math.abs(T - t) / .8);
      if (t > T && t - T < 5){ const nk = SEH.W[sehKindAt(t + .01)]; if (nk && !nk.built) sehBuild(nk); }   // sıradaki mekân değişimden önce kurulur (takılma değişim anına denk gelmez)
    }
    if (pz > 0) SEH.fog.density = lerp(SEH.fog.density, .14, sehSm(pz));                                    // değişim anında sis bastırır
  }
  SEH.fog.color.copy(B3.clr); set(SEH.hemi, '#FFFFFF'); SEH.tc.setHex(parseInt(tn(.12, .5).slice(1), 16), T3.LinearSRGBColorSpace); SEH.hemi.groundColor.lerp(SEH.tc, kc);
  // yüzeyler: gösterilecek satır (hareketli nesneler ve kamera duruşu buna bağlı olduğu için önce bu)
  for (const sf of W.surf){
    let cur = null; for (const l of sf.lines){ if (l.tSwap <= T) cur = l; else break; }
    sf.cur = cur; sf.lw = port ? sf.wp : sf.w;
    const pg = cur ? sehPages(sf, cur) : null; let pi = 0; if (pg) for (let i = 1; i < pg.length; i++) if (T + EARLY >= pg[i].t) pi = i;
    const key = cur ? cur.li + '|' + cur.lw.length + '|' + pi + '|' + sf.lw : '';
    if (key !== sf.key){ sf.key = key; sehText(sf, cur ? {lw: pg[pi].ws, neon: sf.an === 'yanson' && cur.li % 3 === 1} : null); }   // ışıklı tabelalarda arada bir neon yazı
  }
  // mekânın hareketlileri: trafik, gemi, uçak, tren… (duraklatınca serbest süre yavaşlar)
  const tt = nowS(); SEH.ct += dt * (M.playing === false ? .25 : 1);
  for (const fn of W.ticks) fn(T, SEH.ct, tt);
  // kamera: durağın duruşu + hafif el kamerası salınımı; vuruşta çok hafif yakınlaşma
  const ps = sehCam(W, T), cp = ps.p, cl = ps.l, c = B3.cam, kick = clamp((L.low - L.lowSlow) * 2.4, 0, 1), hk = W.lift ? 1.4 : .5;
  c.position.set(cp.x + (Math.sin(tt * .9) * .05 + Math.sin(tt * 2.3) * .02) * S.move * hk, cp.y + (Math.sin(tt * 1.3 + 1) * .04 + Math.sin(tt * 2.9) * .015) * S.move * hk, cp.z);
  c.up.set(0, 1, 0); c.lookAt(cl); c.rotateZ(ps.roll + Math.sin(tt * .21) * .02 * S.rot);
  const land = clamp((asp - .6) / .9, 0, 1), fov = lerp(70, Math.min(80, 46 * ps.zl), land) * (1 - (kick * .008 + L.beat * .014) * (.4 + S.shake));
  if (Math.abs(c.fov - fov) > .01){ c.fov = fov; c.updateProjectionMatrix(); }
  SEH.sun.target.position.set(cl.x, 0, cl.z); SEH.sun.position.set(cl.x + W.sun[0], W.sun[1], cl.z + W.sun[2]);
  // yüzeylerin animasyonu: afişin açılması, kelimelerin durumu
  const eo = p => 1 - Math.pow(1 - p, 3), Te = T + EARLY;
  for (const sf of W.surf){
    const cur = sf.cur, an = sf.an;
    // p: yüzeyin hazır olma oranı (afiş açılır); aynı durakta art arda gelen satırlarda yüzey açık kalır
    const p = !cur ? 0 : cur.fresh ? eo(clamp((T - (cur.t0 - 1.7)) / 1.3, 0, 1)) : 1;
    for (const b of sf.ban){
      if (b.mode === 'kepenk') b.cloth.scale.y = Math.max(.02, 1 - p); else b.cloth.scale.y = Math.max(.012, p);
      if (b.roll){ const q = b.cloth.scale.y, kk = b.mode === 'kepenk' ? .55 + .45 * (1 - q) : 1 - .55 * q; b.roll.position.y = -b.H * q; b.roll.scale.set(1, kk, kk); }
    }
    // kayan yazı: şerit, söylenen kelime ortada kalacak şekilde kayar (kelime ortaları arasında zamana göre doğrusal)
    let off = 0;
    if (an === 'kayan' && sf.ts.length && sf.rowW > sf.lw){
      const ts = sf.ts; let cx = ts[0].x + ts[0].wd / 2;
      for (let i = 0; i < ts.length; i++){ const a0 = ts[i], a1 = ts[i + 1], c0 = a0.x + a0.wd / 2; if (Te < a0.w.t) break; cx = a1 ? lerp(c0, a1.x + a1.wd / 2, clamp((Te - a0.w.t) / Math.max(.05, a1.w.t - a0.w.t), 0, 1)) : c0; }
      const lim = (sf.rowW - sf.lw) / 2; off = clamp(-cx, -lim, lim);
    }
    const b0 = sf.ban[0];
    for (const o of sf.ts){
      const w = o.w, sung = w.t <= Te, act = w.idx === ai, m = o.m, d = Te - w.t; let a;
      if (sf.tur === 'kagit'){ const q = clamp((d + .04) / (o.dur || .4), 0, 1); a = q > 0 ? 1 : 0; m.clipRect = [-o.fs * .1, -o.fs * .5, (o.wd + o.fs * .2) * q - o.fs * .1, o.fs * 1.3]; } // kalemle yazar gibi: kelime, söylenme süresi boyunca soldan sağa yazılır
      else if (an === 'sablon') a = clamp((d + .03) / .08, 0, 1);
      else if (an === 'lamel'){ const q = clamp((d + .1) / .3, 0, 1); a = clamp(q * 3, 0, 1); m.rotation.x = (1 - easeBack(q)) * -1.5; m.position.y = o.by + (1 - q) * o.fs * .16; } // dönerek
      else if (an === 'boya'){ const q = clamp((d + .05) / .38, 0, 1); a = q > 0 ? 1 : 0; m.clipRect = [-o.fs * .1, -o.fs * .5, (o.wd + o.fs * .2) * eo(q) - o.fs * .1, o.fs * 1.3]; } // rulo boya: soldan sağa
      else if (an === 'damga'){ const q = clamp((d + .06) / .22, 0, 1), sc = 1 + (1 - eo(q)) * .6; a = q; m.scale.setScalar(sc); m.position.x = o.x - (sc - 1) * o.wd / 2; m.position.y = o.by - (sc - 1) * o.fs * .3; }
      else if (an === 'yanson') a = d < 0 ? 0 : d < .05 ? 1 : d < .11 ? .15 : d < .16 ? 1 : d < .21 ? .3 : 1;   // ışıklı tabela: kırpışarak yanar
      else if (an === 'kayan'){ a = sung ? 1 : sf.dim; m.position.x = o.x + off; const lx = -sf.lw / 2 - m.position.x; m.clipRect = [lx, -o.fs * .5, lx + sf.lw, o.fs * 1.3]; }
      else a = sung ? 1 : sf.dim;
      if (b0) a *= clamp((p * b0.H - (b0.mode === 'asagi' ? o.top : o.bot)) / 1.5, 0, 1);            // kumaşın açtığı kadarı görünür
      a *= 1 - SEH.veil;                                                                            // ana sahne bölümünde yüzeyin yazısı sisle birlikte söner
      m.visible = a > .004; m.fillOpacity = a;
      if (o.neon){ m.outlineColor = m.color; m.outlineOpacity = a * .85; if (o.dp) for (const q of o.dp){ q.visible = m.visible; q.fillOpacity = a; } continue; }
      const col = act ? acc : P.fg; if (m.curCol !== col){ m.curCol = col; m.color.setHex(parseInt(col.slice(1), 16), T3.LinearSRGBColorSpace);
        if (o.dp){ const dc = parseInt(mixHex(col, '#000000', .55).slice(1), 16); for (const q of o.dp) q.color.setHex(dc, T3.LinearSRGBColorSpace); } }
      if (o.dp) for (const q of o.dp){ q.visible = m.visible; q.fillOpacity = a; q.position.x = m.position.x; q.position.y = m.position.y; }
    }
  }
  for (const sf of W.surf) if (sf.toz) sf.toz.visible = !!sf.cur && SEH.veil < .98;
  for (const sf of W.surf) if (sf.bar){ const ts = sf.ts, n = ts.filter(o => o.w.t <= Te).length; sf.bar.scale.x += ((ts.length ? n / ts.length : 0) - sf.bar.scale.x) * Math.min(1, dt * 9); sf.bar.visible = sf.bar.scale.x > .01; sf.bar.material.color.setHex(parseInt(acc.slice(1), 16), T3.LinearSRGBColorSpace); }
  SEH.snap = false;
}

// ===== src/15-saat.js =====
/* ---------- saat ekranı: saat ortada sabit, arkada ekran koruyucu gibi süzülen şekiller ----------
   Kinetik motor kullanılmaz (dakika değişince satır/kamera animasyonu yok); yalnız rakamlar değişir. */
const IDLE = {items: null, rot: 0};
function idleItems(){
  const r = Math.random, a = [];
  for (let i = 0; i < 18; i++) a.push({x: r(), y: r(), z: .35 + r() * .65, a: r() * 6.2832, va: (r() - .5) * .25,
    rot: r() * 6.2832, vr: (r() - .5) * .5, type: i % 5, fill: r() < .5, ac: r() < .35, ph: r() * 6.2832});
  return a;
}
function drawIdleClock(T, dt, P, VW, VH){
  const m = Math.min(VW, VH), d = new Date(), kick = clamp((L.low - L.lowSlow) * 2.4, 0, 1);
  L.beat *= Math.exp(-dt * 7);
  g.fillStyle = P.bg; g.fillRect(0, 0, VW, VH);
  // saat kutusu (şekiller buraya yaklaştıkça zemine karışır; saydamlık/kutu yok, düz renk)
  const cw = VW * .5, ch = m * .28;
  if (!IDLE.items) IDLE.items = idleItems();
  // büyük, çok yavaş dönen ince halka (saatin arkasında)
  IDLE.rot += dt * .05;
  g.save(); g.translate(VW / 2, VH / 2); g.rotate(IDLE.rot);
  g.strokeStyle = mixHex(P.bg, P.fg, .07); g.lineWidth = Math.max(1, m * .002);
  g.setLineDash([m * .006, m * .02]); g.beginPath(); g.arc(0, 0, m * .42, 0, 6.2832); g.stroke(); g.setLineDash([]);
  g.restore();
  // süzülen şekiller: yavaş, derinliğe göre hız/boyut (paralaks), kenardan çıkan karşıdan girer; sesle hafif nabız
  for (const s of IDLE.items){
    s.a += s.va * dt; s.rot += s.vr * dt;
    const sp = .012 * s.z;
    s.x += Math.cos(s.a) * sp * dt * (VH / VW); s.y += Math.sin(s.a) * sp * dt;
    if (s.x < -.1) s.x += 1.2; else if (s.x > 1.1) s.x -= 1.2;
    if (s.y < -.1) s.y += 1.2; else if (s.y > 1.1) s.y -= 1.2;
    // fare: şekiller derinliklerine göre imlecin tersine kayar ve imleçten kaçar
    let x = s.x * VW - MFX.tx * s.z * m * .03, y = s.y * VH - MFX.ty * s.z * m * .03;
    { const mp = mouseRepel(s, x, y, m * .17, dt); x += mp[0]; y += mp[1]; }
    const near = clamp(1 - Math.max(Math.abs(x - VW / 2) / cw, Math.abs(y - VH / 2) / ch), 0, 1);
    const sz = m * (.012 + .03 * s.z) * (1 + .06 * Math.sin(T * .8 + s.ph) + .18 * L.beat * s.z);
    const t = (s.ac ? 1 : .12 + .2 * s.z) * (1 - near * .85);
    const col = s.ac ? mixHex(P.bg, P.ac, t) : mixHex(P.bg, P.fg, t);
    g.save(); g.translate(x, y); g.rotate(s.rot); g.beginPath();
    if (s.type === 0) g.arc(0, 0, sz, 0, 6.2832);
    else if (s.type === 1) g.rect(-sz * .85, -sz * .85, sz * 1.7, sz * 1.7);
    else if (s.type === 2){ for (let k = 0; k < 3; k++){ const q = k * 2.0944 - 1.5708; k ? g.lineTo(Math.cos(q) * sz, Math.sin(q) * sz) : g.moveTo(Math.cos(q) * sz, Math.sin(q) * sz); } g.closePath(); }
    else if (s.type === 3){ const k = sz * .3; g.rect(-sz, -k, sz * 2, k * 2); g.rect(-k, -sz, k * 2, sz * 2); }
    else { g.moveTo(-sz, 0); for (let k = 0; k <= 12; k++) g.lineTo(-sz + k * sz / 6, Math.sin(k * 1.05) * sz * .35); }
    if (s.type === 4){ g.strokeStyle = col; g.lineWidth = Math.max(2, sz * .16); g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
    else if (s.fill || s.type === 3){ g.fillStyle = col; g.fill('nonzero'); }
    else { g.strokeStyle = col; g.lineWidth = Math.max(2, sz * .18); g.stroke(); }
    g.restore();
  }
  drawSpectrum(P, VW, VH, dt);
  // saat (ayar saatturu): dijital (ortada sabit rakamlar), analog (kadran), dev (saat üstte dakika altta, ekranı doldurur),
  // flip (çevirmeli kartlar). Hepsinde dakika değişince yalnız rakam değişir; altta gün, tarih ve dakika içi ilerleme çizgisi.
  const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
  const big = fontStr(false).replace('100px', '1px'), small = fontStr(true).replace('100px', '1px');
  const ms = d.getMilliseconds() / 1000, kind = S.clockKind;
  g.textBaseline = 'alphabetic'; g.textAlign = 'center';
  let y0, hs = m * .3 * (1 + kick * .015);
  if (kind === 'analog'){
    const R = m * .25 * (1 + kick * .01), cx = VW / 2, cy = VH / 2 - m * .05;
    g.lineCap = 'round';
    for (let i = 0; i < 60; i++){
      const a = i / 60 * 6.2832, h5 = i % 5 === 0, r0 = R * (h5 ? .88 : .94);
      g.strokeStyle = h5 ? P.fg : mixHex(P.bg, P.fg, .35); g.lineWidth = Math.max(1, m * (h5 ? .005 : .002));
      g.beginPath(); g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0); g.lineTo(cx + Math.sin(a) * R, cy - Math.cos(a) * R); g.stroke();
    }
    const hand = (a, len, lw, col) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(cx - Math.sin(a) * len * .12, cy + Math.cos(a) * len * .12); g.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len); g.stroke(); };
    const sec = d.getSeconds() + ms, min = d.getMinutes() + sec / 60, hr = d.getHours() % 12 + min / 60;
    hand(hr / 12 * 6.2832, R * .5, m * .014, P.fg); hand(min / 60 * 6.2832, R * .78, m * .009, P.fg); hand(sec / 60 * 6.2832, R * .86, m * .004, P.ac);
    g.fillStyle = P.ac; g.beginPath(); g.arc(cx, cy, m * .012, 0, 6.2832); g.fill();
    g.lineCap = 'butt'; y0 = cy + R + m * .02;
  } else if (kind === 'dev'){
    // iki satır: saat yazı renginde, dakika vurgu renginde; birlikte ekran yüksekliğinin çoğunu kaplar
    hs = Math.min(VH * .34, VW * .36) * (1 + kick * .012); g.font = big.replace('1px', hs + 'px');
    const mt = g.measureText('00'), asc = mt.actualBoundingBoxAscent || hs * .72, gap = hs * .06, top = VH / 2 - asc - gap / 2 - m * .03;
    g.fillStyle = P.fg; g.fillText(hh, VW / 2, top + asc);
    g.fillStyle = contrast(P.ac, P.bg) >= 2 ? P.ac : P.fg; g.fillText(mm, VW / 2, top + asc * 2 + gap);
    y0 = top + asc * 2 + gap + m * .012;
  } else if (kind === 'flip'){
    // dört kart; değişen rakamın kartı kısa sürede yatay ekseninde çevrilir
    const chH = m * .3, chW = chH * .68, gap = chW * .1, mid = chW * .42, tot = chW * 4 + gap * 2 + mid, x0 = VW / 2 - tot / 2, cy = VH / 2 - m * .04;
    const str = hh + mm; IDLE.flip = IDLE.flip || {s: str, at: [0, 0, 0, 0]};
    for (let i = 0; i < 4; i++) if (IDLE.flip.s[i] !== str[i]) IDLE.flip.at[i] = nowS();
    IDLE.flip.s = str;
    g.font = big.replace('1px', chH * .78 + 'px');
    const asc = g.measureText('0').actualBoundingBoxAscent || chH * .56, rad = chW * .08;
    for (let i = 0; i < 4; i++){
      const x = x0 + i * (chW + gap) + (i > 1 ? mid - gap : 0), q = clamp((nowS() - IDLE.flip.at[i]) / .45, 0, 1), sy = Math.max(.02, Math.abs(Math.cos(q * Math.PI)));
      g.save(); g.translate(x + chW / 2, cy); g.scale(1, sy);
      g.fillStyle = mixHex(P.bg, P.fg, .1); g.beginPath();
      if (g.roundRect) g.roundRect(-chW / 2, -chH / 2, chW, chH, rad); else g.rect(-chW / 2, -chH / 2, chW, chH);
      g.fill();
      g.fillStyle = P.fg; g.fillText(str[i], 0, asc / 2);
      g.fillStyle = P.bg; g.fillRect(-chW / 2, -Math.max(1, m * .002), chW, Math.max(2, m * .004)); // kartın orta çizgisi
      g.restore();
    }
    const blink = .5 + .5 * Math.cos(ms * 6.2832), cxm = x0 + chW * 2 + gap + mid / 2, dr = m * .012;
    g.fillStyle = mixHex(P.bg, P.ac, .35 + .65 * blink);
    for (const sgn of [-1, 1]){ g.beginPath(); g.arc(cxm, cy + sgn * chH * .16, dr, 0, 6.2832); g.fill(); }
    y0 = cy + chH / 2 + m * .01;
  } else {
    g.font = big.replace('1px', hs + 'px');
    const wH = g.measureText(hh).width, wC = g.measureText(':').width, wM = g.measureText(mm).width;
    const fit = Math.min(1, VW * .86 / (wH + wC + wM)); y0 = VH / 2 + hs * .3 * fit;
    g.save(); g.translate(VW / 2, y0); g.scale(fit, fit);
    const x0 = -(wH + wC + wM) / 2;
    g.fillStyle = P.fg; g.textAlign = 'left';
    g.fillText(hh, x0, 0); g.fillText(mm, x0 + wH + wC, 0);
    const blink = .5 + .5 * Math.cos(ms * 6.2832);
    g.fillStyle = mixHex(P.bg, P.ac, .35 + .65 * blink); g.fillText(':', x0 + wH, -hs * .04);
    g.restore();
  }
  // gün ve tarih
  const ds = m * .045; g.font = small.replace('1px', ds + 'px'); g.textAlign = 'center';
  g.fillStyle = mixHex(P.bg, P.fg, .7);
  g.fillText(DAYS[d.getDay()] + '  ·  ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear(), VW / 2, y0 + ds * 2.2);
  // dakika içi ilerleme çizgisi (vurgu rengi, ince)
  const pw = Math.min(VW * .3, m * .5), pf = (d.getSeconds() + ms) / 60, py = y0 + ds * 3.4, th = Math.max(2, m * .003);
  g.fillStyle = mixHex(P.bg, P.fg, .12); g.fillRect(VW / 2 - pw / 2, py, pw, th);
  g.fillStyle = P.ac; g.fillRect(VW / 2 - pw / 2, py, pw * pf, th);
  g.textAlign = 'left';
}

function drawBackground(T, dt, P, VW, VH, li, cb, e){
  const kind = bgKind(); if (kind === 'yok') return;
  if (kind === 'kapak'){ drawCover(T, P, VW, VH); return; }
  if (kind === 'film'){ drawFilmBg(T, P, VW, VH, li); return; }
  BR.t += dt * (1 + e * 1.5);
  const m = Math.min(VW, VH), holes = []; for (const b of [blocks[li - 1], cb]) if (b) holes.push(...wordHoles(b, .28));
  const beat = L.beatN !== BR.beatN; BR.beatN = L.beatN;
  // öğe üretimi
  if (kind === 'cizgi'){
    // kamera her yeni satırı ortaya getirir: seçimde ortadaki yazı alanı da boş sayılır; 10 adaydan en az değen
    const mid = [[VW * .1, VH * .28], [VW * .9, VH * .28], [VW * .9, VH * .72], [VW * .1, VH * .72]], hs = holes.concat([mid]);
    const spawn = () => { let best = null, bh = 1e9; for (let k = 0; k < 10; k++){ const s = linePath(VW, VH, e); let h = 0; for (let i = 0; i < s.pts.length; i += 3){ const p = s.pts[i]; if (hs.some(q => inQuad(q, p[0], p[1]))) h++; } if (h < bh){ best = s; bh = h; if (!h) break; } } BR.list.push(best); };
    if (cb && cb.li !== BR.lastLi){ BR.lastLi = cb.li; if (BR.list.length < 5) spawn(); }
    BR.timer -= dt; if (BR.timer <= 0){ BR.timer = lerp(2.8, 1.2, e) * (.7 + Math.random() * .6); if (BR.list.length < 5) spawn(); }
  } else if (kind === 'sekil'){
    BR.timer -= dt; if ((BR.timer <= 0 || (beat && Math.random() < .25)) && BR.list.length < 9){ BR.timer = lerp(1.6, .6, e); BR.list.push(shapeItem(VW, VH, e)); }
  } else if (kind === 'halka'){
    // vuruşta (en sık 0.35 sn'de bir) ortadan büyüyen halka
    BR.timer -= dt; if (beat && BR.timer <= 0 && BR.list.length < 8){ BR.timer = .35; BR.list.push({age: 0, life: 2.4 - e * .6, ac: BR.list.length % 2 === 0, w: m * (.012 + .012 * L.beat)}); }
  }
  for (let i = BR.list.length - 1; i >= 0; i--){ const s = BR.list[i]; s.age += dt; if (s.age > s.life) BR.list.splice(i, 1); }

  // kırpma yok: efektler yazının arkasından kesintisiz geçer (kelime çevresinde kutu gibi boşluk kalmasın)
  g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.globalAlpha = 1;
  if (kind === 'isin') drawRays(P, VW, VH);
  else if (kind === 'cizgi') for (const s of BR.list) drawLineItem(s, P);
  else if (kind === 'sekil') for (const s of BR.list) drawShapeItem(s, P, VW);
  else if (kind === 'halka'){
    const R = Math.hypot(VW, VH) * .6;
    for (const s of BR.list){
      const q = s.age / s.life, rad = m * .15 + easeOut(q) * R, lw = s.w * (1 - q); if (lw < .5) continue;
      g.strokeStyle = s.ac ? P.ac : mixHex(P.bg, P.fg, .35); g.lineWidth = lw;
      g.beginPath(); g.arc(VW / 2, VH / 2, rad, 0, 6.2832); g.stroke();
    }
  } else if (kind === 'izgara'){
    // kayan ızgara; kesişimlerde vurgu renginde küçük artılar (vuruşta büyür)
    const sp = m * .09, ox = (BR.t * m * .02) % sp, oy = (BR.t * m * .012) % sp;
    g.strokeStyle = mixHex(P.bg, P.fg, .13); g.lineWidth = Math.max(1, m * .0018);
    g.beginPath();
    for (let x = -ox; x < VW + sp; x += sp){ g.moveTo(x, 0); g.lineTo(x, VH); }
    for (let y = -oy; y < VH + sp; y += sp){ g.moveTo(0, y); g.lineTo(VW, y); }
    g.stroke();
    g.fillStyle = P.ac; const pl = m * (.006 + .006 * L.beat), th = Math.max(1, pl * .35);
    let ix = 0;
    for (let x = -ox; x < VW + sp; x += sp, ix++){ let iy = 0; for (let y = -oy; y < VH + sp; y += sp, iy++){
      if (hash01(ix * 73 + iy * 151 + Math.floor((BR.t * m * .02) / sp) * 7) > .12) continue;
      g.fillRect(x - pl, y - th / 2, pl * 2, th); g.fillRect(x - th / 2, y - pl, th, pl * 2);
    } }
  } else if (kind === 'serit'){
    // kayan çapraz şeritler (zeminden biraz ayrışan düz renk); vuruşta hızlanır
    const sw = m * .035, per = sw * 3.2, off = (BR.t * m * .03) % per, d = Math.hypot(VW, VH);
    g.translate(VW / 2, VH / 2); g.rotate(-.5);
    g.fillStyle = mixHex(P.bg, P.fg, .07);
    for (let x = -d / 2 - per + off; x < d / 2 + per; x += per) g.fillRect(x, -d / 2, sw, d);
  }
  g.restore();
}

// ===== src/16-fare.js =====
/* ---------- fare etkileşimi (ayar fare) ----------
   Kelimelerin imleçten kaçması 08-kamera.js'te (mousePush). Buradakiler:
   - bakış: kamera imlece doğru birkaç derece döner (sahne derinlik kazanır); imleç 3 sn durunca ortaya döner
   - iz: imlecin arkasında vurgu renginde, ucu incelen kısa bir kuyruk
   - tıklama: iki ince halka + dışa kaçan kısa çizgiler; sözler ekranında sinema efektleri açıksa imleçten şok dalgası
   - saat ekranı: süzülen şekiller imleçten kaçar ve derinliklerine göre kayar (mouseRepel + MFX.tx/ty)
   - zemin noktaları imlecin çevresinde büyür (drawDots)
   Hepsi ekran uzayında, düz renkle; saydam kutu ya da ışık halesi yok. */
const MFX = {tx: 0, ty: 0, trail: [], rip: [], lastWave: -9};
const mouseOn = s => S.mouse && nowS() - MOUSE.t < (s || 2.5);
// yumuşatılmış imleç konumu (−1…1); karede bir kez çağrılır
function mouseTilt(dt){
  const on = !REDUCED && mouseOn(3), k = Math.min(1, dt * (on ? 4 : 1.5));
  MFX.tx += ((on ? clamp(MOUSE.x / cv.width * 2 - 1, -1, 1) : 0) - MFX.tx) * k;
  MFX.ty += ((on ? clamp(MOUSE.y / cv.height * 2 - 1, -1, 1) : 0) - MFX.ty) * k;
}
// imleç yakınındaki nesnenin yaylı kaçışı (durum nesnenin üstünde tutulur); dönen değer ekran kayması [dx, dy]
function mouseRepel(o, x, y, R, dt){
  let tx = 0, ty = 0; dt = Math.min(dt, .05);
  if (mouseOn()){
    const dx = x - MOUSE.x, dy = y - MOUSE.y, d = Math.hypot(dx, dy) || 1;
    if (d < R){ const mag = Math.pow(1 - d / R, 2) * R * .7; tx = dx / d * mag; ty = dy / d * mag; }
  }
  o.mvx = (o.mvx || 0) * Math.exp(-dt * 7) + (tx - (o.mx || 0)) * dt * 50; o.mvy = (o.mvy || 0) * Math.exp(-dt * 7) + (ty - (o.my || 0)) * dt * 50;
  o.mx = (o.mx || 0) + o.mvx * dt; o.my = (o.my || 0) + o.mvy * dt;
  return [o.mx, o.my];
}
// imlecin çevresindeki yakınlık (0–1): R yarıçapında yumuşak düşer
function mouseNear(x, y, R){ return mouseOn() ? Math.max(0, 1 - Math.hypot(x - MOUSE.x, y - MOUSE.y) / R) : 0; }

addEventListener('mousemove', ev => {
  if (!S.mouse) return;
  const x = ev.clientX * cv.width / innerWidth, y = ev.clientY * cv.height / innerHeight, l = MFX.trail[MFX.trail.length - 1];
  if (!l || Math.hypot(x - l.x, y - l.y) > 3){ MFX.trail.push({x, y, t: nowS()}); if (MFX.trail.length > 90) MFX.trail.shift(); }
});
addEventListener('mousedown', ev => {
  if (!S.mouse || ev.button !== 0) return;
  const x = ev.clientX * cv.width / innerWidth, y = ev.clientY * cv.height / innerHeight, t = nowS();
  MFX.rip.push({x, y, t, a: Math.random() * 6.2832}); if (MFX.rip.length > 6) MFX.rip.shift();
  // şok dalgası: sinema zinciri çalışıyorsa (sözler ekranı) imlecin altından yayılır
  if (mode === 'lyrics' && B3.fxOn && B3.wave && S.cine && !REDUCED && t - MFX.lastWave > .35){
    MFX.lastWave = t;
    try {
      const v = B3.v[0]; v.set(x / cv.width * 2 - 1, 1 - y / cv.height * 2, .5).unproject(B3.cam).sub(B3.cam.position).normalize().multiplyScalar(8).add(B3.cam.position);
      B3.wave.position.copy(v); B3.wave.amplitude = .035 * S.cineAmt; B3.wave.explode();
    } catch(_){}
  }
});

function drawMouseFx(P, VW, VH){
  const now = nowS(), m = Math.min(VW, VH), TL = .55, RL = .8, tr = MFX.trail, rp = MFX.rip;
  while (tr.length && now - tr[0].t > TL) tr.shift();
  while (rp.length && now - rp[0].t > RL) rp.shift();
  if (!S.mouse){ tr.length = 0; rp.length = 0; return; }
  if (tr.length < 3 && !rp.length) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.lineCap = 'round'; g.lineJoin = 'round';
  // iz: orta noktalardan geçen yaylar, kalınlık yaşla incelir
  g.strokeStyle = P.ac;
  for (let i = 1; i < tr.length - 1; i++){
    const a = tr[i - 1], b = tr[i], c = tr[i + 1], f = 1 - (now - b.t) / TL; if (f <= 0) continue;
    g.lineWidth = Math.max(.6, m * .0058 * f * f);
    g.beginPath(); g.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2); g.quadraticCurveTo(b.x, b.y, (b.x + c.x) / 2, (b.y + c.y) / 2); g.stroke();
  }
  // tıklama: dış halka yazı renginde, iç halka vurgu renginde ve biraz geriden; sekiz kısa çizgi dışa kaçar
  for (const r of rp){
    const q = (now - r.t) / RL, e = 1 - Math.pow(1 - q, 3), R = m * .1 * e, lw = Math.max(.6, m * .004 * (1 - q));
    g.lineWidth = lw; g.strokeStyle = P.fg; g.beginPath(); g.arc(r.x, r.y, R, 0, 6.2832); g.stroke();
    const q2 = clamp(q * 1.25 - .15, 0, 1); if (q2 > 0 && q2 < 1){ g.strokeStyle = P.ac; g.lineWidth = Math.max(.6, m * .003 * (1 - q2)); g.beginPath(); g.arc(r.x, r.y, m * .062 * (1 - Math.pow(1 - q2, 3)), 0, 6.2832); g.stroke(); }
    g.strokeStyle = P.ac; g.lineWidth = lw; g.beginPath();
    for (let j = 0; j < 8; j++){ const an = r.a + j * .7854, r0 = R + m * .012, r1 = r0 + m * .022 * (1 - q); g.moveTo(r.x + Math.cos(an) * r0, r.y + Math.sin(an) * r0); g.lineTo(r.x + Math.cos(an) * r1, r.y + Math.sin(an) * r1); }
    g.stroke();
  }
  g.restore();
}

// ===== src/16-parcacik-ceviri.js =====
/* ---------- destek efektleri: parçacıklar (dünya uzayında, kamerayla birlikte) ---------- */
const FX = {last: -1, beatN: 0, pts: []};
function fxReset(){ FX.last = -1; FX.pts.length = 0; }
const wCenter = (b, w) => bpt(b, w.lx + w.w / 2, w.y + w.h / 2);
function burst(b, w, n, power){
  // kelimenin kutusunun kenarlarından dışarı saçılan parçacıklar
  const c = wCenter(b, w);
  for (let i = 0; i < n && FX.pts.length < 320; i++){
    const edge = Math.random(), top = Math.random() < .5;
    const lx = w.lx + (edge * 1.1 - .05) * w.w, ly = w.y + (top ? 0 : w.h) + (Math.random() - .5) * w.h * .3;
    const p = bpt(b, lx, ly), d = vnorm(vsub(p, c)), sp = (W * .25 + Math.random() * W * .6) * power;
    FX.pts.push({p, v: vadd(vmul(d, sp), vmul(b.N, (Math.random() - .5) * W * .5 * power)), age: 0, life: .6 + Math.random() * .8,
      r: w.h * (.025 + Math.random() * .05), ac: Math.random() < .55, sq: Math.random() < .5});
  }
}
function fxWord(b, w, e){
  if (S.particles && !TH.film) burst(b, w, 10 + Math.round(22 * e), .7 + .6 * e);
}
function fxStep(dt){
  for (let i = FX.pts.length - 1; i >= 0; i--){
    const q = FX.pts[i]; q.age += dt; if (q.age > q.life){ FX.pts.splice(i, 1); continue; }
    const k = Math.exp(-dt * 2.6); q.v = vmul(q.v, k); q.p = vadd(q.p, vmul(q.v, dt));
  }
}
function drawParticles(P){
  if (!FX.pts.length) return;
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (const pass of [false, true]){
    g.fillStyle = pass ? P.ac : P.fg;
    for (const q of FX.pts){
      if (q.ac !== pass) continue;
      const s = proj(q.p); if (!s) continue;
      const r = Math.max(.8, q.r * CAM.F * CAM.zoom / s[2]), f = 1 - q.age / q.life;
      g.globalAlpha = f * f * .9;
      if (q.sq) g.fillRect(s[0] - r, s[1] - r, r * 2, r * 2);
      else { g.beginPath(); g.arc(s[0], s[1], r, 0, 6.2832); g.fill(); }
    }
  }
  g.globalAlpha = 1;
}

/* ---------- çeviri satırı ---------- */
let TR = null; // {key, lines: Map(satır anahtarı → çeviri)}
function drawTranslation(T, ai, P, VW, VH){
  if (!S.translate || !TR || TR.key !== M.key || ai < 0 || mode !== 'lyrics') return;
  const lw = lineWords[words[ai].li]; if (!lw) return;
  const tx = TR.lines.get(lineKey(lw)); if (!tx) return;
  g.setTransform(1, 0, 0, 1, 0, 0); g.textAlign = 'center';
  const fs = Math.round(VH * .028); g.font = '400 ' + fs + 'px "Martian Mono", Consolas, monospace';
  const y = VH - VH * .12, w = Math.min(VW * .8, g.measureText(tx).width + fs * 2);
  g.globalAlpha = .85; g.fillStyle = P.fg; g.fillText(tx, VW / 2, y, VW * .78);
  g.textAlign = 'start'; g.globalAlpha = 1;
}
async function loadTranslation(key){
  // Google'ın ücretsiz çeviri ucu (anahtarsız). Türkçe sözler çevrilmez; sonuç şarkıya göre önbelleğe alınır.
  TR = null;
  if (!S.translate || !lineWords.length) return;
  const keys = [], texts = [];
  lineWords.forEach(lw => { if (!lw) return; const k = lineKey(lw); if (keys.includes(k)) return; keys.push(k); texts.push(lw.map(w => w.raw).join(' ')); });
  if (!texts.length) return;
  const ck = 'kk4t:' + key;
  let out = null;
  try { out = JSON.parse(localStorage.getItem(ck) || 'null'); } catch(_){}
  if (!out){
    try {
      const r = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=tr&dt=t&q=' + encodeURIComponent(texts.join('\n')));
      const j = await r.json();
      if (j[2] === 'tr'){ out = []; } // zaten Türkçe
      else { const all = (j[0] || []).map(x => x[0] || '').join(''); out = all.split('\n').map(s => s.trim()); }
      try { localStorage.setItem(ck, JSON.stringify(out)); } catch(_){}
    } catch(_){ return; }
  }
  if (key !== M.key || !out.length || out.length !== texts.length) return;
  TR = {key, lines: new Map(keys.map((k, i) => [k, out[i]]))};
}

// ===== src/16-spektrum-kapak.js =====
/* ---------- ses spektrumu (ayar spektrum: kapali | tel | izler | cetvel | yarimton | halka) ----------
   Wallpaper Engine'in 128 bantlık sesi (sol + sağ ortalaması, 64 kutu) 48 banda yayılır: baslara daha çok yer verilir
   (tizler çoğu şarkıda boş), her kutu kendi tepe değerine göre normalize edilir. Ses ~30/sn gelir; bantlar her karede
   hedefe doğru akar (hızlı çıkar, yavaş iner). SP.v ham bantlar, SP.s komşularıyla yumuşatılmış eğri, SP.pk yavaş inen zarf.
   Tasarım dili ekolayzır değil baskı/çizim: ince çizgiler, tek mürekkep (yazı rengi), vurgu rengi yalnız zarfta ve tek
   noktada. Ekranın alt ortasında, şarkı kartı ile durum yazısının arasındaki ölçüde durur; yazının arkasında çizilir.
   Aynı veri 3D arka plan 'spektrum' sahnesini de besler (14-arka3d.js). Boyut: ayar spektrumboy (S.specSize). */
const SPB = 64, SPN = 48, SPH = 9, SPK = ['tel', 'izler', 'cetvel', 'yarimton', 'halka'];
const SP = {raw: new Float32Array(SPB), bp: new Float32Array(SPB).fill(.03), nr: new Float32Array(SPB), tg: new Float32Array(SPN), v: new Float32Array(SPN),
  s: new Float32Array(SPN), tmp: new Float32Array(SPN), pk: new Float32Array(SPN), peak: .05, at: -9, stamp: -9, any: false, hist: [], hAcc: 0, dom: 8};
function spAudio(a){
  let mx = 0;
  for (let i = 0; i < SPB; i++){
    const v = ((a[i] || 0) + (a[i + 64] || 0)) / 2;
    SP.raw[i] = v; if (v > mx) mx = v; SP.bp[i] = Math.max(v, SP.bp[i] * .9993, .015);
  }
  SP.peak = Math.max(mx, SP.peak * .999, .03); SP.at = nowS();
}
// bantları bir kare ilerletir (karede bir kez; 2D çizim ve 3D sahne aynı kareyi paylaşır); görünür bir şey kalmadıysa false
function spStep(dt){
  const t = nowS(); if (t - SP.stamp < .002) return SP.any; SP.stamp = t;
  const live = t - SP.at < .5; let any = false;
  // yüksek kutular doğal olarak zayıf: her kutu çoğunlukla kendi tepesine, biraz da genel tepeye göre ölçeklenir
  for (let i = 0; i < SPB; i++) SP.nr[i] = live ? Math.min(1, Math.pow(SP.raw[i] / (SP.bp[i] * .85 + SP.peak * .15), 1.1)) : 0;
  for (let b = 0; b < SPN; b++){ const f = Math.pow(b / (SPN - 1), 1.45) * 50, i = Math.floor(f), k = f - i; SP.tg[b] = SP.nr[i] * (1 - k) + SP.nr[i + 1] * k; }
  for (let b = 0; b < SPN; b++) SP.v[b] += (SP.tg[b] - SP.v[b]) * Math.min(1, dt * (SP.tg[b] > SP.v[b] ? 24 : 5));
  // yumuşak eğri: iki tur komşu ortalaması (çizgi tasarımları titremesin, aksın)
  const blur = (a, o) => { for (let b = 0; b < SPN; b++) o[b] = a[b] * .4 + (a[b ? b - 1 : 0] + a[b < SPN - 1 ? b + 1 : SPN - 1]) * .3; };
  blur(SP.v, SP.tmp); blur(SP.tmp, SP.s);
  let mb = 0;
  for (let b = 0; b < SPN; b++){
    SP.pk[b] = Math.max(SP.s[b], SP.pk[b] - dt * .22);
    if (SP.pk[b] > .008) any = true;
    if (SP.s[b] > SP.s[mb]) mb = b;
  }
  SP.dom += (mb - SP.dom) * Math.min(1, dt * 5);
  // geçmiş: 'izler' tasarımı için 0.11 sn'de bir eğrinin kopyası (en yeni başta)
  SP.hAcc += dt / .11;
  if (SP.hAcc >= 1){ SP.hAcc = Math.min(SP.hAcc - 1, .99); const r = SP.hist.length > SPH ? SP.hist.pop() : new Float32Array(SPN); r.set(SP.s); SP.hist.unshift(r); }
  return SP.any = any;
}
// kesirli banttaki değer
const spAt = (a, f) => { const i = Math.min(SPN - 2, Math.max(0, Math.floor(f))), k = clamp(f - i, 0, 1); return a[i] * (1 - k) + a[i + 1] * k; };
// [x0, y0, x1, y1, …] noktalarından yumuşak eğri (orta noktalardan geçen ikinci derece yaylar); kapalı = halka
function spPath(p, closed){
  const n = p.length;
  if (closed){
    g.moveTo((p[n - 2] + p[0]) / 2, (p[n - 1] + p[1]) / 2);
    for (let i = 0; i < n; i += 2){ const j = (i + 2) % n; g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[j]) / 2, (p[i + 1] + p[j + 1]) / 2); }
    g.closePath(); return;
  }
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < n - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  g.lineTo(p[n - 2], p[n - 1]);
}
function drawSpectrum(P, VW, VH, dt){
  if (S.spec === 'kapali' || !S.spec) return;
  if (!spStep(dt)) return;
  const m = Math.min(VW, VH), k = S.specSize || 1, wide = VW >= VH;
  const x0 = VW * (wide ? .15 : .07), w = VW - 2 * x0, y0 = VH - m * .05; // şarkı kartı (sol alt) ile durum yazısının (sağ alt) arası
  const hair = Math.max(1, m * .0015), main = Math.max(1.5, m * .0027);
  const ink = mixHex(P.bg, P.fg, .72), dim = mixHex(P.bg, P.fg, .2), acc = mixHex(P.bg, P.ac, .92);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.lineCap = 'round'; g.lineJoin = 'round';
  if (S.spec === 'izler'){
    // üst üste dizili geçmiş çizgileri: öndeki şimdi, arkadakiler birer adım önce; her çizgi arkasındakini örter, eskidikçe solar ve daralır
    const mid = SPN - 1, n = mid * 2 + 1, gap = m * .013 * k, amp = m * .075 * k, fr = SP.hAcc, rows = SP.hist.length, pts = new Array(n * 2);
    for (let h = rows; h >= 0; h--){
      const arr = h ? SP.hist[h - 1] : SP.s, age = h ? h - 1 + fr : 0, t = 1 - age / (SPH + 1); if (t <= 0) continue;
      const ww = w * (1 - age * .03), xx = VW / 2 - ww / 2, yb = y0 - age * gap;
      for (let i = 0; i < n; i++){ const u = i / (n - 1); pts[i * 2] = xx + ww * u; pts[i * 2 + 1] = yb - arr[Math.abs(i - mid)] * amp * Math.sin(Math.PI * u) * (1 - age * .04); }
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); spPath(pts); g.closePath(); g.fill();
      g.globalCompositeOperation = 'source-over'; g.beginPath(); spPath(pts);
      g.strokeStyle = mixHex(P.bg, P.fg, .06 + .66 * t * t); g.lineWidth = h ? hair : main; g.stroke();
    }
  } else if (S.spec === 'cetvel'){
    // cetvel: sık ve çok ince çentikler (bas solda, tiz sağda); her on altıncısı uzun; zarf, çentiğin üstünde vurgu renginde kısa bir iz
    const cnt = (SPN - 1) * 4 + 1, step = w / (cnt - 1), amp = m * .085 * k;
    const len = i => m * (i % 16 ? .006 : .013) + spAt(SP.v, i / 4) * amp;
    g.lineCap = 'butt'; g.lineWidth = hair;
    g.beginPath(); for (let i = 0; i < cnt; i++){ const x = Math.round(x0 + i * step) + .5; g.moveTo(x, y0); g.lineTo(x, y0 - len(i)); } g.strokeStyle = ink; g.stroke();
    g.beginPath();
    for (let i = 0; i < cnt; i++){
      const pk = spAt(SP.pk, i / 4); if (pk < spAt(SP.v, i / 4) + .05) continue;
      const x = Math.round(x0 + i * step) + .5, y = y0 - m * .006 - pk * amp - m * .006; g.moveTo(x, y); g.lineTo(x, y - m * .004);
    }
    g.strokeStyle = acc; g.stroke();
  } else if (S.spec === 'yarimton'){
    // yarım ton baskı: sabit kafeste noktalar; ses noktaları yakmaz, büyütür — yukarı doğru küçülerek kaybolur
    const cols = Math.max(24, Math.round(w / (m * .017))), st = w / cols, rows = Math.max(3, Math.round(7 * k));
    g.beginPath();
    for (let j = 0; j < rows; j++) for (let c = 0; c < cols - (j & 1); c++){
      const u = (c + .5 + (j & 1) * .5) / cols, lv = spAt(SP.s, u * (SPN - 1)) * (rows + .6);
      const r = st * .42 * Math.max(j ? 0 : .12, clamp((lv - j * .8) / (rows * .55), 0, 1)); if (r < .4) continue;
      const x = x0 + u * w, y = y0 - st * .5 - j * st * .87; g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832);
    }
    g.fillStyle = mixHex(P.bg, P.fg, .6); g.fill();
  } else if (S.spec === 'halka'){
    // titreşen halka: ekranın ortasında, yazının (ya da saatin) çevresinde tek ince çizgi; bas tepede, iki yana aynalı;
    // içinde sabit silik bir daire, dışında vurgu renginde zarf
    const cx = VW / 2, cy = VH / 2, R = m * .37, amp = m * .06 * k, cnt = SPN * 2 - 2, a = new Array(cnt * 2), b = new Array(cnt * 2);
    for (let i = 0; i < cnt; i++){
      const bi = i < SPN ? i : cnt - i, q = -1.5708 + i / cnt * 6.2832, c = Math.cos(q), s = Math.sin(q);
      const r1 = R + SP.s[bi] * amp, r2 = R + SP.pk[bi] * amp + m * .008;
      a[i * 2] = cx + c * r1; a[i * 2 + 1] = cy + s * r1; b[i * 2] = cx + c * r2; b[i * 2 + 1] = cy + s * r2;
    }
    g.beginPath(); g.arc(cx, cy, R - m * .012, 0, 6.2832); g.strokeStyle = dim; g.lineWidth = hair; g.stroke();
    g.beginPath(); spPath(b, true); g.strokeStyle = acc; g.lineWidth = hair; g.stroke();
    g.beginPath(); spPath(a, true); g.strokeStyle = ink; g.lineWidth = main; g.stroke();
  } else {
    // tel: gergin tek çizgi (bas solda, tiz sağda), uçları sabit; üstünde vurgu renginde ince zarf, en güçlü sesin üstünde tek nokta
    const amp = m * .13 * k, a = new Array(SPN * 2), b = new Array(SPN * 2), win = u => Math.pow(Math.sin(Math.PI * u), .6);
    for (let i = 0; i < SPN; i++){ const u = i / (SPN - 1), x = x0 + w * u, wn = win(u); a[i * 2] = b[i * 2] = x; a[i * 2 + 1] = y0 - SP.s[i] * amp * wn; b[i * 2 + 1] = y0 - SP.pk[i] * amp * wn; }
    g.beginPath(); g.moveTo(x0, y0 + .5); g.lineTo(x0 + w, y0 + .5); g.strokeStyle = dim; g.lineWidth = hair; g.stroke();
    g.beginPath(); spPath(b); g.strokeStyle = acc; g.lineWidth = hair; g.stroke();
    g.beginPath(); spPath(a); g.strokeStyle = ink; g.lineWidth = main; g.stroke();
    const du = clamp(SP.dom / (SPN - 1), 0, 1), dv = spAt(SP.s, SP.dom);
    if (dv > .08){ g.beginPath(); g.arc(x0 + w * du, y0 - dv * amp * win(du), m * .0055, 0, 6.2832); g.fillStyle = acc; g.fill(); }
  }
  g.restore();
}

/* ---------- albüm kapağından arka plan (arka plan türü 'kapak') ----------
   Kapak 24 piksele küçültülüp ekrana yayılır (büyütme onu bulanık renk lekelerine çevirir), üstüne tema zemini yarı
   saydam biner: yazı okunur kalır. Yavaşça kayar, basla hafif büyür. Kapak yoksa düz zemin kalır. */
const COV = {src: '', cnv: null};
function coverCanvas(){
  if (!M.thumb){ COV.src = ''; COV.cnv = null; return null; }
  if (COV.src !== M.thumb){
    const src = COV.src = M.thumb; COV.cnv = null;
    const im = new Image();
    im.onload = () => { if (COV.src !== src) return; const c = document.createElement('canvas'); c.width = c.height = 24; c.getContext('2d').drawImage(im, 0, 0, 24, 24); COV.cnv = c; COV.t0 = nowS(); };
    im.src = src.startsWith('data:') ? src : 'data:image/png;base64,' + src;
  }
  return COV.cnv;
}
function drawCover(T, P, VW, VH){
  const c = coverCanvas(); if (!c) return;
  const k = Math.max(VW, VH) * (1.35 + .05 * Math.sin(T * .11) + L.lowSlow * .03), a = clamp((nowS() - COV.t0) / 1.2, 0, 1);
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.translate(VW / 2 + Math.sin(T * .07) * VW * .04, VH / 2 + Math.cos(T * .09) * VH * .04); g.rotate(Math.sin(T * .05) * .12);
  g.globalAlpha = a; g.drawImage(c, 1, 1, 22, 22, -k / 2, -k / 2, k, k); // kenar pikselleri dışarıda: kenarda renk şeridi olmasın
  g.restore();
  // okunurluk perdesi: zemin rengi (yazıyla kontrastı tema belirler)
  g.globalAlpha = .58 * a; g.fillStyle = P.bg; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1;
}

/* ---------- şarkı kartı: ilerleme çizgisi ve dönen kapak ---------- */
setInterval(() => {
  const pg = $('pg'), im = $('art'); if (!pg || !im) return;
  const has = M.dur > 0 && !M.stopped;
  pg.hidden = !has;
  if (has) $('pgi').style.width = (clamp(songT() / M.dur, 0, 1) * 100).toFixed(2) + '%';
  im.classList.toggle('plak', !!S.record); im.classList.toggle('dur', !M.playing);
}, 500);

/* ---------- film teması ----------
   Arka plan: kapak fotoğrafı ekranı kaplar (kırpılarak), sıcak renk tonlaması, kenar kararması, çok yavaş yaklaşma.
   Satır değişince pozlama kısa bir an kıpırdar, nakarat girişinde ışık patlar (eski film makarası gibi). Kapak yoksa koyu, sıcak bir ışık lekesi.
   Yazı (drawFilm): kelimenin harfleri bulanıklıktan sırayla netleşir; renk satır boyunca pas renginden kreme kayar; yazı fotoğrafa yarı saydam karışır.
   Bazı satırların sonunda küçük bir yıldız çıkartması belirir. */
const FILM = {src: '', im: null, li: -1, tLi: 0, flash: 0, gi: 0, t: 0, g: {w: .35, s: 0, d: .18, l: 0}};
// renk tonları: her satırda biri seçilir ve fotoğraf yavaşça ona geçer (sıcak, soluk-soğuk, karanlık, açık; sırası şarkıdan)
// w: sıcak tonlama, s: soğuk soluklaştırma (renk çekilir, gri-mavi perde), d: karartma, l: aydınlatma
const FILM_G = [{w: .35, s: 0, d: .18, l: 0, c: '#5a2716'}, {w: .05, s: .6, d: .05, l: .14, c: '#56626a'}, {w: .45, s: 0, d: .45, l: 0, c: '#0d0807'}, {w: .2, s: .25, d: 0, l: .2, c: '#e6d5c0'}];
// renk değişiminde maske: zemin bir an düz renge boyanır, yazının içinden fotoğraf görünür (satır başında ~1,5 sn)
const filmSm = q => q * q * (3 - 2 * q), filmIO = q => q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;   // yumuşak / sinematik (kübik) eğri
const filmMask = x => x < 0 ? 0 : x < 1.8 ? filmSm(x / 1.8) : x < 3 ? 1 : x < 6 ? 1 - filmSm((x - 3) / 3) : 0;   // yavaş: yazı okunur kalsın
function filmImage(){
  const s0 = S.foto || '';   // yalnız seçilen fotoğraf; albüm kapağı kullanılmaz (fotoğraf yoksa düz zemin)
  if (!s0){ FILM.src = ''; FILM.im = null; return null; }
  if (FILM.src !== s0){
    const src = FILM.src = s0; FILM.im = null;
    const im = new Image();
    im.onload = () => { if (FILM.src === src){ FILM.im = im; FILM.t0 = nowS(); } };
    im.src = /^(data:|blob:|https?:|file:)/.test(src) ? src : 'data:image/png;base64,' + src;
  }
  return FILM.im;
}
function drawFilmBg(T, P, VW, VH, li){
  if (TH.mod){ filmImage(); drawModBg(T, P, VW, VH, li); return; }   // polaroid / gazete / altyazı (16-tarzlar.js)
  const im = filmImage(), m = Math.max(VW, VH);
  if (li !== FILM.li){
    FILM.li = li; FILM.tLi = T; if (li >= 0 && isChorusLi(li) && !isChorusLi(li - 1)) FILM.flash = 1;
    let k = li < 0 ? 0 : strHash((M.key || '') + li) % FILM_G.length; if (k === FILM.gi) k = (k + 1) % FILM_G.length;
    const sab = {sicak: 0, soguk: 1, karanlik: 2, acik: 3, ozel: 0}[S.gecis]; if (sab !== undefined) k = sab;   // ayardan sabit geçiş rengi
    FILM.gi = k;
    // bazı renk geçişleri şekille gelir: 1 yıldız dönerek büyür, 2 daire açılır, 3 perde soldan/sağdan süpürür; 0 düz sönme
    const hh = strHash((M.key || '') + 'g' + li);
    FILM.ak = li < 0 ? 0 : [1, 1, 2, 3, 0, 0, 0][hh % 7]; FILM.ax = .3 + (hh >> 3) % 40 / 100; FILM.ay = .3 + (hh >> 9) % 40 / 100; FILM.ad = (hh >> 15) % 2 ? 1 : -1;
  }
  const now = nowS(), fdt = clamp(now - (FILM.t || now), 0, .1); FILM.t = now;
  { const G = FILM.g, Z = FILM_G[FILM.gi], kk = 1 - Math.exp(-fdt * .3); let ds = 0; for (const q in G){ if (q === 'c') continue; G[q] += (Z[q] - G[q]) * kk; ds = Math.max(ds, Math.abs(Z[q] - G[q])); } FILM.dist = ds; }   // ~1,5 sn'lik yumuşak geçiş
  const G = FILM.g;
  const since = T - FILM.tLi;
  g.fillStyle = P.bg; g.fillRect(0, 0, VW, VH);
  if (im){
    const a = clamp((nowS() - FILM.t0) / 1.5, 0, 1), iw = im.naturalWidth || 1, ih = im.naturalHeight || 1;
    // YouTube kapaklarındaki siyah bantlar kırpılır (16:9 içinde kare kapak)
    let sx = 0, sy = 0, sw = iw, sh = ih; if (iw / ih > 1.6){ sh = ih * .75; sy = ih * .125; }
    const k = Math.max(VW / sw, VH / sh) * (1.07 + .035 * Math.sin(T * .035) + .025 * filmSm(clamp(since / 6, 0, 1)));
    const photo = (c, al) => { c.save(); c.globalAlpha = al; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      c.translate(VW / 2 + Math.sin(T * .045) * VW * .014, VH / 2 + Math.cos(T * .037) * VH * .012);
      c.drawImage(im, sx, sy, sw, sh, -sw * k / 2, -sh * k / 2, sw * k, sh * k); c.restore(); };
    photo(g, a);
    // maske katmanı: renk değişirken yazı, fotoğrafın tonlanmamış (biraz aydınlatılmış) hâlini gösterir
    FILM.p = FILM.ak ? filmIO(clamp(since / 3, 0, 1)) : 1;   // şeklin ekranı kaplama oranı
    FILM.m = (li >= 0 && mode === 'lyrics' ? (FILM.ak ? (since < 3 ? 1 : filmMask(since)) * filmSm(Math.min(1, FILM.p * 1.1)) : filmMask(since)) : 0) * a;
    if (FILM.m > .02){
      const cw = cv.width, ch = cv.height;
      if (!FILM.mc || FILM.mc.width !== cw || FILM.mc.height !== ch){ FILM.mc = document.createElement('canvas'); FILM.mc.width = cw; FILM.mc.height = ch; }
      const mx = FILM.mc.getContext('2d'); mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, cw, ch); mx.setTransform(g.getTransform());
      photo(mx, 1);
      mx.save(); mx.globalCompositeOperation = 'screen'; mx.globalAlpha = .12; mx.fillStyle = '#fff1e0'; mx.fillRect(0, 0, VW, VH); mx.restore();
      FILM.pat = g.createPattern(FILM.mc, 'no-repeat');
    } else FILM.pat = null;
    // sıcak tonlama (sepya/pas) ve hafif soluklaştırma: fotoğraf yazının arkasında kalır
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = G.w * a; g.fillStyle = '#c98a5a'; g.fillRect(0, 0, VW, VH); g.restore();
    if (G.s > .01){ g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = G.s * a; g.fillStyle = '#808080'; g.fillRect(0, 0, VW, VH); g.restore();
      g.globalAlpha = G.s * .35 * a; g.fillStyle = '#9aa6aa'; g.fillRect(0, 0, VW, VH); }
    g.globalAlpha = G.d * a; g.fillStyle = P.bg; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1;
  } else {
    // fotoğraf yok: sıcak ışık lekeli zemin; maske anında yazının içi bu zeminin parlak hâlini gösterir
    const glow = (c, k) => { const x = VW * (.38 + .06 * Math.sin(T * .05)), y = VH * (.4 + .05 * Math.cos(T * .04)), r = c.createRadialGradient(x, y, 0, x, y, m * .75 * k);
      r.addColorStop(0, k > 1 ? '#e8b48a' : '#6b3a24'); r.addColorStop(.45, k > 1 ? '#a05a36' : '#2e1a12'); r.addColorStop(1, k > 1 ? '#4a2a1c' : P.bg); c.fillStyle = r; c.fillRect(0, 0, VW, VH); };
    glow(g, 1);
    FILM.p = FILM.ak ? filmIO(clamp(since / 3, 0, 1)) : 1;
    FILM.m = li >= 0 && mode === 'lyrics' ? (FILM.ak ? (since < 3 ? 1 : filmMask(since)) * filmSm(Math.min(1, FILM.p * 1.1)) : filmMask(since)) : 0;
    if (FILM.m > .02){
      const cw = cv.width, ch = cv.height;
      if (!FILM.mc || FILM.mc.width !== cw || FILM.mc.height !== ch){ FILM.mc = document.createElement('canvas'); FILM.mc.width = cw; FILM.mc.height = ch; }
      const mx = FILM.mc.getContext('2d'); mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, cw, ch); mx.setTransform(g.getTransform()); glow(mx, 1.3);
      FILM.pat = g.createPattern(FILM.mc, 'no-repeat');
    } else FILM.pat = null;
    if (G.s > .01){ g.globalAlpha = G.s * .4; g.fillStyle = '#7d8a90'; g.fillRect(0, 0, VW, VH); }
    g.globalAlpha = G.d * .8; g.fillStyle = '#000'; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1;
  }
  // pozlama: satır başında kısa kıpırtı (bir an açılıp kapanır), vuruşta çok hafif nefes
  const flick = Math.exp(-since * 1.6) * filmSm(clamp(since / .5, 0, 1)) * .06 + (S.beatflash ? L.beat * .05 : 0) + G.l * .5;
  FILM.flash = Math.max(0, FILM.flash - (1 / 60) * .8);
  const fl = Math.max(flick, filmSm(FILM.flash) * .7);
  if (fl > .005){ g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = fl; g.fillStyle = '#ffe9cf'; g.fillRect(0, 0, VW, VH); g.restore(); }
  // maske anı: zemin satırın tonunun düz rengine boyanır (fotoğraf yalnız yazının içinden görünür)
  if (FILM.m > .01){
    const ak = FILM.ak, p = FILM.p, cx = VW * FILM.ax, cy = VH * FILM.ay, dg = Math.hypot(Math.max(cx, VW - cx), Math.max(cy, VH - cy));
    g.save(); g.fillStyle = S.gecis === 'ozel' && S.gecisRenk ? S.gecisRenk : FILM_G[FILM.gi].c; g.globalAlpha = (ak && p < 1 ? 1 : FILM.m) * .8;
    if (ak && p < 1){
      if ('filter' in g) g.filter = 'blur(' + (Math.min(VW, VH) * (.012 + .03 * p)).toFixed(1) + 'px)';   // yumuşak kenar
      g.beginPath();
      if (ak === 1){   // yıldız: iç yarıçapı ekranı kaplayana dek dönerek büyür
        const R = p * dg / .4, rot = (1 - p) * (1 - p) * 2.2 * FILM.ad;
        for (let i = 0; i < 10; i++){ const r = i % 2 ? R * .45 : R, an = -Math.PI / 2 + rot + i * Math.PI / 5; g.lineTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r); }
        g.closePath();
      } else if (ak === 2) g.arc(cx, cy, p * dg * 1.02, 0, Math.PI * 2);
      else { const x = FILM.ad > 0 ? -VW * .2 : VW * 1.2, x2 = x + FILM.ad * p * VW * 1.4; g.moveTo(x, -10); g.lineTo(x2 + FILM.ad * VW * .2, -10); g.lineTo(x2, VH + 10); g.lineTo(x, VH + 10); g.closePath(); }
      g.fill();
      g.filter = 'none';
      if (ak === 1 && p > .02){ g.globalAlpha = .4 * (1 - p) * (1 - p); g.strokeStyle = P.fg; g.lineWidth = Math.max(1.5, Math.min(VW, VH) * .003); g.stroke(); }
    } else g.fillRect(0, 0, VW, VH);
    g.restore();
  }
  // film greni
  if (!FILM.gr){ const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'), d = x.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4){ const v = Math.random() * 255 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); FILM.gr = g.createPattern(c, 'repeat'); }
  if (!REDUCED){ const fr = Math.floor(nowS() * 24); if (fr !== FILM.gf){ FILM.gf = fr; FILM.gx = (Math.random() * 160) | 0; FILM.gy = (Math.random() * 160) | 0; }   // gren 24 kare/sn değişir (film gibi)
    g.save(); g.globalAlpha = .045; g.translate(FILM.gx, FILM.gy);
    g.fillStyle = FILM.gr; g.fillRect(-160, -160, VW + 320, VH + 320); g.restore(); }
  // kenar kararması
  const v = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .3, VW / 2, VH / 2, m * .75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,5,3,.62)');
  g.fillStyle = v; g.fillRect(0, 0, VW, VH);
}
// film yazısı: harfler sırayla bulanıklıktan netleşip hafifçe yerine oturur; gelecek kelimeler görünmez
function drawFilm(b, w, age, P, st, a, U, V, anchor){
  if (TH.mod || st === 0 || age <= 0) return;
  const A = w.asc, D = w.desc, H = A + D, n = w.chars.length, cy = (D - A) / 2;
  const scr = setXform(anchor, U, V, w.s, w.w100 / 2, cy); if (!scr) return;
  g.font = w.font;
  const blurOk = 'filter' in g, dpr = window.KK && window.KK.dpr || devicePixelRatio || 1;
  const lag = Math.min(.11, .9 / Math.max(1, n));
  // renk değişirken yazı maske gibi arkadaki fotoğrafı gösterir (desen ekran piksellerine hizalanır)
  let pat = FILM.pat && FILM.m > .02 ? FILM.pat : null;
  if (pat){ try { pat.setTransform(g.getTransform().invertSelf()); } catch(_){ pat = null; } }
  for (let i = 0; i < n; i++){
    const q = clamp((age - i * lag) / 1.3, 0, 1); if (q <= 0) break;
    const eq = 1 - Math.pow(1 - q, 3), ad = (i + 1 < n ? w.offs[i + 1] : w.w100) - w.offs[i];
    g.fillStyle = P.fg;   // tek renk: soluk beyaz
    const bl = (1 - eq) * 20 * dpr;
    if (blurOk) g.filter = bl > .4 ? 'blur(' + bl.toFixed(1) + 'px)' : 'none';
    const al = a * .86 * Math.min(1, eq * 1.3), y = (1 - eq) * H * .08, mk = pat ? FILM.m : 0;
    if (mk < .98){ g.globalAlpha = al * (1 - mk); g.fillText(w.chars[i], w.offs[i], y); }
    if (mk > .02){ const fs = g.fillStyle; g.fillStyle = pat; g.globalAlpha = Math.min(1, al * 1.15) * mk; g.fillText(w.chars[i], w.offs[i], y); g.fillStyle = fs; }
  }
  if (blurOk) g.filter = 'none';
  // yıldız çıkartması: bazı satırların son kelimesinin ardında, kelime söylendikten sonra döne döne belirir
  const lw = lineWords[w.li];
  if (lw && w === lw[lw.length - 1] && hash01(w.li * 29 + 5) < .28){
    const q = easeOut(clamp((age - .8) / 1.1, 0, 1)); if (q <= 0) return;
    const r = H * .32, x = w.w100 + r * 1.7, y = -A * .1 + (hash01(w.li * 3) - .5) * H * .5, rot = (1 - q) * 1.4 + age * .12;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(q, q); g.beginPath();
    for (let k = 0; k < 10; k++){ const rr = k % 2 ? r * .45 : r, an = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
    g.closePath(); g.globalAlpha = a * .8; g.fillStyle = P.fg; g.fill(); g.restore();
  }
}
// film: satır, son kelimesi söylendikten sonra sıradaki satır gelmeden yavaşça söner (sıradaki satırdan en geç 1 sn önce başlar)
function filmFade(b, T){
  const nx = lineWords[b.li + 1], lw = lineWords[b.li]; if (!nx || !nx.length || !lw) return 1;
  const t1 = nx[0].t - EARLY, f0 = Math.max(lw[lw.length - 1].t + .8, t1 - 2);
  if (T <= f0) return 1;
  return 1 - filmIO(clamp((T - f0) / Math.max(.35, t1 - f0), 0, 1));
}

// ===== src/16-tarz-blok.js =====
/* ---------- Blok teması (16-tarz-blok.js) ----------
   Blok dünyası (MC tarzı): sahne düşük çözünürlükte çizilip pikselleri büyütülerek gösterilir.
   Gökyüzü kıtada gündüz, nakaratta gün batımı, uzun müzik arasında gece (yıldızlar); kare güneş/ay şarkıyla gökte ilerler,
   düz bulutlar kayar. Altta katmanlı arazi (çimen, toprak, taş, cevher noktaları, kübik ağaçlar) yavaşça kayar.
   Sözler: her harfin pikselleri birer blok olur; kelime söylenirken bloklar sütun sütun yukarıdan düşüp oturur,
   söylenen kelime altın rengine döner ve vuruşta zıplar. Satır biterken bloklar çatlar ve kırıntı olup dağılır. */
const BLK = {lr: null, lc: null, terr: null, tk: '', words: new Map(), key: '', plan: []};
const BLK_SKY = {gun: ['#79a6ff', '#c4dcff'], bat: ['#f0784a', '#ffd38c'], gece: ['#0b1030', '#24305c']};
const blkH = (i, s) => hash01(i * 7919 + (s || 0) * 104729);
const blkCol = (hx, d) => mixHex(hx, d > 0 ? '#ffffff' : '#000000', Math.abs(d));

// harf pikselleri: kelime piksel fontla küçük çizilir, eşikten geçen her nokta bir blok
function blkGlyphs(word){
  let r = BLK.words.get(word); if (r) return r;
  const c = document.createElement('canvas'), x = c.getContext('2d'), fs = 16.8;   // fontun pikseli 2 blok: harfler net ve okunaklı
  x.font = '500 ' + fs + 'px "Pixelify Sans", monospace'; const w = Math.ceil(x.measureText(word).width) + 2, h = 26;
  c.width = Math.max(1, w); c.height = h; x.font = '500 ' + fs + 'px "Pixelify Sans", monospace'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.fillText(word, 1, 20);
  const d = x.getImageData(0, 0, c.width, h).data, px = [];
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < c.width; xx++) if (d[(yy * c.width + xx) * 4 + 3] > 85) px.push([xx, yy]);   // düşük eşik: ö, ü, ı noktaları kaybolmasın
  let x1 = 0; px.forEach(p => { x1 = Math.max(x1, p[0]); });
  r = {px, w: Math.max(3, x1 + 1)}; if (BLK.words.size > 400) BLK.words.clear(); BLK.words.set(word, r); return r;
}
// arazi şeridi: bir kez çizilir (ekran boyutu değişince yeniden), sonra kaydırılır
function blkTerrain(W, H){
  const k = W + 'x' + H; if (BLK.tk === k) return BLK.terr; BLK.tk = k;
  const tw = W * 2, th = Math.round(H * .42), c = document.createElement('canvas'); c.width = tw; c.height = th; const x = c.getContext('2d');
  const T8 = 8, cols = Math.ceil(tw / T8);
  // arka tepeler (soluk)
  x.fillStyle = '#5c8a6a'; for (let i = 0; i < cols; i++){ const hh = Math.round(th * .55 + Math.sin(i * .21) * th * .12 + Math.sin(i * .07 + 2) * th * .1); x.fillRect(i * T8, th - hh, T8, hh); }
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(160,200,255,.35)'; x.fillRect(0, 0, tw, th); x.globalCompositeOperation = 'source-over';   // uzak tepeler soluk (yalnız tepelerin üstüne)
  // ön arazi: çimen, toprak, taş
  const top = [];
  for (let i = 0; i < cols; i++){
    const hh = Math.max(3, Math.round((th * .34 + Math.sin(i * .33) * th * .08 + Math.sin(i * .11 + 1) * th * .06) / T8)) * T8; top.push(th - hh);
    for (let y = th - hh; y < th; y += T8){
      const depth = (y - (th - hh)) / T8, base = depth === 0 ? '#5aa83a' : depth < 3 ? '#8a5a35' : '#7d7d7d';
      for (let py = 0; py < T8; py += 2) for (let pxx = 0; pxx < T8; pxx += 2){
        const n = blkH(i * 97 + y * 13 + py * 5 + pxx, 3); let col = blkCol(base, (n - .5) * .22);
        if (depth === 0 && py >= 4) col = blkCol('#8a5a35', (n - .5) * .2);   // çimenin altı toprak
        if (depth >= 3 && n > .965) col = ['#f2d25a', '#6fe0e8', '#d9483b', '#3a3a3a'][Math.floor(blkH(i + y, 9) * 4)];   // cevher noktaları
        x.fillStyle = col; x.fillRect(i * T8 + pxx, y + py, 2, 2);
      }
    }
    // kübik ağaç
    if (blkH(i, 5) > .9 && i > 1 && i < cols - 2){
      const y0 = th - hh; x.fillStyle = '#6b4a2b'; x.fillRect(i * T8 + 3, y0 - 20, 3, 20);
      for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++){ x.fillStyle = blkCol('#3f8a2e', (blkH(i * 31 + a * 7 + b, 6) - .5) * .3); x.fillRect(i * T8 - 6 + a * 5, y0 - 34 + b * 5, 5, 5); }
    }
  }
  BLK.terr = {c, th, top}; return BLK.terr;
}
// satır planı: her söz satırı bir sahne; satır sonraki satır gelince kırılır
function blkPlan(){
  const key = (M.key || '') + ':' + lineWords.length; if (BLK.key === key) return BLK.plan;
  BLK.key = key; const plan = [];
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return;
    const nx = lineWords.slice(li + 1).find(x => x && x.length), end = lw[lw.length - 1].t;
    plan.push({li, t0: lw[0].t - EARLY - .35, tb: nx ? Math.min(nx[0].t - EARLY - .1, end + 2.8) : end + 3, ch: isChorusLi(li)});
  });
  BLK.plan = plan; return plan;
}
function drawBlok(T, P, VW, VH, li){
  const portrait = VW < VH, W = portrait ? 216 : 384, H = Math.max(120, Math.round(W * VH / VW));
  if (!BLK.lr){ BLK.lr = document.createElement('canvas'); BLK.lc = BLK.lr.getContext('2d'); }
  if (BLK.lr.width !== W || BLK.lr.height !== H){ BLK.lr.width = W; BLK.lr.height = H; }
  const x = BLK.lc, plan = blkPlan(), dur = M.dur || 200;
  x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false;
  // gökyüzü: kıta gündüz, nakarat gün batımı, uzun arada gece
  const cur = plan.find(p => T >= p.t0 && T < p.tb + .4), chorus = cur ? cur.ch : false;
  const nextP = plan.find(p => p.t0 > T), gap = !cur && (!nextP || nextP.t0 - T > 2.5);
  const want = gap ? 2 : chorus ? 1 : 0; BLK.sky = BLK.sky == null ? want : BLK.sky + (want - BLK.sky) * .03;
  const prog = clamp(T / dur, 0, 1), d3 = b3dInit();
  if (d3){ b3dDraw(T, VW, VH, BLK.sky, prog, chorus); x.clearRect(0, 0, W, H); }
  else blkBg2d(x, T, W, H, prog, portrait);
  // ekrana: 3D yoksa 2D manzara pikselli büyütülür
  if (!d3){ g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(BLK.lr, 0, 0, VW, VH); g.restore(); g.imageSmoothingEnabled = true; }
  // sözler: Minecraft /title yazısı gibi, tam çözünürlükte keskin
  blkTitle(plan, cur, T, VW, VH);
  blkXP(plan, T, VW, VH, prog);
}
function blkBg2d(x, T, W, H, prog, portrait){
  const s0 = BLK.sky, A = s0 < 1 ? BLK_SKY.gun : BLK_SKY.bat, B = s0 < 1 ? BLK_SKY.bat : BLK_SKY.gece, u = s0 < 1 ? s0 : s0 - 1;
  const top = mixHex(A[0], B[0], u), bot = mixHex(A[1], B[1], u);
  for (let y = 0; y < H; y += 2){ x.fillStyle = mixHex(top, bot, y / H); x.fillRect(0, y, W, 2); }
  // yıldızlar
  const night = clamp(s0 - 1, 0, 1); if (night > .05) for (let i = 0; i < 60; i++){ x.globalAlpha = night * (.5 + .5 * Math.sin(T * 2 + i)); x.fillStyle = '#fff'; x.fillRect(Math.floor(blkH(i, 1) * W), Math.floor(blkH(i, 2) * H * .5), 1, 1); }
  x.globalAlpha = 1;
  // güneş / ay: şarkı boyunca gökte ilerler
  const sx = Math.round(W * (.1 + .8 * prog)), sy = Math.round(H * (.32 - .2 * Math.sin(Math.PI * prog))), ss = portrait ? 12 : 16, pul = Math.round((L.beat || 0) * 2);
  x.fillStyle = night > .5 ? 'rgba(220,230,255,.25)' : 'rgba(255,240,180,.35)'; x.fillRect(sx - ss / 2 - 3 - pul, sy - ss / 2 - 3 - pul, ss + 6 + pul * 2, ss + 6 + pul * 2);
  x.fillStyle = night > .5 ? '#e8ecf4' : '#fff3b0'; x.fillRect(sx - ss / 2, sy - ss / 2, ss, ss);
  if (night > .5){ x.fillStyle = '#c9cfdc'; x.fillRect(sx - 3, sy - 2, 3, 3); x.fillRect(sx + 2, sy + 3, 2, 2); }
  // bulutlar
  for (let i = 0; i < 6; i++){
    const cw = 24 + Math.floor(blkH(i, 4) * 34), cx = ((blkH(i, 3) * (W + 80) + T * (3 + i % 3)) % (W + 80)) - 60, cy = Math.round(H * (.06 + blkH(i, 7) * .22));
    x.fillStyle = night > .5 ? 'rgba(120,130,170,.6)' : 'rgba(255,255,255,.9)'; x.fillRect(Math.round(cx), cy, cw, 6); x.fillRect(Math.round(cx) + 6, cy - 4, cw - 14, 4);
  }
  // arazi (iki kez yan yana, kayar)
  const tr = blkTerrain(W, H), off = Math.floor((T * 6) % tr.c.width);
  x.drawImage(tr.c, -off, H - tr.th); x.drawImage(tr.c, tr.c.width - off, H - tr.th);
  if (night > 0){ x.fillStyle = 'rgba(5,10,40,' + (night * .45).toFixed(3) + ')'; x.fillRect(0, 0, W, H); }
}
function blkLine(x, p, T, W, H, shake){
  const lw = lineWords[p.li], ws = lw.map(w => (w.raw || '').trim()).filter(Boolean); if (!ws.length) return;
  const gl = ws.map(blkGlyphs), sp = 5;
  // blok boyutu: satır ekrana sığsın; sığmazsa iki satıra böl
  // satır ekrana sığsın: gerekirse 2-3 satıra bölünür (bloklar en az 2 piksel kalsın)
  const wid = r => r.reduce((a, i) => a + gl[i].w, 0) + sp * (r.length - 1), all = ws.map((_, i) => i);
  let rows = [all], B = 1;
  for (let k = 1; k <= Math.min(3, ws.length); k++){
    const rr = []; let i0 = 0; for (let j = 0; j < k; j++){ const n = Math.round((ws.length - i0) / (k - j)); rr.push(all.slice(i0, i0 + n)); i0 += n; }
    rows = rr; B = Math.min(2, Math.floor(W * .92 / Math.max(1, ...rows.map(wid)))); if (B >= 2) break;
  }
  B = Math.max(1, B);
  const lineH = 22 * B, y0 = Math.round(H * .42 - rows.length * lineH / 2) + shake, brk = T - p.tb;
  const mat = p.ch ? '#f0c64a' : '#b28a58', hot = p.ch ? '#fff2a8' : '#ffd34d';
  rows.forEach((r, ri) => {
    let cx = Math.round((W - wid(r) * B / B * B) / 2), yRow = y0 + ri * lineH;
    cx = Math.round((W - wid(r) * B) / 2);
    r.forEach(wi => {
      const w = lw[lw.findIndex((q, k) => k === wi)] || lw[wi], g0 = gl[wi], ts = (lw[wi] ? lw[wi].t : lw[0].t) - EARLY, nxt = lw[wi + 1] ? lw[wi + 1].t - EARLY : ts + .6;
      const singing = T >= ts && T < nxt + .15, bob = singing ? Math.round((L.beat || 0) * 2) : 0;
      g0.px.forEach(([px, py], bi) => {
        const id = p.li * 1000 + wi * 97 + bi, bx = cx + px * B, by = yRow + py * B - bob;
        if (brk > 0){
          // kırıntı: her blok kendi hızıyla savrulur, yerçekimiyle düşer
          const t = brk, vx = (blkH(id, 1) - .5) * 60, vy = -20 - blkH(id, 2) * 40, life = .7 + blkH(id, 3) * .5; if (t > life) return;
          x.globalAlpha = 1 - t / life; x.fillStyle = blkCol(mat, (blkH(id, 4) - .5) * .4);
          const sz = Math.max(1, Math.round(B * (1 - t / life * .5)));
          x.fillRect(Math.round(bx + vx * t), Math.round(by + vy * t + 90 * t * t), sz, sz); x.globalAlpha = 1; return;
        }
        // yerleşme: sütun sütun yukarıdan düşer, sekerek oturur
        const tb = ts + px * .005 + py * .002, a = (T - tb) / .28; if (a <= 0) return;
        const e = a >= 1 ? 1 : 1 - Math.pow(1 - a, 3) * Math.abs(Math.cos(a * Math.PI * 1.5)), dy = Math.round((1 - e) * -10 * B);
        const col = singing ? hot : T > nxt ? mat : blkCol(mat, -.08);
        x.fillStyle = 'rgba(20,14,8,.55)'; x.fillRect(bx - 1, by + dy - 1, B + 2, B + 2); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(bx + 1, by + dy + 2, B, B);   // koyu kenar: arka plan ne olursa olsun okunur
        x.fillStyle = col; x.fillRect(bx, by + dy, B, B);
        if (B >= 3){ x.fillStyle = blkCol(col, .35); x.fillRect(bx, by + dy, B, 1); x.fillStyle = blkCol(col, -.35); x.fillRect(bx, by + dy + B - 1, B, 1); x.fillRect(bx + B - 1, by + dy, 1, B); }
        // satır bitmeden çatlar
        const crack = (T - (p.tb - .3)) / .3; if (crack > 0 && blkH(id, 8) < crack * .8){ x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(bx + Math.floor(blkH(id, 9) * B), by + dy + Math.floor(blkH(id, 10) * B), 1, 1); }
      });
      cx += (g0.w + sp) * B;
    });
  });
}

// söz satırı: Minecraft başlık yazısı. Söylenen kelimeler beyaz (nakaratta altın), şu anki sarı ve hafif büyür,
// henüz gelmeyenler soluk.
const BLK_FONT = '"Pixelify Sans", "Courier New", monospace';
function blkWrap(ws, fs, maxW){
  g.font = `500 ${fs}px ${BLK_FONT}`; const sp = g.measureText(' ').width, rows = [[]]; let w = 0;
  ws.forEach((t, i) => { const ww = g.measureText(t).width; if (rows[rows.length - 1].length && w + sp + ww > maxW){ rows.push([]); w = 0; } w += (w ? sp : 0) + ww; rows[rows.length - 1].push({t, i, ww}); });
  return {rows, sp};
}
function blkText(t, x, y, fs, col, a){
  const o = Math.max(2, Math.round(fs / 11)); g.globalAlpha = a;
  g.fillStyle = mixHex(col, '#000000', .75); g.fillText(t, x + o, y + o);
  g.fillStyle = col; g.fillText(t, x, y);
}
function blkTitle(plan, cur, T, VW, VH){
  const portrait = VW < VH, show = plan.filter(p => T >= p.t0 && T < p.tb + .45);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.textBaseline = 'middle'; g.textAlign = 'left';
  // okunurluk için yazının arkasında yumuşak koyuluk
  if (show.length){ const cy = VH * .4, gr = g.createRadialGradient(VW / 2, cy, 0, VW / 2, cy, Math.max(VW, VH) * .55);
    gr.addColorStop(0, 'rgba(0,0,0,.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(0, 0, VW, VH); }
  show.forEach(p => {
    const lw = lineWords[p.li], ws = lw.map(w => (w.raw || '').trim()); if (!ws.some(Boolean)) return;
    const inA = clamp((T - p.t0) / .25, 0, 1), outA = clamp(1 - (T - p.tb) / .4, 0, 1), a = inA * outA;
    const sc = 1 + (1 - inA) * .08, lift = (1 - outA) * VH * .03;
    let fs = Math.round(portrait ? VW * .1 : Math.min(VH * .1, VW * .068)), L2;
    for (;;){ L2 = blkWrap(ws, fs, VW * .86); if (L2.rows.length <= 3 || fs < 14) break; fs = Math.round(fs * .88); }
    const lh = fs * 1.25, y0 = VH * .4 - (L2.rows.length - 1) * lh / 2 - lift;
    const base = p.ch ? '#ffcc33' : '#ffffff';
    g.font = `500 ${fs}px ${BLK_FONT}`;
    L2.rows.forEach((row, r) => {
      const rw = row.reduce((s2, c) => s2 + c.ww, 0) + L2.sp * (row.length - 1); let x = VW / 2 - rw / 2;
      row.forEach(c => {
        const w = lw[c.i], wt = w.t - EARLY, nx = lw[c.i + 1], sung = T >= wt, now = sung && (!nx || T < nx.t - EARLY);
        const pop = now ? 1 + .14 * Math.max(0, 1 - (T - wt) / .18) : 1, cx = x + c.ww / 2, cy = y0 + r * lh;
        g.save(); g.translate(VW / 2 + (cx - VW / 2) * sc, VH * .4 + (cy - VH * .4) * sc); g.scale(sc * pop, sc * pop);
        blkText(c.t, -c.ww / 2, 0, fs, now ? '#ffff55' : base, a * (sung ? 1 : .32));
        g.restore(); x += c.ww + L2.sp;
      });
    });
  });
  g.restore(); g.globalAlpha = 1;
}
// Minecraft deneyim çubuğu: şarkının ilerlemesi, üstünde satır numarası (seviye)
function blkXP(plan, T, VW, VH, prog){
  const portrait = VW < VH, bw = Math.round(Math.min(VW * (portrait ? .8 : .46), 900)), bh = Math.max(6, Math.round(bw / 72)), bx = Math.round((VW - bw) / 2), by = Math.round(VH - bh - VH * (portrait ? .06 : .05));
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .95;
  g.fillStyle = '#000000'; g.fillRect(bx - 2, by - 2, bw + 4, bh + 4); g.fillStyle = '#2c2c2c'; g.fillRect(bx, by, bw, bh);
  const fw = Math.round(bw * prog); g.fillStyle = '#80ff20'; g.fillRect(bx, by, fw, bh); g.fillStyle = '#c8ff80'; g.fillRect(bx, by, fw, Math.max(1, Math.round(bh / 3)));
  g.fillStyle = 'rgba(0,0,0,.55)'; for (let k = 1; k < 18; k++) g.fillRect(bx + Math.round(bw * k / 18), by, Math.max(1, Math.round(bh / 5)), bh);
  const lvl = plan.filter(p => T >= p.t0).length, fs = Math.round(bh * 2.4);
  g.font = `500 ${fs}px ${BLK_FONT}`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = Math.max(2, fs / 6); g.strokeStyle = '#000000';
  g.strokeText(String(lvl), VW / 2, by - bh * .4); g.fillStyle = '#80ff20'; g.fillText(String(lvl), VW / 2, by - bh * .4);
  g.restore(); g.globalAlpha = 1;
}

// ===== src/16-tarz-blok3d.js =====
/* --- Blok teması 3D: dört Minecraft tarzı alan, portallarla gezinti ---
   Köy → Kiraz bahçesi → Maden → Nether → Köy ... Şarkının bölümleri değiştikçe (nakarat girişi/çıkışı) kamera önündeki
   portaldan geçip sıradaki alana çıkar. Kamera oyuncu gözü yüksekliğinde, sallanmadan yolda yürür.
   Dokular burada elle çizilir (16x16, canlı vanilla tarzı). Işık Minecraft'taki gibi bloklara işlenir: gök ışığı,
   meşale/lav/ışık taşı ışığı, yüz gölgesi (üst parlak, yanlar koyu) ve köşe gölgesi (AO). */
const BK3 = {ok: null, atlasRaw: null, X: 48, Y: 48, Z: 128, SP: 2.4, EYE: 1.62, areas: {}};
const BK3_ORDER = ['koy', 'kiraz', 'maden', 'nether'];
const b3PX = z => Math.sin(z / BK3.Z * Math.PI * 2) * 3;     // yolun orta çizgisi (dünya x)
const b3W = z => ((z % BK3.Z) + BK3.Z) % BK3.Z;
function b3N(x, z, s, seed){
  const pz = BK3.Z / s, xi = Math.floor(x / s), zi = Math.floor(z / s), fx = x / s - xi, fz = z / s - zi;
  const h = (a, b) => blkH(a * 131 + (((b % pz) + pz) % pz) * 977, seed + s), sm = t => t * t * (3 - 2 * t);
  const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
  return (a + (b - a) * sm(fx)) * (1 - sm(fz)) + (c + (d - c) * sm(fx)) * sm(fz);
}
function b3N3(x, y, z, s, seed){
  const pz = BK3.Z / s, xi = Math.floor(x / s), yi = Math.floor(y / s), zi = Math.floor(z / s), fx = x / s - xi, fy = y / s - yi, fz = z / s - zi;
  const h = (a, b, c) => blkH(a * 131 + b * 1543 + (((c % pz) + pz) % pz) * 7919, seed + s), sm = t => t * t * (3 - 2 * t), u = sm(fx), v = sm(fy), w = sm(fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h(xi, yi, zi), h(xi + 1, yi, zi), u), L(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
           L(L(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), L(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}
const b3cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const b3tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

/* ---------- dokular ---------- */
function b3Paint(x, ox, oy){
  const P = (i, j, c) => { x.fillStyle = c; x.fillRect(ox + i, oy + j, 1, 1); }, C = (i, j) => x.clearRect(ox + i, oy + j, 1, 1);
  const tn = (i, j, s, sd) => { const n = 16 / s, xi = Math.floor(i / s), yi = Math.floor(j / s), fx = i / s - xi, fy = j / s - yi, h = (a, b) => blkH(((a % n + n) % n) * 31 + ((b % n + n) % n) * 7, sd);
    return (h(xi, yi) * (1 - fx) + h(xi + 1, yi) * fx) * (1 - fy) + (h(xi, yi + 1) * (1 - fx) + h(xi + 1, yi + 1) * fx) * fy; };
  const pick = (cols, v) => cols[Math.max(0, Math.min(cols.length - 1, Math.floor(v * cols.length)))];
  const pal = (cols, sd, cl = .5, sz = 4) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) P(i, j, pick(cols, cl * tn(i, j, sz, sd) + (1 - cl) * blkH(i * 16 + j, sd))); };
  const holes = (sd, p) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if (blkH(i * 16 + j, sd) < p) C(i, j); };
  return {P, C, tn, pick, pal, holes};
}
const B3C_ST = ['#686868', '#747474', '#7f7f7f', '#8a8a8a', '#969696'];
const BK3C = {
  grass: ['#4c8a26', '#59992e', '#66a836', '#73b63f', '#82c44b'],
  dirt: ['#5e3f26', '#6e4b2f', '#7d5838', '#8b6342', '#9a704b'],
  stone: ['#686868', '#747474', '#7f7f7f', '#8a8a8a', '#969696'],
  planks: ['#9c7944', '#a9854e', '#b69258', '#c29e63'],
  nrack: ['#4c1616', '#5e1e1e', '#712626', '#833030', '#963b3b']
};
function b3AtlasDrawn(){
  const c = b3cv(128, 128), x = c.getContext('2d');
  let D;
  const ore = (base, cols, sd) => { base(); for (let k = 0; k < 4; k++){ const cx = 2 + blkH(k, sd) * 12, cy = 2 + blkH(k, sd + 1) * 12;
    for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ const d = Math.hypot(i - cx, j - cy); if (d < 1.9 && blkH(i * 16 + j + k * 7, sd + 2) < 1.15 - d * .3) D.P(i, j, D.pick(cols, blkH(i * 9 + j, sd + 3) * .7 + (d < 1 ? .3 : 0))); } } };
  const rings = (bark, a, b, sd) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ const r = Math.max(Math.abs(i - 7.5), Math.abs(j - 7.5)); D.P(i, j, r > 6.5 ? D.pick(bark, blkH(i * 16 + j, sd)) : Math.floor(r) % 2 ? a : b); } };
  const bark = (cols, sd) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) D.P(i, j, D.pick(cols, .75 * blkH(i, sd) + .25 * blkH(i * 16 + j, sd + 1))); };
  const flower = (pet, mid, sd) => { for (let j = 8; j < 16; j++) D.P(7, j, '#3f8a24'); D.P(6, 12, '#4f9c2e'); D.P(5, 11, '#4f9c2e'); D.P(8, 13, '#4f9c2e'); D.P(9, 12, '#4f9c2e');
    for (let i = 5; i <= 9; i++) for (let j = 3; j <= 7; j++) if (Math.abs(i - 7) + Math.abs(j - 5) <= 3) D.P(i, j, D.pick(pet, blkH(i * 16 + j, sd))); D.P(7, 5, mid); };
  const blades = (cols, sd, n) => { for (let k = 0; k < n; k++){ const x0 = 1 + Math.floor(blkH(k, sd) * 14), h = 5 + Math.floor(blkH(k, sd + 1) * 10), lean = blkH(k, sd + 2) > .5 ? 1 : -1;
    for (let j = 0; j < h; j++) D.P(Math.max(0, Math.min(15, x0 + (j > h * .55 ? lean : 0))), 15 - j, D.pick(cols, (j / h) * .7 + blkH(k * 16 + j, sd + 3) * .3)); } };
  const T = [
    /* 0 çimen üst */ () => D.pal(BK3C.grass, 1, .45, 4),
    /* 1 çimen yan */ () => { D.pal(BK3C.dirt, 2); for (let i = 0; i < 16; i++){ const d = 3 + (blkH(i, 40) > .55 ? 1 : 0) + (blkH(i, 41) > .85 ? 2 : 0); for (let j = 0; j < d; j++) D.P(i, j, D.pick(BK3C.grass, .3 + blkH(i * 7 + j, 42) * .7)); } },
    /* 2 toprak */ () => D.pal(BK3C.dirt, 3, .5, 4),
    /* 3 taş */ () => D.pal(BK3C.stone, 4, .65, 4),
    /* 4 parke taş */ () => { const pts = []; for (let k = 0; k < 11; k++) pts.push([blkH(k, 43) * 16, blkH(k, 44) * 16, blkH(k, 45)]);
      for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ let d1 = 99, d2 = 99, s0 = 0; pts.forEach(p => { for (const a of [-16, 0, 16]) for (const b of [-16, 0, 16]){ const d = Math.hypot(i + .5 - p[0] - a, j + .5 - p[1] - b); if (d < d1){ d2 = d1; d1 = d; s0 = p[2]; } else if (d < d2) d2 = d; } });
        D.P(i, j, d2 - d1 < 1.1 ? '#4a4a4a' : D.pick(['#6c6c6c', '#7c7c7c', '#8c8c8c', '#9e9e9e'], s0 * .75 + blkH(i * 16 + j, 46) * .25)); } },
    /* 5 meşe kütük yan */ () => bark(['#4a3720', '#5a4428', '#6a5131', '#7a5f3a'], 50),
    /* 6 meşe kütük üst */ () => rings(['#5a4428', '#4a3720'], '#b89260', '#a37e4e', 51),
    /* 7 meşe yaprak */ () => { D.pal(['#2a6e14', '#348019', '#3f9020', '#4c9f28', '#5bad33'], 7, .4, 4); D.holes(70, .12); },
    /* 8 meşe tahta */ () => { D.pal(BK3C.planks, 8, .3, 4); for (let k = 0; k < 4; k++){ for (let i = 0; i < 16; i++) D.P(i, k * 4 + 3, '#765730'); const x0 = (k * 7 + 3) % 16; for (let j = 0; j < 3; j++) D.P(x0, k * 4 + j, '#765730'); } },
    /* 9 cam */ () => { for (let i = 0; i < 16; i++){ D.P(i, 0, '#dcf0f7'); D.P(i, 15, '#a9d0de'); D.P(0, i, '#dcf0f7'); D.P(15, i, '#a9d0de'); } for (let k = 3; k < 8; k++){ D.P(k, k + 1, '#ffffff'); D.P(k + 1, k + 1, '#ffffff'); } D.P(11, 10, '#ffffff'); D.P(12, 11, '#ffffff'); },
    /* 10 çakıl */ () => D.pal(['#5a5450', '#6f6964', '#837c77', '#9a928c', '#b2aaa4'], 10, .3, 2),
    /* 11 patika üst */ () => D.pal(['#8a6a3a', '#987844', '#a6854e', '#b39259'], 11, .5, 4),
    /* 12 patika yan */ () => { D.pal(BK3C.dirt, 12); for (let i = 0; i < 16; i++){ D.P(i, 0, '#a6854e'); D.P(i, 1, '#987844'); } },
    /* 13 tarla */ () => { D.pal(['#3c2717', '#47301d', '#533823', '#5e4029'], 13, .4, 4); for (let i = 0; i < 16; i++) for (const j of [3, 7, 11, 15]) D.P(i, j, '#2c1c10'); },
    /* 14 saman yan */ () => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) D.P(i, j, D.pick(['#a8861c', '#bf9a24', '#d1ab2e', '#e3be3c'], .7 * blkH(i, 14) + .3 * blkH(i * 16 + j, 15))); for (let i = 0; i < 16; i++){ D.P(i, 2, '#8a5a18'); D.P(i, 3, '#a36d20'); D.P(i, 12, '#8a5a18'); D.P(i, 13, '#a36d20'); } },
    /* 15 saman üst */ () => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ const r = Math.max(Math.abs(i - 7.5), Math.abs(j - 7.5)); D.P(i, j, r > 6.5 ? '#a36d20' : D.pick(['#b8941f', '#cca52a', '#dcb636'], blkH(i * 16 + j, 16))); } },
    /* 16 kapı alt */ () => { D.pal(['#7a5a2e', '#86653a', '#916f42'], 17, .2, 4); for (let j = 0; j < 16; j++){ D.P(0, j, '#5e4422'); D.P(15, j, '#5e4422'); D.P(7, j, '#6a4d28'); } for (let i = 0; i < 16; i++){ D.P(i, 15, '#5e4422'); D.P(i, 6, '#6a4d28'); } D.P(12, 3, '#2e2e2e'); D.P(12, 4, '#2e2e2e'); },
    /* 17 kapı üst */ () => { D.pal(['#7a5a2e', '#86653a', '#916f42'], 18, .2, 4); for (let j = 0; j < 16; j++){ D.P(0, j, '#5e4422'); D.P(15, j, '#5e4422'); } for (let i = 0; i < 16; i++) D.P(i, 0, '#5e4422');
      for (let i = 3; i <= 12; i++) for (let j = 3; j <= 9; j++) D.P(i, j, i === 7 || i === 8 || j === 6 ? '#6a4d28' : '#3d5566'); },
    /* 18 kiraz kütük yan */ () => bark(['#2a161d', '#36202a', '#432832', '#52323d'], 52),
    /* 19 kiraz kütük üst */ () => rings(['#36202a', '#2a161d'], '#e8b4c1', '#d69aac', 53),
    /* 20 kiraz yaprak */ () => { D.pal(['#d57ea8', '#e392ba', '#eea8c9', '#f6bdd7', '#fbd2e4'], 20, .4, 4); D.holes(71, .1); },
    /* 21 derin taş */ () => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) D.P(i, j, D.pick(['#36363d', '#414148', '#4c4c54', '#58585f'], .6 * blkH(j, 21) + .4 * blkH(i * 16 + j, 22))); },
    /* 22 kömür */ () => ore(() => D.pal(BK3C.stone, 23, .65, 4), ['#141414', '#262626', '#3a3a3a'], 60),
    /* 23 demir */ () => ore(() => D.pal(BK3C.stone, 24, .65, 4), ['#a9785c', '#d0a084', '#ead0b8'], 61),
    /* 24 altın */ () => ore(() => D.pal(BK3C.stone, 25, .65, 4), ['#c08a12', '#efc52a', '#fff27a'], 62),
    /* 25 elmas */ () => ore(() => D.pal(BK3C.stone, 26, .65, 4), ['#11998c', '#33d6c6', '#a8faf2'], 63),
    /* 26 kızıltaş */ () => ore(() => D.pal(BK3C.stone, 27, .65, 4), ['#7a0000', '#d60000', '#ff5050'], 64),
    /* 27 lapis */ () => ore(() => D.pal(BK3C.stone, 28, .65, 4), ['#102c90', '#2248c8', '#4f78ea'], 65),
    /* 28 netherrack */ () => D.pal(BK3C.nrack, 29, .55, 4),
    /* 29 nether tuğla */ () => { for (let j = 0; j < 16; j++){ const row = Math.floor(j / 4), off = row % 2 ? 0 : 8; for (let i = 0; i < 16; i++){ const bi = Math.floor(((i + off) % 16) / 8) + row * 2;
      D.P(i, j, j % 4 === 3 || (i + off) % 8 === 7 ? '#170a0d' : D.pick(['#2a1418', '#351a1f', '#412026', '#4c272d'], blkH(bi, 30) * .6 + blkH(i * 16 + j, 31) * .4 + (j % 4 === 0 ? .2 : 0))); } } },
    /* 30 kızıl yosun üst */ () => D.pal(['#7b1212', '#931a1a', '#ab2222', '#c23232', '#d84646'], 32, .5, 4),
    /* 31 kızıl yosun yan */ () => { D.pal(BK3C.nrack, 33); for (let i = 0; i < 16; i++){ const d = 3 + (blkH(i, 34) > .5 ? 1 : 0) + (blkH(i, 35) > .85 ? 2 : 0); for (let j = 0; j < d; j++) D.P(i, j, D.pick(['#931a1a', '#ab2222', '#c23232'], blkH(i * 5 + j, 36))); } },
    /* 32 kızıl gövde yan */ () => { bark(['#5a1c35', '#6c2341', '#7e2b4d', '#91345a'], 54); for (let k = 0; k < 7; k++) D.P(Math.floor(blkH(k, 55) * 16), Math.floor(blkH(k, 56) * 16), '#d0608a'); },
    /* 33 kızıl gövde üst */ () => rings(['#6c2341', '#5a1c35'], '#a6486c', '#8c3858', 57),
    /* 34 siğil bloğu */ () => D.pal(['#680707', '#7e0b0b', '#930f0f', '#a81616', '#bd2020'], 37, .6, 4),
    /* 35 ışık mantarı */ () => { D.pal(['#e8862a', '#f3a03a', '#fab953', '#ffd178', '#ffe4a4'], 38, .5, 4); for (let i = 0; i < 16; i++){ D.P(i, 0, '#d4742a'); D.P(i, 8, '#d4742a'); D.P(0, i, '#d4742a'); D.P(8, i, '#d4742a'); } },
    /* 36 ışık taşı */ () => D.pal(['#8a5a2a', '#b47a38', '#d9a352', '#f2c875', '#fde3a6'], 39, .7, 2),
    /* 37 obsidyen */ () => { D.pal(['#0a0712', '#120d20', '#1b142e', '#271d40'], 40, .6, 4); for (let k = 0; k < 8; k++) D.P(Math.floor(blkH(k, 58) * 16), Math.floor(blkH(k, 59) * 16), '#4b3a7e'); },
    /* 38 kuvars cevheri */ () => ore(() => D.pal(BK3C.nrack, 41, .55, 4), ['#cbc2b8', '#e6dfd6', '#fbf8f2'], 66),
    /* 39 kısa ot */ () => blades(['#3f8a22', '#4f9c2c', '#61ad37', '#74bd44'], 72, 7),
    /* 40 gelincik */ () => flower(['#b8161b', '#d8262a', '#ee3d3d'], '#2b1a10', 73),
    /* 41 karahindiba */ () => flower(['#e0b21c', '#f2cf30', '#fde65a'], '#c98a12', 74),
    /* 42 peygamber çiçeği */ () => flower(['#3150c8', '#4a6ee6', '#7090f6'], '#e6e6ff', 75),
    /* 43 buğday */ () => { for (let k = 0; k < 6; k++){ const x0 = 1 + k * 2 + (k > 2 ? 1 : 0); for (let j = 4; j < 16; j++) D.P(x0, j, j > 9 ? '#8c9a30' : '#c8a632'); for (let j = 1; j < 6; j++){ D.P(x0, j, '#e0c040'); if (j % 2) D.P(x0 + 1, j, '#b8922c'); } } },
    /* 44 meşale */ () => { for (let j = 6; j < 16; j++){ D.P(7, j, '#7a5a32'); D.P(8, j, '#5e4426'); } D.P(7, 5, '#ff9a1a'); D.P(8, 5, '#ff9a1a'); D.P(7, 4, '#ffd84a'); D.P(8, 4, '#fff6b0'); D.P(7, 3, '#ffd84a'); D.P(8, 3, '#ffb830'); },
    /* 45 pembe yapraklar */ () => { for (let k = 0; k < 14; k++){ const x0 = Math.floor(blkH(k, 76) * 15), y0 = Math.floor(blkH(k, 77) * 15), cl = ['#f29cc0', '#f7b6d2', '#e884b0'][k % 3]; D.P(x0, y0, cl); D.P(x0 + 1, y0, cl); D.P(x0, y0 + 1, cl); if (k % 2) D.P(x0 + 1, y0 + 1, '#fbd2e4'); } for (let k = 0; k < 5; k++) D.P(Math.floor(blkH(k, 78) * 16), Math.floor(blkH(k, 79) * 16), '#5a9c30'); },
    /* 46 ray */ () => { for (const j of [1, 5, 9, 13]) for (let i = 2; i < 14; i++){ D.P(i, j, '#6b4a2a'); D.P(i, j + 1, '#59391e'); } for (let j = 0; j < 16; j++){ D.P(3, j, '#8e8e8e'); D.P(4, j, '#c4c4c4'); D.P(11, j, '#c4c4c4'); D.P(12, j, '#8e8e8e'); } },
    /* 47 kızıl mantar */ () => { for (let j = 9; j < 16; j++) D.P(7, j, '#e0a050'); for (let i = 4; i <= 10; i++){ D.P(i, 7, '#b4262b'); D.P(i, 8, '#8e1a1e'); } for (let i = 5; i <= 9; i++) D.P(i, 6, '#c83238'); D.P(6, 6, '#f0d060'); },
    /* 48 örümcek ağı */ () => { for (let k = 0; k < 16; k++){ D.P(k, k, '#e6e6e6'); D.P(15 - k, k, '#e6e6e6'); D.P(7, k, '#d0d0d0'); D.P(k, 8, '#d0d0d0'); } for (let a = 0; a < 6.28; a += .2){ D.P(Math.round(7.5 + Math.cos(a) * 4), Math.round(7.5 + Math.sin(a) * 4), '#dadada'); D.P(Math.round(7.5 + Math.cos(a) * 6.5), Math.round(7.5 + Math.sin(a) * 6.5), '#cfcfcf'); } },
    /* 49 tuğla */ () => { for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++){ const row = Math.floor(j / 4), off = row % 2 ? 4 : 0; D.P(i, j, j % 4 === 3 || (i + off) % 8 === 7 ? '#b8afa6' : D.pick(['#8e3a2c', '#9c4434', '#a9503e', '#b55c48'], blkH(Math.floor((i + off) / 8) + row * 3, 59) * .6 + blkH(i * 16 + j, 60) * .4)); } },
    /* 50 kiraz tahta */ () => { D.pal(['#d9a0a0', '#e3aeac', '#ebbcb8', '#f2c8c2'], 61, .3, 4); for (let k = 0; k < 4; k++){ for (let i = 0; i < 16; i++) D.P(i, k * 4 + 3, '#b57c7e'); const x0 = (k * 7 + 3) % 16; for (let j = 0; j < 3; j++) D.P(x0, k * 4 + j, '#b57c7e'); } },
    /* 51 pembe yün */ () => D.pal(['#e07aa4', '#ea8ab0', '#f29abd', '#f8aac8'], 62, .5, 2),
    /* 52 taş tuğla */ () => { for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++){ const row = Math.floor(j / 8), off = row % 2 ? 8 : 0; D.P(i, j, j % 8 === 7 || (i + off) % 16 === 15 ? '#5c5c5c' : D.pick(B3C_ST, blkH(i * 16 + j, 63) * .5 + (j % 8 === 0 ? .4 : 0))); } },
    /* 53 TNT yan */ () => { for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) D.P(i, j, j >= 5 && j <= 10 ? (j === 5 || j === 10 ? '#c9c9c9' : '#f2f2f2') : D.pick(['#a8261a', '#c43224', '#db4030'], blkH(i, 64) * .7 + blkH(i * 16 + j, 65) * .3));
      const L2 = [[2, 6, 3, 1], [3, 7, 1, 3], [6, 6, 1, 4], [7, 7, 1, 1], [8, 8, 1, 1], [9, 6, 1, 4], [11, 6, 3, 1], [12, 7, 1, 3]]; L2.forEach(([a, b, w2, h2]) => { for (let i = 0; i < w2; i++) for (let j = 0; j < h2; j++) D.P(a + i, b + j, '#1e1e1e'); }); },
    /* 54 TNT üst */ () => { D.pal(['#a8261a', '#c43224', '#db4030'], 66, .4, 4); for (let i = 5; i < 11; i++) for (let j = 5; j < 11; j++) D.P(i, j, '#e8e8e8'); D.P(7, 7, '#333'); D.P(8, 8, '#333'); },
    /* 55 TNT alt */ () => D.pal(['#a8261a', '#c43224', '#db4030'], 67, .4, 4),
    /* 56 balkabağı yan */ () => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) D.P(i, j, D.pick(['#b86a12', '#cc7a16', '#de8a1e', '#ec9a2a'], (i % 4 === 0 ? .05 : .5) + blkH(i * 16 + j, 68) * .45)); },
    /* 57 balkabağı üst */ () => { D.pal(['#c27214', '#d6821a', '#e69424'], 69, .5, 4); for (let i = 6; i < 10; i++) for (let j = 6; j < 10; j++) D.P(i, j, '#6a8a2a'); },
    /* 58 boş */ () => {},

  ];
  T.forEach((f, k) => { D = b3Paint(x, (k % 8) * 16, Math.floor(k / 8) * 16); f(); });
  return c;
}
/* Orijinal Minecraft dokuları: kullanıcının kendi oyun dosyasından çıkarılıp wallpaper/mcdoku.js olarak konur
   (window.KK_MCDOKU = {ad: dataURI}). Bu dosya depoya girmez (.gitignore); yoksa elle çizilmiş dokular kullanılır. */
const BK3_MC = ['grass_block_top', 'grass_block_side', 'dirt', 'stone', 'cobblestone', 'oak_log', 'oak_log_top', 'oak_leaves', 'oak_planks', 'glass', 'gravel', 'dirt_path_top', 'dirt_path_side',
  'farmland_moist', 'hay_block_side', 'hay_block_top', 'oak_door_bottom', 'oak_door_top', 'cherry_log', 'cherry_log_top', 'cherry_leaves', 'deepslate', 'coal_ore', 'iron_ore', 'gold_ore', 'diamond_ore',
  'redstone_ore', 'lapis_ore', 'netherrack', 'nether_bricks', 'crimson_nylium', 'crimson_nylium_side', 'crimson_stem', 'crimson_stem_top', 'nether_wart_block', 'shroomlight', 'glowstone', 'obsidian',
  'nether_quartz_ore', 'short_grass', 'poppy', 'dandelion', 'cornflower', 'wheat_stage7', 'torch', 'pink_petals', 'rail', 'crimson_fungus', 'cobweb', 'bricks', 'cherry_planks', 'pink_wool', 'stone_bricks', 'tnt_side', 'tnt_top', 'tnt_bottom', 'pumpkin_side', 'pumpkin_top'];
const BK3_TINT = {grass_block_top: '#91bd59', short_grass: '#91bd59', oak_leaves: '#77ab2f', grass_block_side_overlay: '#91bd59', water_still: '#3f76e4'};
const BK3IMG = {}; let bk3N = -1;
function b3McLoad(){   // true: hazır ya da hiç yok; false: yükleniyor
  const M2 = window.KK_MCDOKU; if (!M2) return true;
  if (bk3N < 0){ const ks = Object.keys(M2); bk3N = ks.length; ks.forEach(k => { const im = new Image(); im.onload = im.onerror = () => bk3N--; im.src = M2[k]; BK3IMG[k] = im; }); }
  return bk3N === 0;
}
const b3Mc = () => !!window.KK_MCDOKU && bk3N === 0;
function b3McTile(name, frame){   // 16x16 karo (animasyonlu şeritlerde istenen kare), gerekiyorsa biyom rengiyle boyanır
  const im = BK3IMG[name], c = b3cv(16, 16), x = c.getContext('2d'); if (!im || !im.width) return c;
  const n = Math.max(1, Math.floor(im.height / im.width)), f = (frame || 0) % n, sz = im.width;
  x.imageSmoothingEnabled = false; x.drawImage(im, 0, f * sz, sz, sz, 0, 0, 16, 16);
  const tint = (cv, hex) => { const cx = cv.getContext('2d'), d = cx.getImageData(0, 0, 16, 16), r = parseInt(hex.slice(1, 3), 16) / 255, gg = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    for (let i = 0; i < d.data.length; i += 4){ d.data[i] *= r; d.data[i + 1] *= gg; d.data[i + 2] *= b; } cx.putImageData(d, 0, 0); };
  if (BK3_TINT[name]) tint(c, BK3_TINT[name]);
  if (name === 'grass_block_side' && BK3IMG.grass_block_side_overlay){ const o = b3cv(16, 16), ox = o.getContext('2d'); ox.imageSmoothingEnabled = false; ox.drawImage(BK3IMG.grass_block_side_overlay, 0, 0, 16, 16); tint(o, BK3_TINT.grass_block_side_overlay); x.drawImage(o, 0, 0); }
  return c;
}
function b3AtlasRaw(){
  if (!b3Mc()) return b3AtlasDrawn();
  const c = b3cv(128, 128), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  const drawn = b3AtlasDrawn();
  BK3_MC.forEach((n, k) => { const dx = (k % 8) * 16, dy = Math.floor(k / 8) * 16; if (BK3IMG[n] && BK3IMG[n].width) x.drawImage(b3McTile(n), dx, dy); else x.drawImage(drawn, dx, dy, 16, 16, dx, dy, 16, 16); });
  return c;
}
// her karo 32px hücrenin ortasına konur, kenarları kendi tekrarıyla doldurulur: uzakta mipmap ile titremez, karolar birbirine taşmaz
function b3Atlas(){
  const raw = b3AtlasRaw(), c = b3cv(256, 256), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  for (let k = 0; k < 64; k++){ const sx = (k % 8) * 16, sy = Math.floor(k / 8) * 16, cx = (k % 8) * 32, cy = Math.floor(k / 8) * 32;
    x.save(); x.beginPath(); x.rect(cx, cy, 32, 32); x.clip(); for (const a of [-16, 0, 16, 32]) for (const b of [-16, 0, 16, 32]) x.drawImage(raw, sx, sy, 16, 16, cx + 8 + a, cy + 8 + b, 16, 16); x.restore(); }
  BK3.atlasRaw = raw; return c;
}
// blok kimlikleri → [üst, yan, alt] karo
const BK3T = {1: [0, 1, 2], 2: [2, 2, 2], 3: [3, 3, 3], 4: [4, 4, 4], 5: [6, 5, 6], 6: [7, 7, 7], 7: [8, 8, 8], 8: [9, 9, 9], 9: [10, 10, 10], 10: [11, 12, 2], 11: [13, 2, 2], 12: [15, 14, 15],
  13: [8, 16, 8], 14: [8, 17, 8], 15: [19, 18, 19], 16: [20, 20, 20], 17: [21, 21, 21], 18: [22, 22, 22], 19: [23, 23, 23], 20: [24, 24, 24], 21: [25, 25, 25], 22: [26, 26, 26], 23: [27, 27, 27],
  24: [28, 28, 28], 25: [29, 29, 29], 26: [30, 31, 28], 27: [33, 32, 33], 28: [34, 34, 34], 29: [35, 35, 35], 30: [36, 36, 36], 31: [37, 37, 37], 32: [38, 38, 38], 33: [49, 49, 49], 34: [50, 50, 50], 35: [51, 51, 51], 36: [52, 52, 52], 37: [54, 53, 55], 38: [57, 56, 57],
  60: 39, 61: 40, 62: 41, 63: 42, 64: 43, 65: 44, 66: 47, 67: 48, 70: 45, 71: 46};
const BK3_EMIT = {65: 14, 41: 15, 29: 15, 30: 15};
const b3Opq = v => v > 0 && v < 40 && v !== 8 && v !== 6 && v !== 16;
// hareketli dokular: su, lav, portal
function b3Anim(kind){
  const c = b3cv(16, 16), x = c.getContext('2d'), t = b3tex(c);
  return {c, x, t, kind, f: -1};
}
function b3AnimStep(a, T){
  const f = Math.floor(T * (a.kind === 'portal' ? 14 : 8)); if (f === a.f) return; a.f = f;
  const mcn = {su: 'water_still', lav: 'lava_still', portal: 'nether_portal'}[a.kind];
  if (b3Mc() && BK3IMG[mcn] && BK3IMG[mcn].width){ a.x.clearRect(0, 0, 16, 16); a.x.drawImage(b3McTile(mcn, f), 0, 0); a.t.needsUpdate = true; return; }
  const D = b3Paint(a.x, 0, 0);
  for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){
    if (a.kind === 'su'){ const v = .6 * D.tn((i + f) % 16, j, 4, 81) + .4 * D.tn(i, (j + f * 2) % 16, 8, 82); D.P(i, j, D.pick(['#2c5bc8', '#3567d6', '#3f74e2', '#4c83ec', '#6a9cf4'], v)); }
    else if (a.kind === 'lav'){ const v = .55 * D.tn((i + Math.floor(f / 2)) % 16, (j + f) % 16, 4, 83) + .45 * D.tn((i + 16 - f % 16) % 16, j, 8, 84); D.P(i, j, D.pick(['#c84a08', '#e0620c', '#f07c14', '#fa9a20', '#ffc040', '#ffe070'], v)); }
    else { const dx = i - 7.5, dy = j - 7.5, an = Math.atan2(dy, dx), r = Math.hypot(dx, dy), v = .5 + .5 * Math.sin(an * 2 + r * .9 - f * .45) * .6 + (blkH(i * 16 + j + f * 3, 85) - .5) * .5;
      D.P(i, j, D.pick(['#3a0a8a', '#5212b8', '#6c1ee0', '#8a3cf6', '#b06cff'], v)); }
  }
  a.t.needsUpdate = true;
}

/* ---------- dünya ---------- */
function b3NewWorld(G, sky){
  const {X, Y, Z} = BK3, V = new Uint8Array(X * Y * Z), id = (x, y, z) => (z * Y + y) * X + x;
  const w = {X, Y, Z, G, sky, V, id, res: new Uint8Array(X * Z),
    set: (x, y, z, v) => { z = b3W(z); if (x >= 0 && x < X && y >= 0 && y < Y) V[id(x, y, z)] = v; },
    get: (x, y, z) => { z = b3W(z); return x < 0 || x >= X || y < 0 ? 3 : y >= Y ? 0 : V[id(x, y, z)]; },
    px: z => Math.round(X / 2 + b3PX(z) - .5)   // yolun orta bloğu (x indisi)
  };
  return w;
}
function b3Column(w, x, z, h, top, sub, base){ for (let y = 0; y <= h; y++) w.set(x, y, z, y === h ? top : h - y <= 3 ? sub : base); }
function b3Tree(w, x, h, z, opt){
  const th = opt.th, lg = opt.log, lf = opt.leaf;
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = th - 2; c <= th + 1; c++){
    if (Math.abs(a) + Math.abs(b) > (c >= th ? 2 : 3) || (Math.abs(a) === 2 && Math.abs(b) === 2)) continue;
    if (w.get(x + a, h + c, z + b) === 0) w.set(x + a, h + c, z + b, lf);
  }
  for (let y = 1; y <= th; y++) w.set(x, h + y, z, lg);
}
function b3Plants(w, x, y, z, q){ if (w.get(x, y + 1, z)) return; if (q < .2) w.set(x, y + 1, z, 60); else if (q < .218) w.set(x, y + 1, z, 61); else if (q < .236) w.set(x, y + 1, z, 62); else if (q < .246) w.set(x, y + 1, z, 63); }
function b3Clear(w, cx, z, y0, y1, half){ for (let x = cx - half; x <= cx + half; x++) for (let y = y0; y <= y1; y++) w.set(x, y, z, 0); }

// KÖY: ova, yol boyunca evler, tarlalar, fenerler
function b3Koy(){
  const w = b3NewWorld(12, 1), {X, Z, G} = w;
  for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++){
    const d = Math.abs(x + .5 - X / 2 - b3PX(z)), n = b3N(x, z, 16, 3);
    const h = G + (d < 6 ? 0 : Math.max(-1, Math.round((n - .42) * 5 * Math.min(1, (d - 6) / 6))));
    b3Column(w, x, z, h, 1, 2, 3);
  }
  for (let z = 0; z < Z; z++){ const c = w.px(z); for (let x = c - 1; x <= c + 1; x++){ b3Column(w, x, z, G, 10, 2, 3); w.res[b3W(z) * X + x] = 1; } }
  const flat = (x0, x1, z0, z1) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++){ b3Column(w, x, z, G, 1, 2, 3); for (let y = G + 1; y < G + 14; y++) w.set(x, y, z, 0); w.res[b3W(z) * X + x] = 1; } };
  // ev: boyu, duvar malzemesi değişir; kapı yola bakar, iki yanında meşale, pencereler, üçgen çatı, bazen baca
  const house = (hx, hz, s, hh, wall, seed) => {
    flat(hx - hh - 2, hx + hh + 2, hz - hh - 2, hz + hh + 2);
    const wh = hh >= 3 ? 4 : 3;
    for (let a = -hh; a <= hh; a++) for (let b = -hh; b <= hh; b++){
      w.set(hx + a, G, hz + b, 4);
      const edge = Math.abs(a) === hh || Math.abs(b) === hh, corner = Math.abs(a) === hh && Math.abs(b) === hh;
      for (let y = G + 1; y <= G + wh; y++) w.set(hx + a, y, hz + b, edge ? (corner ? 5 : y === G + 1 && wall === 7 ? 4 : wall) : 0);
    }
    for (let b = -hh + 1; b <= hh - 1; b++) if (b !== 0 && Math.abs(b) % 2 === 1){ w.set(hx + hh * s, G + 2, hz + b, 8); if (wh > 3) w.set(hx + hh * s, G + 3, hz + b, 8); }
    for (let a = -hh + 1; a <= hh - 1; a++) if (Math.abs(a) % 2 === 1){ w.set(hx + a, G + 2, hz + hh, 8); w.set(hx + a, G + 2, hz - hh, 8); }
    w.set(hx - hh * s, G + 1, hz, 13); w.set(hx - hh * s, G + 2, hz, 14);
    const top = G + wh + 1, rr = hh + 1;
    for (let k = 0; k <= rr; k++) for (let a = -(rr - k); a <= rr - k; a++) for (let b = -rr; b <= rr; b++) w.set(hx + a, top + k, hz + b, k === rr ? 5 : (blkH(seed, 150) > .5 ? 7 : 36));
    w.set(hx - (hh + 1) * s, G + 1, hz - 1, 65); w.set(hx - (hh + 1) * s, G + 1, hz + 1, 65); w.set(hx, G + 1, hz + hh - 1, 65);
    if (blkH(seed, 151) > .4) for (let y = top; y <= top + rr + 1; y++) w.set(hx + (hh - 1) * s, y, hz - hh + 1, 4);
    for (let b = -hh; b <= hh; b++) if (blkH(seed * 7 + b, 152) > .4 && w.get(hx - (hh + 1) * s, G + 1, hz + b) === 0 && Math.abs(b) > 1) w.set(hx - (hh + 1) * s, G + 1, hz + b, [61, 62, 63][Math.floor(blkH(b + seed, 153) * 3)]);
  };
  const farm = (hx, hz, s) => {
    flat(hx - 5, hx + 5, hz - 5, hz + 5);
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++){
      if (Math.abs(a) === 4 || Math.abs(b) === 4){ w.set(hx + a, G, hz + b, 5); continue; }
      if (a === 0){ w.set(hx + a, G, hz + b, 40); continue; }
      w.set(hx + a, G, hz + b, 11); w.set(hx + a, G + 1, hz + b, Math.abs(a) === 3 && blkH(b + hz, 154) > .6 ? 38 : 64);
    }
    for (let b = -3; b <= -1; b++){ w.set(hx + s * 5, G + 1, hz + b, 12); if (b > -3) w.set(hx + s * 5, G + 2, hz + b, 12); }
  };
  const well = (hx, hz) => {
    flat(hx - 3, hx + 3, hz - 3, hz + 3);
    for (let a = -1; a <= 2; a++) for (let b = -1; b <= 2; b++){ const rim = a === -1 || a === 2 || b === -1 || b === 2; w.set(hx + a, G, hz + b, rim ? 4 : 40); if (rim) w.set(hx + a, G + 1, hz + b, 4); w.set(hx + a, G + 4, hz + b, 7); }
    for (const [a, b] of [[-1, -1], [2, -1], [-1, 2], [2, 2]]) for (let y = G + 2; y <= G + 3; y++) w.set(hx + a, y, hz + b, 5);
    w.set(hx - 2, G + 1, hz, 65); w.set(hx + 3, G + 1, hz + 1, 65);
  };
  const plan = ['h', 'h', 'f', 'h', 'w', 'h', 'f', 'h', 'h', 'f'];
  for (let k = 0; k < 10; k++){
    [-1, 1].forEach((s, si) => {
      const hz = Math.round(6 + k * 12.8 + si * 6), kind = plan[(k + si * 3) % plan.length], hh = blkH(k * 2 + si, 155) > .5 ? 3 : 2;
      const hx = Math.round(X / 2 + b3PX(hz) + s * (hh + 5) - .5);
      if (kind === 'h') house(hx, hz, s, hh, [7, 7, 33, 4][Math.floor(blkH(k + si * 10, 156) * 4)], k * 2 + si);
      else if (kind === 'f') farm(Math.round(X / 2 + b3PX(hz) + s * 9 - .5), hz, s);
      else well(Math.round(X / 2 + b3PX(hz) + s * 5 - .5), hz);
    });
  }
  // yol fenerleri
  for (let z = 2; z < Z; z += 12){ const c = w.px(z) + (z % 24 < 12 ? -2 : 2); if (w.get(c, G + 1, z)) continue; for (let y = G + 1; y <= G + 3; y++) w.set(c, y, z, 5); w.set(c, G + 4, z, 65); w.res[b3W(z) * X + c] = 1; }
  // gölcükler
  for (let k = 0; k < 6; k++){ const pz = Math.floor(blkH(k, 157) * Z), side = k % 2 ? 1 : -1, px = Math.round(X / 2 + b3PX(pz) + side * (16 + blkH(k, 158) * 5));
    for (let a = -3; a <= 3; a++) for (let b = -2; b <= 2; b++){ const e = a * a / 9 + b * b / 4; if (e > 1.1) continue; const xx = px + a, zz = pz + b; if (xx < 1 || xx > X - 2 || w.res[b3W(zz) * X + xx]) continue;
      b3Column(w, xx, zz, G, e > .6 ? 4 : 40, 2, 3); w.set(xx, G - 1, zz, e > .6 ? 4 : 2); for (let y = G + 1; y < G + 6; y++) w.set(xx, y, zz, 0); w.res[b3W(zz) * X + xx] = 1; } }
  // ağaçlar, çalılar, otlar, çiçekler, balkabakları
  for (let z = 0; z < Z; z++) for (let x = 2; x < X - 2; x++){
    if (w.res[z * X + x]) continue;
    let h = w.Y - 1; while (h > 0 && !b3Opq(w.get(x, h, z))) h--; if (w.get(x, h, z) !== 1) continue;
    const d = Math.abs(x + .5 - X / 2 - b3PX(z)), q = blkH(x * 61 + z * 7, 15);
    if (d > 12 && q > .972){ b3Tree(w, x, h, z, {th: 4 + Math.floor(blkH(x + z, 17) * 3), log: 5, leaf: 6}); continue; }
    if (d > 8 && q < .012){ w.set(x, h + 1, z, 6); if (q < .006) w.set(x + 1, h + 1, z, 6); continue; }
    if (d > 6 && q > .965 && q < .968){ w.set(x, h + 1, z, 38); continue; }
    b3Plants(w, x, h, z, blkH(x * 17 + z * 29, 18) * .85);
  }
  return w;
}
// KİRAZ BAHÇESİ: tepeler, pembe ağaçlar, yerde pembe yapraklar
function b3Kiraz(){
  const w = b3NewWorld(14, 1), {X, Z, G} = w;
  for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++){
    const d = Math.abs(x + .5 - X / 2 - b3PX(z)), n = b3N(x, z, 16, 7), n2 = b3N(x, z, 8, 9);
    const h = G + Math.round(((n - .45) * 9 + (n2 - .5) * 3) * Math.min(1, Math.max(0, d - 3) / 6));
    b3Column(w, x, z, h, 1, 2, 3);
  }
  for (let z = 0; z < Z; z++){ const c = w.px(z); for (let x = c - 1; x <= c + 1; x++){ b3Column(w, x, z, G, 10, 2, 3); w.res[b3W(z) * X + x] = 1; } for (let x = c - 2; x <= c + 2; x++) for (let y = G + 1; y < G + 8; y++) w.set(x, y, z, 0); }
  const trees = [];
  for (let gz = 0; gz < Z; gz += 6) for (let gx = 0; gx < X; gx += 6){
    const r = blkH(gx * 13 + gz, 90); if (r < .1) continue;
    const tx = gx + 1 + Math.floor(blkH(gx + gz * 3, 91) * 4), tz = gz + 1 + Math.floor(blkH(gx * 5 + gz, 92) * 4);
    if (tx < 3 || tx > X - 4 || Math.abs(tx + .5 - X / 2 - b3PX(tz)) < 6) continue;
    let h = w.Y - 1; while (h > 0 && !b3Opq(w.get(tx, h, tz))) h--;
    const th = 4 + Math.floor(blkH(tx + tz, 93) * 2), bx = blkH(tx, 94) > .5 ? 1 : -1, bz = blkH(tz, 95) > .5 ? 1 : -1;
    for (let y = 1; y <= th; y++) w.set(tx, h + y, tz, 15);
    w.set(tx + bx, h + th, tz, 15); w.set(tx + bx * 2, h + th + 1, tz + bz, 15);
    const cx = tx + bx, cy = h + th + 2, cz = tz + (bz > 0 ? 1 : 0);
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) for (let c = -2; c <= 2; c++){
      const e = (a * a) / 14 + (b * b) / 14 + (c * c) / 3.2 + (blkH((cx + a) * 7 + (cz + b) * 13 + c, 96) - .5) * .35; if (e > 1) continue;
      const xx = cx + a, yy = cy + c, zz = cz + b; if (Math.abs(xx + .5 - X / 2 - b3PX(zz)) < 3 && yy < G + 8) continue;
      if (w.get(xx, yy, zz) === 0) w.set(xx, yy, zz, 16);
      if (c === -2 && blkH(xx * 3 + zz * 5, 97) < .3 && w.get(xx, yy - 1, zz) === 0) w.set(xx, yy - 1, zz, 16);   // sarkan yapraklar
    }
    trees.push([tx, tz]);
  }
  for (let z = 0; z < Z; z++) for (let x = 1; x < X - 1; x++){
    if (w.res[z * X + x]) continue;
    let h = w.Y - 1; while (h > 0 && !b3Opq(w.get(x, h, z))) h--; if (w.get(x, h, z) !== 1 || w.get(x, h + 1, z)) continue;
    const q = blkH(x * 17 + z * 29, 98), near = trees.some(([a, b]) => Math.abs(a - x) + Math.abs(b - z) < 6);
    if (near && q < .42) w.set(x, h + 1, z, 70); else b3Plants(w, x, h, z, q * (near ? 1.4 : 1));
  }
  return w;
}
// MADEN: taşın içinde kazılmış tünel, raylar, destek kirişleri, meşaleler; çevresinde mağaralar, cevherler, lav gölleri
function b3Maden(){
  const w = b3NewWorld(20, 0), {X, Y, Z, G} = w;
  for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++){
    const dz = y < 9 + Math.round(b3N(x, z, 8, 30) * 4);
    let v = dz ? 17 : 3;
    if (y > 3 && y < 40){ const n = b3N3(x, y * 1.4, z, 16, 31) * .6 + b3N3(x, y, z, 8, 32) * .4; if (n > .57) v = 0; }
    if (v){ const r = blkH(((x >> 1) * 31 + (y >> 1) * 977 + ((z >> 1) % 64) * 7919), 33), c = blkH((z * Y + y) * X + x, 34) < .65;
      if (c && r < .045) v = 18;
      if (c && r >= .045 && r < .07) v = 19;
      if (c && r >= .07 && r < .082 && y < 18) v = 20;
      if (c && r >= .082 && r < .094 && y < 14) v = 22;
      if (c && r >= .094 && r < .101 && y < 12) v = 21;
      if (c && r >= .101 && r < .108 && y < 16) v = 23; }
    w.V[w.id(x, y, z)] = v;
  }
  for (let z = 0; z < Z; z++) for (let y = 0; y < 9; y++) for (let x = 0; x < X; x++) if (!w.V[w.id(x, y, z)]) w.V[w.id(x, y, z)] = 41;   // lav gölleri
  for (let z = 0; z < Z; z++){
    const c = w.px(z); b3Clear(w, c, z, G + 1, G + 4, 2);
    for (let x = c - 2; x <= c + 2; x++){ const below = w.get(x, G - 1, z); w.set(x, G, z, below === 0 || below === 41 ? 7 : (blkH(x * 7 + z, 35) < .3 ? 9 : 3)); }
    w.set(c, G + 1, z, 71);
    if (z % 5 === 0){ for (let y = G + 1; y <= G + 3; y++){ w.set(c - 2, y, z, 5); w.set(c + 2, y, z, 5); } for (let x = c - 2; x <= c + 2; x++) w.set(x, G + 4, z, 7); }
    if (z % 4 === 2) w.set(c + (z % 8 < 4 ? -1 : 1), G + 1, z, 65);
    if (z % 5 === 0){ w.set(c - 1, G + 3, z, 65); }
    if (z % 5 && blkH(z, 36) < .18) w.set(c + (blkH(z, 37) > .5 ? 2 : -2), G + 4, z, 67);
  }
  // yan odalar: cevherli duvarlar, lav havuzu, meşaleler
  for (let k = 0; k < 6; k++){ const rz = 10 + k * 21, s2 = k % 2 ? 1 : -1, rc = w.px(rz) + s2 * 6;
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let y = G; y <= G + 5; y++){ const xx = rc + a, zz = rz + b, wall = Math.abs(a) === 3 || Math.abs(b) === 3 || y === G + 5;
      if (!wall && y > G) w.set(xx, y, zz, 0); else if (blkH(xx * 7 + zz * 13 + y, 160) < .28) w.set(xx, y, zz, [18, 19, 20, 21, 22, 23][Math.floor(blkH(xx + zz + y, 161) * 6)]); }
    for (let x = w.px(rz) + s2 * 2; x !== rc; x += s2) for (let y = G + 1; y <= G + 3; y++) w.set(x, y, rz, 0);
    for (let a = -1; a <= 0; a++) for (let b = -1; b <= 0; b++) w.set(rc + a + s2, G, rz + b + 1, 41);
    w.set(rc - 2, G + 1, rz - 2, 65); w.set(rc + 2, G + 1, rz + 2, 65); w.set(rc - 2, G + 1, rz + 2, 65); }
  return w;
}
// NETHER: lav denizi üstünde tuğla köprü, kızıl orman adaları, tavandan sarkan ışık taşları, lav şelaleleri
function b3Nether(){
  const w = b3NewWorld(24, 0), {X, Y, Z, G} = w;
  for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++){
    const ceil = 40 + Math.round(b3N(x, z, 8, 40) * 6);
    for (let y = 0; y < Y; y++){
      let v = 0;
      if (y < 3 || y >= ceil) v = 24;
      else { const n = b3N3(x, y * 1.3, z, 16, 41) * .7 + b3N3(x, y, z, 8, 42) * .3, dd = Math.abs(x + .5 - X / 2 - b3PX(z)); if (n > .62 + Math.max(0, 12 - dd) * .012) v = 24; }
      if (!v && y <= 15) v = 41;
      if (v === 24 && blkH((z * Y + y) * X + x, 43) < .012) v = 32;
      w.V[w.id(x, y, z)] = v;
    }
  }
  for (let z = 0; z < Z; z++){
    const c = w.px(z); b3Clear(w, c, z, G - 1, G + 7, 3);
    for (let x = c - 2; x <= c + 2; x++) w.set(x, G, z, 25);
    if (z % 4 === 0){ w.set(c - 2, G + 1, z, 25); w.set(c + 2, G + 1, z, 25); }
    if (z % 16 < 2) for (let y = 0; y < G; y++) for (let x = c - 1; x <= c + 1; x++) w.set(x, y, z, 25);
  }
  // kızıl orman: adaların üstü
  for (let z = 0; z < Z; z++) for (let x = 1; x < X - 1; x++){
    const d = Math.abs(x + .5 - X / 2 - b3PX(z)); if (d < 5) continue;
    for (let y = 16; y < 38; y++){
      if (w.get(x, y, z) !== 24 || w.get(x, y + 1, z) !== 0) continue;
      if (b3N(x, z, 16, 44) < .4) continue;
      w.set(x, y, z, 26); const q = blkH(x * 13 + z * 7 + y, 45);
      if (q < .1) w.set(x, y + 1, z, 66);
      else if (q < .118 && d > 7){ const th = 4 + Math.floor(blkH(x + z, 46) * 3);
        for (let k = 1; k <= th; k++) w.set(x, y + k, z, 27);
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = -1; c <= 1; c++){ if (Math.abs(a) + Math.abs(b) > (c === 1 ? 2 : 3)) continue; const xx = x + a, yy = y + th + c, zz = z + b;
          if (w.get(xx, yy, zz) === 0) w.set(xx, yy, zz, blkH(xx * 5 + zz * 11 + yy, 47) < .1 ? 29 : 28); } }
    }
  }
  // tavandan sarkan ışık taşları
  for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++) for (let y = 30; y < Y - 1; y++){
    if (w.get(x, y, z) !== 0 || w.get(x, y + 1, z) !== 24 || blkH(x * 31 + z * 17 + y, 48) > .07) continue;
    const n = 1 + Math.floor(blkH(x + z, 49) * 3); for (let k = 0; k < n; k++){ w.set(x, y - k, z, 30); if (blkH(k + x, 50) < .5) w.set(x + 1, y - k, z, 30); }
  }
  // lav şelaleleri
  [[-12, 20], [13, 58], [-15, 95], [11, 118]].forEach(([dx, z]) => { const x = Math.round(X / 2 + b3PX(z) + dx); let y = Y - 2; while (y > 0 && w.get(x, y, z) === 24) y--; for (; y > 15; y--) w.set(x, y, z, 41); });
  return w;
}

/* ---------- ışık ve örgü ---------- */
// Minecraft ışığı: köşe rengi (gök, blok, gölge) gölgelendiricide gün saatine göre birleşir: max(ortam, gök × gün rengi, blok × sıcak ışık) × gölge
function b3Mat(o){
  const m = new THREE.MeshBasicMaterial(Object.assign({vertexColors: true}, o));
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, BK3.U);
    sh.fragmentShader = 'uniform vec3 uSky; uniform vec3 uWarm; uniform vec3 uAmb;\n' + sh.fragmentShader.replace('#include <color_fragment>',
      '#if defined( USE_COLOR )\n  diffuseColor.rgb *= max(uAmb, max(vColor.r * uSky, vColor.g * uWarm)) * vColor.b;\n#endif'); };
  m.customProgramCacheKey = () => 'bk3light'; return m;
}
function b3Light(w){
  const {X, Y, Z, V} = w, N = X * Y * Z, Lb = new Uint8Array(N), Ls = new Uint8Array(N), Q = new Int32Array(1 << 21), M = (1 << 21) - 1;
  const pass = v => !b3Opq(v) && v !== 41;
  const run = (L) => { let h0 = 0, t0 = 0; for (let i = 0; i < N; i++) if (L[i] > 1) Q[t0++ & M] = i;
    while (h0 !== t0){ const i = Q[h0++ & M], l = L[i]; if (l <= 1) continue; const x = i % X, y = Math.floor(i / X) % Y, z = Math.floor(i / (X * Y));
      const nb = [x > 0 ? i - 1 : -1, x < X - 1 ? i + 1 : -1, y > 0 ? i - X : -1, y < Y - 1 ? i + X : -1, z > 0 ? i - X * Y : i + X * Y * (Z - 1), z < Z - 1 ? i + X * Y : i - X * Y * (Z - 1)];
      for (const j of nb){ if (j < 0 || !pass(V[j])) continue; const dec = V[j] === 6 || V[j] === 16 || V[j] === 40 ? 2 : 1; if (L[j] < l - dec){ L[j] = l - dec; Q[t0++ & M] = j; } } } };
  for (let i = 0; i < N; i++){ const e = BK3_EMIT[V[i]]; if (e) Lb[i] = e; }
  run(Lb);
  if (w.sky){ for (let z = 0; z < Z; z++) for (let x = 0; x < X; x++){ let l = 15; for (let y = Y - 1; y >= 0; y--){ const i = (z * Y + y) * X + x, v = V[i]; if (b3Opq(v)) break; if (v === 6 || v === 16) l = Math.max(0, l - 1); Ls[i] = l; } } run(Ls); }
  w.Lb = Lb; w.Ls = Ls;
}
function b3Mesh(w, amb){
  const {X, Y, Z, V, get, sky} = w, Lb = w.Lb, Ls = w.Ls;
  const F = [
    {n: [-1, 0, 0], k: 1, s: .6, c: [[0, 1, 0, 0, 1], [0, 0, 0, 0, 0], [0, 1, 1, 1, 1], [0, 0, 1, 1, 0]]},
    {n: [1, 0, 0], k: 1, s: .6, c: [[1, 1, 1, 0, 1], [1, 0, 1, 0, 0], [1, 1, 0, 1, 1], [1, 0, 0, 1, 0]]},
    {n: [0, -1, 0], k: 2, s: .5, c: [[1, 0, 1, 1, 0], [0, 0, 1, 0, 0], [1, 0, 0, 1, 1], [0, 0, 0, 0, 1]]},
    {n: [0, 1, 0], k: 0, s: 1, c: [[0, 1, 1, 1, 1], [1, 1, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 0, 0, 0]]},
    {n: [0, 0, -1], k: 1, s: .8, c: [[1, 0, 0, 0, 0], [0, 0, 0, 1, 0], [1, 1, 0, 0, 1], [0, 1, 0, 1, 1]]},
    {n: [0, 0, 1], k: 1, s: .8, c: [[0, 0, 1, 0, 0], [1, 0, 1, 1, 0], [0, 1, 1, 0, 1], [1, 1, 1, 1, 1]]}
  ];
  const cvl = l => l <= 0 ? 0 : Math.pow(.8, 15 - l);
  const lightAt = (x, y, z) => { if (y >= Y) return [sky ? 15 : 0, 0]; if (x < 0 || x >= X || y < 0) return [sky ? 15 : 0, 0]; const i = (b3W(z) * Y + y) * X + x; return [Ls[i], Lb[i]]; };
  const col = (s, b) => [sky ? cvl(s) : 0, Math.min(1, cvl(b) * 1.08), 1];   // r: gök ışığı, g: blok ışığı, b: yüz gölgesi × AO (gölgelendirici birleştirir)
  const see = (me, nb) => nb === 0 || nb >= 60 || ((nb === 6 || nb === 16 || nb === 8) && nb !== me) || (nb >= 40 && nb < 60 && me < 40);
  const occ = (x, y, z) => b3Opq(get(x, y, z)) || get(x, y, z) === 6 || get(x, y, z) === 16 ? 1 : 0;
  const UV = (t, u, v) => [((t % 8) * 32 + 8 + .02 + u * 15.96) / 256, 1 - (Math.floor(t / 8) * 32 + 8 + .02 + (1 - v) * 15.96) / 256];
  const AO = [.55, .72, .87, 1];
  const mk = () => ({p: [], u: [], c: [], i: []}), S = mk(), Pl = mk(), Wa = mk(), La = mk();
  const quad = (m, pts, uvs, cs, flip) => { const b0 = m.p.length / 3; pts.forEach((p, k) => { m.p.push(...p); m.u.push(...uvs[k]); m.c.push(...cs[k]); });
    if (flip) m.i.push(b0, b0 + 1, b0 + 3, b0, b0 + 3, b0 + 2); else m.i.push(b0, b0 + 1, b0 + 2, b0 + 2, b0 + 1, b0 + 3); };
  for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++){
    const b = V[(z * Y + y) * X + x]; if (!b) continue;
    const wx = x - X / 2;
    if (b >= 60){
      const t = BK3T[b], [s, l] = lightAt(x, y, z), cc = BK3_EMIT[b] ? [1, 1, 1] : col(s, l);
      if (b >= 70){ const yy = y + .03; quad(Pl, [[wx, yy, z + 1], [wx + 1, yy, z + 1], [wx, yy, z], [wx + 1, yy, z]], [UV(t, 0, 1), UV(t, 1, 1), UV(t, 0, 0), UV(t, 1, 0)], [cc, cc, cc, cc]); continue; }
      const j = b === 65 ? 0 : blkH(x * 5 + z, 19) * .25 - .125, hh = b === 64 ? .9 : 1;
      [[0, 0, 1, 1], [0, 1, 1, 0]].forEach(([ax, az, bx, bz]) => quad(Pl,
        [[wx + .15 + ax * .7 + j, y, z + .15 + az * .7 - j], [wx + .15 + bx * .7 + j, y, z + .15 + bz * .7 - j], [wx + .15 + ax * .7 + j, y + hh, z + .15 + az * .7 - j], [wx + .15 + bx * .7 + j, y + hh, z + .15 + bz * .7 - j]],
        [UV(t, 0, 0), UV(t, 1, 0), UV(t, 0, 1), UV(t, 1, 1)], [cc, cc, cc, cc]));
      continue;
    }
    if (b === 40 || b === 41){   // sıvılar: üst yüz biraz aşağıda, komşu boşsa yanlar
      const m = b === 40 ? Wa : La, top = get(x, y + 1, z) === b ? 1 : .875, emit = b === 41;
      for (const f of F){ const [nx, ny, nz] = f.n, nb = get(x + nx, y + ny, z + nz); if (nb === b || b3Opq(nb) || (ny === -1)) continue; if (ny === 0 && nb >= 60 && nb < 70) {}
        const [s, l] = lightAt(x + nx, y + ny, z + nz), cc0 = emit ? [1, 1, 1] : [...col(s, l).slice(0, 2), f.s];
        quad(m, f.c.map(([cx, cy, cz]) => [wx + cx, y + (cy ? top : 0), z + cz]), f.c.map(([, , , u, v]) => [u, v]), [cc0, cc0, cc0, cc0]); }
      continue;
    }
    for (const f of F){
      const [nx, ny, nz] = f.n; if (!see(b, get(x + nx, y + ny, z + nz))) continue;
      const t = BK3T[b][f.k], ao = [], cs = [], emit = !!BK3_EMIT[b];
      const axes = nx ? [1, 2] : ny ? [0, 2] : [0, 1], [s, l] = lightAt(x + nx, y + ny, z + nz), base = emit ? [1, 1, 1] : col(s, l);
      const bx = x + nx, by = y + ny, bz = z + nz;
      for (const [cx, cy, cz] of f.c){
        const cc = [cx, cy, cz], e1 = [0, 0, 0], e2 = [0, 0, 0]; e1[axes[0]] = cc[axes[0]] ? 1 : -1; e2[axes[1]] = cc[axes[1]] ? 1 : -1;
        const s1 = occ(bx + e1[0], by + e1[1], bz + e1[2]), s2 = occ(bx + e2[0], by + e2[1], bz + e2[2]), co = occ(bx + e1[0] + e2[0], by + e1[1] + e2[1], bz + e1[2] + e2[2]);
        const a = s1 && s2 ? 0 : 3 - s1 - s2 - co; ao.push(a); const k = emit ? 1 : AO[a] * f.s; cs.push([base[0], base[1], k]);
      }
      quad(S, f.c.map(([cx, cy, cz]) => [wx + cx, y + cy, z + cz]), f.c.map(([, , , u, v]) => UV(t, u, v)), cs, ao[0] + ao[3] > ao[1] + ao[2]);
    }
  }
  const G = m => { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(m.u, 2)); g2.setAttribute('color', new THREE.Float32BufferAttribute(m.c, 3)); g2.setIndex(m.i); return g2; };
  return {solid: G(S), plant: G(Pl), water: G(Wa), lava: G(La)};
}
function b3Ground(w, x, z, maxY){ x = Math.max(0, Math.min(w.X - 1, Math.round(x))); let y = Math.min(w.Y - 1, maxY || w.Y - 1); while (y > 0 && !b3Opq(w.get(x, y, z))) y--; return y + 1; }

/* ---------- hayvanlar (kendi boyadığım kutu modeller) ---------- */
function b3Part(w, h, d, paint, opt){
  const TW = 2 * d + 2 * w, TH = d + h, c = b3cv(TW, TH), x = c.getContext('2d');
  const R = {right: [0, d, d, h], front: [d, d, w, h], left: [d + w, d, d, h], back: [2 * d + w, d, w, h], top: [d, 0, w, d], bottom: [d + w, 0, w, d]};
  paint(x, R, TW, TH);
  const sc = (opt && opt.scale) || 1, geo = new THREE.BoxGeometry(w / 16 * sc, h / 16 * sc, d / 16 * sc), uv = geo.attributes.uv, cols = [];
  [R.left, R.right, R.top, R.bottom, R.front, R.back].forEach(([rx, ry, rw, rh], f) => { const L = rx / TW, Rr = (rx + rw) / TW, Tp = 1 - ry / TH, B = 1 - (ry + rh) / TH;
    [[L, Tp], [Rr, Tp], [L, B], [Rr, B]].forEach(([a, b], k) => uv.setXY(f * 4 + k, a, b)); const s = [.65, .65, 1, .5, .82, .82][f]; for (let k = 0; k < 4; k++) cols.push(s, s, s); });
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const mat = new THREE.MeshBasicMaterial({map: b3tex(c), vertexColors: true, transparent: !!(opt && opt.alpha), opacity: opt && opt.alpha || 1, side: opt && opt.alpha ? THREE.DoubleSide : THREE.FrontSide});
  return new THREE.Mesh(geo, mat);
}
const b3Fill = (x, cols, sd, r) => { const [rx, ry, rw, rh] = r || [0, 0, x.canvas.width, x.canvas.height]; for (let i = 0; i < rw; i++) for (let j = 0; j < rh; j++){ x.fillStyle = cols[Math.floor(blkH((rx + i) * 64 + ry + j, sd) * cols.length)]; x.fillRect(rx + i, ry + j, 1, 1); } };
const b3Dot = (x, r, i, j, c, w2, h2) => { x.fillStyle = c; x.fillRect(r[0] + i, r[1] + j, w2 || 1, h2 || 1); };
// orijinal doku varsa: Minecraft model ölçüleri ve kutu UV düzeni (64x32 deri)
function b3McBox(w, h, d, u0, v0, scl, TW, TH){
  const geo = new THREE.BoxGeometry(w / 16 * (scl ? scl[0] : 1), h / 16 * (scl ? scl[1] : 1), d / 16 * (scl ? scl[2] : 1)), uv = geo.attributes.uv, cols = [];
  const R = [[u0, v0 + d, d, h], [u0 + d + w, v0 + d, d, h], [u0 + d, v0, w, d], [u0 + d + w, v0, w, d], [u0 + d, v0 + d, w, h], [u0 + 2 * d + w, v0 + d, w, h]];
  R.forEach(([x, y, rw, rh], f) => { const L = x / TW, Rr = (x + rw) / TW, Tp = 1 - y / TH, B = 1 - (y + rh) / TH; [[L, Tp], [Rr, Tp], [L, B], [Rr, B]].forEach(([a, b], k) => uv.setXY(f * 4 + k, a, b));
    const sh = [.65, .65, 1, .5, .82, .82][f]; for (let k = 0; k < 4; k++) cols.push(sh, sh, sh); });
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); return geo;
}
function b3McMob(kind){
  const key = {inek: 'entity_cow', domuz: 'entity_pig', koyun: 'entity_sheep', pembekoyun: 'entity_sheep', tavuk: 'entity_chicken'}[kind], im = key && BK3IMG[key];
  if (!im || !im.width) return null;
  const skinT = b3tex(im), TW = im.width, TH = im.height, mat = (t, col) => new THREE.MeshBasicMaterial({map: t, vertexColors: true, alphaTest: .1, color: col || '#ffffff'});
  const skin = mat(skinT), furIm = BK3IMG.entity_sheep_fur, fur = kind.includes('koyun') && furIm ? mat(b3tex(furIm), kind === 'pembekoyun' ? '#f7a6c2' : '#ffffff') : null;
  const grp = new THREE.Group(), head = new THREE.Group(), legs = [], wings = [];
  const part = (dims, uvp, m, pos, par, rot, scl, tw, th) => { const geo = b3McBox(dims[0], dims[1], dims[2], uvp[0], uvp[1], scl, tw || TW, th || TH); if (rot) geo.rotateX(-Math.PI / 2);
    const o = new THREE.Mesh(geo, m); o.position.set(pos[0] / 16, pos[1] / 16, pos[2] / 16); (par || grp).add(o); return o; };
  const leg = (dims, uvp, m, x, z, top, scl, tw, th) => { const pv = new THREE.Group(); pv.position.set(x / 16, top / 16, z / 16); grp.add(pv); part(dims, uvp, m, [0, -dims[1] / 2, 0], pv, false, scl, tw, th); legs.push(pv); return pv; };
  const fw = furIm ? furIm.width : 64, fh = furIm ? furIm.height : 32;
  if (kind === 'inek'){
    [[-4, 7], [4, 7], [-4, -7], [4, -7]].forEach(([x, z]) => leg([4, 12, 4], [0, 16], skin, x, z, 12));
    part([12, 18, 10], [18, 4], skin, [0, 17, 0], null, true);
    head.position.set(0, 20 / 16, 9 / 16); grp.add(head); part([8, 8, 6], [0, 0], skin, [0, 0, 3], head);
    part([1, 3, 1], [22, 0], skin, [4.5, 4.5, 2], head); part([1, 3, 1], [22, 0], skin, [-4.5, 4.5, 2], head);
  } else if (kind === 'domuz'){
    [[-3, 5], [3, 5], [-3, -5], [3, -5]].forEach(([x, z]) => leg([4, 6, 4], [0, 16], skin, x, z, 6));
    part([10, 16, 8], [28, 8], skin, [0, 10, 0], null, true);
    head.position.set(0, 12 / 16, 8 / 16); grp.add(head); part([8, 8, 8], [0, 0], skin, [0, 0, 4], head); part([4, 3, 1], [16, 16], skin, [0, -1.5, 8.5], head);
  } else if (kind.includes('koyun')){
    [[-3, 5], [3, 5], [-3, -5], [3, -5]].forEach(([x, z]) => { const pv = leg([4, 12, 4], [0, 16], skin, x, z, 12); if (fur) part([4, 6, 4], [0, 16], fur, [0, -3, 0], pv, false, [1.25, 1.17, 1.25], fw, fh); });
    if (fur) part([8, 16, 6], [28, 8], fur, [0, 17, 0], null, true, [1.44, 1.22, 1.58], fw, fh); else part([8, 16, 6], [28, 8], skin, [0, 17, 0], null, true);
    head.position.set(0, 18 / 16, 8 / 16); grp.add(head); part([6, 6, 8], [0, 0], skin, [0, 0, 3], head);
    if (fur) part([6, 6, 6], [0, 0], fur, [0, .3, 2], head, false, [1.2, 1.2, 1.2], fw, fh);
  } else if (kind === 'tavuk'){
    [[-1.5, 1], [1.5, 1]].forEach(([x, z]) => leg([3, 5, 3], [26, 0], skin, x, z, 5));
    part([6, 8, 6], [0, 9], skin, [0, 8, 0], null, true);
    [-3.5, 3.5].forEach(a => { const wg = part([1, 4, 6], [24, 13], skin, [a, 9, 0]); wings.push(wg); });
    head.position.set(0, 9 / 16, 4 / 16); grp.add(head); part([4, 6, 3], [0, 0], skin, [0, 3, 0], head);
    part([4, 2, 2], [14, 0], skin, [0, 3, 2.5], head); part([2, 2, 2], [14, 4], skin, [0, 1, 2], head);
  }
  return {grp, head, legs, wings, kind};
}
function b3Mob(kind){
  if (b3Mc()){ const m = b3McMob(kind); if (m) return m; }
  const grp = new THREE.Group(), head = new THREE.Group(), legs = [], wings = [];
  const add = (mesh, px, py, pz, par) => { mesh.position.set(px / 16, py / 16, pz / 16); (par || grp).add(mesh); return mesh; };
  const leg = (wd, h, paint, x0, z0, top) => { const pv = new THREE.Group(); pv.position.set(x0 / 16, top / 16, z0 / 16); grp.add(pv); add(b3Part(wd, h, wd, paint), 0, -h / 2, 0, pv); legs.push(pv); };
  const face = (x, R, skin, eyeY) => { b3Dot(x, R.front, 1, eyeY, '#ffffff'); b3Dot(x, R.front, 2, eyeY, '#111111'); b3Dot(x, R.front, R.front[2] - 3, eyeY, '#111111'); b3Dot(x, R.front, R.front[2] - 2, eyeY, '#ffffff'); };
  if (kind === 'inek'){
    const hide = ['#3d2617', '#4a2f1d', '#563622'], spot = ['#e6e2da', '#d8d3ca'];
    const body = x => { b3Fill(x, hide, 1); for (let k = 0; k < 7; k++){ const cx = blkH(k, 2) * x.canvas.width, cy = blkH(k, 3) * x.canvas.height; x.fillStyle = spot[k % 2]; x.fillRect(Math.floor(cx), Math.floor(cy), 3 + (k % 3), 2 + (k % 2) * 2); } };
    [[-4, 6], [4, 6], [-4, -6], [4, -6]].forEach(([a, b]) => leg(4, 12, (x, R) => { b3Fill(x, hide, 4); x.fillStyle = '#2a1a10'; x.fillRect(0, x.canvas.height - 2, x.canvas.width, 2); }, a, b, 12));
    add(b3Part(12, 10, 18, body), 0, 17, 0);
    head.position.set(0, 20 / 16, 9 / 16); grp.add(head);
    add(b3Part(8, 8, 6, (x, R) => { b3Fill(x, hide, 5); b3Dot(x, R.front, 2, 5, '#d9a495', 4, 3); b3Dot(x, R.front, 2, 6, '#7a4a40'); b3Dot(x, R.front, 5, 6, '#7a4a40'); face(x, R, null, 2); b3Dot(x, R.front, 3, 0, '#e6e2da', 2, 2); }), 0, 0, 3, head);
    [-4.5, 4.5].forEach(a => add(b3Part(1, 3, 1, x => b3Fill(x, ['#d8d0c0', '#bdb3a0'], 6)), a, 5.5, 1, head));
  } else if (kind === 'koyun' || kind === 'pembekoyun'){
    const wool = kind === 'koyun' ? ['#e4e6e6', '#eef0f0', '#d6d9d9', '#f6f7f7'] : ['#f2a3c4', '#f7b6d2', '#e892b6', '#fbc6dc'], skin = ['#c9a88f', '#d4b49c'];
    [[-3, 5], [3, 5], [-3, -5], [3, -5]].forEach(([a, b]) => leg(4, 10, x => { b3Fill(x, skin, 7); b3Fill(x, wool, 8, [0, 0, x.canvas.width, 7]); }, a, b, 10));
    add(b3Part(10, 10, 16, x => b3Fill(x, wool, 9)), 0, 15, 0);
    head.position.set(0, 17 / 16, 8 / 16); grp.add(head);
    add(b3Part(6, 6, 7, (x, R) => { b3Fill(x, wool, 10); b3Fill(x, skin, 11, R.front); b3Dot(x, R.front, 0, 0, wool[0], 6, 1); face(x, R, null, 2); b3Dot(x, R.front, 2, 4, '#e0a0a0', 2, 1); }), 0, 0, 3.5, head);
  } else if (kind === 'domuz'){
    const pink = ['#eea0a4', '#f2adb0', '#e8939a'];
    [[-3, 5], [3, 5], [-3, -5], [3, -5]].forEach(([a, b]) => leg(4, 6, x => b3Fill(x, pink, 12), a, b, 6));
    add(b3Part(10, 8, 14, x => b3Fill(x, pink, 13)), 0, 10, 0);
    head.position.set(0, 11 / 16, 7 / 16); grp.add(head);
    add(b3Part(8, 8, 8, (x, R) => { b3Fill(x, pink, 14); face(x, R, null, 3); }), 0, 0, 4, head);
    add(b3Part(4, 3, 1, (x, R) => { b3Fill(x, ['#d87d86', '#e08a92'], 15); b3Dot(x, R.front, 0, 1, '#7a3a40'); b3Dot(x, R.front, 3, 1, '#7a3a40'); }), 0, -1.5, 8.5, head);
  } else if (kind === 'tavuk'){
    const wht = ['#f2f2ee', '#e6e6e0', '#fafaf6'];
    [[-1.5, 0], [1.5, 0]].forEach(([a, b]) => leg(1, 5, x => b3Fill(x, ['#e8a020', '#d08a18'], 16), a, b, 5));
    add(b3Part(6, 6, 8, x => b3Fill(x, wht, 17)), 0, 8, 0);
    [-3.5, 3.5].forEach(a => { const wg = add(b3Part(1, 4, 6, x => b3Fill(x, wht, 18)), a, 8.5, 0); wings.push(wg); });
    head.position.set(0, 9 / 16, 3 / 16); grp.add(head);
    add(b3Part(4, 6, 3, (x, R) => { b3Fill(x, wht, 19); b3Dot(x, R.front, 0, 1, '#111111'); b3Dot(x, R.front, 3, 1, '#111111'); }), 0, 3, 1.5, head);
    add(b3Part(4, 2, 2, x => b3Fill(x, ['#f0a020', '#e09018'], 20)), 0, 3, 4, head);
    add(b3Part(2, 2, 2, x => b3Fill(x, ['#d42020', '#b81818'], 21)), 0, 1, 3.5, head);
  } else if (kind === 'ari'){
    add(b3Part(7, 7, 10, (x, R) => { b3Fill(x, ['#f2c12e', '#e8b020', '#f8d040'], 22); x.fillStyle = '#2a1e10'; for (const r of [R.top, R.left, R.right, R.bottom]) for (const k of [3, 6]) if (r[2] >= 10) x.fillRect(r[0] + k, r[1], 2, r[3]); else x.fillRect(r[0], r[1] + k, r[2], 2);
      b3Dot(x, R.front, 1, 2, '#111111', 2, 2); b3Dot(x, R.front, 4, 2, '#111111', 2, 2); }), 0, 0, 0);
    [-1, 1].forEach(s => { const pv = new THREE.Group(); pv.position.set(s * 1 / 16, 3.5 / 16, -1 / 16); grp.add(pv); add(b3Part(8, 0.4, 6, x => b3Fill(x, ['#e8f4ff', '#d0e6ff'], 23), {alpha: .6}), s * 4, 0, 0, pv); wings.push(pv); });
  } else if (kind === 'yarasa'){
    add(b3Part(4, 5, 4, (x, R) => { b3Fill(x, ['#3a2a20', '#4a3628', '#2e2018'], 24); b3Dot(x, R.front, 0, 1, '#d0b040'); b3Dot(x, R.front, 3, 1, '#d0b040'); }), 0, 0, 0);
    [-1, 1].forEach(s => { const pv = new THREE.Group(); pv.position.set(s * 2 / 16, 1 / 16, 0); grp.add(pv); add(b3Part(9, 0.6, 6, x => b3Fill(x, ['#2e2018', '#3a2a20'], 25)), s * 4.5, 0, 0, pv); wings.push(pv); });
  }
  return {grp, head, legs, wings, kind};
}

/* ---------- alan kurulumu ---------- */
const BK3_AREA = {
  koy: {make: b3Koy, amb: [.12, .12, .14], bg: '#79a6ff', fog: '#c3dbff', near: 34, far: 104, surface: true, mobs: {inek: 6, koyun: 6, domuz: 4, tavuk: 9}},
  kiraz: {make: b3Kiraz, amb: [.12, .12, .14], bg: '#8fb8ff', fog: '#f6dbe9', near: 28, far: 96, surface: true, mobs: {koyun: 4, pembekoyun: 5, domuz: 2, ari: 10}, parca: 'yaprak'},
  maden: {make: b3Maden, amb: [.24, .25, .3], bg: '#0d0f16', fog: '#10121a', near: 10, far: 48, surface: false, mobs: {yarasa: 8}, parca: 'toz', mobLight: .7},
  nether: {make: b3Nether, amb: [.7, .4, .32], bg: '#4a1410', fog: '#57170f', near: 14, far: 80, surface: false, mobs: {}, parca: 'kul'}
};
function b3BuildArea(name){
  if (BK3.areas[name]) return BK3.areas[name];
  const A = BK3_AREA[name], w = A.make(); b3Light(w); const m = b3Mesh(w, A.amb);
  const grp = new THREE.Group(); grp.visible = false; BK3.sc.add(grp);
  const mats = {solid: b3Mat({map: BK3.atlas, alphaTest: .5}), plant: b3Mat({map: BK3.atlas, alphaTest: .5, side: THREE.DoubleSide}),
    water: b3Mat({map: BK3.su.t, transparent: true, opacity: .78, depthWrite: false, side: THREE.DoubleSide}), lava: b3Mat({map: BK3.lav.t})};
  [0, 1].forEach(k => { const cp = new THREE.Group(); cp.position.z = k * w.Z; ['solid', 'plant', 'lava', 'water'].forEach(n => { if (m[n].index.count) cp.add(new THREE.Mesh(m[n], mats[n])); }); grp.add(cp); });
  // hayvanlar
  const mobs = [];
  Object.entries(A.mobs).forEach(([kind, n]) => {
    for (let i = 0, tries = 0; i < n && tries < 3000; tries++){
      const z = Math.floor(blkH(tries * 7 + kind.length, 101) * w.Z), side = blkH(tries, 102) > .5 ? 1 : -1, d = (kind === 'yarasa' ? 0 : 5) + blkH(tries, 103) * (kind === 'yarasa' ? 2 : 11);
      const x = Math.round(w.X / 2 + b3PX(z) + side * d - .5); if (x < 3 || x > w.X - 4) continue;
      if (kind !== 'yarasa' && kind !== 'ari'){ if (w.res[b3W(z) * w.X + x]) continue; const gy = b3Ground(w, x, z, w.G + 6); if (gy <= w.G - 2 || gy > w.G + 5 || w.get(x, gy + 1, z)) continue; if (w.get(x, gy - 1, z) !== 1) continue; }
      const mob = b3Mob(kind); mob.x0 = x + .5; mob.z0 = z + .5; mob.ph = blkH(tries, 104) * 6.28; mob.R = 1.2 + blkH(tries, 105) * 2.2; mob.sp = .1 + blkH(tries, 106) * .1;
      mob.grp.traverse(o => { if (o.material) o.material.userData.base = o.material.color.clone(); });
      mob.home = [mob.x0, mob.z0]; mob.x = mob.x0; mob.z = mob.z0; mob.tx = mob.x0; mob.tz = mob.z0; mob.hd = blkH(tries, 107) * 6.28; mob.wait = blkH(tries, 108) * 3; mob.panic = 0; mob.vy = 0; mob.jy = 0;
      grp.add(mob.grp); mobs.push(mob); i++;
    }
  });
  // uçuşan parçacıklar
  let parts = null;
  if (A.parca){ const n = A.parca === 'toz' ? 120 : 260, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    parts = new THREE.Points(pg, new THREE.PointsMaterial({size: A.parca === 'yaprak' ? 4 : 2.5, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false})); grp.add(parts); }
  const area = {name, A, w, grp, mobs, parts};
  BK3.areas[name] = area; return area;
}
function b3Init(){
  if (BK3.ok !== null) return BK3.ok;
  if (window.KK_MCDOKU && !b3McLoad()) return false;
  try {
    if (!window.THREE) throw 0;
    if (!b3McLoad()){ BK3.ok = null; return false; }
    const r = new THREE.WebGLRenderer({antialias: !APP, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
    r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; BK3.r = r;
    BK3.U = {uSky: {value: new THREE.Color(1, 1, 1)}, uWarm: {value: new THREE.Color(1, .9, .72)}, uAmb: {value: new THREE.Color(.1, .1, .12)}};
    BK3.sc = new THREE.Scene(); BK3.cam = new THREE.PerspectiveCamera(70, 16 / 9, .05, 260); BK3.sc.fog = new THREE.Fog('#c3dbff', 30, 100);
    BK3.atlas = b3tex(b3Atlas()); BK3.atlas.generateMipmaps = true; BK3.atlas.minFilter = THREE.NearestMipmapLinearFilter; BK3.atlas.anisotropy = r.capabilities.getMaxAnisotropy(); BK3.su = b3Anim('su'); BK3.lav = b3Anim('lav'); BK3.portal = b3Anim('portal');
    // gökyüzü: güneş ve bulut katmanı (yüzey alanlarında)
    BK3.skyG = new THREE.Group(); BK3.sc.add(BK3.skyG);
    const sun = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({color: '#fffbe0', fog: false})); BK3.sun = sun; BK3.skyG.add(sun);
    const cl = []; for (let i = 0; i < 70; i++){ if (blkH(i, 85) < .35) continue; const cx = (blkH(i, 80) - .5) * 260, cz = blkH(i, 81) * 260, cw = 2 + Math.floor(blkH(i, 82) * 5), cd = 1 + Math.floor(blkH(i, 83) * 4);
      for (let a = 0; a < cw; a++) for (let b = 0; b < cd; b++) if (blkH(i * 97 + a * 13 + b, 84) > .15) cl.push([cx + a * 12, cz + b * 12]); }
    
    const cm = new THREE.InstancedMesh(new THREE.BoxGeometry(12, 4, 12), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: .82, fog: false}), cl.length), m4 = new THREE.Matrix4();
    cl.forEach(([x, z], i) => { m4.makeTranslation(x, 0, z); cm.setMatrixAt(i, m4); }); BK3.clouds = cm; BK3.skyG.add(cm);
    // portal (obsidyen çerçeve + mor girdap)
    const oc = b3cv(16, 16), ox = oc.getContext('2d'); ox.drawImage(BK3.atlasRaw, (37 % 8) * 16, Math.floor(37 / 8) * 16, 16, 16, 0, 0, 16, 16);
    const om = new THREE.MeshBasicMaterial({map: b3tex(oc)}), pg = new THREE.Group(), bx = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++){ if (i > 0 && i < 3 && j > 0 && j < 4) continue; const o = new THREE.Mesh(bx, om); o.position.set(i - 1.5, j + .5, 0); pg.add(o); }
    const pp = new THREE.Mesh(new THREE.PlaneGeometry(2, 3), new THREE.MeshBasicMaterial({map: BK3.portal.t, transparent: true, opacity: .82, side: THREE.DoubleSide, depthWrite: false, fog: false}));
    pp.position.set(0, 2.5, 0); pg.add(pp); pg.visible = false; BK3.portalG = pg; BK3.sc.add(pg);
    // havai fişekler
    BK3.fw = [0, 1, 2, 3].map(() => { const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(new Float32Array(90 * 3), 3));
      const p = new THREE.Points(g2, new THREE.PointsMaterial({size: 3, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending})); BK3.sc.add(p); return p; });
    b3FxInit();
    b3BuildArea('koy');
    BK3.ok = true; window.__bk3 = BK3;
  } catch (e){ console.warn('blok 3d', e); BK3.ok = false; }
  return BK3.ok;
}
const b3dInit = b3Init;

/* ---------- efektler: elde blok, sözle konan bloklar, çatlak, TNT, parçacık, XP, yağmur, yıldız ---------- */
function b3BlockGeo(id, light){
  BK3.bgeo = BK3.bgeo || {}; const key = id + ':' + light; if (BK3.bgeo[key]) return BK3.bgeo[key];
  const geo = new THREE.BoxGeometry(1, 1, 1), uv = geo.attributes.uv, t = BK3T[id], cols = [];
  const UV = (ti, u, v) => [((ti % 8) * 32 + 8 + .02 + u * 15.96) / 256, 1 - (Math.floor(ti / 8) * 32 + 8 + .02 + (1 - v) * 15.96) / 256];
  [1, 1, 0, 2, 1, 1].forEach((k, f) => { [[0, 1], [1, 1], [0, 0], [1, 0]].forEach(([u, v], q) => uv.setXY(f * 4 + q, ...UV(t[k], u, v)));
    const sh = [.6, .6, 1, .5, .8, .8][f]; for (let q = 0; q < 4; q++) cols.push(1, light, sh); });
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); BK3.bgeo[key] = geo; return geo;
}
function b3TileColor(id){   // kırılma parçacıkları için karonun birkaç pikselinden renk
  BK3.tcol = BK3.tcol || {}; if (BK3.tcol[id]) return BK3.tcol[id];
  const t = BK3T[id][1], x = BK3.atlasRaw.getContext('2d').getImageData((t % 8) * 16, Math.floor(t / 8) * 16, 16, 16).data, out = [];
  for (let k = 0; k < 8; k++){ const i = (Math.floor(blkH(k, 120) * 16) * 16 + Math.floor(blkH(k, 121) * 16)) * 4; if (x[i + 3] > 100) out.push([x[i] / 255, x[i + 1] / 255, x[i + 2] / 255]); }
  if (!out.length) out.push([.5, .5, .5]); BK3.tcol[id] = out; return out;
}
function b3FxInit(){
  const sc = BK3.sc;
  BK3.blockMat = b3Mat({map: BK3.atlas, alphaTest: .5});
  // çatlak dokuları (orijinal varsa destroy_stage, yoksa çizilmiş)
  BK3.crack = []; for (let k = 0; k < 10; k++){ const c = b3cv(16, 16), x = c.getContext('2d');
    if (b3Mc() && BK3IMG['destroy_stage_' + k]) x.drawImage(BK3IMG['destroy_stage_' + k], 0, 0, 16, 16);
    else { x.fillStyle = 'rgba(20,20,20,.75)'; for (let n = 0; n < (k + 1) * 6; n++){ const a = blkH(n, 130) * 6.28, r = blkH(n, 131) * (2 + k * .6); x.fillRect(Math.floor(7.5 + Math.cos(a) * r), Math.floor(7.5 + Math.sin(a) * r), 1, 1); } }
    BK3.crack.push(b3tex(c)); }
  BK3.crackMat = new THREE.MeshBasicMaterial({map: BK3.crack[0], transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2});
  // patlama kareleri
  BK3.expl = []; for (let k = 0; k < 16; k++){ const im = BK3IMG['fx_explosion_' + k]; if (b3Mc() && im && im.width) BK3.expl.push(b3tex(im)); }
  if (!BK3.expl.length) for (let k = 0; k < 8; k++){ const c = b3cv(16, 16), x = c.getContext('2d'); for (let n = 0; n < 40; n++){ const a = blkH(n + k * 50, 132) * 6.28, r = blkH(n, 133) * (3 + k * .6); const v = 255 - k * 22; x.fillStyle = `rgb(${v},${v},${v})`; x.fillRect(Math.floor(7.5 + Math.cos(a) * r), Math.floor(7.5 + Math.sin(a) * r), 2, 2); } BK3.expl.push(b3tex(c)); }
  BK3.sprites = []; for (let k = 0; k < 10; k++){ const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: BK3.expl[0], transparent: true, depthWrite: false})); sp.visible = false; sc.add(sp); BK3.sprites.push(sp); }
  // parçacık havuzu (kırık blok parçaları, duman, kıvılcım)
  const NP = 900, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NP * 3), 3)); pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NP * 3), 3));
  BK3.pts = new THREE.Points(pg, new THREE.PointsMaterial({size: APP ? 5 : 6, sizeAttenuation: false, vertexColors: true})); BK3.pts.frustumCulled = false; sc.add(BK3.pts);
  BK3.P = {n: NP, p: new Float32Array(NP * 3), v: new Float32Array(NP * 3), c: new Float32Array(NP * 3), life: new Float32Array(NP), g: new Float32Array(NP), i: 0};
  // XP topları
  const NX = 60, xg = new THREE.BufferGeometry(); xg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NX * 3), 3)); xg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NX * 3), 3));
  BK3.xpPts = new THREE.Points(xg, new THREE.PointsMaterial({size: APP ? 9 : 11, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); BK3.xpPts.frustumCulled = false; sc.add(BK3.xpPts);
  BK3.X2 = {n: NX, p: new Float32Array(NX * 3), v: new Float32Array(NX * 3), life: new Float32Array(NX), i: 0};
  // yağmur
  const NR = APP ? 500 : 900, rp = new Float32Array(NR * 6); BK3.rain = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rp, 3)), new THREE.LineBasicMaterial({color: '#9db6e6', transparent: true, opacity: .55, fog: false}));
  BK3.rain.frustumCulled = false; BK3.rain.visible = false; sc.add(BK3.rain);
  // yıldızlar ve ay
  const sp2 = new Float32Array(900 * 3); for (let i = 0; i < 900; i++){ const u = blkH(i, 23), th = blkH(i, 24) * 6.283, rr = Math.sqrt(1 - u * u); sp2[i * 3] = rr * Math.cos(th) * 200; sp2[i * 3 + 1] = u * 200; sp2[i * 3 + 2] = rr * Math.sin(th) * 200; }
  BK3.stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sp2, 3)), new THREE.PointsMaterial({color: '#ffffff', size: 2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0, depthWrite: false}));
  BK3.skyG.add(BK3.stars);
  BK3.moon = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), new THREE.MeshBasicMaterial({color: '#eef2ff', fog: false})); BK3.skyG.add(BK3.moon);
  // eldeki blok (kameraya bağlı)
  sc.add(BK3.cam); BK3.hand = new THREE.Mesh(b3BlockGeo(7, .45), b3Mat({map: BK3.atlas, alphaTest: .5, depthTest: false, fog: false})); BK3.hand.renderOrder = 999; BK3.hand.scale.setScalar(.22); BK3.cam.add(BK3.hand);
  // sözle konan bloklar
  BK3.live = new Map();
  // portal çerçevesi blokları, kurulma sırasına göre
  BK3.portalCubes = BK3.portalG.children.filter(o => o.geometry && o.geometry.type === 'BoxGeometry').sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
  BK3.portalPlane = BK3.portalG.children.find(o => o.geometry && o.geometry.type === 'PlaneGeometry');
}
function b3Spawn(x, y, z, cols, n, sp, up, grav){
  const P = BK3.P; for (let k = 0; k < n; k++){ const i = P.i++ % P.n, c = cols[k % cols.length];
    P.p[i * 3] = x + (Math.random() - .5) * .8; P.p[i * 3 + 1] = y + (Math.random() - .5) * .8; P.p[i * 3 + 2] = z + (Math.random() - .5) * .8;
    P.v[i * 3] = (Math.random() - .5) * sp; P.v[i * 3 + 1] = Math.random() * up + up * .3; P.v[i * 3 + 2] = (Math.random() - .5) * sp;
    P.c[i * 3] = c[0]; P.c[i * 3 + 1] = c[1]; P.c[i * 3 + 2] = c[2]; P.life[i] = .6 + Math.random() * .7; P.g[i] = grav == null ? 14 : grav; }
}
function b3Xp(x, y, z, n){ const X2 = BK3.X2; for (let k = 0; k < n; k++){ const i = X2.i++ % X2.n; X2.p[i * 3] = x; X2.p[i * 3 + 1] = y; X2.p[i * 3 + 2] = z; X2.v[i * 3] = (Math.random() - .5) * 3; X2.v[i * 3 + 1] = 3 + Math.random() * 2; X2.v[i * 3 + 2] = (Math.random() - .5) * 3; X2.life[i] = 2.2; } }
function b3Boom(x, y, z){
  BK3.sprites.forEach((sp, k) => { sp.visible = true; sp.position.set(x + (blkH(k, 140) - .5) * 3, y + blkH(k, 141) * 2, z + (blkH(k, 142) - .5) * 3); sp.scale.setScalar(2 + blkH(k, 143) * 1.6); sp.userData.t0 = BK3.now + k * .04; const gv = .62 + blkH(k, 144) * .25; sp.material.color.setRGB(gv, gv, gv); });
  b3Spawn(x, y, z, [[.95, .95, .95], [.7, .7, .7], [.45, .45, .45]], 60, 9, 6, -1.5); BK3.shake = Math.max(BK3.shake || 0, .55);
  const area = BK3.cur; if (area) area.mobs.forEach(m => { const d = Math.hypot(m.x - (x + area.w.X / 2), (m.zr || m.z) - z); if (d < 14) m.panic = 3.2; });
}
/* ---------- şarkı planı: bölümler, zıplamalar, koşu ---------- */
function b3Zones(){
  const plan = blkPlan(), dur = M.dur || 200, key = BLK.key + ':' + dur; if (BK3.zk === key) return BK3.zones;
  let b = [];
  for (let i = 1; i < plan.length; i++){ if (plan[i].ch !== plan[i - 1].ch || plan[i].t0 - plan[i - 1].tb > 6) b.push(plan[i].t0 - .5); }
  const out = []; b.forEach(t => { if (t > 10 && (!out.length || t - out[out.length - 1] > 14) && dur - t > 8) out.push(t); });
  const full = [0, ...out, dur], res = [];
  for (let i = 0; i < full.length - 1; i++){ const a = full[i], c = full[i + 1], n = Math.floor((c - a) / 40); if (i > 0) res.push(a); for (let k = 1; k <= n; k++) res.push(a + (c - a) * k / (n + 1)); }
  // koşu (nakarat) aralıkları ve zıplamalar
  BK3.runs = plan.filter(p => p.ch).map(p => [p.t0, p.tb + .3]);
  const J = []; plan.forEach((p, i) => { const ws = lineWords[p.li] || []; ws.forEach((w, k) => { const t = w.t - EARLY; if ((p.ch && k % 3 === 0) || (!p.ch && k === 0 && i % 3 === 1)) if (!J.length || t - J[J.length - 1] > .7) J.push(t); }); });
  BK3.jumps = J; BK3.zk = key; BK3.zones = res; BK3.plan = plan; return res;
}
const b3Run = T => { let s = 0; for (const [a, b] of BK3.runs || []) if (T > a) s += Math.min(T, b) - a; return s; };
const b3Dist = T => T * 3.1 + b3Run(T) * 2.4;     // yürüme 3.1, koşu 5.5 blok/sn
function b3Jump(T){ const J = BK3.jumps || []; let lo = 0, hi = J.length - 1, f = -1; while (lo <= hi){ const m = (lo + hi) >> 1; if (J[m] <= T){ f = m; lo = m + 1; } else hi = m - 1; }
  if (f < 0) return 0; const u = (T - J[f]) / .62; return u < 1 ? 4 * 1.15 * u * (1 - u) : 0; }
/* ---------- gün döngüsü ve hava ---------- */
function b3Sky(T, prog, zi, area){
  const a = Math.PI * (.07 + 1.2 * prog), day = clamp(Math.sin(a) * 2.6 + .1, .05, 1), low = Math.exp(-Math.pow(a - Math.PI * .95, 2) / .05) + Math.exp(-Math.pow(a - Math.PI * .07, 2) / .03);
  const rainOn = area.A.surface && zi % 3 === 1;
  const Zs = BK3.zones, t0 = zi > 0 ? Zs[zi - 1] : 0, t1 = Zs[zi] != null ? Zs[zi] : (M.dur || 200), rain = rainOn ? clamp(Math.min(T - t0, t1 - T) / 3, 0, 1) : 0;
  let sky = mixHex(mixHex('#0b1030', '#79a6ff', day), '#f08a4b', clamp(low, 0, 1) * .7), fog = mixHex(mixHex('#0d1226', '#c3dbff', day), '#f2b07a', clamp(low, 0, 1) * .6);
  sky = mixHex(sky, '#5f6a7a', rain * .7); fog = mixHex(fog, '#7a8494', rain * .7);
  const light = new THREE.Color(mixHex('#ffffff', '#ffb070', clamp(low, 0, 1) * .6)).multiplyScalar(Math.max(.1, day * (1 - rain * .35)));
  return {a, day, low, rain, sky, fog, light};
}
/* ---------- ana çizim ---------- */
function b3dDraw(T, VW, VH, skyIn, prog, chorus){
  const r = BK3.r, k = APP ? .85 : 1, rw = Math.max(160, Math.round(VW * k)), rh = Math.max(90, Math.round(VH * k)), cam = BK3.cam;
  const cs = r.getSize(new THREE.Vector2()); if (cs.x !== rw || cs.y !== rh){ r.setSize(rw, rh, false); cam.aspect = rw / rh; cam.updateProjectionMatrix(); }
  const dt = BK3.lastT == null || Math.abs(T - BK3.lastT) > 1 ? 0 : Math.max(0, T - BK3.lastT), seek = BK3.lastT == null || Math.abs(T - BK3.lastT) > 1, T0 = seek ? T : BK3.lastT;
  BK3.now = T;
  if (seek){ BK3.P.life.fill(0); BK3.X2.life.fill(0); BK3.live.forEach(o => { o.mesh.parent && o.mesh.parent.remove(o.mesh); o.crack && o.crack.parent && o.crack.parent.remove(o.crack); }); BK3.live.clear(); }
  // alan ve sıradaki portal
  const Zs = b3Zones(); let zi = 0; while (zi < Zs.length && T >= Zs[zi]) zi++;
  const name = window.__b3area || BK3_ORDER[zi % 4], nextT = Zs[zi], nextName = BK3_ORDER[(zi + 1) % 4];
  const area = b3BuildArea(name), A = area.A, w = area.w, G = w.G; BK3.cur = area;
  if (nextT != null && nextT - T < 9 && !BK3.areas[nextName] && !BK3.built){ BK3.built = 1; b3BuildArea(nextName); } else BK3.built = 0;
  Object.values(BK3.areas).forEach(a => a.grp.visible = a === area);
  const zoneT0 = zi > 0 ? Zs[zi - 1] : 0, zOf = t => b3W(b3Dist(t) - b3Dist(zoneT0) + 6 + zi * 41), zRaw = t => b3Dist(t) - b3Dist(zoneT0) + 6 + zi * 41;
  const cz = zOf(T), czr = zRaw(T), toCopy = zz => cz + (zz - czr);   // ham mesafeyi kopyalar arası dünya z'sine çevir
  const running = (BK3.runs || []).some(([a, b]) => T > a && T < b);
  // gökyüzü, ışık, hava
  const SK = b3Sky(T, prog, zi, area);
  if (A.surface){ BK3.U.uSky.value.copy(SK.light); BK3.U.uAmb.value.setRGB(.05 + SK.day * .06, .05 + SK.day * .06, .08 + SK.day * .06); BK3.sc.background = new THREE.Color(SK.sky); BK3.sc.fog.color.set(SK.fog); BK3.sc.fog.near = A.near * (1 - SK.rain * .5); BK3.sc.fog.far = (APP ? .8 : 1) * A.far * (1 - SK.rain * .4); }
  else { BK3.U.uSky.value.setRGB(0, 0, 0); BK3.U.uAmb.value.setRGB(...A.amb); BK3.sc.background = new THREE.Color(A.bg); BK3.sc.fog.color.set(A.fog); BK3.sc.fog.near = A.near; BK3.sc.fog.far = (APP ? .85 : 1) * A.far; }
  const mobLight = A.surface ? Math.max(.25, SK.day * (1 - SK.rain * .3)) : (A.mobLight || .85);
  area.mobs.forEach(m => m.grp.traverse(o => { if (o.material && o.material.userData.base) o.material.color.copy(o.material.userData.base).multiplyScalar(mobLight); }));
  // kamera: oyuncu gibi yürür/koşar, zıplar, adımda hafif sallanır, bakışı yapılan işe döner
  const jump = b3Jump(T), ph = czr * Math.PI / 1.25, onG = jump < .02 ? 1 : 0;
  const bobY = -Math.abs(Math.sin(ph)) * .07 * onG, bobX = Math.sin(ph) * .045 * onG;
  const px = b3PX(cz) + .5 + Math.sin(T * .23) * .35, ey = G + 1 + BK3.EYE + jump + bobY;
  // bakış hedefi: söz bloğu kuruluyorsa ona, portal kuruluyorsa portala, yoksa yol boyunca ileri
  const fwdYaw = Math.atan2(b3PX(cz + 6) - b3PX(cz), 6);
  let tYaw = fwdYaw + Math.sin(T * .17) * .22, tPitch = -.06;
  const plan = BK3.plan || [], until = nextT == null ? 99 : nextT - T, since = T - zoneT0, portalBuild = until < 5.2;
  // sözle kurulan bloklar
  const pal = {koy: [7, 4, 33, 5, 8, 12, 7, 36], kiraz: [34, 35, 15, 34, 16, 35, 1, 34], maden: [4, 36, 19, 20, 21, 23, 18, 36], nether: [25, 30, 24, 29, 32, 25, 28, 30]}[name];
  let lookAt = null, lastPlace = -9, heldId = pal[0];
  plan.forEach((p, li) => {
    if (p.t0 < zoneT0 || (nextT != null && p.t0 > nextT - 5.2)) return;
    const ws = lineWords[p.li] || [], end = p.ch ? p.tb + 1.1 : p.tb + .25 + .05 * Math.min(ws.length, 10) + .6;
    if (T < p.t0 - .3 || T > end + .2) return;
    // yer: kamera satır bittiğinde (ya da TNT patladığında) hâlâ önünde görecek kadar ileride, yolun kenarında
    const surf = A.surface, zs = zRaw(p.ch ? p.tb + 1.1 : p.tb + .8) + (surf ? 4.5 : 4), side = li % 2 ? 1 : -1, xw = Math.round(b3PX(b3W(zs)) + side * (surf ? 3.2 : 1.6) - .5), zw = Math.floor(zs);
    const gx = xw + w.X / 2, g0 = b3Ground(w, gx, b3W(zw), G + 2), gy = surf && g0 >= G - 1 ? g0 : G + 1, n = Math.min(ws.length, 10);
    const cell = k => [xw + (k % 2) * side, gy + Math.floor(k / 2), zw];
    if (T < end) lookAt = [xw + .5 + side * .5, gy + Math.min(2, n / 4), zw + .5];
    for (let k = 0; k < n; k++){
      const tp = ws[k].t - EARLY, key = p.li + ':' + k + ':' + zi, id = pal[(k + li) % pal.length];
      let o = BK3.live.get(key);
      const tBreak = p.ch ? p.tb + 1.1 : p.tb + .25 + (n - 1 - k) * .05, tCrack = tBreak - .5;
      if (T >= tp && T < tBreak){
        if (!o){ o = {mesh: new THREE.Mesh(b3BlockGeo(id, 0), BK3.blockMat), id, tp}; BK3.sc.add(o.mesh); BK3.live.set(key, o); }
        const [bx, by, bz] = cell(k), u = clamp((T - tp) / .14, 0, 1), sc2 = .55 + .45 * (1 - Math.pow(1 - u, 3)) + Math.sin(u * Math.PI) * .08;
        o.mesh.position.set(bx + .5, by + .5, toCopy(bz + .5)); o.mesh.scale.setScalar(sc2);
        if (!p.ch && T > tCrack){ if (!o.crack){ o.crack = new THREE.Mesh(new THREE.BoxGeometry(1.01, 1.01, 1.01), BK3.crackMat.clone()); BK3.sc.add(o.crack); } o.crack.position.copy(o.mesh.position); o.crack.material.map = BK3.crack[Math.min(9, Math.floor((T - tCrack) / .5 * 10))]; }
        if (tp > lastPlace) { lastPlace = tp; heldId = id; }
      } else if (o){
        BK3.sc.remove(o.mesh); if (o.crack) BK3.sc.remove(o.crack); BK3.live.delete(key);
        if (T >= tBreak && T0 < tBreak + .2){ const pp = o.mesh.position; b3Spawn(pp.x, pp.y, pp.z, b3TileColor(o.id), p.ch ? 14 : 10, p.ch ? 12 : 3, p.ch ? 7 : 3); if (k % 3 === 0) b3Xp(pp.x, pp.y, pp.z, 2); }
      }
      if (T0 < tp && T >= tp){ const [bx, by, bz] = cell(k); b3Spawn(bx + .5, by + .1, toCopy(bz + .5), b3TileColor(id), 4, 1.5, 1.5); }
    }
    // nakarat satırı: dibe TNT, yanıp söner, patlar
    if (p.ch){
      const key = p.li + ':tnt:' + zi, tIn = p.tb - .05, tB = p.tb + 1.1; let o = BK3.live.get(key);
      const [bx, by, bz] = cell(0), tx = bx - side, tpos = [tx + .5, by + .5, toCopy(bz + .5)];
      if (T >= tIn && T < tB){ if (!o){ o = {mesh: new THREE.Mesh(b3BlockGeo(37, 0), BK3.blockMat), id: 37}; o.flash = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), new THREE.MeshBasicMaterial({color: '#ffffff', transparent: true, opacity: 0, depthWrite: false})); o.mesh.add(o.flash); BK3.sc.add(o.mesh); BK3.live.set(key, o); }
        const u = T - tIn; o.mesh.position.set(...tpos); o.mesh.scale.setScalar(1 + (u > .2 ? Math.sin(u * 20) * .02 + u * .05 : 0)); o.flash.material.opacity = Math.floor(u / .18) % 2 ? .75 : 0; lastPlace = Math.max(lastPlace, tIn); heldId = 37; }
      else if (o){ BK3.sc.remove(o.mesh); BK3.live.delete(key); }
      if (T0 < tB && T >= tB){ b3Boom(...tpos); b3Xp(tpos[0], tpos[1], tpos[2], 6); }
    }
  });
  // portal: yola blok blok kurulur, yakılır, içinden geçilir
  const pz = czr + until * (running ? 5.5 : 3.1);
  BK3.portalG.visible = portalBuild && until > 0;
  if (BK3.portalG.visible){
    BK3.portalG.position.set(b3PX(b3W(pz)) + .5, G, toCopy(pz)); BK3.portalG.rotation.y = 0;
    const nC = BK3.portalCubes.length;
    BK3.portalCubes.forEach((c, i) => { const tpc = nextT - 5.0 + i * .15, u = clamp((T - tpc) / .12, 0, 1); c.visible = T >= tpc; c.scale.setScalar(.6 + .4 * u); if (T0 < tpc && T >= tpc){ lastPlace = tpc; } });
    heldId = 31;
    const ign = nextT - 5.0 + nC * .15 + .25; BK3.portalPlane.visible = T >= ign; BK3.portalPlane.material.opacity = clamp((T - ign) / .4, 0, 1) * .85;
    if (T0 < ign && T >= ign) b3Spawn(BK3.portalG.position.x, G + 2.5, BK3.portalG.position.z, [[.6, .3, 1], [.8, .5, 1], [.4, .15, .8]], 30, 2, 2, -1);
    lookAt = [BK3.portalG.position.x, G + 2.3, BK3.portalG.position.z];
  }
  if (lookAt){ const dx = lookAt[0] - px, dz = lookAt[2] - cz, dy = lookAt[1] - ey, hd = Math.hypot(dx, dz); tYaw = Math.atan2(dx, dz) * .7 + fwdYaw * .3; tPitch = clamp(Math.atan2(dy, Math.max(2.5, hd)) * .7, -.22, .12); }
  else { // arada bir yakındaki hayvana bakar
    const gl = (T % 11) < 2.6; if (gl){ let best = null, bd = 13; area.mobs.forEach(m => { const mz = m.grp.position.z, d = Math.hypot(m.grp.position.x - px, mz - cz); if (mz > cz + 2 && d < bd){ bd = d; best = m; } });
      if (best){ tYaw = Math.atan2(best.grp.position.x - px, best.grp.position.z - cz) * .6 + fwdYaw * .4; tPitch = -.12; } } }
  const kk = dt ? 1 - Math.exp(-dt * 3.2) : 1; BK3.yaw = BK3.yaw == null || seek ? tYaw : BK3.yaw + (tYaw - BK3.yaw) * kk; BK3.pitch = BK3.pitch == null || seek ? tPitch : BK3.pitch + (tPitch - BK3.pitch) * kk;
  const fovT = (rw < rh ? 84 : 70) + (running ? 9 : 0); BK3.fov = BK3.fov == null || seek ? fovT : BK3.fov + (fovT - BK3.fov) * (dt ? 1 - Math.exp(-dt * 4) : 1);
  if (Math.abs(cam.fov - BK3.fov) > .05){ cam.fov = BK3.fov; cam.updateProjectionMatrix(); }
  BK3.shake = Math.max(0, (BK3.shake || 0) - dt * 1.4); const shk = BK3.shake * BK3.shake;
  const rx = Math.cos(BK3.yaw), rz = -Math.sin(BK3.yaw);
  cam.position.set(px + bobX * rx + (Math.random() - .5) * shk, ey + (Math.random() - .5) * shk, cz + bobX * rz + (Math.random() - .5) * shk);
  cam.lookAt(cam.position.x + Math.sin(BK3.yaw) * Math.cos(BK3.pitch), cam.position.y + Math.sin(BK3.pitch), cam.position.z + Math.cos(BK3.yaw) * Math.cos(BK3.pitch));
  // elde blok: koyarken savrulur, yürürken sallanır
  if (BK3.heldId !== heldId){ BK3.heldId = heldId; BK3.hand.geometry = b3BlockGeo(heldId, A.surface ? .35 : .7); }
  const sw = clamp((T - lastPlace) / .28, 0, 1), swing = sw < 1 ? Math.sin(sw * Math.PI) : 0, por = rw < rh;
  BK3.hand.position.set((por ? .28 : .56) + Math.sin(ph) * .012 * onG - swing * .1, (por ? -.5 : -.4) - Math.abs(Math.cos(ph)) * .015 * onG + swing * .05 - (jump > 0 ? .025 : 0), -.8 + swing * .04);
  BK3.hand.rotation.set(.18 - swing * .9, -.7 + swing * .3, .05);
  // gökyüzü nesneleri
  BK3.skyG.visible = A.surface;
  if (A.surface){
    const sd = new THREE.Vector3(Math.cos(SK.a) * .9, Math.sin(SK.a), .35).normalize();
    BK3.sun.position.set(cam.position.x + sd.x * 170, cam.position.y + sd.y * 170, cam.position.z + sd.z * 170 + 40); BK3.sun.lookAt(cam.position); BK3.sun.visible = sd.y > -.1;
    BK3.moon.position.set(cam.position.x - sd.x * 160, cam.position.y - sd.y * 160, cam.position.z - sd.z * 160 + 40); BK3.moon.lookAt(cam.position); BK3.moon.visible = sd.y < .1;
    BK3.stars.position.copy(cam.position); BK3.stars.material.opacity = clamp(1 - SK.day * 1.6, 0, 1) * (1 - SK.rain);
    BK3.clouds.position.set(cx0(cam) - 130, G + 66, cam.position.z - 60 - ((T * 1.5) % 12)); BK3.clouds.material.color.set(mixHex(mixHex('#ffffff', '#ffd0b0', clamp(SK.low, 0, 1)), '#3a4058', 1 - SK.day)).lerp(new THREE.Color('#8a909a'), SK.rain * .7);
  }
  // yağmur
  BK3.rain.visible = SK.rain > .02;
  if (BK3.rain.visible){ const rp = BK3.rain.geometry.attributes.position, n = rp.count / 2; for (let i = 0; i < n; i++){ const h = (T * 22 + blkH(i, 150) * 30) % 30, x = cam.position.x + (blkH(i, 151) - .5) * 40, z = cam.position.z - 6 + blkH(i, 152) * 40, y = cam.position.y + 18 - h;
      rp.setXYZ(i * 2, x, y, z); rp.setXYZ(i * 2 + 1, x, y - .7, z); } rp.needsUpdate = true; BK3.rain.material.opacity = .5 * SK.rain; }
  b3AnimStep(BK3.portal, T); b3AnimStep(BK3.su, T); b3AnimStep(BK3.lav, T);
  // hayvanlar: dolaşır, durup otlar, ritimde zıplar, patlamadan kaçar, yakındaysa oyuncuya bakar
  const near = z0 => z0 + w.Z * Math.round((cz + 20 - z0) / w.Z), beat = L.beat || 0;
  area.mobs.forEach(m => {
    const fl = m.kind === 'ari' || m.kind === 'yarasa';
    if (fl){ const uu = m.ph + T * .9 + .7 * Math.sin(T * .29 + m.ph); m.x = m.x0 + Math.cos(uu) * m.R; m.z = m.z0 + Math.sin(uu) * m.R; m.hd = Math.atan2(-Math.sin(uu), Math.cos(uu)) + Math.PI / 2; m.spd = 1;
      const y = m.kind === 'yarasa' ? G + 2.4 + Math.sin(T * 2.3 + m.ph) * .6 : b3Ground(w, m.x, Math.floor(b3W(m.z)), G + 8) + 1.4 + Math.sin(T * 1.7 + m.ph) * .4; m.y = y; }
    else if (dt > 0){
      m.panic = Math.max(0, m.panic - dt); m.wait -= dt;
      const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz), sp = m.panic > 0 ? 3.4 : .9;
      if (d < .15 || m.wait < -6){ if (m.wait <= 0){ const R2 = m.panic > 0 ? 7 : m.R + 1.5, a = Math.random() * 6.28; m.tx = clamp(m.home[0] + Math.cos(a) * R2, 2, w.X - 3); m.tz = m.home[1] + Math.sin(a) * R2; m.wait = m.panic > 0 ? 0 : 1 + Math.random() * 3.5; } m.spd = 0; }
      else if (m.wait <= 0 || m.panic > 0){ const st = Math.min(d, sp * dt); m.x += dx / d * st; m.z += dz / d * st; const th = Math.atan2(dx, dz); let dd = th - m.hd; dd = Math.atan2(Math.sin(dd), Math.cos(dd)); m.hd += dd * Math.min(1, dt * 6); m.spd = sp / .9; }
      else m.spd = 0;
      const gy = b3Ground(w, m.x, Math.floor(b3W(m.z)), G + 6); if (m.y == null) m.y = gy;
      if (m.jy <= 0 && (gy > m.y + .1 || (beat > .75 && m.spd === 0 && Math.random() < .5) || (m.panic > 0 && Math.random() < dt * 2))) m.vy = 5.2;
      m.vy -= 18 * dt; m.jy = Math.max(0, m.jy + m.vy * dt); if (m.jy === 0) m.vy = Math.max(0, m.vy); m.y += (gy - m.y) * Math.min(1, dt * 8);
    }
    const zz = near(fl ? m.z : m.z); m.zr = zz;
    m.grp.position.set(m.x - w.X / 2, (m.y || G + 1) + (m.jy || 0), zz); m.grp.rotation.y = m.hd || 0;
    const sw2 = Math.sin(T * (m.panic > 0 ? 14 : 8) + m.ph) * .6 * clamp(m.spd || 0, 0, 1.4); m.legs.forEach((lg, i) => lg.rotation.x = (i % 2 ? sw2 : -sw2) * (i < 2 ? 1 : -1));
    if (!fl){ const dcam = Math.hypot(m.grp.position.x - cam.position.x, zz - cam.position.z), grazing = !m.spd && Math.sin(T * .5 + m.ph) > .2 && dcam > 6;
      m.head.rotation.x = grazing ? .55 : 0; m.head.rotation.y = dcam < 7 && !m.spd ? clamp(Math.atan2(cam.position.x - m.grp.position.x, cam.position.z - zz) - m.grp.rotation.y, -.8, .8) : 0; }
    m.wings.forEach((wg, i) => { const f = Math.sin(T * (m.kind === 'ari' ? 40 : m.kind === 'tavuk' ? 30 : 14) + m.ph) * (m.kind === 'tavuk' ? (m.jy > 0 || m.panic > 0 ? .7 : 0) : .8); wg.rotation.z = i ? -f : f; });
  });
  // ortam parçacıkları
  if (area.parts){
    const pp = area.parts.geometry.attributes.position, pc = area.parts.geometry.attributes.color, kind = A.parca, cx = cam.position.x;
    for (let i = 0; i < pp.count; i++){
      const h1 = blkH(i, 110), h2 = blkH(i, 111), h3 = blkH(i, 112), x0 = cx + (h1 - .5) * 26;
      if (kind === 'yaprak'){ const fall = (T * (.6 + h3 * .4) + h2 * 20) % 12; pp.setXYZ(i, x0 + Math.sin(T * .9 + i) * .8, G + 13 - fall, cz + 2 + h2 * 30 + Math.cos(T * .7 + i) * .5); const c = [[.96, .62, .78], [.98, .74, .86], [.93, .52, .7]][i % 3]; pc.setXYZ(i, ...c); }
      else if (kind === 'toz'){ pp.setXYZ(i, cx + (h1 - .5) * 5, G + 1 + h3 * 4 + Math.sin(T * .3 + i) * .3, cz + 1 + h2 * 22 + Math.sin(T * .2 + i * 2) * .4); const v = .35 + .15 * Math.sin(T + i); pc.setXYZ(i, v, v * .95, v * .85); }
      else { const ember = i % 3 === 0, t2 = (T * (ember ? .9 : .35) + h2 * 30) % 16; pp.setXYZ(i, x0 + Math.sin(T * .5 + i) * 1.2, ember ? G - 6 + t2 : G + 12 - t2, cz + 1 + h3 * 34);
        if (ember) pc.setXYZ(i, 1, .55 + .2 * Math.sin(T * 3 + i), .15); else pc.setXYZ(i, .62, .58, .56); }
    }
    pp.needsUpdate = pc.needsUpdate = true;
  }
  // kırık blok parçacıkları ve XP topları
  { const P = BK3.P, pos = BK3.pts.geometry.attributes.position, col = BK3.pts.geometry.attributes.color;
    for (let i = 0; i < P.n; i++){ if (P.life[i] > 0){ P.life[i] -= dt; P.v[i * 3 + 1] -= P.g[i] * dt; for (let a = 0; a < 3; a++) P.p[i * 3 + a] += P.v[i * 3 + a] * dt;
        if (P.g[i] > 0){ const gy = G + 1; if (P.p[i * 3 + 1] < gy - .9){ P.p[i * 3 + 1] = gy - .9; P.v[i * 3 + 1] *= -.3; P.v[i * 3] *= .6; P.v[i * 3 + 2] *= .6; } } }
      const on = P.life[i] > 0; pos.setXYZ(i, on ? P.p[i * 3] : 0, on ? P.p[i * 3 + 1] : -999, on ? P.p[i * 3 + 2] : 0); const f = on ? Math.min(1, P.life[i] * 2) : 0; col.setXYZ(i, P.c[i * 3] * f * mobLight * 1.1, P.c[i * 3 + 1] * f * mobLight * 1.1, P.c[i * 3 + 2] * f * mobLight * 1.1); }
    pos.needsUpdate = col.needsUpdate = true;
    const X2 = BK3.X2, xp = BK3.xpPts.geometry.attributes.position, xc = BK3.xpPts.geometry.attributes.color, cp = cam.position;
    for (let i = 0; i < X2.n; i++){ if (X2.life[i] > 0){ X2.life[i] -= dt; const age = 2.2 - X2.life[i];
        if (age < .5){ X2.v[i * 3 + 1] -= 9 * dt; } else { for (let a = 0; a < 3; a++){ const tgt = [cp.x, cp.y - .6, cp.z][a]; X2.v[i * 3 + a] += (tgt - X2.p[i * 3 + a]) * dt * 7; X2.v[i * 3 + a] *= .9; } if (Math.hypot(cp.x - X2.p[i * 3], cp.z - X2.p[i * 3 + 2]) < .7) X2.life[i] = 0; }
        for (let a = 0; a < 3; a++) X2.p[i * 3 + a] += X2.v[i * 3 + a] * dt; }
      const on = X2.life[i] > 0, pul = .7 + .3 * Math.sin(T * 9 + i); xp.setXYZ(i, on ? X2.p[i * 3] : 0, on ? X2.p[i * 3 + 1] : -999, on ? X2.p[i * 3 + 2] : 0); xc.setXYZ(i, on ? .6 * pul : 0, on ? 1 * pul : 0, on ? .25 * pul : 0); }
    xp.needsUpdate = xc.needsUpdate = true; }
  BK3.sprites.forEach(sp => { if (!sp.visible) return; const age = T - sp.userData.t0; if (age < 0){ sp.material.opacity = 0; return; } const f = Math.floor(age / .5 * BK3.expl.length); if (f >= BK3.expl.length || seek){ sp.visible = false; return; } sp.material.opacity = 1; sp.material.map = BK3.expl[f]; });
  // havai fişekler: yüzeyde nakaratta, gece daha parlak
  const per = .9, kb = Math.floor(T / per);
  BK3.ch = (BK3.ch || 0) + ((chorus ? 1 : 0) - (BK3.ch || 0)) * .05;
  BK3.fw.forEach((p, j) => {
    const kk2 = kb - j, age = T - kk2 * per, on = A.surface && BK3.ch > .35 && age < 1.8 && kk2 >= 0; p.visible = on; if (!on) return;
    const pos = p.geometry.attributes.position, c0 = new THREE.Vector3(cam.position.x + (blkH(kk2, 95) - .5) * 36, G + 22 + blkH(kk2, 96) * 10, cz + 34 + blkH(kk2, 97) * 18), ex = 1 - Math.exp(-age * 3.2), R = 5 + blkH(kk2, 98) * 4;
    for (let i = 0; i < pos.count; i++){ const uu = blkH(i, 99) * 2 - 1, th = blkH(i, 100) * 6.283, rr = Math.sqrt(1 - uu * uu); pos.setXYZ(i, c0.x + rr * Math.cos(th) * R * ex, c0.y + uu * R * ex - age * age * 1.6, c0.z + rr * Math.sin(th) * R * ex); }
    pos.needsUpdate = true; p.material.color.set(['#ff5a5a', '#ffd84a', '#6ad8ff', '#b07aff', '#7dff8a'][kk2 % 5]); p.material.opacity = clamp(1.6 - age, 0, 1) * BK3.ch;
  });
  if (window.__b3cam) window.__b3cam(BK3, cam, area);   // test kancası
  r.render(BK3.sc, cam);
  BK3.lastT = T;
  // ekrana: portaldan geçerken görüntü dalgalanır ve mora boyanır
  const pa = nextT != null && until < 1.3 ? 1 - until / 1.3 : since < 1.1 && zi > 0 ? 1 - since / 1.1 : 0;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true;
  if (pa > .01){ const N2 = 36, sh = VH / N2, amp = pa * pa * VW * .04; for (let i = 0; i < N2; i++){ const off = Math.sin(i * .5 + T * 7) * amp; g.drawImage(r.domElement, 0, i * rh / N2, rw, rh / N2 + 1, off, i * sh, VW, sh + 1); }
    g.globalAlpha = pa * .45; g.fillStyle = '#6a1ed8'; g.fillRect(0, 0, VW, VH);
    g.globalAlpha = pa * .35; g.imageSmoothingEnabled = false; const ts = Math.round(Math.max(VW, VH) / 10); for (let x = 0; x < VW; x += ts) for (let y = 0; y < VH; y += ts) g.drawImage(BK3.portal.c, x, y, ts, ts); }
  else g.drawImage(r.domElement, 0, 0, VW, VH);
  g.restore(); g.globalAlpha = 1;
}
const cx0 = cam => cam.position.x;

// ===== src/16-tarz-hece.js =====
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

// ===== src/16-tarz-iz.js =====
/* ---------- İz · Hatıra teması (16-tarz-iz.js) ----------
   Kilit ekranı gibi bir düzlem: üstte tarih ve saat, altta telefonun "iz"leri olan kartlar. Şarkının her bölümü sıradaki karta
   geçer ve sözler o kartın içinde yazılır: konum (rota haritası), mesaj (balonlar, yazıyor… noktaları, okundu; bölüm sonunda
   son balon toz olup dağılır), arama (gelen / çalıyor / cevapsız, ses dalgası), hava (yağmur, sıcaklık, yağış grafiği),
   not (çizgili kâğıda el yazısı, bazı satırlar karalanır), foto (polaroid yığını), bildirim (üst üste bildirimler),
   yol (navigasyon: yön tabelası söz, kalan metre), pil (son bölüm: pil biter, bağlantı kesilir).
   Düzlem kamerayla hafif eğik durur ve yavaşça salınır; söz yokken kamera saate odaklanır. */
const IZ = {key: '', secs: [], off: null, oc: null, t: 0, focus: 0, map: {}, dust: null};
const IZ_KINDS = ['konum', 'mesaj', 'arama', 'hava', 'not', 'foto', 'bildirim', 'yol'];
const IZF = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif';
const IZ_PW = 420, IZ_PH = 520, IZ_ST = 122, IZ_SW = 398, IZ_SX = 11;
const IZ_ICON = {
  pin: 'M20 10Q20 15 12 22Q4 15 4 10A8 8 0 1 1 20 10 M15 10A3 3 0 1 1 9 10A3 3 0 1 1 15 10',
  phone: 'M4 3L8 3 10 8 7 11Q9 15 13 17L16 14 21 16V20Q21 23 15 21Q5 17 3 8Q2 4 4 3Z',
  chat: 'M21 11A9 8 0 0 1 10 19L4 21 5 16A9 8 0 1 1 21 11',
  cloud: 'M6 19A5 5 0 0 1 6 9A7 7 0 0 1 19 11A4 4 0 1 1 18 19Z',
  turn: 'M5 21V11Q5 7 9 7H21M16 2L21 7 16 12',
  wifi: 'M2 8Q12 0 22 8M5 12Q12 6 19 12M9 16Q12 13 15 16M12 20h.1',
  note: 'M4 5H20M4 12H20M4 19H15', check: 'M4 12L10 18 21 6', time: 'M22 12A10 10 0 1 1 2 12A10 10 0 1 1 22 12M12 6V12L16 14'};
const IZ_P2D = {};
function izIcon(c, name, x, y, size, col, lw){
  if (!IZ_P2D[name]) IZ_P2D[name] = new Path2D(IZ_ICON[name]);
  c.save(); c.translate(x, y); c.scale(size / 24, size / 24); c.strokeStyle = col; c.lineWidth = lw || 2; c.lineJoin = c.lineCap = 'round'; c.stroke(IZ_P2D[name]); c.restore();
}
const izSm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const izF = (w, px, fam) => w + ' ' + px + 'px ' + (fam || IZF);
function izRR(c, x, y, w, h, r){ c.beginPath(); if (c.roundRect) c.roundRect(x, y, w, h, r); else c.rect(x, y, w, h); }
function izCard(c, x, y, w, h, r, fill){
  c.save(); c.shadowColor = 'rgba(0,0,0,.33)'; c.shadowBlur = 32; c.shadowOffsetY = 15; c.fillStyle = fill || '#1c2436'; izRR(c, x, y, w, h, r); c.fill(); c.restore();
  c.save(); c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; izRR(c, x + .5, y + .5, w - 1, h - 1, r); c.stroke(); c.restore();
}
function izGrad(c, x0, y0, x1, y1, stops){ const gr = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(([p, col]) => gr.addColorStop(p, col)); return gr; }

// bölümler: Kod temasındaki gibi (nakarat / kıta, en çok 4 satır, uzun ara bölümü böler); her bölüm sıradaki kart
function izBuild(){
  const key = (M.key || '') + ':' + lineWords.length + ':' + (window.__izK0 || 0); if (IZ.key === key) return IZ.secs;
  IZ.key = key; IZ.map = {};
  const secs = []; let cur = null, prevEnd = 0;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return; const ch = isChorusLi(li);
    if (!cur || cur.ch !== ch || cur.lines.length >= 4 || lw[0].t - prevEnd > 6){ cur = {ch, lines: []}; secs.push(cur); }
    cur.lines.push(li); prevEnd = lw[lw.length - 1].t + .6;
  });
  let k0 = Math.floor(hash01(strHash(M.key || M.title || '') + 3) * IZ_KINDS.length); if (typeof window.__izK0 === 'number') k0 = window.__izK0;   // örnek sayfası için
  secs.forEach((s, si) => {
    s.kind = IZ_KINDS[(k0 + si) % IZ_KINDS.length]; s.si = si;
    const f = lineWords[s.lines[0]], l = lineWords[s.lines[s.lines.length - 1]];
    s.t0 = f[0].t - EARLY - .9; s.tEnd = l[l.length - 1].t + 1.2;
  });
  if (secs.length > 3) secs[secs.length - 1].kind = 'pil';
  secs.forEach((s, si) => { const nx = secs[si + 1]; s.tOut = nx ? Math.min(nx.t0, s.tEnd + 3.5) : s.tEnd + 4; });
  IZ.secs = secs; return secs;
}
// bölümde şu an söylenen satır (yoksa ilki)
function izCurLine(s, T){ let k = 0; s.lines.forEach((li, j) => { if (T >= lineWords[li][0].t - EARLY - .2) k = j; }); return k; }
function izWordsText(lw){ return lw.map(w => w.raw || '').join(' '); }
// sözcük sözcük beliren satır (bulanıklıktan netleşir, hafifçe yükselir); sarar, yüksekliği döndürür
function izLyric(c, lw, T, x, y, font, maxW, lh, col, alpha){
  c.font = font; const sp = c.measureText(' ').width; let cx = x, cy = y;
  const pos = lw.map(w => { const t = w.raw || '', ww = c.measureText(t).width; if (cx > x && cx + ww > x + maxW){ cx = x; cy += lh; } const p = [cx, cy, t]; cx += ww + sp; return p; });
  c.textBaseline = 'alphabetic'; c.fillStyle = col;
  lw.forEach((w, j) => {
    const age = T - (w.t - EARLY); if (age <= 0) return;
    const a = izSm(age / .58), vis = izSm(age / .42), [px, py, t] = pos[j];
    // bulanıktan netleşme: filtre yerine (telefonlarda pahalı) hafif kaymış soluk bir kopya ile
    const yy = py + (1 - a) * 10 - 1.05 * Math.sin(a * Math.PI), base = (alpha == null ? 1 : alpha);
    if (vis < 1){ c.globalAlpha = base * vis * .35 * (1 - vis); c.fillText(t, px - 1.5, yy - 1); c.fillText(t, px + 1.5, yy + 1); }
    c.globalAlpha = base * vis; c.fillText(t, px, yy);
  });
  c.globalAlpha = 1; return cy - y + lh;
}

/* --- harita (konum ve yol kartları): bölüme göre üretilen mahalle, kıyı, yollar, rota --- */
function izMapData(seed){
  if (IZ.map[seed]) return IZ.map[seed];
  const R = (() => { let s = (seed * 9301 + 49297) % 233280 + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; })();
  const pts = [[-180, 40 + R() * 160]]; let x = -180, y = pts[0][1];
  for (let k = 0; k < 6; k++){ if (k % 2 === 0){ x += 70 + R() * 90; } else { y += (R() - .5) * 150; y = clamp(y, -40, 260); } pts.push([x, y]); }
  pts.push([x + 90, y]);
  const roads = []; for (let k = 0; k < 9; k++){ const v = R() < .5; roads.push(v ? [-300 + R() * 900, -200, null, 500] : [-300, -150 + R() * 550, 700, null]); }
  const names = ['Çarşı', 'Sahil', 'Koru', 'Meydan', 'İstasyon', 'Rıhtım', 'Bahçeler', 'Tepe', 'Eski İskele', 'Çınar'];
  const labels = []; for (let k = 0; k < 6; k++) labels.push([-200 + R() * 700, -100 + R() * 400, names[Math.floor(R() * names.length)]]);
  const blocks = []; for (let k = 0; k < 16; k++) blocks.push([-300 + R() * 850, -150 + R() * 500, 40 + R() * 70, 26 + R() * 30]);
  const d = {pts, roads, labels, blocks, shore: 300 + R() * 120};
  let L = 0; d.seg = pts.slice(1).map((p, i) => { const q = pts[i], l = Math.hypot(p[0] - q[0], p[1] - q[1]); L += l; return l; }); d.L = L;
  return (IZ.map[seed] = d);
}
// haritanın değişmeyen kısmı (kara, bloklar, parklar, yollar, adlar) bir kez çizilip saklanır
function izMapLayer(d, seed){
  if (d.layer) return d.layer;
  const xs = d.pts.map(p => p[0]), ys = d.pts.map(p => p[1]);
  const x0 = Math.min(...xs) - 340, y0 = Math.min(...ys) - 240, w = Math.max(...xs) - x0 + 340, h = Math.max(...ys) - y0 + 240, K = 1.5;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(w * K); cv.height = Math.ceil(h * K); const c = cv.getContext('2d');
  c.scale(K, K); c.translate(-x0, -y0);
  c.fillStyle = '#103c61'; c.fillRect(x0, y0, w, h);
  c.fillStyle = '#3b4b62'; c.beginPath(); c.moveTo(-900, -600); c.lineTo(d.shore + 200, -600); c.quadraticCurveTo(d.shore + 60, 100, d.shore + 150, 700); c.lineTo(-900, 700); c.fill();
  c.strokeStyle = '#b1c7cc'; c.lineWidth = 2; c.beginPath(); c.moveTo(d.shore + 200, -600); c.quadraticCurveTo(d.shore + 60, 100, d.shore + 150, 700); c.stroke();
  c.save(); c.beginPath(); c.moveTo(-900, -600); c.lineTo(d.shore + 200, -600); c.quadraticCurveTo(d.shore + 60, 100, d.shore + 150, 700); c.lineTo(-900, 700); c.clip();
  c.fillStyle = '#2a384d'; for (let gx = Math.floor(x0 / 66) * 66; gx < x0 + w; gx += 66) for (let gy = Math.floor(y0 / 46) * 46; gy < y0 + h; gy += 46){ c.fillRect(gx + 2, gy + 2, 26, 18); c.fillRect(gx + 31, gy + 2, 32, 18); c.fillRect(gx + 2, gy + 23, 34, 20); c.fillRect(gx + 39, gy + 23, 24, 20); }
  d.blocks.forEach(([bx, by, bw, bh]) => { c.fillStyle = '#216555'; izRR(c, bx, by, bw, bh, 6); c.fill(); }); c.restore();
  const road = (lw, col) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); d.roads.forEach(r => { if (r[2] === null){ c.moveTo(r[0], r[1]); c.lineTo(r[0], r[3]); } else { c.moveTo(r[0], r[1]); c.lineTo(r[2], r[1]); } }); d.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke(); };
  road(11, '#1b2638'); road(8, '#687e97');
  c.font = izF(600, 14); c.lineWidth = 3; c.strokeStyle = '#192637'; c.fillStyle = '#edf7ff'; c.lineJoin = 'round';
  d.labels.forEach(([a, b, t]) => { c.strokeText(t, a, b); c.fillText(t, a, b); });
  return (d.layer = {cv, x0, y0, w, h});
}
function izAt(d, f){ let l = f * d.L; for (let i = 0; i < d.seg.length; i++){ if (l <= d.seg[i] || i === d.seg.length - 1){ const q = d.pts[i], p = d.pts[i + 1], u = clamp(l / d.seg[i], 0, 1); return [q[0] + (p[0] - q[0]) * u, q[1] + (p[1] - q[1]) * u, Math.atan2(p[1] - q[1], p[0] - q[0])]; } l -= d.seg[i]; } return d.pts[0].concat(0); }
function izMap(c, x, y, w, h, seed, f, T, nav, zoom){
  const d = izMapData(seed), [dx, dy, ang] = izAt(d, f), [lx, ly] = izAt(d, Math.min(1, f + .12));
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  c.fillStyle = '#103c61'; c.fillRect(x, y, w, h);
  c.translate(x + w / 2, y + h / 2); c.scale(1 / zoom, 1 / zoom); c.translate(-(dx * .66 + lx * .34 + 15), -(dy * .68 + ly * .32 - 6));
  const lay = izMapLayer(d, seed); c.drawImage(lay.cv, lay.x0, lay.y0, lay.w, lay.h);
  // rota: koyu gölge, noktalı yol, gidilen kısım
  const path = () => { c.beginPath(); d.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
  c.lineCap = c.lineJoin = 'round'; path(); c.strokeStyle = '#06294a'; c.lineWidth = 10; c.stroke();
  path(); c.setLineDash([3, 6]); c.strokeStyle = '#8bafcc'; c.lineWidth = 3; c.stroke(); c.setLineDash([]);
  path(); c.setLineDash([f * d.L, d.L + 1]); c.strokeStyle = '#36d7ff'; c.lineWidth = 5; c.stroke(); c.setLineDash([]);
  const end = d.pts[d.pts.length - 1];
  c.save(); c.translate(end[0], end[1]); c.fillStyle = '#ff5963'; c.strokeStyle = '#fff'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(0, -3); c.quadraticCurveTo(-12, -15, -12, -22); c.arc(0, -22, 12, Math.PI, 0); c.quadraticCurveTo(12, -15, 0, -3); c.fill(); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -22, 4, 0, 7); c.fill(); c.restore();
  const pu = (T % 1.4) / 1.4; c.globalAlpha = 1 - pu; c.fillStyle = '#59c8ff77'; c.beginPath(); c.arc(dx, dy, 9 + pu * 11, 0, 7); c.fill(); c.globalAlpha = 1;
  c.save(); c.translate(dx, dy); c.rotate(ang);
  if (nav){ c.fillStyle = '#057fff'; c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(12, 0); c.lineTo(-8, -8); c.lineTo(-5, 0); c.lineTo(-8, 8); c.closePath(); c.fill(); c.stroke(); }
  else { c.fillStyle = '#098aff'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.stroke(); }
  c.restore(); c.restore();
  return d;
}

/* --- kartlar: (c, bölüm, T, bölüm ilerlemesi p) — sahne koordinatında --- */
const IZ_DRAW = {
  konum(c, s, T, p){
    const y = IZ_ST, li = s.lines[izCurLine(s, T)], lw = lineWords[li];
    izCard(c, IZ_SX, y, IZ_SW, 268, 27, izGrad(c, IZ_SX, y, IZ_SX + IZ_SW, y + 268, [[0, '#22304af5'], [1, '#101427f5']]));
    c.save(); izRR(c, IZ_SX, y, IZ_SW, 268, 27); c.clip();
    const f = izSm((T - s.t0 - .3) / Math.max(3, s.tEnd - s.t0 - 1)), zoom = 1.58 - .47 * izSm(f * 1.6);
    izMap(c, IZ_SX, y, IZ_SW, 158, s.si * 7 + 1, f - Math.sin(2 * Math.PI * f) * .54 / (2 * Math.PI), T, false, zoom); c.restore();
    izLyric(c, lw, T, IZ_SX + 23, y + 194, izF(630, 22), 350, 28, '#fff');
    c.globalAlpha = .8; izIcon(c, 'pin', IZ_SX + 23, y + 236, 18, '#c6d2e8'); c.fillStyle = '#c6d2e8'; c.font = izF(400, 16);
    c.fillText(((M.title || 'Eski İskele') + '').slice(0, 30) + (f >= 1 ? '  ·  varıldı' : ''), IZ_SX + 48, y + 250); c.globalAlpha = 1;
  },
  mesaj(c, s, T, p, out){
    // her satır bir balon; sırayla gelen / giden, yeni balon geldikçe eskiler yukarı kayar
    const bs = [];
    s.lines.forEach((li, j) => {
      const lw = lineWords[li], on = lw[0].t - EARLY - .75; if (T < on) return;
      const me = s.ch ? j % 2 === 0 : j % 2 === 1; c.font = izF(400, 22);
      const sp = c.measureText(' ').width; let cx = 0, rows = 1; const ws = lw.map(w => { const t = w.raw || '', ww = c.measureText(t).width; if (cx > 0 && cx + ww > 330){ cx = 0; rows++; } const r = [cx, rows - 1, ww, t]; cx += ww + sp; return r; });
      let wid = 0; ws.forEach((r, k) => { const g0 = izSm((T - (lw[k].t - EARLY) + .245) / .535); wid = Math.max(wid, (r[0] + r[2]) * (r[1] ? 1 : g0) + (r[1] ? 0 : 0)); if (r[1]) wid = Math.max(wid, 330 * g0); });
      const dots = 1 - izSm((T - (lw[0].t - EARLY) + .32) / .32), w = 40 + Math.max(wid, 34 * dots), h = 54 + (rows - 1) * 28;
      bs.push({lw, ws, me, on, w, h, rows, dots, end: lw[lw.length - 1].t});
    });
    const Y0 = IZ_ST + 300, last = bs[bs.length - 1];
    bs.forEach((b, k) => {
      let off = 0; for (let m = k + 1; m < bs.length; m++) off += (bs[m].h + 16) * izSm((T - bs[m].on) / .6);
      const enter = izSm((T - b.on) / .62), spring = .029 * Math.sin(Math.PI * enter), yy = Y0 - b.h - off + 24 * (1 - enter) - spring * 86;
      const fade = clamp((yy - IZ_ST + 30) / 50, 0, 1); if (fade <= 0) return;
      let dis = 0; if (b === last && out > 0) dis = out;
      const x = b.me ? IZ_SX + IZ_SW - b.w - 4 : IZ_SX + 4;
      c.save(); c.globalAlpha = izSm(enter / .6) * fade;
      c.translate(x + (b.me ? b.w : 0), yy + b.h); c.scale(1 - .28 * (1 - enter) + spring, 1 - .38 * (1 - enter) + spring); c.translate(-(b.me ? b.w : 0), -b.h);
      if (dis > 0){ c.beginPath(); c.rect(-10, -10, (b.w + 40) * (1 - dis) - 13, b.h + 20); c.clip(); }
      c.fillStyle = b.me ? '#0a82fa' : '#36373e'; c.shadowColor = 'rgba(3,8,30,.19)'; c.shadowBlur = 28; c.shadowOffsetY = 8; izRR(c, 0, 0, b.w, b.h, 24); c.fill(); c.shadowBlur = 0; c.shadowOffsetY = 0;
      c.beginPath(); if (b.me){ c.moveTo(b.w - 14, b.h - 18); c.lineTo(b.w + 6, b.h - 1); c.lineTo(b.w - 22, b.h); } else { c.moveTo(14, b.h - 18); c.lineTo(-6, b.h - 1); c.lineTo(22, b.h); } c.fill();
      c.font = izF(400, 22); c.fillStyle = '#fff';
      b.ws.forEach((r, j) => { const age = T - (b.lw[j].t - EARLY); if (age <= 0) return; const a = izSm(age / .53); c.globalAlpha = c.globalAlpha; c.save(); c.globalAlpha *= a; c.fillText(r[3], 20 + r[0], 35 + r[1] * 28 + (1 - a) * 8); c.restore(); });
      if (b.dots > 0) for (let d = 0; d < 3; d++){ const pl = .5 + .5 * Math.sin((T - b.on) * 10 - d * 1.14); c.save(); c.globalAlpha *= (.48 + .52 * pl) * b.dots; c.fillStyle = '#e6e6ec'; c.beginPath(); c.arc(22 + d * 13, 27 - 4 * pl, 4 * b.dots, 0, 7); c.fill(); c.restore(); }
      c.restore();
      if (b === last && b.me && T > b.end + .8 && dis === 0){ c.globalAlpha = izSm((T - b.end - .8) / .4) * .8; c.fillStyle = '#aeb8c8'; c.font = izF(400, 15); c.textAlign = 'right'; c.fillText('Okundu', IZ_SX + IZ_SW - 8, IZ_ST + 322); c.textAlign = 'left'; c.globalAlpha = 1; }
      if (dis > 0) izDust(c, x, yy, b.w, b.h, dis, b.me);
    });
  },
  arama(c, s, T, p){
    const y = IZ_ST + 40, li = s.lines[izCurLine(s, T)], lw = lineWords[li], miss = T > s.tEnd - .4, gone = izSm((T - s.tEnd + .4) / .6);
    izCard(c, IZ_SX, y, IZ_SW, 186, 27, izGrad(c, IZ_SX, y, IZ_SX + IZ_SW, y + 186, [[0, '#22304af5'], [1, '#101427f5']]));
    const nm = ((M.artist || 'Deniz') + '').slice(0, 18), ax = IZ_SX + 50, ay = y + 50;
    c.fillStyle = izGrad(c, ax - 27, ay - 27, ax + 27, ay + 27, [[0, '#ccabff'], [1, '#785ce2']]); c.beginPath(); c.arc(ax, ay, 27, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.font = izF(500, 28); c.textAlign = 'center'; c.fillText(nm[0] ? nm[0].toLocaleUpperCase(UPL) : 'D', ax, ay + 10); c.textAlign = 'left';
    c.font = izF(630, 22); let nm2 = nm; while (nm2.length > 2 && c.measureText(nm2).width > 150) nm2 = nm2.slice(0, -1); c.fillText(nm2 + (nm2 !== nm ? '…' : ''), ax + 40, ay - 4);
    const ring = T - s.t0, st = miss ? 'Cevapsız arama' : ring < 2.4 ? 'Gelen arama' : 'Çalıyor • 00:' + String(Math.floor(ring - 2.4) % 60).padStart(2, '0');
    c.font = izF(400, 16); c.fillStyle = miss ? '#ff8790' : '#c6d2e8'; c.fillText(st, ax + 40, ay + 20);
    c.save(); c.globalAlpha = 1 - gone; const kx = IZ_SX + IZ_SW - 140 + Math.sin(T * 48) * 1.6;
    c.fillStyle = '#fa4754'; c.beginPath(); c.arc(kx + 27, ay, 27, 0, 7); c.fill(); c.save(); c.translate(kx + 27, ay); c.rotate(Math.PI * .75); izIcon(c, 'phone', -12, -12, 24, '#fff'); c.restore();
    const pr = T % 1; c.strokeStyle = 'rgba(51,255,136,' + ((1 - pr) * .37).toFixed(3) + ')'; c.lineWidth = pr * 13; c.beginPath(); c.arc(kx + 95, ay, 27 + pr * 6.5, 0, 7); c.stroke();
    c.fillStyle = '#24c86b'; c.beginPath(); c.arc(kx + 95, ay, 27, 0, 7); c.fill(); izIcon(c, 'phone', kx + 83, ay - 12, 24, '#fff'); c.restore();
    // ses dalgası: müzikle oynar, cevapsız kalınca kırmızı ve düz
    const lv = .55 + (L.low || 0) * .8 + (L.mid || 0) * .6;
    for (let i = 0; i < 59; i++){
      const amp = Math.abs(Math.sin(i * .69 + T * 5) * Math.sin(i * .22 - T * 2.7)) * Math.sin(i / 59 * Math.PI) * lv, h = 3 + 27 * Math.min(1, amp) * (1 - gone);
      c.globalAlpha = .39 + .61 * (.5 + .5 * Math.sin(i * .22 - 6 * T)); c.fillStyle = gone > .95 ? '#ff8594' : i % 2 ? '#95afff' : '#b08aff'; izRR(c, IZ_SX + 23 + i * 6, y + 114 - h / 2, 3, h, 1.5); c.fill();
    }
    c.globalAlpha = 1; izLyric(c, lw, T, IZ_SX + 23, y + 164, izF(500, 21), 352, 26, '#fff');
  },
  hava(c, s, T, p){
    const y = IZ_ST + 10, v = T - s.t0, li = s.lines[izCurLine(s, T)], lw = lineWords[li];
    izCard(c, IZ_SX, y, IZ_SW, 268, 27, izGrad(c, IZ_SX, y, IZ_SX + IZ_SW * .6, y + 268, [[0, '#537ead'], [.54, '#284165'], [1, '#14243e']]));
    c.save(); izRR(c, IZ_SX, y, IZ_SW, 268, 27); c.clip(); c.translate(IZ_SX, y);
    const shower = izSm((v - .76) / 2) * (1 - .75 * izSm((p - .8) / .2));
    const moon = c.createRadialGradient(307, 46, 0, 307, 46, 72); moon.addColorStop(0, '#fff8ceae'); moon.addColorStop(1, '#ffeac600');
    c.fillStyle = moon; c.beginPath(); c.arc(307, 46, 72, 0, 7); c.fill(); c.fillStyle = '#fff3d1'; c.beginPath(); c.arc(307, 46, 23, 0, 7); c.fill();
    for (let j = 0; j < 2; j++){
      const x = 242 + 31 * j + 17 * Math.sin(v * .92 + j), yy = 60 + j * 15;
      c.fillStyle = izGrad(c, 0, yy - 29, 0, yy + 20, [[0, j ? '#eff6ff' : '#b5c9df'], [1, j ? '#849bb8' : '#738aaa']]);
      c.beginPath(); c.moveTo(x - 40, yy + 16); c.bezierCurveTo(x - 68, yy + 12, x - 61, yy - 21, x - 36, yy - 16); c.bezierCurveTo(x - 29, yy - 52, x + 20, yy - 49, x + 24, yy - 18); c.bezierCurveTo(x + 62, yy - 24, x + 62, yy + 18, x + 37, yy + 16); c.fill();
    }
    c.strokeStyle = '#ccedff'; c.lineWidth = 1.4;
    for (let j = 0; j < 62; j++){ const yy = (j * 31 + v * (111 + j % 7 * 12)) % 56, x = 216 + j * 43 % 138 - yy * .32; c.globalAlpha = shower * Math.sin(Math.PI * yy / 56) * .75; c.beginPath(); c.moveTo(x, yy + 94); c.lineTo(x - 3, yy + 103); c.stroke(); }
    c.globalAlpha = 1; const r = izSm((v - .4) / 3.6);
    c.fillStyle = '#0c213d73'; izRR(c, 19, 151, 358, 54, 13); c.fill();
    for (let j = 0; j < 60; j++){ const h = 3 + izSm((r - j / 68) * 8) * (6 + 18 * Math.pow(Math.sin(j * .071), 2) + 6 * Math.sin(j * 2.7)); c.fillStyle = j < r * 60 ? '#88d4ff' : '#6e8bad'; c.fillRect(31 + j * 5.6, 186 - h, 3.6, h); }
    c.fillStyle = '#c9dcef'; c.font = izF(400, 10); ['Şimdi', '15 dk', '30 dk', '45 dk', '1 sa'].forEach((x, j) => c.fillText(x, 30 + 77 * j, 199));
    c.fillStyle = '#fff'; c.font = izF(600, 17); izIcon(c, 'pin', 22, 18, 20, '#fff'); c.fillText(((M.title || 'Sahil') + '').slice(0, 22), 48, 35);
    c.font = izF(300, 62); c.fillText(Math.round(17 - 5 * izSm((v - .7) / 4)) + '°', 22, 104);
    c.font = izF(400, 16); c.fillText(v < 1.4 ? 'Bulutlu' : p < .8 ? 'Sağanak yağış' : 'Hafif yağmur', 24, 130);
    c.restore(); izLyric(c, lw, T, IZ_SX + 23, y + 244, izF(500, 21), 352, 25, '#fff');
  },
  not(c, s, T, p){
    const y = IZ_ST, h = 296, fam = '"Caveat", "Segoe Print", cursive';
    izCard(c, IZ_SX, y, IZ_SW, h, 27, '#fff9ea'); c.save(); izRR(c, IZ_SX, y, IZ_SW, h, 27); c.clip();
    c.fillStyle = '#dad5c7'; for (let k = 1; k < 9; k++) c.fillRect(IZ_SX, y + 36 + 37 * k, IZ_SW, 1); c.restore();
    izIcon(c, 'note', IZ_SX + 24, y + 13, 18, '#ad7004'); c.fillStyle = '#ad7004'; c.font = izF(400, 17); c.fillText('Notlar', IZ_SX + 50, y + 28);
    c.textAlign = 'right'; c.fillText('Taslak', IZ_SX + IZ_SW - 24, y + 28); c.textAlign = 'left';
    c.fillStyle = '#25232b'; c.font = izF(630, 26); c.fillText('Sana yazamadıklarım', IZ_SX + 24, y + 66);
    let row = 0, caret = null; c.font = '600 30px ' + fam;
    s.lines.forEach((li, j) => {
      const lw = lineWords[li]; if (T < lw[0].t - EARLY - .1) return;
      let txt = ''; lw.forEach((w, k) => { const a = w.t - EARLY, b = Math.min(k + 1 < lw.length ? lw[k + 1].t - EARLY : a + .7, a + 1), raw = (w.raw || ''); const n = clamp(Math.floor((T - a) / Math.max(.05, b - a) * raw.length + 1), 0, raw.length); if (T >= a) txt += (k ? ' ' : '') + raw.slice(0, n); });
      // satır uzunsa ikiye böl
      const parts = []; let cur = ''; txt.split(' ').forEach(wd => { const t2 = cur ? cur + ' ' + wd : wd; if (c.measureText(t2).width > 345 && cur){ parts.push(cur); cur = wd; } else cur = t2; }); parts.push(cur);
      parts.forEach(pt => { const yy = y + 105 + 37 * row; c.fillStyle = '#25232b'; c.fillText(pt, IZ_SX + 24, yy); caret = [IZ_SX + 24 + c.measureText(pt).width + 3, yy]; row++; });
      // bazı satırlar sonraki satır gelince kırmızıyla karalanır
      const nx = s.lines[j + 1] != null ? lineWords[s.lines[j + 1]] : null;
      if (nx && hash01(li * 13 + 5) < .34){ const k = izSm((T - nx[0].t + EARLY + .5) / .64); if (k > 0){ const yy = y + 105 + 37 * (row - 1) - 9, w = c.measureText(parts[parts.length - 1]).width * k;
        c.strokeStyle = '#db4146'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(IZ_SX + 22, yy + 4); c.quadraticCurveTo(IZ_SX + 22 + w * .4, yy - 4, IZ_SX + 22 + w, yy); c.lineTo(IZ_SX + 24 + w * .1, yy + 7); c.lineTo(IZ_SX + 24 + w, yy + 5); c.stroke(); } }
    });
    if (row > 5){ /* çok satırda kâğıt taşmasın: üstten kayar gibi eski satırlar silik */ }
    if (caret && T < s.tEnd){ c.globalAlpha = .5 + .5 * Math.sin(T * 10); c.fillStyle = '#e69617'; c.fillRect(caret[0], caret[1] - 22, 2, 25); c.globalAlpha = 1; }
  },
  foto(c, s, T, p){
    const vis = [];
    s.lines.forEach((li, j) => { const lw = lineWords[li], on = lw[0].t - EARLY - .5; if (T >= on) vis.push([li, j, on, lw]); });
    vis.forEach(([li, j, on, lw], k) => {
      const depth = vis.length - 1 - k; if (depth > 2) return;
      const arrive = izSm((T - on) / .86), rot = [7, -8, 2, -5][j % 4] + (1 - arrive) * 10, back = izSm((T - (vis[k + 1] ? vis[k + 1][2] : 1e9)) / .8);
      c.save(); c.globalAlpha = arrive * (1 - .35 * depth);
      c.translate(IZ_SX + IZ_SW / 2 + j % 2 * 20 - 10 + 60 * (1 - arrive) - 70 * back - 20 * Math.max(0, depth - 1), IZ_ST + 300 - 40 * back); c.rotate((rot - 10 * back) * Math.PI / 180);
      c.shadowColor = 'rgba(17,7,34,.31)'; c.shadowBlur = 25; c.shadowOffsetY = 12; c.fillStyle = '#fffaf2'; izRR(c, -161, -290, 322, 286, 6); c.fill(); c.shadowBlur = 0; c.shadowOffsetY = 0;
      izStill(c, -151, -280, 302, 196, li % 3, clamp((T - on) / 6, 0, 1), T);
      c.textAlign = 'center'; c.font = 'italic 21px Georgia, "Gloock", serif'; c.fillStyle = '#2e2531';
      const txt = lw.filter(w => T >= w.t - EARLY).map(w => w.raw).join(' '); let t2 = txt; while (t2.length > 3 && c.measureText(t2).width > 300) t2 = t2.slice(0, -1);
      c.fillText(t2 + (t2 !== txt ? '…' : ''), 0, -40); c.textAlign = 'left'; c.restore();
    });
  },
  bildirim(c, s, T, p){
    const apps = [['chat', '#20bd71', 'Mesajlar'], ['time', '#ff8638', 'Anımsatıcılar'], ['pin', '#3578ff', 'Haritalar'], ['phone', '#24c86b', 'Telefon']];
    const vis = []; s.lines.forEach((li, j) => { const lw = lineWords[li], on = lw[0].t - EARLY - .6; if (T >= on) vis.push([li, j, on, lw]); });
    vis.forEach(([li, j, on, lw], k) => {
      const depth = vis.length - 1 - k, a = izSm((T - on) / .61); if (depth > 2) return;
      const shift = vis.slice(k + 1).reduce((acc, v) => acc + 96 * izSm((T - v[2]) / .84), 0), yy = IZ_ST + 4 + 96 * Math.min(2, vis.length - 1) - shift + (1 - a) * 18;
      const [ic, col, nm] = apps[(li + s.si) % apps.length];
      c.save(); c.globalAlpha = a * (depth === 2 ? .45 : 1); c.translate(IZ_SX + 134 * (1 - izSm((T - on) / .83)), yy);
      izCard(c, 0, 0, IZ_SW, 84, 27, izGrad(c, 0, 0, IZ_SW, 84, [[0, '#22304af5'], [1, '#101427f5']]));
      c.fillStyle = col; izRR(c, 17, 18, 48, 48, 15); c.fill(); izIcon(c, ic, 27.5, 28.5, 27, '#fff');
      c.fillStyle = '#fff'; c.font = izF(630, 19); c.fillText(nm, 80, 36); c.fillStyle = '#c6d2e8'; c.font = izF(400, 15); c.textAlign = 'right'; c.fillText('şimdi', IZ_SW - 18, 36); c.textAlign = 'left';
      c.font = izF(400, 19); const txt = izWordsText(lw);
      c.restore(); c.save(); c.translate(IZ_SX + 134 * (1 - izSm((T - on) / .83)), yy); c.globalAlpha = a; let lwc = lw;
      c.font = izF(400, 19); if (c.measureText(txt).width > 300){ let n = lw.length; while (n > 1 && c.measureText(lw.slice(0, n).map(w => w.raw).join(' ') + '…').width > 300) n--; lwc = lw.slice(0, n); }
      izLyric(c, lwc, T, 80, 62, izF(400, 19), 300, 22, '#fff', a * (depth === 2 ? .45 : 1)); c.restore();
    });
  },
  yol(c, s, T, p){
    const y = IZ_ST + 4, li = s.lines[izCurLine(s, T)], lw = lineWords[li], f = izSm((T - s.t0 - .3) / Math.max(3, s.tEnd - s.t0 - 1)), done = f >= .999;
    izCard(c, IZ_SX, y, IZ_SW, 290, 30, izGrad(c, IZ_SX, y, IZ_SX + IZ_SW, y + 290, [[0, '#22304af5'], [1, '#101427f5']]));
    c.save(); izRR(c, IZ_SX, y, IZ_SW, 290, 30); c.clip();
    c.fillStyle = '#087960'; c.fillRect(IZ_SX, y, IZ_SW, 76); izIcon(c, done ? 'check' : 'turn', IZ_SX + 20, y + 22, 30, '#fff', 2.4);
    izMap(c, IZ_SX, y + 76, IZ_SW, 158, s.si * 11 + 3, f, T, true, 1.25 - .2 * f); c.restore();
    izLyric(c, lw, T, IZ_SX + 64, y + 34, izF(630, 20), 316, 24, '#fff');
    const d = izMapData(s.si * 11 + 3); c.fillStyle = '#fff'; c.font = izF(630, 22); c.fillText(done ? 'Varıldı' : Math.ceil((1 - f) * Math.round(d.L / 5)) * 10 + ' m', IZ_SX + 22, y + 270);
    c.fillStyle = '#c6d2e8'; c.font = izF(400, 16); c.textAlign = 'right'; c.fillText(((M.title || 'Eski İskele') + '').slice(0, 24), IZ_SX + IZ_SW - 22, y + 270); c.textAlign = 'left';
  },
  pil(c, s, T, p){
    const y = IZ_ST + 40, v = T - s.t0, dur = Math.max(4, s.tEnd - s.t0), power = Math.max(1, Math.ceil(10 * (1 - clamp(v / dur, 0, 1)))), li = s.lines[izCurLine(s, T)], lw = lineWords[li];
    izCard(c, IZ_SX, y, IZ_SW, 170, 27, izGrad(c, IZ_SX, y, IZ_SX + IZ_SW, y + 170, [[0, '#22304af5'], [1, '#101427f5']]));
    c.strokeStyle = '#ffffff88'; c.lineWidth = 2; izRR(c, IZ_SX + 23, y + 22, 55, 27, 7); c.stroke(); c.fillStyle = '#ff4b57'; izRR(c, IZ_SX + 27, y + 26, 47 * power / 10, 19, 3); c.fill();
    c.fillStyle = '#fff'; c.font = izF(630, 22); c.fillText('%' + power, IZ_SX + 90, y + 43);
    const so = p < .7 ? 1 : p < .85 ? .55 + .45 * Math.sin(T * 18) : .15; c.globalAlpha = so; izIcon(c, 'wifi', IZ_SX + IZ_SW - 47, y + 23, 24, '#fff'); c.globalAlpha = 1;
    c.font = izF(630, 22); c.fillText(p < .8 ? 'Düşük pil' : 'Bağlantı kesildi', IZ_SX + 23, y + 92);
    izLyric(c, lw, T, IZ_SX + 23, y + 128, izF(400, 17), 352, 22, '#c6d2e8');
  }
};
// polaroid içi resim: deniz, gün batımı, yelkenli / fener / iskele bankı (İz • Hatıra'daki gibi)
function izStill(c, x, y, w, h, j, a, T){
  // resmin kendisi (gökyüzü, güneş, dalgalar, ışıltılar) yavaş değiştiği için 40 adımda önbelleğe alınır; kuşlar ve fener ışığı canlı
  IZ.still = IZ.still || [];
  let cv = IZ.still[j]; if (!cv){ cv = IZ.still[j] = document.createElement('canvas'); cv.width = 604; cv.height = 392; izStillDraw(cv.getContext('2d'), j, .4); }
  const z = 1.04 + .05 * a; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.drawImage(cv, x - w * (z - 1) * (.2 + .6 * a), y - h * (z - 1) * .5, w * z, h * z); c.restore();
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.scale(w / 604, h / 392);
  for (let k = 0; k < 4; k++){ const xx = 109 + k * 54 + a * 55, yy = 80 + Math.sin(k * 4) * 22, hh = Math.sin(k + T * 4) * 8; c.strokeStyle = '#151623'; c.lineWidth = 3; c.beginPath(); c.moveTo(xx - 13, yy - hh); c.quadraticCurveTo(xx - 4, yy - 4, xx, yy); c.quadraticCurveTo(xx + 5, yy - 4, xx + 13, yy - hh); c.stroke(); }
  if (j === 1){ c.fillStyle = '#fff2bd44'; c.beginPath(); c.moveTo(433, 123); c.lineTo(0, 87 + 65 * Math.sin(T * 1.7)); c.lineTo(0, 161 + 65 * Math.sin(T * 1.7)); c.fill(); }
  else if (j === 0){ c.fillStyle = '#111829'; c.save(); c.translate(76 + 150 * a, 313 + 2 * Math.sin(T * 3)); c.fill(IZ.boat || (IZ.boat = new Path2D('M0 0H124L108 17H15Z M58 -108H62V0H58Z M52 -96V-8H-2Z M69 -87V-8H113Z'))); c.restore(); }
  c.restore();
}
function izStillDraw(c, j, a){
  const x = 0, y = 0, w = 604, h = 392, T = 0;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.scale(w / 604, h / 392);
  const cols = [['#34465c', '#f7af89'], ['#39284c', '#d77475'], ['#1f262c', '#adb4c0']][j];
  c.fillStyle = izGrad(c, 0, 0, 0, 392, [[0, cols[0]], [.7, cols[1]], [1, cols[0]]]); c.fillRect(0, 0, 604, 392);
  c.fillStyle = '#fff2cf'; c.beginPath(); c.arc(425 - 118 * j + a * 21, 150 + j * 29, 48 + 19 * j, 0, 7); c.fill();
  for (let l = 0; l < 3; l++){ c.fillStyle = ['#18203266', '#182032aa', '#121a2b'][l]; c.beginPath(); c.moveTo(0, 392); for (let xx = 0; xx <= 606; xx += 6) c.lineTo(xx, 222 + l * 39 + 34 * Math.sin(xx * .011 + l + j * 2 + a * .3) + 12 * Math.sin(xx * .023 + j)); c.lineTo(606, 392); c.fill(); }
  if (j === 2){ c.fillStyle = '#101422'; c.fillRect(0, 320, 604, 72); for (let i = 0; i < 2; i++){ const xx = 286 + i * 36; c.fillRect(xx - 12, 266, 25, 62); c.beginPath(); c.arc(xx, 254, 12, 0, 7); c.fill(); } c.fillRect(237, 304, 133, 9); c.fillRect(237, 280, 133, 15); for (const xx of [247, 353]) c.fillRect(xx, 290, 6, 48); }
  else {
    c.fillStyle = j ? '#2a1d36' : '#122039'; c.fillRect(0, 264, 604, 130);
    for (let i = 0; i < 140; i++){ c.fillStyle = i % 4 ? '#ffffff26' : '#f9bd8b66'; c.fillRect((i * 111.1) % 604 + 7 * Math.sin(T + i), 269 + i * 17 % 125, 6 + i % 21, 1.6); }
    c.fillStyle = '#111829';
    if (j){ c.fill(new Path2D('M407 286L425 137H458L476 286Z M414 136H470V146H414Z M412 109L442 82 472 109Z M353 281L478 247 604 290V392H256Z')); c.fillStyle = '#fff1b4'; c.fillRect(425, 110, 33, 24); }
  }
  c.restore();
}
// balonun toz olup dağılması (soldan sağa silinirken kırıntılar yukarı sağa uçar)
function izDust(c, x, y, w, h, k, me){
  if (!IZ.dust) { IZ.dust = []; let s = 933; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 420; i++) IZ.dust.push([r(), r(), r(), r(), r()]); }
  const edge = (w + 40) * (1 - k) - 13;
  IZ.dust.forEach(([u, v, r, s2, q]) => {
    const px0 = u * w, age = (px0 - edge + 16 - 30 * r) / (w + 65) * 1.36; if (age < 0 || age > 1.16) return;
    const kk = age / 1.16, m = Math.pow(kk, 1.38), px = x + px0 + m * (26 + 154 * s2) + kk * 19 * Math.sin(12 * kk + 17 * q), py = y + v * h - m * (160 * r + 12) + kk * 46 * Math.sin(7 * q + kk * 4);
    c.globalAlpha = Math.pow(1 - kk, 1.3); c.fillStyle = q > .75 ? '#f6fbff' : q > .68 ? '#67c6ff' : me ? '#117aff' : '#55565e';
    const rad = (1 - kk) * 2.5; c.fillRect(px, py, rad * (1 + kk * s2 * 4), rad);
  });
  c.globalAlpha = 1;
}

function drawIz(T, P, VW, VH, li){
  const secs = izBuild(), now = nowS(), dt = clamp(now - (IZ.t || now), 0, .1); IZ.t = now;
  // arka plan: koyu; fotoğraf seçildiyse bulanık ve karartılmış hâli, yoksa yavaş kayan yumuşak ışıklar
  const im = filmImage(); g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  if (im){ g.imageSmoothingEnabled = true; g.drawImage(modBlur(im), -VW * .05, -VH * .05, VW * 1.1, VH * 1.1); g.fillStyle = 'rgba(12,13,17,.62)'; g.fillRect(0, 0, VW, VH); }
  else {
    // yumuşak ışıklar küçük bir tuvalde çizilip büyütülür (tam ekran degrade her karede pahalı)
    const ch = li >= 0 && isChorusLi(li) ? 1 : 0; IZ.ch = (IZ.ch || 0) + (ch - (IZ.ch || 0)) * (1 - Math.exp(-dt * 2));
    if (!IZ.bg){ IZ.bg = document.createElement('canvas'); IZ.bgc = IZ.bg.getContext('2d'); }
    const bw = 160, bh = Math.max(40, Math.round(160 * VH / VW)); if (IZ.bg.width !== bw || IZ.bg.height !== bh){ IZ.bg.width = bw; IZ.bg.height = bh; }
    const x = IZ.bgc; x.fillStyle = '#141519'; x.fillRect(0, 0, bw, bh);
    [[.25, .3, '#2b4bff'], [.78, .62, '#ff5a8a'], [.5, .9, '#14c38e']].forEach(([px, py, col], k) => {
      const cx = bw * (px + .06 * Math.sin(T * .11 + k * 2)), cy = bh * (py + .05 * Math.cos(T * .09 + k)), r = Math.max(bw, bh) * (.42 + .05 * k);
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, r); gr.addColorStop(0, col + (IZ.ch > .5 ? '30' : '1c')); gr.addColorStop(1, col + '00'); x.fillStyle = gr; x.fillRect(0, 0, bw, bh);
    });
    g.imageSmoothingEnabled = true; g.drawImage(IZ.bg, 0, 0, VW, VH);
  }
  g.restore();
  // düzlem: ekran dışı tuvale çizilir, sonra eğik (perspektif) yansıtılır
  // ekran dışı tuval ekrandaki boyutuna göre (gereğinden büyük olmasın); gelecek harita kartları önceden hazırlanır
  const R = clamp(Math.round(Math.min(VW / 575, VH / 640) * 1.15 * 4) / 4, 1, 2);
  if (!IZ.off || IZ.R !== R){ IZ.R = R; IZ.off = IZ.off || document.createElement('canvas'); IZ.off.width = IZ_PW * R; IZ.off.height = IZ_PH * R; IZ.oc = IZ.off.getContext('2d'); IZ.ck = -1; }
  for (const s of secs){ if (T > s.t0 - 8 && T < s.t0){ if (s.kind === 'konum') izMapLayer(izMapData(s.si * 7 + 1)); else if (s.kind === 'yol') izMapLayer(izMapData(s.si * 11 + 3)); break; } }
  const c = IZ.oc; c.setTransform(R, 0, 0, R, 0, 0); c.clearRect(0, 0, IZ_PW, IZ_PH); c.textBaseline = 'alphabetic';
  // hangi bölüm(ler) görünür
  const act = []; secs.forEach(s => { if (T >= s.t0 - .2 && T < s.tOut + .8) act.push(s); });
  const want = act.some(s => T >= s.t0 + .3 && T < s.tOut) ? 1 : 0; IZ.focus += (want - IZ.focus) * (1 - Math.exp(-dt * 2.2)); const focus = izSm(IZ.focus);
  // tarih ve saat (gerçek saat): söz varken bulanık ve soluk
  // tarih ve saat (gerçek saat): dakikada bir çizilip saklanır; söz varken bulanık kopyasına geçer ve solar
  const d = new Date(), mk = d.getHours() * 60 + d.getMinutes();
  if (IZ.ck !== mk){ IZ.ck = mk; const mkc = blur => { const cv = document.createElement('canvas'); cv.width = IZ_PW * R; cv.height = 130 * R; const x = cv.getContext('2d'); x.scale(R, R);
      if (blur && 'filter' in x) x.filter = 'blur(5px)';
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = izF(550, 18); x.fillText(d.toLocaleDateString('tr-TR', {weekday: 'long', day: 'numeric', month: 'long'}), IZ_PW / 2, 24);
      x.font = izF(700, 104); if ('letterSpacing' in x) x.letterSpacing = '-5px'; x.fillStyle = izGrad(x, 0, 30, 0, 120, [[0, '#fff'], [1, '#c4c9d4']]);
      x.fillText(d.toLocaleTimeString('tr-TR', {hour: '2-digit', minute: '2-digit'}), IZ_PW / 2, 116); return cv; };
    IZ.clk = [mkc(false), mkc(true)]; }
  c.save(); c.globalAlpha = (.92 - .6 * focus) * (1 - focus); c.drawImage(IZ.clk[0], 0, 0, IZ_PW, 130);
  c.globalAlpha = (.92 - .6 * focus) * focus; c.drawImage(IZ.clk[1], 0, 0, IZ_PW, 130);
  c.restore(); c.textAlign = 'left';
  // kartlar: giriş (aşağıdan, bulanıktan) ve çıkış (yukarı, bulanığa)
  act.forEach(s => {
    const a = izSm((T - s.t0) / .7), b = s.kind === 'mesaj' ? 0 : izSm((T - s.tOut) / .6), out = s.kind === 'mesaj' ? clamp((T - s.tOut + .9) / 1.3, 0, 1) : 0;
    if (a <= 0 || b >= 1 || (s.kind === 'mesaj' && T > s.tOut + .5)) return;
    c.save(); c.globalAlpha = a * (1 - b); c.translate(IZ_PW / 2, IZ_ST + 150); c.scale(1 - .09 * (1 - a) - .05 * b, 1 - .09 * (1 - a) - .05 * b); c.translate(-IZ_PW / 2, -(IZ_ST + 150) + (1 - a) * 40 - b * 50);
    const p = clamp((T - s.t0) / Math.max(1, s.tEnd - s.t0), 0, 1);
    try { IZ_DRAW[s.kind](c, s, T, p, out); } catch (e) { /* bir kart hata verirse ötekiler çizilmeye devam eder */ }
    if ('filter' in c) c.filter = 'none'; c.restore();
  });
  // kamera: yavaş salınım; sözde kartlara yaklaşır, nakaratta biraz daha hareketli, vuruşta hafif itme
  const beat = S.beatflash !== false ? (L.beat || 0) : 0, wave = Math.pow(Math.sin(Math.PI * T / 8), 2), chorus = li >= 0 && isChorusLi(li) ? 1 : 0;
  const roll = (-5.8 + 2.6 * Math.sin(T * .62) - 3 * focus) * Math.PI / 180, pitch = (15 + 5 * Math.sin(T * .97) + 3 * focus + 3 * chorus * Math.sin(T * .7)) * Math.PI / 180, yaw = (-10 + 6 * Math.sin(T * .48) - 4 * focus) * Math.PI / 180;
  const zz = .93 + .07 * wave + .12 * focus + .025 * beat, sc = Math.min(VW / 575, VH / 640) * zz, Dp = 1070;
  const cx = VW / 2 + (4 * Math.sin(T * .64)) * sc, cy = VH * .5 + (6 * Math.sin(.9 * T) - 34 * focus) * sc;
  const cr = Math.cos(roll), sr = Math.sin(roll), cp = Math.cos(pitch), sp = Math.sin(pitch), cyw = Math.cos(yaw), syw = Math.sin(yaw);
  const proj = (px, py) => {
    let x = px - IZ_PW / 2, y = py - IZ_PH / 2, z = 0;
    let x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;           // rotateY
    let y2 = y * cp - z1 * sp, z2 = y * sp + z1 * cp;              // rotateX
    let x3 = x1 * cr - y2 * sr, y3 = x1 * sr + y2 * cr;            // rotateZ
    const k = Dp / (Dp - z2); return [cx + x3 * k * sc, cy + y3 * k * sc];
  };
  // düzlemin eğimi: merkezdeki eğik (perspektif) yansımanın doğrusal karşılığıyla tek parça çizilir (dikiş olmasın)
  const C0 = proj(IZ_PW / 2, IZ_PH / 2), X1 = proj(IZ_PW / 2 + 50, IZ_PH / 2), Y1 = proj(IZ_PW / 2, IZ_PH / 2 + 50);
  const ma = (X1[0] - C0[0]) / 50, mb = (X1[1] - C0[1]) / 50, mc = (Y1[0] - C0[0]) / 50, md = (Y1[1] - C0[1]) / 50;
  g.save(); g.imageSmoothingEnabled = true;
  g.setTransform(ma, mb, mc, md, C0[0] - ma * IZ_PW / 2 - mc * IZ_PH / 2, C0[1] - mb * IZ_PW / 2 - md * IZ_PH / 2);
  g.drawImage(IZ.off, 0, 0, IZ_PW, IZ_PH);
  g.restore(); g.setTransform(1, 0, 0, 1, 0, 0);
  // son bölümün sonunda ekran kararır (telefon kapandı)
  const last = secs[secs.length - 1];
  if (last && last.kind === 'pil' && T > last.tEnd){ g.fillStyle = 'rgba(2,3,9,' + clamp((T - last.tEnd) / 1.6, 0, .92).toFixed(3) + ')'; g.fillRect(0, 0, VW, VH); }
}

// ===== src/16-tarz-kod.js =====
/* ---------- kod teması (2D, "Satır Arası") ----------
   Sözler bir kod editöründe yazılır: her söz satırı bir kod deyimi, bölümler (kıta / nakarat, en çok 4 satır) bloklarla
   sarılır. Dil şarkıya göre seçilir ya da ayardan: JavaScript, Python, SQL, terminal. Kelimeler söylendiği anda harf harf
   yazılır; uzun tutulan bazı kelimeler önce yanlış yazılıp silinir, otomatik tamamlama menüsünden doğrusu seçilir.
   Uzun müzik aralarında ilerleme çubuğu satırı dolar. Kamera eğik düzlemde aktif satırı ve imleci izler; uzak satırlar
   bulanık; cam yansıması süzülür; nakaratta gece moduna geçer. Beş renk paleti (Kutup, Orkide, Mercan, Lagün, Fosfor).
   Tema listesinde 10 ayrı tema (kod_commit … kod_gizli); ek ayar yok. */
const KOD = {key: '', rows: [], cache: new Map(), night: 0, t: 0, vec: null, cam: null, lang: 'js'};
window.__KOD = KOD;
const KOD_PAL = [   // ad, açık zemin, gece orta, gece kenar, vurgu, sıcak, nane
  ['Kutup', '#e8f4f8', '#0f2f59', '#040c18', '#17ccff', '#ff958e', '#91eccf'],
  ['Orkide', '#f7edf9', '#3c205b', '#110c20', '#db9fff', '#ffa6c6', '#7af8e5'],
  ['Mercan', '#fff2e6', '#54212e', '#190d18', '#ff8d78', '#ffcc85', '#efbfed'],
  ['Lagün', '#e1f7f4', '#064743', '#03151d', '#2be6c4', '#ffbb83', '#c1f89a'],
  ['Fosfor', '#f0f6e9', '#213a26', '#080f0e', '#b4f86c', '#ffab84', '#5dedc9']];
const KOD_STEP = 78, KOD_CW = 29, KOD_FONT = '"JetBrains Mono", Consolas, monospace';
const KOD_KW = /^(const|let|var|while|function|async|await|if|else|for|of|in|return|try|catch|do|new|true|false|null|break|continue|def|not|with|as|except|pass|True|False|None|import|from|range|print|val|fun|GET|HTTP|Host|Location|SELECT|FROM|WHERE|ORDER|BY|LIMIT|DELETE|INSERT|INTO|VALUES|UPDATE|SET|BEGIN|COMMIT|ROLLBACK|AND|OR|DESC|WITH|AS|git|commit|checkout|cd|cat|echo|grep|ssh|exit|done|ping|tail)$/;
const kodSlug = s => (s || 'sarki').toLocaleLowerCase(UPL).replace(/[^a-z0-9çğıöşü]+/g, '_').replace(/^_|_$/g, '').slice(0, 22) || 'sarki';
const kodClean = w => (w.raw || '').toLocaleLowerCase(UPL).replace(/[^a-z0-9çğıöşüâîû'_-]/gi, '').replace(/['-]/g, '_');
// deyim şablonları: {w: i} kelime, {s: '…'} sözdizimi; n kelime sayısı; null: bu sayıya uymaz
const kodChain = (a, n, sep) => { const o = []; for (let i = a; i < n; i++){ if (i > a) o.push({s: sep || '.'}); o.push({w: i}); } return o; };
const KOD_DIL = {
  js: {ext: '.js', ind: '    ', bind: '  ', cm: '// ',
    head: (sl, ti) => ['// ' + ti, 'async function ' + sl + '() {'], end: '}',
    dey: [n => [...kodChain(0, n), {s: '();'}],
      n => n < 2 ? null : [{s: 'const '}, {w: 0}, {s: ' = '}, {w: 1}, {s: '('}, ...kodChain(2, n, ', '), {s: ');'}],
      n => n < 2 ? null : [{s: 'let '}, {w: 0}, {s: ' = "'}, ...kodChain(1, n, ' '), {s: '";'}],
      n => n < 3 ? null : [{s: 'if ('}, {w: 0}, {s: ' && !'}, {w: 1}, {s: ') '}, ...kodChain(2, n), {s: '();'}],
      n => [{s: 'return '}, ...kodChain(0, n), {s: ';'}],
      n => n < 2 ? null : [{s: 'await '}, {w: 0}, {s: '('}, ...kodChain(1, n, ', '), {s: ');'}],
      n => n < 2 ? null : [{w: 0}, {s: ' += '}, ...kodChain(1, n, ' + '), {s: ';'}],
      n => n < 3 ? null : [{s: 'if ('}, {w: 0}, {s: ' === '}, {w: 1}, {s: ') break; // '}, ...kodChain(2, n, ' ')]],
    blok: {kita: [x => ['for (const ' + x + ' of geceler) {', '}'], x => ['while (!' + x + ') {', '}'], x => ['if (' + x + '.varMı()) {', '}'], x => ['try {', '} catch (' + x + ') {}']],
      nakarat: [() => ['while (true) {', '}'], () => ['for (let i = 0; i < 3; i++) {', '}'], x => ['do {', '} while (' + x + ');'], x => ['if (seviyorum) {', '} else { ' + x + '(); }']]}},
  py: {ext: '.py', ind: '    ', bind: '', cm: '# ',
    head: (sl, ti) => ['# ' + ti, 'def ' + sl + '():'], end: null,
    dey: [n => [...kodChain(0, n, '_'), {s: '()'}],
      n => n < 2 ? null : [{w: 0}, {s: ' = "'}, ...kodChain(1, n, ' '), {s: '"'}],
      n => n < 3 ? null : [{s: 'if '}, {w: 0}, {s: ' in '}, {w: 1}, {s: ': '}, ...kodChain(2, n, '_'), {s: '()'}],
      n => [{s: 'return '}, ...kodChain(0, n, '_')],
      n => n < 2 ? null : [{s: 'print("'}, ...kodChain(0, n, ' '), {s: '")'}],
      n => n < 2 ? null : [{w: 0}, {s: ' += '}, ...kodChain(1, n, ' + ')],
      n => n < 3 ? null : [{s: 'for '}, {w: 0}, {s: ' in '}, {w: 1}, {s: ': continue  # '}, ...kodChain(2, n, ' ')]],
    blok: {kita: [x => ['while not ' + x + ':', null], x => ['for ' + x + ' in geceler:', null], x => ['if ' + x + ':', null], x => ['try:', 'except ' + x + ': pass']],
      nakarat: [() => ['while True:', null], () => ['for _ in range(3):', null], x => ['with ' + x + ' as sen:', null], x => ['def ' + x + '():', null]]}},
  sql: {ext: '.sql', ind: '  ', bind: '', cm: '-- ',
    head: (sl, ti) => ['-- ' + ti, '-- ' + sl + '.sql'], end: null,
    dey: [n => [{s: 'SELECT '}, ...kodChain(0, n, ', ')],
      n => [{s: 'FROM '}, ...kodChain(0, n, '_')],
      n => n < 2 ? null : [{s: 'WHERE '}, {w: 0}, {s: " = '"}, ...kodChain(1, n, ' '), {s: "'"}],
      n => n < 3 ? null : [{s: 'UPDATE '}, {w: 0}, {s: ' SET '}, {w: 1}, {s: " = '"}, ...kodChain(2, n, ' '), {s: "';"}],
      n => n < 2 ? null : [{s: 'INSERT INTO '}, {w: 0}, {s: " VALUES ('"}, ...kodChain(1, n, "', '"), {s: "');"}],
      n => n < 2 ? null : [{s: 'DELETE FROM '}, {w: 0}, {s: ' WHERE '}, ...kodChain(1, n, ' AND '), {s: ';'}],
      n => [{s: 'ORDER BY '}, ...kodChain(0, n, ', '), {s: ' DESC LIMIT 1;'}]],
    blok: {kita: [() => ['BEGIN;', 'COMMIT;'], x => ['WITH ' + x + ' AS (', ');'], () => ['BEGIN;', 'COMMIT;'], x => ['-- ' + x, null]],
      nakarat: [() => ['BEGIN;', 'ROLLBACK;'], x => ['WITH ' + x + ' AS (', ');'], () => ['BEGIN;', 'ROLLBACK;'], () => ['BEGIN;', 'COMMIT;']]}},
  sh: {ext: '', ind: '  ', bind: '', cm: '# ',
    head: (sl, ti) => ['# ' + ti, '$ cd ~/' + sl], end: '$ exit',
    dey: [n => [{s: '$ echo "'}, ...kodChain(0, n, ' '), {s: '"'}],
      n => [{s: '> '}, ...kodChain(0, n, ' ')],
      n => [{s: '$ cat '}, ...kodChain(0, n, '_'), {s: '.txt'}],
      n => [{s: '$ git commit -m "'}, ...kodChain(0, n, ' '), {s: '"'}],
      n => n < 2 ? null : [{s: '$ grep -r "'}, {w: 0}, {s: '" '}, ...kodChain(1, n, '/'), {s: '/'}],
      n => [{s: '$ ping '}, ...kodChain(0, n, '.'), {s: '.local'}],
      n => [{s: '$ cd ~/'}, ...kodChain(0, n, '/')]],
    blok: {kita: [x => ['$ ssh ' + x + '@gece', '$ exit'], () => [null, null], x => ['$ cd ~/' + x, null], () => [null, null]],
      nakarat: [() => ['$ while true; do', '$ done'], () => ['$ for i in 1 2 3; do', '$ done'], x => ['$ tail -f ' + x + '.log', '^C'], () => ['$ while true; do', '$ done']]}}
};
// 10 konsept (Satır Arası hikâyeleri): her biri kendi diliyle yazar; sekmeler (kıta / nakarat / kıta), palet, ilerleme satırı adı
const kodHex = li => Math.floor(hash01(li * 7 + 1) * 0xfffffff).toString(16).padStart(7, '0');
const kodSaat = (li, k) => { const m = 13 + (li * 3 + (k || 0)) % 46; return '[00:' + String(m).padStart(2, '0') + ']'; };
const kodUp = (a, n) => ({up: [a, n]});
Object.assign(KOD_DIL, {
  commit: {ad: 'İlk Commit', tabs: ['git log', 'kalbim.js', 'git status'], pal: 0, bar: 'bellek', ind: '  ', bind: '', cm: '# ',
    head: () => ['kalbim  /  main', '$ git log --oneline'], end: '[main] 1 satır değişti.',
    dey: [(n, li) => [{s: kodHex(li) + '  '}, ...kodChain(0, n, ' ')],
      n => [{s: '$ git commit -m "'}, ...kodChain(0, n, ' '), {s: '"'}],
      n => [{s: '- '}, ...kodChain(0, n, ' ')],
      n => [{s: '+ '}, ...kodChain(0, n, ' ')],
      n => [{s: '$ git checkout '}, ...kodChain(0, n, '-')],
      n => [{s: 'error: '}, ...kodChain(0, n, ' ')]],
    blok: {kita: [() => ['$ git log --oneline', null], () => ['$ git status', null], x => ['$ git checkout ' + x, null], () => [null, null]],
      nakarat: [() => ['$ git diff kalbim.js', null], () => ['$ git merge sen', 'CONFLICT (içerik): kalbim.js'], () => ['$ git stash', null], () => ['$ git diff kalbim.js', null]]}},
  bellek: {ad: 'Bellek Sızıntısı', tabs: ['hafıza.js', 'heap.log', 'unut.js'], pal: 1, bar: 'doluluk', ind: '  ', bind: '', cm: '// ',
    head: () => ['let sen = "bir yaz akşamı";', 'const aklım = [];'], end: '> hâlâ sen.',
    dey: [n => [{s: 'aklım.push("'}, ...kodChain(0, n, ' '), {s: '");'}],
      (n, li) => [{s: kodSaat(li).slice(1, -1).replace('00', '03') + '  '}, ...kodChain(0, n, ' ')],
      n => n < 2 ? null : [{s: 'let '}, {w: 0}, {s: ' = "'}, ...kodChain(1, n, ' '), {s: '";'}],
      n => [{s: 'setInterval('}, ...kodChain(0, n, '_'), {s: ', 1000);'}],
      n => [{s: 'Error: '}, ...kodChain(0, n, ' ')],
      n => [{s: 'console.log('}, ...kodChain(0, n, ', '), {s: ');'}]],
    blok: {kita: [() => ['function hatırla() {', '}'], () => ['> belleği tara', null], x => ['while (' + x + ') {', '}'], () => [null, null]],
      nakarat: [() => ['while (seniÖzlüyorum) {', '}'], () => ['setInterval(() => {', '}, 1000);'], () => ['> belleği tara', null], () => ['while (seniÖzlüyorum) {', '}']]}},
  adres: {ad: 'Adres Yok', tabs: ['adres.http', 'rota.js', 'index.html'], pal: 2, bar: 'tarama', ind: '  ', bind: '', cm: '// ',
    head: () => ['GET /biz HTTP/1.1', 'Host: eskisokak.test'], end: '> 404 Not Found',
    dey: [n => [{s: 'GET /'}, ...kodChain(0, n, '/'), {s: ' HTTP/1.1'}],
      n => [{s: 'Location: /'}, ...kodChain(0, n, '/')],
      n => [{s: '<p>'}, ...kodChain(0, n, ' '), {s: '</p>'}],
      n => [{s: '<h1>'}, ...kodChain(0, n, ' '), {s: '</h1>'}],
      n => [{s: 'seniAra("'}, ...kodChain(0, n, ' '), {s: '");'}],
      n => [{s: '> 404 '}, ...kodChain(0, n, ' ')]],
    blok: {kita: [() => ['<main>', '</main>'], () => ['> 301 Moved Permanently', null], x => ['for (const ' + x + ' of yol) {', '}'], () => [null, null]],
      nakarat: [() => ['<main>', '</main>'], x => ['for (const ' + x + ' of yol) {', '}'], () => ['<section>', '</section>'], () => ['<main>', '</main>']]}},
  oturum: {ad: 'Son Oturum', tabs: ['terminal', 'mektup.txt', 'zsh'], pal: 4, bar: 'gün ışığı', ind: '', bind: '', cm: '# ',
    head: () => ['$ cd ~/gönderilmeyenler', '$ ls -a'], end: 'Oturum kapandı.',
    dey: [n => [...kodChain(0, n, ' ')], n => [...kodChain(0, n, ' ')],
      n => [{s: '$ cat '}, ...kodChain(0, n, '_'), {s: '.txt'}],
      n => [{s: '> '}, ...kodChain(0, n, ' ')],
      n => [{s: '$ echo "'}, ...kodChain(0, n, ' '), {s: '" >> mektup.txt'}]],
    blok: {kita: [() => ['$ cat son_mektup.txt', null], () => [null, null], () => ['$ nano mektup.txt', null], () => [null, null]],
      nakarat: [() => ['$ cat mektup.txt', null], () => [null, null], () => ['$ date +%H:%M', '> 07:42'], () => [null, null]]}},
  basasar: {ad: 'Başa Sar', tabs: ['gece.py', 'loop.py', 'sabah.py'], pal: 0, bar: 'geceler', ind: '    ', bind: '', cm: '# ',
    head: () => ['saat = "02:17"', 'while uyumadım:'], end: '> 06:01  günaydın.',
    dey: KOD_DIL.py.dey, blok: KOD_DIL.py.blok},
  sinyal: {ad: 'Sinyal Kaybı', tabs: ['network', 'socket.js', 'reconnect'], pal: 1, bar: 'paket kaybı', ind: '  ', bind: '', cm: '// ',
    head: () => ['$ ping sen.local', '> 12 ms   buradayım'], end: '> Bağlantı kesildi.',
    dey: [(n, li) => [{s: '> ' + (12 + Math.floor(hash01(li) * 900)) + ' ms   '}, ...kodChain(0, n, ' ')],
      n => [{s: '$ send "'}, ...kodChain(0, n, ' '), {s: '"'}],
      n => [{s: '$ ping '}, ...kodChain(0, n, '.'), {s: '.local'}],
      n => [...kodChain(0, n), {s: '();'}],
      n => [{s: '> '}, ...kodChain(0, n, ' '), {s: '  — zaman aşımı.'}]],
    blok: {kita: [x => ['socket.onmessage = (' + x + ') => {', '};'], () => ['$ listen', null], () => ['$ reconnect --last', null], () => [null, null]],
      nakarat: [() => ['socket.onclose = () => {', '};'], () => ['$ listen', '...'], () => ['socket.onclose = () => {', '};'], () => [null, null]]}},
  taslak: {ad: 'Taslak', tabs: ['Mesaj.kt', 'Preview.kt', 'Taslak.kt'], pal: 2, bar: 'bekleme', ind: '    ', bind: '', cm: '// ',
    head: () => ['val kişi = "Sen"', 'val cesaret = false'], end: '// 0 yeni mesaj',
    dey: [n => n < 2 ? null : [{s: 'val '}, {w: 0}, {s: ' = "'}, ...kodChain(1, n, ' '), {s: '"'}],
      n => [{s: 'Text("'}, ...kodChain(0, n, ' '), {s: '")'}],
      n => [{s: 'Button("'}, ...kodChain(0, n, ' '), {s: '")'}],
      n => n < 2 ? null : [{s: 'if ('}, {w: 0}, {s: ') '}, ...kodChain(1, n), {s: '()'}],
      n => [{s: '// '}, ...kodChain(0, n, ' ')]],
    blok: {kita: [x => ['fun ' + x + '() {', '}'], () => ['Column {', '}'], () => ['// Önizleme', null], () => ['Row {', '}']],
      nakarat: [() => ['fun mesaj() {', '}'], () => ['Column {', '}'], () => ['if (cesaret) {', '} else taslağaKaydet()'], () => ['fun mesaj() {', '}']]}},
  yeniden: {ad: 'Yeniden Başlat', tabs: ['system.log', 'recovery', 'boot.log'], pal: 3, bar: 'kurtarma', ind: '', bind: '', cm: '# ',
    head: () => ['[ OK ]  Kalp başlatıldı', '[ OK ]  Anılar yüklendi'], end: 'Ben.',
    dey: [n => [{s: '[ OK ]  '}, ...kodChain(0, n, ' ')],
      n => [{s: '[WARN]  '}, ...kodChain(0, n, ' ')],
      n => [{s: '> open '}, ...kodChain(0, n, '_'), {s: '.jpg'}],
      n => [{s: '[STOP]  '}, kodUp(0, n)],
      n => [{s: ':(  '}, ...kodChain(0, n, ' ')]],
    blok: {kita: [() => [null, null], () => ['> restore --keep memories', null], () => [null, null], () => ['> whoami', null]],
      nakarat: [() => [':(  Bir sorun oluştu.', null], () => [null, null], () => [':(  Bir sorun oluştu.', null], () => [null, null]]}},
  gizli: {ad: 'Gizli Oda', tabs: ['gece.net', 'şifre.txt', 'oda.log'], pal: 4, bar: 'çözümleme', ind: '', bind: '', cm: '// ',
    head: () => ['> kanal: gece yarısı', '> takma ad: kimse'], end: '// Ama okudum.',
    dey: [(n, li) => [{s: kodSaat(li) + '  '}, ...kodChain(0, n, ' ')], (n, li) => [{s: kodSaat(li, 1) + '  '}, ...kodChain(0, n, ' ')],
      n => [{s: '> '}, ...kodChain(0, n, ' ')],
      n => [{s: '> takma ad: '}, ...kodChain(0, n, '_')]],
    blok: {kita: [() => ['> yeni bir mesaj var.', null], () => [null, null], () => ['> çevrimiçi: 2 kişi', null], () => [null, null]],
      nakarat: [() => ['> oda: isimsiz', null], () => [null, null], () => ['> geçmiş temizlendi.', null], () => [null, null]]}}
});
KOD_DIL.sorgu = Object.assign({}, KOD_DIL.sql, {ad: 'Son Sorgu', tabs: ['kalp.sql', 'sonuc.sql', 'biz.sql'], pal: 3, bar: 'silinen'});
const KOD_KONSEPT = ['commit', 'bellek', 'adres', 'sorgu', 'oturum', 'basasar', 'sinyal', 'taslak', 'yeniden', 'gizli'];
const KOD_LANGS = KOD_KONSEPT;
function kodBuild(){
  // tek tema, 10 konsept: şarkıdaki her bölüm sıradaki konsepte geçer (başlangıç şarkıya göre)
  const k0 = Math.floor(hash01(strHash(M.key || M.title || '') + 7) * KOD_KONSEPT.length), lang = KOD_KONSEPT[k0];
  const key = (M.key || '') + ':' + lineWords.length + ':' + lang; if (KOD.key === key) return KOD.rows;
  KOD.key = key; KOD.lang = lang; KOD.cache.clear();
  let D = KOD_DIL[lang]; const sl = kodSlug(M.title), ti = ((M.artist || '') + ' – ' + (M.title || '')).slice(0, 40);
  const rows = [], allW = []; let curLang = lang;
  lineWords.forEach(lw => lw && lw.forEach(w => { const c = kodClean(w); if (c.length > 2) allW.push(c); }));
  // satır: [zaman, metin] parçalarından harf harf anahtarlar (zaman, o ana kadar görünen metin)
  const addRow = (items, li, tab, extra) => {
    const keys = []; let acc = '', tl = -1e9;
    for (const it of items){
      if (it.fix){ for (const k of it.fix){ tl = Math.max(tl, k[0]); keys.push([tl, k[1]]); } acc = it.fix[it.fix.length - 1][1]; continue; }
      const [a, b, raw] = it;
      for (let j = 0; j < raw.length; j++){
        const fr = (j + .42 + .19 * Math.sin(j * 4 + rows.length * 3)) / raw.length;
        tl = Math.max(tl, a + (b - a) * fr); acc += raw[j]; keys.push([tl, acc]);
      }
    }
    rows.push(Object.assign({keys, raw: acc, at: keys.length ? keys[0][0] : 0, li, tab, lang: curLang}, extra || {}));
  };
  const synthRow = (t, txt, li, tab, d) => addRow([[t, t + (d || 0), txt]], li, tab);
  let TB = D.tabs || [lang === 'sh' ? 'terminal' : sl + D.ext, lang === 'sh' ? 'zsh' : 'nakarat' + D.ext, lang === 'sh' ? 'terminal' : sl + D.ext], tab0 = TB[0], tabN = TB[1];
  const tabsOf = DD => DD.tabs || [sl + (DD.ext || ''), 'nakarat' + (DD.ext || ''), sl + (DD.ext || '')];
  const [h1, h2] = D.head(sl, ti);
  synthRow(0, h1, -1, tab0, 0); synthRow(0, h2, -1, tab0, 0);
  // deyim: sözdizimi parçaları kelimenin hemen önüne / arkasına; uzun tutulan bazı kelimeler önce yanlış yazılır, düzeltilir
  let typoLeft = false;   // her bölümde en az bir yazım hatası + otomatik tamamlama (uygun kelime varsa)
  const kodStmt = (lw, li, ind, tab, nextT) => {
    const ws = lw.map(kodClean), idx = ws.map((w, i) => w ? i : -1).filter(i => i >= 0); if (!idx.length) return;
    const n = idx.length, pick = Math.floor(hash01(li * 23 + 5) * D.dey.length);
    let tpl = null; for (let k = 0; k < D.dey.length && !tpl; k++) tpl = D.dey[(pick + k) % D.dey.length](n, li);
    // kelimenin süresi: sonraki kelimeye kadar; satırın son kelimesi sonraki satıra kadar uzayabilir (düzeltme oraya sığar)
    const tw = i => { const w = lw[idx[i]], nx = lw[idx[i] + 1]; return [w.t, nx ? Math.min(nx.t, w.t + 1.6) : Math.min(nextT != null ? nextT - .25 : w.t + .8, w.t + 2.6)]; };
    const items = [[tw(0)[0] - .2, tw(0)[0] - .19, ind]]; let last = tw(0)[0] - .18, pend = [], acc = ind, menu = null;
    const flush = a => { if (!pend.length) return; const d = Math.max(.02, (a - last) / (pend.length + 1)); pend.forEach((p, k) => { items.push([last + d * k, last + d * (k + .8), p.s]); acc += p.s; }); pend = []; };
    const tpl2 = []; for (const it of tpl){ if (it.up){ for (let i = it.up[0]; i < it.up[1]; i++){ if (i > it.up[0]) tpl2.push({s: '_'}); tpl2.push({w: i, U: 1}); } } else tpl2.push(it); }
    for (const it of tpl2){
      if (it.w === undefined){ pend.push(it); continue; }
      const [a, b] = tw(it.w), right = it.U ? ws[idx[it.w]].toLocaleUpperCase(UPL) : ws[idx[it.w]], d = b - a; flush(a);
      const wrong = allW.length ? allW[Math.floor(hash01(li * 41 + it.w) * allW.length)] : '';
      if (!menu && d >= .95 && right.length > 2 && wrong && wrong !== right && (typoLeft || hash01(li * 59 + it.w) < .3)){
        typoLeft = false;
        const fix = [], pre = acc;
        for (let j = 1; j <= wrong.length; j++) fix.push([a + d * .3 * j / wrong.length, pre + wrong.slice(0, j)]);
        for (let j = 1; j <= wrong.length; j++) fix.push([a + d * (.34 + .12 * j / wrong.length), pre + wrong.slice(0, wrong.length - j)]);
        fix.push([a + d * .78, pre + right[0]], [a + d * .86, pre + right]);
        items.push({fix}); menu = {start: a + d * .48, d: d * .3, items: [wrong, '…', right]};
      } else items.push([a, Math.max(a + .05, b - .08), right]);
      acc += right; last = b - .07;
    }
    pend.forEach((p, k) => { items.push([last + .02 * k, last + .02 * k + .05, p.s]); acc += p.s; });
    if (hash01(li * 17 + 3) < .16 && !/(\/\/|#|--) /.test(acc)) items.push([lw[lw.length - 1].t + .5, lw[lw.length - 1].t + .55, '  ' + D.cm + ['???', 'false', 'todo', 'yine', 'neden'][li % 5]]);
    addRow(items, li, tab, menu ? {menu} : null);
  };
  // bölümler: art arda nakarat / kıta satırları, en çok 4 satır; arada uzun müzik varsa ilerleme satırı
  const secs = []; let curS = null, prevEnd = 0;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return; const ch = isChorusLi(li);
    if (!curS || curS.ch !== ch || curS.lines.length >= 4 || lw[0].t - prevEnd > 6){ curS = {ch, lines: []}; secs.push(curS); }
    curS.lines.push(li); prevEnd = lw[lw.length - 1].t + .6;
  });
  let endT = 0;
  secs.forEach((sec, si) => {
    curLang = KOD_KONSEPT[(k0 + si) % KOD_KONSEPT.length]; D = KOD_DIL[curLang]; TB = tabsOf(D);
    const f = lineWords[sec.lines[0]], l = lineWords[sec.lines[sec.lines.length - 1]], tab = sec.ch ? TB[1] : si % 2 ? TB[2] : TB[0];
    if (f[0].t - endT > 6){ const a = endT + .8; rows.push({keys: [[a, '~' + (D.bar || (si ? 'müzik' : 'yükleniyor'))]], raw: '~', at: a, end: f[0].t - 1.2, li: sec.lines[0], tab, bar: 1, lang: curLang}); }
    const x = kodClean(f[f.length - 1]) || 'sen', bl = D.blok[sec.ch ? 'nakarat' : 'kita'][Math.floor(hash01(si * 31 + sec.lines[0]) * 4)](x);
    const t0 = f[0].t - .55;
    if (bl[0]) synthRow(t0, D.bind + bl[0], sec.lines[0], tab, .35);
    typoLeft = true;
    sec.lines.forEach((li, j) => { const nl = lineWords.slice(li + 1).find(x => x && x.length); kodStmt(lineWords[li], li, bl[0] ? D.ind : D.bind, tab, nl ? nl[0].t : null); });
    endT = l[l.length - 1].t + .6;
    if (bl[1]) synthRow(endT, D.bind + bl[1], sec.lines[sec.lines.length - 1], tab, .25);
  });
  if (D.end && secs.length) synthRow(endT + .8, D.end, -1, TB[0], .2);
  rows.sort((a, b) => a.at - b.at);
  KOD.rows = rows; return rows;
}
function kodSample(r, t, sm){ let s = '', w = 0, old = 0; for (const [at, v] of r.keys){ if (t >= at) s = v; w += (v.length - old) * sm((t - at + .05) / .31); old = v.length; } return [s, w * KOD_CW]; }
// sözdizimi rengi: 0 düz, 1 anahtar kelime, 2 çağrı/özellik, 3 metin/sayı/istem, 4 yorum
function kodColors(str){
  const out = []; let quote = '', comment = false;
  const lead = str.trimStart(), whole = /^(\/\/|#|--)/.test(lead), err = /^(error:|Error:|\^C|\[STOP\]|:\(|- |CONFLICT)/.test(lead), ok = /^(\+ |\[ OK \])/.test(lead), out1 = /^> /.test(lead);
  for (let j = 0; j < str.length; j++){
    const ch = str[j];
    if (!quote && !comment && (str.startsWith('//', j) || str.startsWith('-- ', j) || (ch === '#' && (j === 0 || str[j - 1] === ' ')))) comment = true;
    const prefix = (str.slice(0, j).match(/[\p{L}\d_]+$/u) || [''])[0], next = (str.slice(j).match(/^[\p{L}\d_]+/u) || [''])[0], word = prefix + next;
    let col = 0;
    if (comment || whole) col = 4;
    else if (quote || ch === '"' || ch === "'"){ col = 3; if (quote === ch) quote = ''; else if (!quote) quote = ch; }
    else if (err || out1) col = 3;
    else if (ok) col = 4;
    else if (/^[0-9a-f]{7}$/.test(word) && j < 7) col = 2;
    else if (next && KOD_KW.test(word)) col = 1;
    else if (ch === '$' || ch === '>' || /\d/.test(ch)) col = 3;
    else if (next && (str[j + next.length] === '(' || str[j + next.length] === '.' || str[j - prefix.length - 1] === '.')) col = 2;
    out.push(col);
  }
  return out;
}
// satır görüntüsü bir kez çizilip saklanır. Uzaktaki satırların bulanıklığı filtreyle değil, küçük çözünürlükte çizip
// büyütülerek verilir (telefonlarda filtre çok pahalıydı); renkler bölümün hedef paletinden (geçiş sırasında her karede yeniden çizilmesin)
function kodSprite(str, i, mode, blur, cols){
  const id = str + '¦' + i + '¦' + mode + '¦' + blur + '¦' + cols[1] + cols[3] + cols[4]; if (KOD.cache.has(id)) return KOD.cache.get(id);
  const k = blur ? 2 / (1 + blur * .55) : 2, cv2 = document.createElement('canvas'), d = cv2.getContext('2d');
  cv2.width = Math.ceil(k * (210 + str.length * 30)); cv2.height = Math.ceil(k * 100); d.scale(k, k); d.textBaseline = 'middle';
  d.font = '500 28px ' + KOD_FONT; d.fillStyle = cols[2]; d.fillText(String(i + 1).padStart(2, '0'), 23, 50);
  const cc = kodColors(str); let run = '', rc = -1, rx = 0;
  const flush = () => { if (!run) return; d.fillStyle = cols[rc]; d.font = (rc === 4 || rc === 2 ? 'italic ' : '') + (rc === 1 ? '700' : '500') + ' 48px ' + KOD_FONT;
    for (let j = 0; j < run.length; j++) d.fillText(run[j], 112 + KOD_CW * (rx + j), 50); run = ''; };
  for (let j = 0; j < str.length; j++){ if (cc[j] !== rc){ flush(); rc = cc[j]; rx = j; } run += str[j]; }
  flush(); cv2.kw = 210 + str.length * 30;
  if (KOD.cache.size > 140) KOD.cache.delete(KOD.cache.keys().next().value);
  KOD.cache.set(id, cv2); return cv2;
}
const kodRR = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
function drawKod(T, P, VW, VH, li){
  const T3 = window.THREE, rows = kodBuild(), sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, u) => a + (b - a) * u;
  const now = nowS(), dt = clamp(now - (KOD.t || now), 0, .1); KOD.t = now; KOD.song = T;
  // dikey ekranda (telefon) satırlar sığsın: biraz uzaklaş, kamera uzun satırda imleci yatayda izlesin
  const portrait = VW < VH * .8, scale = portrait ? VW / 1220 : Math.min(VW, VH) / 1000, W = VW / scale, H = VH / scale;
  // aktif satırın konsepti ve paleti (palet renkleri yumuşakça geçer)
  // satır durumu ve kamera hedefi
  const state = rows.map(r => r.bar ? ['', 0] : kodSample(r, T, sm));
  let row = 1, y = 1;
  const aim = i => rows[i].bar ? 304 : portrait ? Math.max(W * .3, state[i][1] - W * .14) : Math.max(142, Math.min(470, state[i][1] - 131));
  let center = aim(1);
  for (let i = 2; i < rows.length; i++){ const at = rows[i].at; if (T >= at) row = i; y += sm((T - at + .055) / .37); center = lerp(center, aim(i), sm((T - at + .055) / .43)); }
  const cur = rows[row], LG = (cur && cur.lang) || KOD.lang, DK = KOD_DIL[LG] || {}, tp = KOD_PAL[DK.pal != null ? DK.pal : 0];
  if (!KOD.pc) KOD.pc = tp.slice(); else for (let k = 1; k < 7; k++) KOD.pc[k] = mixHex(KOD.pc[k], tp[k], 1 - Math.exp(-dt * 2.5));
  const [, light, mid, edge, accent, warm, mint] = KOD.pc, motion = 1;
  const C = [['#1e3146', '#12449a', '#00729b', '#ac4426', '#276957', '#657892'], ['#e9f6ff', accent, '#98d6ff', warm, mint, '#adc8da']];
  const CS = [C[0], ['#e9f6ff', tp[4], '#98d6ff', tp[5], tp[6], '#adc8da']];   // satır görüntüleri için hedef palet
  const wantNight = (cur && cur.li >= 0 && isChorusLi(cur.li) ? 1 : 0);
  KOD.night += (wantNight - KOD.night) * (1 - Math.exp(-dt * 4)); const night = sm(KOD.night);
  const beat = S.beatflash !== false ? (L.beat || 0) : 0, menu = cur && cur.menu;
  const punch = menu ? sm((T - menu.start + .38) / .42) - sm((T - menu.start - menu.d + .2) / .41) : 0;
  const z = (1 + motion * (.097 * Math.sin(T * .92) + .04 * beat + .07 * punch));
  const shake = cur && /^(\[STOP\]|> 404|Error:|CONFLICT)/.test((state[row][0] || '').trim()) ? Math.sin(T * 47) * 6 : 0;
  center += shake;
  const focusY = y * KOD_STEP, tilt = motion * (.125 + .039 * Math.sin(T * .52)), pitch = motion * (.29 + .12 * Math.sin(T * .58));
  g.save(); g.setTransform(scale, 0, 0, scale, VW / 2, VH / 2);
  // zemin ve cam yansıması küçük bir tuvalde çizilip büyütülür (tam ekran degradeler telefonda pahalı)
  if (!KOD.bg){ KOD.bg = document.createElement('canvas'); KOD.bgc = KOD.bg.getContext('2d'); }
  const bw = 192, bh = Math.max(48, Math.round(192 * H / W)), q = bw / W; if (KOD.bg.width !== bw || KOD.bg.height !== bh){ KOD.bg.width = bw; KOD.bg.height = bh; }
  { const x = KOD.bgc; x.setTransform(q, 0, 0, q, bw / 2, bh / 2);
    const gr = x.createRadialGradient(0, 26, 0, 0, 0, Math.max(W, H) * .72);
    gr.addColorStop(0, mixHex(light, mid, night)); gr.addColorStop(.68, mixHex('#f3f6fa', edge, night)); gr.addColorStop(1, mixHex('#d6dfeb', '#030509', night));
    x.fillStyle = gr; x.fillRect(-W / 2, -H / 2, W, H);
    const dx = -1300 + (T * 47) % 2600, bm = x.createLinearGradient(dx - 230, -390, dx + 410, 440);   // cam yansıması: çapraz ışık bandı yavaşça geçer
    for (const [p, a] of [[0, 0], [.41, 0], [.57, .054], [.575, .014], [.82, 0], [1, 0]]) bm.addColorStop(p, 'rgba(204,235,255,' + a + ')');
    x.fillStyle = bm; x.fillRect(-W / 2, -H / 2, W, H); }
  g.imageSmoothingEnabled = true; g.drawImage(KOD.bg, -W / 2, -H / 2, W, H);
  if (!T3){ g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); return; }
  if (!KOD.cam){ KOD.cam = new T3.PerspectiveCamera(42, 1, 1, 10000); KOD.vec = new T3.Vector3(); }
  const cam = KOD.cam, vec = KOD.vec, dist = H * .5 / Math.tan(21 * Math.PI / 180) / z;
  cam.aspect = W / H; cam.updateProjectionMatrix(); cam.position.set(0, 0, dist); cam.updateMatrixWorld();
  const rot = new T3.Euler(-pitch, motion * (.105 + .046 * Math.cos(T * .33)), tilt, 'ZXY');
  const proj = (x, v) => { vec.set(x - center, focusY - v, 0).applyEuler(rot).project(cam); return [vec.x * W / 2, -vec.y * H / 2 + 57]; };
  const place = (x, v) => { const [a, b] = proj(x, v), [l, m] = proj(x + 580, v), [r, s] = proj(x, v + 100);
    g.setTransform(scale * (l - a) / 580, scale * (m - b) / 580, scale * (r - a) / 100, scale * (s - b) / 100, (a + W / 2) * scale, (b + H / 2) * scale); };
  const ink = k => mixHex(C[0][k], C[1][k], night);
  place(0, focusY); g.globalAlpha = .093; g.fillStyle = ink(1); g.fillRect(-4 * W, -38, 8 * W, 76); g.globalAlpha = 1;
  // sekme: bölümün dosyası
  const tab = (cur && cur.tab) || 'kod';
  place(0, -81); g.fillStyle = night > .5 ? accent + '22' : '#1d6cb617'; kodRR(-19, -25, tab.length * 17 + 45, 50, 8); g.fill();
  g.fillStyle = night > .5 ? accent : '#345f8c'; g.font = '500 27px ' + KOD_FONT; g.textBaseline = 'middle'; g.fillText(tab, 1, 0);
  for (let i = Math.max(0, Math.floor(y) - 9); i <= row; i++){
    const r = rows[i]; if (!r) continue;
    const dd = Math.abs(y - i), blur = dd < .71 ? 0 : dd < 1.67 ? 1.45 : dd < 2.63 ? 3 : dd < 4 ? 4.5 : 6, vis = Math.max(.13, 1 - dd * .17);
    place(0, i * KOD_STEP); g.globalAlpha = vis;
    if (r.bar){   // ilerleme satırı: müzik arası boyunca dolar
      const f = clamp((T - r.at) / Math.max(1, r.end - r.at), 0, 1);
      g.fillStyle = ink(2); g.font = '500 30px ' + KOD_FONT; g.fillText(r.keys[0][1].slice(1), 0, 0);
      for (let j = 0; j < 20; j++){ g.fillStyle = j / 20 < f ? (j > 15 ? ink(3) : ink(1)) : ink(5) + '48'; g.fillRect(189 + j * 17, -16, 11, 32); }
      g.fillStyle = f > .94 ? ink(3) : ink(0); g.fillText('%' + Math.round(f * 100), 556, 0); continue;
    }
    if (r.lang === 'commit') kodGit(r, i, rows, ink, sm, T);
    const str = state[i][0]; if (!str) continue;
    for (const mode of [0, 1]){
      const op = mode ? night : 1 - night; if (op < .003) continue;
      const sp = kodSprite(str, i, mode, blur, CS[mode]); g.globalAlpha = vis * op; g.drawImage(sp, -112, -50, sp.kw, 100);
    }
  }
  g.globalAlpha = 1;
  // imleç
  if (cur && !cur.bar){
    place(0, focusY); const x = state[row][0].length * KOD_CW;
    g.globalAlpha = .81 + .18 * Math.cos(13 * T); g.fillStyle = night > .5 ? accent : '#00baff'; const cc = g.fillStyle; g.globalAlpha *= .25; g.fillRect(x - 3, -34, 17.6, 68); g.globalAlpha = .81 + .18 * Math.cos(13 * T); g.fillStyle = cc;   // ışıma: gölge bulanıklığı yerine (telefonda pahalı)
    g.fillRect(x + 3, -28, 5.6, 56); g.globalAlpha = 1;
  }
  // konsepte özel canlı çizim
  if (cur && !cur.bar){ place(0, focusY + 109); kodWidget(LG, T, cur, state[row][0], night, ink, accent, edge, sm); }
  // otomatik tamamlama menüsü (yanlış kelime düzeltilirken)
  if (menu && T >= menu.start && T < menu.start + menu.d){
    const f = (T - menu.start) / menu.d, op = sm(f * 6) * (1 - sm((f - .9) * 10)), sel = Math.min(2, Math.floor(f * 4));
    place(center - 165, focusY + 56 + 15 * (1 - op));
    g.globalAlpha = op * .22; g.fillStyle = '#001c48'; kodRR(4, 12, 490, 192, 15); g.fill(); g.globalAlpha = op; g.fillStyle = night > .5 ? edge : '#fbfdff';   // gölge: bulanıklık yerine kaydırılmış koyu katman
    kodRR(0, 0, 490, 192, 13); g.fill();
    g.fillStyle = night > .5 ? accent : '#1472c9'; kodRR(8, 7 + sel * 59, 474, 59, 9); g.fill();
    g.font = '500 30px ' + KOD_FONT; menu.items.forEach((v, j) => { g.fillStyle = sel === j ? (night > .5 ? edge : '#fff') : ink(0); g.fillText(v, 29, 37 + j * 59); });
    g.globalAlpha = 1;
  }
  kodBSOD(T, rows, row, state, VW, VH);
  g.restore(); g.setTransform(1, 0, 0, 1, 0, 0);
}

/* ---------- konseptlere özel canlı çizimler (yazı satırının altında, eğik düzlemde) ----------
   commit: git ağacı (her satırın solunda düğüm, nakaratta dal ayrılıp birleşir) · bellek: dolan bellek çubuğu, dolunca kırmızı
   hata ve sarsıntı · adres: rota noktaları ve kaybolan hedef (×) · sorgu: sonuç tablosu (kayıt durumu değişir) · oturum: saat ve
   gün ışığı · basasar: sonsuzluk döngüsü · sinyal: sesle oynayan sinyal dalgası, satır sonunda kopar · taslak: mesaj kartı (söz
   kutuya yazılır, gönderilmez) · yeniden: başlatma yüzdesi, nakarat girişinde mavi ekran · gizli: sohbet balonları ve yazıyor… */
function kodWidget(lang, T, cur, str, night, ink, accent, edge, sm){
  if (!cur || cur.li < 0) return;
  const lw = lineWords[cur.li]; if (!lw) return;
  const t0 = lw[0].t - EARLY, t1 = lw[lw.length - 1].t + .6, u = T - t0, a = sm(u / .45) * (1 - sm((T - t1 - .4) / .5));
  if (a <= .01) return;
  const fill = (x, y, w, h, r, col) => { g.fillStyle = col; kodRR(x, y, w, h, r); g.fill(); };
  const msg = (s, x, y, size, col) => { g.font = '500 ' + size + 'px ' + KOD_FONT; g.fillStyle = col; g.fillText(s, x, y); };
  const card = night > .5 ? edge + 'cf' : '#ffffffce', tint = ink(1) + '26', prog = clamp((T - t0) / Math.max(.5, t1 - t0), 0, 1);
  const said = lw.filter(w => T >= w.t - EARLY).map(w => (w.raw || '').toLocaleLowerCase(UPL)).join(' ');
  g.globalAlpha = a * .94;
  if (lang === 'bellek'){
    const n = Math.min(24, Math.round(prog * 24) + cur.li % 6), full = n >= 22;
    msg('heap', 0, 0, 26, ink(5));
    for (let k = 0; k < 24; k++) fill(80 + k * 21 + (full ? Math.sin(T * 40 + k) * 2 : 0), -14, 15, 28, 3, k < n ? (k > 18 ? ink(3) : ink(1)) : ink(5) + '40');
    msg(full ? 'Error: Yer kalmadı.' : Math.round(n / 24 * 512) + ' MB', 80, 46, 24, full ? ink(3) : ink(0));
  } else if (lang === 'adres'){
    for (let k = 0; k < 32; k++){ const h = k / 31; fill(560 * h, 30 + 37 * Math.sin(8 * h + T), 8, 8, 4, h < prog ? ink(1) : tint); }
    msg('×', 569, 36 + 37 * Math.sin(8 + T) + Math.sin(T * 30) * (prog > .9 ? 3 : 0), 56, ink(3));
  } else if (lang === 'sorgu'){
    fill(0, -29, 595, 135, 9, card); msg('id   kayıt            durum', 19, 5, 26, ink(5)); fill(14, 34, 561, 2, 1, tint);
    const st = prog < .45 ? 'kayıtlı' : prog < .8 ? 'siliniyor' : 'korundu', last = said.split(' ').pop() || '';
    msg(String(cur.li + 1).padStart(2, '0') + '   ' + last.slice(0, 15).padEnd(17, ' ') + st, 19, 69, 26, prog < .8 ? ink(1) : ink(4));
  } else if (lang === 'oturum'){
    const mm = (17 + cur.li * 3) % 60, hh = 3 + Math.floor((17 + cur.li * 3) / 60);
    msg('> son düzenleme: ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), 0, 10, 26, ink(5));
    fill(0, 34, 420, 6, 3, tint); fill(0, 34, 420 * prog, 6, 3, ink(3));
  } else if (lang === 'basasar'){
    g.lineWidth = 8;
    for (let l = 0; l < 2; l++){ g.beginPath(); g.strokeStyle = l ? ink(1) : tint;
      for (let k = 0; k <= 120; k++){ const th = 2 * Math.PI * (k / 120 + T * .42); g.lineTo(260 + 170 * Math.cos(th), 51 + 85 * Math.sin(2 * th)); if (l && k === 24) break; }
      g.stroke(); }
  } else if (lang === 'sinyal'){
    const lose = sm((prog - .75) / .25), lv = .6 + L.low * .9 + L.mid * .5;
    for (let l = 0; l < 60; l++){ const amp = (1 - lose) * lv * Math.abs(Math.sin(l * .36 - T * 5) * Math.cos(l * .82 + T * 2)), h = 4 + amp * 106; fill(l * 10, 46 - h / 2, 6, h, 3, l < 60 - 60 * lose ? ink(1) : ink(3)); }
  } else if (lang === 'taslak'){
    fill(-14, -30, 622, 181, 26, card); fill(9, -5, 55, 55, 28, tint); msg('S', 27, 24, 30, ink(1));
    msg('Sen', 82, 24, 28, ink(0)); msg('00:0' + (cur.li % 10), 465, 22, 24, ink(5)); fill(17, 68, 554, 62, 25, tint);
    const tx = said ? said.slice(-26) : 'Mesaj yaz…'; msg(tx, 44, 99, 29, said ? ink(0) : ink(5)); msg(prog > .92 ? '✕' : '↑', 504, 99, 38, prog > .92 ? ink(3) : ink(1));
  } else if (lang === 'yeniden'){
    msg(':( ' + Math.round(100 * sm(prog * 1.05)) + '%', 0, 38, 69, ink(1));
  } else if (lang === 'gizli'){
    const words = said.split(' ').filter(Boolean), me = cur.li % 2 === 1;
    if (words.length){ const tx = words.join(' ').slice(-30), w = Math.min(560, tx.length * 17 + 50), x = me ? 590 - w : 0;
      fill(x, -26, w, 58, 22, me ? ink(1) + '55' : card); msg(tx, x + 24, 4, 28, ink(0)); }
    if (prog < .97){ const x = me ? 0 : 520; fill(x, 46, 80, 38, 19, tint); for (let k = 0; k < 3; k++){ g.globalAlpha = a * (.35 + .6 * Math.max(0, Math.sin(T * 7 - k * .9))); fill(x + 16 + k * 19, 59, 11, 11, 6, ink(5)); } }
  }
  g.globalAlpha = 1;
}
// git ağacı: satırların solunda çizgi ve düğümler (nakarat satırları ayrı dalda)
function kodGit(r, i, rows, ink, sm, T){
  if (r.li < 0 && i < 2) return;
  const ch = r.li >= 0 && isChorusLi(r.li), nx = rows[i + 1], nch = nx && nx.li >= 0 && isChorusLi(nx.li), x = ch ? -20 : -50;
  g.strokeStyle = ink(2); g.lineWidth = 3; g.beginPath(); g.moveTo(x, -40); g.lineTo(nx ? (nch ? -20 : -50) : x, 40); g.stroke();
  if (ch){ g.strokeStyle = ink(2) + '66'; g.beginPath(); g.moveTo(-50, -40); g.lineTo(-50, 40); g.stroke(); }
  const pop = sm((T - r.at) / .3);
  g.fillStyle = ch ? ink(3) : ink(1); g.beginPath(); g.arc(x, 0, 10 * (.6 + .4 * pop), 0, 7); g.fill();
}
// mavi ekran (yeniden konsepti): "Bir sorun oluştu" anında gelir, bölüm bitene kadar kalır; sözler onarım adımları
// gibi yazılır (✓ biten satırlar, › yazılan satır), yüzde dolar, sonunda "yeniden başlatılıyor" ile normale döner
function kodBSOD(T, rows, row, state, VW, VH){
  if (!rows[row] || rows[row].lang !== 'yeniden') return;
  let s0 = row, s1 = row; while (s0 > 0 && rows[s0 - 1].lang === 'yeniden') s0--; while (s1 < rows.length - 1 && rows[s1 + 1].lang === 'yeniden') s1++;
  let tr = -1; for (let i = s0; i <= s1; i++){ const r = rows[i]; if (r.bar) continue; if (/^:\(/.test(r.raw || '') || (r.li >= 0 && isChorusLi(r.li))){ tr = i; break; } }
  if (tr < 0) tr = Math.min(s1, s0 + 2);
  const t0 = rows[tr].at - .25, tE = rows[s1 + 1] ? rows[s1 + 1].at : rows[s1].at + 5;
  if (T < t0 || T > tE + .7) return;
  const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, a = sm((T - t0) / .12) * (1 - sm((T - tE + .1) / .7));
  const m = Math.min(VW, VH), x0 = VW * (VW > VH ? .12 : .09), wMax = VW - 2 * x0, pr = clamp((T - t0) / Math.max(1, tE - .9 - t0), 0, 1), fin = T > tE - .9;
  g.setTransform(1, 0, 0, 1, 0, 0); if ('filter' in g) g.filter = 'none'; g.shadowBlur = 0; g.globalAlpha = a; g.fillStyle = '#0b5cd5'; g.fillRect(0, 0, VW, VH);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  const F = k => '500 ' + Math.round(m * k) + 'px ' + KOD_FONT, fit = (t, w) => { while (t.length > 1 && g.measureText(t).width > w) t = t.slice(1); return t; };
  let y = VH * .2; g.font = F(.14); g.fillText(fin ? ':)' : ':(', x0, y);
  y += m * .08; g.font = F(.034); g.fillText(fin ? 'Sorun giderildi. Yeniden başlatılıyor…' : 'Bir sorun oluştu. Sorun gideriliyor…', x0, y);
  y += m * .055; g.globalAlpha = a * .25; g.fillRect(x0, y, wMax, m * .012); g.globalAlpha = a; g.fillRect(x0, y, wMax * (fin ? 1 : pr), m * .012);
  g.font = F(.026); g.fillText(Math.round((fin ? 1 : pr) * 100) + '% tamamlandı', x0, y + m * .05);
  const ls = []; for (let i = tr; i <= s1 && i <= row; i++){ if (rows[i].bar || !state[i]) continue; const now = i === row && !fin, t = ((now ? state[i][0] : rows[i].raw) || '').replace(/^\s*(\[[^\]]*\]|:\(|>|#)\s*/, '').trim(); if (t) ls.push([t, now]); }
  y += m * .14; const lh = m * .058; g.font = F(.036);
  ls.slice(-5).forEach(([t, now], j, arr) => {
    g.globalAlpha = a * (now ? 1 : .45 + .4 * (j + 1) / arr.length);
    const pre = now ? '› ' : '✓ ', tx = pre + fit(t, wMax - g.measureText(pre).width);
    g.fillText(tx, x0, y + j * lh);
    if (now && Math.cos(T * 13) > 0) g.fillRect(x0 + g.measureText(tx).width + m * .008, y + j * lh - m * .03, m * .012, m * .036);
  });
  g.globalAlpha = a * .6; g.font = F(.02); g.fillText('DURDURMA KODU: KALP_YENIDEN_BASLAT', x0, VH - VH * .08);
  g.globalAlpha = 1;
}

// ===== src/16-tarz-teeth.js =====
/* ---------- Teeth teması (16-tarz-teeth.js) ----------
   "Teeth" kinetik klibinin dili, herhangi bir şarkıya uyarlanmış hâli: krem ve koyu bordo zemin vuruşlarla yer değiştirir,
   üstte kâğıt greni. Her satırın sahnesi şarkının yapısından seçilir:
     satır   kıta satırı: eğik kalın yazı, söylenen kelime parlak ve zıplar, ötekiler soluk
     tek     hızlı / kısa satırlar: her kelime tek başına ekranı doldurur, zemin her kelimede döner ("kalp/aşk/heart/love"
             kelimelerinin arkasında kalp)
     sıvı    uzun tutulan son kelime: parlak bordo-krem degrade, serifli büyük yazı, çizilen kıvrım ve yıldızlar,
             satır satır dalgalanarak erir
     blok    nakarat satırı: BÜYÜK HARF iki satır, kelimeler aşağıdan yükselir
     roman   nakaratta tekrarlanan kelimeler: serifli satırlar alt alta
     final   nakaratın son satırı: her kelime dev, dikey uzamış pembe harfler, üstüne el yazısıyla silinerek yazılır;
             bölüm biterken yıldız patlamaları ve kalp
   Bölüm geçişleri beyaz yıldız patlamasıyla, şarkının ilk satırı büyüyen kalple açılır. */
const TEETH = {key: '', plan: [], layer: null, lc: null, grain: null, gp: null};
const TT_RED = '#680627', TT_DEEP = '#420015', TT_WHITE = '#ffefd5', TT_PINK = '#f49991';
const TT_F = {sans: '800 {s}px "Montserrat", "Arial Black", sans-serif', roman: '800 {s}px "Bodoni Moda", "Bodoni MT", Georgia, serif',
  tall: '400 {s}px "Anton", Impact, sans-serif', pen: '400 {s}px "Great Vibes", "Segoe Script", cursive'};
const ttFont = (k, s) => TT_F[k].replace('{s}', Math.max(1, s).toFixed(1));
const ttEase = x => 1 - Math.pow(1 - clamp(x, 0, 1), 4), ttSm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const TT_HEART = /^(kalp\w*|kalb\w*|yürek\w*|aşk\w*|sev\w*|heart\w*|love\w*)$/i;

// satır planı: şarkının bölümlerine bakarak her satıra bir sahne
function ttPlan(){
  const key = (M.key || '') + ':' + lineWords.length; if (TEETH.key === key) return TEETH.plan;
  TEETH.key = key; const plan = [];
  let prevCh = null, secIdx = -1;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length){ plan[li] = null; return; }
    const ch = isChorusLi(li), nx = lineWords.slice(li + 1).find(x => x && x.length), nxLi = nx ? lineWords.indexOf(nx) : -1;
    const gap = nx ? nx[0].t - lw[lw.length - 1].t : 3, newSec = ch !== prevCh || (li > 0 && lineWords[li - 1] && lineWords[li - 1].length && lw[0].t - lineWords[li - 1][lineWords[li - 1].length - 1].t > 5);
    if (newSec) secIdx++; prevCh = ch;
    const lastOfChorus = ch && (nxLi < 0 || !isChorusLi(nxLi)), n = lw.length, dur = lw[n - 1].t - lw[0].t, avg = n > 1 ? dur / (n - 1) : 1;
    const words = lw.map(w => (w.raw || '').toLocaleLowerCase(UPL).replace(/[^\p{L}\p{N}]/gu, ''));
    const rep = words.some((w, i) => w && words.indexOf(w) !== i);
    let mode;
    if (ch) mode = lastOfChorus ? 'final' : rep ? 'roman' : 'blok';
    else mode = (n <= 4 || avg < .3) ? 'tek' : 'satir';
    // kıtada uzun tutulan son kelime sıvıya döner (satırın sonundan sonraki boşlukta)
    const liquid = !ch && gap > 1.1 && (words[n - 1] || '').length >= 2 ? {t0: lw[n - 1].t + .25, t1: Math.min(lw[n - 1].t + .25 + 1.6, nx ? nx[0].t - EARLY - .1 : lw[n - 1].t + 2)} : null;
    plan[li] = {mode, liquid, newSec, sec: secIdx, first: plan.filter(Boolean).length === 0, end: nx ? nx[0].t - EARLY : lw[n - 1].t + 2.5};
  });
  TEETH.plan = plan; return plan;
}
function ttBg(VW, VH, dark){
  const a = g.createRadialGradient(VW * .49, VH * .48, 0, VW / 2, VH / 2, Math.hypot(VW, VH) * .54);
  a.addColorStop(0, dark ? '#820d30' : '#fff4dc'); a.addColorStop(1, dark ? '#410019' : '#ebcea9'); g.fillStyle = a; g.fillRect(0, 0, VW, VH);
}
function ttWord(c, s, font, x, y, color, outline, sx, sy){
  c.save(); c.translate(x, y); c.scale(sx || 1, sy || 1); c.font = font; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
  const m = c.measureText(s), b = ((m.actualBoundingBoxAscent || 0) - (m.actualBoundingBoxDescent || 0)) / 2;
  if (outline){ c.strokeStyle = color; c.lineWidth = outline; c.lineJoin = 'round'; c.strokeText(s, 0, b); } else { c.fillStyle = color; c.fillText(s, 0, b); }
  c.restore();
}
function ttHeart(c, x, y, z, color){
  if (!TEETH.hp) TEETH.hp = new Path2D('M0 0.46 C-.09 .37 -.5 .084 -.5 -.16 C-.5 -.455 -.17 -.56 0 -.32 C.17 -.56 .5 -.455 .5 -.16 C.5 .084 .09 .37 0 .46Z');
  c.save(); c.translate(x, y); c.scale(z, z); c.fillStyle = color; c.fill(TEETH.hp); c.restore();
}
function ttStar(c, x, y, r, col, n){
  n = n || 4; c.save(); c.translate(x, y); c.beginPath();
  for (let i = 0; i < n * 2; i++){ const a = i * Math.PI / n - Math.PI / 2, b = r * (i % 2 ? (n === 4 ? .21 : .49) : 1); c.lineTo(Math.cos(a) * b, Math.sin(a) * b); }
  c.closePath(); c.fillStyle = col; c.fill(); c.restore();
}
// kelimeler yan yana; söylenen parlak (mode 0: eğik, ötekiler soluk) ya da aşağıdan yükselir (mode 1)
function ttLine(c, ws, times, size, y, fk, mode, T, color, maxW){
  c.font = ttFont(fk, size); let widths = ws.map(w => c.measureText(w).width), gap = size * .26, tot = widths.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
  if (maxW && tot > maxW){ const k = maxW / tot; size *= k; c.font = ttFont(fk, size); widths = ws.map(w => c.measureText(w).width); gap = size * .26; tot = maxW; }
  let x = -tot / 2;
  ws.forEach((s, i) => {
    const q = T - times[i], e = ttEase(q / .18), w = widths[i], hi = q >= 0 && T < (times[i + 1] || 1e9);
    c.save(); c.translate(x + w / 2, y); if (mode === 0) c.transform(1, 0, -.21, 1, 0, 0);
    c.globalAlpha *= mode === 0 ? (q < 0 ? .22 : hi ? 1 : .49) : e;
    const k = 1 + .13 * Math.sin(Math.PI * clamp(q / .26, 0, 1));
    ttWord(c, s, ttFont(fk, size), 0, (1 - e) * size * (mode ? .65 : 0) - size * .09 * (hi ? 1 : 0), color, 0, k, k);
    c.restore(); x += w + gap;
  });
}
// satırı ekrana sığacak iki parçaya böler (dar ekranda)
function ttSplit(ws){ if (ws.length < 3) return [ws]; const h = Math.ceil(ws.length / 2); return [ws.slice(0, h), ws.slice(h)]; }
function ttLiquid(T, VW, VH, M, str, t0, t1){
  if (!TEETH.layer){ TEETH.layer = document.createElement('canvas'); TEETH.lc = TEETH.layer.getContext('2d'); }
  if (TEETH.layer.width !== VW || TEETH.layer.height !== VH){ TEETH.layer.width = VW; TEETH.layer.height = VH; }
  const c = TEETH.lc, q = T - t0, u = q / Math.max(.3, t1 - t0), e = ttEase(q / .19), f = ttSm((u - .52) / .48);
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, VW, VH); c.save(); c.translate(VW / 2, VH / 2);
  const sc = M / 1000 * (.7 + e * .27 + u * .12); c.scale(sc, sc);
  const metal = c.createLinearGradient(-290, -70, 290, 90);
  ['#470118', '#901833', '#4a0113', '#410012', '#f59988', '#fff3ce', '#8c2335', '#410015', '#750023'].forEach((v, i) => metal.addColorStop(i / 8, v));
  let size = str.length <= 3 ? 242 : 171; c.font = ttFont('roman', size); const wd = c.measureText(str).width; if (wd > 860) size *= 860 / wd;
  ttWord(c, str, ttFont('roman', size), 0, 0, TT_DEEP, 2); ttWord(c, str, ttFont('roman', size), 0, 0, metal);
  if (!TEETH.sw) TEETH.sw = new Path2D('M-440 365 C-282 316 -365 50 -287 112 S-248 280 -155 180 C-65 79 72 33 115 119 C162 201 13 148 50 -6 S183 -109 77 -156 C-59 -216 93 -96 260 -146 Q475 -210 420 -96');
  for (const [col, w] of [[TT_DEEP, 12], [metal, 8], [TT_WHITE, 1.8]]){ c.lineWidth = w; c.strokeStyle = col; c.setLineDash([2000 * ttEase(u * 1.85), 2500]); c.stroke(TEETH.sw); }
  c.setLineDash([]); ttStar(c, 310, -96, 44 * e, TT_RED); ttStar(c, -318, 62, 26 * e, TT_RED);
  c.restore();
  // satır satır dalgalanarak erime (3 piksellik şeritler)
  for (let i = 0; i < VH; i += 3){ const v = (i - VH * .5) / M, dx = M * ((.006 + f * .05) * Math.sin(v * 29 - u * 7) + f * .028 * Math.sin(v * 48 + u * 6) + .04 * (1 - e) * Math.cos(v * 16)); g.drawImage(TEETH.layer, 0, i, VW, 3, dx, i, VW, 3); }
}
function drawTeeth(T, P, VW, VH, li){
  const plan = ttPlan(), M = Math.min(VW, VH * 1.65), wide = VW >= VH;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  // aktif satır: söylenen ya da sıvı anındaki
  let L0 = -1; for (let k = 0; k < lineWords.length; k++){ const lw = lineWords[k]; if (lw && lw.length && T >= lw[0].t - EARLY - .05) L0 = k; }
  const pl = L0 >= 0 ? plan[L0] : null, lw = L0 >= 0 ? lineWords[L0] : null;
  const times = lw ? lw.map(w => w.t - EARLY) : [], raw = lw ? lw.map(w => (w.raw || '').trim()).filter(Boolean) : [];
  let dark = false;
  const words = lw ? lw.map(w => (w.raw || '').trim()) : [];
  if (!pl){
    // söz başlamadan: büyüyen kalp nabız gibi atar
    ttBg(VW, VH, false); g.translate(VW / 2, VH / 2); ttHeart(g, 0, 0, M * .45 * (1 + .12 * Math.sin(15 * T) * (L.beat || .3)), TT_RED);
  } else if (pl.liquid && T >= pl.liquid.t0 && T < pl.liquid.t1){
    ttBg(VW, VH, false); ttLiquid(T, VW, VH, M, (words[words.length - 1] || '').toLocaleUpperCase(UPL), pl.liquid.t0, pl.liquid.t1);
  } else if (pl.mode === 'tek'){
    let j = 0; times.forEach((t0, k) => { if (T >= t0) j = k; });
    const s = words[j] || '', u = (T - times[j]) / Math.max(.15, (times[j + 1] || pl.end) - times[j]), k = .77 + .22 * ttEase(u * 4) + .065 * u, size = M * (.118 + (j % 7) * .009);
    dark = (L0 + j) % 2 === 0; ttBg(VW, VH, dark); g.translate(VW / 2, VH / 2); g.scale(k, k);
    const clean = s.toLocaleLowerCase(UPL).replace(/[^\p{L}]/gu, '');
    if (TT_HEART.test(clean)) ttHeart(g, 0, 0, M * .48, '#ecaa98');
    g.font = ttFont('sans', size); const wd = g.measureText(s).width, fit = Math.min(1, VW * .86 / k / Math.max(1, wd));
    ttWord(g, s.toLocaleLowerCase(UPL), ttFont('sans', size * fit), 0, (1 - ttEase(u * 4)) * M * .05, dark ? TT_WHITE : TT_RED, dark ? M * .004 : 0);
  } else if (pl.mode === 'satir'){
    dark = L0 % 2 === 0; ttBg(VW, VH, dark); g.translate(VW / 2, VH / 2);
    const k = .86 + .12 * ttEase((T - times[0]) / .35) + .03 * clamp(T - times[0], 0, 4); g.scale(k, k); g.globalAlpha = ttEase((T - times[0] + .1) / .16);
    const col = dark ? TT_WHITE : TT_RED, low = words.map(w => w.toLocaleLowerCase(UPL));
    if (wide) ttLine(g, low, times, M * .052 * 1.4, 0, 'sans', 0, T, col, VW * .86 / k);
    else { const [a, b] = ttSplit(low); ttLine(g, a, times.slice(0, a.length), M * .112, b ? -M * .075 : 0, 'sans', 0, T, col, VW * .9 / k); if (b) ttLine(g, b, times.slice(a.length), M * .094, M * .075, 'sans', 0, T, col, VW * .9 / k); }
  } else if (pl.mode === 'blok'){
    dark = true; ttBg(VW, VH, true); g.translate(VW / 2, VH / 2); const k = .85 + (T - times[0]) * .074; g.scale(k, k);
    const up = words.map(w => w.toLocaleUpperCase(UPL)), [a, b] = ttSplit(up);
    ttLine(g, a, times.slice(0, a.length), M * .084, b ? -M * .058 : 0, 'sans', 1, T, TT_WHITE, VW * .88 / k);
    if (b) ttLine(g, b, times.slice(a.length), M * .077, M * .058, 'sans', 1, T, TT_WHITE, VW * .88 / k);
  } else if (pl.mode === 'roman'){
    dark = true; ttBg(VW, VH, true); g.translate(VW / 2, VH / 2);
    const h = Math.min(.149 * M, .255 * VH), z = .98 + .03 * (T - times[0]); g.scale(z, z);
    // kelimeler üç satıra: tekrarlanan kelime kendi satırına iner
    const low = words.map(w => w.toLocaleLowerCase(UPL)), rows = [[]]; low.forEach((w, i) => { if (i && low.slice(0, i).includes(w) && rows.length < 3) rows.push([]); rows[rows.length - 1].push(i); });
    const y0 = -(rows.length - 1) * h * 1.08 / 2;
    rows.forEach((r, ri) => ttLine(g, r.map(i => low[i]), r.map(i => times[i]), h, y0 + ri * h * 1.08, 'roman', 1, T, TT_WHITE, VW * .9 / z));
  } else {   // final: her kelime dev
    let j = 0; times.forEach((t0, k) => { if (T >= t0) j = k; });
    const s = words[j] || '', u = T - times[j], k = ttEase(u / .19); dark = j % 3 === 1; ttBg(VW, VH, dark); g.translate(VW / 2, VH / 2);
    g.globalAlpha = .62; g.font = ttFont('tall', 200); const tw = g.measureText(s.toLocaleUpperCase(UPL)).width, sx = Math.min(M * (VW < VH ? .00225 : .00128), VW * .92 / Math.max(1, tw));
    ttWord(g, s.toLocaleUpperCase(UPL), ttFont('tall', 200), 0, 0, dark ? TT_PINK : TT_RED, 0, sx, Math.min(VH, VW * 1.55) * (.0045 + .001 * k + .00045 * Math.min(u, 2)));
    g.globalAlpha = 1; g.save(); g.rotate(-.15); g.beginPath(); g.rect(-M * .46, -VH / 2, M * .92 * ttEase(u / .42), VH); g.clip();
    g.font = ttFont('pen', M * (VW < VH ? .36 : .235)); const pw = g.measureText(s.toLocaleLowerCase(UPL)).width, pf = Math.min(1, VW * .9 / Math.max(1, pw));
    ttWord(g, s.toLocaleLowerCase(UPL), ttFont('pen', M * (VW < VH ? .36 : .235) * pf), 0, 0, dark ? TT_WHITE : TT_DEEP); g.restore();
    // bölüm biterken yıldız patlamaları ve kalp
    const e0 = pl.end - .55; if (T > e0){ const mx = Math.max(VW, VH); ttStar(g, 0, 0, mx * 1.85 * ttSm((T - e0) / .34), TT_RED, 5); if (T > e0 + .24) ttStar(g, 0, 0, mx * 2 * ttSm((T - e0 - .24) / .2), TT_WHITE, 5); if (T > e0 + .32) ttHeart(g, 0, 0, M * .45 * ttEase((T - e0 - .32) / .12), TT_RED); }
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  // bölüm geçişi: yeni bölümün ilk satırından hemen önce beyaz yıldız patlaması; şarkının ilk satırı kalple açılır
  const nxt = lineWords.findIndex((x, k) => k > L0 && x && x.length), np = nxt >= 0 ? plan[nxt] : null;
  if (np && np.newSec && pl && pl.mode !== 'final'){ const ts = lineWords[nxt][0].t - EARLY - .25; if (T > ts){ g.translate(VW / 2, VH / 2); ttStar(g, 0, 0, Math.max(VW, VH) * 2 * ttSm((T - ts) / .21), TT_WHITE, 5); g.setTransform(1, 0, 0, 1, 0, 0); } }
  if (pl && pl.first && T - times[0] < .9){ const q = T - times[0] + .2; g.translate(VW / 2, VH / 2); g.globalAlpha = 1 - ttSm((q - .5) / .4); ttHeart(g, 0, 0, M * .45 + Math.max(VW, VH) * 2.25 * ttSm(q / .7), TT_RED); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; }
  // kâğıt greni
  if (!TEETH.grain){ TEETH.grain = document.createElement('canvas'); TEETH.grain.width = TEETH.grain.height = 320; const x = TEETH.grain.getContext('2d'), d = x.createImageData(320, 320);
    for (let i = 0; i < d.data.length; i += 4){ const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 19; } x.putImageData(d, 0, 0); TEETH.gp = g.createPattern(TEETH.grain, 'repeat'); }
  const gs = Math.max(1, Math.min(VW, VH) / 900); g.translate((T * 1103 | 0) % 320 - 320, (T * 728 | 0) % 320 - 320); g.scale(gs, gs); g.fillStyle = TEETH.gp; g.fillRect(0, 0, VW / gs + 320, VH / gs + 320);
  g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
}

// ===== src/16-tarzlar.js =====
/* ---------- fotoğraflı tarzlar (film temasının kardeşleri) ----------
   Bu temalarda yazıyı motorun kelime çizimi değil, buradaki çizerler çizer (kelime zamanları lineWords'ten okunur).
   polaroid: her satır yeni bir polaroid olarak masaya düşer; fotoğrafın başka bir yeri, köşede tarih damgası, alt boşlukta el yazısıyla söz
   gazete:   kâğıt üstünde fotokopi fotoğraf; sözler dergiden kesilmiş harflerle (her harf ayrı kâğıt parçası) tek tek yapıştırılır
   altyazi:  sinema bantları (2.39:1), her satır yeni bir çekim (fotoğrafın başka yeri, yavaş kamera), altta sade altyazı */
const MOD = {gz: null, gzSrc: null, bl: null, blSrc: null, tiles: {}, sizeKey: ''};
const modEase = q => 1 - Math.pow(1 - q, 3), modBack = q => { const c = 1.6; return 1 + (c + 1) * Math.pow(q - 1, 3) + c * Math.pow(q - 1, 2); };
const modH = (li, k) => hash01(li * 37 + k * 101 + 11);
function modCrop(c, im, x, y, w, h, z, fx, fy){   // fotoğrafı (x,y,w,h) kutusuna kaplayarak, z yakınlık ve (fx,fy) odakla çizer
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
  let sy0 = 0, sh0 = ih; if (iw / ih > 1.6){ sh0 = ih * .75; sy0 = ih * .125; }   // YouTube kapak bantları
  const k = Math.max(w / iw, h / sh0) * z, sw = w / k, sh = h / k;
  const sx = clamp(fx * iw - sw / 2, 0, Math.max(0, iw - sw)), sy = sy0 + clamp(fy * sh0 - sh / 2, 0, Math.max(0, sh0 - sh));
  c.drawImage(im, sx, sy, Math.min(sw, iw), Math.min(sh, sh0), x, y, w, h);
}
function modBlur(im){   // fotoğrafın çok küçültülmüş (dolayısıyla bulanık) kopyası
  if (MOD.blSrc !== im){ MOD.blSrc = im; const c = document.createElement('canvas'); c.width = 40; c.height = 40; modCrop(c.getContext('2d'), im, 0, 0, 40, 40, 1, .5, .5); MOD.bl = c; }
  return MOD.bl;
}
function modLine(li){ const lw = lineWords[li]; return lw && lw.length ? lw : null; }
function modWordOn(w, T){ return T >= w.t - EARLY; }
function drawModBg(T, P, VW, VH, li){
  const im = filmImage();
  if (TH.mod === 'polaroid') drawPolaroid(T, P, VW, VH, li, im);
  else if (TH.mod === 'gazete') drawGazete(T, P, VW, VH, li, im);
  else if (TH.mod === 'kod') drawKod(T, P, VW, VH, li);   // 16-tarz-kod.js
  else if (TH.mod === 'iz') drawIz(T, P, VW, VH, li);     // 16-tarz-iz.js
  else if (TH.mod === 'teeth') drawTeeth(T, P, VW, VH, li);   // 16-tarz-teeth.js
  else if (TH.mod === 'blok') drawBlok(T, P, VW, VH, li);   // 16-tarz-blok.js
  else if (['dracula', 'yildiz', 'prizma'].includes(TH.mod)) drawHece(T, P, VW, VH, li);   // 16-tarz-hece.js
  else drawAltyazi(T, P, VW, VH, li, im);
}

/* --- polaroid --- */
function drawPolaroid(T, P, VW, VH, li, im){
  // masa: fotoğrafın bulanık hâli, koyu ve sıcak
  if (im){ g.save(); g.imageSmoothingEnabled = true; g.drawImage(modBlur(im), -VW * .05, -VH * .05, VW * 1.1, VH * 1.1); g.restore();
    g.globalAlpha = .55; g.fillStyle = P.bg; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; }
  else { const r = g.createRadialGradient(VW / 2, VH * .45, 0, VW / 2, VH * .45, Math.max(VW, VH) * .8); r.addColorStop(0, '#4a3a30'); r.addColorStop(1, P.bg); g.fillStyle = r; g.fillRect(0, 0, VW, VH); }
  const cw = Math.min(VW * .82, VH * .58), chh = cw * 1.21, m = cw * .065, ph = cw - 2 * m;
  const from = Math.max(0, li - 2);
  for (let k = from; k <= li; k++){
    const lw = modLine(k); if (!lw) continue;
    const t0 = lw[0].t - EARLY - .15, q = clamp((T - t0) / .9, 0, 1); if (q <= 0) continue;
    const e = modEase(q), side = modH(k, 1) < .5 ? -1 : 1, depth = li - k;
    const rot = (modH(k, 2) - .5) * .17, dx = (modH(k, 3) - .5) * cw * .14, dy = (modH(k, 4) - .5) * cw * .08;
    const x = VW / 2 + dx + side * (1 - e) * VW * .9, y = VH * .46 + dy + (1 - e) * VH * .15, r = rot + side * (1 - e) * .6, s = 1 + (1 - e) * .08;
    g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s);
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = cw * .06; g.shadowOffsetY = cw * .02;
    g.fillStyle = '#f4f1ea'; g.fillRect(-cw / 2, -chh / 2, cw, chh);
    g.shadowColor = 'transparent';
    // fotoğraf: her polaroidde başka bir yer
    const px = -cw / 2 + m, py = -chh / 2 + m;
    if (im){ modCrop(g, im, px, py, ph, ph, 1.25 + modH(k, 5) * .9, .25 + modH(k, 6) * .5, .2 + modH(k, 7) * .5);
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = .18; g.fillStyle = '#e0a060'; g.fillRect(px, py, ph, ph); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    else { g.fillStyle = '#2a2420'; g.fillRect(px, py, ph, ph); }
    // tarih damgası
    const d = new Date(), ds = "'" + String(d.getFullYear()).slice(2) + ' ' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + String(d.getDate()).padStart(2, '0');
    g.font = '700 ' + (ph * .055).toFixed(1) + 'px "Courier New", monospace'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(255,120,40,.8)'; g.shadowBlur = ph * .02; g.fillStyle = '#ff9a4a'; g.fillText(ds, px + ph * .95, py + ph * .94); g.shadowColor = 'transparent';
    // bant
    g.save(); g.translate((modH(k, 8) - .5) * cw * .3, -chh / 2); g.rotate((modH(k, 9) - .5) * .3); g.globalAlpha = .62; g.fillStyle = '#e8dcc0'; g.fillRect(-cw * .16, -cw * .045, cw * .32, cw * .09); g.restore();
    // el yazısı: kelimeler yazıldıkça kalemle çıkar
    polaroidText(lw, T, -cw / 2 + m, py + ph + m * .4, ph, chh / 2 - (py + ph) - m * .6, k === li ? 1 : .85);
    if (depth > 0){ g.globalAlpha = Math.min(.5, depth * .2); g.fillStyle = '#000'; g.fillRect(-cw / 2, -chh / 2, cw, chh); g.globalAlpha = 1; }
    g.restore();
  }
}
function polaroidText(lw, T, x, y, w, h, al){
  const sp = .28, fam = '"Caveat", "Segoe Print", cursive';
  let fs = h * .48, rows;
  for (let it = 0; it < 8; it++){   // en çok 2 satıra sığacak boy
    g.font = '600 ' + fs.toFixed(1) + 'px ' + fam; rows = [[]]; let cw = 0;
    for (const wd of lw){ const ww = g.measureText(wd.raw).width, add = (rows[rows.length - 1].length ? fs * sp : 0) + ww;
      if (cw + add > w && rows[rows.length - 1].length){ rows.push([]); cw = 0; } cw += (rows[rows.length - 1].length ? fs * sp : 0) + ww; rows[rows.length - 1].push([wd, ww]); }
    if (rows.length <= 2 && rows.length * fs * 1.02 <= h) break; fs *= .88;
  }
  g.fillStyle = '#26252e'; g.textAlign = 'left'; g.textBaseline = 'middle';
  const lh = fs * 1.0, y0 = y + h / 2 - (rows.length - 1) * lh / 2;
  rows.forEach((row, ri) => {
    const tw = row.reduce((s, [, ww], i) => s + ww + (i ? fs * sp : 0), 0); let cx = x + (w - tw) / 2;
    row.forEach(([wd, ww]) => {
      const q = clamp((T - wd.t + EARLY) / Math.max(.25, Math.min(.6, wd.raw.length * .06)), 0, 1);
      if (q > 0){ g.save(); g.beginPath(); g.rect(cx - fs * .2, y0 + ri * lh - fs, ww * q + fs * .2, fs * 2); g.clip(); g.globalAlpha = al; g.fillText(wd.raw, cx, y0 + ri * lh + (modH(wd.idx, 1) - .5) * fs * .06); g.restore(); }
      cx += ww + fs * sp;
    });
  });
}

/* --- gazete (kesik harfler) --- */
const GZ_FONTS = ['900 {s}px "Big Shoulders Display", Impact, sans-serif', '400 {s}px "Gloock", Georgia, serif', 'italic 700 {s}px Georgia, "Times New Roman", serif',
  '700 {s}px "Courier New", monospace', '800 {s}px "Arial Black", Arial, sans-serif', '400 {s}px "Caveat", cursive', '500 {s}px "Big Shoulders Display", sans-serif'];
const GZ_TILES = [['#f6f1e4', '#141414'], ['#141414', '#f2eee4'], ['#c8202a', '#fff4e6'], ['#f2c94c', '#141414'], ['#d9d4c7', '#141414'], ['#f6f1e4', '#c8202a'], ['#2a4a8a', '#f6f1e4']];
function gzPaper(VW, VH){
  if (!MOD.pp){ const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4){ const v = 200 + Math.random() * 55; d.data[i] = v; d.data[i + 1] = v * .97; d.data[i + 2] = v * .9; d.data[i + 3] = 40; }
    x.putImageData(d, 0, 0); MOD.pp = g.createPattern(c, 'repeat'); }
  return MOD.pp;
}
function gzCopy(im){   // fotokopi: gri, sert kontrast
  if (MOD.gzSrc !== im){ MOD.gzSrc = im; const c = document.createElement('canvas'); c.width = c.height = 640; const x = c.getContext('2d');
    modCrop(x, im, 0, 0, 640, 640, 1, .5, .45);
    x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(0, 0, 640, 640);
    x.globalCompositeOperation = 'multiply'; x.drawImage(c, 0, 0); x.globalCompositeOperation = 'screen'; x.globalAlpha = .2; x.fillStyle = '#fff'; x.fillRect(0, 0, 640, 640);
    MOD.gz = c; }
  return MOD.gz;
}
function gzLayout(li, lw, VW, VH){
  const key = li + ':' + VW + 'x' + VH; if (MOD.tiles[key]) return MOD.tiles[key];
  const tiles = []; let i = 0;
  for (const wd of lw){ [...wd.raw].forEach((ch, ci) => { const h = hash01(li * 131 + i * 17 + 3);
    tiles.push({ch, wd, ci, f: GZ_FONTS[Math.floor(h * GZ_FONTS.length)], c: GZ_TILES[Math.floor(hash01(li * 71 + i * 13) * GZ_TILES.length)],
      sz: .85 + hash01(i * 7 + li) * .35, r: (hash01(i * 5 + li * 3) - .5) * .22, dy: (hash01(i * 11 + li) - .5) * .12, up: hash01(i * 3 + li * 9) < .5}); i++; });
    tiles.push(null); }   // kelime arası
  tiles.pop();
  // ölç ve satırlara diz (en çok 3 satır, genişliğin %88'i)
  const maxW = VW * .88;
  let base = Math.min(VW / 7, VH / 9), rows;
  for (let it = 0; it < 10; it++){
    rows = [[]]; let cw = 0; const word = []; const flush = () => { const ww = word.reduce((s, t) => s + t.w, 0); if (cw + ww > maxW && rows[rows.length - 1].length){ rows.push([]); cw = 0; } rows[rows.length - 1].push(...word); cw += ww + base * .35; word.length = 0; };
    for (const t of tiles){ if (!t){ flush(); continue; } const s = base * t.sz; g.font = t.f.replace('{s}', s.toFixed(1)); const ch = t.up ? t.ch.toLocaleUpperCase(UPL) : t.ch.toLocaleLowerCase(UPL); t.txt = ch; t.s = s; t.w = g.measureText(ch).width + s * .28; word.push(t); }
    flush();
    if (rows.length <= 3) break; base *= .88;
  }
  const lh = base * 1.45, out = {rows, lh, base};
  rows.forEach((row, ri) => { const tw = row.reduce((s, t, j) => s + t.w + (j && row[j - 1].wd !== t.wd ? base * .35 : 0), 0); let x = (VW - tw) / 2;
    row.forEach((t, j) => { if (j && row[j - 1].wd !== t.wd) x += base * .35; t.x = x + t.w / 2; t.y = ri * lh; x += t.w; }); });
  out.h = rows.length * lh;
  MOD.tiles[key] = out; const ks = Object.keys(MOD.tiles); if (ks.length > 12) delete MOD.tiles[ks[0]];
  return out;
}
function drawGazete(T, P, VW, VH, li, im){
  g.fillStyle = '#e8e1d2'; g.fillRect(0, 0, VW, VH); g.fillStyle = gzPaper(); g.fillRect(0, 0, VW, VH);
  // yırtık kenarlı fotokopi parçası
  if (im){
    const pw = Math.min(VW * .86, VH * .62), x0 = (VW - pw) / 2, y0 = VH * .08, jit = k => (hash01(k * 13 + 7) - .5) * pw * .025;
    g.save(); g.translate(VW / 2, y0 + pw / 2); g.rotate(-.025 + Math.sin(T * .05) * .004); g.translate(-VW / 2, -(y0 + pw / 2));
    g.beginPath(); const n = 26;
    for (let i = 0; i <= n; i++) g.lineTo(x0 + pw * i / n, y0 + jit(i));
    for (let i = 0; i <= n; i++) g.lineTo(x0 + pw + jit(i + 40), y0 + pw * i / n);
    for (let i = n; i >= 0; i--) g.lineTo(x0 + pw * i / n, y0 + pw + jit(i + 80));
    for (let i = n; i >= 0; i--) g.lineTo(x0 + jit(i + 120), y0 + pw * i / n);
    g.closePath(); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = pw * .02; g.shadowOffsetY = pw * .008; g.fillStyle = '#f3efe6'; g.fill(); g.shadowColor = 'transparent';
    g.clip(); g.globalCompositeOperation = 'multiply'; g.drawImage(gzCopy(im), x0, y0, pw, pw); g.globalCompositeOperation = 'source-over';
    g.restore();
  }
  // önceki satır: parçalar dökülür; şimdiki satır: harfler tek tek yapıştırılır
  for (const k of [li - 1, li]){
    const lw = modLine(k); if (!lw) continue;
    const L = gzLayout(k, lw, VW, VH), yTop = VH * .66 - L.h / 2 + L.lh / 2;
    const nx = modLine(k + 1), tOut = nx ? nx[0].t - EARLY : 1e9, fall = Math.max(0, T - tOut);
    if (fall > 1.4) continue;
    for (const row of L.rows) for (const t of row){
      const t0 = t.wd.t - EARLY + t.ci * .045, q = clamp((T - t0) / .32, 0, 1); if (q <= 0) continue;
      const e = modBack(q), sc = 1 + (1 - e) * .9, fy = fall * fall * VH * .9 * (.6 + hash01(t.x) * .8);
      g.save(); g.translate(t.x, yTop + t.y + t.dy * t.s + fy); g.rotate(t.r + fall * (hash01(t.y + t.x) - .5) * 3); g.scale(sc, sc);
      g.globalAlpha = Math.min(1, q * 2) * (1 - clamp(fall / 1.4, 0, 1));
      const hw = t.w / 2, hh = t.s * .62;
      g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = t.s * .08; g.shadowOffsetY = t.s * .04 * sc;
      g.fillStyle = t.c[0]; g.beginPath(); g.moveTo(-hw, -hh * 1.02); g.lineTo(hw * 1.03, -hh); g.lineTo(hw, hh * 1.04); g.lineTo(-hw * 1.02, hh); g.closePath(); g.fill();
      g.shadowColor = 'transparent'; g.fillStyle = t.c[1]; g.font = t.f.replace('{s}', t.s.toFixed(1)); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(t.txt, 0, t.s * .04); g.restore();
    }
  }
}

/* --- sinema altyazısı --- */
/* sinema efektleri: çekim geçişleri (kesme, çözülme, hızlı kaydırma, odak çekme), film makarası titremesi, toz ve çizik,
   vuruşta anamorfik ışık çizgisi, nakarat girişinde ışık sızıntısı ve genişleyen bantlar; altyazı şarkı sözü gibi ♪ işaretli ve italik */
const ALT = {barK: 1, t: 0, specks: [], sf: -1};
function altShot(im, k, sn, top, VW, ih, dx){   // k satırının çekimi: fotoğrafın başka yeri, yavaş kamera
  const z = 1.15 + modH(k, 1) * .55 + clamp(sn / 8, 0, 1) * .08, fx = .3 + modH(k, 2) * .4 + sn * .004 * (modH(k, 3) - .5), fy = .3 + modH(k, 4) * .35;
  modCrop(g, im, dx, top, VW, ih, z, fx, fy);
}
function drawAltyazi(T, P, VW, VH, li, im){
  g.fillStyle = '#000'; g.fillRect(0, 0, VW, VH);
  const now = nowS(), dt = clamp(now - (ALT.t || now), 0, .1); ALT.t = now;
  const lw = modLine(li), t0 = lw ? lw[0].t - EARLY - .2 : 0, since = T - t0, ch = li >= 0 && isChorusLi(li);
  // bantlar: şarkı başında içeri kayar, nakaratta biraz genişler (daha sinematik kadraj)
  ALT.barK += ((ch ? 1.28 : 1) - ALT.barK) * (1 - Math.exp(-dt * 1.2));
  const bar0 = VW > VH ? Math.max(0, (VH - VW / 2.39) / 2) : VH * .14, bar = Math.min(VH * .3, bar0 * ALT.barK * modEase(clamp(T / 2.2, 0, 1))), top = bar, ih = VH - 2 * bar;
  // çekim geçişi türü (satıra göre): 0 karartmalı kesme, 1 çözülme, 2 hızlı kaydırma, 3 odak çekme
  const tk = li >= 0 ? Math.floor(modH(li, 21) * 4) : 0, TD = [.9, 1.1, .55, 1.3][tk], q = lw && li > 0 ? clamp(since / TD, 0, 1) : 1, e = modEase(q);
  // makara titremesi: görüntü çok hafif kayar
  const weave = REDUCED ? 0 : Math.sin(T * 11.3) * ih * .0012 + Math.sin(T * 27.1) * ih * .0006;
  g.save(); g.beginPath(); g.rect(0, top, VW, ih); g.clip(); g.translate(0, weave);
  if (im){
    const k = Math.max(0, li), sp = since + 8;
    const fOk = 'filter' in g;
    if (q >= 1 || tk === 0) altShot(im, k, since, top, VW, ih, 0);
    else if (tk === 3){   // odak çekme: yeni çekim bulanıktan nete gelir
      if (fOk) g.filter = 'blur(' + ((1 - e) * Math.min(VW, ih) * .03).toFixed(1) + 'px)';
      else g.globalAlpha = e;
      altShot(im, k, since, top, VW, ih, 0); g.filter = 'none'; g.globalAlpha = 1;
    }
    else if (tk === 1){ altShot(im, k - 1, sp, top, VW, ih, 0); g.globalAlpha = e; altShot(im, k, since, top, VW, ih, 0); g.globalAlpha = 1; }   // çözülme
    else {   // hızlı kaydırma: eski çekim kayıp gider, yenisi gelir; hareket bulanıklığı
      const dir = modH(li, 22) < .5 ? 1 : -1, sw = Math.sin(Math.PI * q);
      if (fOk && sw > .05) g.filter = 'blur(' + (sw * Math.min(VW, ih) * .02).toFixed(1) + 'px)';   // hareket bulanıklığı
      altShot(im, k - 1, sp, top, VW, ih, -dir * VW * e); altShot(im, k, since, top, VW, ih, dir * VW * (1 - e));
      g.filter = 'none';
    }
    g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .5; g.fillStyle = '#1d5a66'; g.fillRect(0, top, VW, ih);
    g.globalCompositeOperation = 'screen'; g.globalAlpha = .07; g.fillStyle = '#ff9a5a'; g.fillRect(0, top, VW, ih);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  } else { const r = g.createLinearGradient(0, top, 0, top + ih); r.addColorStop(0, '#10181c'); r.addColorStop(1, '#2a1c14'); g.fillStyle = r; g.fillRect(0, top, VW, ih); }
  g.restore();
  g.save(); g.beginPath(); g.rect(0, top, VW, ih); g.clip();
  // ışık sızıntısı: nakarat girişinde kenardan sıcak ışık süzülür
  if (ch && !isChorusLi(li - 1) && since > 0 && since < 4){
    const a = Math.sin(Math.PI * clamp(since / 4, 0, 1)) * .55, side = modH(li, 23) < .5 ? 0 : VW, r = g.createRadialGradient(side, top + ih * .4, 0, side, top + ih * .4, VW * .9);
    r.addColorStop(0, 'rgba(255,150,70,1)'); r.addColorStop(.4, 'rgba(255,90,40,.45)'); r.addColorStop(1, 'rgba(255,60,20,0)');
    g.globalCompositeOperation = 'screen'; g.globalAlpha = a; g.fillStyle = r; g.fillRect(0, top, VW, ih); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  // anamorfik ışık çizgisi: vuruşta yatay mavi parlama
  const fl = (S.beatflash !== false ? (L.beat || 0) : 0) * (ch ? .7 : .45);
  if (fl > .08){
    const y = top + ih * (.3 + modH(Math.max(0, li), 24) * .3), hgt = Math.max(1.5, ih * .006), lg = g.createLinearGradient(0, 0, VW, 0);
    lg.addColorStop(0, 'rgba(80,160,255,0)'); lg.addColorStop(.5, 'rgba(150,210,255,1)'); lg.addColorStop(1, 'rgba(80,160,255,0)');
    g.globalCompositeOperation = 'screen'; g.globalAlpha = Math.min(.7, fl); g.fillStyle = lg; g.fillRect(0, y - hgt / 2, VW, hgt);
    g.globalAlpha = Math.min(.12, fl * .2); g.fillRect(0, y - hgt * 5, VW, hgt * 10); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  // kesme: kısa karartma (yalnız düz kesme geçişinde)
  if (lw && tk === 0 && q < 1){ g.globalAlpha = 1 - e; g.fillStyle = '#000'; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; }
  if (!REDUCED){
    // pozlama kıpırtısı, gren, toz ve çizikler (24 kare/sn değişir)
    const fr = Math.floor(now * 24);
    if (fr !== ALT.sf){
      ALT.sf = fr; ALT.fk = (Math.random() - .5) * .05; ALT.specks = [];
      const n = Math.random() < .5 ? 0 : 1 + (Math.random() * 3 | 0);
      for (let i = 0; i < n; i++) ALT.specks.push({x: Math.random(), y: Math.random(), r: .4 + Math.random() * 1.6, d: Math.random() < .5});
      ALT.scr = Math.random() < .12 ? {x: Math.random(), a: .1 + Math.random() * .2} : null;
    }
    g.globalAlpha = Math.abs(ALT.fk); g.fillStyle = ALT.fk > 0 ? '#fff' : '#000'; g.fillRect(0, top, VW, ih); g.globalAlpha = 1;
    if (FILM.gr){ g.save(); g.globalAlpha = .05; g.translate(FILM.gx || 0, FILM.gy || 0); g.fillStyle = FILM.gr; g.fillRect(-160, -160, VW + 320, VH + 320); g.restore(); }
    const u = Math.min(VW, VH) * .004;
    for (const sp of ALT.specks){ g.globalAlpha = .5; g.fillStyle = sp.d ? '#111' : '#eee'; g.beginPath(); g.arc(sp.x * VW, top + sp.y * ih, sp.r * u, 0, Math.PI * 2); g.fill(); }
    if (ALT.scr){ g.globalAlpha = ALT.scr.a; g.fillStyle = '#ddd'; g.fillRect(ALT.scr.x * VW, top, Math.max(1, u * .3), ih); }
    g.globalAlpha = 1;
  }
  const v = g.createRadialGradient(VW / 2, top + ih / 2, Math.min(VW, ih) * .3, VW / 2, top + ih / 2, Math.hypot(VW, ih) * .6);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = v; g.fillRect(0, top, VW, ih);
  g.restore();
  g.fillStyle = '#000'; g.fillRect(0, 0, VW, bar); g.fillRect(0, VH - bar, VW, bar);
  // açılış: şarkı adı ortada, aralıklı ince harflerle
  if (!lw || li < 0 || since < 0){
    const a = clamp((T - (M.t0 || 0)) / 1.2, 0, 1); if (!M.title) return;
    g.globalAlpha = a * .92; g.fillStyle = '#f0ece4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fs = Math.min(VW * .055, VH * .045); g.font = '300 ' + fs.toFixed(1) + 'px "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    if ('letterSpacing' in g) g.letterSpacing = (fs * .35).toFixed(1) + 'px';
    g.fillText(M.title.toLocaleUpperCase(UPL), VW / 2, VH / 2);
    g.font = '400 ' + (fs * .5).toFixed(1) + 'px "Segoe UI", Roboto, Arial, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = (fs * .2).toFixed(1) + 'px';
    g.globalAlpha = a * .6; g.fillText((M.artist || '').toLocaleUpperCase(UPL), VW / 2, VH / 2 + fs * 1.3);
    if ('letterSpacing' in g) g.letterSpacing = '0px'; g.globalAlpha = 1; return;
  }
  // altyazı: satırın tamamı görünür, söylenen kelimeler tam beyaz
  const nx = modLine(li + 1), tEnd = nx ? nx[0].t - EARLY - .25 : 1e9, a = clamp(since / .3, 0, 1) * (1 - clamp((T - tEnd) / .25, 0, 1));
  if (a <= 0) return;
  let fs = VW > VH ? Math.min(VW * .032, VH * .052) : VW * .062; const fam = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif', maxW = VW * .78;
  let rows;
  for (let it = 0; it < 6; it++){ g.font = 'italic 500 ' + fs.toFixed(1) + 'px ' + fam; rows = [[]]; let cw = 0; const sp = g.measureText(' ').width;
    for (const wd of lw){ const ww = g.measureText(wd.raw).width; if (cw + ww > maxW && rows[rows.length - 1].length){ rows.push([]); cw = 0; } rows[rows.length - 1].push([wd, ww]); cw += ww + sp; }
    if (rows.length <= 2) break; fs *= .9; }
  const sp = g.measureText(' ').width, lh = fs * 1.3, yb = VH - bar - fs * 1.5 - (rows.length - 1) * lh;   // resmin içinde, alt bandın hemen üstünde
  g.textAlign = 'left'; g.textBaseline = 'middle';
  rows.forEach((row, ri) => { const tw = row.reduce((s, [, ww], i) => s + ww + (i ? sp : 0), 0); let x = (VW - tw) / 2;
    g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = fs * .25; g.shadowOffsetY = fs * .04;
    if (ri === 0){ g.globalAlpha = a * .8; g.fillStyle = '#f5f3ee'; g.textAlign = 'right'; g.fillText('♪', x - sp, yb); g.textAlign = 'left'; }   // şarkı sözü işareti
    row.forEach(([wd, ww]) => { const k2 = clamp((T - wd.t + EARLY) / .35, 0, 1);
      g.globalAlpha = a * (.5 + .5 * k2); g.fillStyle = k2 > .5 ? '#f5f3ee' : '#d8d4cc'; g.fillText(wd.raw, x, yb + ri * lh - (k2 > 0 ? (1 - modEase(k2)) * fs * .08 : 0)); x += ww + sp; });
    if (ri === rows.length - 1){ g.globalAlpha = a * .8; g.fillStyle = '#f5f3ee'; g.fillText('♪', x, yb + ri * lh); } });
  g.shadowColor = 'transparent'; g.globalAlpha = 1;
}

// ===== src/16-yeni-efektler.js =====
/* ---------- hava olayları, toz, konfeti, şimşek, ışık sızıntısı (ekran uzayında; ayar hava / parlama) ----------
   Yağmur, kar, yaprak ve kor: sözlerde ilgili kelime söylenince birkaç saniyeliğine bütün ekrana yayılır.
   Toz zerreleri sakin bölümlerde süzülür; konfeti nakarat girişinde ve şarkı sonu posterinde patlar;
   şimşek büyük düşüşte ve "şimşek" kelimesinde çakar. Gerçek zamanla ilerler (sarma etkilemez). */
const WX = {kind: '', until: -9, pts: [], dust: null, conf: [], bolt: null, chB: null, poster: '', drop: null, acc: 0};
const WX_LEAF = /^(yaprak\w*|sonbahar\w*|hazan\w*|autumn|leaf|leaves)$/;
function wxWord(w){
  if (!S.weather) return;
  if (w.wx === undefined){
    const ic = iconOf(w.raw), k = fold((w.raw || '').toLocaleLowerCase(UPL)).replace(/[^a-z0-9]/g, '');
    w.wx = ic === 'yagmur' ? 'yagmur' : ic === 'kar' ? 'kar' : ic === 'ates' ? 'kor' : ic === 'simsek' ? 'simsek' : WX_LEAF.test(k) ? 'yaprak' : '';
  }
  if (w.wx === 'simsek') wxBolt(); else if (w.wx){ WX.kind = w.wx; WX.until = nowS() + 7; }
}
function wxConfetti(n){
  if (!S.weather || REDUCED || TH.film) return;   // fotoğraflı temalarda konfeti yok (sakin görünüm)
  const VW = cv.width, VH = cv.height, m = Math.min(VW, VH);
  for (let i = 0; i < n && WX.conf.length < 260; i++){
    const left = i % 2 === 0, a = (left ? -1 : 1) * (.25 + Math.random() * .75), sp = m * (1.1 + Math.random() * 1.1);
    WX.conf.push({x: left ? -m * .02 : VW + m * .02, y: VH * (.75 + Math.random() * .25), vx: -Math.sin(a) * sp, vy: -Math.cos(a) * sp, // içe ve yukarı
      w: m * (.008 + Math.random() * .01), rot: Math.random() * 6.28, vr: (Math.random() - .5) * 14, age: 0, life: 2.2 + Math.random() * 1.4, c: i % 3});
  }
}
function wxBolt(){
  if (!S.weather || REDUCED) return;
  const VW = cv.width, VH = cv.height, mk = (x, y, len, spread, depth) => {
    const pts = [[x, y]], segs = []; let cx = x, cy = y;
    const n = 9 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++){
      cx += (Math.random() - .5) * spread; cy += len / n * (.6 + Math.random() * .8); pts.push([cx, cy]);
      if (depth && Math.random() < .28) segs.push(...mk(cx, cy, len * (.25 + Math.random() * .25), spread * .8, 0));
    }
    return [pts, ...segs];
  };
  WX.bolt = {t0: nowS(), lines: mk(VW * (.2 + Math.random() * .6), -VH * .02, VH * (.55 + Math.random() * .3), VW * .09, 1)};
}
function drawWeather(T, dt, P, VW, VH, e, cb, li){
  if (!S.weather) return;
  const m = Math.min(VW, VH), now = nowS();
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  // tetikler: nakarat girişi ve poster → konfeti; büyük düşüş → şimşek
  if (cb && cb.chorus && WX.chB !== cb && T >= cb.t0 && T - cb.t0 < .3){ WX.chB = cb; const pb = blocks[li - 1]; if (mode === 'lyrics' && (!pb || !pb.chorus)) wxConfetti(70); }
  if (POSTER > 0 && WX.poster !== M.key){ WX.poster = M.key; wxConfetti(160); }
  const dr = L.drops.length ? L.drops[L.drops.length - 1] : null;
  if (dr !== WX.drop){ WX.drop = dr; if (dr != null && Math.abs(T - dr) < .5) wxBolt(); }
  // toz zerreleri: sakin bölümde belirir, enerji yükselince söner
  if (!WX.dust){ WX.dust = []; for (let i = 0; i < 26; i++) WX.dust.push({x: Math.random(), y: Math.random(), z: .3 + Math.random() * .7, ph: Math.random() * 6.28, a: Math.random() * 6.28}); }
  WX.dustA = (WX.dustA || 0) + ((e < .38 && mode === 'lyrics' ? 1 : 0) - (WX.dustA || 0)) * Math.min(1, dt * .8);
  if (WX.dustA > .02){
    const col = lum(P.bg) < .4 ? mixHex(P.fg, '#FFFFFF', .3) : P.ac;
    g.fillStyle = col;
    for (const d of WX.dust){
      d.x += Math.cos(d.a) * .012 * d.z * dt * (VH / VW); d.y += (Math.sin(d.a) * .012 - .008) * d.z * dt; d.a += Math.sin(now * .3 + d.ph) * dt * .4;
      if (d.x < -.02) d.x = 1.02; else if (d.x > 1.02) d.x = -.02; if (d.y < -.02) d.y = 1.02; else if (d.y > 1.02) d.y = -.02;
      g.globalAlpha = WX.dustA * (.18 + .3 * d.z) * (.55 + .45 * Math.sin(now * (1 + d.z) + d.ph));
      g.beginPath(); g.arc(d.x * VW, d.y * VH, m * (.0015 + .0035 * d.z), 0, 6.2832); g.fill();
    }
    g.globalAlpha = 1;
  }
  // yağmur / kar / yaprak / kor
  const on = now < WX.until, k = WX.kind;
  if (on){
    WX.acc += dt * (k === 'yagmur' ? 130 : k === 'kar' ? 38 : k === 'kor' ? 30 : 12) * Math.min(1, (WX.until - now) / 1.5);
    while (WX.acc >= 1 && WX.pts.length < 240){
      WX.acc--; const r = Math.random;
      if (k === 'yagmur') WX.pts.push({k, x: r() * 1.15 - .05, y: -.05, vx: -.12, vy: 1.5 + r() * .7, z: .5 + r() * .5, age: 0, life: 1.2});
      else if (k === 'kar') WX.pts.push({k, x: r(), y: -.03, vx: 0, vy: .1 + r() * .14, z: .4 + r() * .6, ph: r() * 6.28, age: 0, life: 12});
      else if (k === 'kor') WX.pts.push({k, x: r(), y: 1.03, vx: (r() - .5) * .05, vy: -(.12 + r() * .22), z: .4 + r() * .6, ph: r() * 6.28, age: 0, life: 4 + r() * 3});
      else WX.pts.push({k, x: r() * 1.1, y: -.04, vx: -.05 - r() * .06, vy: .1 + r() * .12, z: .5 + r() * .5, ph: r() * 6.28, rot: r() * 6.28, vr: (r() - .5) * 4, ac: r() < .6, age: 0, life: 12});
    }
    if (WX.acc > 3) WX.acc = 3;
  }
  if (WX.pts.length){
    const soft = mixHex(P.bg, P.fg, .5), bright = mixHex(P.bg, P.fg, .85);
    for (let i = WX.pts.length - 1; i >= 0; i--){
      const q = WX.pts[i]; q.age += dt;
      const sway = q.k === 'kar' ? Math.sin(now * 1.3 + q.ph) * .02 : q.k === 'yaprak' ? Math.sin(now * 1.7 + q.ph) * .06 : q.k === 'kor' ? Math.sin(now * 2.3 + q.ph) * .03 : 0;
      q.x += (q.vx + sway) * dt * (VH / VW) * (q.k === 'yagmur' ? 1 : q.z); q.y += q.vy * dt * (q.k === 'yagmur' ? 1 : q.z);
      if (q.age > q.life || q.y > 1.06 || q.y < -.08 || q.x < -.1){ WX.pts.splice(i, 1); continue; }
      const x = q.x * VW, y = q.y * VH;
      if (q.k === 'yagmur'){ g.strokeStyle = soft; g.lineWidth = Math.max(1, m * .0018 * q.z); g.beginPath(); g.moveTo(x, y); g.lineTo(x + q.vx * VH * .03, y + q.vy * VH * .03 * q.z); g.stroke(); }
      else if (q.k === 'kar'){ g.fillStyle = bright; g.beginPath(); g.arc(x, y, m * (.002 + .005 * q.z), 0, 6.2832); g.fill(); }
      else if (q.k === 'kor'){ const f = 1 - q.age / q.life; g.globalAlpha = f; g.fillStyle = P.ac; const s = m * (.002 + .004 * q.z) * (.5 + .5 * f); g.fillRect(x - s, y - s, s * 2, s * 2); g.globalAlpha = 1; }
      else { q.rot += q.vr * dt; const s = m * (.008 + .012 * q.z);
        g.save(); g.translate(x, y); g.rotate(q.rot); g.scale(1, .45 + .4 * Math.sin(now * 3 + q.ph)); g.fillStyle = q.ac ? P.ac : soft;
        g.beginPath(); g.moveTo(-s, 0); g.quadraticCurveTo(0, -s * .8, s, 0); g.quadraticCurveTo(0, s * .8, -s, 0); g.fill(); g.restore(); }
    }
  }
  // konfeti: iki alt köşeden fırlar, yerçekimiyle düşer
  if (WX.conf.length){
    const cols = [P.ac, P.fg, mixHex(P.ac, P.fg, .5)];
    for (let i = WX.conf.length - 1; i >= 0; i--){
      const c = WX.conf[i]; c.age += dt; if (c.age > c.life || c.y > VH * 1.1){ WX.conf.splice(i, 1); continue; }
      c.vy += m * 1.5 * dt; c.vx *= Math.exp(-dt * 1.1); c.vy *= Math.exp(-dt * .6); c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt;
      g.save(); g.translate(c.x, c.y); g.rotate(c.rot); g.scale(1, Math.cos(c.age * 9 + c.rot)); g.globalAlpha = Math.min(1, (c.life - c.age) * 2);
      g.fillStyle = cols[c.c]; g.fillRect(-c.w, -c.w * .5, c.w * 2, c.w); g.restore();
    }
    g.globalAlpha = 1;
  }
  // şimşek: kısa titrek çakma (dallı çizgi + hafif aydınlanma)
  if (WX.bolt){
    const x = now - WX.bolt.t0; if (x > .38) WX.bolt = null;
    else {
      const fl = (x < .05 ? 1 : .35 + .65 * Math.abs(Math.sin(x * 46))) * (1 - x / .38), col = lum(P.bg) < .5 ? mixHex(P.fg, '#FFFFFF', .6) : P.ac;
      g.globalAlpha = fl * .16; g.fillStyle = col; g.fillRect(0, 0, VW, VH);
      g.globalAlpha = fl; g.strokeStyle = col; g.lineJoin = 'round'; g.lineCap = 'round';
      WX.bolt.lines.forEach((pts, i) => { g.lineWidth = Math.max(1.5, m * (i ? .0025 : .005)); g.beginPath(); pts.forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); });
      g.globalAlpha = 1;
    }
  }
}
// ışık sızıntısı: sakin bölümde kenarlardan süzülen vurgu rengi lekeler (film yanığı gibi); ayar parlama
function drawLeak(T, dt, P, VW, VH, e){
  WX.leak = (WX.leak || 0) + ((S.bloom && e < .42 && /^#[0-9a-f]{6}$/i.test(P.ac) ? 1 : 0) - (WX.leak || 0)) * Math.min(1, dt * .6);
  if (WX.leak < .02) return;
  const m = Math.min(VW, VH), now = nowS();
  g.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 2; i++){
    const x = (i ? VW : 0) + Math.sin(now * .11 + i * 2.1) * VW * .12, y = VH * (.3 + .4 * Math.sin(now * .07 + i * 1.3) * (i ? -1 : 1) + .2 * i), R = m * (.75 + .1 * Math.sin(now * .2 + i));
    const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, P.ac + 'ff'); gr.addColorStop(1, P.ac + '00');
    g.globalAlpha = WX.leak * .2; g.fillStyle = gr; g.fillRect(0, 0, VW, VH);
  }
  g.globalAlpha = 1;
}
// ışık huzmeleri (arka plan türü 'isin'): merkezden dışarı yavaşça dönen, genişliği nefes alan düz renkli ışınlar
function drawRays(P, VW, VH){
  const n = 16, R = Math.hypot(VW, VH), rot = BR.t * .025;
  g.save(); g.translate(VW / 2, VH / 2);
  for (let i = 0; i < n; i++){
    const a = i / n * 6.2832 + rot, hw = Math.PI / n * (.3 + .22 * Math.sin(i * 2.3 + BR.t * .35)) * (1 + L.beat * .25);
    g.fillStyle = i % 4 === 0 ? mixHex(P.bg, P.ac, .2) : mixHex(P.bg, P.fg, i % 2 ? .05 : .09);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a - hw) * R, Math.sin(a - hw) * R); g.lineTo(Math.cos(a + hw) * R, Math.sin(a + hw) * R); g.closePath(); g.fill();
  }
  g.restore();
}

// ===== src/17-ayarlar.js =====
/* ================= Şarkı kartı ve görünüm ================= */
function info(){
  const el = $('info'), has = !!M.title && !M.stopped && S.info;
  el.hidden = !has; if (!has) return;
  const t = cleanTitle(M.title) || M.title, sp = t.split(/\s[-–—]\s/);
  // "Sanatçı - Şarkı" biçimli YouTube başlığında kartta yalnızca şarkı adı
  $('ti').textContent = sp.length >= 2 ? sp.slice(1).join(' - ') : t;
  $('ar').textContent = sp.length >= 2 ? sp[0] : cleanArtist(M.artist);
  const im = $('art'); im.hidden = !M.thumb; if (M.thumb){ const src = M.thumb.startsWith('data:') ? M.thumb : 'data:image/png;base64,' + M.thumb; if (im.src !== src) im.src = src; } // aynı resmi yeniden çözme (geçişte takılma)
}
function applyLook(){
  const P = pre();
  document.body.style.background = P.bg;
  const el = $('info'); el.style.color = P.fg;
  $('st').style.color = P.fg;
  info();
}
let fontKey = '';
function ensureFont(){
  const fs = fontList(), k = fs.join('|');
  if (k === fontKey) return; fontKey = k;
  Promise.all(fs.map(f => document.fonts.load(f, 'ABÇĞİÖŞÜ0123abçğıöşü').catch(() => {}))).then(() => { if (fontKey === k) relayout(); });
}

/* ================= Kullanıcı ayarları (Wallpaper Engine özellikleri) ================= */
window.wallpaperPropertyListener = {
  setPaused(p){ if (p){ RZ.paused = true; diag('ps', {}); } else resume('wp'); },
  applyUserProperties(p){
    let lay = false;
    if (p.tema){ S.theme = ['gece', 'kobalt', 'orman', 'neon', 'asit'].includes(p.tema.value) ? 'oto' : p.tema.value; lay = true; }   // kaldırılan temalar kayıtlıysa Otomatik
    // özel tema: üç renk ve yazı tipi (tema "Özel" seçiliyken görünür etkisi olur)
    for (const [k, f] of [['ozelzemin', 'bg'], ['ozelyazi', 'fg'], ['ozelvurgu', 'ac']]) if (p[k]){ const h = weHex(p[k].value); if (h){ THEMES.ozel[f] = [h]; lay = true; lastBg = ''; } }
    if (p.ozelfont){ const F = OZEL_FONTS[p.ozelfont.value] || OZEL_FONTS.bigshoulders; THEMES.ozel.big = F[0]; THEMES.ozel.small = F[1]; lay = true; }
    if (p.saatturu) S.clockKind = p.saatturu.value || 'dijital';
    // animasyon türü: kategori (benzer stiller bir arada); eski kayıtlı tek stil adı gelirse kategorisi seçilir
    if (p.stil){ const v = p.stil.value || 'oto'; S.cat = CATS[v] ? v : Object.keys(CATS).find(k => CATS[k].includes(v)) || ''; lay = true; }
    // arka plan: 3D sahneler ve 2D efektler tek listede; Otomatik her şarkıda birini seçer
    if (p.arkaplan){ let v = p.arkaplan.value || 'oto'; if (v.startsWith('3d-') && SEH_KINDS.includes(v.slice(3))) v = '3d-mekan'; // tek mekân seçenekleri kaldırıldı: eski kayıtlar bütün mekânların karışık geldiği Mekân'a döner
      S.bg3 = v === 'oto' ? 'oto' : v.startsWith('3d-') ? v.slice(3) : 'kapali'; S.bg = v.startsWith('3d-') ? 'yok' : v; BR.list.length = 0; BR.key = null; lay = true; } // şehir sahnesine giriş/çıkışta satır stilleri değişir
    // gruplu düğmeler: her biri birbirine yakın birkaç efekti birlikte açıp kapatır
    if (p.muzik){ S.freq = S.breath = S.beatcut = S.rap = S.beatflash = !!p.muzik.value; lay = true; }
    if (p.anlam){ S.semantic = S.icons = S.hold = !!p.anlam.value; }
    if (p.sahnefx){ S.wipe = S.split = S.poster = !!p.sahnefx.value; lastBg = ''; if (!S.split) SPL = null; }
    if (p.parcacik) S.particles = !!p.parcacik.value;
    if (p.sinema) S.cine = !!p.sinema.value;
    if (p.hafif2d) S.lite2d = !!p.hafif2d.value;   // 2D temalarda WebGL efekt zinciri atlanır (telefonda varsayılan açık)
    if (p.parlama) S.bloom = !!p.parlama.value;
    if (p.hava) S.weather = !!p.hava.value;
    if (p.derinlik) S.depth = !!p.derinlik.value;
    if (p.bozulma) S.distort = !!p.bozulma.value;
    if (p.filtre) S.filter = p.filtre.value || 'kapali';
    if (p.sinemasiddet) S.cineAmt = p.sinemasiddet.value / 100;
    if (p.buyukharf){ S.upper = !!p.buyukharf.value; lay = true; }
    if (p.takip) S.move = p.takip.value / 100;
    if (p.sarsinti) S.shake = p.sarsinti.value / 100;
    if (p.donus){ S.rot = p.donus.value / 100; lay = true; }
    if (p.sozkaydir) S.off = +p.sozkaydir.value;
    if (p.sarkibilgisi) S.info = !!p.sarkibilgisi.value;
    if (p.durum){ S.status = !!p.durum.value; if (!S.status) $('st').hidden = true; }
    if (p.gecis) S.trans = p.gecis.value || 'oto';
    if (p.kelimekarma) S.wordMix = !!p.kelimekarma.value;
    if (p.dizilis) S.layout = p.dizilis.value || 'oto';
    if (p.gecisrenk) S.gecis = p.gecisrenk.value || 'oto';   // fotoğraflı temalarda renk geçişlerinin rengi
    if (p.gecisozel){ const h = weHex(p.gecisozel.value); if (h) S.gecisRenk = h; }
    if (p.arkafoto){ const v = p.arkafoto.value || ''; S.foto = !v ? '' : /^(data:|blob:|https?:|file:)/.test(v) ? v : 'file:///' + v; }   // fotoğraflı temalarda albüm kapağı yerine kendi fotoğrafın
    if (p.mekanrenk) S.sehRenk = !!p.mekanrenk.value; // mekânlarda doğal renkler (kapalıyken tek renk tonları)
    // mekankarma (mekân ↔ ana sahne karışık düzeni) kaldırıldı: eski kayıtlı ayar gelse de yok sayılır
    if (p.saat){ S.clock = !!p.saat.value; if (mode === 'idle') setMode('idle'); }
    if (p.fare) S.mouse = !!p.fare.value;
    if (p.cikis){ S.exit = p.cikis.value || 'oto'; lay = true; }
    if (p.yapayzeka){
      const was = S.ai; S.ai = !!p.yapayzeka.value;
      if (S.ai && !was && WS_LAST && WS_LAST.key === M.key) wordSync(WS_LAST.key, WS_LAST.src, WS_LAST.timed); // çalan şarkı için hemen başla
      // açıkken kapatılırsa yerel sunucu da kapanır (ekran kartını boşaltır); yeniden açmak için başlatma dosyası çalıştırılır
      if (!S.ai && was) try { fetch(WS_URL.replace(/\/senkron$/, '/kapat'), {method: 'POST'}).catch(() => {}); } catch(e){}
    }
    if (p.spektrum){ const v = p.spektrum.value || 'kapali'; S.spec = v === 'kapali' || SPK.includes(v) ? v : 'tel'; } // eski türler (çubuk, dalga…) tele düşer
    if (p.spektrumboy) S.specSize = clamp(+p.spektrumboy.value / 100, .4, 2.5);
    if (p.plak) S.record = !!p.plak.value;
    if (p.tani) S.diag = !!p.tani.value;
    if (p.ceviri){ const was = S.translate; S.translate = !!p.ceviri.value; if (S.translate && !was && mode === 'lyrics' && M.key) loadTranslation(M.key); }
    // ilk yüklemede gelen değer yalnızca kaydedilir; sonra her değişimde çalan şarkının tıklamaları silinir
    if (p.senkronsifirla){
      if (S.resetSeen !== undefined && S.resetSeen !== p.senkronsifirla.value && PL && PL.key === M.key){ PL.anchors = {}; saveAnchors(); applyPlain(true); }
      S.resetSeen = p.senkronsifirla.value;
    }
    applyLook();
    if (lay){ fontKey = ''; ensureFont(); relayout(); }
  }
};

// ===== src/18-dongu.js =====
/* ================= Uykudan dönüş ================= */
// WE "arka planda durdur" ile duvar kâğıdını uyutunca kareler durur ama saat (performance.now) işlemeye devam eder,
// yani şarkı konumu doğru kalır. Dönüşte kamera aradaki satırların üstünden uçmasın, yeni yerine oturtulsun;
// biriken parçacık/efektler atılır. Kare boşluğu, setPaused ve görünürlük olaylarından hangisi önce gelirse.
function resume(why, gap){
  if (nowS() - RZ.at < .5) return;
  RZ.at = nowS(); RZ.paused = false; snapCam = true; fxReset(); M.pendBack = null;
  diag('rz', {w: why, g: gap != null ? +(+gap).toFixed(1) : undefined});
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') resume('vis'); });

/* ================= Döngü ================= */
let last = 0, perf = 0, slow = 0, fast = 0, resWait = 600, resUpAt = -1e9; // resWait: yükseltmeden önce rahat geçen kare sayısı
// tek bir karede çıkan hata döngüyü öldürmesin: sonraki kare önceden istenir, hata kkdiag'a yazılır
let ERRN = 0, ERRLAST = '', FRN = 0;
// tanı: saniyede bir son durum (kare sayısı 0 ise döngü durmuş / WE askıya almış demektir)
setInterval(() => { if (!S.diag){ FRN = 0; return; } try { const T = curT(), ai = activeIndex(T); localStorage.setItem('kkhb', JSON.stringify({w: Date.now(), fr: FRN, mode, T: +T.toFixed(1), ai, nw: words.length, nb: blocks.filter(Boolean).length, xf: XFL, st: ai >= 0 && blocks[words[ai].li] ? blocks[words[ai].li].style : '', kv: SEH.cur ? +SEH.veil.toFixed(2) : undefined, vis: document.visibilityState, cw: cv.width, ch: cv.height, po: +POSTER.toFixed(2), cz: +(+CAM.zoom || 0).toFixed(2), err: ERRLAST.slice(0, 200)})); } catch(_){} FRN = 0; }, 1000);
function frame(ts){
  requestAnimationFrame(frame); FRN++;
  try { frameBody(ts); }
  catch(e){
    const m = String(e && e.message) + ' @ ' + String(e && e.stack || '').split('\n').slice(1, 4).map(s => s.trim().replace(/^at /, '').replace(/\(.*kinetik\.js:/, '(')).join(' < ');
    if (m !== ERRLAST || ++ERRN % 300 === 0){ ERRLAST = m; diag('err', {m: m.slice(0, 300), mode, st: (blocks[(words[activeIndex(curT())] || {}).li] || {}).style}); }
    try { if (g.reset) g.reset(); else { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; } } catch(_){}
  }
}
function frameBody(ts){
  if (last && ts - last > 1000) resume('gap', (ts - last) / 1000);
  const dt = Math.min(.1, last ? (ts - last) / 1000 : .016); last = ts;
  const T = curT();
  if (mode !== 'lyrics') genStep(T);
  L.onset = false;
  const ai = activeIndex(T);
  for (let i = assigned + 1; i <= ai; i++) assignAnim(words[i], i === ai);
  if (ai > assigned) assigned = ai;
  const t0 = performance.now();
  render(T, dt);
  drawFade();
  g3Frame(T); // 3D yazı düğümleri (çizim glFrame'de)
  glFrame(T, dt); // 2D kare tamamlandıktan sonra (efektler geçişleri de kapsasın)
  // kare çok uzun sürerse çözünürlüğü kademeli düşür (akıcılık önce)
  perf = perf * .97 + (performance.now() - t0) * .03;
  if (perf > 9 && S.res > .55){
    if (++slow > 90){
      // yükseltmeden hemen sonra yeniden düşüyorsa bir sonraki yükseltme denemesi iki kat bekler (gidip gelmesin)
      if (ts - resUpAt < 20000) resWait = Math.min(resWait * 2, 36000);
      S.res = Math.max(.55, S.res - .15); slow = fast = 0; perf = 0; resize();
    }
  } else slow = 0;
  // yük geçince çözünürlük kademeli geri yükselir: yeni piksel sayısıyla tahmini kare süresi de rahat olmalı
  const up = Math.min(1, S.res + .15);
  if (S.res < 1 && perf > 0 && perf * (up / S.res) ** 2 < 6){ if (++fast > resWait){ S.res = up; fast = slow = 0; perf = 0; resUpAt = ts; resize(); } }
  else fast = 0;
}
applyLook(); ensureFont(); setMode('idle');
requestAnimationFrame(frame);

// Dinleyiciler hemen kaydedilmeli (onload içinde değil)
if (window.wallpaperRegisterAudioListener) window.wallpaperRegisterAudioListener(onAudio);
if (window.wallpaperRegisterMediaStatusListener) window.wallpaperRegisterMediaStatusListener(e => { M.enabled = !!(e && e.enabled); if (!M.enabled){ M.key = ''; M.title = ''; info(); setMode('idle'); } });
if (window.wallpaperRegisterMediaPropertiesListener) window.wallpaperRegisterMediaPropertiesListener(onProps);
if (window.wallpaperRegisterMediaThumbnailListener) window.wallpaperRegisterMediaThumbnailListener(onThumb);
if (window.wallpaperRegisterMediaPlaybackListener) window.wallpaperRegisterMediaPlaybackListener(onPlayback);
if (window.wallpaperRegisterMediaTimelineListener) window.wallpaperRegisterMediaTimelineListener(onTimeline);
// mobil uygulama (stage.html): sözlerden ses spektrumu üretmek için kelimeleri ve şarkı zamanını okur
// karma: karışık düzende satırın mekânda (true) ya da ana sahnede (false) oynadığı; mekân sahnesi kapalıyken null
if (APP) window.KK.motor = {get words(){ return words; }, curT, get karma(){ return sehirOn() ? sehMix() : null; }, get sis(){ return SEH.cur ? SEH.veil : 0; }, get mekan(){ return SEH.cur ? SEH.cur.k : null; }};

})();
