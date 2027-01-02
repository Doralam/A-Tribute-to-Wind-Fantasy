/**
 * src/assetManifest.js — V2.0
 * 統一管理 6 大地圖、5 大職業（三轉進階 ＋ 3 招漸進技能）、12 隻專屬怪物＋彩虹寶箱波利、
 * 強化表（+5~+6 降 1、+7~+10 降 2）與自製日系發光 SVG 圖示庫（取代系統原生扁平 Emoji）。
 */

export const ASSET_PATHS = {
  // 6 大獨立地圖
  map_angel_city: '/assets/map_angel_city.jpg',
  map_emerald_forest: '/assets/map_emerald_forest.jpg',
  map_coral_bay: '/assets/map_coral_bay.jpg',
  map_crystal_canyon: '/assets/map_crystal_canyon.jpg',
  map_crimson_ruins: '/assets/map_crimson_ruins.jpg',
  map_sky_altar: '/assets/map_sky_altar.jpg',
  // 5 職業 + NPC（保留原有優質去背圖）
  char_maid: '/assets/char_maid.png',
  char_butler: '/assets/char_butler.png',
  char_knight: '/assets/char_knight.png',
  char_mage: '/assets/char_mage.png',
  char_gunner: '/assets/char_gunner.png',
  npc_blacksmith: '/assets/npc_blacksmith.png',
  npc_merchant_equip: '/assets/npc_merchant_equip.png',
  npc_merchant_item: '/assets/npc_merchant_item.png',
  npc_quest_ranger: '/assets/npc_quest_ranger.png',
  // 12 專屬怪物 + 世界王
  mob_slime: '/assets/mob_slime.png',
  mob_rabbit: '/assets/mob_rabbit.png',
  mob_angel_king: '/assets/mob_angel_king.png',
  mob_mushroom: '/assets/mob_mushroom.png',
  mob_wolf: '/assets/mob_wolf.png',
  mob_starfish: '/assets/mob_starfish.png',
  mob_crab: '/assets/mob_crab.png',
  mob_golem: '/assets/mob_golem.png',
  mob_wyvern: '/assets/mob_wyvern.png',
  mob_wisp: '/assets/mob_wisp.png',
  mob_gargoyle: '/assets/mob_gargoyle.png',
  mob_guardian: '/assets/mob_guardian.png',
  // V2.2 英雄碑貼圖與 6 張劇情 CG
  prop_monument: '/assets/prop_monument.png',
  cg_prologue_skyfall: '/assets/cg_prologue_skyfall.jpg',
  cg_pet_rescue: '/assets/cg_pet_rescue.jpg',
  cg_job_advance_1: '/assets/cg_job_advance_1.jpg',
  cg_truth_crystal: '/assets/cg_truth_crystal.jpg',
  cg_sunset_oath: '/assets/cg_sunset_oath.jpg',
  cg_seraphim_awakening: '/assets/cg_seraphim_awakening.jpg',
};

export const CG_CATALOG = [
  { id: 'cg_prologue_skyfall', assetKey: 'cg_prologue_skyfall', chapter: '序章', title: '天空裂縫與墜落流星', unlockHint: '首次踏入天使城自動解鎖' },
  { id: 'cg_pet_rescue', assetKey: 'cg_pet_rescue', chapter: '第二章', title: '迷霧森林收編小翼', unlockHint: 'Lv.12 於翡翠森林擊敗毒菇精靈' },
  { id: 'cg_job_advance_1', assetKey: 'cg_job_advance_1', chapter: '第二章', title: '聖光廣場一轉誓約', unlockHint: 'Lv.20 擊敗翡翠巨狼後回城搵賽巴斯' },
  { id: 'cg_truth_crystal', assetKey: 'cg_truth_crystal', chapter: '第四章', title: '水晶壁畫的千年真相', unlockHint: 'Lv.40 擊敗紫晶飛龍' },
  { id: 'cg_sunset_oath', assetKey: 'cg_sunset_oath', chapter: '第五章', title: '夕陽下的最後誓言', unlockHint: '擊敗遺跡石像鬼並集齊 3 枚聖印' },
  { id: 'cg_seraphim_awakening', assetKey: 'cg_seraphim_awakening', chapter: '終章', title: '黃金熾天使的覺醒', unlockHint: '討伐祭風聖光祭壇 Lv.60 波利王' },
];

