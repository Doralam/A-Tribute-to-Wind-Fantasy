/**
 * src/sideQuests.js — V2.3
 * 12 個六大地圖一次性地域支線（Lv.1–60，港式幽默對白，絕不強制彈出）
 * ＋ 每日冒險者委託板（上限 5/5，按真實日期 YYYY-MM-DD 重置）
 * 所有支線與委託經驗獎勵均為 100% 全額（不受內掛 0.5x EXP 減半影響）！
 */

import { MAPS, MOBS } from './assetManifest.js';
import { calcExpNeeded, getTodayKey, pickBestMapForLevel } from './progression.js';

export const BOARD_MAX_DAILY = 5;

export const BLESSING_SCENES = {
  lilith: {
    id: 'bless_lilith',
    chapter: '支線祝福',
    title: '莉莉絲的祝福',
    letterbox: false,
    lines: [
      {
        speaker: 'lilith',
        side: 'left',
        name: '聯盟引導女僕 莉莉絲',
        anim: 'bounce',
        emotionIcon: 'heart',
        text: '呢袋櫻花香囊你袋住！打贏返嚟我包你全年免費任飲下午茶，絕對唔准輸畀波利王呀！',
      },
      {
        speaker: 'lilith',
        side: 'left',
        name: '聯盟引導女僕 莉莉絲',
        emotionIcon: 'sparkle',
        text: '（莉莉絲幫你整理好衣領，輕輕拍咗拍你肩膊。）願聖光同幸運永遠企喺你呢邊～',
      },
    ],
  },
  sebas: {
    id: 'bless_sebas',
    chapter: '支線祝福',
    title: '賽巴斯的祝福',
    letterbox: false,
    lines: [
      {
        speaker: 'sebas',
        side: 'right',
        name: '皇家執事長 賽巴斯',
        emotionIcon: 'emoGlasses',
        text: '作為皇家執事長，我甚少喺賽前講客套話——但你係我見過最有禮貌兼最能打嘅命運之子。',
      },
      {
        speaker: 'sebas',
        side: 'right',
        name: '皇家執事長 賽巴斯',
        anim: 'bounce',
        text: '（賽巴斯優雅地欠身行禮）請收下天使城歷代執事嘅誓約祝福，我已準備好慶功紅茶！',
      },
    ],
  },
  blacksmith: {
    id: 'bless_blacksmith',
    chapter: '支線祝福',
    title: '鐵匠阿福的祝福',
    letterbox: false,
    lines: [
      {
        speaker: 'blacksmith',
        side: 'right',
        name: '鐵匠阿福',
        anim: 'bounce',
        emotionIcon: 'sparkle',
        text: '哈！武器刃口再幫你磨亮最後一次！我條老命同呢把鎚仔，今日都壓落你身上啦！',
      },
      {
        speaker: 'blacksmith',
        side: 'right',
        name: '鐵匠阿福',
        emotionIcon: 'heart',
        text: '上到祭壇記住唔好慌，睇準紅圈避開先斬——打贏返嚟我免費請你飲兩桶冰麥汁！',
      },
    ],
  },
};

