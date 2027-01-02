/**
 * src/skins.js — V3.1 模組化粉彩水彩換裝系統
 * - 完全符合 ART_STYLE.md（零 hue-rotate 濾鏡、零生硬幾何帽飾）
 * - 拆分為【頭飾 head】【衣服 outfit】【武器 weapon】三個獨立可混搭欄位
 * - 五大職業各自擁有度身訂造嘅專屬外觀目錄與精準紙娃娃錨點
 */

export const COSMETIC_SLOTS = ['head', 'outfit', 'weapon'];

export const SLOT_META = {
  head: { id: 'head', label: '頭飾', short: '頭' },
  outfit: { id: 'outfit', label: '衣服', short: '衣' },
  weapon: { id: 'weapon', label: '武器', short: '武' },
};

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

// 各職業校準後嘅紙娃娃基準錨點（相對於腳底置中立繪寬高 0..1，已通過 skins_paperdoll_qa.png 實圖驗證）
const CLASS_ANCHORS = {
  maid: {
    head: { x: 0.50, y: 0.068, sizeRatio: 0.31 },
    hand: { x: 0.85, y: 0.40 },
    grip: { x: 0.62, y: 0.38 },
    weaponScale: 0.76,
    dual: false,
    swingDir: 1,
    portraitCrop: { y: 0.01, hRatio: 0.56 },
  },
  butler: {
    head: { x: 0.46, y: 0.055, sizeRatio: 0.33 },
    hand: { x: 0.20, y: 0.65 },
    grip: { x: 0.76, y: 0.24 },
    weaponScale: 0.60,
    dual: false,
    swingDir: -1,
    portraitCrop: { y: 0.01, hRatio: 0.56 },
  },
  knight: {
    head: { x: 0.52, y: 0.058, sizeRatio: 0.30 },
    hand: { x: 0.42, y: 0.59 },
    grip: { x: 0.26, y: 0.74 },
    weaponScale: 0.74,
    dual: false,
    swingDir: 1,
    portraitCrop: { y: 0.01, hRatio: 0.56 },
  },
  mage: {
    head: { x: 0.50, y: 0.145, sizeRatio: 0.37 },
    hand: { x: 0.14, y: 0.53 },
    grip: { x: 0.48, y: 0.48 },
    weaponScale: 0.84,
    dual: false,
    swingDir: 1,
    portraitCrop: { y: 0.00, hRatio: 0.58 },
  },
  gunner: {
    head: { x: 0.49, y: 0.105, sizeRatio: 0.34 },
    hand: { x: 0.11, y: 0.44 },
    hand2: { x: 0.85, y: 0.53 },
    grip: { x: 0.72, y: 0.64 },
    weaponScale: 0.36,
    dual: true,
    swingDir: -1,
    portraitCrop: { y: 0.00, hRatio: 0.56 },
  },
};

const mkHead = (id, name, price, tier, assetPath, desc, bonuses, opts = {}) => ({
  id, slot: 'head', name, price, tier,
  isDefault: !assetPath,
  assetPath: assetPath || null,
  previewPath: assetPath || null,
  desc,
  bonuses: { ...ZERO_BONUS, ...(bonuses || {}) },
  bonusLabel: formatBonusLabel(bonuses),
  dx: opts.dx || 0,
  dy: opts.dy || 0,
  scaleMul: opts.scaleMul || 1,
  isFloating: Boolean(opts.isFloating),
  unlockOnAwakened: Boolean(opts.unlockOnAwakened),
});

const mkOutfit = (id, name, price, tier, bodyPath, desc, bonuses, opts = {}) => ({
  id, slot: 'outfit', name, price, tier,
  isClassic: Boolean(opts.isClassic),
  bodyPath,
  previewPath: opts.previewPath || bodyPath,
  desc,
  bonuses: { ...ZERO_BONUS, ...(bonuses || {}) },
  bonusLabel: formatBonusLabel(bonuses),
  ambientFx: opts.ambientFx || 'none',
  unlockOnAwakened: Boolean(opts.unlockOnAwakened),
});

const mkWeapon = (id, name, price, tier, assetPath, desc, bonuses, opts = {}) => ({
  id, slot: 'weapon', name, price, tier,
  isClassic: Boolean(opts.isClassic),
  assetPath,
  previewPath: assetPath,
  desc,
  bonuses: { ...ZERO_BONUS, ...(bonuses || {}) },
  bonusLabel: formatBonusLabel(bonuses),
  vfxColor: opts.vfxColor || '#7ad4ff',
  ambientFx: opts.ambientFx || 'none',
  unlockOnAwakened: Boolean(opts.unlockOnAwakened),
});

