/**
 * src/ui.js — V3.0《天使風色幻想：天空的最後誓言》
 * 半透明珍珠白＋香檳金邊＋深墨高對比介面：
 * - 極簡角落 HUD（中央視野 >= 70%）：左上狀態框＋單行可點擊任務膠囊 #quest-pill（點選先彈出完整委託板）
 * - 右上即時雷達小地圖 #minimap-canvas（點擊自動跑去）＋ 世界地圖按鈕 ＋ 選單/換裝/房間膠囊
 * - 5×6 格仔 SVG Icon 背囊（裝備背囊｜道具材料｜換裝皮膚）＋ 詳細檢視卡 Inspector
 * - 8 套換裝皮膚衣櫃、6 地圖村落裝備商／道具商、18 支線＋12 委託完整背景故事 lore
 */

import {
  CLASSES,
  CLASS_ORDER,
  MAP_ORDER,
  MAPS,
  MOBS,
  BESTIARY_ORDER,
  CG_CATALOG,
  ENHANCE_TABLE,
  EMOTES,
  SVG_ICONS,
  ITEM_ICONS,
  getItemIconSvg,
  createPortraitDataUrl,
  getOutfitImage,
} from './assetManifest.js';
import {
  BAG_LIMIT,
  REQUIRED_SEALS,
  RARITY_META,
  SLOT_LABELS,
  getPetBonuses,
  getTowerFloorDef,
  getTodayKey,
  canClaimAnyBounty,
  hasRedDotAlert,
  hasBetterGearInBag,
} from './progression.js';
import { STORY_CHAPTER_LIST, getGoalStatus } from './story.js';
import {
  SIDE_QUESTS,
  BOARD_MAX_DAILY,
  getSideQuestState,
  getRecommendedSideQuests,
  getSideQuestCompletionCount,
  hasSideQuestAlert,
  calcFullQuestExp,
} from './sideQuests.js';
import {
  getClassOutfits,
  getOutfitItem,
  normalizeEquippedOutfit,
  getOutfitBonuses,
  formatBonusLabel,
  getSeraphimOutfitId,
  drawCharacterOutfit,
  renderOutfitPortraitDataUrl,
} from './skins.js';
import {
  getVillage,
  getVillageNpcById,
  getEquipShopStock,
  getItemShopStock,
} from './villages.js';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export class GameUI {
  constructor(rootEl, assets, audio, callbacks) {
    this.root = rootEl;
    this.assets = assets;
    this.audio = audio;
    this.cb = callbacks || {};
    this.cutscene = null;

    this.portraits = {};
    for (const id of CLASS_ORDER) {
      this.portraits[id] = createPortraitDataUrl(assets[CLASSES[id].spriteKey], id);
    }
    this.npcPortraits = {
      lilith: createPortraitDataUrl(assets.char_maid, 'npc_lilith'),
      sebas: createPortraitDataUrl(assets.char_butler, 'npc_sebas'),
      blacksmith: createPortraitDataUrl(assets.npc_blacksmith, 'npc_blacksmith'),
      npc_merchant_equip: createPortraitDataUrl(assets.npc_merchant_equip, 'npc_equip_shop'),
      npc_merchant_item: createPortraitDataUrl(assets.npc_merchant_item, 'npc_item_shop'),
      npc_quest_ranger: createPortraitDataUrl(assets.npc_quest_ranger, 'npc_quest_ranger'),
    };
    this.mapThumbs = {};
    for (const id of MAP_ORDER) {
      const m = MAPS[id];
      this.mapThumbs[id] = this._makeThumb(assets[m.bgKey], 192, 116, true);
    }
    this.mobThumbs = {};
    for (const id of BESTIARY_ORDER) {
      const m = MOBS[id];
      if (!this.mobThumbs[m.spriteKey]) {
        this.mobThumbs[m.spriteKey] = this._makeThumb(assets[m.spriteKey], 96, 96, false);
      }
    }
    this.coverBgUrl = this._makeThumb(assets.map_angel_city, 1024, 576, true);
    this.classFullSprites = {};
    for (const id of CLASS_ORDER) {
      this.classFullSprites[id] = this._makeThumb(assets[CLASSES[id].spriteKey], 220, 256, false);
    }

    this.activeModal = null;
    this.activeModalPayload = null;
    this.albumTab = 'cg';
    this.sideModalTab = 'board'; // 'board' | 'regional' | 'main'
    this.bagTab = 'equip'; // 'equip' | 'items' | 'skins'
    this.wardrobePreviewOutfitId = null;
    this.wardrobeRafId = null;
    this.wardrobeHopAnim = 0;
    this.wardrobeTime = 0;
    this.selectedBagUid = null;
    this.selectedItemKey = 'redPot';
    this.equipShopTab = 'buy'; // 'buy' | 'sell'
    this.chatOpen = false;
    this.emoteOpen = false;
    this.chatTab = 'normal';
    this.chatLogs = { normal: [], broadcast: [], system: [] };
    this.latestTicker = '歡迎嚟到天使城！拖曳畫面自由走位，6 大村落商店與專屬水彩時裝已開放。';
    this.broadcastTimer = null;
    this.actionToastTimer = null;
    this._lastComboShown = 0;
    this._questPillAction = { kind: 'main' };

    this.forgeBusy = false;
    this.forgeProgress = 0;
    this.forgeProtect = false;
    this.forgeResultMsg = '';

    this.lastHud = null;
    this.lastSave = null;
    this.lastNetwork = { mode: 'local', roomCode: 'ANGEL-01', allPlayers: {} };

    this._buildHudShell();
    this._onEscKey = (e) => {
      if (e.key !== 'Escape') return;
      if (this.cutscene?.isPlaying?.()) return;
      const lb = this.root.querySelector('.cg-lightbox');
      if (lb) { lb.remove(); return; }
      if (this.emoteOpen) { this.toggleEmotePopover(false); return; }
      if (this.chatOpen) { this.toggleChat(false); return; }
      if (this.activeModal) { this.closeModal(); }
    };
    window.addEventListener('keydown', this._onEscKey);
  }

  setCutscene(cs) {
    this.cutscene = cs;
  }

  getMiniMapCanvas() {
    return this.root.querySelector('#minimap-canvas');
  }

  _makeThumb(img, w, h, cover = false) {
    if (!img) return '';
    try {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      const iw = img.naturalWidth || img.width || w;
      const ih = img.naturalHeight || img.height || h;
      if (cover) {
        const s = Math.max(w / iw, h / ih);
        const dw = iw * s;
        const dh = ih * s;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        return c.toDataURL('image/jpeg', 0.85);
      }
      const s = Math.min((w - 6) / iw, (h - 6) / ih);
      const dw = iw * s;
      const dh = ih * s;
      ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
      return c.toDataURL('image/png');
    } catch {
      return '';
    }
  }

  _buildHudShell() {
    this.root.innerHTML = `
      <div id="low-hp-vignette" class="low-hp-vignette hidden" aria-hidden="true"></div>
      <div id="action-toast" class="action-toast hidden" role="status" aria-live="polite"></div>
      <div id="combo-pill" class="combo-pill hidden" aria-hidden="true"></div>
      <div id="broadcast-banner" class="broadcast-banner hidden"></div>

      <div id="top-hud" class="top-hud hidden">
        <div class="hud-corners">
          <div class="hud-left-col">
            <div class="crystal-panel status-box">
              <div class="avatar-wrap">
                <img id="hud-avatar" src="" alt="avatar" />
                <span id="hud-enh" class="enh-avatar-badge hidden"></span>
                <div id="hud-lv" class="lv-badge">Lv.1</div>
              </div>
              <div class="status-bars">
                <div class="status-name-line">
                  <span id="hud-name">天使旅人</span>
                  <span id="hud-title-desk" class="hud-title-desktop"></span>
                  <span class="gold-inline-pill">${SVG_ICONS.gold}<span id="hud-gold">800</span></span>
                </div>
                <div class="bar-track">
                  <div id="bar-hp" class="bar-fill hp" style="width:100%"></div>
                  <div id="lbl-hp" class="bar-label">380/380</div>
                </div>
                <div class="bar-track thin">
                  <div id="bar-mp" class="bar-fill mp" style="width:100%"></div>
                  <div id="lbl-mp" class="bar-label">180/180</div>
                </div>
                <div class="bar-track thin">
                  <div id="bar-exp" class="bar-fill exp" style="width:0%"></div>
                  <div id="lbl-exp" class="bar-label">EXP 0%</div>
                </div>
              </div>
            </div>

            <div id="quest-pill" class="quest-pill" role="button" tabindex="0" aria-label="開啟任務與委託板">
              <span id="quest-pill-dot" class="quest-pill-dot gold"></span>
              <span id="quest-pill-text" class="quest-pill-text">序章：搵鐵匠阿福報到</span>
              <button id="btn-goal-nav" class="quest-pill-nav" type="button">尋路</button>
            </div>

            <div class="hud-buff-row">
              <div id="dodge-pill" class="dodge-buff-pill hidden">完美閃避 2×爆擊</div>
              <div id="oath-pill" class="oath-buff-pill hidden">誓言庇護 攻+25%</div>
              <div id="blessing-pill" class="blessing-buff-pill hidden">三人祝福 攻+15%</div>
            </div>
          </div>

          <div class="hud-right-col">
            <div class="crystal-panel minimap-card">
              <div class="minimap-head">
                <button id="btn-map" class="minimap-map-btn" type="button" aria-label="開啟世界地圖">
                  ${SVG_ICONS.minimapWorld}
                  <span id="hud-map-name">天使城</span>
                  <span>▾</span>
                </button>
              </div>
              <canvas id="minimap-canvas" class="minimap-canvas interactive" width="144" height="81" aria-label="即時小地圖（點擊移動）"></canvas>
              <div class="minimap-foot">
                <span id="hud-map-rec">Lv.1–10</span>
                <span id="hud-safe-tag" style="color:#157a4e;">安全區</span>
              </div>
            </div>

            <div class="right-btn-row">
              <button id="btn-sound-quick" class="mini-icon-btn" type="button" aria-label="音效開關" title="音效開關">
                ${this.audio?.isMuted?.() ? SVG_ICONS.soundOff : SVG_ICONS.soundOn}
              </button>
              <button id="btn-wardrobe" class="mini-top-btn" type="button" aria-label="專屬時裝">
                ${SVG_ICONS.wardrobe}<span>時裝</span>
              </button>
              <button id="btn-menu" class="mini-top-btn" type="button" aria-label="開啟選單">
                ${SVG_ICONS.menu}<span>選單</span>
                <span id="menu-red-dot" class="red-dot hidden"></span>
              </button>
            </div>

            <button id="online-pill" class="online-pill" type="button" aria-label="複製邀請連結">
              <span class="online-dot"></span>
              <span id="online-pill-text">ANGEL-01 • 1人</span>
            </button>
          </div>
        </div>

        <div id="tower-hud" class="crystal-panel tower-hud-strip hidden">
          <span id="tower-hud-text">試煉塔 第 1 層 • 剩 60s</span>
          <button id="btn-tower-exit" class="btn-secondary" style="min-height:32px;padding:3px 10px;font-size:12px;" type="button">離開</button>
        </div>

        <div id="boss-panel" class="crystal-panel boss-bar-panel hidden">
          <div class="boss-bar-head">
            <span id="boss-name" style="display:inline-flex;align-items:center;gap:4px;">${SVG_ICONS.skull} Boss</span>
            <span style="display:inline-flex;align-items:center;gap:6px;">
              <span id="boss-hp-text">0/0</span>
              <button id="btn-call-friends" class="call-friends-btn hidden" type="button">呼叫朋友</button>
            </span>
          </div>
          <div class="boss-bar-track">
            <div id="boss-hp-fill" class="boss-bar-fill" style="width:100%"></div>
          </div>
        </div>

        <div id="side-toast-layer" class="side-toast-slot"></div>
      </div>

      <div id="bottom-dock" class="bottom-dock hidden">
        <div class="desktop-hint">操作：拖曳畫面或 WASD 移動・點擊小地圖尋路・1/2/3 技能・Q 紅水・E 坐下・B 背囊・M 地圖・Esc 關窗</div>
        <div id="emote-popover" class="crystal-panel emote-popover hidden">
          <button id="emote-sit-btn" class="emote-sit-btn" type="button">${SVG_ICONS.wing}<span id="emote-sit-lbl">坐下回魔</span></button>
          <div class="emote-pop-list">
            ${EMOTES.map((e) => `<button class="emote-btn" data-quick-emote="${e.id}" type="button" title="${esc(e.label)}" aria-label="${esc(e.label)}">${SVG_ICONS[e.svgKey] || ''}</button>`).join('')}
          </div>
        </div>
        <div id="chat-ticker" class="chat-ticker" role="button" tabindex="0" aria-label="展開聊天室">
          ${SVG_ICONS.chat}
          <div id="chat-ticker-text" class="chat-ticker-text"></div>
          <button id="btn-emote-quick" class="chat-emote-btn" type="button" aria-label="表情與坐下" title="表情與坐下">表情</button>
          <span class="chat-ticker-btn">聊天</span>
        </div>

        <div class="action-bar" id="action-bar">
          <button class="act-btn" data-skill="0" id="act-sk-0" type="button">
            ${SVG_ICONS.skill1}<span class="act-label" id="sk-lbl-0">技1</span>
            <div class="cd-overlay hidden" id="sk-cd-0"></div>
            <div class="lock-overlay hidden" id="sk-lk-0">${SVG_ICONS.lock}</div>
          </button>
          <button class="act-btn" data-skill="1" id="act-sk-1" type="button">
            ${SVG_ICONS.skill2}<span class="act-label" id="sk-lbl-1">技2</span>
            <div class="cd-overlay hidden" id="sk-cd-1"></div>
            <div class="lock-overlay hidden" id="sk-lk-1">${SVG_ICONS.lock}<span>Lv.5</span></div>
          </button>
          <button class="act-btn" data-skill="2" id="act-sk-2" type="button">
            ${SVG_ICONS.skill3}<span class="act-label" id="sk-lbl-2">奧義</span>
            <div class="cd-overlay hidden" id="sk-cd-2"></div>
            <div class="lock-overlay hidden" id="sk-lk-2">${SVG_ICONS.lock}<span>Lv.20</span></div>
          </button>
          <button class="act-btn" id="act-pot" type="button">
            ${SVG_ICONS.potion}<span class="act-label">紅水</span>
            <span class="act-badge" id="pot-count">25</span>
          </button>
          <button class="act-btn" id="act-auto" type="button">
            ${SVG_ICONS.auto}<span class="act-label">內掛</span>
            <span class="half-exp-pill hidden" id="auto-half-pill">0.5x</span>
          </button>
          <button class="act-btn" id="act-bag" type="button">
            ${SVG_ICONS.bag}<span class="act-label">背囊</span>
            <span id="bag-red-dot" class="red-dot hidden"></span>
          </button>
          <button class="act-btn" id="act-forge" type="button">
            ${SVG_ICONS.forge}<span class="act-label">衝裝</span>
          </button>
        </div>
      </div>

      <div id="chat-sheet" class="crystal-panel chat-sheet hidden"></div>
      <div id="modal-layer"></div>
      <div id="avg-layer"></div>
      <div id="login-layer"></div>
    `;

    this.root.querySelector('#btn-sound-quick').addEventListener('click', () => {
      const muted = this.audio?.toggleMute?.();
      this._syncSoundBtn();
      this.showActionToast(muted ? '已靜音所有音效與 BGM' : '已開啟音效與 BGM', 'info');
    });
    this.root.querySelector('#btn-map').addEventListener('click', () => this.openModal('world_map'));
    this.root.querySelector('#btn-menu').addEventListener('click', () => this.openModal('menu'));
    this.root.querySelector('#btn-wardrobe').addEventListener('click', () => this.openModal('wardrobe'));
    this.root.querySelector('#btn-tower-exit').addEventListener('click', () => this.cb.onExitTower?.());
    this.root.querySelector('#btn-call-friends').addEventListener('click', () => this.cb.onCallFriends?.());
    this.root.querySelector('#online-pill').addEventListener('click', () => this.cb.onCallFriends?.());
    this.root.querySelector('#btn-emote-quick').addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleEmotePopover();
    });
    this.root.querySelector('#emote-sit-btn').addEventListener('click', () => {
      this.toggleEmotePopover(false);
      this.cb.onToggleSit?.();
    });
    this.root.querySelectorAll('[data-quick-emote]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onSendEmote?.(btn.dataset.quickEmote);
        this.toggleEmotePopover(false);
      });
    });
    this.root.querySelector('#chat-ticker').addEventListener('click', () => this.toggleChat());

    this.root.querySelector('#quest-pill').addEventListener('click', () => {
      this.sideModalTab = hasSideQuestAlert(this.lastSave) ? 'board' : 'regional';
      this.openModal('side_quests');
    });
    this.root.querySelector('#btn-goal-nav').addEventListener('click', (e) => {
      e.stopPropagation();
      const act = this._questPillAction || { kind: 'main' };
      if (act.kind === 'claim_side' && act.qId) {
        this.cb.onClaimSideQuest?.(act.qId);
      } else if (act.kind === 'claim_board') {
        this.cb.onClaimBoardQuest?.();
      } else {
        this.cb.onGoalNavigate?.();
      }
    });

    const miniMap = this.root.querySelector('#minimap-canvas');
    miniMap?.addEventListener('click', (e) => {
      const rect = miniMap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      this.cb.onMiniMapClick?.(rx, ry);
    });

    for (let i = 0; i < 3; i++) {
      this.root.querySelector(`#act-sk-${i}`).addEventListener('click', () => this.cb.onUseSkill?.(i));
    }
    this.root.querySelector('#act-pot').addEventListener('click', () => this.cb.onUseRedPotion?.());
    this.root.querySelector('#act-auto').addEventListener('click', () => this.cb.onToggleAutoBot?.());
    this.root.querySelector('#act-bag').addEventListener('click', () => this.openModal('bag'));
    this.root.querySelector('#act-forge').addEventListener('click', () => this.openModal('forge'));
  }

  // ----- 登入封面（陽光天空奇幻＋珍珠白水晶卡） -----
  showLoginModal(defaultSave, defaultRoom, wasReset = false) {
    this.root.classList.remove('hidden');
    let selectedClass = CLASSES[defaultSave.classId] ? defaultSave.classId : 'maid';
    const layer = this.root.querySelector('#login-layer');
    const cls = CLASSES[selectedClass];

    const renderLoreHtml = (c) => `
      <div class="hero-lore-title">${esc(c.name)}<span>・${esc(c.title)}</span></div>
      <div class="hero-lore-desc">${esc(c.bio)}</div>
      <div class="hero-skill-pills">
        ${(c.skills || []).map((sk) => `<span class="hero-skill-pill">${esc(sk.name)}</span>`).join('')}
      </div>
    `;

    const particlesHtml = [
      { cls: 'mote', x: 8, d: 0, dur: 11, s: 5 },
      { cls: 'mote', x: 22, d: 2.1, dur: 13, s: 4 },
      { cls: 'mote', x: 40, d: 1.0, dur: 10, s: 6 },
      { cls: 'mote', x: 62, d: 3.3, dur: 12, s: 4 },
      { cls: 'mote', x: 80, d: 0.6, dur: 11, s: 5 },
      { cls: 'petal', x: 14, d: 0.4, dur: 14, s: 10 },
      { cls: 'petal', x: 32, d: 3.2, dur: 16, s: 9 },
      { cls: 'petal', x: 54, d: 1.8, dur: 15, s: 11 },
      { cls: 'petal', x: 74, d: 2.6, dur: 13.5, s: 10 },
      { cls: 'petal', x: 90, d: 4.1, dur: 15.5, s: 8 },
    ].map((p) => `<span class="cover-${p.cls}" style="--x:${p.x}%;--delay:-${p.d}s;--dur:${p.dur}s;--sz:${p.s}px;"></span>`).join('');

    layer.innerHTML = `
      <div class="login-backdrop">
        ${this.coverBgUrl ? `<img class="cover-bg-img" src="${this.coverBgUrl}" alt="" aria-hidden="true" draggable="false" />` : ''}
        <div class="cover-sunrays" aria-hidden="true"></div>
        <div class="cover-atmosphere" aria-hidden="true">${particlesHtml}</div>

        <div class="crystal-panel login-card fantasy-cover-card">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>

          <header class="cover-emblem">
            <div class="cover-crest-wrap" aria-hidden="true">
              <svg class="cover-wing-svg" viewBox="0 0 320 56" fill="none">
                <defs>
                  <linearGradient id="cWingL" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stop-color="#fff8d6"/>
                    <stop offset="52%" stop-color="#e8b84a"/>
                    <stop offset="100%" stop-color="#9e660c"/>
                  </linearGradient>
                  <linearGradient id="cWingR" x1="1" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#fff8d6"/>
                    <stop offset="52%" stop-color="#e8b84a"/>
                    <stop offset="100%" stop-color="#9e660c"/>
                  </linearGradient>
                </defs>
                <path d="M148 31 C124 8, 72 2, 16 14 C44 19, 68 23, 94 28 C64 28, 42 32, 28 40 C62 39, 96 36, 134 38 Z" fill="url(#cWingL)" stroke="#8c5a08" stroke-width="1.2"/>
                <path d="M172 31 C196 8, 248 2, 304 14 C276 19, 252 23, 226 28 C256 28, 278 32, 292 40 C258 39, 224 36, 186 38 Z" fill="url(#cWingR)" stroke="#8c5a08" stroke-width="1.2"/>
                <circle cx="160" cy="28" r="19" stroke="#cfa24f" stroke-opacity="0.6" stroke-width="1.2" stroke-dasharray="3 3"/>
                <polygon points="160,6 173,28 160,50 147,28" fill="#d9f2ff" stroke="#9e660c" stroke-width="1.8"/>
                <polygon points="160,13 167,28 160,43 153,28" fill="#ffffff"/>
              </svg>
            </div>
            <h1 class="cover-title-text">天使風色幻想</h1>
            <div class="cover-ribbon-sub"><span>✦ 六大村落・專屬水彩時裝・格子背囊 ✦</span></div>
          </header>

          <div class="cover-grid">
            <section class="hero-showcase" aria-label="職業預覽舞台">
              <div class="hero-stage">
                <svg class="magic-circle-svg" viewBox="0 0 220 220" fill="none" aria-hidden="true">
                  <circle cx="110" cy="110" r="98" stroke="#cfa24f" stroke-opacity="0.65" stroke-width="1.6"/>
                  <circle cx="110" cy="110" r="88" stroke="#2cb4f2" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="6 6"/>
                  <polygon points="110,18 190,156 30,156" stroke="#b87e1b" stroke-opacity="0.5" stroke-width="1.4"/>
                  <polygon points="110,202 30,64 190,64" stroke="#b87e1b" stroke-opacity="0.5" stroke-width="1.4"/>
                </svg>
                <div class="hero-aura-glow" aria-hidden="true"></div>
                <img id="cover-hero-sprite" class="cover-hero-sprite" src="${this.classFullSprites[selectedClass] || this.portraits[selectedClass]}" alt="${esc(cls.name)}" draggable="false" />
              </div>
              <div id="login-class-bio" class="hero-lore-box">
                ${renderLoreHtml(cls)}
              </div>
            </section>

            <section class="cover-form-col">
              ${wasReset ? `<div class="cover-reset-note">歡迎來到《天空的最後誓言》，以全新 Lv.1 出發！</div>` : ''}

              <label for="login-name" class="cover-label">角色暱稱</label>
              <input id="login-name" class="text-input cover-input" maxlength="14" placeholder="輸入角色暱稱（例：星之羽）" value="${esc(defaultSave.name || '')}" />

              <div class="cover-label" style="margin-top:8px;">揀選職業（左右滑動或點箭嘴）</div>
              <div class="class-picker-row">
                <button id="class-prev" class="strip-nav-btn" type="button" aria-label="向左捲動職業">‹</button>
                <div class="class-strip" id="class-strip">
                  ${CLASS_ORDER.map((id) => {
                    const c = CLASSES[id];
                    return `
                      <button type="button" class="class-card ${id === selectedClass ? 'selected' : ''}" data-cls="${id}">
                        <img src="${this.portraits[id]}" alt="${esc(c.name)}" draggable="false" />
                        <div class="class-card-name">${esc(c.name)}</div>
                      </button>`;
                  }).join('')}
                </div>
                <button id="class-next" class="strip-nav-btn" type="button" aria-label="向右捲動職業">›</button>
              </div>

              <details class="cover-room-details">
                <summary class="cover-room-summary">與朋友開房連線設定</summary>
                <div style="margin-top:8px;display:flex;gap:8px;align-items:center;">
                  <input id="login-room" class="text-input" style="min-height:40px;" maxlength="12" value="${esc(defaultRoom || 'ANGEL-01')}" />
                  <button id="login-rand-room" class="btn-secondary" type="button">隨機房</button>
                </div>
              </details>

              <button id="login-enter-btn" class="btn-primary cover-cta-btn" type="button">
                <span>踏入天使城 ✦ 開始冒險</span>
              </button>
            </section>
          </div>
        </div>
      </div>
    `;

    const strip = layer.querySelector('#class-strip');
    const bioBox = layer.querySelector('#login-class-bio');
    const heroSprite = layer.querySelector('#cover-hero-sprite');
    const cards = Array.from(layer.querySelectorAll('.class-card'));
    const prevBtn = layer.querySelector('#class-prev');
    const nextBtn = layer.querySelector('#class-next');

    const updateNavArrows = () => {
      if (!strip) return;
      const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth);
      if (prevBtn) prevBtn.disabled = strip.scrollLeft <= 2;
      if (nextBtn) nextBtn.disabled = strip.scrollLeft >= maxScroll - 2;
    };

    prevBtn?.addEventListener('click', () => {
      this.audio?.playClick?.();
      strip.scrollBy({ left: -140, behavior: 'smooth' });
    });
    nextBtn?.addEventListener('click', () => {
      this.audio?.playClick?.();
      strip.scrollBy({ left: 140, behavior: 'smooth' });
    });
    strip.addEventListener('scroll', updateNavArrows, { passive: true });
    requestAnimationFrame(updateNavArrows);

    strip.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && strip.scrollWidth > strip.clientWidth) {
        e.preventDefault();
        strip.scrollLeft += e.deltaY;
      }
    }, { passive: false });

    let dragging = false;
    let dragged = false;
    let startX = 0;
    let startScrollLeft = 0;
    const onPointerMove = (e) => {
      if (!dragging || e.pointerType !== 'mouse') return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 6) {
        dragged = true;
        strip.scrollLeft = startScrollLeft - dx;
      }
    };
    const endDrag = (e) => {
      if (e.pointerType !== 'mouse') return;
      dragging = false;
    };
    strip.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      dragging = true;
      dragged = false;
      startX = e.clientX;
      startScrollLeft = strip.scrollLeft;
    });
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    const scrollCardIntoStrip = (cardEl, instant = false) => {
      if (!strip || !cardEl) return;
      const targetLeft = cardEl.offsetLeft - (strip.clientWidth - cardEl.offsetWidth) / 2;
      const maxScroll = Math.max(0, strip.scrollWidth - strip.clientWidth);
      strip.scrollTo({ left: Math.max(0, Math.min(maxScroll, targetLeft)), behavior: instant ? 'auto' : 'smooth' });
    };

    requestAnimationFrame(() => {
      const initialCard = cards.find((el) => el.dataset.cls === selectedClass);
      if (selectedClass === CLASS_ORDER[0]) {
        strip.scrollLeft = 0;
      } else if (initialCard) {
        scrollCardIntoStrip(initialCard, true);
      }
      updateNavArrows();
    });

    cards.forEach((card) => {
      card.addEventListener('click', (e) => {
        if (dragged) { dragged = false; e.preventDefault(); return; }
        this.audio?.playClick?.();
        selectedClass = card.dataset.cls;
        const c = CLASSES[selectedClass];
        cards.forEach((el) => el.classList.toggle('selected', el.dataset.cls === selectedClass));
        if (heroSprite && c) {
          heroSprite.src = this.classFullSprites[selectedClass] || this.portraits[selectedClass];
          heroSprite.alt = c.name;
          heroSprite.classList.remove('hero-switch-pop');
          void heroSprite.offsetWidth;
          heroSprite.classList.add('hero-switch-pop');
        }
        if (bioBox && c) bioBox.innerHTML = renderLoreHtml(c);
        scrollCardIntoStrip(card);
      });
    });

    layer.querySelector('#login-rand-room')?.addEventListener('click', () => {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let code = '';
      for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
      layer.querySelector('#login-room').value = code;
    });

    layer.querySelector('#login-enter-btn').addEventListener('click', () => {
      this.audio?.unlock?.();
      this.audio?.playClick?.();
      const name = (layer.querySelector('#login-name').value || '').trim() || '天使旅人';
      const roomCode = (layer.querySelector('#login-room')?.value || defaultRoom || 'ANGEL-01').trim().toUpperCase();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', endDrag);
      window.removeEventListener('pointercancel', endDrag);
      layer.innerHTML = '';
      this.root.querySelector('#top-hud').classList.remove('hidden');
      this.root.querySelector('#bottom-dock').classList.remove('hidden');
      this.cb.onEnterGame?.({ name, classId: selectedClass, roomCode });
    });
  }

  // ----- HUD 刷新（極簡角落模式） -----
  updateHud(hud, save) {
    this.lastHud = hud;
    if (save) this.lastSave = save;
    const s = this.lastSave;

    const av = this.root.querySelector('#hud-avatar');
    if (av) {
      const clsId = hud.classId || s?.classId || 'maid';
      const outfitId = hud.outfitId || s?.skins?.equipped;
      const portraitUrl = renderOutfitPortraitDataUrl(clsId, outfitId, this.assets[CLASSES[clsId]?.spriteKey], getOutfitImage) || this.portraits[clsId] || '';
      if (av.getAttribute('src') !== portraitUrl) av.src = portraitUrl;
      av.style.filter = '';
    }

    this.root.querySelector('#hud-lv').textContent = `Lv.${hud.lv}`;
    this.root.querySelector('#hud-name').textContent = hud.name || '天使旅人';
    const titleDesk = this.root.querySelector('#hud-title-desk');
    if (titleDesk) titleDesk.textContent = hud.title ? `・${hud.title}` : '';
    const enhEl = this.root.querySelector('#hud-enh');
    if (enhEl) {
      enhEl.textContent = hud.enhance > 0 ? `+${hud.enhance}` : '';
      enhEl.classList.toggle('hidden', !(hud.enhance > 0));
    }
    const goldEl = this.root.querySelector('#hud-gold');
    if (goldEl) goldEl.textContent = Math.floor(hud.gold || 0).toLocaleString();

    const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
    const mpPct = Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100));
    const expPct = hud.lv >= 60 ? 100 : Math.max(0, Math.min(100, (hud.exp / Math.max(1, hud.expMax)) * 100));
    this.root.querySelector('#bar-hp').style.width = `${hpPct}%`;
    this.root.querySelector('#lbl-hp').textContent = `${hud.hp}/${hud.maxHp}`;
    this.root.querySelector('#bar-mp').style.width = `${mpPct}%`;
    this.root.querySelector('#lbl-mp').textContent = `${hud.mp}/${hud.maxMp}`;
    this.root.querySelector('#bar-exp').style.width = `${expPct}%`;
    this.root.querySelector('#lbl-exp').textContent = hud.lv >= 60 ? 'MAX Lv.60' : `EXP ${expPct.toFixed(1)}%`;

    this.root.querySelector('#hud-map-name').textContent = hud.shortMapName;
    this.root.querySelector('#hud-map-rec').textContent = hud.tower?.active ? `塔 ${hud.tower.floor}F` : hud.recText;
    const safeTag = this.root.querySelector('#hud-safe-tag');
    if (safeTag) {
      safeTag.textContent = hud.tower?.active ? '試煉塔' : hud.isSafeZone ? '安全區' : '野外區';
      safeTag.style.color = hud.isSafeZone ? '#157a4e' : '#c4304b';
    }

    const sideAlert = hasSideQuestAlert(s);
    this.root.querySelector('#menu-red-dot')?.classList.toggle('hidden', !(hasRedDotAlert(s) || sideAlert));
    this.root.querySelector('#bag-red-dot')?.classList.toggle('hidden', !hasBetterGearInBag(s));

    const onlineTxt = this.root.querySelector('#online-pill-text');
    if (onlineTxt) {
      onlineTxt.textContent = `${this.lastNetwork.roomCode || 'ANGEL-01'} • ${hud.onlineCount || 1}人`;
    }

    // 單行折疊任務膠囊 #quest-pill（優先顯示可領獎委託/支線，否則顯示主線）
    if (s) {
      const pillDot = this.root.querySelector('#quest-pill-dot');
      const pillTxt = this.root.querySelector('#quest-pill-text');
      const navBtn = this.root.querySelector('#btn-goal-nav');
      const recs = getRecommendedSideQuests(s, hud.mapId);
      const readyRec = recs.find((r) => r.status === 'ready');
      const bq = s.boardQuests?.active;
      const readyBoard = (readyRec && readyRec.kind === 'board') || (bq && bq.progress >= bq.target);
      const readySide = readyRec && readyRec.kind === 'side' ? readyRec : null;
      const g = getGoalStatus(s, hud.mapId);
      if (readySide) {
        this._questPillAction = { kind: 'claim_side', qId: readySide.quest.id };
        pillDot.classList.remove('gold');
        pillTxt.textContent = `可領獎：${readySide.quest.title} ▸`;
        navBtn.textContent = '領獎';
        navBtn.classList.add('ready');
      } else if (readyBoard && bq) {
        this._questPillAction = { kind: 'claim_board' };
        pillDot.classList.remove('gold');
        pillTxt.textContent = `委託完成：${bq.title} ▸`;
        navBtn.textContent = '領獎';
        navBtn.classList.add('ready');
      } else {
        this._questPillAction = { kind: 'main' };
        pillDot.classList.toggle('gold', !sideAlert);
        pillTxt.textContent = `${g.title} ▸`;
        navBtn.textContent = g.ready ? '領取' : g.btnText.replace('自動', '');
        navBtn.classList.toggle('ready', Boolean(g.ready));
      }
    }

    const towerHud = this.root.querySelector('#tower-hud');
    if (hud.tower?.active) {
      towerHud.classList.remove('hidden');
      this.root.querySelector('#tower-hud-text').textContent = `試煉塔第 ${hud.tower.floor} 層 • 剩 ${hud.tower.timer}s • 餘 ${hud.tower.remaining} 隻`;
    } else {
      towerHud.classList.add('hidden');
    }

    const bossPanel = this.root.querySelector('#boss-panel');
    const callBtn = this.root.querySelector('#btn-call-friends');
    if (hud.bossBar) {
      bossPanel.classList.remove('hidden');
      const bp = hud.bossBar;
      const pct = Math.max(0, Math.min(100, (bp.hp / Math.max(1, bp.maxHp)) * 100));
      this.root.querySelector('#boss-name').innerHTML = `${bp.kind === 'chest' ? SVG_ICONS.bolt : SVG_ICONS.skull}<span>Lv.${bp.lv} ${esc(bp.name)}</span>`;
      this.root.querySelector('#boss-hp-text').textContent = bp.respawnSec > 0
        ? `${bp.respawnSec}s 重生`
        : bp.kind === 'chest'
          ? `剩 ${bp.countdownSec}s • ${bp.hp}/${bp.maxHp}`
          : `${bp.hp.toLocaleString()}/${bp.maxHp.toLocaleString()}`;
      this.root.querySelector('#boss-hp-fill').style.width = `${bp.respawnSec > 0 ? 0 : pct}%`;
      if (callBtn) callBtn.classList.toggle('hidden', bp.kind !== 'world');
    } else {
      bossPanel.classList.add('hidden');
      if (callBtn) callBtn.classList.add('hidden');
    }

    const dodgePill = this.root.querySelector('#dodge-pill');
    if (hud.perfectDodgeSec > 0) {
      dodgePill.classList.remove('hidden');
      dodgePill.textContent = `完美閃避 2×爆擊 (${hud.perfectDodgeSec.toFixed(1)}s)`;
    } else dodgePill.classList.add('hidden');

    const oathPill = this.root.querySelector('#oath-pill');
    if (oathPill) {
      if (hud.oathBuffSec > 0) {
        oathPill.classList.remove('hidden');
        oathPill.textContent = `誓言庇護 攻+25% (${hud.oathBuffSec.toFixed(1)}s)`;
      } else oathPill.classList.add('hidden');
    }

    const blessPill = this.root.querySelector('#blessing-pill');
    if (blessPill) {
      if (hud.blessingBuffSec > 0) {
        blessPill.classList.remove('hidden');
        blessPill.textContent = `三人祝福 攻+15% (${Math.ceil(hud.blessingBuffSec / 60)}m)`;
      } else blessPill.classList.add('hidden');
    }

    // 底部 7 鍵更新
    const cls = CLASSES[hud.classId] || CLASSES.maid;
    for (let i = 0; i < 3; i++) {
      const sk = cls.skills[i];
      const btn = this.root.querySelector(`#act-sk-${i}`);
      const lk = this.root.querySelector(`#sk-lk-${i}`);
      const cd = this.root.querySelector(`#sk-cd-${i}`);
      this.root.querySelector(`#sk-lbl-${i}`).textContent = sk ? sk.name.slice(0, 2) : `技${i + 1}`;
      const locked = sk && hud.lv < sk.unlockLv;
      btn.classList.toggle('locked', Boolean(locked));
      lk.classList.toggle('hidden', !locked);
      if (locked) {
        lk.innerHTML = `${SVG_ICONS.lock}<span>Lv.${sk.unlockLv}</span>`;
        cd.classList.add('hidden');
      } else {
        const rem = hud.skillCooldowns[i] || 0;
        if (rem > 0.05) {
          cd.classList.remove('hidden');
          cd.textContent = rem.toFixed(1);
        } else {
          cd.classList.add('hidden');
        }
      }
    }

    const lowHp = !hud.isSafeZone && hud.hp > 0 && (hud.hp / Math.max(1, hud.maxHp)) < 0.28;
    this.root.querySelector('#low-hp-vignette')?.classList.toggle('hidden', !lowHp);
    this.root.querySelector('#act-pot')?.classList.toggle('low-hp-pulse', lowHp);

    const comboEl = this.root.querySelector('#combo-pill');
    const cc = hud.comboCount || 0;
    if (comboEl) {
      if (cc >= 2) {
        comboEl.classList.remove('hidden');
        comboEl.textContent = `連擊 ×${cc}`;
        if (cc !== this._lastComboShown) {
          this._lastComboShown = cc;
          comboEl.classList.remove('combo-pop');
          void comboEl.offsetWidth;
          comboEl.classList.add('combo-pop');
        }
      } else {
        this._lastComboShown = 0;
        comboEl.classList.add('hidden');
      }
    }

    const sitLbl = this.root.querySelector('#emote-sit-lbl');
    if (sitLbl) sitLbl.textContent = hud.sitting ? '起身行動' : '坐下回魔';

    this.root.querySelector('#pot-count').textContent = hud.redPotions;
    this.root.querySelector('#act-auto').classList.toggle('auto-on', Boolean(hud.autoBot));
    this.root.querySelector('#auto-half-pill').classList.toggle('hidden', !hud.autoBot);
    this.root.querySelector('#chat-ticker-text').textContent = this.latestTicker;
    this._syncSoundBtn();
  }

  _syncSoundBtn() {
    const btn = this.root.querySelector('#btn-sound-quick');
    if (!btn) return;
    const muted = Boolean(this.audio?.isMuted?.());
    btn.innerHTML = muted ? SVG_ICONS.soundOff : SVG_ICONS.soundOn;
    btn.classList.toggle('muted', muted);
  }

  showActionToast(msg, tone = 'info') {
    const el = this.root.querySelector('#action-toast');
    if (!el || !msg) return;
    el.className = `action-toast tone-${tone}`;
    el.textContent = msg;
    clearTimeout(this.actionToastTimer);
    this.actionToastTimer = setTimeout(() => el.classList.add('hidden'), 2200);
  }

  toggleEmotePopover(forceOpen = null) {
    this.audio?.playClick?.();
    this.emoteOpen = forceOpen === null ? !this.emoteOpen : forceOpen;
    if (this.emoteOpen && this.chatOpen) {
      this.chatOpen = false;
      this.root.querySelector('#chat-sheet')?.classList.add('hidden');
    }
    this.root.querySelector('#emote-popover')?.classList.toggle('hidden', !this.emoteOpen);
  }

  clearChestTicker(msg) {
    if (this.latestTicker && this.latestTicker.includes('彩虹寶箱波利')) {
      this.latestTicker = msg;
      const ticker = this.root.querySelector('#chat-ticker-text');
      if (ticker) ticker.textContent = msg;
    }
    this.addChatMessage('system', '系統', msg);
  }

  setNetworkInfo(info) {
    this.lastNetwork = { ...this.lastNetwork, ...info };
  }

  addChatMessage(tab, sender, text) {
    const line = sender ? `${sender}：${text}` : text;
    const now = new Date();
    const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const arr = this.chatLogs[tab] || this.chatLogs.system;
    arr.push({ ts, sender, text });
    if (arr.length > 60) arr.shift();
    this.latestTicker = line;
    const ticker = this.root.querySelector('#chat-ticker-text');
    if (ticker) ticker.textContent = line;
    if (this.chatOpen) this._renderChatSheet();
  }

  showBroadcast(text) {
    this.addChatMessage('broadcast', '全服公告', text);
    const el = this.root.querySelector('#broadcast-banner');
    el.classList.remove('gold-marquee');
    el.innerHTML = `${SVG_ICONS.megaphone}<span>${esc(text)}</span>`;
    el.classList.remove('hidden');
    clearTimeout(this.broadcastTimer);
    this.broadcastTimer = setTimeout(() => el.classList.add('hidden'), 5200);
  }

  showGoldMarquee(text) {
    const el = this.root.querySelector('#broadcast-banner');
    el.classList.add('gold-marquee');
    el.innerHTML = `${SVG_ICONS.bolt}<span>${esc(text)}</span>`;
    el.classList.remove('hidden');
    clearTimeout(this.broadcastTimer);
    this.broadcastTimer = setTimeout(() => {
      el.classList.remove('gold-marquee');
      el.classList.add('hidden');
    }, 3200);
  }

  toggleChat(forceOpen = null) {
    this.audio?.playClick?.();
    this.chatOpen = forceOpen === null ? !this.chatOpen : forceOpen;
    if (this.chatOpen && this.emoteOpen) {
      this.emoteOpen = false;
      this.root.querySelector('#emote-popover')?.classList.add('hidden');
    }
    const sheet = this.root.querySelector('#chat-sheet');
    sheet.classList.toggle('hidden', !this.chatOpen);
    if (this.chatOpen) this._renderChatSheet();
    this.cb.onModalToggle?.(Boolean(this.activeModal || this.chatOpen));
  }

  focusChat() {
    this.toggleChat(true);
    this.root.querySelector('#chat-input')?.focus();
  }

  _renderChatSheet() {
    const sheet = this.root.querySelector('#chat-sheet');
    const logs = this.chatLogs[this.chatTab] || [];
    sheet.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;padding:6px 10px 0;">
        <div class="chat-tabs" style="padding:0;">
          <button class="chat-tab ${this.chatTab === 'normal' ? 'active' : ''}" data-tab="normal" type="button">一般</button>
          <button class="chat-tab ${this.chatTab === 'broadcast' ? 'active' : ''}" data-tab="broadcast" type="button">廣播</button>
          <button class="chat-tab ${this.chatTab === 'system' ? 'active' : ''}" data-tab="system" type="button">系統</button>
        </div>
        <button id="chat-close-btn" class="close-x-btn" type="button" aria-label="關閉聊天">✕</button>
      </div>
      <div class="chat-log" id="chat-log-box">
        ${logs.length === 0 ? `<div style="color:#6d617a;">暫時未有訊息</div>` : logs.map((m) => `<div><span style="color:#786a87;">[${m.ts}]</span> ${m.sender ? `<strong style="color:#9c6309;">${esc(m.sender)}：</strong>` : ''}${esc(m.text)}</div>`).join('')}
      </div>
      <div class="emote-row">
        ${EMOTES.map((e) => `<button class="emote-btn" data-emote="${e.id}" type="button" title="${esc(e.label)}" aria-label="${esc(e.label)}">${SVG_ICONS[e.svgKey] || ''}</button>`).join('')}
      </div>
      <div class="chat-input-row">
        <input id="chat-input" class="text-input" style="min-height:42px;font-size:14px;" maxlength="60" placeholder="同朋友傾偈…" />
        <button id="chat-send-btn" class="btn-primary" style="min-height:42px;padding:0 14px;" type="button">發送</button>
      </div>
    `;
    const logBox = sheet.querySelector('#chat-log-box');
    logBox.scrollTop = logBox.scrollHeight;

    sheet.querySelector('#chat-close-btn').addEventListener('click', () => this.toggleChat(false));
    sheet.querySelectorAll('.chat-tab').forEach((btn) => {
      btn.addEventListener('click', () => { this.chatTab = btn.dataset.tab; this._renderChatSheet(); });
    });
    sheet.querySelectorAll('.emote-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onSendEmote?.(btn.dataset.emote));
    });
    const send = () => {
      const inp = sheet.querySelector('#chat-input');
      const txt = (inp?.value || '').trim();
      if (!txt) return;
      inp.value = '';
      this.cb.onSendChat?.(txt);
    };
    sheet.querySelector('#chat-send-btn').addEventListener('click', send);
    sheet.querySelector('#chat-input').addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
  }

  // ----- 彈窗系統 -----
  openModal(name, payload = null) {
    this.audio?.playClick?.();
    this.activeModal = name;
    this.activeModalPayload = payload;
    this.chatOpen = false;
    this.emoteOpen = false;
    this.root.querySelector('#chat-sheet')?.classList.add('hidden');
    this.root.querySelector('#emote-popover')?.classList.add('hidden');
    this.cb.onModalToggle?.(true);
    this.renderActiveModal(payload);
  }

  _stopWardrobeLoop() {
    if (this.wardrobeRafId != null) {
      cancelAnimationFrame(this.wardrobeRafId);
      this.wardrobeRafId = null;
    }
  }

  closeModal(force = false) {
    if (!force && this.activeModal === 'forge' && this.forgeBusy) {
      this.showActionToast('武器淬鍊中，請稍候片刻…', 'warn');
      return;
    }
    this._stopWardrobeLoop();
    this.wardrobePreviewOutfitId = null;
    this.activeModal = null;
    this.activeModalPayload = null;
    this.root.querySelector('#modal-layer').innerHTML = '';
    this.cb.onModalToggle?.(Boolean(this.chatOpen));
  }

  refreshModalIfOpen(name) {
    if (this.activeModal === name) this.renderActiveModal(this.activeModalPayload);
  }

  refreshOutfitViews() {
    if (this.lastHud) this.updateHud(this.lastHud, this.lastSave);
  }

  _wrapModal(titleIcon, titleText, bodyHtml) {
    const layer = this.root.querySelector('#modal-layer');
    layer.innerHTML = `
      <div class="modal-backdrop" id="modal-bg">
        <div class="modal-card">
          <div class="modal-head">
            <div class="modal-title">${titleIcon}<span>${esc(titleText)}</span></div>
            <button id="modal-close-x" class="close-x-btn" type="button" aria-label="關閉">✕</button>
          </div>
          <div class="modal-body">${bodyHtml}</div>
        </div>
      </div>
    `;
    layer.querySelector('#modal-close-x').addEventListener('click', () => this.closeModal());
    layer.querySelector('#modal-bg').addEventListener('click', (e) => {
      if (e.target.id === 'modal-bg') this.closeModal();
    });
    return layer.querySelector('.modal-body');
  }

  renderActiveModal(payload = null) {
    if (!this.activeModal) return;
    if (this.activeModal === 'world_map') return this._renderWorldMap();
    if (this.activeModal === 'menu') return this._renderMenuDrawer();
    if (this.activeModal === 'bag') return this._renderBagModal();
    if (this.activeModal === 'wardrobe') return this._renderWardrobeModal();
    if (this.activeModal === 'equip_shop') return this._renderEquipShopModal(payload?.npc);
    if (this.activeModal === 'item_shop') return this._renderItemShopModal(payload?.npc);
    if (this.activeModal === 'forge') return this._renderForgeModal();
    if (this.activeModal === 'bounty') return this._renderBountyModal();
    if (this.activeModal === 'tower') return this._renderTowerModal();
    if (this.activeModal === 'pet') return this._renderPetModal();
    if (this.activeModal === 'bestiary') return this._renderBestiaryModal();
    if (this.activeModal === 'album') return this._renderAlbumModal();
    if (this.activeModal === 'side_quests') return this._renderSideQuestsModal();
    if (this.activeModal === 'network') return this._renderNetworkModal();
    if (this.activeModal === 'monument') return this._renderMonumentModal();
    if (this.activeModal === 'offline' && payload) return this._renderOfflineModal(payload);
    if (this.activeModal === 'reset_confirm') return this._renderResetConfirm();
  }

  _renderWorldMap() {
    const curMap = this.lastHud?.mapId || 'angel_city';
    const peers = Object.values(this.lastNetwork.allPlayers || {}).filter((p) => p && p.id !== this.lastSave?.playerId);
    const body = this._wrapModal(SVG_ICONS.map, '世界地圖傳送（6 大村落生態）', `
      <div class="world-map-list">
        ${MAP_ORDER.map((id) => {
          const m = MAPS[id];
          const v = getVillage(id);
          const mobNames = Array.from(new Set(m.mobSpawns.map((sp) => MOBS[sp.type]?.name).filter(Boolean))).join('、');
          const hereFriends = peers.filter((p) => (p.mapId || 'angel_city') === id);
          const warn = (this.lastSave?.lv || 1) < m.recMinLv ? 'color:#c4304b;' : 'color:#1472b8;';
          return `
            <div class="map-card ${id === curMap ? 'current' : ''}">
              <img class="map-thumb" src="${this.mapThumbs[id] || `/assets/${m.bgKey}.jpg`}" alt="${esc(m.shortName)}" />
              <div class="map-meta">
                <div class="map-name">${esc(m.shortName)} <span style="font-size:12px;${warn}">(${esc(m.recText)})</span></div>
                <div class="map-sub">${esc(mobNames)}${m.hasBoss ? '、世界王' : ''}</div>
                <div class="map-village-tag">村落：${esc(v.name)}（裝備／道具／委託）</div>
                ${hereFriends.length ? `<span class="friend-pill">${SVG_ICONS.users} ${hereFriends.length} 位朋友喺度</span>` : ''}
              </div>
              <button class="btn-primary" style="min-height:40px;padding:5px 10px;font-size:13px;" data-tp="${id}" type="button">${id === curMap ? '此地' : '傳送'}</button>
            </div>`;
        }).join('')}
      </div>
    `);
    body.querySelectorAll('[data-tp]').forEach((btn) => {
      btn.addEventListener('click', () => { this.cb.onTeleportMap?.(btn.dataset.tp); this.closeModal(); });
    });
  }

  _renderMenuDrawer() {
    const s = this.lastSave;
    const bountyDot = canClaimAnyBounty(s);
    const sideDot = hasSideQuestAlert(s);
    const sweepDot = s?.tower?.highestCleared > 0 && s?.tower?.sweepDate !== getTodayKey();
    const muted = this.audio?.isMuted?.();
    const body = this._wrapModal(SVG_ICONS.menu, '天使城選單', `
      <div style="margin-bottom:10px;padding:8px 12px;border-radius:10px;background:var(--bg-card);border:1px solid var(--gold);display:flex;justify-content:space-between;font-size:13px;">
        <span>金幣：<strong style="color:#9c6309;">${Math.floor(s?.gold || 0).toLocaleString()}</strong></span>
        <span>強化石：<strong style="color:#1472b8;">${s?.stones || 0}</strong></span>
        <span>防爆卷：<strong style="color:#7228b8;">${s?.scrolls || 0}</strong></span>
      </div>
      <div class="menu-grid">
        <button class="menu-tile" data-act="side_quests" type="button">${SVG_ICONS.questScroll}<span>委託與支線</span>${sideDot ? '<span class="tile-sky-dot"></span>' : ''}</button>
        <button class="menu-tile" data-act="wardrobe" type="button">${SVG_ICONS.wardrobe}<span>專屬時裝</span></button>
        <button class="menu-tile" data-act="album" type="button">${SVG_ICONS.album}<span>劇情相簿</span></button>
        <button class="menu-tile" data-act="bounty" type="button">${SVG_ICONS.bounty}<span>每日懸賞</span>${bountyDot ? '<span class="red-dot"></span>' : ''}</button>
        <button class="menu-tile" data-act="tower" type="button">${SVG_ICONS.tower}<span>試煉塔</span>${sweepDot ? '<span class="red-dot"></span>' : ''}</button>
        <button class="menu-tile" data-act="pet" type="button">${SVG_ICONS.pet}<span>小翼寵物</span></button>
        <button class="menu-tile" data-act="bestiary" type="button">${SVG_ICONS.book}<span>怪物圖鑑</span></button>
        <button class="menu-tile" data-act="network" type="button">${SVG_ICONS.users}<span>連線房間</span></button>
        <button class="menu-tile" data-act="sound" type="button">${muted ? SVG_ICONS.soundOff : SVG_ICONS.soundOn}<span>${muted ? '開啟音效' : '靜音開關'}</span></button>
        <button class="menu-tile" data-act="monument" type="button">${SVG_ICONS.trophy}<span>英雄碑</span></button>
        <button class="menu-tile" data-act="sit" type="button">${SVG_ICONS.wing}<span>坐下回魔</span></button>
        <button class="menu-tile" data-act="reset" type="button">${SVG_ICONS.reset}<span style="color:#c4304b;">重設進度</span></button>
      </div>
    `);
    body.querySelectorAll('.menu-tile').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = btn.dataset.act;
        if (a === 'sound') { this.audio?.toggleMute?.(); this._syncSoundBtn(); this._renderMenuDrawer(); return; }
        if (a === 'sit') { this.cb.onToggleSit?.(); this.closeModal(); return; }
        if (a === 'reset') { this.openModal('reset_confirm'); return; }
        this.openModal(a);
      });
    });
  }

  _renderSideQuestsModal() {
    const s = this.lastSave;
    const doneCount = getSideQuestCompletionCount(s);
    const bqState = s?.boardQuests || { dateKey: getTodayKey(), completedCount: 0, maxDaily: BOARD_MAX_DAILY, active: null };
    const bDone = bqState.completedCount || 0;
    const bMax = bqState.maxDaily || BOARD_MAX_DAILY;
    const tab = this.sideModalTab || 'board';

    const bq = bqState.active;
    const bqPct = bq ? Math.min(100, Math.round((bq.progress / Math.max(1, bq.target)) * 100)) : 100;
    const bqReady = bq && bq.progress >= bq.target;
    const bqExp = bq ? calcFullQuestExp(s?.lv || 1, bq.expPct || 0.11) : 0;

    const boardHtml = `
      <div class="board-hero-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
          <span style="font-size:14px;font-weight:900;color:#1472b8;">冒險者每日委託板 (${esc(bqState.dateKey)})</span>
          <span style="font-size:13.5px;font-weight:900;color:#9c6309;">${bDone}/${bMax}</span>
        </div>
        ${bDone >= bMax || !bq ? `
          <div style="text-align:center;padding:18px 8px;color:#5c506b;font-size:14.5px;font-weight:800;">
            今日 ${bMax}/${bMax} 委託已全部完成！聽日重置再接新單吧～
          </div>` : `
          <div style="font-size:16px;font-weight:900;color:#2a2135;margin-bottom:6px;">${esc(bq.title)}</div>
          <div class="quest-lore-box" style="margin-bottom:8px;">
            <div class="quest-lore-client">委託人：${esc(bq.client || '天使城冒險公會')}</div>
            <div>${esc(bq.lore || '公會收到最新急件，請盡快前往處理。')}</div>
          </div>
          <div style="font-size:13.5px;color:#2a2135;font-weight:800;">目標：${esc(bq.shortGoal)}（${Math.min(bq.progress, bq.target)}/${bq.target}）</div>
          <div style="font-size:12.5px;color:#9c6309;font-weight:800;margin-top:3px;">獎勵：100% 全額 EXP +${bqExp.toLocaleString()}・金幣 +${bq.gold || 0}${bq.stones ? `・強化石 ×${bq.stones}` : ''}</div>
          <div class="sq-progress" style="height:9px;margin:9px 0 11px;"><div class="sq-progress-fill" style="width:${bqPct}%"></div></div>
          <div style="display:flex;gap:8px;">
            ${bqReady
              ? `<button id="board-claim-btn" class="btn-primary" style="flex:1;" type="button">領取獎勵</button>`
              : `<button id="board-nav-btn" class="btn-primary" style="flex:1;background:linear-gradient(135deg,#2cb4f2,#1463b3);color:#fff;" type="button">自動尋路</button>`}
            <button id="board-reroll-btn" class="btn-secondary" type="button">換一單</button>
          </div>
        `}
      </div>
      <div style="font-size:12.5px;color:#5c506b;line-height:1.5;">
        提示：所有支線與委託板派發嘅經驗均為 <strong style="color:#9c6309;">100% 全額數值</strong>，不受內掛 0.5x 減半影響！
      </div>
    `;

    const orderVal = (st) => (st.status === 'ready' ? 0 : st.status === 'active' ? 1 : st.status === 'locked' ? 2 : 3);
    const regionalHtml = MAP_ORDER.map((mId) => {
      const list = SIDE_QUESTS.filter((q) => q.mapId === mId)
        .map((q) => ({ q, st: getSideQuestState(s, q) }))
        .sort((a, b) => orderVal(a.st) - orderVal(b.st));
      if (!list.length) return '';
      const mapLabel = MAPS[mId]?.shortName || mId;
      return `
        <div class="sq-map-head">${esc(mapLabel)}</div>
        ${list.map(({ q, st }) => {
          const pct = Math.min(100, Math.round((st.progress / Math.max(1, q.target)) * 100));
          const fullExp = calcFullQuestExp(s?.lv || 1, q.expPct);
          let actionHtml = '';
          if (st.status === 'done') {
            actionHtml = `<button class="btn-secondary" style="min-height:36px;padding:3px 9px;font-size:12px;" disabled type="button">已完成</button>`;
          } else if (st.status === 'locked') {
            actionHtml = `<button class="btn-secondary" style="min-height:36px;padding:3px 9px;font-size:12px;" disabled type="button">Lv.${q.unlockLv}</button>`;
          } else if (st.status === 'ready') {
            actionHtml = `<button class="btn-primary" style="min-height:38px;padding:4px 11px;font-size:13px;" data-sq-claim="${esc(q.id)}" type="button">領獎</button>`;
          } else {
            actionHtml = `<button class="btn-secondary" style="min-height:38px;padding:4px 11px;font-size:13px;border-color:#1472b8;color:#1472b8;" data-sq-nav="${esc(q.id)}" type="button">尋路</button>`;
          }
          return `
            <div class="sq-card ${st.status}">
              <div class="sq-card-top">
                <div style="min-width:0;flex:1;">
                  <div style="font-size:14.5px;font-weight:900;color:#2a2135;">${esc(q.title)} <span style="font-size:11.5px;color:#1472b8;">(Lv.${q.unlockLv}+)</span></div>
                  <div style="font-size:12.5px;color:#5c506b;margin-top:2px;">${esc(q.shortGoal)}（${Math.min(st.progress, q.target)}/${q.target}）</div>
                </div>
                ${actionHtml}
              </div>
              <div class="quest-lore-box">
                <div class="quest-lore-client">背景故事・委託人：${esc(q.client || '天使城居民')}</div>
                <div>${esc(q.lore || '')}</div>
              </div>
              <div>
                <div style="font-size:12px;font-weight:800;color:#9c6309;">全額 EXP +${fullExp.toLocaleString()} • ${esc(q.rewardText)}</div>
                <div class="sq-progress"><div class="sq-progress-fill" style="width:${pct}%"></div></div>
              </div>
            </div>`;
        }).join('')}
      `;
    }).join('');

    const g = s ? getGoalStatus(s, this.lastHud?.mapId || 'angel_city') : { title: '前往天使城', detail: '', btnText: '自動尋路' };
    const mainHtml = `
      <div class="board-hero-card">
        <div style="font-size:13px;font-weight:800;color:#1472b8;margin-bottom:4px;">當前主線章節目標</div>
        <div style="font-size:16px;font-weight:900;color:#2a2135;">${esc(g.title)}</div>
        <div style="font-size:13.5px;color:#5c506b;margin:5px 0 8px;">${esc(g.detail || '')}</div>
        <div class="quest-lore-box" style="margin-bottom:10px;">
          <div class="quest-lore-client">終極誓言</div>
          <div>穿越六大浮空島嶼升至 <strong>Lv.60</strong>、集齊 <strong>${s?.angelSeals || 0}/${REQUIRED_SEALS} 枚天使聖印</strong>，並於祭風聖光祭壇解放「真．黃金熾天使波利王」。</div>
        </div>
        <button id="main-goal-nav-btn" class="btn-primary" style="width:100%;" type="button">${esc(g.btnText || '自動尋路')}</button>
      </div>
    `;

    const npc = this.activeModalPayload?.npc;
    const talkHtml = npc?.talkScene ? `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
        <span style="font-size:13px;font-weight:900;color:#1472b8;">${esc(npc.name)}</span>
        <button id="sq-talk-npc-btn" class="btn-secondary" style="min-height:32px;padding:3px 10px;font-size:12px;" type="button">傾偈劇情</button>
      </div>` : '';

    const body = this._wrapModal(SVG_ICONS.questScroll, '委託板與地域支線', `
      ${talkHtml}
      <div class="album-tabs">
        <button class="album-tab ${tab === 'board' ? 'active' : ''}" data-sqtab="board" type="button">委託板 (${bDone}/${bMax})</button>
        <button class="album-tab ${tab === 'regional' ? 'active' : ''}" data-sqtab="regional" type="button">地域支線 (${doneCount}/${SIDE_QUESTS.length})</button>
        <button class="album-tab ${tab === 'main' ? 'active' : ''}" data-sqtab="main" type="button">主線進度</button>
      </div>
      ${tab === 'board' ? boardHtml : tab === 'regional' ? regionalHtml : mainHtml}
    `);

    body.querySelector('#sq-talk-npc-btn')?.addEventListener('click', () => this.cb.onTalkToNpcStory?.(npc.id));

    body.querySelectorAll('[data-sqtab]').forEach((btn) => {
      btn.addEventListener('click', () => { this.sideModalTab = btn.dataset.sqtab; this._renderSideQuestsModal(); });
    });
    body.querySelectorAll('[data-sq-claim]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onClaimSideQuest?.(btn.dataset.sqClaim));
    });
    body.querySelectorAll('[data-sq-nav]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onNavigateSideQuest?.('side', btn.dataset.sqNav));
    });
    body.querySelector('#board-claim-btn')?.addEventListener('click', () => this.cb.onClaimBoardQuest?.());
    body.querySelector('#board-nav-btn')?.addEventListener('click', () => this.cb.onNavigateSideQuest?.('board', null));
    body.querySelector('#board-reroll-btn')?.addEventListener('click', () => this.cb.onRerollBoardQuest?.());
    body.querySelector('#main-goal-nav-btn')?.addEventListener('click', () => { this.closeModal(); this.cb.onGoalNavigate?.(); });
  }

  // ----- 5×6 格仔背囊（裝備背囊｜道具材料｜換裝皮膚） -----
  _renderBagModal() {
    const s = this.lastSave;
    const eq = s?.equipped || {};
    const bag = s?.bag || [];
    const tab = this.bagTab || 'equip';

    let contentHtml = '';
    if (tab === 'equip') {
      if (!bag.some((it) => it.uid === this.selectedBagUid)) {
        this.selectedBagUid = bag[0]?.uid || null;
      }
      const selItem = bag.find((it) => it.uid === this.selectedBagUid) || null;

      const slotsHtml = Array.from({ length: BAG_LIMIT }).map((_, i) => {
        const it = bag[i];
        if (!it) return `<div class="inv-slot empty"></div>`;
        const rm = RARITY_META[it.rarity || 'common'];
        const curEq = eq[it.slot];
        const isUp = curEq ? (it.power || 0) > (curEq.power || 0) : true;
        const sel = it.uid === this.selectedBagUid ? 'selected' : '';
        return `
          <button class="inv-slot rarity-${it.rarity || 'common'} ${sel}" style="border-color:${rm.inkColor || '#cfa24f'};" data-bag-uid="${esc(it.uid)}" type="button" title="${esc(it.name)}">
            ${isUp ? `<span class="inv-slot-up">▲</span>` : ''}
            ${getItemIconSvg(it)}
            <span class="inv-slot-badge">Lv.${it.lv}</span>
          </button>`;
      }).join('');

      let inspHtml = `<div class="inv-inspector" style="text-align:center;color:#5c506b;">${bag.length === 0 ? '背囊空空如也～出去打怪或去村落裝備商逛逛吧！' : '點擊上方任意格仔檢視裝備屬性'}</div>`;
      if (selItem) {
        const rm = RARITY_META[selItem.rarity || 'common'];
        const curEq = eq[selItem.slot];
        const delta = (selItem.power || 0) - (curEq?.power || 0);
        const deltaTxt = delta > 0 ? `<span style="color:#15803d;font-weight:900;">戰力 +${delta}</span>` : delta < 0 ? `<span style="color:#c4304b;font-weight:900;">戰力 ${delta}</span>` : `<span style="color:#5c506b;">戰力持平</span>`;
        const stats = [
          selItem.atk ? `攻+${selItem.atk}` : '',
          selItem.def ? `防+${selItem.def}` : '',
          selItem.hp ? `HP+${selItem.hp}` : '',
          selItem.mp ? `MP+${selItem.mp}` : '',
          selItem.crit ? `爆+${Math.round(selItem.crit * 100)}%` : '',
        ].filter(Boolean).join('・');
        inspHtml = `
          <div class="inv-inspector">
            <div class="inv-insp-head">
              <div class="inv-insp-icon" style="border-color:${rm.inkColor || '#cfa24f'};">${getItemIconSvg(selItem)}</div>
              <div style="min-width:0;flex:1;">
                <div style="font-size:14.5px;font-weight:900;color:${rm.inkColor || '#2a2135'};">[${rm.label}] ${esc(selItem.name)}</div>
                <div style="font-size:12px;color:#5c506b;">${SLOT_LABELS[selItem.slot]} Lv.${selItem.lv}・${stats}</div>
                <div style="font-size:12px;margin-top:2px;">戰力 ${selItem.power}（${deltaTxt}）${selItem.slot === 'weapon' && (s?.enhance || 0) > 0 ? ` • 繼承 +${s.enhance}` : ''}</div>
              </div>
            </div>
            <div class="inv-insp-actions">
              <button class="btn-primary" style="flex:1;min-height:38px;" data-eq-now="${esc(selItem.uid)}" type="button">裝備</button>
              <button class="btn-secondary" style="min-height:38px;" data-sell-now="${esc(selItem.uid)}" type="button">出售 +${rm.sellGold}金</button>
            </div>
          </div>`;
      }

      contentHtml = `
        <div class="bag-top-slots">
          ${['weapon', 'armor', 'accessory'].map((slot) => {
            const it = eq[slot];
            const rm = RARITY_META[it?.rarity || 'common'];
            const plus = slot === 'weapon' && (s?.enhance || 0) > 0 ? ` +${s.enhance}` : '';
            return `
              <div class="eq-square-slot" style="border-color:${rm.inkColor || '#cfa24f'};">
                ${getItemIconSvg(it || { slot })}
                <div class="eq-slot-lbl">${SLOT_LABELS[slot]}${plus}</div>
                <div class="eq-slot-name" style="color:${rm.inkColor || '#2a2135'};">${esc(it ? it.name : '空')}</div>
                <div class="eq-slot-pow">戰力 ${it?.power || 0}</div>
              </div>`;
          }).join('')}
        </div>
        <div class="bag-grid">${slotsHtml}</div>
        ${inspHtml}
        <div style="display:flex;gap:8px;">
          <button id="bag-equip-best" class="btn-primary" style="flex:1;min-height:40px;" type="button">一鍵最強</button>
          <button id="bag-salvage" class="btn-secondary" style="flex:1;min-height:40px;" type="button">分解/餵小翼</button>
        </div>
      `;
    } else if (tab === 'items') {
      const items = [
        { key: 'redPot', name: '生命紅水', count: s?.redPotions || 0, icon: ITEM_ICONS.item_redpot, desc: '立即回復 42% HP + 95。', actLabel: '飲用紅水', act: 'use_red' },
        { key: 'bluePot', name: '魔力藍水', count: s?.bluePotions || 0, icon: ITEM_ICONS.item_bluepot, desc: '立即回復 55% MP + 65。', actLabel: '飲用藍水', act: 'use_blue' },
        { key: 'petTreat', name: '小翼甜心糖', count: s?.petTreats || 0, icon: ITEM_ICONS.item_pet_treat, desc: '餵食小翼立即獲得 +120 寵物經驗。', actLabel: '餵食小翼', act: 'feed_treat' },
        { key: 'stone', name: '祝福強化石', count: s?.stones || 0, icon: ITEM_ICONS.item_stone, desc: '武器 +1～+10 衝裝淬鍊必備材料。', actLabel: '前往衝裝', act: 'open_forge' },
        { key: 'scroll', name: '防爆守護卷', count: s?.scrolls || 0, icon: ITEM_ICONS.item_scroll, desc: '+5 以上衝裝防止失敗降級。', actLabel: '前往衝裝', act: 'open_forge' },
        { key: 'seal', name: '天使聖印', count: `${s?.angelSeals || 0}/${REQUIRED_SEALS}`, icon: ITEM_ICONS.item_seal, desc: '集齊 3 枚即可挑戰終章覺醒！', actLabel: '查看目標', act: 'open_quests' },
      ];
      const sel = items.find((x) => x.key === this.selectedItemKey) || items[0];
      contentHtml = `
        <div class="bag-grid">
          ${items.map((x) => `
            <button class="inv-slot ${x.key === sel.key ? 'selected' : ''}" data-item-key="${x.key}" type="button">
              ${x.icon}
              <span class="inv-slot-badge">×${x.count}</span>
            </button>`).join('')}
        </div>
        <div class="inv-inspector">
          <div class="inv-insp-head">
            <div class="inv-insp-icon">${sel.icon}</div>
            <div style="min-width:0;flex:1;">
              <div style="font-size:15px;font-weight:900;color:#2a2135;">${esc(sel.name)} <span style="font-size:12.5px;color:#9c6309;">持有 ${sel.count}</span></div>
              <div style="font-size:12.5px;color:#5c506b;margin-top:2px;">${esc(sel.desc)}</div>
            </div>
          </div>
          <div class="inv-insp-actions">
            <button class="btn-primary" style="flex:1;min-height:40px;" data-item-act="${sel.act}" type="button">${esc(sel.actLabel)}</button>
          </div>
        </div>
      `;
    } else {
      contentHtml = this._buildWardrobeHtml();
    }

    const body = this._wrapModal(SVG_ICONS.bag, `背囊 (${bag.length}/${BAG_LIMIT})`, `
      <div class="album-tabs">
        <button class="album-tab ${tab === 'equip' ? 'active' : ''}" data-btab="equip" type="button">裝備背囊</button>
        <button class="album-tab ${tab === 'items' ? 'active' : ''}" data-btab="items" type="button">道具材料</button>
        <button class="album-tab ${tab === 'skins' ? 'active' : ''}" data-btab="skins" type="button">專屬時裝</button>
      </div>
      ${contentHtml}
    `);

    body.querySelectorAll('[data-btab]').forEach((btn) => {
      btn.addEventListener('click', () => { this.bagTab = btn.dataset.btab; this._renderBagModal(); });
    });
    body.querySelectorAll('[data-bag-uid]').forEach((btn) => {
      btn.addEventListener('click', () => { this.selectedBagUid = btn.dataset.bagUid; this._renderBagModal(); });
    });
    body.querySelector('[data-eq-now]')?.addEventListener('click', (e) => {
      this.cb.onEquipItem?.(e.currentTarget.dataset.eqNow);
      this._renderBagModal();
    });
    body.querySelector('[data-sell-now]')?.addEventListener('click', (e) => {
      this.cb.onSellBagItem?.(e.currentTarget.dataset.sellNow);
    });
    body.querySelector('#bag-equip-best')?.addEventListener('click', () => { this.cb.onEquipBest?.(); this._renderBagModal(); });
    body.querySelector('#bag-salvage')?.addEventListener('click', () => { this.cb.onSalvageBag?.(); this._renderBagModal(); });
    body.querySelectorAll('[data-item-key]').forEach((btn) => {
      btn.addEventListener('click', () => { this.selectedItemKey = btn.dataset.itemKey; this._renderBagModal(); });
    });
    body.querySelector('[data-item-act]')?.addEventListener('click', (e) => {
      const a = e.currentTarget.dataset.itemAct;
      if (a === 'use_red') { this.cb.onUseRedPotion?.(); this._renderBagModal(); }
      else if (a === 'use_blue') { this.cb.onUseBluePotion?.(); this._renderBagModal(); }
      else if (a === 'feed_treat') { this.cb.onFeedPetTreat?.(); this._renderBagModal(); }
      else if (a === 'open_forge') this.openModal('forge');
      else if (a === 'open_quests') this.openModal('side_quests');
    });
    this._bindWardrobeEvents(body);
  }

  _buildWardrobeHtml() {
    const s = this.lastSave;
    const clsId = s?.classId || 'maid';
    const clsName = CLASSES[clsId]?.name || '冒險者';
    const owned = new Set(s?.skins?.owned || []);
    if (s?.awakened) owned.add(getSeraphimOutfitId(clsId));

    const equippedId = normalizeEquippedOutfit(clsId, s?.skins?.equipped);
    const activeId = normalizeEquippedOutfit(clsId, this.wardrobePreviewOutfitId || equippedId);
    const activeOutfit = getOutfitItem(clsId, activeId);
    const isPreviewingDiff = activeId !== equippedId;
    const outfits = getClassOutfits(clsId);
    const bonusText = formatBonusLabel(getOutfitBonuses(clsId, activeId));
    const gold = Math.floor(s?.gold || 0);

    return `
      <div class="wardrobe-stage">
        <div class="wardrobe-canvas-wrap" id="wardrobe-stage-tap" title="點擊預覽彈跳動畫">
          <canvas id="wardrobe-preview-canvas" width="240" height="294"></canvas>
          <span class="wardrobe-tap-hint">點擊試跳預覽</span>
        </div>
        <div class="wardrobe-info">
          <div class="wardrobe-heading">${esc(clsName)}・專屬水彩時裝</div>
          <div class="wardrobe-outfit-badge">
            <span class="wardrobe-tier-pill">${esc(activeOutfit.tier)}</span>
            <span class="wardrobe-outfit-name">${esc(activeOutfit.name)}</span>
            ${isPreviewingDiff ? '<span class="wardrobe-preview-tag">試穿中</span>' : ''}
          </div>
          <div style="font-size:12px;color:var(--text-sub);line-height:1.35;">${esc(activeOutfit.desc)}</div>
          <div class="wardrobe-bonus-line">${isPreviewingDiff ? '預覽加成：' : '當前加成：'}${esc(bonusText)}</div>
          <div class="wardrobe-gold-row">
            <span>金幣：${gold.toLocaleString()}</span>
            ${isPreviewingDiff ? `<button id="wardrobe-reset-preview" class="btn-secondary" style="min-height:28px;padding:2px 8px;font-size:11.5px;" type="button">還原穿戴</button>` : ''}
          </div>
        </div>
      </div>
      <div class="skin-grid">
        ${outfits.map((it) => {
          const isOwned = owned.has(it.id) || it.price === 0;
          const isEq = equippedId === it.id;
          const isPrev = activeId === it.id && !isEq;
          const btnTxt = isEq ? '已穿戴' : isOwned ? '穿戴' : `${it.price.toLocaleString()} 金`;
          const artSrc = it.assetPath || this.classFullSprites[clsId] || this.portraits[clsId];
          return `
            <div class="skin-card ${isEq ? 'equipped' : ''} ${isPrev ? 'previewing' : ''}" data-preview-outfit="${esc(it.id)}">
              <div class="skin-art-box outfit-tall">
                <img src="${artSrc}" alt="${esc(it.name)}" />
                <span class="skin-tier-badge">${esc(it.tier)}</span>
              </div>
              <div class="skin-name">${esc(it.name)}</div>
              <div class="skin-bonus">${esc(it.bonusLabel)}</div>
              <button class="${isEq ? 'btn-secondary' : 'btn-primary'}" style="width:100%;min-height:36px;padding:3px 6px;font-size:12.5px;margin-top:auto;" data-buy-outfit="${esc(it.id)}" ${isEq ? 'disabled' : ''} type="button">${btnTxt}</button>
            </div>`;
        }).join('')}
      </div>
    `;
  }

  _startWardrobePreviewLoop() {
    this._stopWardrobeLoop();
    let lastTs = performance.now();
    const draw = (now) => {
      const cvs = this.root.querySelector('#wardrobe-preview-canvas');
      if (!cvs || !this.activeModal) {
        this.wardrobeRafId = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      this.wardrobeTime += dt;
      if (this.wardrobeHopAnim > 0) {
        this.wardrobeHopAnim = Math.max(0, this.wardrobeHopAnim - dt);
      }

      const ctx = cvs.getContext('2d');
      const w = cvs.width;
      const h = cvs.height;
      ctx.clearRect(0, 0, w, h);

      const s = this.lastSave;
      const clsId = s?.classId || 'maid';
      const equippedId = normalizeEquippedOutfit(clsId, s?.skins?.equipped);
      const previewId = normalizeEquippedOutfit(clsId, this.wardrobePreviewOutfitId || equippedId);

      const hopT = this.wardrobeHopAnim > 0 ? this.wardrobeHopAnim / 0.35 : 0;
      const hopY = Math.sin(hopT * Math.PI) * 18;
      const squashX = 1 + Math.sin(hopT * Math.PI * 2) * 0.05;
      const squashY = 1 - Math.sin(hopT * Math.PI * 2) * 0.05;

      // 腳底淡雅柔影
      ctx.fillStyle = 'rgba(130, 112, 86, 0.22)';
      ctx.beginPath();
      ctx.ellipse(w / 2, h - 22, 46 * (1 - hopY * 0.012), 12 * (1 - hopY * 0.012), 0, 0, Math.PI * 2);
      ctx.fill();

      const bob = Math.sin(this.wardrobeTime * 3.0) * 3.2;
      drawCharacterOutfit(ctx, {
        classId: clsId,
        outfitId: previewId,
        getOutfitImg: getOutfitImage,
        fallbackImg: this.assets[CLASSES[clsId]?.spriteKey],
        x: w / 2,
        y: h - 24 - bob - hopY,
        drawH: 224,
        facing: 1,
        squashX,
        squashY,
        time: this.wardrobeTime,
      });

      this.wardrobeRafId = requestAnimationFrame(draw);
    };
    this.wardrobeRafId = requestAnimationFrame(draw);
  }

  _rerenderWardrobeSurface() {
    if (this.activeModal === 'wardrobe') this._renderWardrobeModal();
    else if (this.activeModal === 'bag') this._renderBagModal();
  }

  _bindWardrobeEvents(body) {
    body.querySelector('#wardrobe-stage-tap')?.addEventListener('click', () => {
      this.wardrobeHopAnim = 0.35;
      this.audio?.playEmote?.();
    });

    body.querySelector('#wardrobe-reset-preview')?.addEventListener('click', () => {
      this.audio?.playClick?.();
      this.wardrobePreviewOutfitId = null;
      this._rerenderWardrobeSurface();
    });

    body.querySelectorAll('[data-preview-outfit]').forEach((card) => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        this.wardrobePreviewOutfitId = card.dataset.previewOutfit;
        this.wardrobeHopAnim = 0.35;
        this.audio?.playClick?.();
        this._rerenderWardrobeSurface();
      });
    });

    body.querySelectorAll('[data-buy-outfit]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.wardrobePreviewOutfitId = null;
        this.cb.onBuyOrEquipOutfit?.(btn.dataset.buyOutfit);
      });
    });

    if (body.querySelector('#wardrobe-preview-canvas')) {
      this._startWardrobePreviewLoop();
    }
  }

  _renderWardrobeModal() {
    const clsName = CLASSES[this.lastSave?.classId || 'maid']?.name || '冒險者';
    const body = this._wrapModal(SVG_ICONS.wardrobe, `${clsName}專屬時裝衣櫃`, this._buildWardrobeHtml());
    this._bindWardrobeEvents(body);
  }

  // ----- 村落裝備商／道具商彈窗 -----
  _renderEquipShopModal(npcArg) {
    const npc = npcArg || this.activeModalPayload?.npc || getVillageNpcById('ac_equip');
    const s = this.lastSave;
    const eq = s?.equipped || {};
    const bag = s?.bag || [];
    const tab = this.equipShopTab || 'buy';
    const stock = getEquipShopStock(npc?.mapId || this.lastHud?.mapId || 'angel_city');

    const buyHtml = `
      <div class="shop-grid">
        ${stock.map((it) => {
          const rm = RARITY_META[it.rarity || 'rare'];
          const cur = eq[it.slot];
          const diff = (it.power || 0) - (cur?.power || 0);
          const diffTxt = diff > 0 ? `<span style="color:#15803d;">+${diff}</span>` : `<span style="color:#786a87;">${diff}</span>`;
          const stats = [it.atk ? `攻+${it.atk}` : '', it.def ? `防+${it.def}` : '', it.hp ? `HP+${it.hp}` : '', it.mp ? `MP+${it.mp}` : ''].filter(Boolean).join(' ');
          return `
            <div class="shop-row">
              <div class="shop-icon" style="border-color:${rm.inkColor};">${getItemIconSvg(it)}</div>
              <div class="shop-meta">
                <div style="font-size:14px;font-weight:900;color:${rm.inkColor};">[${rm.label}] ${esc(it.name)}</div>
                <div style="font-size:12px;color:#5c506b;">${SLOT_LABELS[it.slot]} Lv.${it.lv}・${stats}・戰力 ${it.power} (${diffTxt})</div>
              </div>
              <button class="btn-primary" style="min-height:38px;padding:4px 10px;font-size:12.5px;" data-buy-eq="${esc(it.shopId)}" type="button">${it.price.toLocaleString()}金</button>
            </div>`;
        }).join('')}
      </div>
    `;

    const sellHtml = `
      <div style="margin-bottom:8px;">
        <button id="shop-sell-weak" class="btn-secondary" style="width:100%;" type="button">一鍵賣出普通/較弱裝備換金幣</button>
      </div>
      <div class="shop-grid">
        ${bag.length === 0 ? `<div style="text-align:center;padding:18px;color:#5c506b;">背囊目前冇可出售嘅多餘裝備。</div>` : bag.map((it) => {
          const rm = RARITY_META[it.rarity || 'common'];
          return `
            <div class="shop-row">
              <div class="shop-icon" style="border-color:${rm.inkColor};">${getItemIconSvg(it)}</div>
              <div class="shop-meta">
                <div style="font-size:14px;font-weight:900;color:${rm.inkColor};">[${rm.label}] ${esc(it.name)}</div>
                <div style="font-size:12px;color:#5c506b;">${SLOT_LABELS[it.slot]} Lv.${it.lv}・戰力 ${it.power}</div>
              </div>
              <button class="btn-secondary" style="min-height:38px;padding:4px 10px;font-size:12.5px;" data-sell-eq="${esc(it.uid)}" type="button">賣 +${rm.sellGold}金</button>
            </div>`;
        }).join('')}
      </div>
    `;

    const body = this._wrapModal(SVG_ICONS.shopEquip, npc?.name || '村落裝備商', `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px;">
        <span style="font-size:13.5px;font-weight:900;color:#9c6309;">持有金幣：${Math.floor(s?.gold || 0).toLocaleString()}</span>
        <button id="shop-talk-btn" class="btn-secondary" style="min-height:34px;padding:3px 10px;font-size:12.5px;" type="button">傾偈劇情</button>
      </div>
      <div class="album-tabs">
        <button class="album-tab ${tab === 'buy' ? 'active' : ''}" data-estab="buy" type="button">購買裝備</button>
        <button class="album-tab ${tab === 'sell' ? 'active' : ''}" data-estab="sell" type="button">出售背囊 (${bag.length})</button>
      </div>
      ${tab === 'buy' ? buyHtml : sellHtml}
    `);

    body.querySelector('#shop-talk-btn')?.addEventListener('click', () => this.cb.onTalkToNpcStory?.(npc.id));
    body.querySelectorAll('[data-estab]').forEach((btn) => {
      btn.addEventListener('click', () => { this.equipShopTab = btn.dataset.estab; this._renderEquipShopModal(npc); });
    });
    body.querySelectorAll('[data-buy-eq]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onBuyEquipItem?.(npc.mapId, btn.dataset.buyEq));
    });
    body.querySelectorAll('[data-sell-eq]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onSellBagItem?.(btn.dataset.sellEq));
    });
    body.querySelector('#shop-sell-weak')?.addEventListener('click', () => {
      this.cb.onSalvageBag?.();
      this._renderEquipShopModal(npc);
    });
  }

  _renderItemShopModal(npcArg) {
    const npc = npcArg || this.activeModalPayload?.npc || getVillageNpcById('ac_item');
    const s = this.lastSave;
    const clsId = s?.classId || 'maid';
    const stock = getItemShopStock(npc?.mapId || this.lastHud?.mapId || 'angel_city', clsId);
    const ownedOutfits = new Set(s?.skins?.owned || []);
    if (s?.awakened) ownedOutfits.add(getSeraphimOutfitId(clsId));

    const body = this._wrapModal(SVG_ICONS.shopItem, npc?.name || '村落道具商', `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:9px;">
        <span style="font-size:13.5px;font-weight:900;color:#9c6309;">持有金幣：${Math.floor(s?.gold || 0).toLocaleString()}</span>
        <button id="shop-talk-btn" class="btn-secondary" style="min-height:34px;padding:3px 10px;font-size:12.5px;" type="button">傾偈劇情</button>
      </div>
      <div class="shop-grid">
        ${stock.map((it) => {
          const isOutfit = it.kind === 'outfit';
          const alreadyOwned = isOutfit && ownedOutfits.has(it.outfitId);
          const iconHtml = isOutfit && it.previewPath
            ? `<img class="shop-outfit-img" src="${it.previewPath}" alt="${esc(it.name)}" />`
            : (ITEM_ICONS[it.iconKey] || ITEM_ICONS.item_redpot);
          return `
            <div class="shop-row">
              <div class="shop-icon">${iconHtml}</div>
              <div class="shop-meta">
                <div style="font-size:14px;font-weight:900;color:#2a2135;">${esc(it.name)}</div>
                <div style="font-size:12px;color:#5c506b;">${esc(it.desc)}</div>
              </div>
              <button class="${alreadyOwned ? 'btn-secondary' : 'btn-primary'}" style="min-height:38px;padding:4px 10px;font-size:12.5px;" data-buy-item="${esc(it.id)}" ${alreadyOwned ? 'disabled' : ''} type="button">
                ${alreadyOwned ? '已擁有' : `${it.price.toLocaleString()}金`}
              </button>
            </div>`;
        }).join('')}
      </div>
    `);

    body.querySelector('#shop-talk-btn')?.addEventListener('click', () => this.cb.onTalkToNpcStory?.(npc.id));
    body.querySelectorAll('[data-buy-item]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onBuyShopConsumable?.(npc.mapId, btn.dataset.buyItem));
    });
  }

  _renderForgeModal() {
    const s = this.lastSave;
    const enh = s?.enhance || 0;
    const isMax = enh >= 10;
    const nextCfg = isMax ? null : ENHANCE_TABLE[enh];
    const riskTxt = !nextCfg ? '已達巔峰' : nextCfg.failDrop === 0 ? '必成 100%' : `失敗降 ${nextCfg.failDrop} 級`;
    const wpn = s?.equipped?.weapon;
    const cls = CLASSES[s?.classId] || CLASSES.maid;

    const body = this._wrapModal(SVG_ICONS.forge, '鐵匠阿福・+1~+10 衝裝爐', `
      <div class="forge-stage">
        <img src="${renderOutfitPortraitDataUrl(s?.classId || 'maid', s?.skins?.equipped, this.assets[cls.spriteKey], getOutfitImage) || this.portraits[s?.classId || 'maid']}" style="width:72px;height:72px;border-radius:50%;border:2.5px solid #cfa24f;object-fit:cover;" alt="weapon preview" />
        <div class="forge-lv-big">+${enh}</div>
        <div style="font-size:15px;font-weight:900;color:#2a2135;">${esc(wpn?.name || cls.weaponName)}</div>
        <div class="milestone-row">
          <span class="ms-pill ${enh >= 5 ? 'lit' : ''}">+5 藍光</span>
          <span class="ms-pill ${enh >= 7 ? 'lit' : ''}">+7 金環</span>
          <span class="ms-pill ${enh >= 9 ? 'lit' : ''}">+9 紫炎</span>
          <span class="ms-pill ${enh >= 10 ? 'lit' : ''}">+10 天使翼</span>
        </div>
      </div>

      ${isMax ? `<div style="text-align:center;font-size:16px;font-weight:900;color:#9c6309;padding:12px;">恭喜！你已經鍛造出終極 +10 熾天使之翼！</div>` : `
        <div class="cost-grid">
          <div class="cost-pill"><span>成功率</span><strong style="color:#1472b8;">${Math.round(nextCfg.rate * 100)}%</strong></div>
          <div class="cost-pill"><span>風險</span><strong style="color:${nextCfg.failDrop ? '#c4304b' : '#157a4e'};">${riskTxt}</strong></div>
          <div class="cost-pill"><span>金幣</span><strong style="color:#9c6309;">${nextCfg.gold} / ${Math.floor(s?.gold || 0)}</strong></div>
          <div class="cost-pill"><span>強化石</span><strong style="color:#1472b8;">${nextCfg.stones} / ${s?.stones || 0}</strong></div>
        </div>

        ${nextCfg.failDrop > 0 ? `
          <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;background:#f7efff;border:1.5px solid #9d5cd6;margin-bottom:10px;cursor:pointer;color:#4a1d75;">
            <span style="font-size:13.5px;font-weight:800;">使用防爆守護卷（持有 ${s?.scrolls || 0}）</span>
            <input type="checkbox" id="forge-protect-cb" style="width:20px;height:20px;" ${this.forgeProtect && (s?.scrolls || 0) > 0 ? 'checked' : ''} ${(s?.scrolls || 0) <= 0 ? 'disabled' : ''} />
          </label>` : ''}

        ${this.forgeBusy ? `
          <div style="margin:10px 0;">
            <div style="text-align:center;font-size:14.5px;font-weight:900;color:#9c6309;margin-bottom:6px;">叮叮噹噹… 淬鍊聖光中！</div>
            <div class="bar-track" style="height:15px;"><div class="bar-fill exp" style="width:${Math.round(this.forgeProgress * 100)}%"></div></div>
          </div>` : `
          <button id="forge-go-btn" class="btn-primary" style="width:100%;min-height:48px;font-size:16px;" type="button">開始強化至 +${nextCfg.targetLv}</button>
        `}
      `}

      ${this.forgeResultMsg ? `<div style="margin-top:10px;padding:10px;border-radius:10px;background:#fff8df;border:1.5px solid var(--gold);text-align:center;font-size:14.5px;font-weight:900;color:#7a4805;">${esc(this.forgeResultMsg)}</div>` : ''}
    `);

    const cb = body.querySelector('#forge-protect-cb');
    if (cb) cb.addEventListener('change', () => { this.forgeProtect = cb.checked; });
    const goBtn = body.querySelector('#forge-go-btn');
    if (goBtn) {
      goBtn.addEventListener('click', () => {
        if (this.forgeBusy) return;
        this.cb.onStartForge?.(this.forgeProtect && (s?.scrolls || 0) > 0);
      });
    }
  }

  _renderBountyModal() {
    const d = this.lastSave?.daily;
    if (!d) return;
    const allClaimed = d.tasks.every((t) => t.claimed);
    const body = this._wrapModal(SVG_ICONS.bounty, `每日誓約懸賞 (${d.dateKey})`, `
      <div style="font-size:13.5px;color:#5c506b;margin-bottom:10px;">每日按本地日期重置。全部完成領取終極寶箱，必送 <strong style="color:#9c6309;">天使聖印 ×1 ＋ 防爆守護卷 ×1</strong>！</div>
      ${d.tasks.map((t) => {
        const done = t.progress >= t.target;
        return `
          <div class="list-card">
            <div>
              <div style="font-size:14.5px;font-weight:900;color:#2a2135;">${esc(t.label)} (${Math.min(t.progress, t.target)}/${t.target})</div>
              <div style="font-size:12.5px;color:#5c506b;">獎勵：金幣 ${t.reward.gold}・強化石 ×${t.reward.stones}</div>
            </div>
            <button class="${done && !t.claimed ? 'btn-primary' : 'btn-secondary'}" data-bounty="${t.id}" ${t.claimed || !done ? 'disabled' : ''} type="button">
              ${t.claimed ? '已領' : done ? '領取' : '進行中'}
            </button>
          </div>`;
      }).join('')}

      <div class="list-card" style="border-color:#d99616;background:#fff8df;">
        <div>
          <div style="font-size:14.5px;font-weight:900;color:#8c5a08;">✦ 每日全清誓約寶箱 ✦</div>
          <div style="font-size:12.5px;color:#5c506b;">天使聖印 ×1・防爆卷 ×1・強化石 ×5</div>
        </div>
        <button id="claim-bounty-bonus" class="${allClaimed && !d.bonusClaimed ? 'btn-primary' : 'btn-secondary'}" ${!allClaimed || d.bonusClaimed ? 'disabled' : ''} type="button">
          ${d.bonusClaimed ? '已領取' : '開啟寶箱'}
        </button>
      </div>
    `);
    body.querySelectorAll('[data-bounty]').forEach((btn) => {
      btn.addEventListener('click', () => { this.cb.onClaimBounty?.(btn.dataset.bounty); this._renderBountyModal(); });
    });
    body.querySelector('#claim-bounty-bonus').addEventListener('click', () => { this.cb.onClaimBountyBonus?.(); this._renderBountyModal(); });
  }

  _renderTowerModal() {
    const s = this.lastSave;
    const highest = s?.tower?.highestCleared || 0;
    const nextFloor = Math.min(30, highest + 1);
    const fDef = getTowerFloorDef(nextFloor);
    const canSweep = highest > 0 && s?.tower?.sweepDate !== getTodayKey();

    const body = this._wrapModal(SVG_ICONS.tower, '祭風試煉塔（30 層爬塔）', `
      <div style="padding:12px;border-radius:12px;background:var(--bg-card);border:1.5px solid var(--gold);margin-bottom:12px;text-align:center;">
        <div style="font-size:14.5px;color:#5c506b;">最高紀錄：<strong style="color:#9c6309;">第 ${highest} / 30 層</strong></div>
        <div style="font-size:20px;font-weight:900;color:#1472b8;margin:6px 0;">下一挑戰：第 ${nextFloor} 層 ${fDef.isBossFloor ? '(守關王)' : ''}</div>
        <div style="font-size:13.5px;color:#5c506b;">地貌：${esc(fDef.mapName)}・建議 Lv.${fDef.recLv}・限時 ${fDef.timeLimit} 秒</div>
        <div style="font-size:13.5px;color:#9c6309;font-weight:800;margin-top:4px;">首通獎勵：金幣 ${fDef.reward.gold}・強化石 ×${fDef.reward.stones}${fDef.reward.scrolls ? `・防爆卷 ×${fDef.reward.scrolls}` : ''}</div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button id="tower-start-btn" class="btn-primary" style="width:100%;min-height:46px;" type="button">立即挑戰第 ${nextFloor} 層</button>
        <button id="tower-sweep-btn" class="btn-secondary" style="width:100%;min-height:44px;" ${canSweep ? '' : 'disabled'} type="button">
          ${canSweep ? `每日一鍵掃蕩（第 1–${highest} 層獎勵）` : highest === 0 ? '通關第 1 層後開放每日掃蕩' : '今日已掃蕩完成'}
        </button>
      </div>
    `);
    body.querySelector('#tower-start-btn').addEventListener('click', () => { this.closeModal(); this.cb.onStartTower?.(nextFloor); });
    body.querySelector('#tower-sweep-btn').addEventListener('click', () => { this.cb.onSweepTower?.(); this._renderTowerModal(); });
  }

  _renderPetModal() {
    const pet = this.lastSave?.pet || { name: '小翼', unlocked: false, hasCrown: false, lv: 1, exp: 0, expMax: 80 };
    const bonus = getPetBonuses(pet);
    const pct = Math.min(100, (pet.exp / Math.max(1, pet.expMax)) * 100);
    const treats = this.lastSave?.petTreats || 0;
    const body = this._wrapModal(SVG_ICONS.pet, `跟尾寵物・${pet.name || '小翼'}`, `
      <div style="text-align:center;padding:14px;border-radius:14px;background:var(--bg-card);border:1.5px solid var(--cyan);margin-bottom:12px;">
        <div style="font-size:19px;font-weight:900;color:#2a2135;">${pet.unlocked ? `${esc(pet.name || '小翼')} Lv.${pet.lv}${pet.hasCrown ? '（皇冠）' : ''}` : '尚未解鎖（Lv.12 翡翠森林收編小翼）'}</div>
        <div style="font-size:13.5px;color:#1472b8;font-weight:700;margin:6px 0;">${esc(bonus.label)}</div>
        ${pet.unlocked ? `<div class="bar-track" style="height:14px;margin-top:8px;"><div class="bar-fill hp" style="width:${pct}%"></div><div class="bar-label">${pet.exp}/${pet.expMax}</div></div>` : ''}
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button id="pet-treat-btn" class="btn-primary" style="width:100%;" ${pet.unlocked && treats > 0 ? '' : 'disabled'} type="button">餵食小翼甜心糖（持有 ${treats}）</button>
        <button id="pet-feed-btn" class="btn-secondary" style="width:100%;" ${pet.unlocked ? '' : 'disabled'} type="button">一鍵分解低階裝並餵養小翼</button>
      </div>
    `);
    body.querySelector('#pet-treat-btn').addEventListener('click', () => { this.cb.onFeedPetTreat?.(); this._renderPetModal(); });
    body.querySelector('#pet-feed-btn').addEventListener('click', () => { this.cb.onSalvageBag?.(); this._renderPetModal(); });
  }

  _renderBestiaryModal() {
    const bestiary = this.lastSave?.bestiary || {};
    this._wrapModal(SVG_ICONS.book, '天使世界・怪物圖鑑', `
      <div class="bestiary-grid">
        ${BESTIARY_ORDER.map((id) => {
          const m = MOBS[id];
          const kills = bestiary[id] || 0;
          return `
            <div class="bestiary-card">
              <img src="${this.mobThumbs[m.spriteKey] || `/assets/${m.spriteKey}.png`}" alt="${esc(m.name)}" />
              <div style="font-size:13.5px;font-weight:900;color:${kills > 0 ? '#9c6309' : '#6d617a'};">${esc(m.name)}</div>
              <div style="font-size:12.5px;color:#5c506b;">Lv.${m.lv} • 討伐 ${kills}</div>
            </div>`;
        }).join('')}
      </div>
    `);
  }

  _renderAlbumModal() {
    const unlockedCgs = new Set(this.lastSave?.story?.unlockedCgs || []);
    const completed = new Set(this.lastSave?.story?.completedScenes || []);
    const tab = this.albumTab || 'cg';
    const cgContent = `
      <div class="cg-album-grid">
        ${CG_CATALOG.map((cg) => {
          const ok = unlockedCgs.has(cg.assetKey) || unlockedCgs.has(cg.id);
          const url = ok && this.cutscene ? this.cutscene.getCgUrl(cg.assetKey) : '';
          return ok
            ? `<button class="cg-card" data-cg="${esc(cg.assetKey)}" data-title="${esc(cg.title)}" type="button">
                 <div class="cg-card-thumb"><img src="${url}" alt="${esc(cg.title)}" /></div>
                 <div class="cg-card-meta">
                   <div class="cg-card-title">${esc(cg.chapter)}・${esc(cg.title)}</div>
                   <div class="cg-card-hint">點擊全屏欣賞</div>
                 </div>
               </button>`
            : `<div class="cg-card locked">
                 <div class="cg-card-thumb">${SVG_ICONS.lock}</div>
                 <div class="cg-card-meta">
                   <div class="cg-card-title">${esc(cg.chapter)}・尚未解鎖</div>
                   <div class="cg-card-hint">${esc(cg.unlockHint)}</div>
                 </div>
               </div>`;
        }).join('')}
      </div>
    `;
    const chapterContent = `
      <div>
        ${STORY_CHAPTER_LIST.map((ch) => {
          const ok = completed.has(ch.id);
          return `
            <div class="list-card">
              <div style="min-width:0;flex:1;">
                <div style="font-size:14.5px;font-weight:900;color:${ok ? '#9c6309' : '#6d617a'};">${esc(ch.chapter)}〈${esc(ch.title)}〉</div>
                <div style="font-size:12.5px;color:#5c506b;">${ok ? '已通關，可隨時重溫動畫' : '推進主線進度後解鎖'}</div>
              </div>
              <button class="${ok ? 'btn-primary' : 'btn-secondary'}" style="min-height:38px;padding:4px 11px;font-size:13px;" data-replay="${esc(ch.id)}" ${ok ? '' : 'disabled'} type="button">
                ${ok ? '重溫' : '未解鎖'}
              </button>
            </div>`;
        }).join('')}
      </div>
    `;

    const body = this._wrapModal(SVG_ICONS.album, '劇情與水彩 CG 相簿', `
      <div class="album-tabs">
        <button class="album-tab ${tab === 'cg' ? 'active' : ''}" data-atab="cg" type="button">CG 畫廊 (${unlockedCgs.size}/${CG_CATALOG.length})</button>
        <button class="album-tab ${tab === 'chapters' ? 'active' : ''}" data-atab="chapters" type="button">章節重溫</button>
      </div>
      ${tab === 'cg' ? cgContent : chapterContent}
    `);

    body.querySelectorAll('[data-atab]').forEach((btn) => {
      btn.addEventListener('click', () => { this.albumTab = btn.dataset.atab; this._renderAlbumModal(); });
    });
    body.querySelectorAll('[data-cg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.cg;
        const title = btn.dataset.title;
        const url = this.cutscene ? this.cutscene.getCgUrl(key) : `/assets/${key}.jpg`;
        const lb = document.createElement('div');
        lb.className = 'cg-lightbox';
        lb.innerHTML = `<img src="${url}" alt="${esc(title)}" /><div style="font-size:16px;font-weight:900;color:#8c5a08;">${esc(title)}</div><button class="btn-secondary" type="button">關閉預覽</button>`;
        lb.addEventListener('click', () => lb.remove());
        this.root.appendChild(lb);
      });
    });
    body.querySelectorAll('[data-replay]').forEach((btn) => {
      btn.addEventListener('click', () => this.cb.onReplayScene?.(btn.dataset.replay));
    });
  }

  _renderNetworkModal() {
    const { mode, roomCode, allPlayers } = this.lastNetwork;
    const count = Math.max(1, Object.keys(allPlayers || {}).length);
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomCode)}`;
    const body = this._wrapModal(SVG_ICONS.users, '多人連線房間', `
      <div style="padding:12px;border-radius:12px;background:var(--bg-card);border:1.5px solid var(--gold);margin-bottom:12px;">
        <div style="font-size:15px;font-weight:900;color:#9c6309;">目前房號：${esc(roomCode)}</div>
        <div style="font-size:13.5px;color:#1472b8;font-weight:700;margin-top:4px;">連線引擎：${mode === 'firebase' ? 'Firebase 即時連線' : '本地多開測試模式（開雙分頁即可測試）'}</div>
        <div style="font-size:13.5px;color:#5c506b;margin-top:4px;">房間人數：${count} 人（跨地圖玩家於【世界地圖】可見，且同步水彩時裝）</div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:10px;">
        <input id="net-room-input" class="text-input" value="${esc(roomCode)}" maxlength="12" />
        <button id="net-switch-btn" class="btn-primary" type="button">換房</button>
      </div>
      <button id="net-copy-btn" class="btn-secondary" style="width:100%;" type="button">複製邀請連結 (?room=${esc(roomCode)})</button>
    `);
    body.querySelector('#net-switch-btn').addEventListener('click', () => {
      const next = (body.querySelector('#net-room-input').value || 'ANGEL-01').trim().toUpperCase();
      this.cb.onSwitchRoom?.(next);
      this.closeModal();
    });
    body.querySelector('#net-copy-btn').addEventListener('click', () => {
      navigator.clipboard?.writeText(inviteUrl).catch(() => {});
      this.showActionToast(`已複製房間邀請連結：${roomCode}`, 'safe');
      this.addChatMessage('system', '系統', `已複製房間邀請連結：${roomCode}`);
      this.closeModal();
    });
  }

  _renderMonumentModal() {
    const s = this.lastSave;
    const list = s?.monument || [];
    this._wrapModal(SVG_ICONS.trophy, '天使城英雄碑 & 覺醒證書', `
      ${s?.awakened ? `
        <div class="cert-card" style="margin-bottom:14px;">
          <div style="font-size:13px;color:#9c6309;font-weight:800;">✦ 天使風色幻想・官方榮耀認證 ✦</div>
          <div style="font-size:23px;font-weight:900;color:#2a2135;margin:6px 0;">熾天使覺醒證書</div>
          <div style="font-size:16px;font-weight:900;color:#1472b8;">${esc(s.name)}（${esc(CLASSES[s.classId]?.name || '')}）</div>
          <div style="font-size:13.5px;color:#5c506b;margin-top:5px;">Lv.${s.lv} • 武器 +${s.enhance} • 聖印 ${s.angelSeals}/${REQUIRED_SEALS}</div>
          <div style="font-size:12.5px;color:#9c6309;margin-top:7px;">截圖即可與朋友分享你的熾天使覺醒榮耀！</div>
        </div>` : `
        <div style="padding:10px 12px;border-radius:12px;background:var(--bg-card);border:1px solid var(--gold);margin-bottom:12px;font-size:13.5px;color:#5c506b;">
          升上 <strong style="color:#9c6309;">Lv.60</strong> 並集齊 <strong style="color:#9c6309;">3 枚天使聖印</strong>，討伐祭風聖光祭壇波利王後，即可在此刻名並獲得專屬【熾天使覺醒證書】與純白聖天使皮膚！
        </div>`}
      <div style="font-size:14.5px;font-weight:900;color:#2a2135;margin-bottom:8px;">歷代刻名英雄</div>
      ${list.map((e, i) => `
        <div class="list-card monument-row">
          <div style="min-width:0;flex:1 1 auto;">
            <div style="font-size:14.5px;font-weight:900;color:#9c6309;">#${i + 1} ${esc(e.name)}</div>
            <div class="monument-meta">Lv.${e.lv} • +${e.enhance} • ${esc(e.date)}</div>
          </div>
          <span class="monument-note">${esc(e.note || '覺醒熾天使')}</span>
        </div>`).join('')}
    `);
  }

  _renderOfflineModal(rw) {
    const hrs = Math.floor(rw.minutes / 60);
    const mins = rw.minutes % 60;
    const body = this._wrapModal(SVG_ICONS.auto, '離線掛機收益結算（0.5x 減半）', `
      <div style="text-align:center;margin-bottom:12px;">
        <div style="font-size:14.5px;color:#5c506b;">離線時間：<strong style="color:#9c6309;">${hrs} 小時 ${mins} 分鐘</strong>${rw.capped ? '（已達 12h 上限）' : ''}</div>
        <div style="font-size:12.5px;color:#b87e1b;margin-top:4px;">依平衡規則，離線經驗按 0.5x 減半倍率計算</div>
      </div>
      <div class="cost-grid">
        <div class="cost-pill"><span>經驗值</span><strong style="color:#9c6309;">+${rw.exp.toLocaleString()}</strong></div>
        <div class="cost-pill"><span>金幣</span><strong style="color:#9c6309;">+${rw.gold.toLocaleString()}</strong></div>
        <div class="cost-pill"><span>強化石</span><strong style="color:#1472b8;">+${rw.stones}</strong></div>
        <div class="cost-pill"><span>紅藥水</span><strong style="color:#c4304b;">+${rw.redPotions}</strong></div>
      </div>
      ${rw.loot?.length ? `<div style="font-size:13.5px;color:#7228b8;margin-bottom:10px;text-align:center;font-weight:800;">額外獲得裝備：${rw.loot.map((l) => esc(l.name)).join('、')}</div>` : ''}
      <button id="claim-offline-btn" class="btn-primary" style="width:100%;" type="button">收下離線收益</button>
    `);
    body.querySelector('#claim-offline-btn').addEventListener('click', () => { this.cb.onClaimOffline?.(rw); this.closeModal(); });
  }

  _renderResetConfirm() {
    const body = this._wrapModal(SVG_ICONS.reset, '重設遊戲進度', `
      <div style="font-size:14.5px;line-height:1.55;margin-bottom:14px;color:#2a2135;">
        確定要徹底清除所有進度（等級、裝備、皮膚、聖印、懸賞、試煉塔、劇情 CG 紀錄），重新以 <strong>Lv.1</strong> 開始嗎？
      </div>
      <div style="display:flex;gap:10px;">
        <button id="reset-cancel" class="btn-secondary" style="flex:1;" type="button">取消</button>
        <button id="reset-confirm" class="btn-danger" style="flex:1;" type="button">確定重設</button>
      </div>
    `);
    body.querySelector('#reset-cancel').addEventListener('click', () => this.closeModal());
    body.querySelector('#reset-confirm').addEventListener('click', () => { this.closeModal(); this.cb.onResetProgress?.(); });
  }
}
