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