export const CLASS_COSMETICS = {
  maid: {
    head: [
      mkHead('maid_head_default', '原版蕾絲女僕箍', 0, '經典', null, '聯盟派發嘅經典白蕾絲女僕頭箍與天使翼髮夾。', {}),
      mkHead('maid_head_sakura_bow', '櫻語蕾絲蝴蝶結', 450, '精選', '/assets/skins/head_maid_sakura_bow.png', '雙層粉紅櫻花緞帶配小金鈴，行路叮叮作響。', { hp: 25 }, { dy: -0.005, scaleMul: 0.92 }),
      mkHead('maid_head_bunny_lace', '奶油蕾絲兔耳', 950, '稀有', '/assets/skins/head_maid_bunny_lace.png', '軟綿綿奶白粉耳配蕾絲髮箍，全城最搶眼。', { speed: 10 }, { dy: -0.045, scaleMul: 1.05 }),
      mkHead('maid_head_floral_bonnet', '晨露花環蕾絲冠', 1600, '史詩', '/assets/skins/head_maid_floral_bonnet.png', '彩虹草原新鮮採摘嘅粉彩花環，自帶淡淡清香。', { hp: 45, mp: 20 }, { dy: -0.015, scaleMul: 1.02 }),
      mkHead('maid_head_seraph_tiara', '熾翼聖殿公主冠', 3200, '傳說', '/assets/skins/head_maid_seraph_tiara.png', '白金羽翼與冰藍寶石雕成，Lv.60 覺醒免費解鎖。', { hp: 80, crit: 0.02 }, { dy: -0.032, scaleMul: 0.96, unlockOnAwakened: true }),
    ],
    outfit: [
      mkOutfit('maid_outfit_classic', '經典藍白女僕裝', 0, '經典', '/assets/skins/body_maid_classic.png', '俐落大方嘅深藍蕾絲戰鬥女僕制服。', {}, { isClassic: true, previewPath: '/assets/char_maid.png' }),
      mkOutfit('maid_outfit_sakura', '櫻吹雪花嫁女僕裝', 1400, '稀有', '/assets/skins/outfit_maid_sakura.png', '櫻花粉與象牙白多層蕾絲禮裝，行路伴隨淡櫻微光。', { hp: 65, atk: 8 }, { ambientFx: 'sakura' }),
      mkOutfit('maid_outfit_alice', '蒼藍愛麗絲茶會裝', 3600, '史詩', '/assets/skins/outfit_maid_alice.png', '天空粉藍茶會洋裝與雪白圍裙，優雅又不失機動性。', { hp: 90, mp: 30, speed: 8 }, { ambientFx: 'glint' }),
      mkOutfit('maid_outfit_seraph', '純白聖殿女僕禮裝', 7800, '傳說', '/assets/skins/outfit_maid_seraph.png', '香檳金刺繡純白聖裝；Lv.60 熾天使覺醒免費解鎖。', { hp: 150, atk: 24, crit: 0.02 }, { ambientFx: 'feather', unlockOnAwakened: true }),
    ],
    weapon: [
      mkWeapon('maid_wpn_classic', '星晶天使掃把槍', 0, '經典', '/assets/skins/wpn_maid_classic.png', '潔淨掃蕩兼用冰藍水晶矛頭，女僕標配武器。', {}, { isClassic: true, vfxColor: '#7be0ff' }),
      mkWeapon('maid_wpn_sakura', '櫻花緞帶魔導掃把', 800, '稀有', '/assets/skins/wpn_maid_sakura.png', '粉櫻結晶矛尖繫上緞帶，橫掃時飄出櫻粉星芒。', { atk: 12 }, { vfxColor: '#ff9ec4', ambientFx: 'sakura' }),
      mkWeapon('maid_wpn_coral', '珊瑚潮汐珍珠槍', 2400, '史詩', '/assets/skins/wpn_maid_coral.png', '海灣貝殼與珍珠鍛造嘅水藍三叉掃把矛。', { atk: 22, crit: 0.02 }, { vfxColor: '#58e2f5' }),
      mkWeapon('maid_wpn_seraph', '熾翼聖晶掃把槍', 5600, '傳說', '/assets/skins/wpn_maid_seraph.png', '聖金天使羽翼結晶長矛；Lv.60 覺醒免費解鎖。', { atk: 36, crit: 0.03 }, { vfxColor: '#ffe073', ambientFx: 'feather', unlockOnAwakened: true }),
    ],
  },
  butler: {
    head: [
      mkHead('butler_head_default', '原版銀藍單片鏡', 0, '經典', null, '皇家執事標配金邊單片眼鏡與銀藍碎髮。', {}),
      mkHead('butler_head_tophat', '紳士藍金迷你禮帽', 500, '精選', '/assets/skins/head_butler_tophat.png', '斜戴嘅藏青鑲金迷你禮帽，插住一枝白羽更顯氣派。', { mp: 20 }, { dy: -0.025, scaleMul: 0.90 }),
      mkHead('butler_head_laurel', '香檳金桂冠髮飾', 1100, '稀有', '/assets/skins/head_butler_laurel.png', '細緻白金月桂葉配珍珠，優雅皇家禮賓象徵。', { crit: 0.02 }, { dy: -0.005, scaleMul: 0.94 }),
      mkHead('butler_head_star_beret', '星夜絨毛貝雷帽', 1800, '史詩', '/assets/skins/head_butler_star_beret.png', '暮藍絲絨貝雷帽綴有星辰吊墜，星象執事最愛。', { atk: 12, mp: 25 }, { dy: -0.02, scaleMul: 0.92 }),
      mkHead('butler_head_seraph_halo', '金絲聖翼光環', 3400, '傳說', '/assets/skins/head_butler_seraph_halo.png', '鏤空香檳金浮空聖環配細白羽，Lv.60 覺醒免費解鎖。', { hp: 70, crit: 0.03 }, { dy: -0.078, scaleMul: 0.98, isFloating: true, unlockOnAwakened: true }),
    ],
    outfit: [
      mkOutfit('butler_outfit_classic', '皇家藏青燕尾服', 0, '經典', '/assets/skins/body_butler_classic.png', '挺拔合身嘅黑金鑲邊皇家執事燕尾服。', {}, { isClassic: true, previewPath: '/assets/char_butler.png' }),
      mkOutfit('butler_outfit_white', '白金宮廷燕尾服', 1500, '稀有', '/assets/skins/outfit_butler_white.png', '象牙白配粉藍絲綢背心，盡顯天使城宮廷風範。', { hp: 60, atk: 10 }, { ambientFx: 'glint' }),
      mkOutfit('butler_outfit_rose', '緋紅薔薇晚禮服', 3800, '史詩', '/assets/skins/outfit_butler_rose.png', '復古酒紅貴族燕尾服，茶會同舞會都係全場焦點。', { hp: 95, atk: 18, crit: 0.02 }, { ambientFx: 'sakura' }),
      mkOutfit('butler_outfit_seraph', '熾翼聖殿大執事裝', 8000, '傳說', '/assets/skins/outfit_butler_seraph.png', '純白金紋大執事禮裝；Lv.60 熾天使覺醒免費解鎖。', { hp: 160, atk: 26, crit: 0.02 }, { ambientFx: 'feather', unlockOnAwakened: true }),
    ],
    weapon: [
      mkWeapon('butler_wpn_classic', '白金皇家禮劍', 0, '經典', '/assets/skins/wpn_butler_classic.png', '金紋護手精工細劍，突刺俐落優雅。', {}, { isClassic: true, vfxColor: '#ffe082' }),
      mkWeapon('butler_wpn_rose', '薔薇藤蔓禮劍', 850, '稀有', '/assets/skins/wpn_butler_rose.png', '玫瑰金護手纏繞粉嫩薔薇花，出手自帶淡雅花香。', { atk: 14 }, { vfxColor: '#f7a4be' }),
      mkWeapon('butler_wpn_starlight', '星藍水晶細劍', 2500, '史詩', '/assets/skins/wpn_butler_starlight.png', '冰藍星芒水晶鍛造劍身，出劍如流星劃空。', { atk: 24, crit: 0.02 }, { vfxColor: '#8ad8ff' }),
      mkWeapon('butler_wpn_seraph', '熾羽純白細劍', 5800, '傳說', '/assets/skins/wpn_butler_seraph.png', '白金羽翼護手聖劍；Lv.60 覺醒免費解鎖。', { atk: 38, crit: 0.03 }, { vfxColor: '#fff0a6', ambientFx: 'feather', unlockOnAwakened: true }),
    ],
  },
  knight: {
    head: [
      mkHead('knight_head_default', '原版銀翼耳飾', 0, '經典', null, '聖亞里昂騎士團見習生嘅銀白羽翼耳飾。', {}),
      mkHead('knight_head_wing_circlet', '銀翼守望額飾', 500, '精選', '/assets/skins/head_knight_wing_circlet.png', '鑲有天藍寶石與小天使翼嘅銀白聖騎士額環。', { hp: 35, def: 4 }, { dy: 0.03, scaleMul: 1.00 }),
      mkHead('knight_head_plume', '白羽禮儀騎士冠', 1200, '稀有', '/assets/skins/head_knight_plume.png', '香檳金騎士冠配上飄逸雪白羽翎，英氣十足。', { hp: 55, atk: 8 }, { dy: -0.02, scaleMul: 0.96 }),
      mkHead('knight_head_crimson_crest', '黎明赤金戰冠', 1900, '史詩', '/assets/skins/head_knight_crimson_crest.png', '紅寶石與暖金鑄成嘅獅鷲徽章王冠，守護氣勢拉滿。', { hp: 85, def: 8 }, { dy: -0.02, scaleMul: 0.94 }),
      mkHead('knight_head_seraph_crown', '熾天使聖光皇冠', 3600, '傳說', '/assets/skins/head_knight_seraph_crown.png', '純白金芒六芒星皇冠配細金聖環，Lv.60 覺醒免費解鎖。', { hp: 120, atk: 14, def: 10 }, { dy: -0.042, scaleMul: 1.00, isFloating: true, unlockOnAwakened: true }),
    ],
    outfit: [
      mkOutfit('knight_outfit_classic', '白銀金邊聖殿鎧', 0, '經典', '/assets/skins/body_knight_classic.png', '象牙白與香檳金點綴嘅輕便聖殿騎士甲。', {}, { isClassic: true, previewPath: '/assets/char_knight.png' }),
      mkOutfit('knight_outfit_azure', '蒼穹風翼輕鎧', 1600, '稀有', '/assets/skins/outfit_knight_azure.png', '粉藍肩甲配薄荷金腰帶，如清風般輕盈守護同伴。', { hp: 90, speed: 10 }, { ambientFx: 'glint' }),
      mkOutfit('knight_outfit_dawn', '黎明薔薇騎士禮鎧', 4000, '史詩', '/assets/skins/outfit_knight_dawn.png', '酒紅長披風與暖金胸徽，重現騎士團榮耀時代。', { hp: 140, def: 12, atk: 14 }, { ambientFx: 'glint' }),
      mkOutfit('knight_outfit_seraph', '熾天使聖光神鎧', 8200, '傳說', '/assets/skins/outfit_knight_seraph.png', '純白珍珠金聖光鎧甲；Lv.60 熾天使覺醒免費解鎖。', { hp: 220, def: 18, atk: 22 }, { ambientFx: 'feather', unlockOnAwakened: true }),
    ],
    weapon: [
      mkWeapon('knight_wpn_classic', '熾光聖殿巨劍', 0, '經典', '/assets/skins/wpn_knight_classic.png', '羽翼護手白銀大劍，聖殿騎士嘅信賴夥伴。', {}, { isClassic: true, vfxColor: '#ffe073' }),
      mkWeapon('knight_wpn_emerald', '翡翠風詠大劍', 900, '稀有', '/assets/skins/wpn_knight_emerald.png', '鑲嵌翡翠風晶嘅白銀巨劍，揮動間捲起森林微風。', { atk: 14, hp: 30 }, { vfxColor: '#76e8b5' }),
      mkWeapon('knight_wpn_dawn', '黎明赤陽禮劍', 2600, '史詩', '/assets/skins/wpn_knight_dawn.png', '緋紅寶石與香檳金蝕刻儀式大劍，氣勢恢弘。', { atk: 26, crit: 0.02 }, { vfxColor: '#ff96a3' }),
      mkWeapon('knight_wpn_seraph', '熾天使聖光神劍', 6000, '傳說', '/assets/skins/wpn_knight_seraph.png', '雙層金翼與聖環劍柄神兵；Lv.60 覺醒免費解鎖。', { atk: 42, hp: 60 }, { vfxColor: '#fff2a8', ambientFx: 'feather', unlockOnAwakened: true }),
    ],
  },
  mage: {
    head: [
      mkHead('mage_head_default', '原版星紋帽飾', 0, '經典', null, '星辰魔導師尖頂帽自帶嘅小星墜飾。', {}),
      mkHead('mage_head_star_charm', '金月星墜帽飾', 480, '精選', '/assets/skins/head_mage_star_charm.png', '彎月配垂掛冰藍水晶星，施法時微微閃耀。', { mp: 30 }, { dx: -0.055, dy: -0.02, scaleMul: 0.78 }),
      mkHead('mage_head_blossom', '春櫻花環帽飾', 1100, '稀有', '/assets/skins/head_mage_blossom.png', '溫柔粉紅櫻花與嫩葉編織喺尖頂帽緣，可愛又仙氣。', { hp: 40, mp: 25 }, { dy: 0.005, scaleMul: 0.96 }),
      mkHead('mage_head_crystal_tiara', '紫晶星冠帽飾', 1850, '史詩', '/assets/skins/head_mage_crystal_tiara.png', '薰衣草紫水晶尖冠，聚攏夜空魔力精華。', { atk: 14, mp: 35 }, { dy: 0.002, scaleMul: 0.80 }),
      mkHead('mage_head_seraph_astrolabe', '聖金星象浮環', 3500, '傳說', '/assets/skins/head_mage_seraph_astrolabe.png', '旋轉嘅金色星象儀光環，Lv.60 熾天使覺醒免費解鎖。', { atk: 20, mp: 60, crit: 0.02 }, { dy: -0.105, scaleMul: 0.86, isFloating: true, unlockOnAwakened: true }),
    ],
    outfit: [
      mkOutfit('mage_outfit_classic', '蒼藍星紋魔導裙', 0, '經典', '/assets/skins/body_mage_classic.png', '粉藍配藏青星紋斗篷與尖頂帽，溫柔又神秘。', {}, { isClassic: true, previewPath: '/assets/char_mage.png' }),
      mkOutfit('mage_outfit_sakura', '櫻月花詠魔導裙', 1500, '稀有', '/assets/skins/outfit_mage_sakura.png', '粉櫻奶白蕾絲魔導袍與花瓣垂墜尖頂帽。', { atk: 12, mp: 40 }, { ambientFx: 'sakura' }),
      mkOutfit('mage_outfit_forest', '翡翠精靈詠唱袍', 3800, '史詩', '/assets/skins/outfit_mage_forest.png', '薄荷翡翠葉紋魔導裝，聽說連毒菇精靈都唔敢埋身。', { atk: 20, hp: 70, mp: 45 }, { ambientFx: 'glint' }),
      mkOutfit('mage_outfit_seraph', '聖詠天穹大魔導袍', 8000, '傳說', '/assets/skins/outfit_mage_seraph.png', '純白冰藍裡襯星辰大法袍；Lv.60 覺醒免費解鎖。', { atk: 32, hp: 120, mp: 80 }, { ambientFx: 'feather', unlockOnAwakened: true }),
    ],
    weapon: [
      mkWeapon('mage_wpn_classic', '蒼藍星紋法杖', 0, '經典', '/assets/skins/wpn_mage_classic.png', '銀翼託住冰藍四角星水晶，魔導入門法杖。', {}, { isClassic: true, vfxColor: '#7be0ff' }),
      mkWeapon('mage_wpn_sakura', '櫻花新月法杖', 850, '稀有', '/assets/skins/wpn_mage_sakura.png', '玫瑰金彎月托起櫻粉花晶，垂掛迷你金櫻墜飾。', { atk: 16, mp: 20 }, { vfxColor: '#ffb3d1', ambientFx: 'sakura' }),
      mkWeapon('mage_wpn_forest', '翡翠森晶木杖', 2500, '史詩', '/assets/skins/wpn_mage_forest.png', '古老暖木雕琢葉紋，頂端鑲有溫潤翠綠靈珠。', { atk: 28, mp: 30 }, { vfxColor: '#7cebb7' }),
      mkWeapon('mage_wpn_seraph', '熾翼天穹聖杖', 5800, '傳說', '/assets/skins/wpn_mage_seraph.png', '純白金羽捧起金色星芒；Lv.60 覺醒免費解鎖。', { atk: 44, crit: 0.03 }, { vfxColor: '#ffea94', ambientFx: 'feather', unlockOnAwakened: true }),
    ],
  },
  gunner: {
    head: [
      mkHead('gunner_head_default', '原版羽徽貝雷帽', 0, '經典', null, '遊俠標準深藍奶白貝雷帽配白羽徽章。', {}),
      mkHead('gunner_head_goggles', '黃銅空艇護目鏡', 480, '精選', '/assets/skins/head_gunner_goggles.png', '復古黃銅鏡框與冰藍玻璃，飛艇冒險家必備！', { crit: 0.02 }, { dy: -0.005, scaleMul: 0.96 }),
      mkHead('gunner_head_plume', '緋羽雙翎帽徽', 1100, '稀有', '/assets/skins/head_gunner_plume.png', '酒紅與暖金雙層長羽帽飾，英氣颯爽。', { atk: 10, speed: 10 }, { dy: -0.068, scaleMul: 0.80 }),
      mkHead('gunner_head_coral_crest', '珊瑚貝星帽章', 1800, '史詩', '/assets/skins/head_gunner_coral_crest.png', '海藍貝殼與珍珠金星帽章，散發清爽海風氣息。', { hp: 50, crit: 0.02 }, { dy: -0.018, scaleMul: 0.72 }),
      mkHead('gunner_head_seraph_halo', '疾風聖翼光環', 3400, '傳說', '/assets/skins/head_gunner_seraph_halo.png', '銀白風翼與天藍晶石浮空光環，Lv.60 覺醒免費解鎖。', { atk: 16, crit: 0.03, speed: 12 }, { dy: -0.112, scaleMul: 0.88, isFloating: true, unlockOnAwakened: true }),
    ],
    outfit: [
      mkOutfit('gunner_outfit_classic', '微風遊俠短披風', 0, '經典', '/assets/skins/body_gunner_classic.png', '藏青短外套配薄荷綠披風與皮革彈袋。', {}, { isClassic: true, previewPath: '/assets/char_gunner.png' }),
      mkOutfit('gunner_outfit_sky', '蒼空飛艇船長裝', 1500, '稀有', '/assets/skins/outfit_gunner_sky.png', '晴藍船長軍服與象牙白披風，帶住夢想翱翔雲海。', { atk: 12, speed: 12 }, { ambientFx: 'glint' }),
      mkOutfit('gunner_outfit_crimson', '緋紅怪盜紳士裝', 3800, '史詩', '/assets/skins/outfit_gunner_crimson.png', '復古酒紅禮裝配香檳金披風，今晚偷走 Boss 嘅寶箱！', { atk: 22, crit: 0.03 }, { ambientFx: 'glint' }),
      mkOutfit('gunner_outfit_seraph', '聖翼白銀審判裝', 8000, '傳說', '/assets/skins/outfit_gunner_seraph.png', '純白金紋大衣配天藍聖披風；Lv.60 覺醒免費解鎖。', { atk: 34, hp: 130, crit: 0.03 }, { ambientFx: 'feather', unlockOnAwakened: true }),
    ],
    weapon: [
      mkWeapon('gunner_wpn_classic', '銀翼雙左輪槍', 0, '經典', '/assets/skins/wpn_gunner_classic.png', '雕花白銀槍身配象牙握柄，雙手連射極具質感。', {}, { isClassic: true, vfxColor: '#b9e6ff' }),
      mkWeapon('gunner_wpn_brass', '黃銅風晶左輪', 850, '稀有', '/assets/skins/wpn_gunner_brass.png', '復古黃銅槍管鑲有冰藍風晶彈巢，射感清脆。', { atk: 14, crit: 0.02 }, { vfxColor: '#98e2ff' }),
      mkWeapon('gunner_wpn_crimson', '緋影金紋左輪', 2500, '史詩', '/assets/skins/wpn_gunner_crimson.png', '煙紫銀槍身搭紅玉握柄與金線雕花，怪盜專屬。', { atk: 26, crit: 0.03 }, { vfxColor: '#ff96b0' }),
      mkWeapon('gunner_wpn_seraph', '聖翼白銀雙槍', 5800, '傳說', '/assets/skins/wpn_gunner_seraph.png', '珍珠白金槍身配小天使翼準星；Lv.60 覺醒免費解鎖。', { atk: 40, crit: 0.04 }, { vfxColor: '#fff0a6', ambientFx: 'feather', unlockOnAwakened: true }),
    ],
  },
};

