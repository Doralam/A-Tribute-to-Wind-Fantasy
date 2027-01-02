/**
 * src/villages.js — V3.0
 * 6 大獨立地圖小村落安全區、18 位全新村落 NPC（每圖 1 裝備商 + 1 道具商 + 1 等級對應任務 NPC）、
 * 互動劇情對話、裝備／道具商店貨單。
 */

import { MAPS, MAP_ORDER } from './assetManifest.js';
import { CLASS_COSMETICS, SLOT_META } from './skins.js';

export const VILLAGES = {
  angel_city: {
    id: 'angel_city',
    mapId: 'angel_city',
    name: '天使城・市集角',
    safeType: 'angel_plaza',
    safeZone: { maxX: 1265 },
    featuredSkin: 'sakura_bride',
    stalls: [
      { kind: 'equip', x: 415, y: 705, color: '#e6b85c', label: '裝備攤' },
      { kind: 'item', x: 545, y: 760, color: '#5cc8a2', label: '雜貨舖' },
    ],
    npcs: [
      {
        id: 'ac_equip',
        mapId: 'angel_city',
        role: 'equip_shop',
        badge: '裝備',
        name: '裝備商・米娜',
        spriteKey: 'npc_merchant_equip',
        x: 415,
        y: 735,
        tintFilter: '',
        idleBubbles: [
          '新返貨白羽輕鎧，新手出城必備！',
          '買件勁裝再去阿福度衝 +3 啦～',
          '舊裝唔啱著可以賣返畀我換金幣！',
        ],
        talkScene: {
          id: 'talk_ac_equip',
          chapter: '天使城小市集',
          title: '裝備商・米娜',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_equip', side: 'left', name: '裝備商・米娜', anim: 'bounce', emotionIcon: 'sparkle', text: '哈囉冒險者！我係米娜，專賣適合 Lv.1–10 嘅新手精品武器同輕甲！' },
            {
              speaker: 'npc_merchant_equip', side: 'left', name: '裝備商・米娜', emotionIcon: 'question',
              text: '出城打白兔前記得檢查背囊有冇更好嘅裝呀，買換武器一樣無損繼承強化等級！',
              choices: [
                { label: '即刻睇下有咩好貨！', replySpeaker: 'npc_merchant_equip', replyName: '裝備商・米娜', replySide: 'left', replyEmotion: 'heart', reply: '眼光真好！我幫你擺晒出嚟，逐件慢慢揀～' },
                { label: '有冇得平少少呀？', replySpeaker: 'npc_merchant_equip', replyName: '裝備商・米娜', replySide: 'left', replyEmotion: 'sweat', reply: '哎呀我哋都係薄利多銷㗎～不過舊裝回收價我一定畀足你！' },
              ],
            },
          ],
        },
      },
      {
        id: 'ac_item',
        mapId: 'angel_city',
        role: 'item_shop',
        badge: '道具',
        name: '雜貨娘・波比',
        spriteKey: 'npc_merchant_item',
        x: 545,
        y: 790,
        tintFilter: '',
        idleBubbles: [
          '紅水藍水齊晒，仲有櫻花換裝皮膚！',
          '買多十支紅水掛機穩陣好多㗎！',
          '想幫小翼加餐？我哋有寵物糖果賣！',
        ],
        talkScene: {
          id: 'talk_ac_item',
          chapter: '天使城小市集',
          title: '雜貨娘・波比',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_item', side: 'left', name: '雜貨娘・波比', anim: 'bounce', emotionIcon: 'heart', text: '歡迎光臨波比雜貨籃！紅藥水、藍藥水、強化石同最新「櫻吹雪花嫁」換裝皮膚都有得睇！' },
            {
              speaker: 'npc_merchant_item', side: 'left', name: '雜貨娘・波比', emotionIcon: 'sparkle',
              text: '我啲藥水係用天使城清晨泉水調配嘅，飲落仲有淡淡水蜜桃味㗎～',
              choices: [
                { label: '聽落幾好飲，開舖睇下！', replySpeaker: 'npc_merchant_item', replyName: '雜貨娘・波比', replySide: 'left', replyEmotion: 'music', reply: '好呀！需要紅水藍水定皮膚隨時撳我啦～' },
                { label: '唔好將草藥同果汁撈亂呀！', replySpeaker: 'npc_merchant_item', replyName: '雜貨娘・波比', replySide: 'left', replyAnim: 'shake', replyEmotion: 'sweat', reply: '先、先唔會啦……上次賽巴斯飲到成個面紅咗只係意外！' },
              ],
            },
          ],
        },
      },
      {
        id: 'ac_quest',
        mapId: 'angel_city',
        role: 'quest_npc',
        badge: '委託',
        name: '公會聯絡官・艾倫',
        spriteKey: 'npc_quest_ranger',
        x: 1035,
        y: 735,
        tintFilter: '',
        idleBubbles: [
          '每日委託板有完整背景故事同全額經驗！',
          '新人先嚟接巡邏任務熱下身啦！',
          '幫居民解憂一樣有強化石收㗎！',
        ],
        talkScene: {
          id: 'talk_ac_quest',
          chapter: '冒險者公會',
          title: '公會聯絡官・艾倫',
          letterbox: false,
          lines: [
            { speaker: 'npc_quest_ranger', side: 'right', name: '公會聯絡官・艾倫', anim: 'bounce', emotionIcon: 'sparkle', text: '哈！我係天使城冒險公會嘅艾倫。每一份委託背後其實都有一段街坊故事！' },
            {
              speaker: 'npc_quest_ranger', side: 'right', name: '公會聯絡官・艾倫', emotionIcon: 'question',
              text: '唔好睇小 Lv.2 草原史萊姆，佢哋最近偷晒農夫嘅露水壺。有興趣睇下今日嘅委託板同地域支線？',
              choices: [
                { label: '打開委託板睇下有咩單！', replySpeaker: 'npc_quest_ranger', replyName: '公會聯絡官・艾倫', replySide: 'right', replyEmotion: 'sparkle', reply: '全部委託都係 100% 全額經驗，唔會受內掛減半影響㗎！' },
                { label: '你頂綠帽條羽毛幾靚喎', replySpeaker: 'npc_quest_ranger', replyName: '公會聯絡官・艾倫', replySide: 'right', replyAnim: 'bounce', replyEmotion: 'heart', reply: '識貨！呢條係天使城風鳥跌落嚟嘅幸運羽，戴住唔會迷路㗎。' },
              ],
            },
          ],
        },
      },
    ],
  },

  emerald_forest: {
    id: 'emerald_forest',
    mapId: 'emerald_forest',
    name: '翡翠營地小村',
    safeType: 'circle',
    safeZone: { cx: 315, cy: 695, r: 215 },
    featuredSkin: 'emerald_elf',
    stalls: [
      { kind: 'equip', x: 250, y: 600, color: '#58b878', label: '林間裝舖' },
      { kind: 'item', x: 405, y: 625, color: '#e6b85c', label: '草藥攤' },
    ],
    npcs: [
      {
        id: 'ef_equip',
        mapId: 'emerald_forest',
        role: 'equip_shop',
        badge: '裝備',
        name: '林匠・菲雅',
        spriteKey: 'npc_merchant_equip',
        x: 255,
        y: 635,
        tintFilter: 'hue-rotate(84deg) saturate(1.08)',
        idleBubbles: [
          'Lv.11–20 精靈木紋武防，森林必備！',
          '對付翡翠巨狼記住換返件高防甲！',
          '喺營地企定會自動回血回魔㗎～',
        ],
        talkScene: {
          id: 'talk_ef_equip',
          chapter: '翡翠營地小村',
          title: '林匠・菲雅',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_equip', side: 'left', name: '林匠・菲雅', emotionIcon: 'sparkle', text: '歡迎嚟到翡翠營地小村！呢度有結界護住，魔物絕對入唔到嚟，放心抖一抖。' },
            { speaker: 'npc_merchant_equip', side: 'left', name: '林匠・菲雅', text: '森林深處嘅翡翠巨狼防禦好硬，換番一套 Lv.11–20 裝備再去挑機啦！' },
          ],
        },
      },
      {
        id: 'ef_item',
        mapId: 'emerald_forest',
        role: 'item_shop',
        badge: '道具',
        name: '草藥師・小露',
        spriteKey: 'npc_merchant_item',
        x: 405,
        y: 660,
        tintFilter: 'hue-rotate(28deg) saturate(1.1)',
        idleBubbles: [
          '林間鮮採草藥紅水，仲有精靈皮膚！',
          '開始有防爆守護卷可以補給喇！',
          '唔好喺霧入面唔記得帶藍水呀～',
        ],
        talkScene: {
          id: 'talk_ef_item',
          chapter: '翡翠營地小村',
          title: '草藥師・小露',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_item', side: 'left', name: '草藥師・小露', anim: 'bounce', emotionIcon: 'heart', text: '呢度嘅霧氣潮濕，記得帶多幾支紅水藍水！我仲有「翡翠森精靈」皮膚同防爆卷賣呀！' },
          ],
        },
      },
      {
        id: 'ef_quest',
        mapId: 'emerald_forest',
        role: 'quest_npc',
        badge: '委託',
        name: '森衛隊長・洛奇',
        spriteKey: 'npc_quest_ranger',
        x: 345,
        y: 780,
        tintFilter: 'hue-rotate(-10deg) saturate(1.15)',
        idleBubbles: [
          '迷霧越嚟越濃，幫手清理毒菇精靈！',
          '小心唔好畀紫孢子噴到打噴嚏！',
          '升夠 Lv.12 記住去清泉邊救小翼！',
        ],
        talkScene: {
          id: 'talk_ef_quest',
          chapter: '翡翠營地小村',
          title: '森衛隊長・洛奇',
          letterbox: false,
          lines: [
            { speaker: 'npc_quest_ranger', side: 'right', name: '森衛隊長・洛奇', emotionIcon: 'emoBang', text: '我哋嘅商隊俾毒菇精靈困住咗條林道，啲紫孢子搞到成村人連續打咗三日噴嚏！' },
            { speaker: 'npc_quest_ranger', side: 'right', name: '森衛隊長・洛奇', text: '幫手清理 5 隻毒菇精靈，我以森林巡守隊嘅名義送你全額經驗同補強材料！' },
          ],
        },
      },
    ],
  },

  coral_bay: {
    id: 'coral_bay',
    mapId: 'coral_bay',
    name: '珊瑚港小漁村',
    safeType: 'circle',
    safeZone: { cx: 345, cy: 485, r: 195 },
    featuredSkin: 'coral_summer',
    stalls: [
      { kind: 'equip', x: 255, y: 405, color: '#3eb2e6', label: '海灣裝舖' },
      { kind: 'item', x: 430, y: 415, color: '#f29e6d', label: '漁村雜貨' },
    ],
    npcs: [
      {
        id: 'cb_equip',
        mapId: 'coral_bay',
        role: 'equip_shop',
        badge: '裝備',
        name: '船匠・瑪麗',
        spriteKey: 'npc_merchant_equip',
        x: 260,
        y: 440,
        tintFilter: 'hue-rotate(168deg) saturate(1.12)',
        idleBubbles: [
          '珊瑚貝殼鑲邊裝備，防水又醒神！',
          '海蟹鉗夾人好痛，快啲換套 Lv.25 甲！',
          '唔要嘅舊裝可以喺度放售換錢～',
        ],
        talkScene: {
          id: 'talk_cb_equip',
          chapter: '珊瑚港小漁村',
          title: '船匠・瑪麗',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_equip', side: 'left', name: '船匠・瑪麗', anim: 'bounce', emotionIcon: 'sparkle', text: '海風吹得舒服呢！呢批 Lv.21–30 碧浪裝備用咗貝殼釉打磨，頂得住珊瑚巨蟹一夾㗎！' },
          ],
        },
      },
      {
        id: 'cb_item',
        mapId: 'coral_bay',
        role: 'item_shop',
        badge: '道具',
        name: '貝殼娘・可可',
        spriteKey: 'npc_merchant_item',
        x: 425,
        y: 448,
        tintFilter: 'hue-rotate(162deg) saturate(1.18)',
        idleBubbles: [
          '今日特供「珊瑚海風裝」換裝皮膚！',
          '藥水補給好再落淺灘追泡泡海星！',
          '海邊風大，小心整濕啲強化石～',
        ],
        talkScene: {
          id: 'talk_cb_item',
          chapter: '珊瑚港小漁村',
          title: '貝殼娘・可可',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_item', side: 'left', name: '貝殼娘・可可', emotionIcon: 'heart', text: '歡迎嚟到珊瑚港小漁村！換套清爽嘅「珊瑚海風裝」喺沙灘打卡最啱數！' },
          ],
        },
      },
      {
        id: 'cb_quest',
        mapId: 'coral_bay',
        role: 'quest_npc',
        badge: '委託',
        name: '老水手・阿海',
        spriteKey: 'npc_quest_ranger',
        x: 345,
        y: 575,
        tintFilter: 'hue-rotate(155deg) saturate(1.05)',
        idleBubbles: [
          '海灣燈塔唔夠光，要搵海星微光！',
          '睇到地下藍水圈就快啲拉開手指閃！',
          '漁村夜晚靠盞燈塔照住返航㗎。',
        ],
        talkScene: {
          id: 'talk_cb_quest',
          chapter: '珊瑚港小漁村',
          title: '老水手・阿海',
          letterbox: false,
          lines: [
            { speaker: 'npc_quest_ranger', side: 'right', name: '老水手・阿海', emotionIcon: 'sweat', text: '前晚大潮沖走咗燈塔嘅發光石，搞到啲小漁船夜晚返唔到港！' },
            { speaker: 'npc_quest_ranger', side: 'right', name: '老水手・阿海', text: '幫老伯伯收拾 6 隻泡泡海星精借啲微光粉，漁村全體一定感激你！' },
          ],
        },
      },
    ],
  },

  crystal_canyon: {
    id: 'crystal_canyon',
    mapId: 'crystal_canyon',
    name: '星落礦工前哨村',
    safeType: 'circle',
    safeZone: { cx: 485, cy: 790, r: 190 },
    featuredSkin: 'starlight_witch',
    stalls: [
      { kind: 'equip', x: 395, y: 715, color: '#9970f5', label: '晶石武防' },
      { kind: 'item', x: 565, y: 725, color: '#5cb8ff', label: '星礦補給' },
    ],
    npcs: [
      {
        id: 'cc_equip',
        mapId: 'crystal_canyon',
        role: 'equip_shop',
        badge: '裝備',
        name: '晶匠・希爾',
        spriteKey: 'npc_merchant_equip',
        x: 400,
        y: 750,
        tintFilter: 'hue-rotate(235deg) saturate(1.15)',
        idleBubbles: [
          '星晶鍛造武器，打魔像勁順手！',
          'Lv.31–40 高階裝備呢度有得直接買！',
          '唔好喺懸崖邊睇太耐星星呀～',
        ],
        talkScene: {
          id: 'talk_cc_equip',
          chapter: '星落礦工前哨村',
          title: '晶匠・希爾',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_equip', side: 'left', name: '晶匠・希爾', emotionIcon: 'sparkle', text: '峽谷嘅紫藍水晶蘊含星辰魔力！呢批 Lv.31–40 裝備專為突破紫晶飛龍設計！' },
          ],
        },
      },
      {
        id: 'cc_item',
        mapId: 'crystal_canyon',
        role: 'item_shop',
        badge: '道具',
        name: '礦村姐・星奈',
        spriteKey: 'npc_merchant_item',
        x: 565,
        y: 760,
        tintFilter: 'hue-rotate(242deg) saturate(1.18)',
        idleBubbles: [
          '夢幻「星辰夜幕裝」今日限量上架！',
          '礦坑補給品齊備：紅藍水＋強化石！',
          '記住幫小翼買多粒糖果補充體力～',
        ],
        talkScene: {
          id: 'talk_cc_item',
          chapter: '星落礦工前哨村',
          title: '礦村姐・星奈',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_item', side: 'left', name: '礦村姐・星奈', anim: 'bounce', emotionIcon: 'heart', text: '峽谷夜晚凍冰冰，飲返支熱藥水定買套「星辰夜幕裝」保暖兼發光都一流呀！' },
          ],
        },
      },
      {
        id: 'cc_quest',
        mapId: 'crystal_canyon',
        role: 'quest_npc',
        badge: '委託',
        name: '礦工長・巴圖',
        spriteKey: 'npc_quest_ranger',
        x: 485,
        y: 865,
        tintFilter: 'hue-rotate(225deg) saturate(1.12)',
        idleBubbles: [
          '啲水晶魔像半夜震到我哋瞓唔著！',
          '幫手鎮壓 6 隻水晶魔像保住礦道！',
          '壁畫入面好似藏住千年秘密……',
        ],
        talkScene: {
          id: 'talk_cc_quest',
          chapter: '星落礦工前哨村',
          title: '礦工長・巴圖',
          letterbox: false,
          lines: [
            { speaker: 'npc_quest_ranger', side: 'right', name: '礦工長・巴圖', anim: 'shake', emotionIcon: 'anger', text: '唔好提喇！啲水晶魔像唔知點解集體共鳴，震到我哋啲茶杯晚晚跳舞，條懸崖石橋都差啲裂開！' },
            { speaker: 'npc_quest_ranger', side: 'right', name: '礦工長・巴圖', text: '拜託幫手擊敗 6 隻水晶魔像穩定礦脈，報酬保證令你滿意！' },
          ],
        },
      },
    ],
  },

  crimson_ruins: {
    id: 'crimson_ruins',
    mapId: 'crimson_ruins',
    name: '落日調查團營村',
    safeType: 'circle',
    safeZone: { cx: 350, cy: 845, r: 195 },
    featuredSkin: 'crimson_noble',
    stalls: [
      { kind: 'equip', x: 265, y: 765, color: '#e0635e', label: '遺跡裝舖' },
      { kind: 'item', x: 430, y: 775, color: '#f2a84b', label: '遠征補給' },
    ],
    npcs: [
      {
        id: 'cr_equip',
        mapId: 'crimson_ruins',
        role: 'equip_shop',
        badge: '裝備',
        name: '考古商・紅蓮',
        spriteKey: 'npc_merchant_equip',
        x: 270,
        y: 800,
        tintFilter: 'hue-rotate(336deg) saturate(1.25)',
        idleBubbles: [
          '出土聖亞里昂遺物級 Lv.41–50 裝備！',
          '去挑機石像鬼記得換史詩裝！',
          '呢度夕陽靚到似油畫咁呢。',
        ],
        talkScene: {
          id: 'talk_cr_equip',
          chapter: '落日調查團營村',
          title: '考古商・紅蓮',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_equip', side: 'left', name: '考古商・紅蓮', emotionIcon: 'sparkle', text: '呢批裝備係我哋喺夕陽神殿發掘修復嘅 Lv.41–50 精品，比外面啲凡品勁一截！' },
          ],
        },
      },
      {
        id: 'cr_item',
        mapId: 'crimson_ruins',
        role: 'item_shop',
        badge: '道具',
        name: '補給員・茜',
        spriteKey: 'npc_merchant_item',
        x: 428,
        y: 810,
        tintFilter: 'hue-rotate(322deg) saturate(1.22)',
        idleBubbles: [
          '「緋紅貴族裝」氣場爆燈，必試！',
          '高階副本記得補滿紅水藍水！',
          '衝裝防爆卷隨時可以喺度入貨。',
        ],
        talkScene: {
          id: 'talk_cr_item',
          chapter: '落日調查團營村',
          title: '補給員・茜',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_item', side: 'left', name: '補給員・茜', anim: 'bounce', emotionIcon: 'heart', text: '遺跡高空風沙大，飲支補給水再換上「緋紅貴族裝」，連石像鬼都會被你鎮住呀！' },
          ],
        },
      },
      {
        id: 'cr_quest',
        mapId: 'crimson_ruins',
        role: 'quest_npc',
        badge: '委託',
        name: '學者・維斯',
        spriteKey: 'npc_quest_ranger',
        x: 350,
        y: 920,
        tintFilter: 'hue-rotate(328deg) saturate(1.18)',
        idleBubbles: [
          '尋找斷罪之翼遺落嘅刻字懷錶…',
          '烈焰幽靈其實只係執著往事嘅魂魄。',
          '快集齊 3 枚聖印就可以上祭壇喇！',
        ],
        talkScene: {
          id: 'talk_cr_quest',
          chapter: '落日調查團營村',
          title: '學者・維斯',
          letterbox: false,
          lines: [
            { speaker: 'npc_quest_ranger', side: 'right', name: '學者・維斯', emotionIcon: 'emoGlasses', text: '我喺石柱下搵到一張泛黃紙條，話有位年輕騎士臨終前將刻住愛人名字嘅懷錶交託畀同伴。' },
            { speaker: 'npc_quest_ranger', side: 'right', name: '學者・維斯', text: '幫手度化 6 隻烈焰幽靈、令懷錶平安返歸調查團啦。' },
          ],
        },
      },
    ],
  },

  sky_altar: {
    id: 'sky_altar',
    mapId: 'sky_altar',
    name: '雲端聖光前哨村',
    safeType: 'circle',
    safeZone: { cx: 475, cy: 825, r: 185 },
    featuredSkin: 'seraphim_white',
    stalls: [
      { kind: 'equip', x: 390, y: 760, color: '#e6be58', label: '聖殿裝庫' },
      { kind: 'item', x: 550, y: 765, color: '#78ccf5', label: '聖光補給' },
    ],
    npcs: [
      {
        id: 'sa_equip',
        mapId: 'sky_altar',
        role: 'equip_shop',
        badge: '裝備',
        name: '聖庫官・安潔',
        spriteKey: 'npc_merchant_equip',
        x: 395,
        y: 795,
        tintFilter: 'saturate(0.45) brightness(1.14)',
        idleBubbles: [
          '終戰頂級 Lv.51–60 裝備現正開放！',
          '呢度係雲端最後安全營，放心整備！',
          '準備好就可以挑機黃金波利王！',
        ],
        talkScene: {
          id: 'talk_sa_equip',
          chapter: '雲端聖光前哨村',
          title: '聖庫官・安潔',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_equip', side: 'left', name: '聖庫官・安潔', emotionIcon: 'sparkle', text: '命運之子，終於嚟到祭風聖光祭壇！呢度係天使聯盟最後嘅雲端前哨營，頂級 Lv.51–60 裝備任你挑選。' },
          ],
        },
      },
      {
        id: 'sa_item',
        mapId: 'sky_altar',
        role: 'item_shop',
        badge: '道具',
        name: '聖女・白羽',
        spriteKey: 'npc_merchant_item',
        x: 548,
        y: 800,
        tintFilter: 'saturate(0.4) brightness(1.16)',
        idleBubbles: [
          '傳說「純白聖天使禮裝」現已展出！',
          '最終決戰前記得買齊紅藍水！',
          '覺醒後純白禮裝可免費解鎖㗎！',
        ],
        talkScene: {
          id: 'talk_sa_item',
          chapter: '雲端聖光前哨村',
          title: '聖女・白羽',
          letterbox: false,
          lines: [
            { speaker: 'npc_merchant_item', side: 'left', name: '聖女・白羽', emotionIcon: 'heart', text: '願聖光護佑你！補給好紅藍藥水同防爆卷，去解放孤獨咗千年嘅黃金熾天使吧！' },
          ],
        },
      },
      {
        id: 'sa_quest',
        mapId: 'sky_altar',
        role: 'quest_npc',
        badge: '委託',
        name: '熾天使哨長・瑟琳',
        spriteKey: 'npc_quest_ranger',
        x: 475,
        y: 895,
        tintFilter: 'saturate(0.55) brightness(1.12)',
        idleBubbles: [
          '最後防線！清理祭壇周圍墮落守衛！',
          '約埋朋友一齊入房推王更震撼！',
          '覺醒熾天使就靠你喇！',
        ],
        talkScene: {
          id: 'talk_sa_quest',
          chapter: '雲端聖光前哨村',
          title: '熾天使哨長・瑟琳',
          letterbox: false,
          lines: [
            { speaker: 'npc_quest_ranger', side: 'right', name: '熾天使哨長・瑟琳', emotionIcon: 'sparkle', text: '祭壇中央嘅墮落守衛仍然忠於千年舊令，幫佢哋解除魔石束縛，令佢哋安心見證新熾天使誕生吧！' },
          ],
        },
      },
    ],
  },
};

