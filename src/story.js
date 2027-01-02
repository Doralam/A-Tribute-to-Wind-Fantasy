/**
 * src/story.js — V2.2《天使風色幻想：天空的最後誓言》
 * 完整 7 段原汁原味港式口語主線劇本、6 張水彩劇情 CG 對應、
 * 劇情相簿重溫清單、NPC 頭頂任務標記 (! / ? / 衝裝) 與單一目標追蹤欄。
 */

import { MAPS } from './assetManifest.js';
import { REQUIRED_SEALS, pickBestMapForLevel } from './progression.js';
import { getNpcSideQuestMarker } from './sideQuests.js';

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
      '得閒去草原執幾包香草茶葉呀～',
      '支線任務俾全額經驗，唔受內掛減半！',
      '每日清晒 5 張委託板，升 lv 快好多㗎！',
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
      '記住跨 5 級打怪會畀等級壓制呀！',
      '試煉塔每日免費掃蕩一次，唔好蝕底～',
      '儲齊 3 枚聖印同 Lv.60 先可以覺醒！',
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
      '換勁裝包你無損繼承 +1～+10 強化！',
      '白兔仔又偷我塊磨刀石，幫我教訓佢！',
      '衝 +5 以上記住剔防爆守護卷，唔好手震！',
    ],
  },
};