export function getClassAnchors(classId) {
  return CLASS_ANCHORS[classId] || CLASS_ANCHORS.maid;
}

export function getDefaultCosmetics(classId) {
  const cat = CLASS_COSMETICS[classId] || CLASS_COSMETICS.maid;
  return {
    head: cat.head[0].id,
    outfit: cat.outfit[0].id,
    weapon: cat.weapon[0].id,
  };
}

export function getClassSlotItems(classId, slot) {
  const cat = CLASS_COSMETICS[classId] || CLASS_COSMETICS.maid;
  return cat[slot] || [];
}

export function getCosmeticItem(classId, slot, itemId) {
  const list = getClassSlotItems(classId, slot);
  return list.find((it) => it.id === itemId) || list[0];
}

export function findCosmeticById(itemId) {
  if (!itemId) return null;
  for (const [clsId, cat] of Object.entries(CLASS_COSMETICS)) {
    for (const slot of COSMETIC_SLOTS) {
      const found = cat[slot].find((it) => it.id === itemId);
      if (found) return { ...found, classId: clsId };
    }
  }
  return null;
}

export function getSeraphimSetIds(classId) {
  const cat = CLASS_COSMETICS[classId] || CLASS_COSMETICS.maid;
  return [
    cat.head[cat.head.length - 1].id,
    cat.outfit[cat.outfit.length - 1].id,
    cat.weapon[cat.weapon.length - 1].id,
  ];
}