// 自製日系幻想風 SVG 圖示庫（V3.0 深金／靛墨描邊，於半透明珍珠白底色高對比清晰銳利）
export const SVG_ICONS = {
  map: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2V6z" fill="#bfe6ff" stroke="#8f6012" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 4v14M15 6v14" stroke="#9e6d18" stroke-width="1.5"/><circle cx="12" cy="11" r="2.2" fill="#e69e1e" stroke="#663c04" stroke-width="1"/></svg>`,
  menu: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><rect x="4" y="5" width="16" height="2.6" rx="1.3" fill="#463554"/><rect x="4" y="10.7" width="16" height="2.6" rx="1.3" fill="#b87e1b"/><rect x="4" y="16.4" width="16" height="2.6" rx="1.3" fill="#463554"/></svg>`,
  sword: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M19 3l2 2-9.5 9.5-2-2L19 3z" fill="#b9e6ff" stroke="#2c568a" stroke-width="1.5"/><path d="M7 11l6 6M5 17l2 2M4 20l3-3" stroke="#9e6610" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  skill1: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M12 2l2.6 6.4L21 11l-6.4 2.6L12 20l-2.6-6.4L3 11l6.4-2.6L12 2z" fill="#4ec8ff" stroke="#1b5891" stroke-width="1.5"/></svg>`,
  skill2: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><circle cx="12" cy="12" r="7" fill="#ffe285" fill-opacity=".65" stroke="#9c650e" stroke-width="1.8"/><path d="M12 3v18M3 12h18M6 6l12 12M18 6L6 18" stroke="#2c5c94" stroke-width="1.5" stroke-linecap="round"/></svg>`,
  skill3: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M12 2l3 7h7l-5.5 4.2 2 7L12 16l-6.5 4.2 2-7L2 9h7l3-7z" fill="#f7be2d" stroke="#854f06" stroke-width="1.5"/></svg>`,
  potion: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M9 3h6v3l4 8a5 5 0 01-4.5 7h-5A5 5 0 015 14l4-8V3z" fill="#f25777" stroke="#7d2238" stroke-width="1.6"/><path d="M8.5 3h7" stroke="#9c6812" stroke-width="2" stroke-linecap="round"/><circle cx="10.5" cy="14" r="1.8" fill="#ffe8ee"/></svg>`,
  bluePot: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M9 3h6v3l4 8a5 5 0 01-4.5 7h-5A5 5 0 015 14l4-8V3z" fill="#3da5f5" stroke="#184d85" stroke-width="1.6"/><path d="M8.5 3h7" stroke="#9c6812" stroke-width="2" stroke-linecap="round"/><circle cx="10.5" cy="14" r="1.6" fill="#e6f6ff"/></svg>`,
  auto: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M4 12a8 8 0 0114-5.3L20 4v5h-5l1.9-1.9A6 6 0 1018 12" stroke="#9c6610" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/><circle cx="12" cy="12" r="3" fill="#2aa8eb" stroke="#144d7a" stroke-width="1"/></svg>`,
  bag: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M7 9V7a5 5 0 0110 0v2" stroke="#7d4f0f" stroke-width="2" stroke-linecap="round"/><rect x="4" y="9" width="16" height="11" rx="3.2" fill="#e8ab4f" stroke="#78480a" stroke-width="1.6"/><path d="M9 13h6" stroke="#fff6db" stroke-width="2" stroke-linecap="round"/></svg>`,
  forge: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M4 8h10l3 3-3 2H7l-3-5z" fill="#f2b84b" stroke="#6e4107" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 13l-3 7" stroke="#7a4c11" stroke-width="2.6" stroke-linecap="round"/><path d="M18 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1 1-2z" fill="#e86f2c"/></svg>`,
  chat: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M4 6a3 3 0 013-3h10a3 3 0 013 3v7a3 3 0 01-3 3h-6l-4.5 3.5V16H7a3 3 0 01-3-3V6z" fill="#c9ebff" stroke="#2c5c94" stroke-width="1.7"/></svg>`,
  lock: `<svg viewBox="0 0 24 24" width="15" height="15" fill="none"><rect x="6" y="10" width="12" height="10" rx="2.5" fill="#e5d9c3" stroke="#7a5315" stroke-width="1.8"/><path d="M8.5 10V7.5a3.5 3.5 0 017 0V10" stroke="#7a5315" stroke-width="1.8"/></svg>`,
  seal: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><circle cx="12" cy="12" r="8.5" fill="#ffe899" stroke="#9e660c" stroke-width="1.8"/><path d="M12 5l2.2 4.8L19 12l-4.8 2.2L12 19l-2.2-4.8L5 12l4.8-2.2L12 5z" fill="#fff8d6" stroke="#b07414" stroke-width=".9"/></svg>`,
  gold: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none"><circle cx="12" cy="12" r="9" fill="#f5bd42" stroke="#854f06" stroke-width="1.7"/><path d="M12 7v10M9 10h6M9 14h6" stroke="#6b3d04" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  stone: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none"><polygon points="12,3 20,9 17,20 7,20 4,9" fill="#52c5ff" stroke="#18548a" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
  scroll: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none"><rect x="5" y="4" width="14" height="16" rx="2.5" fill="#d9a6ff" stroke="#5d288a" stroke-width="1.6"/><path d="M8 9h8M8 13h8M8 17h5" stroke="#4f1c7a" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  tower: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M8 21V9l4-6 4 6v12H8z" fill="#c9e8ff" stroke="#8c5f14" stroke-width="1.7"/><path d="M5 21h14M10 13h4M11 17h2" stroke="#8c5f14" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  pet: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><ellipse cx="12" cy="14" rx="7" ry="6" fill="#fff8fc" stroke="#8c641f" stroke-width="1.6"/><path d="M5 11C2 9 2 6 5 7M19 11c3-2 3-5 0-4" stroke="#d4931d" stroke-width="1.9" stroke-linecap="round"/><circle cx="9.6" cy="14" r="1.3" fill="#2d2036"/><circle cx="14.4" cy="14" r="1.3" fill="#2d2036"/></svg>`,
  book: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M4 5.5A2.5 2.5 0 016.5 3H12v17H6.5A2.5 2.5 0 004 22.5v-17zM20 5.5A2.5 2.5 0 0017.5 3H12v17h5.5a2.5 2.5 0 012.5 2.5v-17z" fill="#cbe7ff" stroke="#365c8f" stroke-width="1.6"/></svg>`,
  album: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><rect x="3" y="4" width="18" height="16" rx="2.5" fill="#d9eeff" stroke="#8f6012" stroke-width="1.7"/><circle cx="8.5" cy="9.5" r="2" fill="#e69e1e"/><path d="M4 17l5-5 4 4 3-3 4 4" stroke="#2f669e" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
  bounty: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><rect x="4" y="3" width="16" height="18" rx="2.5" fill="#ffecb8" stroke="#8f5d10" stroke-width="1.7"/><path d="M8 8h8M8 12h8M8 16h5" stroke="#7d4f0f" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M7 4h10v5a5 5 0 01-10 0V4zM12 14v5M8 20h8" fill="#ffe184" fill-opacity=".45" stroke="#8f5d10" stroke-width="1.8" stroke-linecap="round"/><path d="M7 6H4v2a3 3 0 003 3M17 6h3v2a3 3 0 01-3 3" stroke="#8f5d10" stroke-width="1.6"/></svg>`,
  soundOn: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M5 9h4l5-4v14l-5-4H5V9z" fill="#f7cf6c" stroke="#7a4e0c" stroke-width="1.6"/><path d="M17 9.5a4 4 0 010 5M19.5 7a7.5 7.5 0 010 10" stroke="#1b74b8" stroke-width="1.9" stroke-linecap="round"/></svg>`,
  soundOff: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M5 9h4l5-4v14l-5-4H5V9z" fill="#cbd3e0" stroke="#535d70" stroke-width="1.6"/><path d="M17 9l5 6M22 9l-5 6" stroke="#d93b52" stroke-width="2.1" stroke-linecap="round"/></svg>`,
  users: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><circle cx="9" cy="8.5" r="3.5" stroke="#8f5d10" stroke-width="1.8"/><circle cx="16.5" cy="9.5" r="2.8" stroke="#1b74b8" stroke-width="1.7"/><path d="M3 19a6 6 0 0112 0M15 19a4.5 4.5 0 016-4.2" stroke="#8f5d10" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  reset: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M4 12a8 8 0 1114.6 4.5M4 12V7m0 5h5" stroke="#c7324e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  wing: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M3 17c2-7 8-12 18-13-1 5-4 8-8 9 3 1 5 2 6 4-5 1-10 0-16 0z" fill="#ffe794" stroke="#96610c" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  target: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none"><circle cx="12" cy="12" r="8" stroke="#9c6610" stroke-width="1.8"/><circle cx="12" cy="12" r="3.5" fill="#1b89d4"/></svg>`,
  skull: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M12 3a7 7 0 00-5 12v3a1 1 0 001 1h8a1 1 0 001-1v-3a7 7 0 00-5-12z" fill="#f5697c" stroke="#781d2c" stroke-width="1.5"/><circle cx="9.5" cy="11" r="1.4" fill="#fff"/><circle cx="14.5" cy="11" r="1.4" fill="#fff"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8z" fill="#f5be2a" stroke="#854f06" stroke-width="1.4" stroke-linejoin="round"/></svg>`,
  sparkle: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M12 2l2.2 6.8L21 11l-6.8 2.2L12 20l-2.2-6.8L3 11l6.8-2.2L12 2z" fill="#f5c236" stroke="#8c580a" stroke-width="1.3"/></svg>`,
  crown: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M3 18L5 7l5 4 2-6 2 6 5-4 2 11H3z" fill="#f7c844" stroke="#854f06" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  megaphone: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none"><path d="M4 11v2h3l6 4V7L7 11H4zm12-2a4 4 0 010 6" stroke="#8c3214" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  heart: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M12 20s-7-4.5-8.5-9A4.8 4.8 0 0112 6.8 4.8 4.8 0 0120.5 11C19 15.5 12 20 12 20z" fill="#f26690" stroke="#8a1d42" stroke-width="1.5"/></svg>`,
  sweat: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 01-13 0C5.5 10 12 3 12 3z" fill="#50bfff" stroke="#18548a" stroke-width="1.5"/><path d="M9.5 14a2.5 2.5 0 002 2" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/></svg>`,
  anger: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M6 6l4 4m8-4l-4 4M6 18l4-4m8 4l-4-4" stroke="#e03b52" stroke-width="2.6" stroke-linecap="round"/></svg>`,
  music: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M9 17V6l10-2v11" stroke="#8c580a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="7" cy="17.5" r="2.8" fill="#2d9de6"/><circle cx="17" cy="15.5" r="2.8" fill="#2d9de6"/></svg>`,
  question: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M8.5 9a3.5 3.5 0 116 2.5c-1.5 1-2.5 1.7-2.5 3.5" stroke="#9e630c" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="19" r="1.8" fill="#9e630c"/></svg>`,
  emoBang: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M12 4v10" stroke="#cf7f0a" stroke-width="3.2" stroke-linecap="round"/><circle cx="12" cy="19" r="2.1" fill="#cf7f0a"/></svg>`,
  emoGlasses: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><circle cx="12" cy="12" r="7" stroke="#2c5c94" stroke-width="2" fill="#bfe6ff" fill-opacity=".55"/><path d="M7 9l10 6M12 3l1.2 3.2L16 7l-2.8.8L12 11l-1.2-3.2L8 7l2.8-.8L12 3z" fill="#e69e1e"/></svg>`,
  questScroll: `<svg viewBox="0 0 24 24" width="22" height="22" fill="none"><path d="M6 4h11a2 2 0 012 2v12a2 2 0 01-2 2H6a2 2 0 01-2-2V6a2 2 0 012-2z" fill="#d9f2ff" stroke="#186da8" stroke-width="1.7"/><path d="M8 9h7M8 13h7M8 16.5h4.5" stroke="#14588a" stroke-width="1.7" stroke-linecap="round"/><circle cx="17.5" cy="17.5" r="3" fill="#2cb9f5" stroke="#0d4a75" stroke-width="1.2"/></svg>`,
  petSilhouette: `<svg viewBox="0 0 24 20" width="20" height="16" fill="none"><path d="M5 10C1.5 8 1.5 4.5 5.5 6M19 10c3.5-2 3.5-5.5-.5-4" stroke="#6f7c94" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="12" cy="11.5" rx="6.8" ry="5.6" fill="#d9e4f5" stroke="#536687" stroke-width="1.4"/><circle cx="9.8" cy="11.2" r="1.1" fill="#465c80"/><circle cx="14.2" cy="11.2" r="1.1" fill="#465c80"/></svg>`,
  wardrobe: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M12 4a2 2 0 112 2c0 1-2 1.2-2 2.5L4.5 14a1.5 1.5 0 001 2.6h13a1.5 1.5 0 001-2.6L12 8.5" stroke="#9e3d72" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M7.5 16.6l-1 4.4h11l-1-4.4" fill="#ffc2dd" fill-opacity=".65" stroke="#9e3d72" stroke-width="1.5" stroke-linejoin="round"/></svg>`,
  shopEquip: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M12 3l8 3v6c0 5-3.4 8-8 9-4.6-1-8-4-8-9V6l8-3z" fill="#ffe7ab" stroke="#8f5d10" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 7v10M8.5 11.5h7" stroke="#9e6610" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  shopItem: `<svg viewBox="0 0 24 24" width="20" height="20" fill="none"><path d="M8 8V6a4 4 0 018 0v2" stroke="#1e7a56" stroke-width="1.8" stroke-linecap="round"/><rect x="4" y="8" width="16" height="12" rx="3" fill="#bff2d8" stroke="#1e7a56" stroke-width="1.6"/><circle cx="10" cy="14" r="2.2" fill="#f25777"/><circle cx="14.5" cy="14" r="2" fill="#3da5f5"/></svg>`,
  questPin: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none"><path d="M12 2a7 7 0 017 7c0 5-7 13-7 13S5 14 5 9a7 7 0 017-7z" fill="#38c9ff" stroke="#104e7a" stroke-width="1.7"/><path d="M12 6v5M12 13.5v.5" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  minimapWorld: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none"><circle cx="12" cy="12" r="8.5" fill="#d9f0ff" stroke="#1c6da8" stroke-width="1.6"/><path d="M4 12h16M12 3.5c2.6 2.8 2.6 14.2 0 17M12 3.5c-2.6 2.8-2.6 14.2 0 17" stroke="#1c6da8" stroke-width="1.3"/></svg>`,
};

