/**
 * src/skins.js — V3.2 職業專屬粉彩水彩時裝系統（純全套衣服皮膚，取消頭飾與武器欄位）
 * - 完全符合 ART_STYLE.md（零 hue-rotate 濾鏡、零貼圖拼裝）
 * - 五大職業各自擁有 4 套專屬全套立繪：1 套原版經典 + 3 套粉彩水彩限定時裝
 * - 支援 V3.0 單字串及 V3.1 三欄位存檔安全遷移，保留玩家所有已購時裝
 */

const ZERO_BONUS = { hp: 0, mp: 0, atk: 0, def: 0, crit: 0, speed: 0 };

export function formatBonusLabel(b) {
  if (!b) return '基礎外觀';
  const parts = [];
  if (b.hp) parts.push(`HP +${b.hp}`);
  if (b.mp) parts.push(`MP +${b.mp}`);
  if (b.atk) parts.push(`攻擊 +${b.atk}`);
  if (b.def) parts.push(`防禦 +${b.def}`);
  if (b.crit) parts.push(`爆擊 +${Math.round(b.crit * 100)}%`);
  if (b.speed) parts.push(`移速 +${b.speed}`);
  return parts.length ? parts.join('・') : '基礎外觀';
}

const mkOutfit = (id, name, price, tier, assetPath, desc, bonuses, opts = {}) => ({
  id,
  name,
  price,
  tier,
  isClassic: Boolean(opts.isClassic),
  assetPath,
  previewPath: assetPath,
  desc,
  bonuses: { ...ZERO_BONUS, ...(bonuses || {}) },
  bonusLabel: formatBonusLabel(bonuses),
  vfxColor: opts.vfxColor || '#7be0ff',
  ambientFx: opts.ambientFx || 'none',
  unlockOnAwakened: Boolean(opts.unlockOnAwakened),
});

