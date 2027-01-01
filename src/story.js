/**
 * src/story.js
 * 《風色幻想 Online：天使城的誓言》主線劇情與五章任務系統
 *
 * - 重用現有去背素材（char_maid.png / char_butler.png / npc_blacksmith.png）作為廣場 NPC 與 AVG 立繪
 * - 自動存檔至 localStorage（wind_fantasy_story_v1）
 * - 提供任務追蹤欄資料、NPC 頭頂 [!] / [?] 標記、自動尋路目標點與世界王血條動態顯示規則
 */

const STORY_SAVE_KEY = 'wind_fantasy_story_v1';

// 2048×1152 世界座標下的天使城廣場 NPC 與關鍵地標
export const STORY_NPCS = {
  lilith: {
    id: 'lilith',
    name: '莉莉絲',
    title: '聯盟引導女僕',
    spriteKey: 'char_maid',
    x: 525,
    y: 365,
    idleBubbles: [
      '歡迎命運之子降臨天使城～',
      '點左上任務欄可以自動尋路喔♪',
      '櫻花飄落嘅天使城最治癒喇～',
      '祭風之塔最近好似有異動呢…',
    ],
  },
  sebas: {
    id: 'sebas',
    name: '賽巴斯',
    title: '皇家執事長',
    spriteKey: 'char_butler',
    x: 965,
    y: 420,
    idleBubbles: [
      '記得先搵阿福強化武器再出城呀',
      '天使城嘅誓言就交俾你守護了。',
      '右上小標籤可以開房邀朋友一齊推王！',
      '優雅同力量，兩者缺一不可。',
    ],
  },
  blacksmith: {
    id: 'blacksmith',
    name: '鐵匠阿福',
    title: '聖光衝裝大師',
    spriteKey: 'npc_blacksmith',
    x: 1110,
    y: 560,
    idleBubbles: [
      '叮叮噹噹！+10 熾天使之翼等你鍛造！',
      '+1 到 +4 百分百必成，放心敲！',
      '有強化石就嚟搵我幫武器開光啦！',
    ],
  },
};

export const NPC_ORDER = ['lilith', 'sebas', 'blacksmith'];

export const PRAIRIE_AUTO_POS = { x: 1620, y: 690 };
export const BOSS_AUTO_POS = { x: 1745, y: 315 };
export const PLAZA_AUTO_POS = { x: 735, y: 765 };

const DEFAULT_STORY = {
  chapter: 0, // 0:序章, 1:星光鍛造, 2:彩虹草原, 3:天使城誓言, 4:黃金熾天使, 5:終章懸賞
  phase: 'pending', // pending | active | turnin
  slimesKilled: 0,
  hasShard: false,
  titleUnlocked: false,
  bountyKills: 0,
  completedMain: false,
};

function makeLine(speaker, portraitKey, side, text) {
  return { speaker, portraitKey, side, text };
}