export function getVillage(mapId) {
  return VILLAGES[mapId] || VILLAGES.angel_city;
}

export function getMapVillageNpcs(mapId) {
  return VILLAGES[mapId]?.npcs || [];
}

export function getVillageNpcById(npcId) {
  for (const mId of MAP_ORDER) {
    const found = (VILLAGES[mId]?.npcs || []).find((n) => n.id === npcId);
    if (found) return found;
  }
  return null;
}

export function isPointInVillageSafe(mapId, x, y) {
  const v = VILLAGES[mapId];
  if (!v) return false;
  if (v.safeType === 'angel_plaza') return x < (v.safeZone.maxX || 1265);
  const { cx, cy, r } = v.safeZone;
  return Math.hypot(x - cx, y - cy) <= r;
}

export function getEquipShopStock(mapId) {
  const m = MAPS[mapId] || MAPS.angel_city;
  const lo = m.recMinLv || 1;
  const hi = m.recMaxLv || 10;
  const mid = Math.round((lo + hi) / 2);
  const mult = (rar) => (rar === 'epic' ? 1.72 : 1.32);
  const p = (lv, rar) => Math.round((160 + lv * 95) * (rar === 'epic' ? 2.15 : 1.0));

  const tierNames = {
    angel_city: { w: '蒼風聖劍', w2: '晨露星晶槍', a: '白羽誓約服', a2: '星輝輕鎧', c: '微光護符', c2: '晨露星羽戒' },
    emerald_forest: { w: '翡翠精靈杖', w2: '翠風禮劍', a: '青苔風行披風', a2: '翡翠輕鎧', c: '螢光孢子護符', c2: '森靈徽章' },
    coral_bay: { w: '碧浪銀左輪', w2: '珊瑚海星槍', a: '潮汐法袍', a2: '珍珠貝輕鎧', c: '海風項鍊', c2: '藍晶護戒' },
    crystal_canyon: { w: '紫晶星紋杖', w2: '星落聖劍', a: '星空織錦袍', a2: '水晶守護鎧', c: '星塵徽章', c2: '落星項鍊' },
    crimson_ruins: { w: '緋紅審判劍', w2: '落日烈焰杖', a: '斷罪禮服', a2: '緋紅聖鎧', c: '餘燼護符', c2: '騎士誓戒' },
    sky_altar: { w: '熾天使聖槍', w2: '天界晨光劍', a: '聖光羽織袍', a2: '熾羽聖殿鎧', c: '天使長徽章', c2: '菲利斯多項鍊' },
  };
  const tn = tierNames[mapId] || tierNames.angel_city;

  const mk = (id, slot, name, lv, rarity) => {
    const s = mult(rarity);
    const it = {
      uid: `shop_${mapId}_${id}`,
      shopId: id,
      slot,
      name,
      rarity,
      lv,
      atk: 0, def: 0, hp: 0, mp: 0, crit: 0,
      price: p(lv, rarity),
    };
    if (slot === 'weapon') {
      it.atk = Math.max(8, Math.round((8 + lv * 6.8) * s));
      it.crit = Number(Math.min(0.14, 0.01 + lv * 0.0008 * s).toFixed(3));
    } else if (slot === 'armor') {
      it.def = Math.max(4, Math.round((4 + lv * 2.4) * s));
      it.hp = Math.max(40, Math.round((45 + lv * 38) * s));
    } else {
      it.atk = Math.max(3, Math.round((3 + lv * 2.5) * s));
      it.mp = Math.max(20, Math.round((24 + lv * 14) * s));
      it.hp = Math.max(24, Math.round((22 + lv * 16) * s));
      it.crit = Number(Math.min(0.12, 0.015 + lv * 0.001 * s).toFixed(3));
    }
    it.power = Math.round(it.atk * 3.2 + it.def * 2.4 + it.hp * 0.28 + it.mp * 0.2 + it.crit * 260);
    return it;
  };

  return [
    mk('w1', 'weapon', tn.w, mid, 'rare'),
    mk('w2', 'weapon', tn.w2, hi, 'epic'),
    mk('a1', 'armor', tn.a, mid, 'rare'),
    mk('a2', 'armor', tn.a2, hi, 'epic'),
    mk('c1', 'accessory', tn.c, mid, 'rare'),
    mk('c2', 'accessory', tn.c2, hi, 'epic'),
  ];
}

