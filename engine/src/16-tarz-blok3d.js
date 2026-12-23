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
const BK3C = {
  grass: ['#4c8a26', '#59992e', '#66a836', '#73b63f', '#82c44b'],
  dirt: ['#5e3f26', '#6e4b2f', '#7d5838', '#8b6342', '#9a704b'],
  stone: ['#686868', '#747474', '#7f7f7f', '#8a8a8a', '#969696'],
  planks: ['#9c7944', '#a9854e', '#b69258', '#c29e63'],
  nrack: ['#4c1616', '#5e1e1e', '#712626', '#833030', '#963b3b']
};
function b3AtlasDrawn(){
  const c = b3cv(128, 112), x = c.getContext('2d');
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
    /* 48 örümcek ağı */ () => { for (let k = 0; k < 16; k++){ D.P(k, k, '#e6e6e6'); D.P(15 - k, k, '#e6e6e6'); D.P(7, k, '#d0d0d0'); D.P(k, 8, '#d0d0d0'); } for (let a = 0; a < 6.28; a += .2){ D.P(Math.round(7.5 + Math.cos(a) * 4), Math.round(7.5 + Math.sin(a) * 4), '#dadada'); D.P(Math.round(7.5 + Math.cos(a) * 6.5), Math.round(7.5 + Math.sin(a) * 6.5), '#cfcfcf'); } }
  ];
  T.forEach((f, k) => { D = b3Paint(x, (k % 8) * 16, Math.floor(k / 8) * 16); f(); });
  return c;
}
/* Orijinal Minecraft dokuları: kullanıcının kendi oyun dosyasından çıkarılıp wallpaper/mcdoku.js olarak konur
   (window.KK_MCDOKU = {ad: dataURI}). Bu dosya depoya girmez (.gitignore); yoksa elle çizilmiş dokular kullanılır. */
