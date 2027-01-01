/**
 * src/story.js — V2.0
 * 精簡 AVG 劇情與單一明確目標追蹤〈Lv.60 熾天使覺醒試煉〉
 * 原則：只喺 3 個關鍵節點播放 AVG 對話（絕唔喺衝裝慶祝瞬間彈窗打斷！）：
 *   1. 開場目標交代
 *   2. Lv.20 一轉〈天使城誓約者〉（附港式幽默對話選項）
 *   3. Lv.60 覺醒終章（永久展開拍翼熾天使之翼 ＋ 英雄碑 ＋ 覺醒證書）
 */

import { MAPS } from './assetManifest.js';
import { REQUIRED_SEALS, pickBestMapForLevel } from './progression.js';

export const NPC_ORDER = ['lilith', 'sebas', 'blacksmith'];

export const STORY_NPCS = {
  lilith: {
    id: 'lilith',
    name: '莉莉絲',
    role: '聯盟引導女僕',
    spriteKey: 'char_maid',
    x: 525,
    y: 365,
    idleBubbles: [
      '穿越 6 大地圖，向 Lv.60 進發呀！',
      '手動打怪有 100% 經驗，內掛減半得 0.5x 喔～',
      '記得每日清「誓約懸賞」拎天使聖印！',
    ],
  },
  sebas: {
    id: 'sebas',
    name: '賽巴斯',
    role: '皇家執事長',
    spriteKey: 'char_butler',
    x: 965,
    y: 420,
    idleBubbles: [
      '儲齊 3 枚聖印同升上 Lv.60 即可覺醒！',
      '祭風試煉塔每日可以掃蕩一次，唔好蝕呀～',
      '英雄碑就喺左邊，覺醒後記得去刻名！',
    ],
  },
  blacksmith: {
    id: 'blacksmith',
    name: '鐵匠阿福',
    role: '天使城名匠',
    spriteKey: 'npc_blacksmith',
    x: 1110,
    y: 560,
    idleBubbles: [
      '換更強武器會無損繼承 +1~+10 強化！',
      '+1~+4 必成，+7 以上記得帶防爆守護卷！',
      '敲出 +10 熾天使之翼，全城都羨慕你！',
    ],
  },
};

export const STORY_SCENES = {
  opening: {
    id: 'opening',
    lines: [
      {
        speaker: 'lilith',
        name: '聯盟引導女僕 莉莉絲',
        text: '歡迎返到浮空聖都「天使城」！你嘅唯一目標好簡單：穿越 6 大獨立地圖升上 Lv.60、儲齊 3 枚「天使聖印」，最終喺祭風聖光祭壇擊敗真．黃金熾天使波利王！',
      },
      {
        speaker: 'sebas',
        name: '皇家執事長 賽巴斯',
        text: '順帶提一提，手動走位打怪攞 100% 經驗，開【內掛】會減半為 0.5x 經驗但照常掉寶。每日完成「誓約懸賞」必送聖印 ×1 同防爆卷 ×1！',
      },
      {
        speaker: 'blacksmith',
        name: '鐵匠阿福',
        text: '打到更勁嘅紫／金裝儘管換，我阿福幫你「無損繼承」強化等級！而家點上方【自動尋路】就可以直接出城刷怪啦！',
      },
    ],
  },

  advancement_20: {
    id: 'advancement_20',
    lines: [
      {
        speaker: 'sebas',
        name: '皇家執事長 賽巴斯',
        text: '太出色了！你已經成功踏入 Lv.20 門檻，天使城議會正式為你冊封一轉稱號【天使城誓約者】，腳底將會展開淡金聖陣並解鎖第 3 招全屏奧義！',
      },
      {
        speaker: 'lilith',
        name: '聯盟引導女僕 莉莉絲',
        text: '喺正式頒發祝福之前，按傳統要問你一個好認真嘅問題——點解你咁努力衝等？',
        choices: [
          {
            id: 'hero',
            label: '為咗守護天使城！（其實想要免費防爆卷）',
            replySpeaker: 'lilith',
            replyName: '聯盟引導女僕 莉莉絲',
            reply: '哈哈好誠實！就知你哋呢啲命運之子最實際，送你強化石 ×3、防爆守護卷 ×1 同 3,000 金幣，繼續向珊瑚海灣進發！',
          },
          {
            id: 'wings',
            label: '為咗 +10 熾天使之翼喺朋友面前威返次！',
            replySpeaker: 'blacksmith',
            replyName: '鐵匠阿福',
            reply: '講得好！有志氣！呢份祝福強化石 ×3、防爆卷 ×1 同 3,000 金幣收好，遲啲返嚟搵我拍到 +10 威爆成個廣場！',
          },
        ],
      },
    ],
  },

  awakening_60: {
    id: 'awakening_60',
    lines: [
      {
        speaker: 'sebas',
        name: '皇家執事長 賽巴斯',
        text: '奇蹟降臨了！你攜帶住 3 枚天使聖印，親手喺祭風聖光祭壇淨化咗真．黃金熾天使波利王！',
      },
      {
        speaker: 'lilith',
        name: '聯盟引導女僕 莉莉絲',
        text: '睇呀——你背後嘅【熾天使之翼】已經永久覺醒發光！你嘅大名亦已經正式刻上天使城廣場嘅【英雄碑】啦！',
      },
      {
        speaker: 'blacksmith',
        name: '鐵匠阿福',
        text: '恭喜你成為【覺醒熾天使】！收下強化石 ×10、防爆守護卷 ×3 同 20,000 金幣，仲有專屬覺醒證書等你截圖同朋友晒命！',
      },
    ],
  },
};

