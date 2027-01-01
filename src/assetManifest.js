/**
 * src/assetManifest.js
 * 統一管理所有靜態美術資源路徑（使用 /assets/... 確保 Vercel 部署無破圖）、
 * 職業／怪物／表情符號設定與粉彩佔位圖 Fallback。
 */

export const ASSET_PATHS = {
  map_angel_city: '/assets/map_angel_city.jpg',
  char_maid: '/assets/char_maid.png',
  char_butler: '/assets/char_butler.png',
  char_knight: '/assets/char_knight.png',
  char_mage: '/assets/char_mage.png',
  char_gunner: '/assets/char_gunner.png',
  npc_blacksmith: '/assets/npc_blacksmith.png',
  mob_slime: '/assets/mob_slime.png',
  mob_rabbit: '/assets/mob_rabbit.png',
  mob_angel_king: '/assets/mob_angel_king.png',
};

export const EMOTES = [
  { id: 'heart', icon: '❤️', label: '愛心' },
  { id: 'sweat', icon: '💧', label: '流汗' },
  { id: 'anger', icon: '💢', label: '發怒' },
  { id: 'music', icon: '🎵', label: '音符' },
  { id: 'question', icon: '❓', label: '問號' },
  { id: 'sparkle', icon: '✨', label: '閃亮' },
];