// 格仔背囊與商店專用高飽和 SVG 物件圖示
export const ITEM_ICONS = {
  wpn_sword: `<svg viewBox="0 0 36 36" fill="none"><path d="M28 5l3 3-15 15-3-3L28 5z" fill="#d9f2ff" stroke="#234e80" stroke-width="2"/><path d="M10 18l8 8M7 25l4 4M5 30l4-4" stroke="#9e620c" stroke-width="2.8" stroke-linecap="round"/><circle cx="14" cy="22" r="2" fill="#ffd954"/></svg>`,
  wpn_spear: `<svg viewBox="0 0 36 36" fill="none"><path d="M7 29L24 12" stroke="#8f5a18" stroke-width="3" stroke-linecap="round"/><path d="M22 14l9-9-3 12-6-3z" fill="#7ae8ff" stroke="#194d78" stroke-width="1.8" stroke-linejoin="round"/><path d="M19 11l6 6" stroke="#e6a92e" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  wpn_staff: `<svg viewBox="0 0 36 36" fill="none"><path d="M8 30L23 13" stroke="#7d4c1c" stroke-width="3" stroke-linecap="round"/><circle cx="25" cy="10" r="6" fill="#75e3ff" stroke="#1c4f8a" stroke-width="1.8"/><path d="M25 5l1.5 3.5L30 10l-3.5 1.5L25 15l-1.5-3.5L20 10l3.5-1.5L25 5z" fill="#fff"/></svg>`,
  wpn_gun: `<svg viewBox="0 0 36 36" fill="none"><rect x="11" y="12" width="19" height="6" rx="2" fill="#dce7f5" stroke="#2c4466" stroke-width="2"/><circle cx="16" cy="19" r="4" fill="#b0c2db" stroke="#2c4466" stroke-width="1.8"/><path d="M11 17l-4 11h5l3-8" fill="#8f5b29" stroke="#47280a" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  wpn_rapier: `<svg viewBox="0 0 36 36" fill="none"><path d="M12 24L30 6" stroke="#e6f2ff" stroke-width="2.6" stroke-linecap="round"/><path d="M12 24L30 6" stroke="#31527d" stroke-width="1.2"/><path d="M7 22a6 6 0 008 8" stroke="#c98e1e" stroke-width="2.8" stroke-linecap="round"/><path d="M10 26l-4 4" stroke="#7d4c10" stroke-width="3" stroke-linecap="round"/></svg>`,
  arm_plate: `<svg viewBox="0 0 36 36" fill="none"><path d="M10 7l8-3 8 3 4 6-4 3-2-3v17H12V13l-2 3-4-3 4-6z" fill="#dcecff" stroke="#294e7a" stroke-width="2" stroke-linejoin="round"/><path d="M18 10v16M13 15h10" stroke="#c98e1e" stroke-width="2" stroke-linecap="round"/></svg>`,
  arm_robe: `<svg viewBox="0 0 36 36" fill="none"><path d="M12 6l6 3 6-3 5 9-4 2-1 13H12L11 17l-4-2 5-9z" fill="#b5dbff" stroke="#224c85" stroke-width="2" stroke-linejoin="round"/><path d="M15 9l3 9 3-9" stroke="#ffd954" stroke-width="2"/></svg>`,
  arm_dress: `<svg viewBox="0 0 36 36" fill="none"><path d="M13 7h10l2 9 6 13H5l6-13 2-9z" fill="#ffc4dc" stroke="#852852" stroke-width="2" stroke-linejoin="round"/><path d="M13 16h10M18 7v9" stroke="#fff6fa" stroke-width="2.2"/></svg>`,
  arm_cloak: `<svg viewBox="0 0 36 36" fill="none"><path d="M12 7c2 3 10 3 12 0l6 22c-6 2-18 2-24 0l6-22z" fill="#9ee6c3" stroke="#1e6e4a" stroke-width="2" stroke-linejoin="round"/><circle cx="18" cy="11" r="2.6" fill="#ffd954" stroke="#7d4f0a" stroke-width="1.4"/></svg>`,
  acc_amulet: `<svg viewBox="0 0 36 36" fill="none"><path d="M12 6c0 5 12 5 12 0" stroke="#a67216" stroke-width="2"/><polygon points="18,11 26,20 18,30 10,20" fill="#7be8ff" stroke="#16568a" stroke-width="2"/><polygon points="18,15 22,20 18,25 14,20" fill="#fff"/></svg>`,
  acc_ring: `<svg viewBox="0 0 36 36" fill="none"><circle cx="18" cy="21" r="8.5" stroke="#c98e1c" stroke-width="4" fill="none"/><polygon points="18,6 23,12 18,16 13,12" fill="#f779a8" stroke="#7d1f46" stroke-width="1.6"/></svg>`,
  acc_necklace: `<svg viewBox="0 0 36 36" fill="none"><path d="M8 9c0 12 20 12 20 0" stroke="#b88116" stroke-width="2.2" fill="none"/><circle cx="18" cy="23" r="6" fill="#ffe175" stroke="#854f06" stroke-width="2"/><circle cx="18" cy="23" r="2.5" fill="#fff"/></svg>`,
  acc_badge: `<svg viewBox="0 0 36 36" fill="none"><path d="M18 4l4 8 8 1-6 6 2 9-8-4-8 4 2-9-6-6 8-1 4-8z" fill="#d9a6ff" stroke="#5b2887" stroke-width="2" stroke-linejoin="round"/></svg>`,
  item_redpot: `<svg viewBox="0 0 36 36" fill="none"><path d="M14 5h8v5l6 12a7 7 0 01-6.2 10h-7.6A7 7 0 018 22l6-12V5z" fill="#f25777" stroke="#751d32" stroke-width="2"/><rect x="13" y="4" width="10" height="3.5" rx="1.5" fill="#d9a34c" stroke="#6e4207" stroke-width="1.4"/><circle cx="15.5" cy="22" r="2.4" fill="#ffe3eb"/></svg>`,
  item_bluepot: `<svg viewBox="0 0 36 36" fill="none"><path d="M14 5h8v5l6 12a7 7 0 01-6.2 10h-7.6A7 7 0 018 22l6-12V5z" fill="#3da5f5" stroke="#16477a" stroke-width="2"/><rect x="13" y="4" width="10" height="3.5" rx="1.5" fill="#d9a34c" stroke="#6e4207" stroke-width="1.4"/><circle cx="15.5" cy="22" r="2.4" fill="#e6f5ff"/></svg>`,
  item_stone: `<svg viewBox="0 0 36 36" fill="none"><polygon points="18,4 30,13 25,31 11,31 6,13" fill="#5cc8ff" stroke="#16528a" stroke-width="2.1" stroke-linejoin="round"/><polygon points="18,9 24,14 21,25 15,25 12,14" fill="#d6f5ff"/></svg>`,
  item_scroll: `<svg viewBox="0 0 36 36" fill="none"><rect x="7" y="5" width="22" height="26" rx="4" fill="#e2baff" stroke="#5d288a" stroke-width="2"/><path d="M12 13h12M12 19h12M12 25h7" stroke="#4f1c7a" stroke-width="2.2" stroke-linecap="round"/><circle cx="24" cy="25" r="3" fill="#ffd954" stroke="#854f06" stroke-width="1.4"/></svg>`,
  item_seal: `<svg viewBox="0 0 36 36" fill="none"><circle cx="18" cy="18" r="13" fill="#ffe173" stroke="#8f5807" stroke-width="2.2"/><path d="M18 7l3.3 7.2L29 18l-7.7 3.8L18 29l-3.3-7.2L7 18l7.7-3.8L18 7z" fill="#fffbe0" stroke="#9e620b" stroke-width="1.2"/></svg>`,
  item_pet_treat: `<svg viewBox="0 0 36 36" fill="none"><circle cx="18" cy="19" r="10" fill="#ffcf99" stroke="#8a4b14" stroke-width="2"/><path d="M18 7c3 2 5 5 5 8h-10c0-3 2-6 5-8z" fill="#ff8eb2" stroke="#852242" stroke-width="1.5"/><circle cx="15" cy="19" r="1.5" fill="#fff"/><circle cx="22" cy="16" r="1.5" fill="#ffe866"/><circle cx="21" cy="23" r="1.5" fill="#7be8ff"/></svg>`,
  item_skin_box: `<svg viewBox="0 0 36 36" fill="none"><rect x="6" y="13" width="24" height="17" rx="3" fill="#ffc4dd" stroke="#8a2852" stroke-width="2"/><rect x="4" y="10" width="28" height="6" rx="2" fill="#ffe299" stroke="#8c5a0d" stroke-width="1.8"/><rect x="15.5" y="10" width="5" height="20" fill="#ff6699"/></svg>`,
};

