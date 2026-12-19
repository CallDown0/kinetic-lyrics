/* Kinetik Klip — mobil uygulama katmanı.
   Motor (kinetik.js) Wallpaper Engine için yazıldı: şarkı bilgisini, konumu ve ses spektrumunu WE'nin API'lerinden alır.
   Bu dosya o API'leri taklit eder ve müziği sağlar:
   - arama YouTube Music kataloğunda yapılır, yalnız zamanlı sözü bulunan şarkılar listelenir
   - ses gizli bir YouTube çalarından gelir (video görünmez)
   - sıra boşalınca YouTube Music radyosundan sözlü şarkılar eklenir; gömmeye kapalı olanlar atlanır
   kinetik.js'ten ÖNCE yüklenmeli (motor dinleyicilerini açılışta kaydeder). */
(function(){
'use strict';
window.KK = {uygulama: true};

/* ---------- Wallpaper Engine API taklidi ---------- */
const CB = {};
const PB = window.wallpaperMediaIntegration = {PLAYBACK_STOPPED: 0, PLAYBACK_PLAYING: 1, PLAYBACK_PAUSED: 2};
for (const n of ['Audio', 'MediaStatus', 'MediaProperties', 'MediaThumbnail', 'MediaPlayback', 'MediaTimeline'])
  window['wallpaperRegister' + n + 'Listener'] = f => { CB[n] = f; };
const emit = (n, e) => { try { CB[n] && CB[n](e); } catch(err){ console.error(err); } };

/* ---------- yerel köprü: YouTube Music istekleri ve kapak resmi uygulamanın kendisinden gider (tarayıcı CORS'u aşılır) ---------- */
const NV = window.KKNative || null, pend = new Map(); let seq = 0;
window.KKN = {done(id, status, text){ const f = pend.get(id); if (f){ pend.delete(id); f({status, text}); } }};
// yerel işlemler (dosya kaydı gibi): sonucu KKN.done ile döner
function nativeDo(fn, ms){
  return new Promise(res => { const id = 'r' + (++seq); pend.set(id, res); setTimeout(() => { if (pend.delete(id)) res({status: 0, text: ''}); }, ms || 20000); try { fn(id); } catch(e){ pend.delete(id); res({status: 0, text: ''}); } });
}
function nativeCall(kind, url, body, ms){
  return new Promise(res => {
    if (!NV) return res({status: 0, text: ''});
    const id = 'r' + (++seq); pend.set(id, res);
    setTimeout(() => { if (pend.delete(id)) res({status: 0, text: ''}); }, ms || 20000);
    try { if (kind === 'post') NV.post(id, url, body || ''); else NV.image(id, url); } catch(e){ pend.delete(id); res({status: 0, text: ''}); }
  });
}
const YTM = 'https://music.youtube.com/youtubei/v1/';
if (NV){
  // motorun kendi YouTube Music söz araması da (ytm) bu yoldan geçer
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input && input.url || '';
    if (!url.startsWith(YTM)) return realFetch(input, init);
    return nativeCall('post', url, init && init.body || '').then(r => { if (!r.status) throw new TypeError('ağ hatası'); return new Response(r.text, {status: r.status}); });
  };
}

/* ---------- metin yardımcıları (motorla aynı kurallar: aynı sözü bulsun) ---------- */
const $ = id => document.getElementById(id);
const norm = s => (s || '').toLocaleLowerCase('tr').replace(/official|video|lyrics?|audio|remaster(ed)?|klip/g, ' ').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean);
const fold = s => s.replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c');
function sim(a, b){ const A = new Set(norm(a).map(fold)), B = new Set(norm(b).map(fold)); if (!A.size || !B.size) return 0; let n = 0; A.forEach(x => { if (B.has(x)) n++; }); return n / Math.max(A.size, B.size); }
const cleanTitle = s => (s || '')
  .replace(/\s*[([][^)\]]*(official|video|audio|lyric|lyrics|klip|remaster|hd|4k|mv|visuali[sz]er|live|söz)[^)\]]*[)\]]/gi, '')
  .replace(/\s+(ft\.?|feat\.?|featuring)\s.*$/i, '').replace(/\s*\|.*$/, '').trim();
const cleanArtist = s => (s || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/i, '').replace(/\s+Official$/i, '').trim();
function findAll(o, pred, out){ out = out || []; if (o && typeof o === 'object'){ if (pred(o)) out.push(o); for (const k in o) findAll(o[k], pred, out); } return out; }
const runsText = r => r ? (r.runs ? r.runs.map(x => x.text).join('') : r.simpleText || '') : '';
const durOf = s => { const m = /(?:^|[^\d:])(\d{1,2}):(\d\d)(?::(\d\d))?(?![\d:])/.exec(s || ''); return m ? (m[3] ? +m[1] * 3600 + +m[2] * 60 + +m[3] : +m[1] * 60 + +m[2]) : 0; };
const fmt = s => !isFinite(s) || s < 0 ? '0:00' : Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
const esc = s => String(s || '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
async function pool(items, n, fn){ let i = 0; await Promise.all(Array.from({length: Math.min(n, items.length)}, async () => { while (i < items.length){ const k = i++; await fn(items[k], k); } })); }

/* ---------- YouTube Music: arama ve radyo ---------- */
const YT_WEB = {clientName: 'WEB_REMIX', clientVersion: '1.20251001.01.00', hl: 'tr', gl: 'TR'};
async function ytm(ep, body){
  const r = await fetch(YTM + ep + '?prettyPrint=false', {method: 'POST', credentials: 'omit',
    headers: {'Content-Type': NV ? 'application/json' : 'text/plain;charset=UTF-8'}, body: JSON.stringify(Object.assign({context: {client: YT_WEB}}, body))});
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return await r.json();
}
const bigThumb = u => (u || '').replace(/=w\d+-h\d+(-[^=]*)?$/, '=w226-h226-l90-rj');
const lastThumb = o => { const t = findAll(o, x => typeof x.url === 'string' && x.width); return t.length ? bigThumb(t[t.length - 1].url) : ''; };
const KIND = /^(şarkı|song|video|bölüm|episode|sanatçı|artist|albüm|album|single|ep|oynatma listesi|playlist|profil|profile|podcast)$/i;
function parseSearchItem(it){
  const cols = (it.flexColumns || []).map(c => runsText((c.musicResponsiveListItemFlexColumnRenderer || {}).text));
  const fixed = (it.fixedColumns || []).map(c => runsText((c.musicResponsiveListItemFixedColumnRenderer || {}).text));
  let vid = it.playlistItemData && it.playlistItemData.videoId;
  if (!vid){
    const r0 = ((((it.flexColumns || [])[0] || {}).musicResponsiveListItemFlexColumnRenderer || {}).text || {}).runs;
    const we = r0 && r0[0] && r0[0].navigationEndpoint && r0[0].navigationEndpoint.watchEndpoint; vid = we && we.videoId;
  }
  if (!vid || !cols[0]) return null;
  const type = (findAll(it, o => typeof o.musicVideoType === 'string')[0] || {}).musicVideoType || '';
  if (/PODCAST|EPISODE/.test(type)) return null;
  const parts = cols.slice(1).join(' • ').split(/\s+•\s+/).map(s => s.trim()).filter(Boolean);
  let kind = ''; if (parts.length && KIND.test(parts[0])) kind = parts.shift();
  if (/^(bölüm|episode|podcast|sanatçı|artist|albüm|album|oynatma listesi|playlist|profil|profile)$/i.test(kind)) return null;
  return {vid, title: cols[0], artist: parts[0] && !/^\d/.test(parts[0]) ? parts[0] : '', dur: durOf(parts.concat(fixed).join(' • ')), thumb: lastThumb(it.thumbnail), type};
}
function parseRadio(j){
  return findAll(j, o => o.playlistPanelVideoRenderer).map(x => {
    const v = x.playlistPanelVideoRenderer; if (!v.videoId) return null;
    const by = runsText(v.longBylineText || v.shortBylineText).split(/\s+•\s+/)[0].trim();
    return {vid: v.videoId, title: runsText(v.title), artist: by, dur: durOf(runsText(v.lengthText)), thumb: lastThumb(v.thumbnail),
      type: (findAll(v, o => typeof o.musicVideoType === 'string')[0] || {}).musicVideoType || ''};
  }).filter(Boolean);
}
// şarkı süzgeci (YouTube Music'in "Şarkılar" sekmesi); boş dönerse süzgeçsiz arama (şarkılar ve videolar)
const SONG_FILTERS = ['EgWKAQIIAWoMEA4QChADEAQQCRAF', 'EgWKAQIIAWoKEAkQBRAKEAMQBA==', null];
async function ytSearch(q){
  let last = null;
  for (const params of SONG_FILTERS){
    try {
      const j = await ytm('search', params ? {query: q, params} : {query: q});
      const seen = new Set(), out = [];
      findAll(j, o => o.musicResponsiveListItemRenderer).forEach(x => { const t = parseSearchItem(x.musicResponsiveListItemRenderer); if (t && !seen.has(t.vid)){ seen.add(t.vid); out.push(t); } });
      if (out.length){
        // süzgeçsiz sonuçta önce katalog şarkıları, sonra resmî klipler, sonra diğer videolar
        const rank = t => t.type.endsWith('_ATV') ? 0 : t.type.endsWith('_OMV') ? 1 : 2;
        return out.map((t, i) => [t, i]).sort((a, b) => rank(a[0]) - rank(b[0]) || a[1] - b[1]).map(x => x[0]).slice(0, 18);
      }
      last = null;
    } catch(e){ last = e; }
  }
  if (last) throw last;
  return [];
}

/* ---------- zamanlı söz denetimi: LRCLIB, yoksa lrcmux ---------- */
// sonuç: {t, a} (motora verilecek şarkı adı ve sanatçı: aynı aramayla aynı sözü bulur), null (söz yok), undefined (servise ulaşılamadı)
const LY = new Map();
try { const s = JSON.parse(localStorage.getItem('kkm-ly') || '{}'); for (const k in s) LY.set(k, s[k]); } catch(e){}
function lySave(){ try { const o = {}; [...LY.entries()].slice(-500).forEach(([k, v]) => { o[k] = v; }); localStorage.setItem('kkm-ly', JSON.stringify(o)); } catch(e){} }
async function getJson(url, ms){
  const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), ms);
  try { const r = await fetch(url, {signal: ctl.signal}); return {status: r.status, json: r.ok ? await r.json() : null}; }
  finally { clearTimeout(to); }
}
function candsOf(tr){
  const t0 = cleanTitle(tr.title), a0 = cleanArtist(tr.artist), c = [], sp = t0.split(/\s[-–—]\s/);
  if (sp.length >= 2) c.push({t: sp.slice(1).join(' - ').trim(), a: sp[0].trim()}); // "Sanatçı - Şarkı" biçimli video başlığı
  c.push({t: t0, a: a0});
  return c;
}
async function checkLyrics(tr){
  const cands = candsOf(tr); let net = false;
  for (const q of cands){
    if (!q.t) continue;
    try {
      const r = await getJson('https://lrclib.net/api/search?' + new URLSearchParams(q.a ? {track_name: q.t, artist_name: q.a} : {track_name: q.t}), 9000);
      if (!r.json) continue; net = true;
      const ok = r.json.some(x => x.syncedLyrics && !x.instrumental &&
        2 * sim(x.trackName, q.t) + (q.a ? sim(x.artistName, q.a) : .5) - (tr.dur ? Math.min(Math.abs(x.duration - tr.dur), 30) / 30 : 0) >= 1.2);
      if (ok) return q;
    } catch(e){}
  }
  const q = cands[0];
  try {
    const p = {title: q.t, format: 'json', level: 'word'}; if (q.a) p.artist = q.a; if (tr.dur) p.duration = String(Math.round(tr.dur));
    const r = await getJson('https://api.lrcmux.dev/get?' + new URLSearchParams(p), 6000);
    if (r.status === 404) net = true;
    if (r.json){
      net = true; const k = r.json.track || {}, lines = (r.json.lines || []).filter(l => l.start != null && (l.text || '').trim());
      if (lines.length >= 4 && sim(k.title, q.t) >= .6 && !(q.a && k.artist && sim(k.artist, q.a) < .5)) return q;
    }
  } catch(e){}
  return net ? null : undefined;
}
async function lyricsFor(tr){
  if (LY.has(tr.vid)){ const v = LY.get(tr.vid); return v ? {t: v[0], a: v[1]} : null; }
  const r = await checkLyrics(tr);
  if (r !== undefined){ LY.set(tr.vid, r ? [r.t, r.a] : 0); lySave(); }
  return r;
}