export const CLASSES = {
  maid: {
    id: 'maid',
    name: '戰鬥女僕',
    title: '天使城侍從長',
    bio: '揮舞聖晶掃把長槍，兼具可愛爆發力與疾風掃蕩技。',
    weaponName: '星晶天使掃把槍',
    spriteKey: 'char_maid',
    themeColor: '#69c6ea',
    accentColor: '#ffe0f0',
    baseStats: { hp: 360, mp: 180, atk: 44, def: 12, range: 135, speed: 245, crit: 0.22 },
    skills: [
      { id: 's1', key: 'F1', numKey: '1', name: '星光橫掃', icon: '🧹', mpCost: 14, cooldown: 2.2, dmgMult: 1.85, aoeRadius: 120, vfxType: 'slash_cyan', desc: '揮出冰藍星芒弧波橫掃前方敵人' },
      { id: 's2', key: 'F2', numKey: '2', name: '天使羽擊', icon: '🪽', mpCost: 22, cooldown: 4.0, dmgMult: 2.4, aoeRadius: 145, vfxType: 'holy_burst', desc: '召來羽毛聖光連擊周圍目標' },
      { id: 's3', key: 'F3', numKey: '3', name: '女僕元氣茶', icon: '🍵', mpCost: 24, cooldown: 6.5, dmgMult: 0, healPct: 0.42, aoeRadius: 0, vfxType: 'heal', desc: '瞬間回復 42% 最大 HP 並振奮士氣' },
      { id: 's4', key: 'F4', numKey: '4', name: '清潔大風暴', icon: '🌀', mpCost: 38, cooldown: 8.5, dmgMult: 3.4, aoeRadius: 210, vfxType: 'vortex', desc: '捲起超大範圍粉彩星塵旋風重創群怪' },
    ],
  },
  butler: {
    id: 'butler',
    name: '皇家執事',
    title: '銀翼首席執事',
    bio: '單片眼鏡下隱藏凌厲劍術，高爆擊優雅細劍與紅茶結界。',
    weaponName: '白金皇家禮劍',
    spriteKey: 'char_butler',
    themeColor: '#9fb4d8',
    accentColor: '#f5e1a4',
    baseStats: { hp: 380, mp: 170, atk: 46, def: 13, range: 128, speed: 252, crit: 0.28 },
    skills: [
      { id: 's1', key: 'F1', numKey: '1', name: '優雅突刺', icon: '🤺', mpCost: 14, cooldown: 2.0, dmgMult: 1.95, aoeRadius: 110, vfxType: 'thrust_gold', desc: '疾速閃身突刺並大幅提高爆擊率' },
      { id: 's2', key: 'F2', numKey: '2', name: '紅茶劍舞', icon: '☕', mpCost: 24, cooldown: 4.2, dmgMult: 2.55, aoeRadius: 155, vfxType: 'slash_gold', desc: '華麗金芒連環斬擊周圍魔物' },
      { id: 's3', key: 'F3', numKey: '3', name: '紳士加護', icon: '🛡️', mpCost: 22, cooldown: 7.0, dmgMult: 0, healPct: 0.36, aoeRadius: 0, vfxType: 'heal', desc: '回復 36% HP 並張開金色優雅護盾' },
      { id: 's4', key: 'F4', numKey: '4', name: '銀月終幕', icon: '🌙', mpCost: 36, cooldown: 8.5, dmgMult: 3.6, aoeRadius: 200, vfxType: 'star_cross', desc: '綻放十字銀金劍陣，審判範圍敵人' },
    ],
  },
  knight: {
    id: 'knight',
    name: '聖殿騎士',
    title: '晨光守望者',
    bio: '高血量與堅實防禦，揮動聖光大劍守護隊友與迎戰世界王。',
    weaponName: '熾光聖殿巨劍',
    spriteKey: 'char_knight',
    themeColor: '#f0cb6c',
    accentColor: '#d9f2ff',
    baseStats: { hp: 460, mp: 140, atk: 42, def: 19, range: 120, speed: 230, crit: 0.18 },
    skills: [
      { id: 's1', key: 'F1', numKey: '1', name: '聖光重斬', icon: '⚔️', mpCost: 12, cooldown: 2.2, dmgMult: 1.9, aoeRadius: 130, vfxType: 'slash_gold', desc: '厚重聖金劍氣劈向魔物' },
      { id: 's2', key: 'F2', numKey: '2', name: '十字審判', icon: '✝️', mpCost: 22, cooldown: 4.5, dmgMult: 2.6, aoeRadius: 175, vfxType: 'star_cross', desc: '降下神聖十字光柱範圍懲戒' },
      { id: 's3', key: 'F3', numKey: '3', name: '天使庇護', icon: '✨', mpCost: 20, cooldown: 6.8, dmgMult: 0, healPct: 0.45, aoeRadius: 0, vfxType: 'heal', desc: '呼喚天使祝福回復 45% 最大 HP' },
      { id: 's4', key: 'F4', numKey: '4', name: '天罰聖槍', icon: '🌟', mpCost: 34, cooldown: 9.0, dmgMult: 3.55, aoeRadius: 230, vfxType: 'holy_burst', desc: '爆發巨大聖光震盪波震撼草原' },
    ],
  },
  mage: {
    id: 'mage',
    name: '星辰魔導師',
    title: '蒼穹詠唱者',
    bio: '超遠程星辰水晶法術，群體清怪效率冠絕天使城。',
    weaponName: '蒼藍星紋法杖',
    spriteKey: 'char_mage',
    themeColor: '#6da5f7',
    accentColor: '#ffe794',
    baseStats: { hp: 310, mp: 270, atk: 50, def: 9, range: 265, speed: 228, crit: 0.24 },
    skills: [
      { id: 's1', key: 'F1', numKey: '1', name: '星塵光彈', icon: '💠', mpCost: 16, cooldown: 1.9, dmgMult: 1.95, aoeRadius: 130, vfxType: 'magic_star', desc: '射出追蹤星芒結晶造成範圍爆炸' },
      { id: 's2', key: 'F2', numKey: '2', name: '冰霜星環', icon: '❄️', mpCost: 28, cooldown: 4.0, dmgMult: 2.6, aoeRadius: 190, vfxType: 'frost_ring', desc: '在目標處展開夢幻冰藍魔法陣' },
      { id: 's3', key: 'F3', numKey: '3', name: '祈願甘露', icon: '💧', mpCost: 26, cooldown: 6.5, dmgMult: 0, healPct: 0.48, aoeRadius: 0, vfxType: 'heal', desc: '柔和星光回復 48% 最大 HP' },
      { id: 's4', key: 'F4', numKey: '4', name: '流星殞落', icon: '☄️', mpCost: 48, cooldown: 8.8, dmgMult: 3.85, aoeRadius: 245, vfxType: 'meteor', desc: '召喚滿天流星雨轟炸彩虹草原' },
    ],
  },
  gunner: {
    id: 'gunner',
    name: '雙槍遊俠',
    title: '微風神射手',
    bio: '靈活高機動遠程雙槍，連射節奏爽快、撿寶刷王兩相宜。',
    weaponName: '銀翼雙左輪槍',
    spriteKey: 'char_gunner',
    themeColor: '#5ec9b6',
    accentColor: '#fce5a2',
    baseStats: { hp: 340, mp: 190, atk: 47, def: 11, range: 280, speed: 262, crit: 0.30 },
    skills: [
      { id: 's1', key: 'F1', numKey: '1', name: '雙重速射', icon: '🔫', mpCost: 14, cooldown: 1.7, dmgMult: 1.9, aoeRadius: 110, vfxType: 'bullet_twin', desc: '左右左輪交替發射銀光彈幕' },
      { id: 's2', key: 'F2', numKey: '2', name: '散射星彈', icon: '💥', mpCost: 24, cooldown: 3.8, dmgMult: 2.5, aoeRadius: 185, vfxType: 'bullet_fan', desc: '扇形掃射多發附魔破甲彈' },
      { id: 's3', key: 'F3', numKey: '3', name: '疾風補給', icon: '🍃', mpCost: 20, cooldown: 6.5, dmgMult: 0, healPct: 0.38, aoeRadius: 0, vfxType: 'heal', desc: '迅速包紮回復 38% HP 並提振節奏' },
      { id: 's4', key: 'F4', numKey: '4', name: '亂舞絕殺', icon: '🎯', mpCost: 40, cooldown: 8.5, dmgMult: 3.7, aoeRadius: 215, vfxType: 'bullet_storm', desc: '釋放全角度華麗子彈風暴' },
    ],
  },
};

