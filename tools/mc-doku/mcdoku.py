#!/usr/bin/env python3
"""Blok teması için orijinal Minecraft dokularını KENDİ oyun dosyanızdan çıkarır.
Kullanım:  python mcdoku.py "C:/Users/<ad>/AppData/Roaming/.minecraft/versions/1.21.1/1.21.1.jar"
Çıktı: wallpaper/mcdoku.js (window.KK_MCDOKU). Bu dosya Mojang'a aittir; depoya girmez (.gitignore), paylaşmayın."""
import base64, sys, zipfile, os
BLOK = ['grass_block_top', 'grass_block_side', 'grass_block_side_overlay', 'dirt', 'stone', 'cobblestone', 'oak_log', 'oak_log_top', 'oak_leaves', 'oak_planks', 'glass', 'gravel',
  'dirt_path_top', 'dirt_path_side', 'farmland_moist', 'hay_block_side', 'hay_block_top', 'oak_door_bottom', 'oak_door_top', 'cherry_log', 'cherry_log_top', 'cherry_leaves', 'deepslate',
  'coal_ore', 'iron_ore', 'gold_ore', 'diamond_ore', 'redstone_ore', 'lapis_ore', 'netherrack', 'nether_bricks', 'crimson_nylium', 'crimson_nylium_side', 'crimson_stem', 'crimson_stem_top',
  'nether_wart_block', 'shroomlight', 'glowstone', 'obsidian', 'nether_quartz_ore', 'short_grass', 'poppy', 'dandelion', 'cornflower', 'wheat_stage7', 'torch', 'pink_petals', 'rail',
  'crimson_fungus', 'cobweb', 'water_still', 'lava_still', 'nether_portal', 'bricks', 'cherry_planks', 'pink_wool', 'stone_bricks',
  'tnt_side', 'tnt_top', 'tnt_bottom', 'pumpkin_side', 'pumpkin_top'] + ['destroy_stage_%d' % i for i in range(10)]
VARLIK = {'entity_cow': ['entity/cow/cow.png', 'entity/cow/temperate_cow.png'], 'entity_pig': ['entity/pig/pig.png', 'entity/pig/temperate_pig.png'], 'entity_sheep': ['entity/sheep/sheep.png'],
  'entity_sheep_fur': ['entity/sheep/sheep_fur.png', 'entity/sheep/sheep_wool.png'], 'entity_chicken': ['entity/chicken.png', 'entity/chicken/temperate_chicken.png']}
def main(jar, out):
  z = zipfile.ZipFile(jar); ad = set(z.namelist()); res, eksik = {}, []
  for b in BLOK:
    p = 'assets/minecraft/textures/block/%s.png' % b
    if p in ad: res[b] = z.read(p)
    else: eksik.append(b)
  for i in range(16):
    p = 'assets/minecraft/textures/particle/explosion_%d.png' % i
    if p in ad: res['fx_explosion_%d' % i] = z.read(p)
  for k, ps in VARLIK.items():
    for p in ps:
      if 'assets/minecraft/textures/' + p in ad: res[k] = z.read('assets/minecraft/textures/' + p); break
    else: eksik.append(k)
  with open(out, 'w', encoding='utf-8') as f:
    f.write('/* Orijinal Minecraft dokuları (Mojang) — kişisel kullanım, paylaşmayın. mcdoku.py ile oluşturuldu. */\nwindow.KK_MCDOKU = {\n')
    for k, v in res.items(): f.write("  '%s': 'data:image/png;base64,%s',\n" % (k, base64.b64encode(v).decode()))
    f.write('};\n')
  print('%d doku yazıldı -> %s' % (len(res), out) + ('; eksik: ' + ', '.join(eksik) if eksik else ''))
if __name__ == '__main__':
  if len(sys.argv) < 2: print(__doc__); sys.exit(1)
  main(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), '..', '..', 'wallpaper', 'mcdoku.js'))