/* ---------- gizli YouTube çaları ---------- */
let yt = null, ytP = null, playing = false, cur = null, errRun = 0, watch = 0;
function ensurePlayer(){
  return ytP || (ytP = new Promise((res, rej) => {
    const fail = () => { ytP = null; rej(new Error('YouTube yüklenemedi')); };
    const to = setTimeout(fail, 20000);
    window.onYouTubeIframeAPIReady = () => {
      yt = new YT.Player('yt', {width: 320, height: 180,
        playerVars: {autoplay: 1, controls: 0, disablekb: 1, fs: 0, playsinline: 1, rel: 0, iv_load_policy: 3, origin: location.origin},
        events: {onReady: () => { clearTimeout(to); res(); }, onStateChange: onYtState, onError: onYtError}});
    };
    const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { clearTimeout(to); fail(); };
    document.head.appendChild(s);
  }));
}
const ytPos = () => { try { return yt.getCurrentTime() || 0; } catch(e){ return 0; } };
const ytDur = () => { try { return yt.getDuration() || (cur && cur.dur) || 0; } catch(e){ return cur && cur.dur || 0; } };
function timeline(pos){ if (cur && yt) emit('MediaTimeline', {position: pos != null ? pos : ytPos(), duration: ytDur()}); }
// bildirim ve kilit ekranı: çalan şarkı ve durum uygulama kabuğuna bildirilir (arka planda çalma, kulaklık düğmeleri)
function mediaSync(){
  if (!NV || !NV.media) return;
  try { NV.media(cur ? JSON.stringify({title: cur.title, artist: cur.artist || '', thumb: cur.thumb || '', playing, pos: Math.round(ytPos() * 1000), dur: Math.round(ytDur() * 1000)}) : ''); } catch(e){}
}
let inBg = false;
window.KKN.bg = b => { inBg = !!b; if (!inBg){ ui(); if (playing) timeline(); } };
window.KKN.cmd = (c, a) => {
  if (!cur || !yt) return;
  try {
    if (c === 'play') yt.playVideo(); else if (c === 'pause') yt.pauseVideo();
    else if (c === 'toggle') yt.getPlayerState() === 1 ? yt.pauseVideo() : yt.playVideo();
    else if (c === 'next') next(false);
    else if (c === 'prev'){ yt.seekTo(0, true); timeline(0); mediaSync(); }
    else if (c === 'seek'){ const v = (+a || 0) / 1000; yt.seekTo(v, true); timeline(v); setTimeout(mediaSync, 300); }
  } catch(e){}
};
function onYtState(e){
  const s = e.data;
  if (s === 1){ playing = true; errRun = 0; clearTimeout(watch); emit('MediaPlayback', {state: PB.PLAYBACK_PLAYING}); timeline(); wake(); }
  else if (s === 2){ playing = false; emit('MediaPlayback', {state: PB.PLAYBACK_PAUSED}); timeline(); wake(); }
  else if (s === 3){ emit('MediaPlayback', {state: PB.PLAYBACK_PAUSED}); timeline(); } // ara belleğe alırken saat durur
  else if (s === 0){ playing = false; next(true); }
  if (s === 1 || s === 2) mediaSync();
  if (s === 1) realAudio();
  ui();
}
const bad = new Set();
function onYtError(e){
  if (!cur) return;
  const c = e.data, tr = cur; bad.add(tr.vid); clearTimeout(watch);
  const why = c === 101 || c === 150 ? 'gömmeye kapalı' : c === 100 ? 'kaldırılmış' : 'çalınamadı';
  if (++errRun > 6){ toast('Şarkılar çalınamıyor. Bağlantını kontrol edip yeniden dene.'); stop(); return; }
  toast('“' + tr.title + '” ' + why + ', atlandı');
  next(true);
}
function stop(){
  playing = false; try { yt && yt.stopVideo(); } catch(e){}
  emit('MediaPlayback', {state: PB.PLAYBACK_STOPPED}); ui(); wake(); mediaSync();
}

/* ---------- kapak: motor base64 resim ve baskın renkler bekler (tema "Otomatik" bunlarla boyar) ---------- */
async function thumbColors(url){
  try {
    let dataUrl = '';
    if (NV){ const r = await nativeCall('image', url, '', 12000); if (r.status === 200) dataUrl = r.text; }
    else { const b = await (await fetch(url)).blob(); dataUrl = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }); }
    if (!dataUrl) return null;
    const im = new Image(); await new Promise((res, rej) => { im.onload = res; im.onerror = rej; im.src = dataUrl; });
    const c = document.createElement('canvas'); c.width = c.height = 48;
    const x = c.getContext('2d'); x.drawImage(im, 0, 0, 48, 48);
    const d = x.getImageData(0, 0, 48, 48).data; let R = 0, G = 0, B = 0, n = 0, best = null, bs = -1;
    for (let i = 0; i < d.length; i += 4){
      const r1 = d[i], g1 = d[i + 1], b1 = d[i + 2], mx = Math.max(r1, g1, b1), mn = Math.min(r1, g1, b1);
      R += r1; G += g1; B += b1; n++;
      const sc = (mx ? (mx - mn) / mx : 0) * (mx / 255);
      if (sc > bs){ bs = sc; best = [r1, g1, b1]; }
    }
    const hex = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
    return {thumbnail: dataUrl, primaryColor: hex([R / n * .55, G / n * .55, B / n * .55]), secondaryColor: best ? hex(best) : null, textColor: null};
  } catch(e){ return null; }
}