export const CLASS_OUTFITS = {
  maid: [
    mkOutfit(
      'maid_outfit_classic',
      '經典藍白女僕裝',
      0,
      '經典',
      '/assets/char_maid.png',
      '俐落大方嘅深藍蕾絲戰鬥女僕制服。',
      {},
      { isClassic: true, vfxColor: '#7be0ff' },
    ),
    mkOutfit(
      'maid_outfit_sakura',
      '櫻吹雪花嫁女僕裝',
      1400,
      '稀有',
      '/assets/skins/outfit_maid_sakura.png',
      '櫻花粉與象牙白多層蕾絲禮裝，行路伴隨淡櫻微光。',
      { hp: 65, atk: 8 },
      { vfxColor: '#ff9ec4', ambientFx: 'sakura' },
    ),
    mkOutfit(
      'maid_outfit_alice',
      '蒼藍愛麗絲茶會裝',
      3600,
      '史詩',
      '/assets/skins/outfit_maid_alice.png',
      '天空粉藍茶會洋裝與雪白圍裙，優雅又不失機動性。',
      { hp: 90, mp: 30, speed: 8 },
      { vfxColor: '#58e2f5', ambientFx: 'glint' },
    ),
    mkOutfit(
      'maid_outfit_seraph',
      '純白聖殿女僕禮裝',
      7800,
      '傳說',
      '/assets/skins/outfit_maid_seraph.png',
      '香檳金刺繡純白聖裝；Lv.60 熾天使覺醒免費解鎖。',
      { hp: 150, atk: 24, crit: 0.02 },
      { vfxColor: '#ffe073', ambientFx: 'feather', unlockOnAwakened: true },
    ),
  ],
  butler: [
    mkOutfit(
      'butler_outfit_classic',
      '皇家藏青燕尾服',
      0,
      '經典',
      '/assets/char_butler.png',
      '挺拔合身嘅黑金鑲邊皇家執事燕尾服。',
      {},
      { isClassic: true, vfxColor: '#ffe082' },
    ),
    mkOutfit(
      'butler_outfit_white',
      '白金宮廷燕尾服',
      1500,
      '稀有',
      '/assets/skins/outfit_butler_white.png',
      '象牙白配粉藍絲綢背心，盡顯天使城宮廷風範。',
      { hp: 60, atk: 10 },
      { vfxColor: '#8ad8ff', ambientFx: 'glint' },
    ),
    mkOutfit(
      'butler_outfit_rose',
      '緋紅薔薇晚禮服',
      3800,
      '史詩',
      '/assets/skins/outfit_butler_rose.png',
      '復古酒紅貴族燕尾服，茶會同舞會都係全場焦點。',
      { hp: 95, atk: 18, crit: 0.02 },
      { vfxColor: '#f7a4be', ambientFx: 'sakura' },
    ),
    mkOutfit(
      'butler_outfit_seraph',
      '熾翼聖殿大執事裝',
      8000,
      '傳說',
      '/assets/skins/outfit_butler_seraph.png',
      '純白金紋大執事禮裝；Lv.60 熾天使覺醒免費解鎖。',
      { hp: 160, atk: 26, crit: 0.02 },
      { vfxColor: '#ffe073', ambientFx: 'feather', unlockOnAwakened: true },
    ),
  ],
  knight: [
    mkOutfit(
      'knight_outfit_classic',
      '白銀金邊聖殿鎧',
      0,
      '經典',
      '/assets/char_knight.png',
      '象牙白與香檳金點綴嘅輕便聖殿騎士甲。',
      {},
      { isClassic: true, vfxColor: '#ffe073' },
    ),
    mkOutfit(
      'knight_outfit_azure',
      '蒼穹風翼輕鎧',
      1600,
      '稀有',
      '/assets/skins/outfit_knight_azure.png',
      '粉藍肩甲配薄荷金腰帶，如清風般輕盈守護同伴。',
      { hp: 90, speed: 10 },
      { vfxColor: '#76e8b5', ambientFx: 'glint' },
    ),
    mkOutfit(
      'knight_outfit_dawn',
      '黎明薔薇騎士禮鎧',
      4000,
      '史詩',
      '/assets/skins/outfit_knight_dawn.png',
      '酒紅長披風與暖金胸徽，重現騎士團榮耀時代。',
      { hp: 140, def: 12, atk: 14 },
      { vfxColor: '#ff96a3', ambientFx: 'glint' },
    ),
    mkOutfit(
      'knight_outfit_seraph',
      '熾天使聖光神鎧',
      8200,
      '傳說',
      '/assets/skins/outfit_knight_seraph.png',
      '純白珍珠金聖光鎧甲；Lv.60 熾天使覺醒免費解鎖。',
      { hp: 220, def: 18, atk: 22 },
      { vfxColor: '#ffe073', ambientFx: 'feather', unlockOnAwakened: true },
    ),
  ],
  mage: [
    mkOutfit(
      'mage_outfit_classic',
      '蒼藍星紋魔導裙',
      0,
      '經典',
      '/assets/char_mage.png',
      '粉藍配藏青星紋斗篷與尖頂帽，溫柔又神秘。',
      {},
      { isClassic: true, vfxColor: '#7be0ff' },
    ),
    mkOutfit(
      'mage_outfit_sakura',
      '櫻月花詠魔導裙',
      1500,
      '稀有',
      '/assets/skins/outfit_mage_sakura.png',
      '粉櫻奶白蕾絲魔導袍與花瓣垂墜尖頂帽。',
      { atk: 12, mp: 40 },
      { vfxColor: '#ffb3d1', ambientFx: 'sakura' },
    ),
    mkOutfit(
      'mage_outfit_forest',
      '翡翠精靈詠唱袍',
      3800,
      '史詩',
      '/assets/skins/outfit_mage_forest.png',
      '薄荷翡翠葉紋魔導裝，聽說連毒菇精靈都唔敢埋身。',
      { atk: 20, hp: 70, mp: 45 },
      { vfxColor: '#7cebb7', ambientFx: 'glint' },
    ),
    mkOutfit(
      'mage_outfit_seraph',
      '聖詠天穹大魔導袍',
      8000,
      '傳說',
      '/assets/skins/outfit_mage_seraph.png',
      '純白冰藍裡襯星辰大法袍；Lv.60 覺醒免費解鎖。',
      { atk: 32, hp: 120, mp: 80 },
      { vfxColor: '#ffe073', ambientFx: 'feather', unlockOnAwakened: true },
    ),
  ],
  gunner: [
    mkOutfit(
      'gunner_outfit_classic',
      '微風遊俠短披風',
      0,
      '經典',
      '/assets/char_gunner.png',
      '藏青短外套配薄荷綠披風與皮革彈袋。',
      {},
      { isClassic: true, vfxColor: '#b9e6ff' },
    ),
    mkOutfit(
      'gunner_outfit_sky',
      '蒼空飛艇船長裝',
      1500,
      '稀有',
      '/assets/skins/outfit_gunner_sky.png',
      '晴藍船長軍服與象牙白披風，帶住夢想翱翔雲海。',
      { atk: 12, speed: 12 },
      { vfxColor: '#98e2ff', ambientFx: 'glint' },
    ),
    mkOutfit(
      'gunner_outfit_crimson',
      '緋紅怪盜紳士裝',
      3800,
      '史詩',
      '/assets/skins/outfit_gunner_crimson.png',
      '復古酒紅禮裝配香檳金披風，今晚偷走 Boss 嘅寶箱！',
      { atk: 22, crit: 0.03 },
      { vfxColor: '#ff96b0', ambientFx: 'glint' },
    ),
    mkOutfit(
      'gunner_outfit_seraph',
      '聖翼白銀審判裝',
      8000,
      '傳說',
      '/assets/skins/outfit_gunner_seraph.png',
      '純白金紋大衣配天藍聖披風；Lv.60 覺醒免費解鎖。',
      { atk: 34, hp: 130, crit: 0.03 },
      { vfxColor: '#ffe073', ambientFx: 'feather', unlockOnAwakened: true },
    ),
  ],
};