export function getClassCosmeticPaths(classId) {
  const cat = CLASS_COSMETICS[classId] || CLASS_COSMETICS.maid;
  const paths = new Set();
  for (const slot of COSMETIC_SLOTS) {
    for (const it of cat[slot]) {
      if (it.bodyPath) paths.add(it.bodyPath);
      if (it.assetPath) paths.add(it.assetPath);
    }
  }
  return Array.from(paths);
}

export function normalizeEquippedCosmetics(classId, rawEquipped) {
  const def = getDefaultCosmetics(classId);
  if (!rawEquipped || typeof rawEquipped !== 'object') return def;
  const head = getCosmeticItem(classId, 'head', rawEquipped.head).id;
  const outfit = getCosmeticItem(classId, 'outfit', rawEquipped.outfit).id;
  const weapon = getCosmeticItem(classId, 'weapon', rawEquipped.weapon).id;
  return { head, outfit, weapon };
}

export function getCosmeticBonuses(classId, rawEquipped) {
  const eq = normalizeEquippedCosmetics(classId, rawEquipped);
  const sum = { hp: 0, mp: 0, atk: 0, def: 0, crit: 0, speed: 0 };
  for (const slot of COSMETIC_SLOTS) {
    const it = getCosmeticItem(classId, slot, eq[slot]);
    if (!it?.bonuses) continue;
    sum.hp += it.bonuses.hp || 0;
    sum.mp += it.bonuses.mp || 0;
    sum.atk += it.bonuses.atk || 0;
    sum.def += it.bonuses.def || 0;
    sum.crit += it.bonuses.crit || 0;
    sum.speed += it.bonuses.speed || 0;
  }
  return sum;
}

