/**
 * src/progression.js — V2.0
 * 單一核心目標〈Lv.60 熾天使覺醒試煉〉與 3–5 日長線養成系統：
 * - SAVE_VERSION 自動清除舊版 localStorage 存檔並重置 Lv.1
 * - 3 日以上經驗曲線（needExp = Math.floor(150 * Math.pow(level, 2.08))）
 * - 離線掛機結算（>=5 分鐘生效，最多 12 小時，嚴格套用 0.5x 減半經驗）
 * - 三格裝備背囊（武器/防具/飾品）＋ 武器強化 +1~+10 無損繼承
 * - 跟尾寵物「迷你波利」（Lv.12 解鎖，餵裝升級）
 * - 每日誓約懸賞（按真實本地日期重置，全清必送 天使聖印 ×1 + 防爆卷 ×1）
 * - 祭風試煉塔 30 層（每 5 層守關王，每日 1 次掃蕩）
 * - 怪物圖鑑與廣場英雄碑紀錄
 */

import { CLASSES, CLASS_TIERS, MAP_ORDER, MAPS, MOBS } from './assetManifest.js';
import { getSkinBonuses } from './skins.js';

export const SAVE_VERSION = 'v3.0_villages_skins';
const COMPATIBLE_VERSIONS = new Set([
  'v2.0_6maps_reset',
  'v2.2_full_story_cg',
  'v2.3_sidequests_polish',
  'v3.0_villages_skins',
]);
export const MAX_LEVEL = 60;
export const BAG_LIMIT = 30;
export const REQUIRED_SEALS = 3;

const VERSION_KEY = 'wind_fantasy_save_version';
const SAVE_KEY = 'wind_fantasy_save_v2';
const LEGACY_KEYS = [
  'wind_fantasy_save_v1',
  'wind_fantasy_story_v1',
  'wind_fantasy_offline_v1',
];

export const RARITY_META = {
  common: { id: 'common', label: '普通', color: '#cfd9e8', inkColor: '#4f5a6e', bg: 'rgba(130,145,168,0.16)', mult: 1.0, petExp: 20, sellGold: 22 },
  rare: { id: 'rare', label: '稀有', color: '#38bdf8', inkColor: '#126ca8', bg: 'rgba(34,158,230,0.14)', mult: 1.32, petExp: 55, sellGold: 62 },
  epic: { id: 'epic', label: '史詩', color: '#b96bff', inkColor: '#7228b8', bg: 'rgba(155,81,224,0.14)', mult: 1.72, petExp: 140, sellGold: 150 },
  legend: { id: 'legend', label: '傳說', color: '#f5b82e', inkColor: '#9e6206', bg: 'rgba(227,168,36,0.18)', mult: 2.25, petExp: 320, sellGold: 360 },
};

export function getRarityLabel(rarity) {
  return RARITY_META[rarity]?.label || '普通';
}

export const SLOT_LABELS = {
  weapon: '武器',
  armor: '防具',
  accessory: '飾品',
};

const GEAR_PREFIX = {
  common: ['旅人', '微光', '白羽', '木紋'],
  rare: ['蒼風', '晨露', '星輝', '碧浪'],
  epic: ['星辰', '暮光', '熾羽', '紫晶'],
  legend: ['天使長', '聖亞里昂', '菲利斯多', '熾天使'],
};

const GEAR_BASE_NAMES = {
  weapon: ['聖劍', '星晶槍', '法杖', '銀左輪', '禮劍'],
  armor: ['輕鎧', '羽織法袍', '誓約禮服', '風行披風'],
  accessory: ['護符', '聖羽戒', '星露項鍊', '水晶徽章'],
};

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function calcExpNeeded(lv) {
  const clamped = Math.max(1, Math.min(MAX_LEVEL, Math.floor(lv || 1)));
  return Math.floor(150 * Math.pow(clamped, 2.08));
}