export function getItemIconSvg(item) {
  if (!item) return ITEM_ICONS.wpn_sword;
  if (typeof item === 'string' && ITEM_ICONS[item]) return ITEM_ICONS[item];
  if (item.iconKey && ITEM_ICONS[item.iconKey]) return ITEM_ICONS[item.iconKey];
  const name = item.name || '';
  if (item.slot === 'weapon') {
    if (name.includes('法杖') || name.includes('杖')) return ITEM_ICONS.wpn_staff;
    if (name.includes('槍') || name.includes('掃把')) return ITEM_ICONS.wpn_spear;
    if (name.includes('左輪') || name.includes('雙槍')) return ITEM_ICONS.wpn_gun;
    if (name.includes('禮劍') || name.includes('細劍')) return ITEM_ICONS.wpn_rapier;
    return ITEM_ICONS.wpn_sword;
  }
  if (item.slot === 'armor') {
    if (name.includes('法袍') || name.includes('袍')) return ITEM_ICONS.arm_robe;
    if (name.includes('禮服') || name.includes('布衣')) return ITEM_ICONS.arm_dress;
    if (name.includes('披風')) return ITEM_ICONS.arm_cloak;
    return ITEM_ICONS.arm_plate;
  }
  if (item.slot === 'accessory') {
    if (name.includes('戒')) return ITEM_ICONS.acc_ring;
    if (name.includes('項鍊') || name.includes('鍊')) return ITEM_ICONS.acc_necklace;
    if (name.includes('徽章')) return ITEM_ICONS.acc_badge;
    return ITEM_ICONS.acc_amulet;
  }
  return ITEM_ICONS.acc_amulet;
}