// 向下相容舊版匯出名稱
export function getSkinBonuses(classOrLegacyId, maybeEquipped) {
  if (maybeEquipped && typeof maybeEquipped === 'object') {
    return getCosmeticBonuses(classOrLegacyId, maybeEquipped);
  }
  return { ...ZERO_BONUS };
}

// 安全遷移 V3.0 舊字串皮膚存檔至 V3.1 三欄位模組化格式
export function migrateLegacySkins(classId, legacySkins, awakened = false) {
  const def = getDefaultCosmetics(classId);
  const cat = CLASS_COSMETICS[classId] || CLASS_COSMETICS.maid;
  const ownedSet = new Set(Object.values(def));

  if (legacySkins && typeof legacySkins === 'object' && legacySkins.equipped && typeof legacySkins.equipped === 'object') {
    if (Array.isArray(legacySkins.owned)) {
      for (const oid of legacySkins.owned) ownedSet.add(oid);
    }
    if (awakened) {
      for (const sid of getSeraphimSetIds(classId)) ownedSet.add(sid);
    }
    const eq = normalizeEquippedCosmetics(classId, legacySkins.equipped);
    return {
      equipped: {
        head: ownedSet.has(eq.head) ? eq.head : def.head,
        outfit: ownedSet.has(eq.outfit) ? eq.outfit : def.outfit,
        weapon: ownedSet.has(eq.weapon) ? eq.weapon : def.weapon,
      },
      owned: Array.from(ownedSet),
    };
  }

  // V3.0 單字串遷移映射（保留玩家先前已購階層造型）
  const tier1Set = [cat.head[1].id, cat.outfit[1].id, cat.weapon[1].id];
  const tier2Set = [cat.head[3].id, cat.outfit[2].id, cat.weapon[2].id];
  const seraphSet = getSeraphimSetIds(classId);
  const legacyMap = {
    sakura_bride: tier1Set,
    cat_cafe: [cat.head[2].id],
    emerald_elf: tier1Set,
    coral_summer: [cat.head[3].id],
    starlight_witch: tier2Set,
    crimson_noble: tier2Set,
    seraphim_white: seraphSet,
  };

  let equipped = { ...def };
  if (Array.isArray(legacySkins?.owned)) {
    for (const lid of legacySkins.owned) {
      for (const nid of (legacyMap[lid] || [])) ownedSet.add(nid);
    }
  }
  if (awakened) {
    for (const sid of seraphSet) ownedSet.add(sid);
  }
  const oldEq = typeof legacySkins?.equipped === 'string' ? legacySkins.equipped : 'classic';
  const mapped = legacyMap[oldEq];
  if (mapped && mapped.length === 3) {
    equipped = { head: mapped[0], outfit: mapped[1], weapon: mapped[2] };
  } else if (mapped && mapped.length === 1) {
    equipped.head = mapped[0];
  }
  return { equipped, owned: Array.from(ownedSet) };
}