const BK3_MC = ['grass_block_top', 'grass_block_side', 'dirt', 'stone', 'cobblestone', 'oak_log', 'oak_log_top', 'oak_leaves', 'oak_planks', 'glass', 'gravel', 'dirt_path_top', 'dirt_path_side',
  'farmland_moist', 'hay_block_side', 'hay_block_top', 'oak_door_bottom', 'oak_door_top', 'cherry_log', 'cherry_log_top', 'cherry_leaves', 'deepslate', 'coal_ore', 'iron_ore', 'gold_ore', 'diamond_ore',
  'redstone_ore', 'lapis_ore', 'netherrack', 'nether_bricks', 'crimson_nylium', 'crimson_nylium_side', 'crimson_stem', 'crimson_stem_top', 'nether_wart_block', 'shroomlight', 'glowstone', 'obsidian',
  'nether_quartz_ore', 'short_grass', 'poppy', 'dandelion', 'cornflower', 'wheat_stage7', 'torch', 'pink_petals', 'rail', 'crimson_fungus', 'cobweb'];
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
  const c = b3cv(128, 112), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  const drawn = b3AtlasDrawn();
  BK3_MC.forEach((n, k) => { const dx = (k % 8) * 16, dy = Math.floor(k / 8) * 16; if (BK3IMG[n] && BK3IMG[n].width) x.drawImage(b3McTile(n), dx, dy); else x.drawImage(drawn, dx, dy, 16, 16, dx, dy, 16, 16); });
  return c;
}
// her karo 32px hücrenin ortasına konur, kenarları kendi tekrarıyla doldurulur: uzakta mipmap ile titremez, karolar birbirine taşmaz
function b3Atlas(){
  const raw = b3AtlasRaw(), c = b3cv(256, 256), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
  for (let k = 0; k < 56; k++){ const sx = (k % 8) * 16, sy = Math.floor(k / 8) * 16, cx = (k % 8) * 32, cy = Math.floor(k / 8) * 32;
    x.save(); x.beginPath(); x.rect(cx, cy, 32, 32); x.clip(); for (const a of [-16, 0, 16, 32]) for (const b of [-16, 0, 16, 32]) x.drawImage(raw, sx, sy, 16, 16, cx + 8 + a, cy + 8 + b, 16, 16); x.restore(); }
  BK3.atlasRaw = raw; return c;
}
// blok kimlikleri → [üst, yan, alt] karo
const BK3T = {1: [0, 1, 2], 2: [2, 2, 2], 3: [3, 3, 3], 4: [4, 4, 4], 5: [6, 5, 6], 6: [7, 7, 7], 7: [8, 8, 8], 8: [9, 9, 9], 9: [10, 10, 10], 10: [11, 12, 2], 11: [13, 2, 2], 12: [15, 14, 15],
  13: [8, 16, 8], 14: [8, 17, 8], 15: [19, 18, 19], 16: [20, 20, 20], 17: [21, 21, 21], 18: [22, 22, 22], 19: [23, 23, 23], 20: [24, 24, 24], 21: [25, 25, 25], 22: [26, 26, 26], 23: [27, 27, 27],
  24: [28, 28, 28], 25: [29, 29, 29], 26: [30, 31, 28], 27: [33, 32, 33], 28: [34, 34, 34], 29: [35, 35, 35], 30: [36, 36, 36], 31: [37, 37, 37], 32: [38, 38, 38],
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
  const house = (hx, hz, s) => {
    flat(hx - 5, hx + 5, hz - 5, hz + 5);
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++){
      w.set(hx + a, G, hz + b, 4);
      const edge = Math.abs(a) === 3 || Math.abs(b) === 3, corner = Math.abs(a) === 3 && Math.abs(b) === 3;
      for (let y = G + 1; y <= G + 4; y++) w.set(hx + a, y, hz + b, edge ? (corner ? 5 : y === G + 1 ? 4 : 7) : 0);
    }
    [[-1, 3], [1, 3], [-1, -3], [1, -3], [3 * s, -1], [3 * s, 1]].forEach(([a, b]) => { w.set(hx + a, G + 2, hz + b, 8); w.set(hx + a, G + 3, hz + b, 8); });
    w.set(hx - 3 * s, G + 1, hz, 13); w.set(hx - 3 * s, G + 2, hz, 14);
    for (let k = 0; k <= 4; k++) for (let a = -(4 - k); a <= 4 - k; a++) for (let b = -4; b <= 4; b++) w.set(hx + a, G + 5 + k, hz + b, k === 4 ? 5 : 7);
    w.set(hx - 4 * s, G + 1, hz - 1, 65); w.set(hx - 4 * s, G + 1, hz + 1, 65);
    for (let a = -3; a <= 3; a += 6) for (let b = -2; b <= 2; b += 4) w.set(hx - a, G + 1, hz + b, 0);
    w.set(hx + 2 * s, G + 1, hz - 2, 12); w.set(hx, G + 1, hz + 2, 65);   // içeride saman ve meşale
  };
  const farm = (hx, hz, s) => {
    flat(hx - 5, hx + 5, hz - 6, hz + 6);
    for (let a = -4; a <= 4; a++) for (let b = -5; b <= 5; b++){
      const border = Math.abs(a) === 4 || Math.abs(b) === 5;
      if (border){ w.set(hx + a, G, hz + b, 5); continue; }
      if (a === 0){ w.set(hx + a, G, hz + b, 40); continue; }
      w.set(hx + a, G, hz + b, 11); w.set(hx + a, G + 1, hz + b, 64);
    }
    for (let b = -4; b <= -2; b++){ w.set(hx + s * 5, G + 1, hz + b, 12); if (b > -4) w.set(hx + s * 5, G + 2, hz + b, 12); }
  };
  for (let k = 0; k < 6; k++){
    const hz = 10 + k * 21, s = k % 2 ? 1 : -1, hx = Math.round(X / 2 + b3PX(hz) + s * 10 - .5);
    if (k % 3 === 2) farm(hx, hz, s); else house(hx, hz, s);
    const hz2 = hz + 10, s2 = -s, hx2 = Math.round(X / 2 + b3PX(hz2) + s2 * 10 - .5);
    if (k % 2) house(hx2, hz2, s2);
  }
  // yol fenerleri
  for (let z = 4; z < Z; z += 16){ const c = w.px(z) + (z % 32 < 16 ? -3 : 3); for (let y = G + 1; y <= G + 3; y++) w.set(c, y, z, 5); w.set(c, G + 4, z, 65); w.res[b3W(z) * X + c] = 1; }
  // ağaçlar, otlar, çiçekler
  for (let z = 0; z < Z; z++) for (let x = 2; x < X - 2; x++){
    if (w.res[z * X + x]) continue;
    let h = w.Y - 1; while (h > 0 && !b3Opq(w.get(x, h, z))) h--; if (w.get(x, h, z) !== 1) continue;
    const d = Math.abs(x + .5 - X / 2 - b3PX(z));
    if (d > 13 && blkH(x * 61 + z * 7, 15) > .982){ b3Tree(w, x, h, z, {th: 4 + Math.floor(blkH(x + z, 17) * 2), log: 5, leaf: 6}); continue; }
    b3Plants(w, x, h, z, blkH(x * 17 + z * 29, 18));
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
  for (let gz = 0; gz < Z; gz += 7) for (let gx = 0; gx < X; gx += 7){
    const r = blkH(gx * 13 + gz, 90); if (r < .2) continue;
    const tx = gx + 1 + Math.floor(blkH(gx + gz * 3, 91) * 5), tz = gz + 1 + Math.floor(blkH(gx * 5 + gz, 92) * 5);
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
    if (y > 3 && y < 40){ const n = b3N3(x, y * 1.4, z, 16, 31) * .6 + b3N3(x, y, z, 8, 32) * .4; if (n > .6) v = 0; }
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
    if (z % 8 === 3) w.set(c + (z % 16 < 8 ? -1 : 1), G + 1, z, 65);
    if (z % 5 && blkH(z, 36) < .18) w.set(c + (blkH(z, 37) > .5 ? 2 : -2), G + 4, z, 67);
  }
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
      if (b3N(x, z, 16, 44) < .5) continue;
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
    if (w.get(x, y, z) !== 0 || w.get(x, y + 1, z) !== 24 || blkH(x * 31 + z * 17 + y, 48) > .03) continue;
    const n = 1 + Math.floor(blkH(x + z, 49) * 3); for (let k = 0; k < n; k++){ w.set(x, y - k, z, 30); if (blkH(k + x, 50) < .5) w.set(x + 1, y - k, z, 30); }
  }
  // lav şelaleleri
  [[-12, 20], [13, 58], [-15, 95], [11, 118]].forEach(([dx, z]) => { const x = Math.round(X / 2 + b3PX(z) + dx); let y = Y - 2; while (y > 0 && w.get(x, y, z) === 24) y--; for (; y > 15; y--) w.set(x, y, z, 41); });
  return w;
}