export const EMOTES = [
  { id: 'heart', svgKey: 'heart', label: '愛心' },
  { id: 'sweat', svgKey: 'sweat', label: '流汗' },
  { id: 'anger', svgKey: 'anger', label: '發怒' },
  { id: 'music', svgKey: 'music', label: '音符' },
  { id: 'question', svgKey: 'question', label: '問號' },
  { id: 'sparkle', svgKey: 'sparkle', label: '閃亮' },
];

export const CLASS_TIERS = {
  maid: ['見習女僕', '天使城誓約者', '蒼穹女僕長', '覺醒熾天使'],
  butler: ['見習執事', '天使城誓約者', '銀翼大執事', '覺醒熾天使'],
  knight: ['見習騎士', '天使城誓約者', '聖殿大騎士', '覺醒熾天使'],
  mage: ['見習魔導', '天使城誓約者', '星辰大魔導', '覺醒熾天使'],
  gunner: ['見習遊俠', '天使城誓約者', '疾風神射手', '覺醒熾天使'],
};

export const CLASSES = {
  maid: {
    id: 'maid',
    name: '戰鬥女僕',
    title: '星晶掃把長槍',
    bio: '兼具可愛爆發力與疾風掃蕩技。',
    weaponName: '星晶天使掃把槍',
    spriteKey: 'char_maid',
    baseStats: { hp: 380, mp: 180, atk: 44, def: 13, range: 105, speed: 255, crit: 0.22 },
    skills: [
      { id: 's1', name: '星光橫掃', iconKey: 'skill1', unlockLv: 1, mpCost: 12, cooldown: 1.8, dmgMult: 1.85, aoeRadius: 96, vfxType: 'slash_cyan', desc: '冰藍星芒弧波橫掃前方敵人' },
      { id: 's2', name: '天使羽擊', iconKey: 'skill2', unlockLv: 5, mpCost: 20, cooldown: 3.6, dmgMult: 2.55, aoeRadius: 125, vfxType: 'holy_burst', desc: '召來羽毛聖光連擊周圍魔物' },
      { id: 's3', name: '清潔大風暴', iconKey: 'skill3', unlockLv: 20, mpCost: 34, cooldown: 6.5, dmgMult: 4.1, aoeRadius: 210, vfxType: 'vortex', desc: '一轉奧義：全屏星塵旋風掃蕩' },
    ],
  },
  butler: {
    id: 'butler',
    name: '皇家執事',
    title: '銀翼優雅細劍',
    bio: '高爆擊俐落突刺與金色劍舞。',
    weaponName: '白金皇家禮劍',
    spriteKey: 'char_butler',
    baseStats: { hp: 400, mp: 170, atk: 46, def: 14, range: 102, speed: 262, crit: 0.28 },
    skills: [
      { id: 's1', name: '優雅突刺', iconKey: 'skill1', unlockLv: 1, mpCost: 12, cooldown: 1.7, dmgMult: 1.95, aoeRadius: 90, vfxType: 'thrust_gold', desc: '疾速突刺並大幅提高爆擊率' },
      { id: 's2', name: '紅茶劍舞', iconKey: 'skill2', unlockLv: 5, mpCost: 22, cooldown: 3.6, dmgMult: 2.6, aoeRadius: 132, vfxType: 'slash_gold', desc: '金色劍弧優雅連斬周圍目標' },
      { id: 's3', name: '銀月終幕', iconKey: 'skill3', unlockLv: 20, mpCost: 34, cooldown: 6.5, dmgMult: 4.3, aoeRadius: 205, vfxType: 'star_cross', desc: '一轉奧義：全屏十字銀金劍陣' },
    ],
  },
  knight: {
    id: 'knight',
    name: '聖殿騎士',
    title: '晨光守望巨劍',
    bio: '高血量高防禦，迎戰世界王中堅。',
    weaponName: '熾光聖殿巨劍',
    spriteKey: 'char_knight',
    baseStats: { hp: 480, mp: 150, atk: 42, def: 20, range: 96, speed: 242, crit: 0.18 },
    skills: [
      { id: 's1', name: '聖光重斬', iconKey: 'skill1', unlockLv: 1, mpCost: 11, cooldown: 1.9, dmgMult: 1.9, aoeRadius: 102, vfxType: 'slash_gold', desc: '厚重聖金劍氣劈向魔物' },
      { id: 's2', name: '十字審判', iconKey: 'skill2', unlockLv: 5, mpCost: 20, cooldown: 3.8, dmgMult: 2.65, aoeRadius: 145, vfxType: 'star_cross', desc: '降下神聖十字光柱範圍懲戒' },
      { id: 's3', name: '天罰聖槍', iconKey: 'skill3', unlockLv: 20, mpCost: 32, cooldown: 6.8, dmgMult: 4.2, aoeRadius: 225, vfxType: 'holy_burst', desc: '一轉奧義：巨大聖光震盪波' },
    ],
  },
  mage: {
    id: 'mage',
    name: '星辰魔導師',
    title: '蒼穹星紋法杖',
    bio: '超遠程範圍爆發，清怪效率極高。',
    weaponName: '蒼藍星紋法杖',
    spriteKey: 'char_mage',
    baseStats: { hp: 330, mp: 260, atk: 50, def: 10, range: 195, speed: 238, crit: 0.24 },
    skills: [
      { id: 's1', name: '星塵光彈', iconKey: 'skill1', unlockLv: 1, mpCost: 14, cooldown: 1.6, dmgMult: 1.95, aoeRadius: 105, vfxType: 'magic_star', desc: '射出追蹤星芒結晶造成爆炸' },
      { id: 's2', name: '冰霜星環', iconKey: 'skill2', unlockLv: 5, mpCost: 24, cooldown: 3.6, dmgMult: 2.75, aoeRadius: 155, vfxType: 'frost_ring', desc: '展開夢幻冰藍魔法陣凍結群怪' },
      { id: 's3', name: '流星殞落', iconKey: 'skill3', unlockLv: 20, mpCost: 42, cooldown: 6.8, dmgMult: 4.5, aoeRadius: 235, vfxType: 'meteor', desc: '一轉奧義：召喚滿天星辰流星雨' },
    ],
  },
  gunner: {
    id: 'gunner',
    name: '雙槍遊俠',
    title: '微風銀翼左輪',
    bio: '高機動遠程連射，走位閃避一流。',
    weaponName: '銀翼雙左輪槍',
    spriteKey: 'char_gunner',
    baseStats: { hp: 360, mp: 185, atk: 47, def: 12, range: 205, speed: 272, crit: 0.30 },
    skills: [
      { id: 's1', name: '雙重速射', iconKey: 'skill1', unlockLv: 1, mpCost: 12, cooldown: 1.4, dmgMult: 1.9, aoeRadius: 90, vfxType: 'bullet_twin', desc: '左右左輪交替發射銀光彈幕' },
      { id: 's2', name: '散射星彈', iconKey: 'skill2', unlockLv: 5, mpCost: 22, cooldown: 3.4, dmgMult: 2.6, aoeRadius: 150, vfxType: 'bullet_fan', desc: '扇形掃射多發附魔破甲彈' },
      { id: 's3', name: '亂舞絕殺', iconKey: 'skill3', unlockLv: 20, mpCost: 36, cooldown: 6.5, dmgMult: 4.35, aoeRadius: 215, vfxType: 'bullet_storm', desc: '一轉奧義：全角度華麗彈幕風暴' },
    ],
  },
};