export function getClassOutfits(classId) {
  return CLASS_OUTFITS[classId] || CLASS_OUTFITS.maid;
}

export function getDefaultOutfitId(classId) {
  return getClassOutfits(classId)[0].id;
}

export function getOutfitItem(classId, outfitId) {
  const list = getClassOutfits(classId);
  const rawId = typeof outfitId === 'object' && outfitId !== null ? outfitId.outfit : outfitId;
  return list.find((it) => it.id === rawId) || list[0];
}

export function findOutfitById(outfitId) {
  if (!outfitId || typeof outfitId !== 'string') return null;
  for (const [clsId, list] of Object.entries(CLASS_OUTFITS)) {
    const found = list.find((it) => it.id === outfitId);
    if (found) return { ...found, classId: clsId };
  }
  return null;
}

export function getSeraphimOutfitId(classId) {
  const list = getClassOutfits(classId);
  return list[list.length - 1].id;
}

export function getClassOutfitPaths(classId) {
  const list = getClassOutfits(classId);
  return list.filter((it) => !it.isClassic && it.assetPath).map((it) => it.assetPath);
}

export function normalizeEquippedOutfit(classId, rawEquipped) {
  if (typeof rawEquipped === 'string') {
    return getOutfitItem(classId, rawEquipped).id;
  }
  if (rawEquipped && typeof rawEquipped === 'object' && typeof rawEquipped.outfit === 'string') {
    return getOutfitItem(classId, rawEquipped.outfit).id;
  }
  return getDefaultOutfitId(classId);
}

export function getOutfitBonuses(classId, rawEquipped) {
  const item = getOutfitItem(classId, normalizeEquippedOutfit(classId, rawEquipped));
  return { ...ZERO_BONUS, ...(item?.bonuses || {}) };
}

// 安全遷移 V3.0 單字串及 V3.1 三欄位存檔至 V3.2 純全套時裝格式
export function migrateSkinsToV32(classId, rawSkins, awakened = false) {
  const list = getClassOutfits(classId);
  const defId = list[0].id;
  const seraphId = list[list.length - 1].id;
  const validIds = new Set(list.map((it) => it.id));
  const ownedSet = new Set([defId]);

  const legacyMap = {
    sakura_bride: list[1]?.id,
    emerald_elf: list[1]?.id,
    starlight_witch: list[2]?.id,
    crimson_noble: list[2]?.id,
    seraphim_white: seraphId,
  };

  if (Array.isArray(rawSkins?.owned)) {
    for (const rawId of rawSkins.owned) {
      if (typeof rawId !== 'string') continue;
      if (validIds.has(rawId)) {
        ownedSet.add(rawId);
      } else if (legacyMap[rawId]) {
        ownedSet.add(legacyMap[rawId]);
      }
    }
  }
  if (awakened) {
    ownedSet.add(seraphId);
  }

  let candidate = null;
  if (typeof rawSkins?.equipped === 'string') {
    candidate = validIds.has(rawSkins.equipped) ? rawSkins.equipped : legacyMap[rawSkins.equipped] || defId;
  } else if (rawSkins?.equipped && typeof rawSkins.equipped === 'object' && typeof rawSkins.equipped.outfit === 'string') {
    const eqOutfit = rawSkins.equipped.outfit;
    candidate = validIds.has(eqOutfit) ? eqOutfit : legacyMap[eqOutfit] || defId;
  } else {
    candidate = defId;
  }

  return {
    equipped: ownedSet.has(candidate) ? candidate : defId,
    owned: Array.from(ownedSet),
  };
}