/* ---------- ışık ve örgü ---------- */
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
  const col = (s, b) => { const ss = sky ? cvl(s) : 0, bb = Math.min(1, cvl(b) * 1.08); return [Math.max(amb[0], ss, bb), Math.max(amb[1], ss, bb * .9), Math.max(amb[2], ss, bb * .72)]; };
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
        const [s, l] = lightAt(x + nx, y + ny, z + nz), cc0 = emit ? [1, 1, 1] : col(s, l).map(v => v * f.s);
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
        const a = s1 && s2 ? 0 : 3 - s1 - s2 - co; ao.push(a); const k = emit ? 1 : AO[a] * f.s; cs.push([base[0] * k, base[1] * k, base[2] * k]);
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
  koy: {make: b3Koy, amb: [.12, .12, .14], bg: '#79a6ff', fog: '#c3dbff', near: 34, far: 104, surface: true, mobs: {inek: 4, koyun: 4, domuz: 3, tavuk: 6}},
  kiraz: {make: b3Kiraz, amb: [.12, .12, .14], bg: '#8fb8ff', fog: '#f6dbe9', near: 28, far: 96, surface: true, mobs: {koyun: 3, pembekoyun: 3, ari: 7}, parca: 'yaprak'},
  maden: {make: b3Maden, amb: [.05, .05, .07], bg: '#000000', fog: '#050507', near: 6, far: 40, surface: false, mobs: {yarasa: 8}, parca: 'toz', mobLight: .7},
  nether: {make: b3Nether, amb: [.55, .28, .22], bg: '#330a08', fog: '#3e0f0b', near: 10, far: 74, surface: false, mobs: {}, parca: 'kul'}
};
function b3BuildArea(name){
  if (BK3.areas[name]) return BK3.areas[name];
  const A = BK3_AREA[name], w = A.make(); b3Light(w); const m = b3Mesh(w, A.amb);
  const grp = new THREE.Group(); grp.visible = false; BK3.sc.add(grp);
  const mats = {solid: new THREE.MeshBasicMaterial({map: BK3.atlas, vertexColors: true, alphaTest: .5}), plant: new THREE.MeshBasicMaterial({map: BK3.atlas, vertexColors: true, alphaTest: .5, side: THREE.DoubleSide}),
    water: new THREE.MeshBasicMaterial({map: BK3.su.t, vertexColors: true, transparent: true, opacity: .78, depthWrite: false, side: THREE.DoubleSide}), lava: new THREE.MeshBasicMaterial({map: BK3.lav.t, vertexColors: true})};
  [0, 1].forEach(k => { const cp = new THREE.Group(); cp.position.z = k * w.Z; ['solid', 'plant', 'lava', 'water'].forEach(n => { if (m[n].index.count) cp.add(new THREE.Mesh(m[n], mats[n])); }); grp.add(cp); });
  // hayvanlar
  const mobs = [];
  Object.entries(A.mobs).forEach(([kind, n]) => {
    for (let i = 0, tries = 0; i < n && tries < 3000; tries++){
      const z = Math.floor(blkH(tries * 7 + kind.length, 101) * w.Z), side = blkH(tries, 102) > .5 ? 1 : -1, d = (kind === 'yarasa' ? 0 : 5) + blkH(tries, 103) * (kind === 'yarasa' ? 2 : 11);
      const x = Math.round(w.X / 2 + b3PX(z) + side * d - .5); if (x < 3 || x > w.X - 4) continue;
      if (kind !== 'yarasa' && kind !== 'ari'){ if (w.res[b3W(z) * w.X + x]) continue; const gy = b3Ground(w, x, z, w.G + 6); if (gy <= w.G - 2 || gy > w.G + 5 || w.get(x, gy + 1, z)) continue; if (w.get(x, gy - 1, z) !== 1) continue; }
      const mob = b3Mob(kind); mob.x0 = x + .5; mob.z0 = z + .5; mob.ph = blkH(tries, 104) * 6.28; mob.R = 1.2 + blkH(tries, 105) * 2.2; mob.sp = .1 + blkH(tries, 106) * .1;
      mob.grp.traverse(o => { if (o.material) o.material.color.multiplyScalar(A.mobLight || 1); });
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
    b3BuildArea('koy');
    BK3.ok = true; window.__bk3 = BK3;
  } catch (e){ console.warn('blok 3d', e); BK3.ok = false; }
  return BK3.ok;
}
const b3dInit = b3Init;
// şarkı bölümlerine göre alan değişim anları
function b3Zones(){
  const plan = blkPlan(), dur = M.dur || 200, key = BLK.key + ':' + dur; if (BK3.zk === key) return BK3.zones;
  let b = [];
  for (let i = 1; i < plan.length; i++){ if (plan[i].ch !== plan[i - 1].ch || plan[i].t0 - plan[i - 1].tb > 6) b.push(plan[i].t0 - .5); }
  const out = []; b.forEach(t => { if (t > 8 && (!out.length || t - out[out.length - 1] > 12) && dur - t > 8) out.push(t); });
  const full = [0, ...out, dur], res = [];
  for (let i = 0; i < full.length - 1; i++){ const a = full[i], c = full[i + 1], n = Math.floor((c - a) / 40); if (i > 0) res.push(a); for (let k = 1; k <= n; k++) res.push(a + (c - a) * k / (n + 1)); }
  BK3.zk = key; BK3.zones = res; return res;
}
function b3Overlay(a, VW, VH){
  if (a <= .01) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a * .55; g.fillStyle = '#5a16c0'; g.fillRect(0, 0, VW, VH);
  g.globalAlpha = a * .75; g.imageSmoothingEnabled = false; const s = Math.max(VW, VH);
  g.drawImage(BK3.portal.c, (VW - s) / 2, (VH - s) / 2, s, s); g.imageSmoothingEnabled = true; g.restore(); g.globalAlpha = 1;
}
function b3dDraw(T, VW, VH, sky, prog, chorus){
  const r = BK3.r, k = APP ? .85 : 1, rw = Math.max(160, Math.round(VW * k)), rh = Math.max(90, Math.round(VH * k)), cam = BK3.cam;
  const cs = r.getSize(new THREE.Vector2()); if (cs.x !== rw || cs.y !== rh){ r.setSize(rw, rh, false); cam.aspect = rw / rh; cam.fov = rw < rh ? 82 : 70; cam.updateProjectionMatrix(); }
  // hangi alan, sıradaki portal ne zaman
  const Zs = b3Zones(); let zi = 0; while (zi < Zs.length && T >= Zs[zi]) zi++;
  const name = window.__b3area || BK3_ORDER[zi % 4], nextT = Zs[zi], nextName = BK3_ORDER[(zi + 1) % 4];
  const area = b3BuildArea(name), A = area.A, w = area.w;
  if (nextT != null && nextT - T < 9 && !BK3.areas[nextName] && !BK3.built){ BK3.built = 1; b3BuildArea(nextName); } else BK3.built = 0;
  Object.values(BK3.areas).forEach(a => a.grp.visible = a === area);
  BK3.ch = (BK3.ch || 0) + ((chorus ? 1 : 0) - (BK3.ch || 0)) * .03; const ch = BK3.ch;
  // kamera: yolda sabit hızla yürür, sallanmaz; yavaşça etrafa bakar
  const zoneT0 = zi > 0 ? Zs[zi - 1] : 0, cz = b3W((T - zoneT0) * BK3.SP + 6 + zi * 41), G = w.G, ey = G + 1 + BK3.EYE;
  const cx = b3PX(cz) + .5, look = 10, yaw = Math.sin(T * .11) * .9;
  cam.position.set(cx, ey, cz); cam.lookAt(b3PX(cz + look) + .5 + yaw, ey - .35, cz + look);
  BK3.sc.background = new THREE.Color(A.bg); BK3.sc.fog.color.set(A.fog); BK3.sc.fog.near = A.near; BK3.sc.fog.far = APP ? A.far * .8 : A.far;
  // gökyüzü
  BK3.skyG.visible = A.surface;
  if (A.surface){ BK3.sun.position.set(cx - 70, 120, cz + 130); BK3.sun.lookAt(cam.position); BK3.clouds.position.set(cx - 130, G + 66, cz - 60 - ((T * 1.5) % 12)); }
  // portal: geçişten önce yolda belirir, kamera içinden geçer
  const until = nextT == null ? 99 : nextT - T, since = T - zoneT0;
  const pz = cz + until * BK3.SP;
  BK3.portalG.visible = until < 4.2 && until > 0;
  if (BK3.portalG.visible){ BK3.portalG.position.set(b3PX(pz) + .5, G, pz); BK3.portalG.rotation.y = Math.atan2(b3PX(pz + .5) - b3PX(pz - .5), 1); }
  b3AnimStep(BK3.portal, T); b3AnimStep(BK3.su, T); b3AnimStep(BK3.lav, T);
  // hayvanlar
  const near = z0 => z0 + w.Z * Math.round((cz + 20 - z0) / w.Z);
  area.mobs.forEach(m => {
    const fl = m.kind === 'ari' || m.kind === 'yarasa', uu = m.ph + T * (fl ? .9 : m.sp) + .7 * Math.sin(T * .29 + m.ph), du = (fl ? .9 : m.sp) + .2 * Math.cos(T * .29 + m.ph), spd = clamp(du / (m.sp + .15), 0, 1);
    const lx = m.x0 + Math.cos(uu) * m.R, lz = m.z0 + Math.sin(uu) * m.R;
    let y;
    if (m.kind === 'yarasa') y = G + 2.4 + Math.sin(T * 2.3 + m.ph) * .6;
    else if (m.kind === 'ari') y = b3Ground(w, lx, Math.floor(lz), G + 8) + 1.4 + Math.sin(T * 1.7 + m.ph) * .4;
    else { const gy = b3Ground(w, lx, Math.floor(lz), G + 6); m.y = m.y == null ? gy : m.y + (gy - m.y) * .25; y = m.y; }
    const hop = m.kind === 'tavuk' ? beatHop(T, m, ch) : 0;
    m.grp.position.set(lx - w.X / 2, y + hop, near(lz)); m.grp.rotation.y = Math.atan2(-Math.sin(uu), Math.cos(uu));
    const sw = Math.sin(T * 7 + m.ph) * .6 * spd; m.legs.forEach((lg, i) => lg.rotation.x = (i % 2 ? sw : -sw) * (i < 2 ? 1 : -1));
    if (!fl) m.head.rotation.x = clamp(.45 - spd * 1.2, 0, .55);
    m.wings.forEach((wg, i) => { const f = Math.sin(T * (m.kind === 'ari' ? 40 : 14) + m.ph) * (m.kind === 'tavuk' ? .2 * spd : .8); wg.rotation.z = i ? -f : f; });
  });
  // parçacıklar
  if (area.parts){
    const pp = area.parts.geometry.attributes.position, pc = area.parts.geometry.attributes.color, kind = A.parca;
    for (let i = 0; i < pp.count; i++){
      const h1 = blkH(i, 110), h2 = blkH(i, 111), h3 = blkH(i, 112), x0 = cx + (h1 - .5) * 26;
      if (kind === 'yaprak'){ const fall = (T * (.6 + h3 * .4) + h2 * 20) % 12; pp.setXYZ(i, x0 + Math.sin(T * .9 + i) * .8, G + 13 - fall, cz + 2 + h2 * 30 + Math.cos(T * .7 + i) * .5); const c = [[.96, .62, .78], [.98, .74, .86], [.93, .52, .7]][i % 3]; pc.setXYZ(i, ...c); }
      else if (kind === 'toz'){ pp.setXYZ(i, cx + (h1 - .5) * 5, G + 1 + h3 * 4 + Math.sin(T * .3 + i) * .3, cz + 1 + h2 * 22 + Math.sin(T * .2 + i * 2) * .4); const v = .25 + .15 * Math.sin(T + i); pc.setXYZ(i, v, v * .95, v * .85); }
      else { const ember = i % 3 === 0, t2 = (T * (ember ? .9 : .35) + h2 * 30) % 16; pp.setXYZ(i, x0 + Math.sin(T * .5 + i) * 1.2, ember ? G - 6 + t2 : G + 12 - t2, cz + 1 + h3 * 34);
        if (ember) pc.setXYZ(i, 1, .55 + .2 * Math.sin(T * 3 + i), .15); else pc.setXYZ(i, .62, .58, .56); }
    }
    pp.needsUpdate = pc.needsUpdate = true;
  }
  // havai fişekler (yüzeyde, nakaratta)
  const per = .9, kb = Math.floor(T / per);
  BK3.fw.forEach((p, j) => {
    const kk = kb - j, age = T - kk * per, on = A.surface && ch > .35 && age < 1.8 && kk >= 0; p.visible = on; if (!on) return;
    const pos = p.geometry.attributes.position, c0 = new THREE.Vector3(cx + (blkH(kk, 95) - .5) * 36, G + 22 + blkH(kk, 96) * 10, cz + 34 + blkH(kk, 97) * 18), ex = 1 - Math.exp(-age * 3.2), R = 5 + blkH(kk, 98) * 4;
    for (let i = 0; i < pos.count; i++){ const uu = blkH(i, 99) * 2 - 1, th = blkH(i, 100) * 6.283, rr = Math.sqrt(1 - uu * uu); pos.setXYZ(i, c0.x + rr * Math.cos(th) * R * ex, c0.y + uu * R * ex - age * age * 1.6, c0.z + rr * Math.sin(th) * R * ex); }
    pos.needsUpdate = true; p.material.color.set(['#ff5a5a', '#ffd84a', '#6ad8ff', '#b07aff', '#7dff8a'][kk % 5]); p.material.opacity = clamp(1.6 - age, 0, 1) * ch;
  });
  if (window.__b3cam) window.__b3cam(BK3, cam, area);   // test kancası
  r.render(BK3.sc, cam);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(r.domElement, 0, 0, VW, VH); g.restore();
  // portal geçiş perdesi
  b3Overlay(nextT != null && until < .9 ? 1 - until / .9 : since < .7 && zi > 0 ? 1 - since / .7 : 0, VW, VH);
}
function beatHop(T, m, ch){ return Math.max(0, Math.sin(T * 9 + m.ph)) * .1 + (L.beat || 0) * ch * .3; }