export const CLASS_ORDER = ['maid', 'butler', 'knight', 'mage', 'gunner'];

// 12 隻地圖專屬怪物 + 彩虹寶箱波利 + Lv.60 真．黃金熾天使波利王（V2.3 3 日節奏＋精英 def/氣場光環）
export const MOBS = {
  slime: { id: 'slime', name: '粉藍史萊姆', mapId: 'angel_city', lv: 2, spriteKey: 'mob_slime', maxHp: 185, atk: 18, def: 4, exp: 28, goldRange: [12, 22], renderH: 56, speed: 52, isElite: false, isBoss: false, telegraph: 'none', desc: '天使城草原溫馴嘅水滴精靈' },
  rabbit: { id: 'rabbit', name: '彩虹白兔', mapId: 'angel_city', lv: 7, spriteKey: 'mob_rabbit', maxHp: 520, atk: 38, def: 14, exp: 82, goldRange: [30, 52], renderH: 62, speed: 68, isElite: false, isBoss: false, telegraph: 'circle_lunge', desc: '會蓄力紅圈撲擊嘅花環白兔' },
  mushroom: { id: 'mushroom', name: '毒菇精靈', mapId: 'emerald_forest', lv: 13, spriteKey: 'mob_mushroom', maxHp: 1350, atk: 64, def: 32, exp: 210, goldRange: [52, 88], renderH: 62, speed: 54, isElite: false, isBoss: false, telegraph: 'none', desc: '散發粉紫微光嘅森林菇精靈' },
  wolf: { id: 'wolf', name: '翡翠巨狼', mapId: 'emerald_forest', lv: 18, spriteKey: 'mob_wolf', maxHp: 6800, atk: 118, def: 110, exp: 620, goldRange: [140, 220], renderH: 102, speed: 78, isElite: true, isBoss: false, auraColor: '#4dff9b', telegraph: 'circle_lunge', desc: '精英魔物：較高機率掉落稀有／史詩裝' },
  starfish: { id: 'starfish', name: '泡泡海星精', mapId: 'coral_bay', lv: 23, spriteKey: 'mob_starfish', maxHp: 3400, atk: 118, def: 65, exp: 640, goldRange: [110, 175], renderH: 62, speed: 52, isElite: false, isBoss: false, telegraph: 'none', desc: '戴貝殼皇冠嘅治癒海灣海星' },
  crab: { id: 'crab', name: '珊瑚巨蟹', mapId: 'coral_bay', lv: 28, spriteKey: 'mob_crab', maxHp: 15500, atk: 195, def: 185, exp: 1750, goldRange: [280, 420], renderH: 100, speed: 64, isElite: true, isBoss: false, auraColor: '#45d4ff', telegraph: 'water_ring', desc: '精英魔物：帶地上水圈預警衝擊' },
  golem: { id: 'golem', name: '水晶魔像', mapId: 'crystal_canyon', lv: 33, spriteKey: 'mob_golem', maxHp: 7600, atk: 195, def: 115, exp: 1850, goldRange: [220, 330], renderH: 68, speed: 46, isElite: false, isBoss: false, telegraph: 'none', desc: '藍水晶核心驅動嘅圓滾石像' },
  wyvern: { id: 'wyvern', name: '紫晶飛龍', mapId: 'crystal_canyon', lv: 38, spriteKey: 'mob_wyvern', maxHp: 32000, atk: 310, def: 270, exp: 4800, goldRange: [520, 780], renderH: 108, speed: 82, isElite: true, isBoss: false, auraColor: '#c77dff', telegraph: 'circle_lunge', desc: '精英魔物：高機率掉落史詩裝備' },
  wisp: { id: 'wisp', name: '烈焰幽靈', mapId: 'crimson_ruins', lv: 43, spriteKey: 'mob_wisp', maxHp: 15800, atk: 310, def: 165, exp: 4900, goldRange: [410, 620], renderH: 66, speed: 66, isElite: false, isBoss: false, telegraph: 'none', desc: '戴星紋尖帽嘅落日遺跡法師' },
  gargoyle: { id: 'gargoyle', name: '遺跡石像鬼', mapId: 'crimson_ruins', lv: 48, spriteKey: 'mob_gargoyle', maxHp: 58000, atk: 455, def: 360, exp: 12500, goldRange: [980, 1450], renderH: 108, speed: 70, isElite: true, isBoss: false, auraColor: '#ff5d73', telegraph: 'circle_lunge', desc: '精英魔物：低機率掉防爆卷與聖印' },
  guardian: { id: 'guardian', name: '墮落守衛', mapId: 'sky_altar', lv: 54, spriteKey: 'mob_guardian', maxHp: 34000, atk: 450, def: 240, exp: 11500, goldRange: [800, 1180], renderH: 74, speed: 62, isElite: false, isBoss: false, telegraph: 'circle_lunge', desc: '守衛聖光祭壇嘅墮落聖殿騎衛' },
  angel_king: { id: 'angel_king', name: '真．黃金熾天使波利王', mapId: 'sky_altar', lv: 60, spriteKey: 'mob_angel_king', maxHp: 200000, atk: 540, def: 380, exp: 110000, goldRange: [8000, 12000], renderH: 168, speed: 46, isElite: true, isBoss: true, auraColor: '#ffe052', telegraph: 'boss_suite', respawnSeconds: 60, desc: '終極世界王：三種紅圈大招，覺醒試煉首領' },
  chest_poring: { id: 'chest_poring', name: '彩虹寶箱波利', mapId: 'all', lv: 1, spriteKey: 'mob_angel_king', maxHp: 260, atk: 0, def: 0, exp: 180, goldRange: [450, 850], renderH: 52, speed: 120, isElite: true, isBoss: false, isChest: true, telegraph: 'none', desc: '限時逃走驚喜怪：必掉防爆卷與稀有裝備！' },
};