export class StoryManager {
  constructor() {
    this.state = { ...DEFAULT_STORY };
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORY_SAVE_KEY);
      if (raw) {
        this.state = { ...DEFAULT_STORY, ...JSON.parse(raw) };
      }
    } catch {
      this.state = { ...DEFAULT_STORY };
    }
    return this.state;
  }

  save() {
    try {
      localStorage.setItem(STORY_SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // ignore storage errors
    }
  }

  reset() {
    this.state = { ...DEFAULT_STORY };
    this.save();
  }

  getUnlockedTitle() {
    return this.state.titleUnlocked ? '天使城誓約者' : '';
  }

  /**
   * 只有行入右側草原／祭壇（x >= 1290）或進入第四章以上主線時才顯示世界王血條
   */
  shouldShowBossBar(playerX) {
    return playerX >= 1290 || this.state.chapter >= 4;
  }

  shouldPlayPrologue() {
    return this.state.chapter === 0 && this.state.phase === 'pending';
  }

  getPrologueDialogue() {
    this.state.phase = 'active';
    this.save();
    return [
      makeLine('聯盟引導女僕・莉莉絲', 'char_maid', 'left', '哇～終於等到你喇！歡迎「命運之子」降臨浮空聖都【天使城】！'),
      makeLine('聯盟引導女僕・莉莉絲', 'char_maid', 'left', '最近古代「祭風之塔」同「菲利斯多」魔石突然失控共鳴，令城東彩虹草原嘅魔物全部變得狂暴起嚟…'),
      makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', '形勢比預期緊迫。出城之前，請先去廣場東邊搵「鐵匠阿福」報到並鍛造武器。'),
      makeLine('聯盟引導女僕・莉莉絲', 'char_maid', 'left', '記住呀！只要輕輕一點左上角【主線任務欄】，就可以自動尋路過去㗎啦～加油呀！'),
    ];
  }

  /**
   * 傳回 NPC 頭頂金色跳動標記：'!'（可接取） / '?'（可回報） / null
   */
  getNpcMarker(npcId, enhance = 0) {
    const { chapter, phase } = this.state;
    if (npcId === 'blacksmith') {
      if (chapter === 0 && phase === 'active') return '!';
      if (chapter === 1 && phase === 'active' && enhance >= 3) return '?';
      return null;
    }
    if (npcId === 'sebas') {
      if (chapter === 2 && phase === 'turnin') return '?';
      if (chapter === 3 && phase === 'active' && enhance >= 5) return '?';
      if (chapter === 5 && phase === 'turnin') return '?';
      return null;
    }
    if (npcId === 'lilith') {
      if (chapter === 0 && phase === 'pending') return '!';
      return null;
    }
    return null;
  }

  /**
   * 傳回左上角精簡主線任務追蹤欄資訊（最多兩行文字，點擊直接觸發自動尋路）
   */
  getTrackerInfo(enhance = 0, isMobile = false) {
    const s = this.state;
    if (s.chapter === 0) {
      return {
        chapterTag: '序章',
        title: '命運之子的覺醒',
        goalText: '搵廣場「鐵匠阿福」報到',
        progressText: '前往對話',
        targetType: 'npc',
        targetNpc: 'blacksmith',
        targetPos: { x: STORY_NPCS.blacksmith.x - 70, y: STORY_NPCS.blacksmith.y + 30 },
        viaArchway: false,
      };
    }
    if (s.chapter === 1) {
      const done = Math.min(3, enhance);
      return {
        chapterTag: '第 1 章',
        title: '星光鍛造的洗禮',
        goalText: done >= 3 ? '武器已達標！返搵鐵匠阿福' : '將武器強化至 +3',
        progressText: `${done}/3`,
        targetType: done >= 3 ? 'npc' : 'forge',
        targetNpc: 'blacksmith',
        targetPos: { x: STORY_NPCS.blacksmith.x - 70, y: STORY_NPCS.blacksmith.y + 30 },
        viaArchway: false,
      };
    }
    if (s.chapter === 2) {
      if (s.phase === 'turnin' || s.hasShard) {
        return {
          chapterTag: '第 2 章',
          title: '彩虹草原的異變',
          goalText: '帶誓言碎片返搵「賽巴斯」',
          progressText: '1/1 碎片',
          targetType: 'npc',
          targetNpc: 'sebas',
          targetPos: { x: STORY_NPCS.sebas.x - 56, y: STORY_NPCS.sebas.y + 42 },
          viaArchway: true,
        };
      }
      return {
        chapterTag: '第 2 章',
        title: '彩虹草原的異變',
        goalText: isMobile ? '到右邊草原擊殺天使史萊姆' : '經天使拱門擊殺天使史萊姆',
        progressText: `${Math.min(5, s.slimesKilled)}/5`,
        targetType: 'prairie',
        targetPos: PRAIRIE_AUTO_POS,
        viaArchway: true,
      };
    }
    if (s.chapter === 3) {
      const done = Math.min(5, enhance);
      if (done >= 5 || s.phase === 'turnin') {
        return {
          chapterTag: '第 3 章',
          title: '天使城的誓言',
          goalText: '已解鎖藍光！返搵「賽巴斯」',
          progressText: '5/5',
          targetType: 'npc',
          targetNpc: 'sebas',
          targetPos: { x: STORY_NPCS.sebas.x - 56, y: STORY_NPCS.sebas.y + 42 },
          viaArchway: false,
        };
      }
      return {
        chapterTag: '第 3 章',
        title: '天使城的誓言',
        goalText: '強化武器至 +5 解鎖藍光',
        progressText: `${done}/5`,
        targetType: 'forge',
        targetNpc: 'blacksmith',
        targetPos: { x: STORY_NPCS.blacksmith.x - 70, y: STORY_NPCS.blacksmith.y + 30 },
        viaArchway: false,
      };
    }
    if (s.chapter === 4) {
      return {
        chapterTag: '第 4 章',
        title: '黃金熾天使的狂想',
        goalText: '討伐祭壇「黃金熾天使波利王」',
        progressText: '世界王',
        targetType: 'boss',
        targetPos: BOSS_AUTO_POS,
        viaArchway: true,
      };
    }
    // Chapter 5: 重複懸賞與 +10 終局衝刺
    const turnIn = s.bountyKills >= 8 || s.phase === 'turnin';
    return {
      chapterTag: '懸賞',
      title: enhance >= 10 ? '熾天使傳說' : '衝刺 +10 天使翼',
      goalText: turnIn ? '懸賞完成！搵「賽巴斯」領獎' : '討伐彩虹草原魔物領強化石',
      progressText: `${Math.min(8, s.bountyKills)}/8`,
      targetType: turnIn ? 'npc' : 'prairie',
      targetNpc: turnIn ? 'sebas' : null,
      targetPos: turnIn ? { x: STORY_NPCS.sebas.x - 56, y: STORY_NPCS.sebas.y + 42 } : PRAIRIE_AUTO_POS,
      viaArchway: true,
    };
  }

  /**
   * 玩家與 NPC 對話互動：回傳 { dialogue, rewards, openForge, broadcast, shake, questChanged }
   */
  handleNpcInteract(npcId, enhance = 0) {
    const s = this.state;

    // 1. 鐵匠阿福
    if (npcId === 'blacksmith') {
      if (s.chapter === 0) {
        s.chapter = 1;
        s.phase = 'active';
        this.save();
        return {
          dialogue: [
            makeLine('鐵匠阿福', 'npc_blacksmith', 'right', '哈哈！又見到充滿熱血嘅命運之子！當年「聖亞里昂騎士團」守衛天使城，靠嘅就係一柄燒到通紅嘅聖光利刃！'),
            makeLine('鐵匠阿福', 'npc_blacksmith', 'right', '拿去！呢【祝福強化石 ×5】同【金幣 500】係我送你嘅見面禮。'),
            makeLine('鐵匠阿福', 'npc_blacksmith', 'right', '快啲試下喺我嘅衝裝爐將武器強化到 +3 啦！+1 到 +4 百分百必成，敲到叮叮噹噹響先夠氣勢！'),
          ],
          rewards: { stones: 5, gold: 500 },
          openForge: enhance < 3,
          questChanged: true,
        };
      }
      if (s.chapter === 1 && enhance >= 3) {
        s.chapter = 2;
        s.phase = 'active';
        s.slimesKilled = 0;
        s.hasShard = false;
        this.save();
        return {
          dialogue: [
            makeLine('鐵匠阿福', 'npc_blacksmith', 'right', '哇哈哈哈！手感一流，呢下星光鍛造夠哂耀眼！獎勵你一大筆實戰經驗！'),
            makeLine('鐵匠阿福', 'npc_blacksmith', 'right', '不過…剛才城東「天使拱門」外嘅彩虹草原傳嚟奇怪嗡鳴，成群天使水滴史萊姆暴走緊！'),
            makeLine('鐵匠阿福', 'npc_blacksmith', 'right', '去幫我清理 5 隻史萊姆，睇吓佢哋身上有冇跌落「破損的誓言碎片」！'),
          ],
          rewards: { minLevel: 3, exp: 420 },
          openForge: false,
          questChanged: true,
        };
      }
      // 一般點擊阿福直接開衝裝爐
      return {
        dialogue: null,
        openForge: true,
        questChanged: false,
      };
    }

    // 2. 皇家執事長賽巴斯
    if (npcId === 'sebas') {
      if (s.chapter === 2 && (s.phase === 'turnin' || s.hasShard)) {
        s.chapter = 3;
        s.phase = 'active';
        s.titleUnlocked = true;
        this.save();
        return {
          dialogue: [
            makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', '（接過發光碎片，眼神一凝）…果然係刻有「斷罪之翼」徽記嘅誓言碎片。'),
            makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', '相傳千年前天使城第一任守護者立下誓言，一旦菲利斯多失衡，便由新世代命運之子重鑄聖輝。'),
            makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', '我代表皇室正式冊封你為【天使城誓約者】，並奉上【防爆守護卷 ×2】。請將武器強化至 +5，喚醒蒼藍靈光！'),
          ],
          rewards: { scrolls: 2, gold: 800, titleUnlocked: '天使城誓約者' },
          questChanged: true,
        };
      }
      if (s.chapter === 3 && (enhance >= 5 || s.phase === 'turnin')) {
        s.chapter = 4;
        s.phase = 'active';
        this.save();
        return {
          dialogue: [
            makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', '嗚…感覺到喇嗎？右邊高地嘅聖光祭壇傳嚟猛烈震動！！'),
            makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', '鎮守草原嘅「黃金熾天使波利王」已被失控魔力侵蝕！你嘅武器已散發蒼藍聖光，係時候迎戰了。'),
            makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', '記住，佢力量非同小可——不妨點右上角開房號叫埋朋友一齊入嚟聯手推王吧！'),
          ],
          rewards: { redPotions: 10, bluePotions: 10 },
          shake: true,
          questChanged: true,
        };
      }
      if (s.chapter === 5 && (s.bountyKills >= 8 || s.phase === 'turnin')) {
        s.bountyKills = 0;
        s.phase = 'active';
        this.save();
        return {
          dialogue: [
            makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', '出色嘅討伐效率，不愧係【天使城誓約者】！呢份補給賞金請收好，朝 +10 熾天使之翼邁進吧！'),
          ],
          rewards: { stones: 4, scrolls: 1, gold: 1200, exp: 350 },
          questChanged: true,
        };
      }
      return {
        dialogue: [
          makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', s.chapter < 2
            ? '願微風與星光引導你。記得先搵阿福強化武器，再穿過天使拱門前往彩虹草原。'
            : s.chapter === 3
              ? '距離喚醒武器蒼藍靈光只差一步！強化至 +5 之後再嚟搵我傾談吧（記得善用防爆守護卷）。'
              : '「黃金熾天使波利王」就喺最右上嘅聖光祭壇。點擊左上任務欄即可自動出發！'),
        ],
        questChanged: false,
      };
    }

    // 3. 聯盟引導女僕莉莉絲
    if (npcId === 'lilith') {
      return {
        dialogue: [
          makeLine('聯盟引導女僕・莉莉絲', 'char_maid', 'left', s.completedMain
            ? '哇～你居然打贏咗黃金熾天使波利王！而家快啲向傳說中會拍翼嘅【+10 熾天使之翼】衝刺啦～'
            : '歡迎返到天使城廣場～左上方個任務欄可以隨時幫你自動尋路，有困難就點我傾偈呀♪'),
        ],
        questChanged: false,
      };
    }
    return { dialogue: null, questChanged: false };
  }

  onEnhanceChanged(newEnhance) {
    const s = this.state;
    if (s.chapter === 1 && newEnhance >= 3) {
      s.chapter = 2;
      s.phase = 'active';
      s.slimesKilled = 0;
      s.hasShard = false;
      this.save();
      return {
        completed: true,
        dialogue: [
          makeLine('鐵匠阿福', 'npc_blacksmith', 'right', '叮叮噹噹！+3 達成！唔錯呀命運之子，呢份豐厚經驗直衝 Lv.3，裝備感覺係咪即刻順手哂？'),
          makeLine('鐵匠阿福', 'npc_blacksmith', 'right', '快啲穿過右上方嘅【天使拱門】去彩虹草原，幫我討伐 5 隻天使水滴史萊姆、搵返「破損的誓言碎片」！'),
        ],
        rewards: { minLevel: 3, exp: 420 },
        questChanged: true,
      };
    }
    if (s.chapter === 3 && newEnhance >= 5) {
      s.phase = 'turnin';
      this.save();
      return {
        completed: true,
        dialogue: [
          makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', '好耀眼嘅蒼藍靈光！快返嚟噴水池右上角搵我，祭壇嗰邊傳嚟咗唔尋常嘅共鳴…'),
        ],
        questChanged: true,
      };
    }
    return { completed: false, questChanged: false };
  }

  onMobKilled(mobType) {
    const s = this.state;
    if (s.chapter === 2 && s.phase === 'active' && mobType === 'slime') {
      s.slimesKilled += 1;
      if (s.slimesKilled >= 5) {
        s.hasShard = true;
        s.phase = 'turnin';
        this.save();
        return {
          questChanged: true,
          gotShard: true,
          systemMsg: '✨ 已集齊 5 隻史萊姆討伐並拾獲【破損的誓言碎片】！點擊任務欄返廣場搵賽巴斯！',
        };
      }
      this.save();
      return { questChanged: true, systemMsg: `📜 主線進度：天使史萊姆 ${s.slimesKilled}/5` };
    }
    if (s.chapter === 5 && s.phase === 'active') {
      s.bountyKills += 1;
      if (s.bountyKills >= 8) {
        s.phase = 'turnin';
        this.save();
        return { questChanged: true, systemMsg: '🎉 懸賞任務完成！返廣場搵「賽巴斯」領取強化石與防爆卷！' };
      }
      this.save();
      return { questChanged: true };
    }
    return { questChanged: false };
  }

  onBossDefeated() {
    const s = this.state;
    if (s.chapter === 4) {
      s.chapter = 5;
      s.phase = 'active';
      s.completedMain = true;
      s.bountyKills = 0;
      this.save();
      return {
        finale: true,
        dialogue: [
          makeLine('聯盟引導女僕・莉莉絲', 'char_maid', 'left', '好耶～～！！金色嘅羽毛雨落哂落嚟，彩虹草原終於恢復平靜喇！'),
          makeLine('皇家執事長・賽巴斯', 'char_butler', 'right', '《天使城的誓言》已由你親手續寫！呢份皇室賞賜【強化石 ×10、防爆卷 ×3、金幣 3000】敬請笑納。'),
          makeLine('鐵匠阿福', 'npc_blacksmith', 'right', '哈哈，終極目標未完㗎！用呢批材料同重複懸賞，向全服最閃嘅【+10 熾天使之翼】進發啦！'),
        ],
        rewards: { stones: 10, scrolls: 3, gold: 3000 },
        broadcast: '【主線終章】恭喜勇士擊敗「黃金熾天使波利王」，成功守護《天使城的誓言》！',
        questChanged: true,
      };
    }
    if (s.chapter === 5 && s.phase === 'active') {
      s.bountyKills = 8;
      s.phase = 'turnin';
      this.save();
      return {
        finale: false,
        questChanged: true,
        systemMsg: '👑 擊敗世界王直接完成懸賞！返廣場搵「賽巴斯」領獎！',
      };
    }
    return { finale: false, questChanged: false };
  }
}