export function getItemShopStock(mapId, classId = 'maid') {
  const m = MAPS[mapId] || MAPS.angel_city;
  const cat = CLASS_COSMETICS[classId] || CLASS_COSMETICS.maid;
  const stock = [
    { id: 'red_1', kind: 'redPot', qty: 1, name: '生命紅水', desc: '回復 42% HP + 95', price: 45, iconKey: 'item_redpot' },
    { id: 'red_10', kind: 'redPot', qty: 10, name: '生命紅水 ×10', desc: '優惠組合，掛機必備', price: 400, iconKey: 'item_redpot' },
    { id: 'blue_1', kind: 'bluePot', qty: 1, name: '魔力藍水', desc: '回復 55% MP + 60', price: 50, iconKey: 'item_bluepot' },
    { id: 'blue_10', kind: 'bluePot', qty: 10, name: '魔力藍水 ×10', desc: '法系連招必備補給', price: 440, iconKey: 'item_bluepot' },
    { id: 'stone_1', kind: 'stone', qty: 1, name: '祝福強化石', desc: '武器 +1～+10 淬鍊材料', price: 220, iconKey: 'item_stone' },
    { id: 'stone_5', kind: 'stone', qty: 5, name: '祝福強化石 ×5', desc: '村莊特惠組（省 100 金）', price: 1000, iconKey: 'item_stone' },
    { id: 'treat_1', kind: 'petTreat', qty: 1, name: '小翼甜心糖', desc: '直接提升小翼經驗 +120', price: 280, iconKey: 'item_pet_treat' },
  ];
  if ((m.recMinLv || 1) >= 11) {
    stock.push({ id: 'scroll_1', kind: 'scroll', qty: 1, name: '防爆守護卷', desc: '+5 以上衝裝防止降級', price: 1800, iconKey: 'item_scroll' });
  }
  const mapCosmetics = {
    angel_city: [cat.head[1], cat.weapon[1]],
    emerald_forest: [cat.outfit[1], cat.head[2]],
    coral_bay: [cat.head[3]],
    crystal_canyon: [cat.weapon[2]],
    crimson_ruins: [cat.outfit[2]],
    sky_altar: [cat.head[4], cat.weapon[3], cat.outfit[3]],
  }[mapId] || [cat.head[1]];

  for (const it of mapCosmetics) {
    if (!it || it.price <= 0) continue;
    const slotLabel = SLOT_META[it.slot]?.label || '外觀';
    stock.push({
      id: `cos_${it.id}`,
      kind: 'cosmetic',
      slot: it.slot,
      cosmeticId: it.id,
      qty: 1,
      name: `${slotLabel}・${it.name}`,
      desc: `${it.bonusLabel}｜${it.desc}`,
      price: it.price,
      previewPath: it.previewPath || it.assetPath,
      iconKey: 'item_skin_box',
    });
  }
  return stock;
}
