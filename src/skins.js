/**
 * src/skins.js — V3.0 換裝皮膚系統（8 套幻想風造型，支援染色濾鏡、頭飾、背部粒子光效與小幅屬性加成）
 * 所有朋友喺多人連線房內會即時睇到對方所著皮膚！
 */

export const SKIN_ORDER = [
  'classic',
  'sakura_bride',
  'cat_cafe',
  'emerald_elf',
  'coral_summer',
  'starlight_witch',
  'crimson_noble',
  'seraphim_white',
];

export const SKINS = {
  classic: {
    id: 'classic',
    name: '原版見習裝',
    price: 0,
    swatch: 'linear-gradient(135deg, #fff5e6, #c9dff5)',
    tag: '經典原裝',
    desc: '天使城聯盟頒發嘅見習冒險服，乾淨俐落最耐睇。',
    spriteFilter: '',
    headgear: 'none',
    backFx: 'none',
    bonuses: { hp: 0, mp: 0, atk: 0, def: 0, crit: 0, speed: 0 },
    bonusLabel: '基礎造型',
  },
  sakura_bride: {
    id: 'sakura_bride',
    name: '櫻吹雪花嫁',
    price: 800,
    swatch: 'linear-gradient(135deg, #ffe0ec, #f797b8)',
    tag: '蝴蝶結・櫻瓣',
    desc: '粉白櫻花緞帶禮裝，行路時身邊會飄落淡淡櫻花花瓣。',
    spriteFilter: 'hue-rotate(312deg) saturate(1.18) brightness(1.04)',
    headgear: 'sakura_ribbon',
    backFx: 'sakura',
    bonuses: { hp: 45, mp: 0, atk: 0, def: 0, crit: 0, speed: 0 },
    bonusLabel: 'HP +45',
  },
  cat_cafe: {
    id: 'cat_cafe',
    name: '萌貓咪耳裝',
    price: 1500,
    swatch: 'linear-gradient(135deg, #ffe6bf, #f2a25c)',
    tag: '貓耳・愛心',
    desc: '可愛暖杏貓耳配金色鈴鐺，據聞執裝同爆擊運氣會變好！',
    spriteFilter: 'hue-rotate(24deg) saturate(1.15) brightness(1.05)',
    headgear: 'cat_ears',
    backFx: 'hearts',
    bonuses: { hp: 0, mp: 0, atk: 0, def: 0, crit: 0.02, speed: 0 },
    bonusLabel: '爆擊 +2%',
  },
  emerald_elf: {
    id: 'emerald_elf',
    name: '翡翠森精靈',
    price: 2800,
    swatch: 'linear-gradient(135deg, #cff7da, #4ec97c)',
    tag: '花環・精靈翼',
    desc: '森林守護精靈編織嘅輕盈綠裝，背後展開半透明妖精小翼。',
    spriteFilter: 'hue-rotate(96deg) saturate(1.12)',
    headgear: 'flower_wreath',
    backFx: 'fairy_wings',
    bonuses: { hp: 60, mp: 0, atk: 0, def: 0, crit: 0, speed: 14 },
    bonusLabel: 'HP +60・移速 +14',
  },
  coral_summer: {
    id: 'coral_summer',
    name: '珊瑚海風裝',
    price: 4500,
    swatch: 'linear-gradient(135deg, #cbf5ff, #38b8e6)',
    tag: '貝殼冠・彩泡',
    desc: '清爽海灣藍白浪花裝束，周身浮起晶瑩嘅彩色泡泡。',
    spriteFilter: 'hue-rotate(168deg) saturate(1.22) brightness(1.05)',
    headgear: 'shell_crown',
    backFx: 'bubbles',
    bonuses: { hp: 0, mp: 30, atk: 14, def: 0, crit: 0, speed: 0 },
    bonusLabel: '攻擊 +14・MP +30',
  },
  starlight_witch: {
    id: 'starlight_witch',
    name: '星辰夜幕裝',
    price: 7500,
    swatch: 'linear-gradient(135deg, #e0ccff, #8c5cf2)',
    tag: '星冠・星芒',
    desc: '紫藍星空織錦禮服，頭戴閃亮星冠並環繞星辰光粒。',
    spriteFilter: 'hue-rotate(242deg) saturate(1.25)',
    headgear: 'star_crown',
    backFx: 'stars',
    bonuses: { hp: 0, mp: 0, atk: 24, def: 0, crit: 0.03, speed: 0 },
    bonusLabel: '攻擊 +24・爆擊 +3%',
  },
  crimson_noble: {
    id: 'crimson_noble',
    name: '緋紅貴族裝',
    price: 12000,
    swatch: 'linear-gradient(135deg, #ffd1d6, #d93f5a)',
    tag: '金角冠・火星',
    desc: '落日遺跡古代騎士團禮裝，散發優雅又熾熱嘅紅金光芒。',
    spriteFilter: 'hue-rotate(338deg) saturate(1.32) brightness(0.98)',
    headgear: 'noble_horns',
    backFx: 'embers',
    bonuses: { hp: 140, mp: 0, atk: 36, def: 0, crit: 0, speed: 0 },
    bonusLabel: '攻擊 +36・HP +140',
  },
  seraphim_white: {
    id: 'seraphim_white',
    name: '純白聖天使禮裝',
    price: 20000,
    swatch: 'linear-gradient(135deg, #ffffff, #ffe899)',
    tag: '光環・純白聖翼',
    desc: '傳說級純白金紋天使禮裝；Lv.60 熾天使覺醒後亦可免費解鎖！',
    spriteFilter: 'saturate(0.35) brightness(1.22)',
    headgear: 'angel_halo',
    backFx: 'holy_wings',
    unlockOnAwakened: true,
    bonuses: { hp: 220, mp: 0, atk: 48, def: 0, crit: 0.04, speed: 0 },
    bonusLabel: '攻擊 +48・HP +220・爆擊 +4%',
  },
};

export function getSkinById(skinId) {
  return SKINS[skinId] || SKINS.classic;
}

export function getSkinBonuses(skinId) {
  const s = getSkinById(skinId);
  return s.bonuses || { hp: 0, mp: 0, atk: 0, def: 0, crit: 0, speed: 0 };
}