export function getTierIndex(lv, awakened = false) {
  if (awakened) return 3;
  if (lv >= 40) return 2;
  if (lv >= 20) return 1;
  return 0;
}

export function getTierTitle(classId, lv, awakened = false) {
  const tiers = CLASS_TIERS[classId] || CLASS_TIERS.maid;
  return tiers[getTierIndex(lv, awakened)] || tiers[0];
}

export function getPetBonuses(pet) {
  if (!pet || !pet.unlocked) {
    return { pickupBonus: 0, dropBonus: 0, critBonus: 0, label: 'Lv.12 解鎖' };
  }
  const lv = Math.max(1, pet.lv || 1);
  return {
    pickupBonus: 42 + lv * 14,
    dropBonus: 0.05 + lv * 0.02,
    critBonus: Math.min(0.18, 0.01 + lv * 0.004),
    label: `拾取 +${42 + lv * 14}・掉寶 +${Math.round((0.05 + lv * 0.02) * 100)}%・爆擊 +${(1 + lv * 0.4).toFixed(1)}%`,
  };
}

export function calcItemPower(item) {
  if (!item) return 0;
  return Math.round((item.atk || 0) * 3.2 + (item.def || 0) * 2.4 + (item.hp || 0) * 0.28 + (item.mp || 0) * 0.2 + (item.crit || 0) * 260);
}

