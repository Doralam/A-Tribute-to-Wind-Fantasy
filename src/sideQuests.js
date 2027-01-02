/**
 * src/sideQuests.js — V3.0
 * 18 個六大地圖一次性地域支線（12 原有＋6 村落聯絡官專屬任務，每件附完整背景故事 lore）
 * ＋ 12 篇分區每日冒險者委託（上限 5/5，按真實日期重置，每單附委託人、背景故事與完成謝詞）
 * 所有支線與委託經驗獎勵均為 100% 全額（不受內掛 0.5x EXP 減半影響）！
 */

import { MAPS } from './assetManifest.js';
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
  // ===== 地圖 1：天使城 & 草原（Lv.1–10） =====
  {
    id: 'sq_ac_patrol',
    title: '拱門外嘅初陣巡邏',
    mapId: 'angel_city',
    unlockLv: 2,
    giver: 'ac_quest',
    client: '公會聯絡官・艾倫',
    lore: '自從祭風之塔響起紫電共鳴，城東拱門外原本溫馴嘅粉藍史萊姆突然成群湧近石橋，搞到運茶葉嘅馬車唔敢過河。艾倫需要新人幫手清理第一批滋事水滴精靈，順便檢驗公會新發布嘅委託紀錄系統。',
    kind: 'kill',
    mobType: 'slime',
    target: 4,
    shortGoal: '擊敗城東草原粉藍史萊姆 ×4',
    rewardText: '36% 經驗・金幣 260・藍水 ×6',
    expPct: 0.36,
    rewards: { gold: 260, bluePotions: 6 },
    navTarget: { mapId: 'angel_city', x: 1555, y: 860, mobType: 'slime' },
    turninScene: {
      id: 'sq_ac_patrol_done',
      chapter: '村落委託',
      title: '拱門外嘅初陣巡邏',
      letterbox: false,
      lines: [
        { speaker: 'npc_quest_ranger', side: 'left', name: '公會聯絡官・艾倫', anim: 'bounce', emotionIcon: 'sparkle', text: '嘩，手腳咁爽利！運貨馬車終於可以安心過石橋返市集啦。' },
        { speaker: 'npc_quest_ranger', side: 'left', name: '公會聯絡官・艾倫', emotionIcon: 'heart', text: '呢份藍水同報酬送畀你！去到新地圖嘅小村落記得搵當地聯絡官接懸賞呀！' },
      ],
    },
  },
  {
    id: 'sq_tea',
    title: '莉莉絲嘅下午茶',
    mapId: 'angel_city',
    unlockLv: 3,
    giver: 'lilith',
    client: '聯盟引導女僕・莉莉絲',
    lore: '天使城聯盟預算緊張，賽巴斯執事長每日唯一嘅心靈慰藉就係三點三嗰杯草原花香紅茶。點知今朝莉莉絲去採收時，發現彩虹白兔居然將成籃香草茶葉包藏咗喺花環入面當飾物！',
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
        { speaker: 'lilith', side: 'left', name: '聯盟引導女僕 莉莉絲', anim: 'bounce', emotionIcon: 'heart', text: '哇～係新鮮嘅草原香草茶葉包！冇諗到啲白兔仔偷收埋咁靚嘅茶葉喺花環入面！' },
        { speaker: 'lilith', side: 'left', name: '聯盟引導女僕 莉莉絲', emotionIcon: 'sparkle', text: '呢 10 支紅水算係跑腿費兼下午茶回禮～飲飽繼續加油呀，命運之子！' },
      ],
    },
  },
  {
    id: 'sq_whetstone',
    title: '阿福失蹤嘅磨刀石',
    mapId: 'angel_city',
    unlockLv: 4,
    giver: 'blacksmith',
    client: '鐵匠阿福',
    lore: '阿福噚晚飲多咗兩杯冰麥汁，瞓醒竟然發現祖傳聖亞里昂磨刀石唔見咗。佢堅持自己絕對冇亂放，直到今朝見到大群彩虹白兔排晒隊用佢塊寶貝石磨門牙……',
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
        { speaker: 'blacksmith', side: 'right', name: '鐵匠阿福', anim: 'shake', emotionIcon: 'anger', text: '終於執返我塊祖傳磨刀石！嗰班白兔仔居然攞佢嚟磨牙，睇嚟下次我要整塊辣味石頭！' },
        { speaker: 'blacksmith', side: 'right', name: '鐵匠阿福', emotionIcon: 'sparkle', text: '醒你 4 粒祝福強化石，快啲搵機會將把架生敲上 +4 啦！' },
      ],
    },
  },

  // ===== 地圖 2：翡翠迷霧森林（Lv.11–20） =====
  {
    id: 'sq_spore',
    title: '毒菇唔係松茸',
    mapId: 'emerald_forest',
    unlockLv: 11,
    giver: 'lilith',
    client: '聯盟引導女僕・莉莉絲',
    lore: '阿福寄信嚟林間哨站，興高采烈咁問莉莉絲「紫色發光菇係咪即係傳說中嘅皇家松茸」。為咗拯救全城人嘅腸胃，莉莉絲拜託你收集樣本交去煉金部驗明正身兼整成夜間路燈。',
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
        { speaker: 'lilith', side: 'left', name: '莉莉絲（水晶通訊）', comm: true, emotionIcon: 'sweat', text: '好彩你阻止阿福呀……佢頭先仲問我紫點毒菇可唔可以攞嚟煲冬菇雞湯！' },
        { speaker: 'lilith', side: 'left', name: '莉莉絲（水晶通訊）', comm: true, emotionIcon: 'sparkle', text: '呢 6 份螢光孢子拎去交畀煉金部做夜燈，換咗隻稀有裝備箱畀你，快啲開啦～' },
      ],
    },
  },
  {
    id: 'sq_ef_mist',
    title: '林徑燈火守衛戰',
    mapId: 'emerald_forest',
    unlockLv: 12,
    giver: 'ef_quest',
    client: '森衛隊長・洛奇',
    lore: '翡翠森林村落每晚都要點起熒光油燈，先唔會被紫霧迷失方向。最近毒菇精靈專登喺樹徑徘徊，仲撞翻咗兩盞引路燈。洛奇希望你幫忙清出一条安全夜路畀採藥師返村。',
    kind: 'kill',
    mobType: 'mushroom',
    target: 5,
    shortGoal: '清理林徑毒菇精靈 ×5',
    rewardText: '36% 經驗・強化石 ×3・寵物糖果 ×1',
    expPct: 0.36,
    rewards: { stones: 3, petTreats: 1 },
    navTarget: { mapId: 'emerald_forest', x: 980, y: 700, mobType: 'mushroom' },
    turninScene: {
      id: 'sq_ef_mist_done',
      chapter: '村落委託',
      title: '林徑燈火守衛戰',
      letterbox: false,
      lines: [
        { speaker: 'npc_quest_ranger', side: 'left', name: '森衛隊長・洛奇', anim: 'bounce', emotionIcon: 'sparkle', text: '唔該晒！啲藥師啱啱報平安話油燈路已經通順晒，成條村終於唔使摸黑食飯。' },
        { speaker: 'npc_quest_ranger', side: 'left', name: '森衛隊長・洛奇', emotionIcon: 'heart', text: '呢粒林間果香糖果留畀小翼加餐，佢一定會好鍾意！' },
      ],
    },
  },
  {
    id: 'sq_fang',
    title: '巨狼嘅牙齒',
    mapId: 'emerald_forest',
    unlockLv: 15,
    giver: 'blacksmith',
    client: '鐵匠阿福',
    lore: '森林深處嘅翡翠巨狼生前係保護古樹嘅靈獸，可惜被狂暴魔石同化成水晶獠牙嘅精英魔物。阿福打算將脫落嘅水晶狼牙打磨成破甲錐，令你之後挑戰海灣巨蟹時多一分勝算。',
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
        { speaker: 'blacksmith', side: 'right', name: '鐵匠阿福', anim: 'bounce', emotionIcon: 'sparkle', text: '嘩！咁靚嘅翡翠水晶狼牙，硬度直逼聖亞里昂騎士團嘅破甲錐！' },
        { speaker: 'blacksmith', side: 'right', name: '鐵匠阿福', text: '呢張「防爆守護卷」壓箱底送畀你，衝 +5 以上記得剔住用，唔好手震呀！' },
      ],
    },
  },

  // ===== 地圖 3：潮汐珊瑚海灣（Lv.21–30） =====
  {
    id: 'sq_monocle',
    title: '賽巴斯嘅單片眼鏡',
    mapId: 'coral_bay',
    unlockLv: 21,
    giver: 'sebas',
    client: '皇家執事長・賽巴斯',
    lore: '賽巴斯上星期隨使節團嚟海灣巡視，喺淺灘鞠躬嘅時候「唔小心」將心愛嘅鍍金單片眼鏡跌入海浪，被一隻戴貝殼皇冠嘅泡泡海星精當成新王冠搶走。佢本人至今堅稱自己視力 2.0！',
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
        { speaker: 'sebas', side: 'right', name: '賽巴斯（水晶通訊）', comm: true, anim: 'shake', emotionIcon: 'sweat', text: '咳咳，容我澄清——呢副單片眼鏡純粹係皇家禮儀裝飾，我本人絕對冇近視！' },
        { speaker: 'lilith', side: 'left', name: '莉莉絲（插線）', comm: true, emotionIcon: 'question', text: '咁點解你頭先將隻海星精睇成茶杯蓋呀？總之稀有飾品箱放咗入你背囊啦～' },
      ],
    },
  },
  {
    id: 'sq_cb_beacon',
    title: '木棧橋嘅貝殼燈標',
    mapId: 'coral_bay',
    unlockLv: 22,
    giver: 'cb_quest',
    client: '老水手・阿海',
    lore: '海灣每逢漲潮起大霧，漁船全靠木棧橋盡頭嗰排珍珠貝殼燈標引航。最近泡泡海星精群成日喺橋底噴泡干擾燈光，老水手阿海擔心今晚艘補給船會擱淺喺珊瑚礁上。',
    kind: 'kill',
    mobType: 'starfish',
    target: 6,
    shortGoal: '驅散木棧橋附近泡泡海星精 ×6',
    rewardText: '38% 經驗・金幣 680・藍水 ×8',
    expPct: 0.38,
    rewards: { gold: 680, bluePotions: 8 },
    navTarget: { mapId: 'coral_bay', x: 1090, y: 440, mobType: 'starfish' },
    turninScene: {
      id: 'sq_cb_beacon_done',
      chapter: '村落委託',
      title: '木棧橋嘅貝殼燈標',
      letterbox: false,
      lines: [
        { speaker: 'npc_quest_ranger', side: 'left', name: '老水手・阿海', anim: 'bounce', emotionIcon: 'sparkle', text: '哈哈！霧散燈明，補給船啱啱吹哨話就快埋岸，呢啲水手份禮你唔好客氣！' },
        { speaker: 'npc_quest_ranger', side: 'left', name: '老水手・阿海', text: '往東面就係星落水晶峽谷，風大浪急，記得喺村口道具商補夠紅藍水！' },
      ],
    },
  },
  {
    id: 'sq_hotpot',
    title: '海鮮加餸計畫',
    mapId: 'coral_bay',
    unlockLv: 24,
    giver: 'blacksmith',
    client: '鐵匠阿福',
    lore: '阿福聽老水手講珊瑚巨蟹雖然成身藍寶石硬殼，但蒸出嚟嘅蟹膏甜到會發光。趁住全天使城啲人忙緊防禦戰，佢秘密策劃咗一場廣場通宵打邊爐激勵大會——唯獨爭兩隻蟹！',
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
        { speaker: 'blacksmith', side: 'right', name: '鐵匠阿福', anim: 'bounce', emotionIcon: 'heart', text: '唔該晒！！兩隻鮮甜珊瑚巨蟹腳，今晚天使城廣場開鍋打邊爐，記得返嚟霸位！' },
        { speaker: 'blacksmith', side: 'right', name: '鐵匠阿福', emotionIcon: 'sparkle', text: '呢 8 粒強化石拿去用，夠你打鐵打到手軟！' },
      ],
    },
  },

  // ===== 地圖 4：星落水晶峽谷（Lv.31–40） =====
  {
    id: 'sq_crystal',
    title: '小翼嘅閃閃收藏',
    mapId: 'crystal_canyon',
    unlockLv: 31,
    giver: 'xiaoyi',
    client: '跟尾精靈・小翼',
    lore: '自從踏入星落峽谷，小翼就望住周圍漂浮嘅紫藍星晶唔願眨眼。原來呢啲碎晶蘊含同黃金熾天使同源嘅微弱聖光，對小翼受損嘅純淨殘魂有治癒效果，雖然佢自己只係覺得「好閃好得意」。',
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
        { speaker: 'xiaoyi', side: 'left', name: '小翼', anim: 'bounce', emotionIcon: 'heart', text: '噗扭～噗扭！（小翼開心地抱住發光星光碎晶轉圈，細細對金色小翼閃過一陣暖光！）' },
        { speaker: 'lilith', side: 'left', name: '莉莉絲（水晶通訊）', comm: true, emotionIcon: 'sparkle', text: '好似真係大隻咗少少喎！小翼獲得海量寵物經驗，掉寶率同拾取範圍又提升啦～' },
      ],
    },
  },
  {
    id: 'sq_cc_vein',
    title: '浮橋礦脈嘅異常震動',
    mapId: 'crystal_canyon',
    unlockLv: 32,
    giver: 'cc_quest',
    client: '礦工長・巴圖',
    lore: '懸崖礦坑嘅星晶係整座浮空城維持升力嘅重要能量源，最近成隊水晶魔像突然發狂捶打浮橋橋墩，嚇到班礦工連午餐飯盒都唔記得拎就跑返營地。巴圖懇請你穩住礦脈附近秩序。',
    kind: 'kill',
    mobType: 'golem',
    target: 6,
    shortGoal: '擊退威脅浮橋嘅水晶魔像 ×6',
    rewardText: '38% 經驗・強化石 ×6・寵物糖果 ×2',
    expPct: 0.38,
    rewards: { stones: 6, petTreats: 2 },
    navTarget: { mapId: 'crystal_canyon', x: 1060, y: 660, mobType: 'golem' },
    turninScene: {
      id: 'sq_cc_vein_done',
      chapter: '村落委託',
      title: '浮橋礦脈嘅異常震動',
      letterbox: false,
      lines: [
        { speaker: 'npc_quest_ranger', side: 'left', name: '礦工長・巴圖', anim: 'bounce', emotionIcon: 'sparkle', text: '呼～浮橋條裂縫終於唔再響！礦工班長托我多謝你救返大家嘅飯碗同飯盒！' },
        { speaker: 'npc_quest_ranger', side: 'left', name: '礦工長・巴圖', text: '呢幾粒強化石同星晶糖果歸你，喺峽谷睇實天空啲紫晶飛龍呀！' },
      ],
    },
  },
  {
    id: 'sq_scale',
    title: '龍鱗鍛造試作',
    mapId: 'crystal_canyon',
    unlockLv: 35,
    giver: 'blacksmith',
    client: '鐵匠阿福',
    lore: '傳聞千年前聖亞里昂騎士長嘅護手就係用紫晶龍鱗鑲邊。阿福睇中咗峽谷盤旋嘅紫晶飛龍，想借你嘅實力採集兩片完整鱗甲，幫你把武器升級到迎戰落日遺跡嘅強度！',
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
        { speaker: 'blacksmith', side: 'right', name: '鐵匠阿福', anim: 'bounce', emotionIcon: 'emoBang', text: '紫晶龍鱗連我把神鎚敲落去都冒火星，用嚟補強護手簡直無敵！' },
        { speaker: 'blacksmith', side: 'right', name: '鐵匠阿福', text: '講過唔會孤寒——再送你一張防爆守護卷，準備好隨時挑戰 +7 以上啦！' },
      ],
    },
  },

  // ===== 地圖 5：緋紅落日遺跡（Lv.41–50） =====
  {
    id: 'sq_letter',
    title: '夕陽下的騎士殘信',
    mapId: 'crimson_ruins',
    unlockLv: 41,
    giver: 'sebas',
    client: '皇家執事長・賽巴斯',
    lore: '緋紅遺跡係千年前「斷罪之翼」騎士團最後守城嘅戰場。漂浮喺夕陽下嘅烈焰幽靈法師，手中仲死死緊握住當時寄唔出城嘅家書與任務紀錄。賽巴斯希望你能帶返五封殘信，還佢哋一個公道。',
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
        { speaker: 'sebas', side: 'right', name: '賽巴斯（水晶通訊）', comm: true, emotionIcon: 'sweat', text: '「致後世嘅守護者：吾等斷罪之翼並非背叛天空，唯以己身為鎖，為聖王爭取千年緩衝。」' },
        { speaker: 'sebas', side: 'right', name: '賽巴斯（水晶通訊）', comm: true, emotionIcon: 'sparkle', text: '原來佢哋到最後一刻都惦記住天使城……呢份騎士團遺留嘅史詩裝備箱，請你繼承落去。' },
      ],
    },
  },
  {
    id: 'sq_cr_watch',
    title: '夕陽石碑嘅拓本護衛',
    mapId: 'crimson_ruins',
    unlockLv: 42,
    giver: 'cr_quest',
    client: '學者・維斯',
    lore: '考古學者維斯專程帶住畫紙嚟遺跡抄錄上古聖印銘文，偏偏一到黃昏，烈焰幽靈就會被墨水同星光吸引圍埋嚟。佢求你先幫佢清走六隻幽靈，令佢安心抄埋最後一行關鍵古文！',
    kind: 'kill',
    mobType: 'wisp',
    target: 6,
    shortGoal: '清理干擾學者嘅烈焰幽靈 ×6',
    rewardText: '40% 經驗・強化石 ×10・金幣 1600',
    expPct: 0.40,
    rewards: { stones: 10, gold: 1600 },
    navTarget: { mapId: 'crimson_ruins', x: 1080, y: 680, mobType: 'wisp' },
    turninScene: {
      id: 'sq_cr_watch_done',
      chapter: '村落委託',
      title: '夕陽石碑嘅拓本護衛',
      letterbox: false,
      lines: [
        { speaker: 'npc_quest_ranger', side: 'left', name: '學者・維斯', anim: 'bounce', emotionIcon: 'sparkle', text: '終於抄完啦！「三枚聖印齊聚之刻，雲橋自落日開向祭風聖殿」——原來真係有得上祭壇！' },
        { speaker: 'npc_quest_ranger', side: 'left', name: '學者・維斯', text: '呢批遺跡出土嘅強化石同報酬送畀你，歷史一定會記住你嘅名！' },
      ],
    },
  },
  {
    id: 'sq_gargoyle',
    title: '石像鬼清掃令',
    mapId: 'crimson_ruins',
    unlockLv: 45,
    giver: 'lilith',
    client: '聯盟引導女僕・莉莉絲',
    lore: '天使城偵察兵每朝企喺雲海哨站都要對住三隻石翼紅眼嘅遺跡石像鬼，緊張到連望遠鏡都震花。聯盟懸賞重金清空威脅，確保之後開啟前往祭壇嘅補給通道萬無一失！',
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
        { speaker: 'lilith', side: 'left', name: '莉莉絲（水晶通訊）', comm: true, anim: 'bounce', emotionIcon: 'sparkle', text: '太勁啦！連三隻遺跡石像鬼都俾你清晒，偵察隊終於唔使日日企喺雲層邊驚到腳震！' },
        { speaker: 'lilith', side: 'left', name: '莉莉絲（水晶通訊）', comm: true, text: '重酬 15 粒祝福強化石已直接飛入背囊，向終章進發吧！' },
      ],
    },
  },

  // ===== 地圖 6：祭風聖光祭壇（Lv.51–60） =====
  {
    id: 'sq_guardian',
    title: '聖殿的最後一課',
    mapId: 'sky_altar',
    unlockLv: 51,
    giver: 'sebas',
    client: '皇家執事長・賽巴斯',
    lore: '祭壇四周巡邏嘅墮落守衛曾經係誓死保衛黃金熾天使嘅禁衛騎士。如今佢哋被失控魔力困喺千年執念入面，唯有以同等嘅劍術同意志正面擊敗，先能令呢群忠魂得到解脫。',
    kind: 'kill',
    mobType: 'guardian',
    target: 10,
    shortGoal: '擊敗墮落聖殿守衛 ×10',
    rewardText: '45% 經驗・防爆守護卷 ×2',
    expPct: 0.45,
    rewards: { scrolls: 2 },
    navTarget: { mapId: 'sky_altar', x: 800, y: 740, mobType: 'guardian' },
    turninScene: {
      id: 'sq_guardian_done',
      chapter: '地域支線',
      title: '聖殿的最後一課',
      letterbox: false,
      lines: [
        { speaker: 'sebas', side: 'right', name: '賽巴斯（水晶通訊）', comm: true, emotionIcon: 'emoGlasses', text: '曾經守護祭壇嘅騎士魂，終於喺你手下得到安息。你已具備迎戰黃金熾天使嘅資格！' },
        { speaker: 'sebas', side: 'right', name: '賽巴斯（水晶通訊）', comm: true, emotionIcon: 'sparkle', text: '呢 2 張防爆守護卷請收好，準備就緒就展開最後決戰吧！' },
      ],
    },
  },
  {
    id: 'sq_sa_oath',
    title: '祭壇前哨嘅最後防線',
    mapId: 'sky_altar',
    unlockLv: 52,
    giver: 'sa_quest',
    client: '熾天使哨長・瑟琳',
    lore: '祭壇西南角嘅前哨營地係人類距離波利王最近嘅補給點。瑟琳睇住紫金雷雲越壓越低，必須喺最後總攻前削弱外圍墮落守衛，否則營地嘅補給帳篷可能連一晚都頂唔住。',
    kind: 'kill',
    mobType: 'guardian',
    target: 6,
    shortGoal: '擊退前哨外圍墮落守衛 ×6',
    rewardText: '42% 經驗・防爆卷 ×1・紅水 ×15',
    expPct: 0.42,
    rewards: { scrolls: 1, redPotions: 15 },
    navTarget: { mapId: 'sky_altar', x: 650, y: 520, mobType: 'guardian' },
    turninScene: {
      id: 'sq_sa_oath_done',
      chapter: '村落委託',
      title: '祭壇前哨嘅最後防線',
      letterbox: false,
      lines: [
        { speaker: 'npc_quest_ranger', side: 'left', name: '熾天使哨長・瑟琳', anim: 'bounce', emotionIcon: 'sparkle', text: '前哨終於穩陣！你嘅劍鋒真係令我諗起古書入面記載嘅初代誓約騎士……' },
        { speaker: 'npc_quest_ranger', side: 'left', name: '熾天使哨長・瑟琳', emotionIcon: 'heart', text: '收下防爆卷同急救紅水，記住唔好單打硬頂——需要嘅話隨時叫齊朋友入房一齊上！' },
      ],
    },
  },
  {
    id: 'sq_blessing',
    title: '三人的最後祝福',
    mapId: 'angel_city',
    unlockLv: 55,
    giver: 'lilith',
    client: '天使城三人組',
    lore: '決戰在即，成座天使城都靜咗落嚟。莉莉絲喺廣場邊縫好櫻花香囊，賽巴斯泡定慶功紅茶，阿福亦最後一次磨亮佢把鐵鎚——就算天空幾高，佢哋都想喺你出發前親口講一聲加油。',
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
        { speaker: 'narrator', name: '旁白', fx: 'gold_burst', text: '莉莉絲嘅櫻花香囊、賽巴斯嘅誓約紅茶、阿福磨亮嘅刀鋒，化作溫暖嘅金色微光包圍全身！' },
        { speaker: 'lilith', side: 'left', name: '聯盟引導女僕 莉莉絲', emotionIcon: 'heart', text: '三人祝福已啟用！接下來 10 分鐘攻擊力 +15%！全天使城都喺度幫你打氣呀～' },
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

/**
 * 12 篇分區每日冒險者委託（每篇附完整委託人、背景故事 lore 與完成謝詞 completionLine）
 */
export function rollBoardQuest(save, excludeKind = '') {
  const lv = Math.max(1, save?.lv || 1);
  const mapId = pickBestMapForLevel(lv);
  const mDef = MAPS[mapId] || MAPS.angel_city;
  const doneCnt = save?.boardQuests?.completedCount || 0;
  const stoneReward = ((doneCnt + 1) % 2 === 0 || doneCnt === BOARD_MAX_DAILY - 1) ? 1 : 0;

  const regionStories = {
    angel_city: [
      {
        kind: 'kill_map',
        title: '草原貨運清障令',
        client: '市集麵包師・阿芳',
        lore: '每朝五點推麵包車經過彩虹草原嘅阿芳，最近成日被粉藍史萊姆攔路搶糖粉。佢話如果今日又遲到，天使城啲衛兵連早餐都冇得食！',
        completionLine: '香噴噴嘅牛角包送畀你！今朝條路暢通無阻，多謝晒冒險者！',
        shortGoal: `於「${mDef.shortName}」擊敗魔物 ×18`,
        mapId,
        target: 18,
        manualOnly: false,
        expPct: 0.11,
        gold: 130 + lv * 22,
        stones: stoneReward,
      },
      {
        kind: 'manual_elite',
        title: '花環白兔大作戰',
        client: '花店少女・小柔',
        lore: '彩虹白兔偷走咗花店預備畀執事長節日佈置嘅粉紅雛菊，仲喺南側草坪跳起挑釁舞。小柔想請你手動教訓佢哋兩下攞返面子！',
        completionLine: '啲雛菊終於保住啦！唔該晒你咁帥氣咁幫我出頭～',
        shortGoal: '手動擊敗彩虹白兔 ×2',
        mapId: 'angel_city',
        mobType: 'rabbit',
        target: 2,
        manualOnly: true,
        expPct: 0.12,
        gold: 160 + lv * 24,
        stones: stoneReward,
      },
    ],
    emerald_forest: [
      {
        kind: 'kill_map',
        title: '藥園夜防緊急單',
        client: '林間草藥師・青葉',
        lore: '迷霧森林嘅月光草只有半夜開花，點知最近大批毒菇精靈會悄悄吸走花露水。青葉想請你趁佢哋唔覺意，清理一批還藥園一個清靜！',
        completionLine: '太好啦，今晚嘅月光草露終於夠整十幾樽急救紅水啦！',
        shortGoal: `於「${mDef.shortName}」擊敗魔物 ×20`,
        mapId,
        target: 20,
        manualOnly: false,
        expPct: 0.11,
        gold: 160 + lv * 24,
        stones: stoneReward,
      },
      {
        kind: 'manual_elite',
        title: '林海狼影追緝令',
        client: '森衛隊長・洛奇',
        lore: '昨夜巡邏隊喺北邊溪畔見到翡翠巨狼嘅發光腳印，離村口營地越嚟越近。公會發出緊急賞金，徵求能正面擊倒精英狼影嘅高手。',
        completionLine: '村口哨塔今晚終於可以熄半盞警報燈，多謝你守護翡翠森林！',
        shortGoal: '手動擊敗任意精英魔物 ×1',
        mapId,
        target: 1,
        manualOnly: true,
        expPct: 0.12,
        gold: 200 + lv * 26,
        stones: stoneReward,
      },
    ],
    coral_bay: [
      {
        kind: 'kill_map',
        title: '沙灘珍珠打撈護衛',
        client: '採珠姑娘・藍藍',
        lore: '今個禮拜係海灣最靚嘅粉紅滿潮日，但成班泡泡海星精成日喺淺灘噴泡泡遮住視線，害藍藍差啲將海蟹當成珍珠執入籃！',
        completionLine: '搵到三粒大珍珠啦！呢份酬勞一定唔會少你㗎～',
        shortGoal: `於「${mDef.shortName}」擊敗魔物 ×20`,
        mapId,
        target: 20,
        manualOnly: false,
        expPct: 0.11,
        gold: 190 + lv * 24,
        stones: stoneReward,
      },
      {
        kind: 'manual_elite',
        title: '藍殼巨蟹警戒任務',
        client: '老水手・阿海',
        lore: '一隻鉗大如盾牌嘅珊瑚巨蟹霸住木棧橋東口唔肯走，搞到郵政小艇成日繞路。阿海希望有勇氣過人嘅旅人出手幫手「請」佢讓路。',
        completionLine: '哈哈，隻蟹終於知難而退！郵差大哥話下次順路幫你帶信返天使城！',
        shortGoal: '手動擊敗任意精英魔物 ×1',
        mapId,
        target: 1,
        manualOnly: true,
        expPct: 0.12,
        gold: 230 + lv * 26,
        stones: stoneReward,
      },
    ],
    crystal_canyon: [
      {
        kind: 'kill_map',
        title: '星晶鐵軌維修支援',
        client: '礦工長・巴圖',
        lore: '運載紫晶礦石嘅滑輪車軌道被水晶魔像甩出嘅石塊壓歪，維修隊唔夠人手兼顧防衛。巴圖請求你替佢哋撐住半個時辰清走魔像！',
        completionLine: '滑輪車啱啱重新開動啦，成班礦工喺度幫你拍手歡呼呀！',
        shortGoal: `於「${mDef.shortName}」擊敗魔物 ×20`,
        mapId,
        target: 20,
        manualOnly: false,
        expPct: 0.11,
        gold: 220 + lv * 25,
        stones: stoneReward,
      },
      {
        kind: 'manual_elite',
        title: '紫晶翼影獵殺單',
        client: '峽谷觀星官・諾亞',
        lore: '觀星台架設好新望遠鏡後，偏偏有隻紫晶飛龍成日喺雲橋上空轉圈反光，影響記錄星象裂縫。諾亞請你出手驅離呢位「反光不速之客」。',
        completionLine: '星空視野終於清晰晒！觀星台將今夜發現嘅新彗星紀念名留畀你！',
        shortGoal: '手動擊敗任意精英魔物 ×1',
        mapId,
        target: 1,
        manualOnly: true,
        expPct: 0.12,
        gold: 260 + lv * 27,
        stones: stoneReward,
      },
    ],
    crimson_ruins: [
      {
        kind: 'kill_map',
        title: '暮光聖火維持計畫',
        client: '學者・維斯',
        lore: '遺跡神殿入口嘅祈願長明燈，被烈焰幽靈法師吸走咗一半火種。維斯擔心再咁落去，通往祭壇嘅古老石階會喺黑夜中完全隱沒。',
        completionLine: '祈願火光又暖又亮，千年前騎士團留低嘅路牌終於照返清楚！',
        shortGoal: `於「${mDef.shortName}」擊敗魔物 ×20`,
        mapId,
        target: 20,
        manualOnly: false,
        expPct: 0.11,
        gold: 250 + lv * 25,
        stones: stoneReward,
      },
      {
        kind: 'manual_elite',
        title: '紅眼石像討伐令',
        client: '前哨隊長・凱斯',
        lore: '夕陽西下時，石像鬼會由斷柱頂飛落嚟偷襲運補車隊。凱斯發出高額懸賞，希望你能手動迎戰一隻遺跡石像鬼精英以震懾群敵。',
        completionLine: '幹得漂亮！車隊成員話你揮招嘅身影仲型過壁畫入面嘅初代騎士！',
        shortGoal: '手動擊敗任意精英魔物 ×1',
        mapId,
        target: 1,
        manualOnly: true,
        expPct: 0.12,
        gold: 290 + lv * 28,
        stones: stoneReward,
      },
    ],
    sky_altar: [
      {
        kind: 'kill_map',
        title: '雲端聖殿掃蕩令',
        client: '熾天使哨長・瑟琳',
        lore: '為咗確保所有趕嚟幫手推王嘅冒險者都能平安抵達祭壇中央，哨長瑟琳需要你清理外圍失控嘅墮落守衛，守住呢條最後嘅光橋。',
        completionLine: '有你頂住外圍，大家總算可以安心集結迎戰黃金熾天使！',
        shortGoal: `於「${mDef.shortName}」擊敗魔物 ×20`,
        mapId,
        target: 20,
        manualOnly: false,
        expPct: 0.11,
        gold: 280 + lv * 26,
        stones: stoneReward,
      },
      {
        kind: 'manual_elite',
        title: '聖光王冠極限試煉',
        client: '皇家執事長・賽巴斯',
        lore: '最終決戰前，賽巴斯希望你透過實戰再度確認自己對紅圈同精英強敵嘅反應速度，呢份係天使城最高級別嘅榮譽試煉懸賞。',
        completionLine: '優雅而果決！你已經完全擁有改寫天使城千年命運嘅實力。',
        shortGoal: '手動擊敗任意精英魔物 ×1',
        mapId,
        target: 1,
        manualOnly: true,
        expPct: 0.12,
        gold: 320 + lv * 28,
        stones: stoneReward,
      },
    ],
  };

  const universalPool = [
    {
      kind: 'perfect_dodge',
      title: '極限身法訓練',
      client: '公會聯絡官・艾倫',
      lore: '好多新手只顧住開內掛企定硬食紅圈，結果去到高級地圖一秒就訓低。艾倫特別開設身法考核，要求你親手閃開三次紅圈撲擊證明自己嘅走位！',
      completionLine: '漂亮嘅微操！記住「完美閃避」送 4.5 秒雙倍爆擊，打精英最爽！',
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
      kind: 'kill_any',
      title: '跨區治安巡邏單',
      client: '天使城冒險公會',
      lore: '菲利斯多魔石共鳴波及六大浮空島嶼，公會每日都要核對各地魔物活躍度。無論你目前身處邊張地圖，只要完成十五次討伐即可申領全額巡邏津貼。',
      completionLine: '巡邏報告已歸檔至天使城總部，感謝你一直守護浮空大陸嘅安寧！',
      shortGoal: '擊敗任意地圖魔物 ×15',
      mapId,
      target: 15,
      manualOnly: false,
      expPct: 0.10,
      gold: 115 + lv * 20,
      stones: stoneReward,
    },
  ];

  const pool = [...(regionStories[mapId] || regionStories.angel_city), ...universalPool];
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

/**
 * 覆蓋全部 21 位 NPC（天使城主線 3 位 ＋ 6 地圖小村落 18 位）嘅頭頂天藍色支線標記
 */
export function getNpcSideQuestMarker(npcId, save, currentMapId = null) {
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

  // 當前地圖（或未指定地圖時天使城）新解鎖未開始嘅支線：天藍色 [!]
  for (const q of SIDE_QUESTS) {
    if (q.giver !== npcId || q.kind === 'talk_trio') continue;
    if (currentMapId && q.mapId !== currentMapId) continue;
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

  for (const q of SIDE_QUESTS) {
    const st = getSideQuestState(save, q);
    if (st.status === 'ready') {
      picks.push({ kind: 'side', quest: q, status: 'ready', progress: st.progress, target: q.target });
      if (picks.length >= 2) return picks;
    }
  }

  const bq = save.boardQuests?.active;
  if (bq && bq.progress >= bq.target && picks.length < 2) {
    picks.push({ kind: 'board', quest: bq, status: 'ready', progress: bq.progress, target: bq.target });
    if (picks.length >= 2) return picks;
  }

  for (const q of SIDE_QUESTS) {
    if (q.mapId !== currentMapId) continue;
    const st = getSideQuestState(save, q);
    if (st.status === 'active') {
      picks.push({ kind: 'side', quest: q, status: 'active', progress: st.progress, target: q.target });
      if (picks.length >= 2) return picks;
    }
  }

  for (const q of SIDE_QUESTS) {
    const st = getSideQuestState(save, q);
    if (st.status === 'active' && !picks.some((p) => p.quest.id === q.id)) {
      picks.push({ kind: 'side', quest: q, status: 'active', progress: st.progress, target: q.target });
      if (picks.length >= 2) return picks;
    }
  }

  if (bq && picks.length < 2) {
    picks.push({ kind: 'board', quest: bq, status: bq.progress >= bq.target ? 'ready' : 'active', progress: bq.progress, target: bq.target });
  }

  return picks.slice(0, 2);
}

export function getSideQuestCompletionCount(save) {
  ensureSideQuestFields(save);
  return SIDE_QUESTS.filter((q) => Boolean(save.sideQuests.completed[q.id])).length;
}