export const SIDE_QUESTS = [
  // 地圖 1：天使城 & 草原（Lv.1–10）
  {
    id: 'sq_tea',
    title: '莉莉絲嘅下午茶',
    mapId: 'angel_city',
    unlockLv: 3,
    giver: 'lilith',
    kind: 'kill',
    mobType: 'rabbit',
    target: 3,
    itemLabel: '香草茶葉包',
    shortGoal: '擊敗彩虹白兔取得香草茶葉包 ×3',
    rewardText: '40% 經驗・紅水 ×10',
    expPct: 0.40,
    rewards: { redPotions: 10 },
    navTarget: { mapId: 'angel_city', x: 1845, y: 830, mobType: 'rabbit' },
    turninScene: {
      id: 'sq_tea_done',
      chapter: '地域支線',
      title: '莉莉絲嘅下午茶',
      letterbox: false,
      lines: [
        {
          speaker: 'lilith',
          side: 'left',
          name: '聯盟引導女僕 莉莉絲',
          anim: 'bounce',
          emotionIcon: 'heart',
          text: '哇～係新鮮嘅草原香草茶葉包！冇諗到啲白兔仔偷收埋咁靚嘅茶葉喺花環入面！',
        },
        {
          speaker: 'lilith',
          side: 'left',
          name: '聯盟引導女僕 莉莉絲',
          emotionIcon: 'sparkle',
          text: '呢 10 支紅水算係跑腿費兼下午茶回禮～飲飽繼續加油呀，命運之子！',
        },
      ],
    },
  },
  {
    id: 'sq_whetstone',
    title: '阿福失蹤嘅磨刀石',
    mapId: 'angel_city',
    unlockLv: 4,
    giver: 'blacksmith',
    kind: 'kill',
    mobType: 'rabbit',
    target: 5,
    shortGoal: '教訓偷磨刀石嘅彩虹白兔 ×5',
    rewardText: '38% 經驗・強化石 ×4',
    expPct: 0.38,
    rewards: { stones: 4 },
    navTarget: { mapId: 'angel_city', x: 1875, y: 825, mobType: 'rabbit' },
    turninScene: {
      id: 'sq_whetstone_done',
      chapter: '地域支線',
      title: '阿福失蹤嘅磨刀石',
      letterbox: false,
      lines: [
        {
          speaker: 'blacksmith',
          side: 'right',
          name: '鐵匠阿福',
          anim: 'shake',
          emotionIcon: 'anger',
          text: '終於執返我塊祖傳磨刀石！嗰班白兔仔居然攞佢嚟磨牙，睇嚟下次我要整塊辣味石頭！',
        },
        {
          speaker: 'blacksmith',
          side: 'right',
          name: '鐵匠阿福',
          emotionIcon: 'sparkle',
          text: '醒你 4 粒祝福強化石，快啲搵機會將把架生敲上 +4 啦！',
        },
      ],
    },
  },

  // 地圖 2：翡翠迷霧森林（Lv.11–20）
  {
    id: 'sq_spore',
    title: '毒菇唔係松茸',
    mapId: 'emerald_forest',
    unlockLv: 11,
    giver: 'lilith',
    kind: 'kill',
    mobType: 'mushroom',
    target: 6,
    itemLabel: '螢光孢子',
    shortGoal: '擊敗毒菇精靈收集螢光孢子 ×6',
    rewardText: '36% 經驗・稀有裝備箱 ×1',
    expPct: 0.36,
    rewards: { gearBox: { rarity: 'rare' } },
    navTarget: { mapId: 'emerald_forest', x: 760, y: 810, mobType: 'mushroom' },
    turninScene: {
      id: 'sq_spore_done',
      chapter: '地域支線',
      title: '毒菇唔係松茸',
      letterbox: false,
      lines: [
        {
          speaker: 'lilith',
          side: 'left',
          name: '莉莉絲（水晶通訊）',
          comm: true,
          emotionIcon: 'sweat',
          text: '好彩你阻止阿福呀……佢頭先仲問我紫點毒菇可唔可以攞嚟煲冬菇雞湯！',
        },
        {
          speaker: 'lilith',
          side: 'left',
          name: '莉莉絲（水晶通訊）',
          comm: true,
          emotionIcon: 'sparkle',
          text: '呢 6 份螢光孢子拎去交畀煉金部做夜燈，換咗隻稀有裝備箱畀你，快啲開啦～',
        },
      ],
    },
  },
  {
    id: 'sq_fang',
    title: '巨狼嘅牙齒',
    mapId: 'emerald_forest',
    unlockLv: 15,
    giver: 'blacksmith',
    kind: 'kill',
    mobType: 'wolf',
    target: 1,
    shortGoal: '擊敗精英「翡翠巨狼」×1',
    rewardText: '42% 經驗・防爆守護卷 ×1',
    expPct: 0.42,
    rewards: { scrolls: 1 },
    navTarget: { mapId: 'emerald_forest', x: 1140, y: 580, mobType: 'wolf' },
    turninScene: {
      id: 'sq_fang_done',
      chapter: '地域支線',
      title: '巨狼嘅牙齒',
      letterbox: false,
      lines: [
        {
          speaker: 'blacksmith',
          side: 'right',
          name: '鐵匠阿福',
          anim: 'bounce',
          emotionIcon: 'sparkle',
          text: '嘩！咁靚嘅翡翠水晶狼牙，硬度直逼聖亞里昂騎士團嘅破甲錐！',
        },
        {
          speaker: 'blacksmith',
          side: 'right',
          name: '鐵匠阿福',
          text: '呢張「防爆守護卷」壓箱底送畀你，衝 +5 以上記得剔住用，唔好手震呀！',
        },
      ],
    },
  },

  // 地圖 3：潮汐珊瑚海灣（Lv.21–30）
  {
    id: 'sq_monocle',
    title: '賽巴斯嘅單片眼鏡',
    mapId: 'coral_bay',
    unlockLv: 21,
    giver: 'sebas',
    kind: 'kill',
    mobType: 'starfish',
    target: 1,
    itemLabel: '備用眼鏡',
    shortGoal: '擊敗泡泡海星精取回備用眼鏡 ×1',
    rewardText: '36% 經驗・稀有飾品箱 ×1',
    expPct: 0.36,
    rewards: { gearBox: { rarity: 'rare', slot: 'accessory' } },
    navTarget: { mapId: 'coral_bay', x: 860, y: 520, mobType: 'starfish' },
    turninScene: {
      id: 'sq_monocle_done',
      chapter: '地域支線',
      title: '賽巴斯嘅單片眼鏡',
      letterbox: false,
      lines: [
        {
          speaker: 'sebas',
          side: 'right',
          name: '賽巴斯（水晶通訊）',
          comm: true,
          anim: 'shake',
          emotionIcon: 'sweat',
          text: '咳咳，容我澄清——呢副單片眼鏡純粹係皇家禮儀裝飾，我本人絕對冇近視！',
        },
        {
          speaker: 'lilith',
          side: 'left',
          name: '莉莉絲（插線）',
          comm: true,
          emotionIcon: 'question',
          text: '咁點解你頭先將隻海星精睇成茶杯蓋呀？總之稀有飾品箱放咗入你背囊啦～',
        },
      ],
    },
  },
  {
    id: 'sq_hotpot',
    title: '海鮮加餸計畫',
    mapId: 'coral_bay',
    unlockLv: 24,
    giver: 'blacksmith',
    kind: 'kill',
    mobType: 'crab',
    target: 2,
    shortGoal: '擊敗精英「珊瑚巨蟹」×2',
    rewardText: '42% 經驗・強化石 ×8',
    expPct: 0.42,
    rewards: { stones: 8 },
    navTarget: { mapId: 'coral_bay', x: 780, y: 440, mobType: 'crab' },
    turninScene: {
      id: 'sq_hotpot_done',
      chapter: '地域支線',
      title: '海鮮加餸計畫',
      letterbox: false,
      lines: [
        {
          speaker: 'blacksmith',
          side: 'right',
          name: '鐵匠阿福',
          anim: 'bounce',
          emotionIcon: 'heart',
          text: '唔該晒！！兩隻鮮甜珊瑚巨蟹腳，今晚天使城廣場開鍋打邊爐，記得返嚟霸位！',
        },
        {
          speaker: 'blacksmith',
          side: 'right',
          name: '鐵匠阿福',
          emotionIcon: 'sparkle',
          text: '呢 8 粒強化石拿去用，夠你打鐵打到手軟！',
        },
      ],
    },
  },

  // 地圖 4：星落水晶峽谷（Lv.31–40）
  {
    id: 'sq_crystal',
    title: '小翼嘅閃閃收藏',
    mapId: 'crystal_canyon',
    unlockLv: 31,
    giver: 'xiaoyi',
    kind: 'kill',
    mobType: 'golem',
    target: 8,
    itemLabel: '星光碎晶',
    shortGoal: '擊敗水晶魔像收集星光碎晶 ×8',
    rewardText: '38% 經驗・寵物經驗丹',
    expPct: 0.38,
    rewards: { petExp: 260 },
    navTarget: { mapId: 'crystal_canyon', x: 960, y: 590, mobType: 'golem' },
    turninScene: {
      id: 'sq_crystal_done',
      chapter: '地域支線',
      title: '小翼嘅閃閃收藏',
      letterbox: false,
      lines: [
        {
          speaker: 'xiaoyi',
          side: 'left',
          name: '小翼',
          anim: 'bounce',
          emotionIcon: 'heart',
          text: '噗扭～噗扭！（小翼開心地抱住發光星光碎晶轉圈，細細對金色小翼閃過一陣暖光！）',
        },
        {
          speaker: 'lilith',
          side: 'left',
          name: '莉莉絲（水晶通訊）',
          comm: true,
          emotionIcon: 'sparkle',
          text: '好似真係大隻咗少少喎！小翼獲得海量寵物經驗，掉寶率同拾取範圍又提升啦～',
        },
      ],
    },
  },
  {
    id: 'sq_scale',
    title: '龍鱗鍛造試作',
    mapId: 'crystal_canyon',
    unlockLv: 35,
    giver: 'blacksmith',
    kind: 'kill',
    mobType: 'wyvern',
    target: 2,
    shortGoal: '擊敗精英「紫晶飛龍」×2',
    rewardText: '44% 經驗・防爆守護卷 ×1',
    expPct: 0.44,
    rewards: { scrolls: 1 },
    navTarget: { mapId: 'crystal_canyon', x: 980, y: 530, mobType: 'wyvern' },
    turninScene: {
      id: 'sq_scale_done',
      chapter: '地域支線',
      title: '龍鱗鍛造試作',
      letterbox: false,
      lines: [
        {
          speaker: 'blacksmith',
          side: 'right',
          name: '鐵匠阿福',
          anim: 'bounce',
          emotionIcon: 'emoBang',
          text: '紫晶龍鱗連我把神鎚敲落去都冒火星，用嚟補強護手簡直無敵！',
        },
        {
          speaker: 'blacksmith',
          side: 'right',
          name: '鐵匠阿福',
          text: '講過唔會孤寒——再送你一張防爆守護卷，準備好隨時挑戰 +7 以上啦！',
        },
      ],
    },
  },

  // 地圖 5：緋紅落日遺跡（Lv.41–50）
  {
    id: 'sq_letter',
    title: '夕陽下的騎士殘信',
    mapId: 'crimson_ruins',
    unlockLv: 41,
    giver: 'sebas',
    kind: 'kill',
    mobType: 'wisp',
    target: 5,
    itemLabel: '騎士殘信',
    shortGoal: '擊敗烈焰幽靈取回騎士殘信 ×5',
    rewardText: '40% 經驗・史詩裝備箱 ×1',
    expPct: 0.40,
    rewards: { gearBox: { rarity: 'epic' } },
    navTarget: { mapId: 'crimson_ruins', x: 870, y: 560, mobType: 'wisp' },
    turninScene: {
      id: 'sq_letter_done',
      chapter: '地域支線',
      title: '夕陽下的騎士殘信',
      letterbox: false,
      lines: [
        {
          speaker: 'sebas',
          side: 'right',
          name: '賽巴斯（水晶通訊）',
          comm: true,
          emotionIcon: 'sweat',
          text: '「致後世嘅守護者：吾等斷罪之翼並非背叛天空，唯以己身為鎖，為聖王爭取千年緩衝。」',
        },
        {
          speaker: 'sebas',
          side: 'right',
          name: '賽巴斯（水晶通訊）',
          comm: true,
          emotionIcon: 'sparkle',
          text: '原來佢哋到最後一刻都惦記住天使城……呢份騎士團遺留嘅史詩裝備箱，請你繼承落去。',
        },
      ],
    },
  },
  {
    id: 'sq_gargoyle',
    title: '石像鬼清掃令',
    mapId: 'crimson_ruins',
    unlockLv: 45,
    giver: 'lilith',
    kind: 'kill',
    mobType: 'gargoyle',
    target: 3,
    shortGoal: '擊敗精英「遺跡石像鬼」×3',
    rewardText: '45% 經驗・強化石 ×15',
    expPct: 0.45,
    rewards: { stones: 15 },
    navTarget: { mapId: 'crimson_ruins', x: 1020, y: 540, mobType: 'gargoyle' },
    turninScene: {
      id: 'sq_gargoyle_done',
      chapter: '地域支線',
      title: '石像鬼清掃令',
      letterbox: false,
      lines: [
        {
          speaker: 'lilith',
          side: 'left',
          name: '莉莉絲（水晶通訊）',
          comm: true,
          anim: 'bounce',
          emotionIcon: 'sparkle',
          text: '太勁啦！連三隻遺跡石像鬼都俾你清晒，偵察隊終於唔使日日企喺雲層邊驚到腳震！',
        },
        {
          speaker: 'lilith',
          side: 'left',
          name: '莉莉絲（水晶通訊）',
          comm: true,
          text: '重酬 15 粒祝福強化石已直接飛入背囊，向終章進發吧！',
        },
      ],
    },
  },

  // 地圖 6：祭風聖光祭壇（Lv.51–60）
  {
    id: 'sq_guardian',
    title: '聖殿的最後一課',
    mapId: 'sky_altar',
    unlockLv: 51,
    giver: 'sebas',
    kind: 'kill',
    mobType: 'guardian',
    target: 10,
    shortGoal: '擊敗墮落聖殿守衛 ×10',
    rewardText: '45% 經驗・防爆守護卷 ×2',
    expPct: 0.45,
    rewards: { scrolls: 2 },
    navTarget: { mapId: 'sky_altar', x: 760, y: 760, mobType: 'guardian' },
    turninScene: {
      id: 'sq_guardian_done',
      chapter: '地域支線',
      title: '聖殿的最後一課',
      letterbox: false,
      lines: [
        {
          speaker: 'sebas',
          side: 'right',
          name: '賽巴斯（水晶通訊）',
          comm: true,
          emotionIcon: 'emoGlasses',
          text: '曾經守護祭壇嘅騎士魂，終於喺你手下得到安息。你已具備迎戰黃金熾天使嘅資格！',
        },
        {
          speaker: 'sebas',
          side: 'right',
          name: '賽巴斯（水晶通訊）',
          comm: true,
          emotionIcon: 'sparkle',
          text: '呢 2 張防爆守護卷請收好，準備就緒就展開最後決戰吧！',
        },
      ],
    },
  },
  {
    id: 'sq_blessing',
    title: '三人的最後祝福',
    mapId: 'angel_city',
    unlockLv: 55,
    giver: 'lilith',
    kind: 'talk_trio',
    npcs: ['lilith', 'sebas', 'blacksmith'],
    target: 3,
    shortGoal: '回天使城搵莉莉絲、賽巴斯、阿福對話 (3 人)',
    rewardText: '45% 經驗・10 分鐘攻+15%',
    expPct: 0.45,
    rewards: { blessingBuffMin: 10 },
    navTarget: { mapId: 'angel_city', x: 525, y: 425, npcId: 'lilith' },
    turninScene: {
      id: 'sq_blessing_done',
      chapter: '地域支線',
      title: '三人的最後祝福',
      letterbox: false,
      lines: [
        {
          speaker: 'narrator',
          name: '旁白',
          fx: 'gold_burst',
          text: '莉莉絲嘅櫻花香囊、賽巴斯嘅誓約紅茶、阿福磨亮嘅刀鋒，化作溫暖嘅金色微光包圍全身！',
        },
        {
          speaker: 'lilith',
          side: 'left',
          name: '聯盟引導女僕 莉莉絲',
          emotionIcon: 'heart',
          text: '三人祝福已啟用！接下來 10 分鐘攻擊力 +15%！全天使城都喺度幫你打氣呀～',
        },
      ],
    },
  },
];