// 繪製柔和粉彩水彩環境粒子（高階時裝點綴，絕非螢光圓球）
function drawSoftAmbientFx(ctx, fxType, x, y, drawH, time) {
  if (!fxType || fxType === 'none') return;
  ctx.save();
  ctx.translate(x, y - drawH * 0.45);
  const count = fxType === 'feather' ? 4 : 3;
  for (let i = 0; i < count; i++) {
    const phase = time * 1.45 + i * ((Math.PI * 2) / count);
    const ox = Math.cos(phase) * (drawH * 0.34);
    const oy = Math.sin(phase * 1.3) * (drawH * 0.24);
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(Math.sin(phase * 1.7) * 0.5);
    ctx.globalAlpha = 0.55 + Math.sin(time * 2.5 + i) * 0.25;
    if (fxType === 'sakura') {
      ctx.fillStyle = '#ffd1e1';
      ctx.strokeStyle = '#b06480';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.2, 2.2, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (fxType === 'feather') {
      ctx.fillStyle = '#fff9e6';
      ctx.strokeStyle = '#c9a14c';
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.0, 2.0, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#fff6cf';
      ctx.beginPath();
      ctx.moveTo(0, -4.5);
      ctx.quadraticCurveTo(1, -1, 4.5, 0);
      ctx.quadraticCurveTo(1, 1, 0, 4.5);
      ctx.quadraticCurveTo(-1, 1, -4.5, 0);
      ctx.quadraticCurveTo(-1, -1, 0, -4.5);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

/**
 * 共享全套水彩時裝渲染器：同時用於遊戲世界畫布（engine.js）及衣櫃即時預覽（ui.js）
 */
export function drawCharacterOutfit(ctx, opts) {
  const {
    classId = 'maid',
    outfitId,
    getOutfitImg,
    fallbackImg,
    x = 0,
    y = 0,
    drawH = 96,
    facing = 1,
    squashX = 1,
    squashY = 1,
    time = 0,
    hurtFlash = 0,
    showAmbientFx = true,
  } = opts;

  const outfit = getOutfitItem(classId, outfitId);
  if (showAmbientFx && outfit.ambientFx && outfit.ambientFx !== 'none') {
    drawSoftAmbientFx(ctx, outfit.ambientFx, x, y, drawH, time);
  }

  const spriteImg = outfit.isClassic
    ? fallbackImg
    : (getOutfitImg?.(outfit.assetPath) || fallbackImg);
  if (!spriteImg) return;

  const iw = spriteImg.naturalWidth || spriteImg.width;
  const ih = spriteImg.naturalHeight || spriteImg.height;
  if (!iw || !ih) return;
  const drawW = (iw / ih) * drawH;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale((facing >= 0 ? 1 : -1) * squashX, squashY);
  if (hurtFlash > 0.2) ctx.filter = 'brightness(1.38)';
  ctx.drawImage(spriteImg, -drawW / 2, -drawH, drawW, drawH);
  ctx.filter = 'none';
  ctx.restore();
}

const hudPortraitCache = new Map();
export function renderOutfitPortraitDataUrl(classId, outfitId, fallbackImg, getOutfitImg) {
  const outfit = getOutfitItem(classId, normalizeEquippedOutfit(classId, outfitId));
  const customImg = outfit.isClassic ? null : getOutfitImg?.(outfit.assetPath);
  const srcImg = customImg || fallbackImg;
  if (!srcImg) return '';

  const key = `${classId}|${outfit.id}|${customImg ? 'ok' : 'fb'}`;
  if (hudPortraitCache.has(key)) return hudPortraitCache.get(key);

  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.35, 8, size * 0.5, size * 0.5, size * 0.58);
  bg.addColorStop(0, '#fffdf7');
  bg.addColorStop(0.68, '#f5ecd9');
  bg.addColorStop(1, '#e6d3ad');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const iw = srcImg.naturalWidth || srcImg.width;
  const ih = srcImg.naturalHeight || srcImg.height;
  if (iw && ih) {
    const cropSide = Math.min(iw, ih * 0.62);
    ctx.drawImage(srcImg, (iw - cropSide) / 2, ih * 0.02, cropSide, cropSide, 0, 0, size, size);
  }

  const url = c.toDataURL('image/png');
  hudPortraitCache.set(key, url);
  return url;
}