let itemSeq = 1;
function makeUid() {
  return `eq_${Date.now().toString(36)}_${(itemSeq++).toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
}

export function generateEquipment({ lv = 1, rarity = 'common', slot = null } = {}) {
  const slots = ['weapon', 'armor', 'accessory'];
  const chosenSlot = slots.includes(slot) ? slot : slots[Math.floor(Math.random() * slots.length)];
  const meta = RARITY_META[rarity] || RARITY_META.common;
  const effLv = Math.max(1, Math.min(MAX_LEVEL, Math.round(lv)));
  const prefixes = GEAR_PREFIX[rarity] || GEAR_PREFIX.common;
  const bases = GEAR_BASE_NAMES[chosenSlot];
  const name = `${prefixes[Math.floor(Math.random() * prefixes.length)]}${bases[Math.floor(Math.random() * bases.length)]}`;
  const variance = 0.92 + Math.random() * 0.16;
  const scale = meta.mult * variance;

  const item = {
    uid: makeUid(),
    slot: chosenSlot,
    name,
    rarity: meta.id,
    lv: effLv,
    atk: 0,
    def: 0,
    hp: 0,
    mp: 0,
    crit: 0,
    power: 0,
  };

  if (chosenSlot === 'weapon') {
    item.atk = Math.max(4, Math.round((8 + effLv * 6.8) * scale));
    item.crit = Number(Math.min(0.14, 0.01 + effLv * 0.0008 * meta.mult).toFixed(3));
  } else if (chosenSlot === 'armor') {
    item.def = Math.max(2, Math.round((4 + effLv * 2.4) * scale));
    item.hp = Math.max(25, Math.round((45 + effLv * 38) * scale));
  } else {
    item.atk = Math.max(2, Math.round((3 + effLv * 2.5) * scale));
    item.mp = Math.max(15, Math.round((24 + effLv * 14) * scale));
    item.hp = Math.max(18, Math.round((22 + effLv * 16) * scale));
    item.crit = Number(Math.min(0.12, 0.015 + effLv * 0.001 * meta.mult).toFixed(3));
  }

  item.power = calcItemPower(item);
  return item;
}

export function starterEquipment(classId = 'maid') {
  const cls = CLASSES[classId] || CLASSES.maid;
  const weapon = {
    uid: 'starter_wpn',
    slot: 'weapon',
    name: cls.weaponName,
    rarity: 'common',
    lv: 1,
    atk: 12,
    def: 0,
    hp: 0,
    mp: 0,
    crit: 0.02,
    power: 0,
  };
  weapon.power = calcItemPower(weapon);

  const armor = {
    uid: 'starter_arm',
    slot: 'armor',
    name: '天使見習布衣',
    rarity: 'common',
    lv: 1,
    atk: 0,
    def: 5,
    hp: 65,
    mp: 0,
    crit: 0,
    power: 0,
  };
  armor.power = calcItemPower(armor);

  const accessory = {
    uid: 'starter_acc',
    slot: 'accessory',
    name: '微光護符',
    rarity: 'common',
    lv: 1,
    atk: 4,
    def: 0,
    hp: 25,
    mp: 20,
    crit: 0.015,
    power: 0,
  };
  accessory.power = calcItemPower(accessory);

  return { weapon, armor, accessory };
}

export function calcGearTotals(equipped) {
  const totals = { atk: 0, def: 0, hp: 0, mp: 0, crit: 0 };
  if (!equipped) return totals;
  for (const slot of ['weapon', 'armor', 'accessory']) {
    const it = equipped[slot];
    if (!it) continue;
    totals.atk += it.atk || 0;
    totals.def += it.def || 0;
    totals.hp += it.hp || 0;
    totals.mp += it.mp || 0;
    totals.crit += it.crit || 0;
  }
  return totals;
}

export function calcPlayerStats(state) {
  const cls = CLASSES[state.classId] || CLASSES.maid;
  const lv = Math.max(1, Math.min(MAX_LEVEL, state.lv || 1));
  const enhance = Math.max(0, Math.min(10, state.enhance || 0));
  const gear = calcGearTotals(state.equipped);
  const petBonus = getPetBonuses(state.pet);
  const skinBonus = getSkinBonuses(state.skins?.equipped || state.skinId || 'classic');
  const tierIdx = getTierIndex(lv, Boolean(state.awakened));

  const tierAtkMul = tierIdx === 3 ? 1.28 : tierIdx === 2 ? 1.16 : tierIdx === 1 ? 1.08 : 1.0;
  const enhanceAtkMul = 1 + enhance * 0.14 + (enhance >= 7 ? 0.18 : 0) + (enhance >= 10 ? 0.35 : 0);

  const maxHp = Math.round(cls.baseStats.hp + (lv - 1) * 95 + gear.hp + enhance * 36 + (tierIdx * 240) + skinBonus.hp);
  const maxMp = Math.round(cls.baseStats.mp + (lv - 1) * 32 + gear.mp + enhance * 12 + (tierIdx * 80) + skinBonus.mp);
  const atk = Math.round((cls.baseStats.atk + (lv - 1) * 14.5 + gear.atk + skinBonus.atk) * enhanceAtkMul * tierAtkMul);
  const def = Math.round(cls.baseStats.def + (lv - 1) * 4.5 + gear.def + enhance * 4 + (tierIdx * 12) + skinBonus.def);
  const crit = Math.min(0.85, cls.baseStats.crit + gear.crit + enhance * 0.015 + petBonus.critBonus + skinBonus.crit);
  const speed = Math.round(cls.baseStats.speed * 1.02 + skinBonus.speed);
  const range = Math.round(cls.baseStats.range * 0.82);

  return { maxHp, maxMp, atk, def, crit, range, speed, tierIdx, gear, skinBonus };
}

export function createDailyBounties(dateKey = getTodayKey()) {
  return {
    dateKey,
    tasks: [
      { id: 'kill_mobs', label: '討伐魔物', target: 25, progress: 0, claimed: false, reward: { gold: 1800, stones: 3 } },
      { id: 'enhance_try', label: '進行武器衝裝', target: 2, progress: 0, claimed: false, reward: { gold: 1200, stones: 2 } },
      { id: 'tower_clear', label: '挑戰祭風試煉塔', target: 1, progress: 0, claimed: false, reward: { gold: 2000, stones: 3 } },
    ],
    bonusClaimed: false,
  };
}

export function ensureDailyReset(save, now = new Date()) {
  const today = getTodayKey(now);
  if (!save.daily || save.daily.dateKey !== today) {
    save.daily = createDailyBounties(today);
    return true;
  }
  return false;
}

export function getTowerFloorDef(floor) {
  const f = Math.max(1, Math.min(30, Math.round(floor)));
  const isBossFloor = f % 5 === 0;
  const recLv = Math.min(60, Math.max(4, f * 2));
  const mapIdx = Math.min(MAP_ORDER.length - 1, Math.floor((f - 1) / 5));
  const mapId = MAP_ORDER[mapIdx];
  const mapDef = MAPS[mapId];
  const poolByMap = {
    angel_city: { mob: 'slime', elite: 'rabbit' },
    emerald_forest: { mob: 'mushroom', elite: 'wolf' },
    coral_bay: { mob: 'starfish', elite: 'crab' },
    crystal_canyon: { mob: 'golem', elite: 'wyvern' },
    crimson_ruins: { mob: 'wisp', elite: 'gargoyle' },
    sky_altar: { mob: 'guardian', elite: 'angel_king' },
  };
  const pair = poolByMap[mapId] || poolByMap.angel_city;
  const hpMult = 0.72 + f * 0.085;
  const enemies = [];
  if (isBossFloor) {
    enemies.push({ type: pair.elite, count: 1, lv: recLv, hpMult: hpMult * 1.45, isBoss: true });
    enemies.push({ type: pair.mob, count: 2, lv: Math.max(2, recLv - 2), hpMult: hpMult * 0.75 });
  } else {
    enemies.push({ type: pair.mob, count: 3 + (f % 2), lv: recLv, hpMult });
  }
  return {
    floor: f,
    mapId,
    mapName: mapDef.shortName,
    recLv,
    isBossFloor,
    timeLimit: 60,
    enemies,
    reward: {
      gold: 400 + f * 260,
      stones: isBossFloor ? 4 : 2,
      scrolls: isBossFloor ? 1 : 0,
      exp: Math.round(280 * Math.pow(f, 1.42)),
      gearRarity: f >= 25 ? 'legend' : f >= 15 ? 'epic' : f >= 5 ? 'rare' : 'common',
    },
  };
}

export function createFreshSave(name = '', classId = 'maid') {
  const safeClass = CLASSES[classId] ? classId : 'maid';
  return {
    version: SAVE_VERSION,
    playerId: `p_${Math.random().toString(36).slice(2, 10)}`,
    name: name || '',
    classId: safeClass,
    roomCode: 'ANGEL-01',
    lv: 1,
    exp: 0,
    gold: 800,
    stones: 4,
    scrolls: 1,
    redPotions: 25,
    bluePotions: 20,
    petTreats: 2,
    skins: { equipped: 'classic', owned: ['classic'] },
    metNpcs: {},
    enhance: 0,
    angelSeals: 0,
    awakened: false,
    lastMapId: 'angel_city',
    equipped: starterEquipment(safeClass),
    bag: [],
    pet: { name: '小翼', unlocked: false, hasCrown: false, lv: 1, exp: 0, expMax: 80 },
    daily: createDailyBounties(),
    tower: { highestCleared: 0, sweepDate: '' },
    bestiary: {},
    storyFlags: {
      openingDone: false,
      adv20Done: false,
      awakeningDone: false,
    },
    story: {
      chapter: 0,
      unlockedCgs: [],
      completedScenes: [],
      prairieShards: 0,
      rabbitKills: 0,
      ch1TransitionDone: false,
      killedWolf: false,
      killedCrab: false,
      killedWyvern: false,
      killedGargoyle: false,
      lv5ToastShown: false,
    },
    sideQuests: {
      progress: {},
      completed: {},
      blessingTalked: {},
    },
    boardQuests: {
      dateKey: getTodayKey(),
      completedCount: 0,
      maxDaily: 5,
      active: null,
    },
    blessingBuffUntil: 0,
    monument: [
      { name: '聖亞里昂初代誓約者', classId: 'knight', lv: 60, enhance: 10, date: '2026-12-25', note: '首位點亮天使城晨光嘅英雄' },
    ],
    totalKills: 0,
    lastActiveAt: Date.now(),
  };
}

/**
 * 檢查並執行安全存檔遷移：保留現有等級、裝備與強化，自動補齊新欄位預設值（絕不強制清檔）
 */
export function checkAndMigrateSaveVersion() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && (COMPATIBLE_VERSIONS.has(parsed.version) || typeof parsed.lv === 'number')) {
        localStorage.setItem(VERSION_KEY, SAVE_VERSION);
        return false;
      }
    }
    const ver = localStorage.getItem(VERSION_KEY);
    if (!ver) {
      localStorage.setItem(VERSION_KEY, SAVE_VERSION);
      return false;
    }
    if (!COMPATIBLE_VERSIONS.has(ver)) {
      for (const k of LEGACY_KEYS) {
        localStorage.removeItem(k);
      }
      localStorage.removeItem(SAVE_KEY);
      localStorage.setItem(VERSION_KEY, SAVE_VERSION);
      return true;
    }
    localStorage.setItem(VERSION_KEY, SAVE_VERSION);
  } catch {
    // ignore storage errors
  }
  return false;
}

export function purgeAllSaveData() {
  try {
    for (const k of LEGACY_KEYS) {
      localStorage.removeItem(k);
    }
    localStorage.removeItem(SAVE_KEY);
    localStorage.setItem(VERSION_KEY, SAVE_VERSION);
  } catch {
    // ignore storage errors
  }
  return createFreshSave('', 'maid');
}

export function loadSave() {
  const wasReset = checkAndMigrateSaveVersion();
  if (wasReset) {
    return { save: createFreshSave(), wasReset: true };
  }
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { save: createFreshSave(), wasReset: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || (!COMPATIBLE_VERSIONS.has(parsed.version) && typeof parsed.lv !== 'number')) {
      return { save: purgeAllSaveData(), wasReset: true };
    }
    const base = createFreshSave(parsed.name || '', parsed.classId || 'maid');
    const migrated = parsed.version !== SAVE_VERSION;
    const ownedSkins = Array.isArray(parsed.skins?.owned)
      ? Array.from(new Set(['classic', ...parsed.skins.owned]))
      : ['classic'];
    const equippedSkin = parsed.skins?.equipped && ownedSkins.includes(parsed.skins.equipped)
      ? parsed.skins.equipped
      : 'classic';
    const merged = {
      ...base,
      ...parsed,
      version: SAVE_VERSION,
      bluePotions: typeof parsed.bluePotions === 'number' ? parsed.bluePotions : base.bluePotions,
      petTreats: typeof parsed.petTreats === 'number' ? parsed.petTreats : base.petTreats,
      skins: { equipped: equippedSkin, owned: ownedSkins },
      metNpcs: parsed.metNpcs && typeof parsed.metNpcs === 'object' ? parsed.metNpcs : {},
      equipped: parsed.equipped && parsed.equipped.weapon ? parsed.equipped : base.equipped,
      bag: Array.isArray(parsed.bag) ? parsed.bag : [],
      pet: { ...base.pet, ...(parsed.pet || {}) },
      tower: { ...base.tower, ...(parsed.tower || {}) },
      bestiary: parsed.bestiary && typeof parsed.bestiary === 'object' ? parsed.bestiary : {},
      storyFlags: { ...base.storyFlags, ...(parsed.storyFlags || {}) },
      story: {
        ...base.story,
        ...(parsed.story || {}),
        unlockedCgs: Array.isArray(parsed.story?.unlockedCgs) ? parsed.story.unlockedCgs : [],
        completedScenes: Array.isArray(parsed.story?.completedScenes) ? parsed.story.completedScenes : [],
        rabbitKills: typeof parsed.story?.rabbitKills === 'number' ? parsed.story.rabbitKills : 0,
        ch1TransitionDone: Boolean(parsed.story?.ch1TransitionDone),
      },
      sideQuests: {
        progress: parsed.sideQuests?.progress && typeof parsed.sideQuests.progress === 'object' ? parsed.sideQuests.progress : {},
        completed: parsed.sideQuests?.completed && typeof parsed.sideQuests.completed === 'object' ? parsed.sideQuests.completed : {},
        blessingTalked: parsed.sideQuests?.blessingTalked && typeof parsed.sideQuests.blessingTalked === 'object' ? parsed.sideQuests.blessingTalked : {},
      },
      boardQuests: parsed.boardQuests && typeof parsed.boardQuests === 'object'
        ? {
            ...base.boardQuests,
            ...parsed.boardQuests,
            maxDaily: 5,
          }
        : base.boardQuests,
      blessingBuffUntil: typeof parsed.blessingBuffUntil === 'number' ? parsed.blessingBuffUntil : 0,
      monument: Array.isArray(parsed.monument) && parsed.monument.length ? parsed.monument : base.monument,
    };
    ensureDailyReset(merged);
    if (migrated) {
      persistSave(merged);
    }
    return { save: merged, wasReset: false, wasMigrated: migrated };
  } catch {
    return { save: createFreshSave(), wasReset: false };
  }
}

export function persistSave(save) {
  if (!save) return;
  save.version = SAVE_VERSION;
  save.lastActiveAt = Date.now();
  try {
    localStorage.setItem(VERSION_KEY, SAVE_VERSION);
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // ignore quota errors
  }
}

/**
 * 計算離線掛機收益：離開 >= 5 分鐘生效，最多累計 12 小時，嚴格套用 0.5x 減半經驗（V2.3 3 日節奏）
 */
export function calcOfflineReward(save, nowMs = Date.now()) {
  if (!save || !save.lastActiveAt || !save.name) return null;
  const elapsedMs = nowMs - save.lastActiveAt;
  const minMs = 5 * 60 * 1000;
  const maxMs = 12 * 60 * 60 * 1000;
  if (elapsedMs < minMs) return null;

  const clampedMs = Math.min(elapsedMs, maxMs);
  const minutes = Math.floor(clampedMs / 60000);
  const lv = save.lv || 1;
  // 按目前等級區域怪嘅減半（0.5x）節奏估計
  const baseMobExp = 24 * Math.pow(lv, 1.38);
  const killsPerMin = 1.6;
  const rawExp = Math.round(minutes * killsPerMin * baseMobExp * 0.5);
  // 確保唔會一晚爆滿級：單次最多給現級所需 115%
  const maxCap = Math.round(calcExpNeeded(lv) * 1.15);
  const exp = save.lv >= MAX_LEVEL ? 0 : Math.min(rawExp, maxCap);
  const gold = Math.round(minutes * (9 + lv * 2.8));
  const stones = Math.min(8, Math.floor(minutes / 90));
  const redPotions = Math.min(10, Math.floor(minutes / 60));

  const loot = [];
  if (minutes >= 60) {
    loot.push(generateEquipment({ lv, rarity: minutes >= 360 ? 'epic' : 'rare' }));
  }

  return {
    minutes,
    capped: elapsedMs >= maxMs,
    exp,
    gold,
    stones,
    redPotions,
    loot,
  };
}

export function pickBestMapForLevel(lv) {
  if (lv <= 10) return 'angel_city';
  if (lv <= 20) return 'emerald_forest';
  if (lv <= 30) return 'coral_bay';
  if (lv <= 40) return 'crystal_canyon';
  if (lv <= 50) return 'crimson_ruins';
  return 'sky_altar';
}

export function addItemToBag(save, item) {
  if (!item) return { added: false, autoSalvaged: false };
  if (!Array.isArray(save.bag)) save.bag = [];
  if (save.bag.length < BAG_LIMIT) {
    save.bag.push(item);
    return { added: true, autoSalvaged: false };
  }
  // 背囊已滿：自動分解並轉為寵物經驗／少量金幣
  const meta = RARITY_META[item.rarity] || RARITY_META.common;
  save.gold = (save.gold || 0) + meta.sellGold;
  if (save.pet?.unlocked) {
    feedPetExp(save, meta.petExp);
  }
  return { added: false, autoSalvaged: true, gold: meta.sellGold };
}

export function feedPetExp(save, amount) {
  if (!save.pet || !save.pet.unlocked) return { leveledUp: false };
  save.pet.exp += amount;
  let leveledUp = false;
  while (save.pet.exp >= save.pet.expMax && save.pet.lv < 30) {
    save.pet.exp -= save.pet.expMax;
    save.pet.lv += 1;
    save.pet.expMax = Math.round(80 * Math.pow(save.pet.lv, 1.32));
    leveledUp = true;
  }
  return { leveledUp };
}

export function equipItemByUid(save, uid) {
  const idx = (save.bag || []).findIndex((it) => it.uid === uid);
  if (idx === -1) return null;
  const item = save.bag[idx];
  const prev = save.equipped[item.slot];
  save.equipped[item.slot] = item;
  save.bag.splice(idx, 1);
  if (prev) {
    save.bag.push(prev);
  }
  return { equipped: item, replaced: prev, keptEnhance: item.slot === 'weapon' ? save.enhance : 0 };
}

export function equipBestAll(save) {
  let changes = 0;
  for (const slot of ['weapon', 'armor', 'accessory']) {
    const candidates = (save.bag || []).filter((it) => it.slot === slot);
    if (!candidates.length) continue;
    candidates.sort((a, b) => (b.power || 0) - (a.power || 0));
    const best = candidates[0];
    const current = save.equipped[slot];
    if (!current || (best.power || 0) > (current.power || 0)) {
      equipItemByUid(save, best.uid);
      changes += 1;
    }
  }
  return changes;
}

export function salvageCommonAndWeak(save) {
  let count = 0;
  let totalGold = 0;
  let totalPetExp = 0;
  const kept = [];
  for (const it of save.bag || []) {
    const current = save.equipped[it.slot];
    const isWeak = current && (it.power || 0) <= (current.power || 0);
    if (it.rarity === 'common' || (it.rarity === 'rare' && isWeak)) {
      const meta = RARITY_META[it.rarity] || RARITY_META.common;
      totalGold += meta.sellGold;
      totalPetExp += meta.petExp;
      count += 1;
    } else {
      kept.push(it);
    }
  }
  save.bag = kept;
  save.gold = (save.gold || 0) + totalGold;
  const petRes = save.pet?.unlocked && totalPetExp > 0 ? feedPetExp(save, totalPetExp) : { leveledUp: false };
  return { count, totalGold, totalPetExp, petLeveledUp: petRes.leveledUp };
}

export function canClaimAnyBounty(save) {
  ensureDailyReset(save);
  const d = save.daily;
  if (!d) return false;
  if (d.tasks.some((t) => !t.claimed && t.progress >= t.target)) return true;
  if (!d.bonusClaimed && d.tasks.every((t) => t.claimed)) return true;
  return false;
}

export function hasBetterGearInBag(save) {
  if (!save || !Array.isArray(save.bag) || !save.bag.length) return false;
  const eq = save.equipped || {};
  return save.bag.some((it) => it && (it.power || 0) > (eq[it.slot]?.power || 0));
}

export function hasRedDotAlert(save) {
  if (!save) return false;
  if (canClaimAnyBounty(save)) return true;
  if (save.tower?.highestCleared > 0 && save.tower?.sweepDate !== getTodayKey()) return true;
  return false;
}