export const SIDE_QUEST_MAP = Object.fromEntries(SIDE_QUESTS.map((q) => [q.id, q]));

export function createDefaultSideQuests() {
  return {
    progress: {},
    completed: {},
    blessingTalked: {},
  };
}

export function createDefaultBoardQuests(dateKey = getTodayKey()) {
  return {
    dateKey,
    completedCount: 0,
    maxDaily: BOARD_MAX_DAILY,
    active: null,
  };
}

export function ensureSideQuestFields(save) {
  if (!save.sideQuests || typeof save.sideQuests !== 'object') {
    save.sideQuests = createDefaultSideQuests();
  }
  if (!save.sideQuests.progress || typeof save.sideQuests.progress !== 'object') {
    save.sideQuests.progress = {};
  }
  if (!save.sideQuests.completed || typeof save.sideQuests.completed !== 'object') {
    save.sideQuests.completed = {};
  }
  if (!save.sideQuests.blessingTalked || typeof save.sideQuests.blessingTalked !== 'object') {
    save.sideQuests.blessingTalked = {};
  }
}

export function calcFullQuestExp(lv, pct = 0.38) {
  return Math.max(40, Math.round(calcExpNeeded(lv) * pct));
}

export function rollBoardQuest(save, excludeKind = '') {
  const lv = Math.max(1, save?.lv || 1);
  const mapId = pickBestMapForLevel(lv);
  const mDef = MAPS[mapId] || MAPS.angel_city;
  const doneCnt = save?.boardQuests?.completedCount || 0;
  const stoneReward = ((doneCnt + 1) % 2 === 0 || doneCnt === BOARD_MAX_DAILY - 1) ? 1 : 0;

  const pool = [
    {
      kind: 'kill_map',
      title: `清剿 ${mDef.shortName} 魔物`,
      shortGoal: `於「${mDef.shortName}」擊敗魔物 ×20`,
      mapId,
      target: 20,
      manualOnly: false,
      expPct: 0.11,
      gold: 130 + lv * 22,
      stones: stoneReward,
    },
    {
      kind: 'perfect_dodge',
      title: '極限身法訓練',
      shortGoal: '手動閃避紅圈觸發「完美閃避」×3',
      mapId: lv <= 10 ? 'angel_city' : mapId,
      mobType: lv <= 10 ? 'rabbit' : null,
      target: 3,
      manualOnly: true,
      expPct: 0.12,
      gold: 150 + lv * 24,
      stones: stoneReward,
    },
    {
      kind: 'manual_elite',
      title: lv <= 10 ? '草原強敵挑戰' : '手動狩獵精英',
      shortGoal: lv <= 10 ? '手動擊敗彩虹白兔 ×2' : '手動擊敗任意精英魔物 ×1',
      mapId: lv <= 10 ? 'angel_city' : mapId,
      mobType: lv <= 10 ? 'rabbit' : null,
      target: lv <= 10 ? 2 : 1,
      manualOnly: true,
      expPct: 0.12,
      gold: 160 + lv * 26,
      stones: stoneReward,
    },
    {
      kind: 'kill_any',
      title: '巡邏委託任務',
      shortGoal: '擊敗任意地圖魔物 ×15',
      mapId,
      target: 15,
      manualOnly: false,
      expPct: 0.10,
      gold: 110 + lv * 20,
      stones: stoneReward,
    },
  ];

  const filtered = excludeKind ? pool.filter((p) => p.kind !== excludeKind) : pool;
  const pick = filtered[Math.floor(Math.random() * filtered.length)] || pool[0];
  return {
    id: `bq_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
    ...pick,
    progress: 0,
  };
}

export function ensureBoardReset(save, now = new Date()) {
  if (!save) return false;
  ensureSideQuestFields(save);
  const today = getTodayKey(now);
  let changed = false;
  if (!save.boardQuests || save.boardQuests.dateKey !== today) {
    save.boardQuests = createDefaultBoardQuests(today);
    changed = true;
  }
  save.boardQuests.maxDaily = BOARD_MAX_DAILY;
  if (!save.boardQuests.active && (save.boardQuests.completedCount || 0) < BOARD_MAX_DAILY) {
    save.boardQuests.active = rollBoardQuest(save);
    changed = true;
  }
  return changed;
}

export function getSideQuestState(save, q) {
  if (!save || !q) return { status: 'locked', progress: 0 };
  ensureSideQuestFields(save);
  if (save.sideQuests.completed[q.id]) {
    return { status: 'done', progress: q.target };
  }
  if ((save.lv || 1) < q.unlockLv) {
    return { status: 'locked', progress: 0 };
  }
  const progress = q.kind === 'talk_trio'
    ? Object.keys(save.sideQuests.blessingTalked || {}).filter((k) => save.sideQuests.blessingTalked[k]).length
    : Math.min(q.target, save.sideQuests.progress[q.id] || 0);
  if (progress >= q.target) {
    return { status: 'ready', progress: q.target };
  }
  return { status: 'active', progress };
}

export function recordSideQuestKill(save, mobType, isAuto, isElite, mapId) {
  if (!save) return [];
  ensureSideQuestFields(save);
  ensureBoardReset(save);
  const newlyReady = [];
  const lv = save.lv || 1;

  for (const q of SIDE_QUESTS) {
    if (q.kind !== 'kill' || save.sideQuests.completed[q.id]) continue;
    if (lv < q.unlockLv) continue;
    if (q.mobType !== mobType) continue;
    const prev = save.sideQuests.progress[q.id] || 0;
    if (prev >= q.target) continue;
    const next = Math.min(q.target, prev + 1);
    save.sideQuests.progress[q.id] = next;
    if (next >= q.target) {
      newlyReady.push(`支線〈${q.title}〉`);
    }
  }

  const bq = save.boardQuests?.active;
  if (bq && bq.progress < bq.target) {
    let hit = false;
    if (bq.kind === 'kill_any') hit = true;
    else if (bq.kind === 'kill_map' && mapId === bq.mapId) hit = true;
    else if (bq.kind === 'manual_elite' && !isAuto) {
      if (bq.mobType) hit = mobType === bq.mobType;
      else hit = Boolean(isElite);
    }
    if (hit) {
      bq.progress = Math.min(bq.target, bq.progress + 1);
      if (bq.progress >= bq.target) {
        newlyReady.push(`委託〈${bq.title}〉`);
      }
    }
  }

  return newlyReady;
}

export function recordBoardPerfectDodge(save) {
  if (!save) return false;
  ensureBoardReset(save);
  const bq = save.boardQuests?.active;
  if (bq && bq.kind === 'perfect_dodge' && bq.progress < bq.target) {
    bq.progress = Math.min(bq.target, bq.progress + 1);
    return bq.progress >= bq.target;
  }
  return false;
}

export function recordBlessingTalk(save, npcId) {
  if (!save) return null;
  ensureSideQuestFields(save);
  const q = SIDE_QUEST_MAP.sq_blessing;
  if (!q || (save.lv || 1) < q.unlockLv || save.sideQuests.completed.sq_blessing) return null;
  if (!q.npcs.includes(npcId)) return null;
  if (save.sideQuests.blessingTalked[npcId]) return null;
  save.sideQuests.blessingTalked[npcId] = true;
  const count = q.npcs.filter((id) => save.sideQuests.blessingTalked[id]).length;
  return {
    newlyTalked: true,
    count,
    scene: BLESSING_SCENES[npcId],
    allThreeDone: count >= q.target,
  };
}

export function getNpcSideQuestMarker(npcId, save) {
  if (!save) return null;
  ensureSideQuestFields(save);
  const lv = save.lv || 1;

  // 可交付支線：天藍色 [?]
  for (const q of SIDE_QUESTS) {
    if (q.giver !== npcId) continue;
    const st = getSideQuestState(save, q);
    if (st.status === 'ready') return { type: 'side_turnin', text: '?' };
  }

  // 三人祝福未對話：天藍色 [!]
  if (lv >= 55 && !save.sideQuests.completed.sq_blessing && !save.sideQuests.blessingTalked[npcId]) {
    if (SIDE_QUEST_MAP.sq_blessing.npcs.includes(npcId)) {
      return { type: 'side_quest', text: '!' };
    }
  }

  // 天使城新解鎖未開始支線：天藍色 [!]
  for (const q of SIDE_QUESTS) {
    if (q.mapId !== 'angel_city' || q.giver !== npcId || q.kind === 'talk_trio') continue;
    const st = getSideQuestState(save, q);
    if (st.status === 'active' && st.progress === 0) {
      return { type: 'side_quest', text: '!' };
    }
  }

  return null;
}

export function hasSideQuestAlert(save) {
  if (!save) return false;
  ensureSideQuestFields(save);
  ensureBoardReset(save);
  for (const q of SIDE_QUESTS) {
    const st = getSideQuestState(save, q);
    if (st.status === 'ready') return true;
    if (q.mapId === 'angel_city' && st.status === 'active' && st.progress === 0 && q.kind === 'kill') return true;
  }
  const bq = save.boardQuests?.active;
  if (bq && bq.progress >= bq.target) return true;
  return false;
}

export function getRecommendedSideQuests(save, currentMapId = 'angel_city') {
  if (!save) return [];
  ensureSideQuestFields(save);
  ensureBoardReset(save);
  const picks = [];

  // 1. 優先顯示可領獎支線
  for (const q of SIDE_QUESTS) {
    const st = getSideQuestState(save, q);
    if (st.status === 'ready') {
      picks.push({ kind: 'side', quest: q, status: 'ready', progress: st.progress, target: q.target });
      if (picks.length >= 2) return picks;
    }
  }

  // 2. 可領獎委託板
  const bq = save.boardQuests?.active;
  if (bq && bq.progress >= bq.target && picks.length < 2) {
    picks.push({ kind: 'board', quest: bq, status: 'ready', progress: bq.progress, target: bq.target });
    if (picks.length >= 2) return picks;
  }

  // 3. 當前地圖進行中支線
  for (const q of SIDE_QUESTS) {
    if (q.mapId !== currentMapId) continue;
    const st = getSideQuestState(save, q);
    if (st.status === 'active') {
      picks.push({ kind: 'side', quest: q, status: 'active', progress: st.progress, target: q.target });
      if (picks.length >= 2) return picks;
    }
  }

  // 4. 其他已解鎖支線
  for (const q of SIDE_QUESTS) {
    const st = getSideQuestState(save, q);
    if (st.status === 'active' && !picks.some((p) => p.quest.id === q.id)) {
      picks.push({ kind: 'side', quest: q, status: 'active', progress: st.progress, target: q.target });
      if (picks.length >= 2) return picks;
    }
  }

  // 5. 委託板
  if (bq && picks.length < 2) {
    picks.push({ kind: 'board', quest: bq, status: bq.progress >= bq.target ? 'ready' : 'active', progress: bq.progress, target: bq.target });
  }

  return picks.slice(0, 2);
}

export function getSideQuestCompletionCount(save) {
  ensureSideQuestFields(save);
  return SIDE_QUESTS.filter((q) => Boolean(save.sideQuests.completed[q.id])).length;
}