export const CLASS_ORDER = ['maid', 'butler', 'knight', 'mage', 'gunner'];

export const MOBS = {
  slime: {
    id: 'slime',
    name: '天使水滴史萊姆',
    lv: 3,
    spriteKey: 'mob_slime',
    maxHp: 210,
    atk: 16,
    exp: 115, // 5倍私服經驗
    goldRange: [65, 130],
    renderHeight: 92,
    speed: 62,
    isBoss: false,
  },
  rabbit: {
    id: 'rabbit',
    name: '毛毛花環白兔',
    lv: 6,
    spriteKey: 'mob_rabbit',
    maxHp: 320,
    atk: 24,
    exp: 165, // 5倍私服經驗
    goldRange: [95, 185],
    renderHeight: 102,
    speed: 88,
    isBoss: false,
  },
  angel_king: {
    id: 'angel_king',
    name: '黃金熾天使波利王',
    lv: 20,
    spriteKey: 'mob_angel_king',
    maxHp: 9000,
    atk: 54,
    exp: 2800,
    goldRange: [2600, 3400],
    renderHeight: 224,
    speed: 44,
    isBoss: true,
    respawnSeconds: 45,
  },
};

// 強化機率與花費表（+1~+4 必成，+5 起有機會爆裝歸零）
export const ENHANCE_TABLE = [
  { targetLv: 1, rate: 1.0, gold: 150, stones: 1, label: '微光祝福' },
  { targetLv: 2, rate: 1.0, gold: 220, stones: 1, label: '柔和星輝' },
  { targetLv: 3, rate: 1.0, gold: 320, stones: 1, label: '清風淬鍊' },
  { targetLv: 4, rate: 1.0, gold: 450, stones: 1, label: '白銀刻紋' },
  { targetLv: 5, rate: 0.80, gold: 650, stones: 2, label: '蒼藍靈光' },
  { targetLv: 6, rate: 0.68, gold: 900, stones: 2, label: '晶藍聖芒' },
  { targetLv: 7, rate: 0.56, gold: 1200, stones: 3, label: '聖金光環' },
  { targetLv: 8, rate: 0.44, gold: 1600, stones: 3, label: '耀金天輝' },
  { targetLv: 9, rate: 0.34, gold: 2200, stones: 4, label: '紫炎霸氣' },
  { targetLv: 10, rate: 0.25, gold: 3000, stones: 5, label: '熾天使之翼' },
];

export const ENHANCE_MILESTONES = {
  5: { name: '蒼藍靈光', color: '#58d4ff' },
  7: { name: '聖金光環', color: '#ffd85e' },
  9: { name: '紫炎粒子', color: '#c47dff' },
  10: { name: '熾天使之翼', color: '#fff0a8' },
};