export const STORY_SCENES = {
  // 序章〈天空裂縫與命運之子〉
  prologue: {
    id: 'prologue',
    chapter: '序章',
    title: '天空裂縫與命運之子',
    cg: 'cg_prologue_skyfall',
    unlockCg: 'cg_prologue_skyfall',
    kenBurns: 'kenburns-in',
    lines: [
      {
        speaker: 'narrator',
        name: '旁白',
        fx: 'purple_lightning',
        text: '浮空聖都「天使城」嘅雲層突然被紫金雷光撕裂！一道耀眼嘅流星劃破天空，直直墜落喺中央水晶噴水池隔離……',
      },
      {
        speaker: 'lilith',
        side: 'left',
        name: '聯盟引導女僕 莉莉絲',
        anim: 'shake',
        emotionIcon: 'emoBang',
        fx: 'shake',
        text: '喂喂！你冇事嘛！？你剛剛由天上面跌落嚟，仲砸裂咗幾塊白石磚呀！快啲醒醒呀！',
      },
      {
        speaker: 'sebas',
        side: 'right',
        name: '皇家執事長 賽巴斯',
        anim: 'bounce',
        emotionIcon: 'emoGlasses',
        cg: '',
        text: '莉莉絲，慢著……佢身上散發住古老魔力共鳴。呢位正正係傳說中能夠回應「菲利斯多」魔石嘅【命運之子】！',
      },
      {
        speaker: 'sebas',
        side: 'right',
        name: '皇家執事長 賽巴斯',
        text: '遠處「祭風之塔」嘅封印開始暴走，黃金熾天使受侵蝕狂暴。只有穿越 6 大地圖升上 Lv.60、集齊 3 枚「天使聖印」並覺醒為熾天使，先可以拯救天空！',
      },
      {
        speaker: 'lilith',
        side: 'left',
        name: '聯盟引導女僕 莉莉絲',
        emotionIcon: 'question',
        text: '命運之子大人，你願意接受呢個拯救天使城嘅最後誓言嗎？',
        choices: [
          {
            label: '交畀我！邊度有怪即刻去斬！',
            replySpeaker: 'sebas',
            replyName: '皇家執事長 賽巴斯',
            replySide: 'right',
            replyEmotion: 'sparkle',
            reply: '真有幹勁！不過工欲善其事，請先去廣場東邊搵「鐵匠阿福」幫武器開個光，再出城戰鬥會安全好多。',
          },
          {
            label: '救世界有冇人工出先？',
            replySpeaker: 'lilith',
            replyName: '聯盟引導女僕 莉莉絲',
            replySide: 'left',
            replyAnim: 'shake',
            replyEmotion: 'sweat',
            reply: '哎呀……天使聯盟今年赤字緊呀，人工就冇啦，但保證幫你刻名上【英雄碑】，仲送一對超型發光熾天使之翼同覺醒證書！先去搵阿福攞強化石啦～',
          },
        ],
      },
    ],
  },

  // 第一章 1-1：搵阿福
  ch1_afuk: {
    id: 'ch1_afuk',
    chapter: '第一章',
    title: '星光鍛造的吹水大師',
    lines: [
      {
        speaker: 'blacksmith',
        side: 'right',
        name: '鐵匠阿福',
        anim: 'bounce',
        emotionIcon: 'sparkle',
        text: '哈！你就係天跌落嚟嗰位命運之子？想當年聖亞里昂騎士團團長嘅神劍，都係靠我阿福雙手打出嚟㗎！',
      },
      {
        speaker: 'lilith',
        side: 'left',
        name: '聯盟引導女僕 莉莉絲',
        emotionIcon: 'sweat',
        text: '（細聲）呃……我上次偷聽到團長話你只係幫廚房磨菜刀咋喎。',
      },
      {
        speaker: 'blacksmith',
        side: 'right',
        name: '鐵匠阿福',
        anim: 'shake',
        emotionIcon: 'anger',
        text: '咳咳！唔好揭人瘡疤啦！呢 5 粒「祝福強化石」送畀你！+1 至 +4 必成，快啲喺衝裝爐將武器衝上 +3 俾我睇睇你手氣！',
        choices: [
          {
            label: '信你一成，爆咗你要賠錢！',
            replySpeaker: 'blacksmith',
            replyName: '鐵匠阿福',
            replySide: 'right',
            replyAnim: 'bounce',
            reply: '放心啦！+1 到 +4 有我聖光包底 100% 成功！而且日後換更勁武器，我仲免費幫你「無損繼承」強化等級！',
          },
          {
            label: '衝上 +10 係咪即刻可以退休？',
            replySpeaker: 'blacksmith',
            replyName: '鐵匠阿福',
            replySide: 'right',
            replyEmotion: 'sparkle',
            reply: '哈哈，衝上 +10 展開熾天使之翼威爆成個廣場，到時你想做乜都得啦！快啲試下先！',
          },
        ],
      },
    ],
  },

  // 第一章 1-2：衝上 +3 後
  ch1_plus3: {
    id: 'ch1_plus3',
    chapter: '第一章',
    title: '草原異變與石橋',
    lines: [
      {
        speaker: 'blacksmith',
        side: 'right',
        name: '鐵匠阿福',
        anim: 'bounce',
        emotionIcon: 'sparkle',
        text: '嘩，手勢唔錯喎！武器 +3 閃令令啦！',
      },
      {
        speaker: 'blacksmith',
        side: 'right',
        name: '鐵匠阿福',
        text: '城東彩虹草原最近好多史萊姆同花環白兔躁動起來。你由東南石階落去，過埋條小溪石橋幫我執返 6 塊「草原魔力殘片」（順便教訓最少 3 隻彩虹白兔）！',
      },
    ],
  },

  // 第一章尾 → 第二章過渡（6 塊殘片＋3 隻白兔或 Lv.6+）
  ch1_lv10: {
    id: 'ch1_lv10',
    chapter: '第一章',
    title: '翡翠森林傳送陣開啟',
    lines: [
      {
        speaker: 'blacksmith',
        side: 'right',
        name: '鐵匠阿福',
        anim: 'bounce',
        emotionIcon: 'sparkle',
        text: '唔錯喎！6 塊草原魔力殘片全部齊晒，連嗰班咁惡嘅彩虹白兔都俾你搞掂！',
      },
      {
        speaker: 'lilith',
        side: 'left',
        name: '莉莉絲（水晶通訊）',
        comm: true,
        fx: 'white_flash',
        emotionIcon: 'emoBang',
        text: '收到殘片共鳴啦！草原東邊嘅藍色傳送陣已經爆發光柱開啟——通往【翡翠迷霧森林】嘅道路打開咗！',
      },
      {
        speaker: 'lilith',
        side: 'left',
        name: '莉莉絲（水晶通訊）',
        comm: true,
        emotionIcon: 'sparkle',
        text: '森林入面啲毒菇精靈同翡翠巨狼好兇猛，跨 5 級打仲會畀「等級壓制」！記住升夠級先好挑機精英，我哋喺翡翠森林見！',
      },
    ],
  },

  // 第二章 2-1：首入翡翠森林
  ch2_enter: {
    id: 'ch2_enter',
    chapter: '第二章',
    title: '迷霧古樹的低語',
    lines: [
      {
        speaker: 'lilith',
        side: 'left',
        name: '莉莉絲（水晶通訊）',
        comm: true,
        emotionIcon: 'question',
        text: '呢度係翡翠迷霧森林，古樹俾異常魔霧包住咗……咦？我水晶儀表探測到清泉邊有道好純淨嘅微弱聖光，升到 Lv.12 打贏毒菇精靈去睇睇！',
      },
    ],
  },

  // 第二章 2-2：Lv.12 收編小翼
  ch2_pet: {
    id: 'ch2_pet',
    chapter: '第二章',
    title: '迷霧中的小光點',
    cg: 'cg_pet_rescue',
    unlockCg: 'cg_pet_rescue',
    kenBurns: 'kenburns-left',
    lines: [
      {
        speaker: 'xiaoyi',
        side: 'left',
        name: '？？？',
        anim: 'bounce',
        emotionIcon: 'sweat',
        text: '噗、噗扭……！（細細粒純白史萊姆縮喺發光紫菇下面，頭頂金色小翼驚驚青青咁震緊……）',
      },
      {
        speaker: 'sebas',
        side: 'right',
        name: '賽巴斯（水晶通訊）',
        comm: true,
        emotionIcon: 'emoGlasses',
        text: '天呀……呢份純淨無暇嘅金色光輝！我推測佢係黃金熾天使喺被魔石侵蝕前，忍痛剝離出嚟嘅「純淨殘魂」。',
      },
      {
        speaker: 'lilith',
        side: 'left',
        name: '莉莉絲（水晶通訊）',
        comm: true,
        emotionIcon: 'heart',
        text: '好可愛呀！！命運之子快啲帶佢走啦，由今日起佢就係你嘅專屬跟尾拍檔！',
        choices: [
          {
            label: '以後叫你「小翼」跟住我搵食！',
            replySpeaker: 'xiaoyi',
            replyName: '小翼',
            replySide: 'left',
            replyAnim: 'bounce',
            replyEmotion: 'heart',
            reply: '噗扭～！（小翼開心到飛起一圈，化作一道白金微光跳到你腳邊！）',
          },
          {
            label: '食唔食得㗎？定幫我打工執裝先？',
            replySpeaker: 'lilith',
            replyName: '莉莉絲（水晶通訊）',
            replySide: 'left',
            replyAnim: 'shake',
            replyEmotion: 'anger',
            reply: '唔准食天使殘魂呀！！不過佢真係好勤力會幫你擴大拾取範圍，平時喺背囊分解多餘裝備餵佢升級，仲會加掉寶率同爆擊率呀！',
          },
        ],
      },
    ],
  },

  // 第二章 2-3：Lv.20 一轉儀式
  ch2_adv20: {
    id: 'ch2_adv20',
    chapter: '第二章',
    title: '天使城誓約者',
    cg: 'cg_job_advance_1',
    unlockCg: 'cg_job_advance_1',
    kenBurns: 'kenburns-in',
    lines: [
      {
        speaker: 'sebas',
        side: 'right',
        name: '皇家執事長 賽巴斯',
        fx: 'gold_burst',
        emotionIcon: 'sparkle',
        text: '聖光噴泉沖天化為星雨——你成功突破 Lv.20 並擊敗森林精英「翡翠巨狼」。',
      },
      {
        speaker: 'sebas',
        side: 'right',
        name: '皇家執事長 賽巴斯',
        anim: 'bounce',
        text: '我以天使城議會之名，正式冊封你為一轉【天使城誓約者】！腳底旋轉金色魔法陣已開啟，第 3 招全屏奧義亦隨之覺醒。',
      },
      {
        speaker: 'lilith',
        side: 'left',
        name: '聯盟引導女僕 莉莉絲',
        cg: '',
        emotionIcon: 'heart',
        text: '贈送你祝福強化石 ×3、防爆守護卷 ×1 同 3,000 金幣！下一站出發去【潮汐珊瑚海灣】，聽講沙灘埋藏住千年嘅秘密！',
      },
    ],
  },

  // 第三章首入珊瑚海灣
  ch3_enter: {
    id: 'ch3_enter',
    chapter: '第三章',
    title: '沉沒海灣的波濤',
    lines: [
      {
        speaker: 'xiaoyi',
        side: 'left',
        name: '小翼',
        anim: 'bounce',
        emotionIcon: 'question',
        text: '噗扭……（小翼望住碧藍海灣淺灘，頭頂金色小翼微弱閃爍，好似感應到海邊有啲古老嘅記憶。）',
      },
      {
        speaker: 'sebas',
        side: 'right',
        name: '賽巴斯（水晶通訊）',
        comm: true,
        text: '海灣中央有精英「珊瑚巨蟹」守住。留意佢地上嘅水圈預警衝擊，手動閃開仲會觸發「完美閃避」送 4.5 秒雙倍爆擊！',
      },
    ],
  },

  // 第三章石碑回音（擊敗珊瑚巨蟹）
  ch3_tablet: {
    id: 'ch3_tablet',
    chapter: '第三章',
    title: '斷罪之翼的回音',
    lines: [
      {
        speaker: 'narrator',
        name: '古老石碑',
        fx: 'ancient_echo',
        tabletText: '「吾等斷罪之翼，以血與誓言託付聖獸——千年之期將至，魔石終將反噬。若聖都後繼無人，唯願天空崩落前，有人能接過吾等之翼。」',
        text: '沙灘浮起水藍幻影石碑，古老嘅金色文字隨住海風緩緩迴盪……',
      },
      {
        speaker: 'xiaoyi',
        side: 'left',
        name: '小翼',
        anim: 'shake',
        emotionIcon: 'sweat',
        text: '噗……（小翼貼住石碑發出悲傷嘅微光，眼角泛起一粒細細淚珠。）',
      },
      {
        speaker: 'sebas',
        side: 'right',
        name: '賽巴斯（水晶通訊）',
        comm: true,
        text: '「託付聖獸……魔石反噬……」到底千年前發生過咩事？建議先挑戰【祭風試煉塔】磨練實力，再去【星落水晶峽谷】追查真相！',
      },
    ],
  },

  // 第四章真相壁畫（Lv.40 + 擊敗紫晶飛龍）
  ch4_truth: {
    id: 'ch4_truth',
    chapter: '第四章',
    title: '碎裂星辰與真相之刃',
    cg: 'cg_truth_crystal',
    unlockCg: 'cg_truth_crystal',
    kenBurns: 'kenburns-right',
    lines: [
      {
        speaker: 'narrator',
        name: '旁白',
        fx: 'white_flash',
        text: '巨型紫藍水晶壁如鏡面亮起，千年前被塵封嘅真相壁畫緩緩浮現……',
      },
      {
        speaker: 'sebas',
        side: 'right',
        name: '賽巴斯（水晶通訊）',
        comm: true,
        anim: 'shake',
        emotionIcon: 'emoBang',
        text: '原來……黃金熾天使從來都唔係反派！！千年前菲利斯多魔石即將炸毀天使城，係佢張開雙翼浴血、獨力吞下整顆狂暴魔石硬撐咗一千年！',
      },
      {
        speaker: 'xiaoyi',
        side: 'left',
        name: '小翼',
        anim: 'bounce',
        emotionIcon: 'sparkle',
        text: '噗扭！（小翼之所以一直跟住你，就係想搵一位夠強大嘅新熾天使，親手解放自己孤獨咗千年嘅本體、接手守護呢片天空。）',
        choices: [
          {
            label: '等我，我一定會升到最強，親手解放佢！',
            replySpeaker: 'lilith',
            replyName: '莉莉絲（水晶通訊）',
            replySide: 'left',
            replyEmotion: 'heart',
            reply: '（拭淚）命運之子大人……你真係好型呀！而家順勢突破 Lv.40 二轉【高階大職業】，周身星光光環已為你點亮！',
          },
          {
            label: '即係我哋唔係去滅口，係去幫大佬交更？',
            replySpeaker: 'blacksmith',
            replyName: '鐵匠阿福（插線）',
            replySide: 'right',
            replyAnim: 'bounce',
            replyEmotion: 'sparkle',
            reply: '哈哈哈講得好！快啲幫佢交更，順便將武器衝上 +7/+9 準備接任天使城 CEO！二轉星光光環幫你開咗啦！',
          },
        ],
      },
    ],
  },

  // 第五章夕陽送行（擊敗遺跡石像鬼 + 儲齊 3 聖印）
  ch5_sunset: {
    id: 'ch5_sunset',
    chapter: '第五章',
    title: '夕陽下的最後誓言',
    cg: 'cg_sunset_oath',
    unlockCg: 'cg_sunset_oath',
    kenBurns: 'kenburns-out',
    lines: [
      {
        speaker: 'narrator',
        name: '旁白',
        fx: 'gold_burst',
        text: '三枚金色「天使聖印」喺緋紅落日下共鳴合體，織出一道橫跨雲海、直通【祭風聖光祭壇】嘅璀璨光橋。',
      },
      {
        speaker: 'blacksmith',
        side: 'right',
        name: '鐵匠阿福',
        fx: 'shake',
        anim: 'bounce',
        text: '（大大力拍你膊頭）好小子，終於去到最後一關！阿福冇睇錯人，打完返嚟我請你飲成晚麥汁！',
      },
      {
        speaker: 'lilith',
        side: 'left',
        name: '聯盟引導女僕 莉莉絲',
        emotionIcon: 'heart',
        text: '（微笑遞上一瓣櫻花）多謝你一直行到呢度……多謝你冇棄坑。無論前面有幾大風浪，我哋喺天使城等你平安返嚟。',
      },
      {
        speaker: 'sebas',
        side: 'right',
        name: '皇家執事長 賽巴斯',
        emotionIcon: 'emoGlasses',
        text: '祭壇上嘅聖王力量極強，記得隨時可以用【呼叫朋友幫推】邀請戰友入房並肩作戰！願風與聖光常伴左右。',
      },
    ],
  },

  // 終章戰前宣戰（踏入祭壇接近 Boss）
  ch6_boss_intro: {
    id: 'ch6_boss_intro',
    chapter: '終章',
    title: '祭風聖光祭壇的呼喚',
    lines: [
      {
        speaker: 'angel_king',
        side: 'right',
        name: '真．黃金熾天使波利王',
        fx: 'purple_lightning',
        anim: 'shake',
        emotionIcon: 'emoBang',
        text: '吼——！後來者……若汝等真有承接天空重量之覺悟，就用盡全力破開吾之魔障，讓吾安心交出呢雙羽翼吧！！',
      },
    ],
  },

  // 終章結局（擊敗 Lv.60 Boss）
  ch6_awakening: {
    id: 'ch6_awakening',
    chapter: '終章',
    title: '黃金熾天使的覺醒',
    cg: 'cg_seraphim_awakening',
    unlockCg: 'cg_seraphim_awakening',
    kenBurns: 'kenburns-in',
    lines: [
      {
        speaker: 'narrator',
        name: '旁白',
        fx: 'white_flash',
        text: '最後一擊劃破紫黑魔霧，湛藍晴空與溫暖陽光再次灑滿整座浮空祭壇……',
      },
      {
        speaker: 'angel_king',
        side: 'right',
        name: '黃金熾天使',
        fx: 'gold_feather_rain',
        emotionIcon: 'sparkle',
        text: '辛苦了，千年嘅重擔終於可以放下。呢片我深愛嘅天空……同呢隻一直陪住我嘅小傢伙，以後就託付畀你啦。',
      },
      {
        speaker: 'xiaoyi',
        side: 'left',
        name: '小翼（戴上金皇冠）',
        anim: 'bounce',
        emotionIcon: 'heart',
        fx: 'gold_feather_rain',
        text: '噗扭～！噗扭！（漫天金羽匯聚成一對華麗嘅發光熾天使六翼展開喺你背後，戴上迷你金皇冠嘅小翼開心圍住你飛舞！）',
      },
      {
        speaker: 'lilith',
        side: 'left',
        name: '聯盟引導女僕 莉莉絲',
        emotionIcon: 'sparkle',
        text: '恭喜你成為【覺醒熾天使】！你嘅大名已刻上廣場【英雄碑】，收好強化石 ×10、防爆卷 ×3 同 20,000 金幣，快啲打開專屬【覺醒證書】截圖紀念啦！',
      },
    ],
  },
};