/* ---------- sıra ve radyo ---------- */
let queue = [], radioTok = 0, radioP = null;
const seen = new Set();
async function playNow(tr, fromQueue){
  if (!fromQueue){ radioTok++; queue = queue.filter(x => !x.radio); tr.station = null; tr.radio = false; } // elle seçilen şarkı: radyo ondan yeniden kurulur
  cur = tr; seen.add(tr.vid); remember(tr); playing = false;
  document.body.classList.remove('empty');
  const lq = tr.lq || candsOf(tr)[0];
  emit('MediaStatus', {enabled: true});
  emit('MediaProperties', {title: lq.t, artist: lq.a, albumTitle: ''});
  emit('MediaPlayback', {state: PB.PLAYBACK_PAUSED}); // ses başlayana dek motorun saati yürümesin
  emit('MediaThumbnail', {thumbnail: '', primaryColor: null});
  renderQueue(); ui(); wake(); mediaSync();
  try { await ensurePlayer(); } catch(e){ if (cur === tr){ toast('YouTube\'a ulaşılamadı. İnternet bağlantını kontrol et.'); } return; }
  if (cur !== tr) return;
  yt.loadVideoById(tr.vid);
  clearTimeout(watch);
  watch = setTimeout(() => { if (cur === tr && !playing){ let s = -1; try { s = yt.getPlayerState(); } catch(e){} if (s === -1 || s === 5) toast('Şarkı başlamadı; ▶ düğmesine dokun.'); } }, 15000);
  if (tr.thumb) thumbColors(tr.thumb).then(t => { if (t && cur === tr) emit('MediaThumbnail', t); });
  setTimeout(() => { if (cur === tr) fillRadio(2); }, 2500);
}
function enqueue(tr){
  if (cur && cur.vid === tr.vid || queue.some(x => x.vid === tr.vid)) return toast('Zaten sırada');
  tr.radio = false;
  const i = queue.findIndex(x => x.radio); // elle eklenenler radyodan gelenlerin önüne
  if (i < 0) queue.push(tr); else queue.splice(i, 0, tr);
  renderQueue(); toast('Sıraya eklendi');
}
// radyo: çalan şarkının YouTube Music radyosu; yalnız zamanlı sözü olanlar sıraya girer
function fillRadio(want){
  if (radioP) return radioP;
  const run = async () => {
    const tok = radioTok, seed = cur; if (!seed) return;
    let st = seed.station;
    if (!st || st.i >= st.list.length){
      const j = await ytm('next', {videoId: seed.vid, playlistId: 'RDAMVM' + seed.vid, isAudioOnly: true});
      if (tok !== radioTok) return;
      st = seed.station = {list: parseRadio(j).filter(x => x.vid !== seed.vid), i: 0};
    }
    let tries = 0;
    while (queue.filter(x => x.radio).length < want && st.i < st.list.length && tries++ < 25){
      const tr = st.list[st.i++];
      if (seen.has(tr.vid) || bad.has(tr.vid) || queue.some(x => x.vid === tr.vid) || /PODCAST|EPISODE/.test(tr.type)) continue;
      const r = await lyricsFor(tr);
      if (tok !== radioTok) return;
      if (r){ tr.lq = r; tr.radio = true; tr.station = st; queue.push(tr); renderQueue(); }
    }
  };
  radioP = run().catch(() => {}).finally(() => { radioP = null; });
  return radioP;
}
async function next(auto){
  if (!queue.length && cur){
    if (!auto) toast('Radyodan sözlü şarkı aranıyor…');
    const was = cur;
    for (let k = 0; k < 2 && !queue.length && cur === was; k++) await fillRadio(1); // ilk bekleyiş başka şarkının radyosuna ait olabilir
    if (cur !== was) return;
  }
  if (queue.length) return playNow(queue.shift(), true);
  if (cur){ toast('Sırada çalınacak sözlü şarkı bulunamadı.'); stop(); }
}

/* ---------- son çalınanlar ---------- */
const HK = 'kkm-hist';
const hist = () => { try { return JSON.parse(localStorage.getItem(HK)) || []; } catch(e){ return []; } };
function remember(tr){
  const o = {vid: tr.vid, title: tr.title, artist: tr.artist, dur: tr.dur, thumb: tr.thumb, type: tr.type, lq: tr.lq || null};
  try { localStorage.setItem(HK, JSON.stringify([o, ...hist().filter(h => h.vid !== tr.vid)].slice(0, 20))); } catch(e){}
}

/* ---------- motora konum ve ses spektrumu ---------- */
// Uygulama kabuğu telefonun çaldığı sesi okuyabiliyorsa (mikrofon izni) gerçek spektrum gelir: KKN.audio.
// Gelmiyorsa (izin yok, cihaz desteklemiyor, tarayıcıda deneme) bas vuruşları kelimelerin söylendiği anlardan üretilir.
const AK = 'kkm-app'; let APPS = {real: true};
try { Object.assign(APPS, JSON.parse(localStorage.getItem(AK)) || {}); } catch(e){}
const appSave = () => { try { localStorage.setItem(AK, JSON.stringify(APPS)); } catch(e){} };
const spec = new Array(128).fill(0);
let realAt = -1e9, realAsked = false, realWarned = false;
function realAudio(){ if (NV && NV.audio && APPS.real && !realAsked){ realAsked = true; try { NV.audio(true); } catch(e){} } }
window.KKN.audio = csv => {
  const a = csv.split(','); realAt = performance.now();
  if (!playing || inBg || rnd) return;
  for (let b = 0; b < 64; b++){ const v = (+a[b] || 0) / 255; spec[b] = spec[b + 64] = v > 1 ? 1 : v; }
  emit('Audio', spec);
};
window.KKN.audioState = ok => { if (!ok && !realWarned && APPS.real){ realWarned = true; toast('Telefonun sesi okunamadı; ritim sözlerden üretiliyor.'); } };
setInterval(() => { if (inBg || rnd) return; if (playing) timeline(); uiTime(); }, 250);
// sözlerden ritim: verilen şarkı anı için spektrum (canlıda her 33 ms, kare kare renderda her kare)
function synthSpec(T, mo){
  const W = mo.words || [];
  let lo = 0, hi = W.length - 1, idx = -1;
  while (lo <= hi){ const m = (lo + hi) >> 1; if (W[m].t <= T){ idx = m; lo = m + 1; } else hi = m - 1; }
  let kick = 0, den = 0;
  for (let i = idx; i >= 0 && T - W[i].t < .9; i--){ const d = T - W[i].t; kick = Math.max(kick, Math.exp(-d * 8)); den += Math.exp(-d * 3); }
  const gap = idx >= 0 ? T - W[idx].t : 99, ahead = idx + 1 < W.length ? W[idx + 1].t - T : 99;
  if (gap > 1.2 && ahead > .4) kick = Math.max(kick, .7 * Math.exp(-(T % .5) * 8));
  const body = .2 + .1 * Math.sin(T * 1.7);
  for (let b = 0; b < 64; b++){
    const f = b / 63, n = .5 + .5 * Math.sin(b * 12.9898 + T * (3 + b * .37));
    const v = body * (1 - f * .6) + kick * (b < 5 ? .75 : b < 24 ? .42 * (1 - f) : .12) + Math.min(1, den) * (b >= 5 ? .1 : 0) + n * .05;
    spec[b] = spec[b + 64] = v < 0 ? 0 : v > 1 ? 1 : v;
  }
}
setInterval(() => {
  const mo = window.KK.motor; if (rnd || !playing || !mo || inBg || performance.now() - realAt < 400) return;
  synthSpec(mo.curT(), mo); emit('Audio', spec);
}, 33);