function createPlaceholderMap() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 576;
  const ctx = c.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 1024, 576);
  grad.addColorStop(0, '#c8ecff');
  grad.addColorStop(0.48, '#f0e9d8');
  grad.addColorStop(0.55, '#9ed97d');
  grad.addColorStop(1, '#79c264');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 576);

  ctx.fillStyle = 'rgba(255,252,240,0.9)';
  ctx.beginPath();
  ctx.ellipse(360, 290, 260, 170, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#d9bc7a';
  ctx.lineWidth = 6;
  ctx.stroke();

  ctx.fillStyle = '#8ad4ff';
  ctx.beginPath();
  ctx.ellipse(370, 270, 75, 50, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#5a463a';
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('天使城・彩虹草原（佔位地圖）', 512, 48);
  return c;
}

function createPlaceholderSprite(key) {
  const isBoss = key === 'mob_angel_king';
  const isMob = key.startsWith('mob_');
  const h = isBoss ? 320 : isMob ? 160 : 256;
  const w = isBoss ? 320 : isMob ? 160 : 180;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  const colors = {
    char_maid: '#7cc8ee',
    char_butler: '#98add2',
    char_knight: '#f3d177',
    char_mage: '#73a6f7',
    char_gunner: '#6fd1c0',
    npc_blacksmith: '#c88c5d',
    mob_slime: '#8cd8ff',
    mob_rabbit: '#fff6ee',
    mob_angel_king: '#ffd562',
  };
  const col = colors[key] || '#a8d8ff';

  ctx.save();
  ctx.strokeStyle = '#473634';
  ctx.lineWidth = 4;
  ctx.fillStyle = col;
  ctx.beginPath();
  if (isMob) {
    ctx.ellipse(w / 2, h * 0.56, w * 0.34, h * 0.34, 0, 0, Math.PI * 2);
  } else {
    ctx.roundRect(w * 0.25, h * 0.36, w * 0.5, h * 0.52, 24);
  }
  ctx.fill();
  ctx.stroke();

  if (!isMob) {
    ctx.fillStyle = '#ffe9dc';
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.26, w * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // cute eyes
  ctx.fillStyle = '#3b2e33';
  const ey = isMob ? h * 0.54 : h * 0.27;
  const dx = isMob ? w * 0.11 : w * 0.08;
  ctx.beginPath();
  ctx.arc(w / 2 - dx, ey, isMob ? 6 : 4.5, 0, Math.PI * 2);
  ctx.arc(w / 2 + dx, ey, isMob ? 6 : 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return c;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

/**
 * 預載所有遊戲圖片；若個別載入失敗則自動回退至精緻粉彩佔位圖，避免黑畫面。
 */
export async function loadAllAssets(onProgress) {
  const entries = Object.entries(ASSET_PATHS);
  const assets = {};
  const failed = [];
  let loadedCount = 0;

  await Promise.all(
    entries.map(async ([key, url]) => {
      try {
        assets[key] = await loadImage(url);
      } catch (err) {
        console.warn(`[AssetManifest] 無法載入 ${url}，啟用佔位圖`, err);
        failed.push(key);
        assets[key] = key === 'map_angel_city' ? createPlaceholderMap() : createPlaceholderSprite(key);
      } finally {
        loadedCount += 1;
        if (onProgress) onProgress(loadedCount / entries.length, loadedCount, entries.length);
      }
    }),
  );

  return { assets, failed };
}

/**
 * 由角色全身透明 PNG 自動裁切上半身／頭部作為左上角圓形頭像
 */
const portraitCache = new Map();
export function createPortraitDataUrl(img, cacheKey) {
  if (cacheKey && portraitCache.has(cacheKey)) return portraitCache.get(cacheKey);
  if (!img) return '';
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');

  // 淡粉藍夢幻圓底
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.35, 8, size * 0.5, size * 0.5, size * 0.55);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.65, '#d6f1ff');
  bg.addColorStop(1, '#8bc8ef');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  // 取上半部 60% 高度置中顯示臉部與胸甲
  const cropSide = Math.min(iw, ih * 0.62);
  const sx = (iw - cropSide) / 2;
  const sy = ih * 0.02;
  ctx.drawImage(img, sx, sy, cropSide, cropSide, 0, 0, size, size);

  const url = c.toDataURL('image/png');
  if (cacheKey) portraitCache.set(cacheKey, url);
  return url;
}