// 劇情相簿重溫清單
export const STORY_CHAPTER_LIST = [
  { id: 'prologue', chapter: '序章', title: '天空裂縫與命運之子' },
  { id: 'ch1_afuk', chapter: '第一章', title: '星光鍛造的吹水大師' },
  { id: 'ch2_pet', chapter: '第二章', title: '迷霧中的小光點（收編小翼）' },
  { id: 'ch2_adv20', chapter: '第二章', title: '聖光廣場一轉誓約' },
  { id: 'ch3_tablet', chapter: '第三章', title: '斷罪之翼的古老回音' },
  { id: 'ch4_truth', chapter: '第四章', title: '碎裂星辰與真相之刃' },
  { id: 'ch5_sunset', chapter: '第五章', title: '夕陽下的最後誓言' },
  { id: 'ch6_awakening', chapter: '終章', title: '黃金熾天使的覺醒' },
];

export function getNpcQuestMarker(npcId, save, currentMapId = null) {
  if (!save) return null;
  const done = new Set(save.story?.completedScenes || []);
  // 1. 金色主線標記優先
  if (npcId === 'blacksmith') {
    if (!done.has('ch1_afuk')) return { type: 'quest', text: '!' };
    if ((save.enhance || 0) >= 3 && !done.has('ch1_plus3')) return { type: 'turnin', text: '?' };
  }
  if (npcId === 'sebas') {
    if (save.lv >= 20 && save.story?.killedWolf && !done.has('ch2_adv20')) {
      return { type: 'turnin', text: '!' };
    }
  }
  if (npcId === 'lilith') {
    if (!done.has('prologue')) return { type: 'quest', text: '!' };
  }

  // 2. 天藍色支線標記（涵蓋全部 21 位 NPC）
  const sideMarker = getNpcSideQuestMarker(npcId, save, currentMapId);
  if (sideMarker) return sideMarker;

  // 3. 鐵匠常駐標記
  if (npcId === 'blacksmith') {
    return { type: 'forge', text: '衝裝' };
  }
  return null;
}