export const BESTIARY_ORDER = ['slime', 'rabbit', 'mushroom', 'wolf', 'starfish', 'crab', 'golem', 'wyvern', 'wisp', 'gargoyle', 'guardian', 'angel_king', 'chest_poring'];

// 6 大獨立地圖設定
export const MAP_ORDER = ['angel_city', 'emerald_forest', 'coral_bay', 'crystal_canyon', 'crimson_ruins', 'sky_altar'];

export const MAPS = {
  angel_city: {
    id: 'angel_city',
    name: '天使城．聖光廣場',
    shortName: '天使城',
    bgKey: 'map_angel_city',
    recMinLv: 1, recMaxLv: 10,
    recText: 'Lv.1–10',
    desc: '安全主城（回血 8%/s）與新手草原',
    spawn: { x: 735, y: 765 },
    safeLeftX: 1265,
    ambient: 'sakura',
    bgm: 'angel_city',
    portals: [
      { id: 'to_forest', x: 1955, y: 815, targetMap: 'emerald_forest', targetPos: { x: 185, y: 715 }, label: '翡翠森林' },
    ],
    mobSpawns: [
      { type: 'slime', x: 1555, y: 370 },
      { type: 'slime', x: 1645, y: 455 },
      { type: 'slime', x: 1690, y: 320 },
      { type: 'slime', x: 1455, y: 865 },
      { type: 'slime', x: 1590, y: 865 },
      { type: 'rabbit', x: 1830, y: 345 },
      { type: 'rabbit', x: 1935, y: 420 },
      { type: 'rabbit', x: 1745, y: 860 },
      { type: 'rabbit', x: 1875, y: 825 },
      { type: 'rabbit', x: 1820, y: 965 },
    ],
  },
  emerald_forest: {
    id: 'emerald_forest',
    name: '翡翠迷霧森林',
    shortName: '翡翠森林',
    bgKey: 'map_emerald_forest',
    recMinLv: 11, recMaxLv: 20,
    recText: 'Lv.11–20',
    desc: '陽光林徑與發光毒菇、翡翠巨狼',
    spawn: { x: 240, y: 715 },
    safeLeftX: 0,
    ambient: 'firefly',
    bgm: 'emerald_forest',
    portals: [
      { id: 'back_city', x: 115, y: 725, targetMap: 'angel_city', targetPos: { x: 1875, y: 785 }, label: '天使城' },
      { id: 'to_bay', x: 1930, y: 635, targetMap: 'coral_bay', targetPos: { x: 270, y: 475 }, label: '珊瑚海灣' },
    ],
    mobSpawns: [
      { type: 'mushroom', x: 640, y: 770 },
      { type: 'mushroom', x: 760, y: 810 },
      { type: 'mushroom', x: 980, y: 700 },
      { type: 'mushroom', x: 1230, y: 780 },
      { type: 'mushroom', x: 1470, y: 660 },
      { type: 'mushroom', x: 1680, y: 760 },
      { type: 'wolf', x: 1140, y: 580 },
      { type: 'wolf', x: 1580, y: 520 },
    ],
  },
  coral_bay: {
    id: 'coral_bay',
    name: '潮汐珊瑚海灣',
    shortName: '珊瑚海灣',
    bgKey: 'map_coral_bay',
    recMinLv: 21, recMaxLv: 30,
    recText: 'Lv.21–30',
    desc: '白沙海灣、泡泡海星精與珊瑚巨蟹',
    spawn: { x: 320, y: 465 },
    safeLeftX: 0,
    ambient: 'bubble',
    bgm: 'coral_bay',
    portals: [
      { id: 'back_forest', x: 195, y: 455, targetMap: 'emerald_forest', targetPos: { x: 1835, y: 645 }, label: '翡翠森林' },
      { id: 'to_canyon', x: 1845, y: 455, targetMap: 'crystal_canyon', targetPos: { x: 460, y: 825 }, label: '水晶峽谷' },
    ],
    mobSpawns: [
      { type: 'starfish', x: 690, y: 420 },
      { type: 'starfish', x: 860, y: 520 },
      { type: 'starfish', x: 1090, y: 440 },
      { type: 'starfish', x: 1320, y: 540 },
      { type: 'starfish', x: 1520, y: 460 },
      { type: 'starfish', x: 980, y: 670 },
      { type: 'crab', x: 780, y: 440 },
      { type: 'crab', x: 1240, y: 430 },
    ],
  },
  crystal_canyon: {
    id: 'crystal_canyon',
    name: '星落水晶峽谷',
    shortName: '水晶峽谷',
    bgKey: 'map_crystal_canyon',
    recMinLv: 31, recMaxLv: 40,
    recText: 'Lv.31–40',
    desc: '雲海浮橋、水晶魔像與紫晶飛龍',
    spawn: { x: 480, y: 810 },
    safeLeftX: 0,
    ambient: 'crystal',
    bgm: 'crystal_canyon',
    portals: [
      { id: 'back_bay', x: 350, y: 855, targetMap: 'coral_bay', targetPos: { x: 1745, y: 465 }, label: '珊瑚海灣' },
      { id: 'to_ruins', x: 1705, y: 310, targetMap: 'crimson_ruins', targetPos: { x: 270, y: 880 }, label: '落日遺跡' },
    ],
    mobSpawns: [
      { type: 'golem', x: 720, y: 690 },
      { type: 'golem', x: 960, y: 590 },
      { type: 'golem', x: 1060, y: 660 },
      { type: 'golem', x: 1290, y: 495 },
      { type: 'golem', x: 1480, y: 400 },
      { type: 'wyvern', x: 980, y: 530 },
      { type: 'wyvern', x: 1380, y: 445 },
    ],
  },
  crimson_ruins: {
    id: 'crimson_ruins',
    name: '緋紅落日遺跡',
    shortName: '落日遺跡',
    bgKey: 'map_crimson_ruins',
    recMinLv: 41, recMaxLv: 50,
    recText: 'Lv.41–50',
    desc: '夕陽神殿、烈焰幽靈與遺跡石像鬼',
    spawn: { x: 310, y: 870 },
    safeLeftX: 0,
    ambient: 'ember',
    bgm: 'crimson_ruins',
    portals: [
      { id: 'back_canyon', x: 185, y: 925, targetMap: 'crystal_canyon', targetPos: { x: 1605, y: 360 }, label: '水晶峽谷' },
      { id: 'to_altar', x: 1495, y: 315, targetMap: 'sky_altar', targetPos: { x: 400, y: 880 }, label: '聖光祭壇' },
    ],
    mobSpawns: [
      { type: 'wisp', x: 640, y: 640 },
      { type: 'wisp', x: 870, y: 560 },
      { type: 'wisp', x: 1080, y: 680 },
      { type: 'wisp', x: 1260, y: 540 },
      { type: 'wisp', x: 780, y: 740 },
      { type: 'gargoyle', x: 1020, y: 540 },
      { type: 'gargoyle', x: 1360, y: 430 },
    ],
  },
  sky_altar: {
    id: 'sky_altar',
    name: '祭風聖光祭壇',
    shortName: '聖光祭壇',
    bgKey: 'map_sky_altar',
    recMinLv: 51, recMaxLv: 60,
    recText: 'Lv.51–60',
    desc: '終極決戰：真．黃金熾天使波利王',
    spawn: { x: 440, y: 865 },
    safeLeftX: 0,
    ambient: 'holy',
    bgm: 'sky_altar',
    portals: [
      { id: 'back_ruins', x: 300, y: 945, targetMap: 'crimson_ruins', targetPos: { x: 1425, y: 360 }, label: '落日遺跡' },
    ],
    mobSpawns: [
      { type: 'guardian', x: 650, y: 520 },
      { type: 'guardian', x: 1400, y: 520 },
      { type: 'guardian', x: 800, y: 740 },
      { type: 'guardian', x: 1290, y: 760 },
    ],
    hasBoss: true,
    bossPos: { x: 1024, y: 535 },
  },
};