// 繪製柔和粉彩水彩環境粒子（高階時裝/武器點綴，絕非螢光圓球）
function drawSoftAmbientFx(ctx, fxType, x, y, drawH, time) {
  if (!fxType || fxType === 'none') return;
  ctx.save();
  ctx.translate(x, y - drawH * 0.45);
  const count = fxType === 'feather' ? 4 : 3;
  for (let i = 0; i < count; i++) {
    const phase = time * 1.45 + i * (Math.PI * 2 / count);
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
      ctx.moveTo(0, -4.5); ctx.quadraticCurveTo(1, -1, 4.5, 0);
      ctx.quadraticCurveTo(1, 1, 0, 4.5); ctx.quadraticCurveTo(-1, 1, -4.5, 0);
      ctx.quadraticCurveTo(-1, -1, 0, -4.5);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawWeaponSprite(ctx, img, anchorX, anchorY, drawH, grip, wScale, swingRad, flipX = false) {
  if (!img) return;
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;
  const pxScale = (drawH / 256) * wScale;
  const ww = iw * pxScale;
  const wh = ih * pxScale;
  ctx.save();
  ctx.translate(anchorX, anchorY);
  if (flipX) ctx.scale(-1, 1);
  if (swingRad) ctx.rotate(swingRad);
  ctx.drawImage(img, -ww * grip.x, -wh * grip.y, ww, wh);
  ctx.restore();
}

/**
 * 共享紙娃娃渲染器：同時用於遊戲世界畫布（engine.js）及衣櫃即時預覽（ui.js）
 */
export function drawCharacterPaperDoll(ctx, opts) {
  const {
    classId = 'maid',
    cosmetics,
    getCosmeticImg,
    fallbackImg,
    x = 0,
    y = 0,
    drawH = 92,
    facing = 1,
    squashX = 1,
    squashY = 1,
    attackAnim = 0,
    time = 0,
    hurtFlash = 0,
    hideWeapon = false,
  } = opts;

  const anchor = getClassAnchors(classId);
  const eq = normalizeEquippedCosmetics(classId, cosmetics);
  const headItem = getCosmeticItem(classId, 'head', eq.head);
  const outfitItem = getCosmeticItem(classId, 'outfit', eq.outfit);
  const weaponItem = getCosmeticItem(classId, 'weapon', eq.weapon);

  const fxType = outfitItem.ambientFx !== 'none' ? outfitItem.ambientFx : weaponItem.ambientFx;
  if (!hideWeapon && fxType && fxType !== 'none') {
    drawSoftAmbientFx(ctx, fxType, x, y, drawH, time);
  }

  const useOriginalFull = outfitItem.isClassic && weaponItem.isClassic;
  const bodyImg = useOriginalFull
    ? fallbackImg
    : (getCosmeticImg?.(outfitItem.bodyPath) || fallbackImg);
  const bodyIsOriginalFull = useOriginalFull || !getCosmeticImg?.(outfitItem.bodyPath);

  if (!bodyImg) return;
  const biw = bodyImg.naturalWidth || bodyImg.width;
  const bih = bodyImg.naturalHeight || bodyImg.height;
  const drawW = (biw / bih) * drawH;

  // 揮擊／開槍後座力動畫角度
  const swingPhase = attackAnim > 0 ? Math.sin((attackAnim / 0.28) * Math.PI) : 0;
  const swingRad = swingPhase * 0.58 * anchor.swingDir;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale((facing >= 0 ? 1 : -1) * squashX, squashY);
  if (hurtFlash > 0.2) ctx.filter = 'brightness(1.38)';

  // 1. 衣服層（無武器素體，或經典全套原圖）
  ctx.drawImage(bodyImg, -drawW / 2, -drawH, drawW, drawH);
  ctx.filter = 'none';

  // 2. 武器層（只在非「原版全套＋原版武器」且無武器素體已載入時疊繪，杜絕雙武器！）
  if (!hideWeapon && !bodyIsOriginalFull) {
    const wpnImg = getCosmeticImg?.(weaponItem.assetPath);
    if (wpnImg) {
      const h1x = -drawW / 2 + drawW * anchor.hand.x;
      const h1y = -drawH + drawH * anchor.hand.y;
      drawWeaponSprite(ctx, wpnImg, h1x, h1y, drawH, anchor.grip, anchor.weaponScale, swingRad, false);
      if (anchor.dual && anchor.hand2) {
        const h2x = -drawW / 2 + drawW * anchor.hand2.x;
        const h2y = -drawH + drawH * anchor.hand2.y;
        drawWeaponSprite(ctx, wpnImg, h2x, h2y, drawH, anchor.grip, anchor.weaponScale, -swingRad * 0.7, true);
      }
    }
  }

  // 3. 頭飾層（獨立水彩透明 PNG，浮空光環附柔和上下漂浮）
  if (!headItem.isDefault && headItem.assetPath) {
    const headImg = getCosmeticImg?.(headItem.assetPath);
    if (headImg) {
      const hiw = headImg.naturalWidth || headImg.width;
      const hih = headImg.naturalHeight || headImg.height;
      const targetDim = drawH * anchor.head.sizeRatio * (headItem.scaleMul || 1);
      const hs = targetDim / Math.max(hiw, hih);
      const hw = hiw * hs;
      const hh = hih * hs;
      const bob = headItem.isFloating ? Math.sin(time * 3.4) * (drawH * 0.014) : 0;
      const hcx = -drawW / 2 + drawW * (anchor.head.x + (headItem.dx || 0));
      const hcy = -drawH + drawH * (anchor.head.y + (headItem.dy || 0)) + bob;
      ctx.drawImage(headImg, hcx - hw / 2, hcy - hh / 2, hw, hh);
    }
  }

  ctx.restore();
}

const hudPortraitCache = new Map();
export function renderCosmeticPortraitDataUrl(classId, cosmetics, fallbackImg, getCosmeticImg) {
  const eq = normalizeEquippedCosmetics(classId, cosmetics);
  const outfitItem = getCosmeticItem(classId, 'outfit', eq.outfit);
  const headItem = getCosmeticItem(classId, 'head', eq.head);
  const bodyImg = outfitItem.isClassic ? fallbackImg : (getCosmeticImg?.(outfitItem.bodyPath) || fallbackImg);
  const headImg = (!headItem.isDefault && headItem.assetPath) ? getCosmeticImg?.(headItem.assetPath) : null;
  if (!bodyImg) return '';

  const key = `${classId}|${eq.head}|${eq.outfit}|${bodyImg === fallbackImg ? 'fb' : 'ok'}|${headImg ? 'h1' : 'h0'}`;
  if (hudPortraitCache.has(key)) return hudPortraitCache.get(key);

  const size = 128;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.35, 8, size * 0.5, size * 0.5, size * 0.58);
  bg.addColorStop(0, '#fffdf7');
  bg.addColorStop(0.68, '#f5ecd9');
  bg.addColorStop(1, '#e6d3ad');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // 頭像隱藏武器並預留頂部空間，確保高身頭飾／浮空光環置中唔會裁走
  const drawH = 180;
  drawCharacterPaperDoll(ctx, {
    classId,
    cosmetics: { head: eq.head, outfit: eq.outfit, weapon: getDefaultCosmetics(classId).weapon },
    getCosmeticImg,
    fallbackImg: bodyImg,
    x: size * 0.5,
    y: drawH + 18,
    drawH,
    facing: 1,
    time: 0,
    hideWeapon: true,
  });

  const url = c.toDataURL('image/png');
  hudPortraitCache.set(key, url);
  return url;
}