export function getNpcQuestMarker(npcId, save) {
  if (!save) return null;
  if (npcId === 'blacksmith') {
    return { type: 'forge', text: '衝裝' };
  }
  if (npcId === 'sebas' && save.lv >= 20 && !save.storyFlags?.adv20Done) {
    return { type: 'turnin', text: '!' };
  }
  if (npcId === 'lilith' && save.lv >= 60 && save.angelSeals >= REQUIRED_SEALS && !save.awakened) {
    return { type: 'turnin', text: '!' };
  }
  return null;
}

/**
 * 單一核心目標追蹤狀態（置於頂部第 2 行，任何階段都保留清晰目標與自動尋路掣）
 */
export function getGoalStatus(save, currentMapId = 'angel_city') {
  const lv = save?.lv || 1;
  const seals = save?.angelSeals || 0;
  const awakened = Boolean(save?.awakened);

  if (awakened) {
    return {
      title: '已覺醒熾天使',
      detail: '英雄碑已刻名 • 可挑戰 +10 / 試煉塔',
      targetMapId: currentMapId === 'angel_city' ? 'sky_altar' : 'angel_city',
      targetX: currentMapId === 'angel_city' ? 1024 : 430,
      targetY: currentMapId === 'angel_city' ? 535 : 565,
      btnText: currentMapId === 'angel_city' ? '再戰祭壇' : '返英雄碑',
      ready: true,
    };
  }

  if (lv >= 60 && seals >= REQUIRED_SEALS) {
    return {
      title: '最終試煉就緒！',
      detail: `Lv.60 • 聖印 ${seals}/${REQUIRED_SEALS} 討伐祭壇王`,
      targetMapId: 'sky_altar',
      targetX: 1024,
      targetY: 535,
      btnText: '直衝祭壇',
      ready: true,
    };
  }

  const bestMapId = pickBestMapForLevel(lv);
  const mapDef = MAPS[bestMapId] || MAPS.angel_city;
  const firstSpawn = mapDef.mobSpawns?.[0] || mapDef.spawn;
  return {
    title: `目標 Lv.60 覺醒 • 聖印 ${seals}/${REQUIRED_SEALS}`,
    detail: `建議前往：${mapDef.shortName} (${mapDef.recText})`,
    targetMapId: bestMapId,
    targetX: firstSpawn.x,
    targetY: firstSpawn.y,
    btnText: '自動尋路',
    ready: false,
  };
}