/**
 * 頂部第 2 行目標條：清晰顯示「當前主線章節 ＋ 最近小目標」與動態自動尋路文案
 */
export function getGoalStatus(save, currentMapId = 'angel_city') {
  const lv = save?.lv || 1;
  const enh = save?.enhance || 0;
  const seals = save?.angelSeals || 0;
  const st = save?.story || {};
  const done = new Set(st.completedScenes || []);

  if (save?.awakened) {
    const inAltar = currentMapId === 'sky_altar';
    return {
      title: '終章已通關：覺醒熾天使',
      detail: '英雄碑已刻名 • 可挑戰 +10 / 試煉塔',
      targetMapId: inAltar ? 'angel_city' : 'sky_altar',
      targetMobType: inAltar ? null : 'angel_king',
      targetX: inAltar ? 430 : 1024,
      targetY: inAltar ? 565 : 535,
      btnText: inAltar ? '返英雄碑' : '再戰祭壇',
      inTargetMap: false,
      ready: true,
    };
  }

  if (!done.has('ch1_afuk')) {
    return {
      title: '序章：前往廣場搵鐵匠阿福報到',
      detail: '領取強化石 ×5',
      npcId: 'blacksmith',
      targetMapId: 'angel_city',
      targetX: STORY_NPCS.blacksmith.x,
      targetY: STORY_NPCS.blacksmith.y + 62,
      btnText: '尋路阿福',
      ready: true,
    };
  }

  if (enh < 3 && !done.has('ch1_plus3')) {
    return {
      title: `第一章：搵阿福衝至 +3（目前 +${enh}）`,
      detail: '下階段 Lv.5 解鎖技2',
      npcId: 'blacksmith',
      targetMapId: 'angel_city',
      targetX: STORY_NPCS.blacksmith.x,
      targetY: STORY_NPCS.blacksmith.y + 62,
      btnText: '去衝裝',
      ready: true,
    };
  }

  const shards = st.prairieShards || 0;
  const rabbits = st.rabbitKills || 0;
  if ((shards < 6 || (rabbits < 3 && lv < 6)) && !done.has('ch1_lv10')) {
    const inPrairie = currentMapId === 'angel_city';
    return {
      title: `第一章：草原殘片 (${shards}/6) • 白兔 (${Math.min(3, rabbits)}/3)`,
      detail: lv < 5 ? '下階段 Lv.5 解鎖技2' : '完成後開啟翡翠森林傳送陣',
      targetMapId: 'angel_city',
      targetMobType: rabbits < 3 ? 'rabbit' : 'slime',
      targetX: rabbits < 3 ? 1845 : 1555,
      targetY: rabbits < 3 ? 835 : 865,
      btnText: inPrairie ? '自動尋怪' : '去草原',
      inTargetMap: inPrairie,
      ready: false,
    };
  }

  if (lv < 12 || !save?.pet?.unlocked) {
    const inForest = currentMapId === 'emerald_forest';
    return {
      title: '第二章：翡翠森林收編小翼',
      detail: `目前 Lv.${lv} • 聖印 ${seals}/${REQUIRED_SEALS}`,
      targetMapId: 'emerald_forest',
      targetMobType: 'mushroom',
      targetX: 760,
      targetY: 790,
      btnText: inForest ? '自動尋怪' : '去森林',
      inTargetMap: inForest,
      petHook: { lv, targetLv: 12 },
      ready: false,
    };
  }

  if (lv >= 20 && st.killedWolf && !done.has('ch2_adv20')) {
    return {
      title: '第二章：回城搵賽巴斯進行一轉儀式',
      detail: '解鎖旋轉金陣與技3奧義！',
      npcId: 'sebas',
      targetMapId: 'angel_city',
      targetX: STORY_NPCS.sebas.x,
      targetY: STORY_NPCS.sebas.y + 62,
      btnText: '搵賽巴斯',
      ready: true,
    };
  }

  if (lv < 20 || !st.killedWolf) {
    const inForest = currentMapId === 'emerald_forest';
    return {
      title: '第二章：討伐翡翠巨狼並升至 Lv.20',
      detail: `${st.killedWolf ? '已討伐巨狼' : '未討伐巨狼'} • 聖印 ${seals}/${REQUIRED_SEALS}`,
      targetMapId: 'emerald_forest',
      targetMobType: !st.killedWolf && lv >= 15 ? 'wolf' : 'mushroom',
      targetX: !st.killedWolf ? 1140 : 760,
      targetY: !st.killedWolf ? 580 : 790,
      btnText: inForest ? (!st.killedWolf ? '前往精英區' : '自動尋怪') : '去森林',
      inTargetMap: inForest,
      ready: false,
    };
  }

  if (!st.killedCrab || lv < 31) {
    const inBay = currentMapId === 'coral_bay';
    return {
      title: `第三章：珊瑚海灣調查石碑（聖印 ${seals}/${REQUIRED_SEALS}）`,
      detail: st.killedCrab ? '下階段 Lv.31 前往水晶峽谷' : '目標：擊敗精英珊瑚巨蟹',
      targetMapId: 'coral_bay',
      targetMobType: st.killedCrab ? 'starfish' : 'crab',
      targetX: st.killedCrab ? 860 : 780,
      targetY: st.killedCrab ? 520 : 440,
      btnText: inBay ? (st.killedCrab ? '自動尋怪' : '前往精英區') : '去海灣',
      inTargetMap: inBay,
      ready: false,
    };
  }

  if (!st.killedWyvern || lv < 40) {
    const inCanyon = currentMapId === 'crystal_canyon';
    return {
      title: `第四章：水晶峽谷揭開真相（聖印 ${seals}/${REQUIRED_SEALS}）`,
      detail: '目標：Lv.40 ＋ 擊敗紫晶飛龍',
      targetMapId: 'crystal_canyon',
      targetMobType: st.killedWyvern ? 'golem' : 'wyvern',
      targetX: 980,
      targetY: 530,
      btnText: inCanyon ? (st.killedWyvern ? '自動尋怪' : '前往精英區') : '去峽谷',
      inTargetMap: inCanyon,
      ready: false,
    };
  }

  if (!st.killedGargoyle || seals < REQUIRED_SEALS) {
    const inRuins = currentMapId === 'crimson_ruins';
    return {
      title: `第五章：集齊聖印 ${seals}/${REQUIRED_SEALS} 與討伐石像鬼`,
      detail: '每日懸賞全清必送聖印 ×1',
      targetMapId: 'crimson_ruins',
      targetMobType: st.killedGargoyle ? 'wisp' : 'gargoyle',
      targetX: 1020,
      targetY: 540,
      btnText: inRuins ? (st.killedGargoyle ? '自動尋怪' : '前往精英區') : '去遺跡',
      inTargetMap: inRuins,
      ready: false,
    };
  }

  if (lv < 60) {
    const bestMap = pickBestMapForLevel(lv);
    const md = MAPS[bestMap] || MAPS.sky_altar;
    const inBest = currentMapId === bestMap;
    return {
      title: `終章備戰：升至 Lv.60（目前 Lv.${lv}）`,
      detail: `聖印 ${seals}/${REQUIRED_SEALS} 就緒 • 建議 ${md.shortName}`,
      targetMapId: bestMap,
      targetMobType: null,
      targetX: md.mobSpawns?.[0]?.x || md.spawn.x,
      targetY: md.mobSpawns?.[0]?.y || md.spawn.y,
      btnText: inBest ? '自動尋怪' : '去練級',
      inTargetMap: inBest,
      ready: false,
    };
  }

  const inAltar = currentMapId === 'sky_altar';
  return {
    title: '終章決戰：討伐祭風聖光祭壇波利王',
    detail: `Lv.60 • 聖印 ${seals}/${REQUIRED_SEALS} 可呼叫朋友幫推`,
    targetMapId: 'sky_altar',
    targetMobType: 'angel_king',
    targetX: 1024,
    targetY: 535,
    btnText: inAltar ? '前往精英區' : '直衝祭壇',
    inTargetMap: inAltar,
    ready: true,
  };
}