// V2.0 強化表：+1~+4 必成；+5~+6 失敗降 1 級；+7~+10 失敗降 2 級
export const ENHANCE_TABLE = [
  { targetLv: 1, rate: 1.0, gold: 150, stones: 1, failDrop: 0, label: '微光祝福' },
  { targetLv: 2, rate: 1.0, gold: 240, stones: 1, failDrop: 0, label: '柔和星輝' },
  { targetLv: 3, rate: 1.0, gold: 380, stones: 1, failDrop: 0, label: '清風淬鍊' },
  { targetLv: 4, rate: 1.0, gold: 560, stones: 2, failDrop: 0, label: '白銀刻紋' },
  { targetLv: 5, rate: 0.72, gold: 880, stones: 2, failDrop: 1, label: '蒼藍靈光' },
  { targetLv: 6, rate: 0.58, gold: 1280, stones: 3, failDrop: 1, label: '晶藍聖芒' },
  { targetLv: 7, rate: 0.45, gold: 1850, stones: 3, failDrop: 2, label: '聖金光環' },
  { targetLv: 8, rate: 0.36, gold: 2600, stones: 4, failDrop: 2, label: '耀金天輝' },
  { targetLv: 9, rate: 0.28, gold: 3600, stones: 5, failDrop: 2, label: '紫炎霸氣' },
  { targetLv: 10, rate: 0.22, gold: 5000, stones: 6, failDrop: 2, label: '熾天使之翼' },
];

function createPlaceholderMap(label) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 576;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 1024, 576);
  g.addColorStop(0, '#9bd8f5');
  g.addColorStop(1, '#7fc282');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 576);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label || '天使風色幻想', 512, 288);
  return c;
}

function createPlaceholderSprite(key) {
  const isBoss = key === 'mob_angel_king';
  const c = document.createElement('canvas');
  c.width = isBoss ? 320 : 180;
  c.height = isBoss ? 320 : 180;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isBoss ? '#ffd966' : '#a8e0ff';
  ctx.strokeStyle = '#473634';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c.width / 2, c.height / 2, c.width * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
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
        assets[key] = (key.startsWith('map_') || key.startsWith('cg_')) ? createPlaceholderMap(key) : createPlaceholderSprite(key);
      } finally {
        loadedCount += 1;
        if (onProgress) onProgress(loadedCount / entries.length, loadedCount, entries.length);
      }
    }),
  );

  return { assets, failed };
}

const portraitCache = new Map();
export function createPortraitDataUrl(img, cacheKey) {
  if (cacheKey && portraitCache.has(cacheKey)) return portraitCache.get(cacheKey);
  if (!img) return '';
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const bg = ctx.createRadialGradient(size * 0.5, size * 0.35, 10, size * 0.5, size * 0.5, size * 0.55);
  bg.addColorStop(0, '#ffffff');
  bg.addColorStop(0.65, '#d6f1ff');
  bg.addColorStop(1, '#79bce8');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const cropSide = Math.min(iw, ih * 0.62);
  ctx.drawImage(img, (iw - cropSide) / 2, ih * 0.02, cropSide, cropSide, 0, 0, size, size);
  const url = c.toDataURL('image/png');
  if (cacheKey) portraitCache.set(cacheKey, url);
  return url;
}

// V3.1 換裝皮膚水彩 PNG 非同步快取載入（按職業按需預載，絕不拖慢首屏）
const cosmeticImgCache = new Map();
const cosmeticPending = new Set();

export function getCosmeticImage(src, onLoad) {
  if (!src) return null;
  const cached = cosmeticImgCache.get(src);
  if (cached) return cached;
  if (!cosmeticPending.has(src)) {
    cosmeticPending.add(src);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      cosmeticImgCache.set(src, img);
      cosmeticPending.delete(src);
      onLoad?.(src, img);
    };
    img.onerror = () => {
      cosmeticPending.delete(src);
      console.warn(`[AssetManifest] 無法載入皮膚素材：${src}`);
    };
    img.src = src;
  }
  return null;
}

export function preloadCosmeticPaths(paths, onAnyLoaded) {
  if (!Array.isArray(paths) || !paths.length) return;
  for (const p of paths) {
    getCosmeticImage(p, onAnyLoaded);
  }
}