/* ---------- kitaplık: favoriler ve çalma listeleri ---------- */
const LK = 'kkm-lib'; let LIB = {fav: [], lists: []};
try { const o = JSON.parse(localStorage.getItem(LK)); if (o && Array.isArray(o.fav) && Array.isArray(o.lists)) LIB = o; } catch(e){}
const libSave = () => { try { localStorage.setItem(LK, JSON.stringify(LIB)); return true; } catch(e){ toast('Kaydedilemedi: telefonun depolama alanı dolu olabilir.'); return false; } };
const slim = tr => ({vid: tr.vid, title: tr.title, artist: tr.artist, dur: tr.dur, thumb: tr.thumb, type: tr.type, lq: tr.lq || null});
const isFav = vid => LIB.fav.some(t => t.vid === vid);
function toggleFav(tr){
  if (isFav(tr.vid)) LIB.fav = LIB.fav.filter(t => t.vid !== tr.vid); else LIB.fav.unshift(slim(tr));
  libSave(); toast(isFav(tr.vid) ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
}
function newList(name){
  name = (name || '').trim().slice(0, 40); if (!name) return null;
  const l = {id: 'l' + Date.now().toString(36), name, items: []}; LIB.lists.push(l); libSave(); return l;
}
function addToList(l, tr){
  if (l.items.some(t => t.vid === tr.vid)) return toast('Bu şarkı zaten “' + l.name + '” listesinde');
  l.items.push(slim(tr)); libSave(); toast('“' + l.name + '” listesine eklendi');
}
// listeden çalma: seçilen şarkı hemen çalar, devamı sıraya girer (sıra bitince yine radyo devralır)
function playList(items, i){
  if (!items.length) return;
  const all = items.map(t => Object.assign({}, t, {radio: false, station: null}));
  queue = all.slice(i + 1); closeSheets(); playNow(all[i]);
}

/* ---------- klibi video olarak kaydetme ---------- */
// Sahne (3D arka plan + yazı tuvali) tek tuvalde birleştirilip kaydedilir. Müzik sayfadan okunamaz (YouTube çaları ayrı
// bir çerçevede): uygulama kabuğu telefonun çaldığı sesi Android'in ekran kaydı izniyle yakalar ve kayıt bitince videoyla
// birleştirir. İzin verilmezse ya da cihaz desteklemiyorsa video sessiz kaydedilir. Kişisel kullanım içindir.
let rec = null;
const recAd = () => 'KinetikKlip-' + new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
const bekle = (fn, ms) => new Promise(res => { const t0 = performance.now(), f = () => { let ok = false; try { ok = fn(); } catch(e){} if (ok) res(true); else if (performance.now() - t0 > ms) res(false); else setTimeout(f, 40); }; f(); });
// Şarkının a–b saniyeleri arası kaydedilir. Görüntü uygulamanın kendi penceresinden alınır (H.264 MP4: her telefonda ve iPhone'da oynar),
// müzik ayrıca yakalanıp eklenir; cihaz desteklemiyorsa sayfanın tuvali kaydedilir (yedek yol).
async function recordClip(a, b){
  if (rec || !cur || !yt) return;
  const dur = ytDur(); a = Math.max(0, +a || 0); b = +b || 0; if (dur) b = Math.min(b, dur - .4);
  if (!(b - a >= 2)) return toast('Bitiş, başlangıçtan en az 2 saniye sonra olmalı.');
  if (b - a > 300) b = a + 300;
  closeSheets();
  let yerel = false, ses = false;
  if (NV && NV.recApp){   // görüntü uygulamanın içinden, ses doğrudan çalardan alınır: Android izni sorulmaz
    const r = await nativeDo(id => NV.recApp(id, false), 20000);
    if (r.status === 200) yerel = (r.text || '').includes('v');
    if (yerel && APPS.recSes !== false && NV.tapBegin){ ses = await tapHazir(); if (ses) try { NV.tapBegin(); } catch(e){ ses = false; } }
    if (!yerel){ toast('Uygulama içi kayıt başlatılamadı; yedek yöntemle kaydedilecek (dosya bazı telefonlarda oynamayabilir).'); await new Promise(q => setTimeout(q, 2600)); }
  } else if (NV && NV.recAudio && APPS.recSes !== false){
    toast('Müzik için Android ekran kaydı izni isteyecek; onayla.');
    ses = (await nativeDo(id => NV.recAudio(id), 90000)).status === 200;
  }
  const birak = () => { if (yerel || ses) try { NV.recStop(); } catch(e){} };
  if (!cur) return birak();
  const cvEl = $('cv'), bgEl = $('bg3');
  const mime = yerel ? null : (window.MediaRecorder && cvEl.captureStream ? ['video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) : null);
  if (!yerel && !mime){ birak(); return toast('Bu cihazda video kaydı desteklenmiyor.'); }
  rec = {stop: false, raf: 0, mr: null};
  document.body.classList.add('rec'); $('toast').hidden = true; clearTimeout(toastT);
  window.KK.dpr = Math.min(2, devicePixelRatio || 1); dispatchEvent(new Event('resize')); // kayıt boyunca tuval ekranın kendi çözünürlüğünde (fazlası belleği taşırıp çökertiyordu; video zaten en çok 1080 genişlik)
  // başlangıcın biraz öncesine sar; çalar tam başlangıç anına gelince kayıt başlar (ses ve görüntü aynı anda)
  try { yt.seekTo(Math.max(0, a - 1.6), true); yt.playVideo(); } catch(e){}
  await new Promise(r => setTimeout(r, 500));
  const hazir = await bekle(() => yt.getPlayerState() === 1 && yt.getCurrentTime() >= a - .04 && yt.getCurrentTime() < a + 3, 20000);
  if (!rec || !cur || !hazir || rec.stop){ recEnd(); birak(); return toast('Kayıt başlatılamadı.'); }
  const bitti = () => { let t = b; try { t = yt.getCurrentTime(); } catch(e){} return rec.stop || !cur || t >= b || t < a - 2 || performance.now() - w0 > (b - a) * 1600 + 8000; };
  const w0 = performance.now();
  if (yerel){
    if (ses) tapMsg('kk-tap-go');
    try { NV.recMark(); } catch(e){}
    await bekle(bitti, 1e9); tapMsg('kk-tap-off');
    const yarida = !cur; recEnd();
    if (yarida){ birak(); return toast('Kayıt yarıda kesildi.'); }
    toast('Video kaydediliyor…');
    const r = await nativeDo(id => NV.recFinish(id, recAd() + '.mp4'), 240000), [h, sesli, bilgi] = (r.text || '').split('|');
    APPS.sonKayit = 'uygulama içi kayıt · ' + r.status + ' · ' + (r.text || ''); appSave();
    if (r.status === 200) toast((sesli !== '1' && APPS.recSes !== false ? 'Video sessiz kaydedildi (ses eklenemedi)' : 'Video kaydedildi') + ' · MP4, ' + (bilgi || '') + ': Filmler › Kinetik Klip', 'Paylaş', () => { try { NV.share(h); } catch(e){} });
    else toast('Video kaydedilemedi' + (r.text ? ': ' + r.text : '.'));
    return;
  }
  // yedek yol: sahne (3D arka plan + yazı tuvali) tek tuvalde birleştirilip kaydedilir; boyut standart ve çift sayıdır
  const out = document.createElement('canvas'), k = Math.min(1, 720 / cvEl.width); out.width = Math.round(cvEl.width * k) & ~1; out.height = Math.round(cvEl.height * k) & ~1;
  const x = out.getContext('2d'), chunks = [];
  let mr;
  try { mr = new MediaRecorder(out.captureStream(30), {mimeType: mime, videoBitsPerSecond: 6e6}); }
  catch(e){ recEnd(); birak(); return toast('Video kaydı başlatılamadı.'); }
  rec.mr = mr;
  const zemin = getComputedStyle(document.documentElement).backgroundColor || '#0E0F12';
  const draw = () => {
    if (!rec) return;
    x.fillStyle = zemin; x.fillRect(0, 0, out.width, out.height);
    try { if (!bgEl.hidden) x.drawImage(bgEl, 0, 0, out.width, out.height); x.drawImage(cvEl, 0, 0, out.width, out.height); } catch(e){}
    let t = a; try { t = yt.getCurrentTime(); } catch(e){}
    $('rect').textContent = 'Kaydediliyor · ' + Math.max(0, Math.ceil(b - t)) + ' sn';
    if (bitti()){ try { mr.stop(); } catch(e){} return; }
    rec.raf = requestAnimationFrame(draw);
  };
  mr.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  mr.onerror = () => { recEnd(); birak(); toast('Video kaydı yarıda kesildi.'); };
  mr.onstop = async () => {
    const blob = new Blob(chunks, {type: mime.split(';')[0]}); recEnd();
    if (blob.size < 2000){ birak(); return toast('Video kaydedilemedi.'); }
    window.KKApp.lastClip = blob;
    const ad = recAd() + (blob.type.includes('mp4') ? '.mp4' : '.webm');
    if (!NV || !NV.saveBegin) return toast('Video hazır (' + (blob.size / 1048576).toFixed(1) + ' MB).');
    toast('Video kaydediliyor…');
    const r = await saveBlob(blob, ad);
    const [h, sesli, bilgi] = (r.text || '').split('|');
    APPS.sonKayit = 'yedek yöntem (' + mime + ') · ' + r.status + ' · ' + (r.text || ''); appSave();
    if (r.status === 200) toast((ses && sesli !== '1' ? 'Video sessiz kaydedildi (ses eklenemedi)' : 'Video kaydedildi') + ' · yedek yöntem, ' + (blob.type.includes('mp4') ? 'MP4' : 'WebM') + (bilgi === 'x' ? ', bu telefon dosyayı açamıyor' : bilgi ? ', ' + bilgi : '') + ': Filmler › Kinetik Klip', 'Paylaş', () => { try { NV.share(h); } catch(e){} });
    else toast(r.status === 403 ? 'Video kaydedilemedi: depolama izni verilmedi.' : 'Video kaydedilemedi.');
  };
  $('recbar').hidden = false; mr.start(1000); if (ses) try { NV.recMark(); } catch(e){} rec.raf = requestAnimationFrame(draw);
}
/* ---------- kare kare render (ekran kaydı yok) ----------
   1) Ses: seçilen ses dosyasından okunur ya da bölüm bir kez çalınıp çalardan alınır (görüntü bu sırada kaydedilmez).
   2) Görüntü: motorun saati durdurulur, her kare şarkının tam anına göre tek tek çizilir ve telefonun video kodlayıcısına
      (WebCodecs, H.264) verilir; telefon yavaşsa render uzar ama kare kaçmaz, ses ve görüntü aynı zamandan çıkar.
   3) Uygulama kabuğu sesi videoya ekleyip Filmler › Kinetik Klip'e kaydeder. */
let rnd = null, recFile = null;
const renderOk = () => !!(window.VideoEncoder && window.VideoFrame && window.Mp4Muxer);
// ses dosyasını 44,1 kHz stereo 16 bit'e çevirip a–b aralığını kes
async function sesDosyasi(file, a, b){
  try {
    const buf = await file.arrayBuffer(), AC = window.AudioContext || window.webkitAudioContext, ctx = new AC();
    const dec = await ctx.decodeAudioData(buf); try { ctx.close(); } catch(e){}
    const n = Math.max(1, Math.round((b - a) * 44100)), off = new OfflineAudioContext(2, n, 44100), src = off.createBufferSource();
    src.buffer = dec; src.connect(off.destination); src.start(0, Math.max(0, a), b - a);
    const r = await off.startRendering(), L0 = r.getChannelData(0), R0 = r.numberOfChannels > 1 ? r.getChannelData(1) : L0;
    const pcm = new Int16Array(n * 2); for (let i = 0; i < n; i++){ pcm[i * 2] = Math.max(-1, Math.min(1, L0[i])) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, R0[i])) * 32767; }
    return {pcm, dur: dec.duration};
  } catch(e){ return null; }
}
// seçilen dosyanın sesinden bir karenin spektrumu (64 bant, 40 Hz – 16 kHz, logaritmik)
const FFTN = 2048, HANN = new Float32Array(FFTN).map((_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (FFTN - 1)));
function fftMag(re, im){
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++){ let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j){ [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1){ const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len){ let cr = 1, ci = 0; for (let k = 0; k < len / 2; k++){ const ar = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, ai = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
      re[i + k + len / 2] = re[i + k] - ar; im[i + k + len / 2] = im[i + k] - ai; re[i + k] += ar; im[i + k] += ai; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } } }
}
function pcmSpec(pcm, t){
  const c = Math.round(t * 44100) - FFTN / 2, re = new Float32Array(FFTN), im = new Float32Array(FFTN);
  for (let i = 0; i < FFTN; i++){ const k = (c + i) * 2; re[i] = k >= 0 && k + 1 < pcm.length ? (pcm[k] + pcm[k + 1]) / 65534 * HANN[i] : 0; }
  fftMag(re, im);
  for (let bnd = 0; bnd < 64; bnd++){
    const f0 = 40 * Math.pow(400, bnd / 64), f1 = 40 * Math.pow(400, (bnd + 1) / 64), i0 = Math.max(1, Math.floor(f0 * FFTN / 44100)), i1 = Math.max(i0 + 1, Math.ceil(f1 * FFTN / 44100));
    let m = 0; for (let i = i0; i < i1 && i < FFTN / 2; i++) m = Math.max(m, Math.hypot(re[i], im[i]));
    const db = 20 * Math.log10(m / (FFTN / 4) + 1e-9), v = (db + 58) / 52;
    spec[bnd] = spec[bnd + 64] = v < 0 ? 0 : v > 1 ? 1 : v;
  }
}
// sesi uygulama kabuğuna parça parça ver (videoya kayıt sonunda eklenir)
async function sesYolla(pcm){
  try { NV.tapBegin(); } catch(e){ return false; }
  const u8 = new Uint8Array(pcm.buffer), N = 288000;
  for (let o = 0; o < u8.length; o += N){ let s2 = ''; const part = u8.subarray(o, o + N); for (let i = 0; i < part.length; i += 8192) s2 += String.fromCharCode.apply(null, part.subarray(i, i + 8192)); try { NV.tapPcm(btoa(s2)); } catch(e){ return false; } if (o % (N * 8) === 0) await new Promise(r => setTimeout(r, 0)); }
  return true;
}
async function renderClip(a, b){
  if (rec || rnd || !cur || !yt) return;
  if (!renderOk()) return toast('Bu telefonda kare kare render desteklenmiyor; canlı kayıt yöntemini kullan.');
  const dur = ytDur(); a = Math.max(0, +a || 0); b = +b || 0; if (dur) b = Math.min(b, dur - .4);
  if (!(b - a >= 2)) return toast('Bitiş, başlangıçtan en az 2 saniye sonra olmalı.');
  if (b - a > 300) b = a + 300;
  closeSheets();
  const fps = 30, N = Math.round((b - a) * fps), cvEl = $('cv'), bgEl = $('bg3');
  rnd = {stop: false}; document.body.classList.add('rec'); $('toast').hidden = true; clearTimeout(toastT); $('recbar').hidden = false;
  const durum = t => { $('rect').textContent = t; };
  const bitir = (msg, act, fn) => { if (window.requestAnimationFrame !== rAF && typeof birak2 === 'function') birak2(); $('recbar').hidden = true; document.body.classList.remove('rec'); rnd = null; window.KK.dpr = 0; dispatchEvent(new Event('resize')); wake(); if (msg) toast(msg, act, fn); };
  // ses alınırken motor durur (kareler çizilmez): telefon yalnız çalara çalışsın, ses kesilip gelmesin
  const rAF = window.requestAnimationFrame, cAF = window.cancelAnimationFrame; let q = [];
  window.requestAnimationFrame = cb => { q.push(cb); return q.length; }; window.cancelAnimationFrame = () => {};
  const birak2 = () => { window.requestAnimationFrame = rAF; window.cancelAnimationFrame = cAF; const k2 = q; q = []; k2.forEach(cb => rAF(cb)); };
  // 1) ses
  let pcm = null, snaps = null, ses = false;
  try { yt.pauseVideo(); } catch(e){}
  if (recFile){
    durum('Ses dosyası okunuyor…');
    const r = await sesDosyasi(recFile, a, b);
    if (r){ pcm = r.pcm; if (dur && Math.abs(r.dur - dur) > 4) toast('Ses dosyasının süresi şarkıdan farklı (' + fmt(r.dur) + ' / ' + fmt(dur) + '); ses kayık olabilir.'); }
    else toast('Ses dosyası okunamadı; ses çalardan alınacak.');
  }
  if (rnd.stop) return bitir('Render durduruldu.');
  if (pcm){ ses = NV && NV.tapPcm ? await sesYolla(pcm) : false; }
  else if (APPS.recSes !== false && NV && NV.tapBegin){
    ses = await tapHazir();
    if (ses){
      snaps = [];
      try { yt.seekTo(Math.max(0, a - 1.6), true); yt.playVideo(); } catch(e){}
      await new Promise(r => setTimeout(r, 500));
      const hazir = await bekle(() => yt.getPlayerState() === 1 && yt.getCurrentTime() >= a - .04 && yt.getCurrentTime() < a + 3, 20000);
      if (!hazir || rnd.stop){ try { yt.pauseVideo(); } catch(e){} tapMsg('kk-tap-off'); try { NV.recStop(); } catch(e){} return bitir(rnd && rnd.stop ? 'Render durduruldu.' : 'Ses alınamadı: çalar başlamadı.'); }
      try { NV.tapBegin(); if (NV.tapOrigin) NV.tapOrigin(a); } catch(e){} tapMsg('kk-tap-go');
      const w0 = performance.now();
      await bekle(() => { const t = ytPos(); durum('1/2 · Ses alınıyor · ' + Math.max(0, Math.ceil(b - t)) + ' sn'); if (performance.now() - realAt > 400 && window.KK.motor) synthSpec(t, window.KK.motor); snaps.push([t, spec.slice(0, 64)]); return rnd.stop || t >= b || t < a - 2 || performance.now() - w0 > (b - a) * 1600 + 8000; }, 1e9);
      tapMsg('kk-tap-off'); try { yt.pauseVideo(); } catch(e){}
      if (rnd.stop){ try { NV.recStop(); } catch(e){} return bitir('Render durduruldu.'); }
    }
  }
  // 2) görüntü: kodlayıcı
  window.KK.dpr = Math.min(2, devicePixelRatio || 1); dispatchEvent(new Event('resize'));
  await new Promise(r => setTimeout(r, 300));
  const k = Math.min(1, 1080 / Math.min(cvEl.width, cvEl.height)), W = Math.round(cvEl.width * k) & ~1, H = Math.round(cvEl.height * k) & ~1;
  let cfg = null;
  for (const codec of ['avc1.640028', 'avc1.4D4028', 'avc1.42E028', 'avc1.42E01F']){
    const c = {codec, width: W, height: H, bitrate: W * H > 1.5e6 ? 10e6 : 6e6, framerate: fps, avc: {format: 'avc'}};
    try { if ((await VideoEncoder.isConfigSupported(c)).supported){ cfg = c; break; } } catch(e){}
  }
  if (!cfg){ try { NV.recStop(); } catch(e){} return bitir('Bu telefonun video kodlayıcısı bu boyutu desteklemiyor.'); }
  const muxer = new Mp4Muxer.Muxer({target: new Mp4Muxer.ArrayBufferTarget(), video: {codec: 'avc', width: W, height: H, frameRate: fps}, fastStart: 'in-memory', firstTimestampBehavior: 'offset'});
  let hata = null;
  const enc = new VideoEncoder({output: (ch, meta) => { try { muxer.addVideoChunk(ch, meta); } catch(e){ hata = e; } }, error: e => { hata = e; }});
  try { enc.configure(cfg); } catch(e){ try { NV.recStop(); } catch(_){} return bitir('Video kodlayıcı başlatılamadı.'); }
  const out = document.createElement('canvas'); out.width = W; out.height = H; const x = out.getContext('2d');
  const zemin = getComputedStyle(document.documentElement).backgroundColor || '#0E0F12';
  // sanal saat: motor (performance.now) ve kare istekleri (requestAnimationFrame) bizim adımımızla ilerler; GSAP elle sürülür
  const pnow = performance.now.bind(performance);
  let vt = pnow(), gt = gsap.ticker.time;
  performance.now = () => vt;
  gsap.ticker.remove(gsap.updateRoot);
  const mo = window.KK.motor;
  emit('MediaPlayback', {state: PB.PLAYBACK_PLAYING}); emit('MediaTimeline', {position: a, duration: ytDur()});
  let snapI = 0;
  try {
    for (let i = 0; i < N && !rnd.stop && !hata; i++){
      vt += 1000 / fps; gt += 1 / fps; const T = a + (i + 1) / fps;
      if (i % 30 === 0) emit('MediaTimeline', {position: T, duration: ytDur()});   // kayma birikmesin
      // müziğe tepki: dosyanın sesi, ses alınırken kaydedilen spektrum ya da sözlerden ritim
      if (pcm) pcmSpec(pcm, T - a);
      else if (snaps && snaps.length){ while (snapI + 1 < snaps.length && snaps[snapI + 1][0] <= T) snapI++; const sv = snaps[snapI][1]; for (let bb = 0; bb < 64; bb++) spec[bb] = spec[bb + 64] = sv[bb]; }
      else if (mo) synthSpec(T, mo);
      emit('Audio', spec);
      gsap.updateRoot(gt);
      const cbs = q; q = []; for (const cb of cbs){ try { cb(vt); } catch(e){} }
      x.fillStyle = zemin; x.fillRect(0, 0, W, H);
      try { if (!bgEl.hidden && bgEl.style.display !== 'none') x.drawImage(bgEl, 0, 0, W, H); if (cvEl.style.visibility !== 'hidden') x.drawImage(cvEl, 0, 0, W, H); } catch(e){}
      const fr = new VideoFrame(out, {timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps)});
      enc.encode(fr, {keyFrame: i % (fps * 2) === 0}); fr.close();
      while (enc.encodeQueueSize > 3 && !hata) await new Promise(r => setTimeout(r, 4));
      if (i % 3 === 0){ durum((snaps || pcm ? '2/2 · ' : '') + 'Render · %' + Math.floor(i / N * 100) + ' · dokununca durur'); await new Promise(r => setTimeout(r, 0)); }
    }
    if (!hata) await enc.flush();
  } catch(e){ hata = e; }
  // gerçek saate dön (geri gitmesin: render gerçek zamandan hızlıysa aradaki fark eklenir)
  const fark = Math.max(0, vt - pnow()); performance.now = () => pnow() + fark;
  gsap.ticker.add(gsap.updateRoot); birak2();
  setTimeout(timeline, 600);   // çalarla yeniden eşitle
  try { enc.close(); } catch(e){}
  emit('MediaPlayback', {state: PB.PLAYBACK_PAUSED}); timeline();
  if (rnd.stop || hata){ try { NV.recStop(); } catch(e){} return bitir(rnd.stop ? 'Render durduruldu.' : 'Render yarıda kaldı: ' + String(hata && hata.message || hata).slice(0, 80)); }
  muxer.finalize();
  const blob = new Blob([muxer.target.buffer], {type: 'video/mp4'});
  window.KKApp.lastClip = blob;
  if (!NV || !NV.saveBegin) return bitir('Video hazır (' + (blob.size / 1048576).toFixed(1) + ' MB).');
  durum('Video kaydediliyor…');
  const r = await saveBlob(blob, recAd() + '.mp4');
  const [h, sesli, bilgi] = (r.text || '').split('|');
  APPS.sonKayit = 'kare kare render (' + cfg.codec + ', ' + W + '×' + H + ', ses: ' + (pcm ? 'dosya' : ses ? 'çalar' : 'yok') + ') · ' + r.status + ' · ' + (r.text || ''); appSave();
  if (r.status === 200) bitir((ses && sesli !== '1' ? 'Video sessiz kaydedildi (ses eklenemedi)' : 'Video kaydedildi') + ' · MP4 ' + W + '×' + H + (bilgi && bilgi !== 'x' ? ', ' + bilgi : '') + ': Filmler › Kinetik Klip', 'Paylaş', () => { try { NV.share(h); } catch(e){} });
  else bitir(r.status === 403 ? 'Video kaydedilemedi: depolama izni verilmedi.' : 'Video kaydedilemedi.');
}
// çaların çerçevesine haber: ses oradan okunur (uygulama kabuğu çerçeveye küçük bir betik ekler)
const tapMsg = m => { try { yt.getIframe().contentWindow.postMessage(m, '*'); } catch(e){} };
function tapHazir(){
  return new Promise(res => {
    const son = ok => { removeEventListener('message', f); clearTimeout(t); res(ok); };
    const f = e => { if (e.data && typeof e.data === 'object' && 'kkTap' in e.data) son(!!e.data.kkTap); };
    const t = setTimeout(() => son(false), 2500);
    addEventListener('message', f); tapMsg('kk-tap-prep');
  });
}
function recEnd(){
  if (rec && rec.raf) cancelAnimationFrame(rec.raf);
  rec = null; $('recbar').hidden = true; document.body.classList.remove('rec');
  window.KK.dpr = 0; dispatchEvent(new Event('resize')); wake();
}
// "1:05" ya da "65" → saniye
const sureOku = v => { const p = String(v).trim().split(':').map(q => parseFloat(q.replace(',', '.'))); if (p.some(q => !isFinite(q))) return NaN; return p.length > 1 ? p[0] * 60 + p[1] : p[0]; };
// dosya uygulama kabuğuna parça parça (base64) aktarılır
async function saveBlob(blob, name){
  const b = await nativeDo(id => NV.saveBegin(id, name, blob.type), 15000);
  if (b.status !== 200) return b;
  const h = b.text, N = 262144 * 3;
  for (let o = 0; o < blob.size; o += N){
    const part = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob.slice(o, o + N)); });
    const c = await nativeDo(id => NV.saveChunk(id, h, part.slice(part.indexOf(',') + 1)), 20000);
    if (c.status !== 200){ nativeDo(id => NV.saveEnd(id, h, false), 5000); return c; }
  }
  return nativeDo(id => NV.saveEnd(id, h, true), 90000); // sesle birleştirme burada yapılır
}

/* ---------- arayüz ---------- */
const ICON_PLAY = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.6v14.8a.7.7 0 001.07.6l11.6-7.4a.7.7 0 000-1.2L8.07 4a.7.7 0 00-1.07.6z"/></svg>';
const ICON_PAUSE = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/></svg>';
const ICON_PLUS = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
const ICON_X = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
let toastT, hideT, seeking = false;
function toast(m, label, fn){
  const t = $('toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT);
  if (label){ const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onclick = () => { t.hidden = true; fn(); }; t.appendChild(b); }
  toastT = setTimeout(() => { t.hidden = true; }, label ? 15000 : 4200);
}
const SHEETS = ['res', 'que', 'lib', 'setp'];
const sheetOpen = () => SHEETS.some(s => !$(s).hidden);
function openSheet(id){ SHEETS.forEach(s => { $(s).hidden = s !== id; }); $('bq').classList.toggle('on', id === 'que'); $('bs').classList.toggle('on', id === 'setp'); $('bl').classList.toggle('on', id === 'lib'); wake(); }
function closeSheets(){ openSheet(null); }
function wake(){
  document.body.classList.add('ui-on'); clearTimeout(hideT);
  hideT = setTimeout(() => { if (cur && playing && !sheetOpen() && document.activeElement !== $('q')) document.body.classList.remove('ui-on'); else if (cur && playing) wake(); }, 4500);
}
function ui(){
  $('bp').innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
  $('bp').setAttribute('aria-label', playing ? 'Duraklat' : 'Oynat');
  $('bp').disabled = !cur; $('bn').disabled = !cur; $('seek').disabled = !cur;
  const n = queue.length; $('qn').hidden = !n; $('qn').textContent = n;
  uiTime();
}
function uiTime(){
  if (!cur || !yt) return;
  const d = ytDur(), p = ytPos();
  $('seek').max = d || 1; if (!seeking) $('seek').value = p;
  if (!seeking) $('time').textContent = fmt(p) + ' / ' + fmt(d);
}
function rowHtml(tr, extra){
  const sub = [tr.artist, tr.dur ? fmt(tr.dur) : ''].filter(Boolean).join(' · ');
  return (tr.thumb ? '<img src="' + esc(tr.thumb) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '<span class="ph"></span>') +
    '<div class="tx"><div class="t1">' + esc(tr.title) + '</div><div class="t2">' + (tr.radio ? '<span class="tag">Radyo</span>' : '') + esc(sub) + '</div></div>' + (extra || '');
}
function listInto(el, list, opt){
  list.forEach(tr => {
    const r = document.createElement('div'); r.className = 'row' + (opt.cur && cur && cur.vid === tr.vid ? ' cur' : '');
    r.innerHTML = rowHtml(tr, opt.btn ? '<button class="ib" type="button" aria-label="' + opt.label + '">' + opt.btn + '</button>' : '');
    r.addEventListener('click', e => { if (e.target.closest('button')) opt.onBtn(tr); else opt.onTap(tr); });
    el.appendChild(r);
  });
}
function renderRes(s){
  const el = $('res'); el.innerHTML = '';
  if (s.title){ const h = document.createElement('h3'); h.textContent = s.title; el.appendChild(h); }
  listInto(el, s.list || [], {btn: ICON_PLUS, label: 'Sıraya ekle', cur: true, onTap: tr => { closeSheets(); $('q').blur(); playNow(tr); }, onBtn: enqueue});
  if (s.busy || s.note){ const n = document.createElement('div'); n.className = 'note'; n.innerHTML = (s.busy ? '<span class="spin"></span>' : '') + (s.note || ''); el.appendChild(n); }
}
function renderQueue(){
  const el = $('que'); el.innerHTML = '';
  if (cur){
    const h = document.createElement('h3'); h.textContent = 'Şimdi çalıyor'; el.appendChild(h);
    const r = document.createElement('div'); r.className = 'row'; r.innerHTML = rowHtml(cur); el.appendChild(r);
    const a = document.createElement('div'); a.className = 'acts';
    const mk = (txt, fn, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = txt; if (on) b.className = 'on'; b.onclick = fn; a.appendChild(b); return b; };
    mk(isFav(cur.vid) ? 'Favorilerde' : 'Favorilere ekle', () => { toggleFav(cur); renderQueue(); }, isFav(cur.vid));
    mk('Listeye ekle', () => { libView = {k: 'pick', tr: cur}; renderLib(); openSheet('lib'); });
    mk('Video kaydet', () => { libView = {k: 'rec'}; renderLib(); openSheet('lib'); });
    el.appendChild(a);
  }
  const h = document.createElement('h3'); h.innerHTML = '<span>Sırada</span>'; el.appendChild(h);
  if (queue.length) listInto(el, queue, {btn: ICON_X, label: 'Sıradan çıkar', onTap: tr => { queue = queue.filter(x => x !== tr); closeSheets(); playNow(tr, true); },
    onBtn: tr => { queue = queue.filter(x => x !== tr); seen.add(tr.vid); renderQueue(); if (cur && !queue.some(x => x.radio)) fillRadio(2); }});
  else { const n = document.createElement('div'); n.className = 'note'; n.innerHTML = cur ? '<span class="spin"></span>Radyodan sözlü şarkılar aranıyor…' : 'Sıra boş. Bir şarkı çalınca devamı YouTube Music radyosundan gelir.'; el.appendChild(n); }
  ui();
}
const ICON_HEART = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 20s-7-4.4-7-9.6A3.9 3.9 0 0112 8a3.9 3.9 0 017 2.4C19 15.6 12 20 12 20z"/></svg>';
const ICON_LIST = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 7h14M5 12h14M5 17h9"/></svg>';
let libView = {k: 'root'};
function renderLib(){
  const el = $('lib'), v = libView; el.innerHTML = '';
  const head = (txt, back) => { const h = document.createElement('h3'); const sp = document.createElement('span'); sp.textContent = txt; h.appendChild(sp);
    if (back){ const b = document.createElement('button'); b.type = 'button'; b.textContent = back.t; b.onclick = back.fn; h.appendChild(b); } el.appendChild(h); };
  const note = html => { const n = document.createElement('div'); n.className = 'note'; n.innerHTML = html; el.appendChild(n); };
  const folder = (icon, name, n, fn) => { const r = document.createElement('div'); r.className = 'row';
    r.innerHTML = '<span class="ph ic">' + icon + '</span><div class="tx"><div class="t1">' + esc(name) + '</div><div class="t2">' + n + ' şarkı</div></div>'; r.onclick = fn; el.appendChild(r); };
  const form = fn => { const f = document.createElement('form'); f.className = 'newl'; f.autocomplete = 'off';
    f.innerHTML = '<input type="text" maxlength="40" placeholder="Yeni liste adı" aria-label="Yeni liste adı"><button type="submit">Oluştur</button>';
    f.onsubmit = e => { e.preventDefault(); const inp = f.querySelector('input'), l = newList(inp.value); inp.blur(); if (l) fn(l); else toast('Listeye bir ad yaz.'); }; el.appendChild(f); };
  const root = () => { libView = {k: 'root'}; renderLib(); };
  if (v.k === 'root'){
    head('Kitaplık');
    folder(ICON_HEART, 'Favoriler', LIB.fav.length, () => { libView = {k: 'fav'}; renderLib(); });
    LIB.lists.forEach(l => folder(ICON_LIST, l.name, l.items.length, () => { libView = {k: 'list', id: l.id}; renderLib(); }));
    form(l => { libView = {k: 'list', id: l.id}; renderLib(); });
  } else if (v.k === 'fav' || v.k === 'list'){
    const l = v.k === 'list' ? LIB.lists.find(x => x.id === v.id) : null;
    if (v.k === 'list' && !l) return root();
    const items = l ? l.items : LIB.fav;
    head(l ? l.name : 'Favoriler', {t: 'Kitaplık', fn: root});
    if (items.length){
      const a = document.createElement('div'); a.className = 'acts';
      const all = document.createElement('button'); all.type = 'button'; all.textContent = 'Tümünü çal'; all.onclick = () => playList(items, 0); a.appendChild(all);
      if (l){ const d = document.createElement('button'); d.type = 'button'; d.textContent = v.sure ? 'Silmek için yeniden dokun' : 'Listeyi sil';
        d.onclick = () => { if (!v.sure){ v.sure = true; renderLib(); return; } LIB.lists = LIB.lists.filter(x => x !== l); libSave(); root(); }; a.appendChild(d); }
      el.appendChild(a);
      listInto(el, items, {btn: ICON_X, label: 'Listeden çıkar', cur: true, onTap: tr => playList(items, items.indexOf(tr)),
        onBtn: tr => { if (l) l.items = l.items.filter(t => t !== tr); else LIB.fav = LIB.fav.filter(t => t !== tr); libSave(); renderLib(); }});
    } else {
      note(l ? 'Bu liste boş. Bir şarkı çalarken Sıra panelinden <b>Listeye ekle</b>\'ye dokun.' : 'Henüz favorin yok. Bir şarkı çalarken Sıra panelinden <b>Favorilere ekle</b>\'ye dokun.');
      if (l){ const a = document.createElement('div'); a.className = 'acts'; const d = document.createElement('button'); d.type = 'button'; d.textContent = 'Listeyi sil';
        d.onclick = () => { LIB.lists = LIB.lists.filter(x => x !== l); libSave(); root(); }; a.appendChild(d); el.appendChild(a); }
    }
  } else if (v.k === 'pick'){
    head('Listeye ekle', {t: 'Vazgeç', fn: () => { closeSheets(); }});
    const done = l => { addToList(l, v.tr); closeSheets(); };
    LIB.lists.forEach(l => folder(ICON_LIST, l.name, l.items.length, () => done(l)));
    if (!LIB.lists.length) note('Henüz listen yok. Aşağıdan bir ad yazıp oluştur; şarkı o listeye eklenir.');
    form(done);
  } else if (v.k === 'rec'){
    head('Video kaydet', {t: 'Vazgeç', fn: () => { closeSheets(); }});
    const sesVar = !!(NV && NV.recAudio);
    note('Şarkının seçtiğin iki an arasındaki bölümü dikey video olarak kaydedilir. Görüntü ve müzik uygulamanın içinden alınır; Android izin sormaz, bildirimler ve başka uygulamalar videoya girmez.' + ' Kayıt boyunca uygulamadan çıkma. Erken bitirmek için ekrana dokun.');
    if (sesVar){
      const row = document.createElement('label'); row.className = 'set';
      const nm = document.createElement('span'); nm.textContent = 'Müziği de kaydet'; row.appendChild(nm);
      const inp = document.createElement('input'); inp.type = 'checkbox'; inp.id = 'rec-ses'; inp.checked = APPS.recSes !== false;
      inp.addEventListener('input', () => { APPS.recSes = inp.checked; appSave(); }); row.appendChild(inp); el.appendChild(row);
    }
    if (APPS.sonKayit){ let c = ''; try { c = NV && NV.cihaz ? ' · ' + NV.cihaz() : ''; } catch(e){} note('Son kayıt: ' + APPS.sonKayit + c); }
    let simdi = 0; try { simdi = yt.getCurrentTime() || 0; } catch(e){}
    const alan = (ad, id, deger) => { const row = document.createElement('label'); row.className = 'set';
      const nm = document.createElement('span'); nm.textContent = ad; row.appendChild(nm);
      const inp = document.createElement('input'); inp.type = 'text'; inp.inputMode = 'numeric'; inp.id = id; inp.value = fmt(deger); inp.setAttribute('aria-label', ad + ' (dakika:saniye)'); inp.style.cssText = 'width:84px;text-align:center';
      const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Şu an'; b.onclick = e => { e.preventDefault(); try { inp.value = fmt(yt.getCurrentTime() || 0); } catch(_){} };
      row.appendChild(inp); row.appendChild(b); el.appendChild(row); return inp; };
    const iA = alan('Başlangıç', 'rec-a', simdi), iB = alan('Bitiş', 'rec-b', Math.min(simdi + 30, Math.max(simdi + 2, ytDur() - .5 || simdi + 30)));
    if (renderOk()){
      const row = document.createElement('label'); row.className = 'set';
      const nm = document.createElement('span'); nm.textContent = recFile ? 'Ses dosyası: ' + recFile.name : 'Ses dosyası (isteğe bağlı, en sağlam ses)'; row.appendChild(nm);
      const fi = document.createElement('input'); fi.type = 'file'; fi.accept = 'audio/*'; fi.style.cssText = 'max-width:140px';
      fi.addEventListener('change', () => { recFile = fi.files && fi.files[0] || null; nm.textContent = recFile ? 'Ses dosyası: ' + recFile.name : 'Ses dosyası (isteğe bağlı, en sağlam ses)'; }); row.appendChild(fi);
      if (recFile){ const x0 = document.createElement('button'); x0.type = 'button'; x0.textContent = 'Kaldır'; x0.onclick = e => { e.preventDefault(); recFile = null; fi.value = ''; nm.textContent = 'Ses dosyası (isteğe bağlı, en sağlam ses)'; }; row.appendChild(x0); }
      el.appendChild(row);
      note('Kare kare render: ekran kaydı kullanılmaz, her kare tek tek çizilir; kare kaçmaz, ses ve görüntü tam oturur. Ses dosyası seçmezsen bölüm önce bir kez çalınıp sesi alınır. Telefon yavaşsa render biraz sürer.');
    }
    const a = document.createElement('div'); a.className = 'acts';
    if (renderOk()){ const rb = document.createElement('button'); rb.type = 'button'; rb.textContent = 'Kare kare render (önerilen)';
      rb.onclick = () => { const x0 = sureOku(iA.value), y0 = sureOku(iB.value); if (!isFinite(x0) || !isFinite(y0)) return toast('Süreyi dakika:saniye olarak yaz, örneğin 1:05.'); renderClip(x0, y0); }; a.appendChild(rb); }
    const kay = document.createElement('button'); kay.type = 'button'; kay.textContent = renderOk() ? 'Canlı kaydet (eski yöntem)' : 'Bu aralığı kaydet';
    kay.onclick = () => { const x = sureOku(iA.value), y = sureOku(iB.value); if (!isFinite(x) || !isFinite(y)) return toast('Süreyi dakika:saniye olarak yaz, örneğin 1:05.'); recordClip(x, y); };
    a.appendChild(kay);
    [15, 30, 60].forEach(n => { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Şu andan ' + n + ' sn'; b.onclick = () => { let t = 0; try { t = yt.getCurrentTime() || 0; } catch(e){} recordClip(t, t + n); }; a.appendChild(b); });
    el.appendChild(a);
  }
}
function showRecent(){
  const h = hist();
  if (h.length) renderRes({title: 'Son çalınanlar', list: h});
  else renderRes({note: 'Şarkı ya da sanatçı adı yazıp ara. Yalnızca zamanlı sözü olan şarkılar listelenir.'});
  openSheet('res');
}
let searchTok = 0;
async function search(q){
  const tok = ++searchTok; openSheet('res'); renderRes({busy: true, note: 'YouTube Music\'te aranıyor…'});
  let items;
  try { items = await ytSearch(q); }
  catch(e){ if (tok === searchTok) renderRes({note: 'YouTube Music\'e ulaşılamadı. İnternet bağlantını kontrol edip yeniden dene.'}); return; }
  if (tok !== searchTok) return;
  if (!items.length){ renderRes({note: '<b>' + esc(q) + '</b> için sonuç yok.'}); return; }
  const found = []; let fail = 0;
  renderRes({busy: true, note: 'Sözler denetleniyor…'});
  await pool(items, 4, async (tr, i) => {
    const r = await lyricsFor(tr); if (tok !== searchTok) return;
    if (r){ tr.lq = r; tr._i = i; found.push(tr); found.sort((a, b) => a._i - b._i); renderRes({list: found, busy: true, note: 'Sözler denetleniyor…'}); }
    else if (r === undefined) fail++;
  });
  if (tok !== searchTok) return;
  if (found.length) renderRes({list: found});
  else renderRes({note: fail === items.length ? 'Söz servisine ulaşılamadı. Biraz sonra yeniden dene.' : '<b>' + esc(q) + '</b> için zamanlı sözü olan şarkı bulunamadı. Şarkı adıyla birlikte sanatçıyı da yazmayı dene.'});
}

/* ---------- ayarlar: motorun project.json özelliklerinden menü ---------- */
const SK = 'kkm-settings', SKIP = new Set(['senkronsifirla', 'yapayzeka', 'tani', 'fare']);
// dosya ayarı (fotoğraf): seçilen resim 1600 piksele küçültülüp JPEG olarak saklanır ve motora verilir
const clamp01 = x => Math.max(0, Math.min(1, x || 0));
function fotoAyar(k, v, saved, SK, apply){
  const box = document.createElement('span'); box.style.cssText = 'display:flex;gap:6px;align-items:center';
  const pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'image/*'; pick.style.cssText = 'max-width:150px';
  const clr = document.createElement('button'); clr.type = 'button'; clr.textContent = 'Kaldır'; clr.hidden = !v;
  pick.addEventListener('change', () => {
    const f = pick.files && pick.files[0]; if (!f) return;
    const img = new Image(), u = URL.createObjectURL(f);
    img.onload = () => {
      const k2 = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k2); c.height = Math.round(img.naturalHeight * k2); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u); const val = c.toDataURL('image/jpeg', .85);
      saved[k] = val; try { localStorage.setItem(SK, JSON.stringify(saved)); } catch(e){}
      clr.hidden = false; apply(val);
    };
    img.src = u;
  });
  clr.addEventListener('click', e => { e.preventDefault(); delete saved[k]; try { localStorage.setItem(SK, JSON.stringify(saved)); } catch(_){} pick.value = ''; clr.hidden = true; apply(''); });
  box.append(pick, clr); return box;
}
// project.json "condition": ayar ancak koşulu sağlanınca görünür (ör. tema.value == 'film')
const kosulOk = (c, v) => { if (!c) return true; try { return !!Function('v', 'return ' + c.replace(/([a-z0-9_]+)\.value/gi, (m, k) => 'v[' + JSON.stringify(k) + ']'))(v); } catch(e){ return true; } };
async function buildSettings(){
  let props;
  try {
    const gen = (await (await fetch('project.json')).json()).general; props = gen.properties;
    // ayar metinleri dil tablosundan çözülür (uygulamanın arayüzü Türkçe)
    const dil = (gen.localization || {})['tr-tr'] || {}, coz = t => dil[t] || t;
    for (const k in props){ const q = props[k]; q.text = coz(q.text); (q.options || []).forEach(o => { o.label = coz(o.label); }); }
  } catch(e){ return; }
  let saved = {}; try { saved = JSON.parse(localStorage.getItem(SK)) || {}; } catch(e){}
  const rows = [], vals = () => { const o = {}; for (const k in props) o[k] = k in saved ? saved[k] : props[k].value; return o; }, gorunum = () => { const v = vals(); rows.forEach(([r, c]) => { r.hidden = !kosulOk(c, v); }); };
  const el = $('setp'), all = {};
  const h = document.createElement('h3'); h.textContent = 'Ayarlar'; el.appendChild(h);
  if (NV && NV.audio){
    const row = document.createElement('label'); row.className = 'set';
    const name = document.createElement('span'); name.textContent = 'Gerçek ses tepkisi (telefonun çaldığı sesi okur; mikrofon izni ister)'; row.appendChild(name);
    const inp = document.createElement('input'); inp.type = 'checkbox'; inp.id = 'set-real'; inp.checked = !!APPS.real;
    inp.addEventListener('input', () => { APPS.real = inp.checked; appSave(); realAsked = false; realWarned = false; try { if (inp.checked){ if (playing) realAudio(); } else { NV.audio(false); realAt = -1e9; } } catch(e){} wake(); });
    row.appendChild(inp); el.appendChild(row);
  }
  Object.entries(props).sort((a, b) => (a[1].order || 0) - (b[1].order || 0)).forEach(([k, p]) => {
    if (SKIP.has(k) || !['combo', 'bool', 'slider', 'file', 'color'].includes(p.type)) return;
    const v = k in saved ? saved[k] : p.value; all[k] = {value: v};
    const row = document.createElement('label'); row.className = 'set'; rows.push([row, p.condition]);
    const name = document.createElement('span'); name.textContent = p.text.replace(/<[^>]+>/g, ''); row.appendChild(name);
    let inp;
    if (p.type === 'file'){ row.appendChild(fotoAyar(k, v, saved, SK, val => { window.wallpaperPropertyListener && window.wallpaperPropertyListener.applyUserProperties({[k]: {value: val}}); })); el.appendChild(row); return; }
    if (p.type === 'color'){   // renk: WE biçimi "r g b" (0–1) ↔ #rrggbb
      const ci = document.createElement('input'); ci.type = 'color';
      const toHex = t => '#' + String(t || '0 0 0').trim().split(/\s+/).slice(0, 3).map(x => Math.round(clamp01(+x) * 255).toString(16).padStart(2, '0')).join('');
      ci.value = toHex(v);
      ci.addEventListener('input', () => { const h = ci.value, val = [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(3)).join(' ');
        saved[k] = val; try { localStorage.setItem(SK, JSON.stringify(saved)); } catch(e){}
        window.wallpaperPropertyListener && window.wallpaperPropertyListener.applyUserProperties({[k]: {value: val}}); });
      row.appendChild(ci); el.appendChild(row); return;
    }
    if (p.type === 'combo'){ inp = document.createElement('select'); p.options.forEach(o => { const op = document.createElement('option'); op.value = o.value; op.textContent = o.label; inp.appendChild(op); }); inp.value = v; }
    else if (p.type === 'bool'){ inp = document.createElement('input'); inp.type = 'checkbox'; inp.checked = !!v; }
    else { inp = document.createElement('input'); inp.type = 'range'; inp.min = p.min; inp.max = p.max; inp.step = p.step || (p.fraction ? .1 : 1); inp.value = v; }
    inp.addEventListener('input', () => {
      const val = p.type === 'bool' ? inp.checked : p.type === 'slider' ? +inp.value : inp.value;
      saved[k] = val; try { localStorage.setItem(SK, JSON.stringify(saved)); } catch(e){} gorunum();
      window.wallpaperPropertyListener && window.wallpaperPropertyListener.applyUserProperties({[k]: {value: val}});
      wake();
    });
    row.appendChild(inp); el.appendChild(row);
  });
  const rs = document.createElement('button'); rs.className = 'wide'; rs.type = 'button'; rs.textContent = 'Varsayılanlara dön';
  rs.onclick = () => { try { localStorage.removeItem(SK); } catch(e){} location.reload(); };
  el.appendChild(rs);
  gorunum();
  window.wallpaperPropertyListener && window.wallpaperPropertyListener.applyUserProperties(all);
}

/* ---------- olaylar ---------- */
// geri tuşu (uygulama kabuğu çağırır): açık panel ya da klavye varsa onu kapatır
window.KKBack = () => { if (rec){ try { rec.mr.stop(); } catch(e){} return true; } if (sheetOpen()){ closeSheets(); $('q').blur(); return true; } if (document.activeElement === $('q')){ $('q').blur(); return true; } return false; };
addEventListener('DOMContentLoaded', () => {
  $('form').addEventListener('submit', e => { e.preventDefault(); const q = $('q').value.trim(); $('q').blur(); if (q) search(q); });
  $('q').addEventListener('focus', () => { wake(); if ($('res').hidden && !$('q').value.trim()) showRecent(); else if ($('res').hidden && $('res').childElementCount) openSheet('res'); });
  $('q').addEventListener('input', wake);
  $('bq').onclick = () => { if ($('que').hidden){ renderQueue(); openSheet('que'); } else closeSheets(); };
  $('bs').onclick = () => { $('setp').hidden ? openSheet('setp') : closeSheets(); };
  $('bl').onclick = () => { if ($('lib').hidden){ libView = {k: 'root'}; renderLib(); openSheet('lib'); } else closeSheets(); };
  $('recstop').onclick = () => { if (rec) rec.stop = true; };
  $('bp').onclick = () => { if (!cur || !yt) return; wake(); try { yt.getPlayerState() === 1 ? yt.pauseVideo() : yt.playVideo(); } catch(e){} };
  $('bn').onclick = () => { wake(); next(false); };
  $('seek').addEventListener('input', () => { seeking = true; wake(); $('time').textContent = fmt(+$('seek').value) + ' / ' + fmt(ytDur()); });
  $('seek').addEventListener('change', () => { const v = +$('seek').value; seeking = false; try { yt.seekTo(v, true); } catch(e){} timeline(v); setTimeout(mediaSync, 300); });
  // sahneye dokunmak kontrolleri açar/kapatır; açık panel varsa önce onu kapatır
  document.addEventListener('click', e => {
    // panel dokunuşla yeniden çizildiyse dokunulan öğe artık sayfada değildir: sahneye dokunuş sayılmaz
    if (rnd){ if (!(e.target.closest && e.target.closest('.glass'))) rnd.stop = true; return; }   // renderda dokunmak durdurur
    if (rec){ if (!(e.target.closest && e.target.closest('.glass'))) rec.stop = true; return; }   // kayıt sırasında ekrana dokunmak kaydı bitirir
    if (!e.target.isConnected || (e.target.closest && e.target.closest('.glass'))) return;
    if (sheetOpen() || document.activeElement === $('q')){ closeSheets(); $('q').blur(); return; }
    if (document.body.classList.contains('ui-on') && cur && playing){ clearTimeout(hideT); document.body.classList.remove('ui-on'); } else wake();
  });
  $('ui').addEventListener('touchstart', wake, {passive: true});
  ui(); wake();
});
addEventListener('load', buildSettings); // motor wallpaperPropertyListener'ı kurduktan sonra
// deneme kancası
window.KKApp = {search, playNow, next, get state(){ return {cur, playing, queue: queue.slice(), bad: [...bad]}; }, ytSearch, lyricsFor, parseSearchItem, parseRadio, get lib(){ return LIB; }, toggleFav, recordClip, lastClip: null};
window.KKApp.renderClip = renderClip; window.KKApp.setRecFile = f => { recFile = f; };   // deneme ve kısayollar için
})();
// sayfa çöküp yeniden açıldıysa söyle (çoğunlukla video kaydında bellek yetmemesi)
setTimeout(() => { let c = ''; try { c = NV && NV.cokme ? NV.cokme() : ''; } catch(e){} if (c) toast('Uygulama yeniden açıldı (' + c + '). Kayıt yarıda kaldı; daha kısa bir bölüm deneyebilirsin.'); }, 1800);
