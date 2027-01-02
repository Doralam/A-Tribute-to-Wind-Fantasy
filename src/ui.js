/**
 * src/ui.js — V2.2《天使風色幻想：天空的最後誓言》
 * 高可讀性手機優先水晶介面：
 * - 左上角清晰 Lv.X 徽章＋金幣膠囊
 * - 右上角明確「世界地圖：地點 ▾」按鈕＋九宮格選單（含劇情相簿入口）
 * - 第 2 行主線章節＋最近小目標；Boss 血條旁「呼叫朋友幫推」閃爍掣
 * - 零系統原生 Emoji（全部採用 SVG_ICONS）；英雄碑日期防折行；CG 畫廊與章節重溫彈窗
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
  createPortraitDataUrl,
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
import { STORY_NPCS, STORY_CHAPTER_LIST, getGoalStatus } from './story.js';
import {
  SIDE_QUESTS,
  BOARD_MAX_DAILY,
  getSideQuestState,
  getRecommendedSideQuests,
  getSideQuestCompletionCount,
  hasSideQuestAlert,
  calcFullQuestExp,
} from './sideQuests.js';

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
    // 封面專用快取（零額外 HTTP 請求）
    this.coverBgUrl = this._makeThumb(assets.map_angel_city, 1024, 576, true);
    this.classFullSprites = {};
    for (const id of CLASS_ORDER) {
      this.classFullSprites[id] = this._makeThumb(assets[CLASSES[id].spriteKey], 220, 256, false);
    }

    this.activeModal = null;
    this.albumTab = 'cg'; // 'cg' | 'chapters'
    this.goalTab = 'main'; // 'main' | 'side'
    this.sideModalTab = 'regional'; // 'regional' | 'board'
    this._lastSideGoalSig = '';
    this.chatOpen = false;
    this.chatTab = 'normal'; // 'normal' | 'broadcast' | 'system'
    this.chatLogs = { normal: [], broadcast: [], system: [] };
    this.latestTicker = '歡迎來到天使風色幻想 V2.3！支線與委託皆給 100% 全額經驗。';
    this.broadcastTimer = null;

    this.forgeBusy = false;
    this.forgeProgress = 0;
    this.forgeProtect = false;
    this.forgeResultMsg = '';

    this.lastHud = null;
    this.lastSave = null;
    this.lastNetwork = { mode: 'local', roomCode: 'ANGEL-01', allPlayers: {} };

    this._buildHudShell();
  }

  setCutscene(cs) {
    this.cutscene = cs;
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
      } else {
        const s = Math.min((w - 6) / iw, (h - 6) / ih);
        const dw = iw * s;
        const dh = ih * s;
        ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
        return c.toDataURL('image/png');
      }
    } catch {
      return '';
    }
  }

  _buildHudShell() {
    this.root.innerHTML = `
      <div id="broadcast-banner" class="broadcast-banner hidden"></div>

      <div id="top-stack" class="top-stack hidden">
        <div class="hud-row-1">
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

          <div class="top-actions">
            <button id="btn-map" class="top-btn map-btn" type="button" aria-label="開啟世界地圖">
              <div class="top-btn-main">${SVG_ICONS.map}<span class="map-prefix-mobile">地圖：</span><span class="map-prefix-desktop">世界地圖：</span><span id="hud-map-name">天使城</span>▾</div>
              <div class="top-btn-sub"><span class="map-sub-mobile">地圖・</span><span id="hud-map-rec">Lv.1–10</span></div>
            </button>
            <button id="btn-menu" class="top-btn" type="button" aria-label="開啟選單">
              ${SVG_ICONS.menu}
              <span class="top-btn-sub">選單</span>
              <span id="menu-red-dot" class="red-dot hidden"></span>
            </button>
          </div>
        </div>

        <div class="crystal-panel goal-strip">
          <div class="goal-head-row">
            <div class="goal-mode-tabs">
              <button id="goal-tab-main" class="goal-mode-btn active" type="button">主線</button>
              <button id="goal-tab-side" class="goal-mode-btn" type="button">支線<span id="side-tab-dot" class="sky-dot hidden"></span></button>
            </div>
            <button id="btn-open-board" class="side-mini-btn" style="min-height:28px;padding:2px 9px;font-size:12px;" type="button">委託板</button>
          </div>
          <div id="goal-main-pane" class="goal-main-body">
            <div class="goal-info">
              <div id="goal-title" class="goal-title">${SVG_ICONS.seal}<span>序章：前往廣場搵鐵匠阿福報到</span></div>
              <div id="goal-sub" class="goal-sub">領取強化石 ×5</div>
              <div id="goal-pet-hook" class="pet-hook-row hidden"></div>
            </div>
            <button id="btn-goal-nav" class="goal-nav-btn" type="button">自動尋路</button>
          </div>
          <div id="goal-side-pane" class="side-mini-list hidden"></div>
        </div>

        <div id="tower-hud" class="crystal-panel tower-hud-strip hidden">
          <span id="tower-hud-text">試煉塔 第 1 層 • 剩 60s</span>
          <button id="btn-tower-exit" class="btn-secondary" style="min-height:36px;padding:4px 10px;" type="button">離開</button>
        </div>

        <div id="boss-panel" class="crystal-panel boss-bar-panel hidden">
          <div class="boss-bar-head">
            <span id="boss-name" style="display:inline-flex;align-items:center;gap:4px;">${SVG_ICONS.skull} Boss</span>
            <span style="display:inline-flex;align-items:center;gap:6px;">
              <span id="boss-hp-text">0/0</span>
              <button id="btn-call-friends" class="call-friends-btn hidden" type="button">呼叫朋友幫推</button>
            </span>
          </div>
          <div class="boss-bar-track">
            <div id="boss-hp-fill" class="boss-bar-fill" style="width:100%"></div>
          </div>
        </div>

        <div class="hud-util-row">
          <button id="online-pill" class="online-pill" type="button" aria-label="複製邀請連結">
            <span class="online-dot"></span>
            <span id="online-pill-text">ANGEL-01 • 1人</span>
          </button>
          <div id="dodge-pill" class="dodge-buff-pill hidden">完美閃避 • 2×爆擊</div>
          <div id="oath-pill" class="oath-buff-pill hidden">誓言庇護 • 攻+25%</div>
          <div id="blessing-pill" class="blessing-buff-pill hidden">三人祝福 • 攻+15%</div>
        </div>

        <div id="side-toast-layer" class="side-toast-slot"></div>
      </div>

      <div id="bottom-dock" class="bottom-dock hidden">
        <div class="desktop-hint">鍵盤：WASD 移動・1/2/3 技能・Q 紅水・E 坐下・M 地圖・B 背囊・空白鍵 普攻/拾取</div>
        <div id="chat-ticker" class="chat-ticker" role="button" tabindex="0" aria-label="展開聊天室">
          ${SVG_ICONS.chat}
          <div id="chat-ticker-text" class="chat-ticker-text"></div>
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

    this.root.querySelector('#btn-map').addEventListener('click', () => this.openModal('world_map'));
    this.root.querySelector('#btn-menu').addEventListener('click', () => this.openModal('menu'));
    this.root.querySelector('#btn-goal-nav').addEventListener('click', () => this.cb.onGoalNavigate?.());
    this.root.querySelector('#btn-tower-exit').addEventListener('click', () => this.cb.onExitTower?.());
    this.root.querySelector('#btn-call-friends').addEventListener('click', () => this.cb.onCallFriends?.());
    this.root.querySelector('#online-pill').addEventListener('click', () => this.cb.onCallFriends?.());
    this.root.querySelector('#chat-ticker').addEventListener('click', () => this.toggleChat());

    this.root.querySelector('#goal-tab-main').addEventListener('click', () => {
      this.audio?.playClick?.();
      this.goalTab = 'main';
      if (this.lastHud) this.updateHud(this.lastHud, this.lastSave);
    });
    this.root.querySelector('#goal-tab-side').addEventListener('click', () => {
      this.audio?.playClick?.();
      this.goalTab = 'side';
      this._lastSideGoalSig = '';
      if (this.lastHud) this.updateHud(this.lastHud, this.lastSave);
    });
    this.root.querySelector('#btn-open-board').addEventListener('click', () => {
      this.sideModalTab = 'board';
      this.openModal('side_quests');
    });
    this.root.querySelector('#goal-side-pane').addEventListener('click', (e) => {
      const sqClaim = e.target.closest('[data-sq-claim]');
      if (sqClaim) { this.cb.onClaimSideQuest?.(sqClaim.dataset.sqClaim); return; }
      const sqNav = e.target.closest('[data-sq-nav]');
      if (sqNav) { this.cb.onNavigateSideQuest?.('side', sqNav.dataset.sqNav); return; }
      const bqClaim = e.target.closest('[data-bq-claim]');
      if (bqClaim) { this.cb.onClaimBoardQuest?.(); return; }
      const bqNav = e.target.closest('[data-bq-nav]');
      if (bqNav) { this.cb.onNavigateSideQuest?.('board', null); }
    });

    for (let i = 0; i < 3; i++) {
      this.root.querySelector(`#act-sk-${i}`).addEventListener('click', () => this.cb.onUseSkill?.(i));
    }
    this.root.querySelector('#act-pot').addEventListener('click', () => this.cb.onUseRedPotion?.());
    this.root.querySelector('#act-auto').addEventListener('click', () => this.cb.onToggleAutoBot?.());
    this.root.querySelector('#act-bag').addEventListener('click', () => this.openModal('bag'));
    this.root.querySelector('#act-forge').addEventListener('click', () => this.openModal('forge'));
  }

  // ----- 登入封面（經典日系奇幻天空聖都風格） -----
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

    // 輕量星塵光點與櫻花花瓣（純 CSS 動畫，零額外圖片）
    const particlesHtml = [
      { cls: 'mote', x: 8, d: 0, dur: 11, s: 5 },
      { cls: 'mote', x: 18, d: 2.4, dur: 13, s: 4 },
      { cls: 'mote', x: 32, d: 1.1, dur: 9.5, s: 6 },
      { cls: 'mote', x: 48, d: 3.7, dur: 12, s: 4 },
      { cls: 'mote', x: 64, d: 0.6, dur: 10.5, s: 6 },
      { cls: 'mote', x: 78, d: 4.1, dur: 13.5, s: 5 },
      { cls: 'mote', x: 90, d: 1.9, dur: 11.2, s: 4 },
      { cls: 'petal', x: 12, d: 0.4, dur: 14, s: 10 },
      { cls: 'petal', x: 26, d: 3.2, dur: 16, s: 9 },
      { cls: 'petal', x: 42, d: 1.8, dur: 15, s: 11 },
      { cls: 'petal', x: 58, d: 5.0, dur: 17, s: 9 },
      { cls: 'petal', x: 73, d: 2.6, dur: 13.5, s: 10 },
      { cls: 'petal', x: 86, d: 4.4, dur: 15.5, s: 8 },
      { cls: 'petal', x: 94, d: 0.9, dur: 16.5, s: 10 },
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
                    <stop offset="0%" stop-color="#fffdf0"/>
                    <stop offset="52%" stop-color="#ffe180"/>
                    <stop offset="100%" stop-color="#be7f1c"/>
                  </linearGradient>
                  <linearGradient id="cWingR" x1="1" y1="0" x2="0" y2="1">
                    <stop offset="0%" stop-color="#fffdf0"/>
                    <stop offset="52%" stop-color="#ffe180"/>
                    <stop offset="100%" stop-color="#be7f1c"/>
                  </linearGradient>
                </defs>
                <path d="M148 31 C124 8, 72 2, 16 14 C44 19, 68 23, 94 28 C64 28, 42 32, 28 40 C62 39, 96 36, 134 38 Z" fill="url(#cWingL)" stroke="#fff8d6" stroke-width="1.2"/>
                <path d="M145 36 C121 20, 82 18, 48 27 C72 30, 96 33, 126 39 Z" fill="#fff7d1" fill-opacity="0.7"/>
                <path d="M172 31 C196 8, 248 2, 304 14 C276 19, 252 23, 226 28 C256 28, 278 32, 292 40 C258 39, 224 36, 186 38 Z" fill="url(#cWingR)" stroke="#fff8d6" stroke-width="1.2"/>
                <path d="M175 36 C199 20, 238 18, 272 27 C248 30, 224 33, 194 39 Z" fill="#fff7d1" fill-opacity="0.7"/>
                <circle cx="160" cy="28" r="19" stroke="#ffe799" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="3 3"/>
                <polygon points="160,6 173,28 160,50 147,28" fill="#e5faff" stroke="#ffe385" stroke-width="1.8"/>
                <polygon points="160,13 167,28 160,43 153,28" fill="#ffffff"/>
              </svg>
            </div>
            <h1 class="cover-title-text">天使風色幻想</h1>
            <div class="cover-ribbon-sub"><span>✦ 天使城的誓言 ・ 6 大地圖・Lv.60 熾天使覺醒 ✦</span></div>
          </header>

          <div class="cover-grid">
            <section class="hero-showcase" aria-label="職業預覽舞台">
              <div class="hero-stage">
                <svg class="magic-circle-svg" viewBox="0 0 220 220" fill="none" aria-hidden="true">
                  <circle cx="110" cy="110" r="98" stroke="#ffe38a" stroke-opacity="0.58" stroke-width="1.6"/>
                  <circle cx="110" cy="110" r="88" stroke="#96e8ff" stroke-opacity="0.55" stroke-width="1.2" stroke-dasharray="6 6"/>
                  <polygon points="110,18 190,156 30,156" stroke="#ffe694" stroke-opacity="0.5" stroke-width="1.4"/>
                  <polygon points="110,202 30,64 190,64" stroke="#ffe694" stroke-opacity="0.5" stroke-width="1.4"/>
                  <circle cx="110" cy="110" r="52" stroke="#fff3c4" stroke-opacity="0.48" stroke-width="1.2"/>
                </svg>
                <div class="hero-aura-glow" aria-hidden="true"></div>
                <img id="cover-hero-sprite" class="cover-hero-sprite" src="${this.classFullSprites[selectedClass] || this.portraits[selectedClass]}" alt="${esc(cls.name)}" draggable="false" />
              </div>
              <div id="login-class-bio" class="hero-lore-box">
                ${renderLoreHtml(cls)}
              </div>
            </section>

            <section class="cover-form-col">
              ${wasReset ? `<div class="cover-reset-note">已升級至 V2.3《天空的最後誓言》，舊存檔已重置為全新 Lv.1！</div>` : ''}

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
                  <input id="login-room" class="text-input" style="min-height:42px;" maxlength="12" value="${esc(defaultRoom || 'ANGEL-01')}" />
                  <button id="login-rand-room" class="btn-secondary" type="button" style="white-space:nowrap;">隨機房</button>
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

    // 滑鼠滾輪橫向滑動職業列
    strip.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && strip.scrollWidth > strip.clientWidth) {
        e.preventDefault();
        strip.scrollLeft += e.deltaY;
      }
    }, { passive: false });

    // 滑鼠拖曳橫向滑動（保留手機原生觸控慣性滑動唔受干擾）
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
      strip.scrollTo({
        left: Math.max(0, Math.min(maxScroll, targetLeft)),
        behavior: instant ? 'auto' : 'smooth',
      });
    };

    requestAnimationFrame(() => {
      const initialCard = cards.find((el) => el.dataset.cls === selectedClass);
      if (initialCard && selectedClass !== CLASS_ORDER[0]) {
        scrollCardIntoStrip(initialCard, true);
      }
      updateNavArrows();
    });

    cards.forEach((card) => {
      card.addEventListener('click', (e) => {
        if (dragged) {
          dragged = false;
          e.preventDefault();
          return;
        }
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
        if (bioBox && c) {
          bioBox.innerHTML = renderLoreHtml(c);
        }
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
      this.root.querySelector('#top-stack').classList.remove('hidden');
      this.root.querySelector('#bottom-dock').classList.remove('hidden');
      this.cb.onEnterGame?.({ name, classId: selectedClass, roomCode });
    });
  }

  // ----- HUD 刷新 -----
  updateHud(hud, save) {
    this.lastHud = hud;
    if (save) this.lastSave = save;
    const s = this.lastSave;

    const av = this.root.querySelector('#hud-avatar');
    if (av && av.getAttribute('src') !== this.portraits[hud.classId]) {
      av.src = this.portraits[hud.classId] || '';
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
    this.root.querySelector('#hud-map-rec').textContent = hud.tower?.active ? `試煉塔${hud.tower.floor}F` : hud.recText;

    const sideAlert = hasSideQuestAlert(s);
    const redDot = this.root.querySelector('#menu-red-dot');
    redDot.classList.toggle('hidden', !(hasRedDotAlert(s) || sideAlert));
    const bagDot = this.root.querySelector('#bag-red-dot');
    if (bagDot) bagDot.classList.toggle('hidden', !hasBetterGearInBag(s));
    const sideTabDot = this.root.querySelector('#side-tab-dot');
    if (sideTabDot) sideTabDot.classList.toggle('hidden', !sideAlert);

    const onlineTxt = this.root.querySelector('#online-pill-text');
    if (onlineTxt) {
      onlineTxt.textContent = `${this.lastNetwork.roomCode || 'ANGEL-01'} • ${hud.onlineCount || 1}人`;
    }

    // 第 2 行目標條（主線 / 支線切換）
    const mainTabBtn = this.root.querySelector('#goal-tab-main');
    const sideTabBtn = this.root.querySelector('#goal-tab-side');
    const mainPane = this.root.querySelector('#goal-main-pane');
    const sidePane = this.root.querySelector('#goal-side-pane');
    const isSide = this.goalTab === 'side';
    mainTabBtn?.classList.toggle('active', !isSide);
    sideTabBtn?.classList.toggle('active', isSide);
    mainPane?.classList.toggle('hidden', isSide);
    sidePane?.classList.toggle('hidden', !isSide);

    if (s) {
      if (!isSide) {
        const g = getGoalStatus(s, hud.mapId);
        const gt = this.root.querySelector('#goal-title');
        gt.innerHTML = `${SVG_ICONS.seal}<span>${esc(g.title)}</span>`;
        const gs = this.root.querySelector('#goal-sub');
        if (gs) gs.textContent = g.detail || '';
        const hookEl = this.root.querySelector('#goal-pet-hook');
        if (hookEl) {
          if (g.petHook) {
            hookEl.classList.remove('hidden');
            hookEl.innerHTML = `${SVG_ICONS.petSilhouette}<span>救出小翼：Lv.${g.petHook.lv} / ${g.petHook.targetLv}</span>`;
          } else {
            hookEl.classList.add('hidden');
          }
        }
        const btn = this.root.querySelector('#btn-goal-nav');
        btn.textContent = g.btnText;
        btn.classList.toggle('ready', g.ready);
      } else if (sidePane) {
        const recs = getRecommendedSideQuests(s, hud.mapId);
        const sig = JSON.stringify(recs.map((r) => [r.kind, r.quest.id, r.status, r.progress, r.target]));
        if (sig !== this._lastSideGoalSig) {
          this._lastSideGoalSig = sig;
          if (recs.length === 0) {
            sidePane.innerHTML = `<div class="side-mini-row"><div class="side-mini-meta"><div class="side-mini-title">當前支線與今日委託已全部完成！</div></div></div>`;
          } else {
            sidePane.innerHTML = recs.map((r) => {
              const pct = Math.min(100, Math.round((r.progress / Math.max(1, r.target)) * 100));
              const isReady = r.status === 'ready';
              const tag = r.kind === 'board' ? '[委託]' : '[支線]';
              const btnAttr = r.kind === 'board'
                ? (isReady ? 'data-bq-claim="1"' : 'data-bq-nav="1"')
                : (isReady ? `data-sq-claim="${esc(r.quest.id)}"` : `data-sq-nav="${esc(r.quest.id)}"`);
              return `
                <div class="side-mini-row">
                  <div class="side-mini-meta">
                    <div class="side-mini-title">${tag} ${esc(r.quest.title)} (${Math.min(r.progress, r.target)}/${r.target})</div>
                    <div class="side-mini-bar"><div style="width:${pct}%"></div></div>
                  </div>
                  <button class="side-mini-btn ${isReady ? 'claim' : ''}" ${btnAttr} type="button">${isReady ? '領獎' : '尋路'}</button>
                </div>`;
            }).join('');
          }
        }
      }
    }

    // 第 3 行：試煉塔倒數／Boss 血條／完美閃避／誓言庇護／三人祝福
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
          ? `剩餘 ${bp.countdownSec}s • ${bp.hp}/${bp.maxHp}`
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
    } else {
      dodgePill.classList.add('hidden');
    }

    const oathPill = this.root.querySelector('#oath-pill');
    if (oathPill) {
      if (hud.oathBuffSec > 0) {
        oathPill.classList.remove('hidden');
        oathPill.textContent = `誓言庇護 攻+25% (${hud.oathBuffSec.toFixed(1)}s)`;
      } else {
        oathPill.classList.add('hidden');
      }
    }

    const blessPill = this.root.querySelector('#blessing-pill');
    if (blessPill) {
      if (hud.blessingBuffSec > 0) {
        blessPill.classList.remove('hidden');
        blessPill.textContent = `三人祝福 攻+15% (${Math.ceil(hud.blessingBuffSec / 60)}m)`;
      } else {
        blessPill.classList.add('hidden');
      }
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

    this.root.querySelector('#pot-count').textContent = hud.redPotions;
    const autoBtn = this.root.querySelector('#act-auto');
    autoBtn.classList.toggle('auto-on', Boolean(hud.autoBot));
    this.root.querySelector('#auto-half-pill').classList.toggle('hidden', !hud.autoBot);
    this.root.querySelector('#chat-ticker-text').textContent = this.latestTicker;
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

  // ----- 聊天與廣播（全 SVG，零原生 Emoji） -----
  addChatMessage(tab, sender, text) {
    const line = sender ? `${sender}：${text}` : text;
    this.chatLogs[tab] = this.chatLogs[tab] || [];
    this.chatLogs[tab].push({ sender, text, ts: new Date().toTimeString().slice(0, 5) });
    if (this.chatLogs[tab].length > 50) this.chatLogs[tab].shift();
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
    const sheet = this.root.querySelector('#chat-sheet');
    sheet.classList.toggle('hidden', !this.chatOpen);
    if (this.chatOpen) this._renderChatSheet();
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
        ${logs.length === 0 ? `<div style="color:#9eb6db;">暫時未有訊息</div>` : logs.map((m) => `<div><span style="color:#9bb6de;">[${m.ts}]</span> ${m.sender ? `<strong style="color:#ffe599;">${esc(m.sender)}：</strong>` : ''}${esc(m.text)}</div>`).join('')}
      </div>
      <div class="emote-row">
        ${EMOTES.map((e) => `<button class="emote-btn" data-emote="${e.id}" type="button" title="${esc(e.label)}" aria-label="${esc(e.label)}">${SVG_ICONS[e.svgKey] || ''}</button>`).join('')}
      </div>
      <div class="chat-input-row">
        <input id="chat-input" class="text-input" style="min-height:44px;font-size:15px;" maxlength="60" placeholder="同朋友傾偈…" />
        <button id="chat-send-btn" class="btn-primary" style="min-height:44px;padding:0 14px;" type="button">發送</button>
      </div>
    `;
    const logBox = sheet.querySelector('#chat-log-box');
    logBox.scrollTop = logBox.scrollHeight;

    sheet.querySelector('#chat-close-btn').addEventListener('click', () => this.toggleChat(false));
    sheet.querySelectorAll('.chat-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.chatTab = btn.dataset.tab;
        this._renderChatSheet();
      });
    });
    sheet.querySelectorAll('.emote-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onSendEmote?.(btn.dataset.emote);
      });
    });
    const send = () => {
      const inp = sheet.querySelector('#chat-input');
      const txt = (inp?.value || '').trim();
      if (!txt) return;
      inp.value = '';
      this.cb.onSendChat?.(txt);
    };
    sheet.querySelector('#chat-send-btn').addEventListener('click', send);
    sheet.querySelector('#chat-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') send();
    });
  }

  // ----- 彈窗系統 -----
  openModal(name, payload = null) {
    this.audio?.playClick?.();
    this.activeModal = name;
    this.chatOpen = false;
    this.root.querySelector('#chat-sheet').classList.add('hidden');
    this.renderActiveModal(payload);
  }

  closeModal() {
    this.activeModal = null;
    this.forgeBusy = false;
    this.root.querySelector('#modal-layer').innerHTML = '';
  }

  refreshModalIfOpen(name) {
    if (this.activeModal === name) this.renderActiveModal();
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
    const body = this._wrapModal(SVG_ICONS.map, '世界地圖傳送（6 大獨立生態）', `
      <div class="world-map-list">
        ${MAP_ORDER.map((id) => {
          const m = MAPS[id];
          const mobNames = Array.from(new Set(m.mobSpawns.map((sp) => MOBS[sp.type]?.name).filter(Boolean))).join('、');
          const hereFriends = peers.filter((p) => (p.mapId || 'angel_city') === id);
          const warn = (this.lastSave?.lv || 1) < m.recMinLv ? 'color:#ff9ea8;' : 'color:#8ceeff;';
          return `
            <div class="map-card ${id === curMap ? 'current' : ''}">
              <img class="map-thumb" src="${this.mapThumbs[id] || `/assets/${m.bgKey}.jpg`}" alt="${esc(m.shortName)}" />
              <div class="map-meta">
                <div class="map-name">${esc(m.shortName)} <span style="font-size:13px;${warn}">(${esc(m.recText)})</span></div>
                <div class="map-sub">${esc(mobNames)}${m.hasBoss ? '、世界王' : ''}</div>
                ${hereFriends.length ? `<span class="friend-pill">${SVG_ICONS.users} ${hereFriends.length} 位朋友喺度</span>` : ''}
              </div>
              <button class="btn-primary" style="min-height:44px;padding:6px 11px;font-size:14px;white-space:nowrap;" data-tp="${id}" type="button">${id === curMap ? '身處此地' : '傳送'}</button>
            </div>`;
        }).join('')}
      </div>
    `);
    body.querySelectorAll('[data-tp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onTeleportMap?.(btn.dataset.tp);
        this.closeModal();
      });
    });
  }

  _renderMenuDrawer() {
    const s = this.lastSave;
    const bountyDot = canClaimAnyBounty(s);
    const sideDot = hasSideQuestAlert(s);
    const sweepDot = s?.tower?.highestCleared > 0 && s?.tower?.sweepDate !== getTodayKey();
    const muted = this.audio?.isMuted?.();
    const body = this._wrapModal(SVG_ICONS.menu, '天使城選單', `
      <div style="margin-bottom:10px;padding:8px 12px;border-radius:10px;background:rgba(18,34,68,0.85);border:1px solid rgba(230,196,116,0.45);display:flex;justify-content:space-between;font-size:14px;">
        <span>金幣：<strong style="color:#ffd966;">${Math.floor(s?.gold || 0).toLocaleString()}</strong></span>
        <span>強化石：<strong style="color:#78dcff;">${s?.stones || 0}</strong></span>
        <span>防爆卷：<strong style="color:#d9a6ff;">${s?.scrolls || 0}</strong></span>
      </div>
      <div class="menu-grid">
        <button class="menu-tile" data-act="side_quests" type="button">${SVG_ICONS.questScroll}<span>支線／委託</span>${sideDot ? '<span class="tile-sky-dot"></span>' : ''}</button>
        <button class="menu-tile" data-act="album" type="button">${SVG_ICONS.album}<span>劇情相簿</span></button>
        <button class="menu-tile" data-act="bounty" type="button">${SVG_ICONS.bounty}<span>每日懸賞</span>${bountyDot ? '<span class="red-dot"></span>' : ''}</button>
        <button class="menu-tile" data-act="tower" type="button">${SVG_ICONS.tower}<span>試煉塔</span>${sweepDot ? '<span class="red-dot"></span>' : ''}</button>
        <button class="menu-tile" data-act="pet" type="button">${SVG_ICONS.pet}<span>小翼寵物</span></button>
        <button class="menu-tile" data-act="bestiary" type="button">${SVG_ICONS.book}<span>怪物圖鑑</span></button>
        <button class="menu-tile" data-act="network" type="button">${SVG_ICONS.users}<span>連線房間</span></button>
        <button class="menu-tile" data-act="sound" type="button">${muted ? SVG_ICONS.soundOff : SVG_ICONS.soundOn}<span>${muted ? '開啟音效' : '靜音開關'}</span></button>
        <button class="menu-tile" data-act="monument" type="button">${SVG_ICONS.trophy}<span>英雄碑</span></button>
        <button class="menu-tile" data-act="sit" type="button">${SVG_ICONS.wing}<span>坐下回魔</span></button>
        <button class="menu-tile" data-act="reset" type="button" style="grid-column:span 2;min-height:78px;flex-direction:row;">${SVG_ICONS.reset}<span style="color:#ff9db0;">重設進度</span></button>
      </div>
    `);
    body.querySelectorAll('.menu-tile').forEach((btn) => {
      btn.addEventListener('click', () => {
        const a = btn.dataset.act;
        if (a === 'sound') { this.audio?.toggleMute?.(); this._renderMenuDrawer(); return; }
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
    const tab = this.sideModalTab || 'regional';

    const regionalHtml = MAP_ORDER.map((mId) => {
      const list = SIDE_QUESTS.filter((q) => q.mapId === mId);
      if (!list.length) return '';
      const mapLabel = MAPS[mId]?.shortName || mId;
      return `
        <div class="sq-map-head">${esc(mapLabel)}</div>
        ${list.map((q) => {
          const st = getSideQuestState(s, q);
          const pct = Math.min(100, Math.round((st.progress / Math.max(1, q.target)) * 100));
          const fullExp = calcFullQuestExp(s?.lv || 1, q.expPct);
          let actionHtml = '';
          if (st.status === 'done') {
            actionHtml = `<button class="btn-secondary" style="min-height:40px;padding:4px 10px;" disabled type="button">已完成</button>`;
          } else if (st.status === 'locked') {
            actionHtml = `<button class="btn-secondary" style="min-height:40px;padding:4px 10px;" disabled type="button">Lv.${q.unlockLv}</button>`;
          } else if (st.status === 'ready') {
            actionHtml = `<button class="btn-primary" style="min-height:42px;padding:4px 12px;" data-sq-claim="${esc(q.id)}" type="button">領獎</button>`;
          } else {
            actionHtml = `<button class="side-mini-btn" style="min-height:42px;padding:4px 12px;" data-sq-nav="${esc(q.id)}" type="button">尋路</button>`;
          }
          return `
            <div class="sq-card ${st.status}">
              <div style="flex:1 1 auto;min-width:0;">
                <div style="font-size:15px;font-weight:900;color:${st.status === 'ready' ? '#ffe875' : '#e8f6ff'};">${esc(q.title)} <span style="font-size:12px;color:#8ee8ff;">(Lv.${q.unlockLv}+)</span></div>
                <div style="font-size:13px;color:#c6d9f5;margin-top:2px;">${esc(q.shortGoal)}（${Math.min(st.progress, q.target)}/${q.target}）</div>
                <div style="font-size:12px;color:#ffd966;margin-top:2px;">全額 EXP +${fullExp.toLocaleString()} • ${esc(q.rewardText)}</div>
                <div class="sq-progress"><div class="sq-progress-fill" style="width:${pct}%"></div></div>
              </div>
              ${actionHtml}
            </div>`;
        }).join('')}
      `;
    }).join('');

    const bq = bqState.active;
    const bqPct = bq ? Math.min(100, Math.round((bq.progress / Math.max(1, bq.target)) * 100)) : 100;
    const bqReady = bq && bq.progress >= bq.target;
    const bqExp = bq ? calcFullQuestExp(s?.lv || 1, bq.expPct || 0.11) : 0;

    const boardHtml = `
      <div class="board-hero-card">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
          <span style="font-size:15px;font-weight:900;color:#8ee8ff;">冒險者每日委託板 (${esc(bqState.dateKey)})</span>
          <span style="font-size:14px;font-weight:900;color:#ffe599;">${bDone}/${bMax}</span>
        </div>
        ${bDone >= bMax || !bq ? `
          <div style="text-align:center;padding:18px 8px;color:#d6f5ff;font-size:15px;font-weight:800;">
            今日 ${bMax}/${bMax} 委託已全部完成！聽日重置再接新單吧～
          </div>` : `
          <div style="font-size:17px;font-weight:900;color:#ffe694;">${esc(bq.title)}</div>
          <div style="font-size:14px;color:#d6e9ff;margin-top:4px;">${esc(bq.shortGoal)}（${Math.min(bq.progress, bq.target)}/${bq.target}）</div>
          <div style="font-size:13px;color:#ffd966;margin-top:4px;">獎勵：100% 全額 EXP +${bqExp.toLocaleString()}・金幣 +${bq.gold || 0}${bq.stones ? `・強化石 ×${bq.stones}` : ''}</div>
          <div class="sq-progress" style="height:10px;margin:10px 0 12px;"><div class="sq-progress-fill" style="width:${bqPct}%"></div></div>
          <div style="display:flex;gap:8px;">
            ${bqReady
              ? `<button id="board-claim-btn" class="btn-primary" style="flex:1;" type="button">領取獎勵</button>`
              : `<button id="board-nav-btn" class="side-mini-btn" style="flex:1;min-height:46px;font-size:15px;" type="button">自動尋路</button>`}
            <button id="board-reroll-btn" class="btn-secondary" style="white-space:nowrap;" type="button">換一題</button>
          </div>
        `}
      </div>
      <div style="font-size:13px;color:#c6d9f5;line-height:1.5;">
        提示：所有支線與委託板派發嘅經驗均為 <strong style="color:#ffe599;">100% 全額數值</strong>，不受內掛 0.5x 減半影響！
      </div>
    `;

    const body = this._wrapModal(SVG_ICONS.questScroll, '地域支線與冒險者委託板', `
      <div class="album-tabs">
        <button class="album-tab ${tab === 'regional' ? 'active' : ''}" data-sqtab="regional" type="button">地圖支線 (${doneCount}/${SIDE_QUESTS.length})</button>
        <button class="album-tab ${tab === 'board' ? 'active' : ''}" data-sqtab="board" type="button">委託板 (${bDone}/${bMax})</button>
      </div>
      ${tab === 'regional' ? regionalHtml : boardHtml}
    `);

    body.querySelectorAll('[data-sqtab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.sideModalTab = btn.dataset.sqtab;
        this._renderSideQuestsModal();
      });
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
  }

  _renderBagModal() {
    const s = this.lastSave;
    const eq = s?.equipped || {};
    const bag = s?.bag || [];
    const body = this._wrapModal(SVG_ICONS.bag, `三格裝備背囊 (${bag.length}/${BAG_LIMIT})`, `
      <div class="equip-slots">
        ${['weapon', 'armor', 'accessory'].map((slot) => {
          const it = eq[slot];
          const rm = RARITY_META[it?.rarity || 'common'];
          const plus = slot === 'weapon' && (s?.enhance || 0) > 0 ? ` +${s.enhance}` : '';
          return `
            <div class="slot-card" style="border-color:${rm.color};">
              <div class="slot-tag">${SLOT_LABELS[slot]}</div>
              <div class="slot-item-name" style="color:${rm.color};">${esc(it ? it.name : '未裝備')}${plus}</div>
              <div style="font-size:13px;color:#c6d9f5;">戰力 ${it?.power || 0}</div>
            </div>`;
        }).join('')}
      </div>

      <div style="display:flex;gap:8px;margin-bottom:12px;">
        <button id="bag-equip-best" class="btn-primary" style="flex:1;" type="button">一鍵裝備最強</button>
        <button id="bag-salvage" class="btn-secondary" style="flex:1;" type="button">分解/餵寵物</button>
      </div>
      <div style="font-size:13px;color:#9be8ff;margin-bottom:8px;">✦ 更換武器會自動「無損繼承」目前 +${s?.enhance || 0} 強化等級</div>

      <div class="bag-list">
        ${bag.length === 0 ? `<div style="text-align:center;color:#9fb6dc;padding:18px;">背囊暫無多餘裝備，出去刷怪或打試煉塔吧！</div>` : bag.map((it) => {
          const rm = RARITY_META[it.rarity || 'common'];
          const statStr = [
            it.atk ? `攻+${it.atk}` : '',
            it.def ? `防+${it.def}` : '',
            it.hp ? `HP+${it.hp}` : '',
            it.crit ? `爆+${Math.round(it.crit * 100)}%` : '',
          ].filter(Boolean).join(' ');
          return `
            <div class="bag-row" style="border-color:${rm.color};">
              <div style="min-width:0;flex:1;">
                <div style="font-size:15px;font-weight:900;color:${rm.color};">[${rm.label}] ${esc(it.name)}</div>
                <div style="font-size:13px;color:#c6d9f5;">${SLOT_LABELS[it.slot]} Lv.${it.lv}・${statStr}・戰力 ${it.power}</div>
              </div>
              <button class="btn-primary" style="min-height:44px;padding:6px 12px;font-size:14px;" data-eq="${it.uid}" type="button">裝備</button>
            </div>`;
        }).join('')}
      </div>
    `);
    body.querySelector('#bag-equip-best').addEventListener('click', () => { this.cb.onEquipBest?.(); this._renderBagModal(); });
    body.querySelector('#bag-salvage').addEventListener('click', () => { this.cb.onSalvageBag?.(); this._renderBagModal(); });
    body.querySelectorAll('[data-eq]').forEach((btn) => {
      btn.addEventListener('click', () => { this.cb.onEquipItem?.(btn.dataset.eq); this._renderBagModal(); });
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
        <img src="${this.portraits[s?.classId || 'maid']}" style="width:74px;height:74px;border-radius:50%;border:2.5px solid #ffe488;" alt="weapon preview" />
        <div class="forge-lv-big">+${enh}</div>
        <div style="font-size:15px;font-weight:800;color:#ffe599;">${esc(wpn?.name || cls.weaponName)}</div>
        <div class="milestone-row">
          <span class="ms-pill ${enh >= 5 ? 'lit' : ''}">+5 藍光</span>
          <span class="ms-pill ${enh >= 7 ? 'lit' : ''}">+7 金環</span>
          <span class="ms-pill ${enh >= 9 ? 'lit' : ''}">+9 紫炎</span>
          <span class="ms-pill ${enh >= 10 ? 'lit' : ''}">+10 天使翼</span>
        </div>
      </div>

      ${isMax ? `<div style="text-align:center;font-size:16px;font-weight:900;color:#ffe875;padding:12px;">恭喜！你已經鍛造出終極 +10 熾天使之翼！</div>` : `
        <div class="cost-grid">
          <div class="cost-pill"><span>成功率</span><strong style="color:#8cf2ff;">${Math.round(nextCfg.rate * 100)}%</strong></div>
          <div class="cost-pill"><span>風險</span><strong style="color:${nextCfg.failDrop ? '#ff9ea8' : '#7dffa9'};">${riskTxt}</strong></div>
          <div class="cost-pill"><span>金幣</span><strong style="color:#ffd966;">${nextCfg.gold} / ${Math.floor(s?.gold || 0)}</strong></div>
          <div class="cost-pill"><span>強化石</span><strong style="color:#78dcff;">${nextCfg.stones} / ${s?.stones || 0}</strong></div>
        </div>

        ${nextCfg.failDrop > 0 ? `
          <label style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;border-radius:10px;background:rgba(82,42,118,0.45);border:1px solid #d59cff;margin-bottom:10px;cursor:pointer;">
            <span style="font-size:14px;font-weight:800;">使用防爆守護卷（持有 ${s?.scrolls || 0}）</span>
            <input type="checkbox" id="forge-protect-cb" style="width:22px;height:22px;" ${this.forgeProtect && (s?.scrolls || 0) > 0 ? 'checked' : ''} ${(s?.scrolls || 0) <= 0 ? 'disabled' : ''} />
          </label>` : ''}

        ${this.forgeBusy ? `
          <div style="margin:10px 0;">
            <div style="text-align:center;font-size:15px;font-weight:900;color:#ffe599;margin-bottom:6px;">叮叮噹噹… 淬鍊聖光中！</div>
            <div class="bar-track" style="height:16px;"><div class="bar-fill exp" style="width:${Math.round(this.forgeProgress * 100)}%"></div></div>
          </div>` : `
          <button id="forge-go-btn" class="btn-primary" style="width:100%;min-height:50px;font-size:17px;" type="button">開始強化至 +${nextCfg.targetLv}</button>
        `}
      `}

      ${this.forgeResultMsg ? `<div style="margin-top:10px;padding:10px;border-radius:10px;background:rgba(18,34,68,0.9);border:1px solid var(--gold);text-align:center;font-size:15px;font-weight:800;color:#ffe885;">${esc(this.forgeResultMsg)}</div>` : ''}
    `);

    const cb = body.querySelector('#forge-protect-cb');
    if (cb) {
      cb.addEventListener('change', () => { this.forgeProtect = cb.checked; });
    }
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
      <div style="font-size:14px;color:#c6d9f5;margin-bottom:10px;">每日按本地日期重置。全部完成領取終極寶箱，必送 <strong style="color:#ffe46e;">天使聖印 ×1 ＋ 防爆守護卷 ×1</strong>！</div>
      ${d.tasks.map((t) => {
        const done = t.progress >= t.target;
        return `
          <div class="list-card">
            <div>
              <div style="font-size:15px;font-weight:900;color:#ffe599;">${esc(t.label)} (${Math.min(t.progress, t.target)}/${t.target})</div>
              <div style="font-size:13px;color:#c6d9f5;">獎勵：金幣 ${t.reward.gold}・強化石 ×${t.reward.stones}</div>
            </div>
            <button class="${done && !t.claimed ? 'btn-primary' : 'btn-secondary'}" data-bounty="${t.id}" ${t.claimed || !done ? 'disabled' : ''} type="button">
              ${t.claimed ? '已領' : done ? '領取' : '進行中'}
            </button>
          </div>`;
      }).join('')}

      <div class="list-card" style="border-color:#ffe46e;background:rgba(130,92,16,0.38);">
        <div>
          <div style="font-size:15px;font-weight:900;color:#ffe875;">✦ 每日全清誓約寶箱 ✦</div>
          <div style="font-size:13px;color:#fff4c2;">天使聖印 ×1・防爆卷 ×1・強化石 ×5</div>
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
        <div style="font-size:15px;color:#c6d9f5;">最高紀錄：<strong style="color:#ffe599;">第 ${highest} / 30 層</strong></div>
        <div style="font-size:22px;font-weight:900;color:#7ae8ff;margin:6px 0;">下一挑戰：第 ${nextFloor} 層 ${fDef.isBossFloor ? '(守關王)' : ''}</div>
        <div style="font-size:14px;color:#c6d9f5;">地貌：${esc(fDef.mapName)}・建議 Lv.${fDef.recLv}・限時 ${fDef.timeLimit} 秒</div>
        <div style="font-size:14px;color:#ffd966;margin-top:4px;">首通獎勵：金幣 ${fDef.reward.gold}・強化石 ×${fDef.reward.stones}${fDef.reward.scrolls ? `・防爆卷 ×${fDef.reward.scrolls}` : ''}</div>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;">
        <button id="tower-start-btn" class="btn-primary" style="width:100%;min-height:48px;" type="button">立即挑戰第 ${nextFloor} 層</button>
        <button id="tower-sweep-btn" class="btn-secondary" style="width:100%;min-height:46px;" ${canSweep ? '' : 'disabled'} type="button">
          ${canSweep ? `每日一鍵掃蕩（第 1–${highest} 層獎勵）` : highest === 0 ? '通關第 1 層後開放每日掃蕩' : '今日已掃蕩完成'}
        </button>
      </div>
    `);

    body.querySelector('#tower-start-btn').addEventListener('click', () => {
      this.closeModal();
      this.cb.onStartTower?.(nextFloor);
    });
    body.querySelector('#tower-sweep-btn').addEventListener('click', () => {
      this.cb.onSweepTower?.();
      this._renderTowerModal();
    });
  }

  _renderPetModal() {
    const pet = this.lastSave?.pet || { name: '小翼', unlocked: false, hasCrown: false, lv: 1, exp: 0, expMax: 80 };
    const bonus = getPetBonuses(pet);
    const pct = Math.min(100, (pet.exp / Math.max(1, pet.expMax)) * 100);
    const body = this._wrapModal(SVG_ICONS.pet, `跟尾寵物・${pet.name || '小翼'}`, `
      <div style="text-align:center;padding:14px;border-radius:14px;background:var(--bg-card);border:1.5px solid #9be8ff;margin-bottom:12px;">
        <div style="font-size:20px;font-weight:900;color:#ffe599;">${pet.unlocked ? `${esc(pet.name || '小翼')} Lv.${pet.lv}${pet.hasCrown ? '（皇冠）' : ''}` : '尚未解鎖（Lv.12 翡翠森林收編小翼）'}</div>
        <div style="font-size:14px;color:#c6d9f5;margin:6px 0;">${esc(bonus.label)}</div>
        ${pet.unlocked ? `<div class="bar-track" style="height:14px;margin-top:8px;"><div class="bar-fill hp" style="width:${pct}%"></div><div class="bar-label">${pet.exp}/${pet.expMax}</div></div>` : ''}
      </div>
      <button id="pet-feed-btn" class="btn-primary" style="width:100%;" ${pet.unlocked ? '' : 'disabled'} type="button">一鍵分解低階裝並餵養小翼</button>
    `);
    body.querySelector('#pet-feed-btn').addEventListener('click', () => { this.cb.onSalvageBag?.(); this._renderPetModal(); });
  }

  _renderBestiaryModal() {
    const bestiary = this.lastSave?.bestiary || {};
    const body = this._wrapModal(SVG_ICONS.book, '天使世界・怪物圖鑑', `
      <div class="bestiary-grid">
        ${BESTIARY_ORDER.map((id) => {
          const m = MOBS[id];
          const kills = bestiary[id] || 0;
          return `
            <div class="bestiary-card">
              <img src="${this.mobThumbs[m.spriteKey] || `/assets/${m.spriteKey}.png`}" alt="${esc(m.name)}" />
              <div style="font-size:14px;font-weight:900;color:${kills > 0 ? '#ffe599' : '#9fb6dc'};">${esc(m.name)}</div>
              <div style="font-size:13px;color:#c6d9f5;">Lv.${m.lv} • 討伐 ${kills}</div>
            </div>`;
        }).join('')}
      </div>
    `);
    return body;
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
                <div style="font-size:15px;font-weight:900;color:${ok ? '#ffe599' : '#9fb6dc'};">${esc(ch.chapter)}〈${esc(ch.title)}〉</div>
                <div style="font-size:13px;color:#c6d9f5;">${ok ? '已通關，可隨時重溫動畫' : '推進主線進度後解鎖'}</div>
              </div>
              <button class="${ok ? 'btn-primary' : 'btn-secondary'}" style="min-height:42px;padding:6px 12px;font-size:14px;" data-replay="${esc(ch.id)}" ${ok ? '' : 'disabled'} type="button">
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
      btn.addEventListener('click', () => {
        this.albumTab = btn.dataset.atab;
        this._renderAlbumModal();
      });
    });
    body.querySelectorAll('[data-cg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.cg;
        const title = btn.dataset.title;
        const url = this.cutscene ? this.cutscene.getCgUrl(key) : `/assets/${key}.jpg`;
        const lb = document.createElement('div');
        lb.className = 'cg-lightbox';
        lb.innerHTML = `
          <img src="${url}" alt="${esc(title)}" />
          <div style="font-size:16px;font-weight:900;color:#ffe694;">${esc(title)}</div>
          <button class="btn-secondary" type="button">關閉預覽</button>
        `;
        lb.addEventListener('click', () => lb.remove());
        this.root.appendChild(lb);
      });
    });
    body.querySelectorAll('[data-replay]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onReplayScene?.(btn.dataset.replay);
      });
    });
  }

  _renderNetworkModal() {
    const { mode, roomCode, allPlayers } = this.lastNetwork;
    const count = Math.max(1, Object.keys(allPlayers || {}).length);
    const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomCode)}`;
    const body = this._wrapModal(SVG_ICONS.users, '多人連線房間', `
      <div style="padding:12px;border-radius:12px;background:var(--bg-card);border:1px solid var(--gold);margin-bottom:12px;">
        <div style="font-size:15px;font-weight:900;color:#ffe599;">目前房號：${esc(roomCode)}</div>
        <div style="font-size:14px;color:#8cf2ff;margin-top:4px;">連線引擎：${mode === 'firebase' ? 'Firebase 即時連線' : '本地多開測試模式（開雙分頁即可測試）'}</div>
        <div style="font-size:14px;color:#c6d9f5;margin-top:4px;">房間人數：${count} 人（跨地圖玩家於【世界地圖】可見）</div>
      </div>
      <div style="display:flex;gap:8px;margin-bottom:10px;">
        <input id="net-room-input" class="text-input" value="${esc(roomCode)}" maxlength="12" />
        <button id="net-switch-btn" class="btn-primary" type="button" style="white-space:nowrap;">換房</button>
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
      this.addChatMessage('system', '系統', `已複製房間邀請連結：${roomCode}`);
      this.closeModal();
    });
  }

  _renderMonumentModal() {
    const s = this.lastSave;
    const list = s?.monument || [];
    const body = this._wrapModal(SVG_ICONS.trophy, '天使城英雄碑 & 覺醒證書', `
      ${s?.awakened ? `
        <div class="cert-card" style="margin-bottom:14px;">
          <div style="font-size:14px;color:#ffe599;font-weight:800;">✦ 天使風色幻想・官方榮耀認證 ✦</div>
          <div style="font-size:24px;font-weight:900;color:#fff6c4;margin:8px 0;">熾天使覺醒證書</div>
          <div style="font-size:17px;font-weight:900;color:#7ae8ff;">${esc(s.name)}（${esc(CLASSES[s.classId]?.name || '')}）</div>
          <div style="font-size:14px;color:#f7faff;margin-top:6px;">Lv.${s.lv} • 武器 +${s.enhance} • 聖印 ${s.angelSeals}/${REQUIRED_SEALS}</div>
          <div style="font-size:13px;color:#ffe599;margin-top:8px;">截圖即可與朋友分享你的熾天使覺醒榮耀！</div>
        </div>` : `
        <div style="padding:10px 12px;border-radius:12px;background:rgba(18,34,68,0.85);border:1px solid rgba(230,196,116,0.45);margin-bottom:12px;font-size:14px;color:#c6d9f5;">
          升上 <strong style="color:#ffe599;">Lv.60</strong> 並集齊 <strong style="color:#ffe599;">3 枚天使聖印</strong>，討伐祭風聖光祭壇波利王後，即可在此刻名並獲得專屬【熾天使覺醒證書】！
        </div>`}
      <div style="font-size:15px;font-weight:900;color:#ffe599;margin-bottom:8px;">歷代刻名英雄</div>
      ${list.map((e, i) => `
        <div class="list-card monument-row">
          <div style="min-width:0;flex:1 1 auto;">
            <div style="font-size:15px;font-weight:900;color:#ffe599;">#${i + 1} ${esc(e.name)}</div>
            <div class="monument-meta">Lv.${e.lv} • +${e.enhance} • ${esc(e.date)}</div>
          </div>
          <span class="monument-note">${esc(e.note || '覺醒熾天使')}</span>
        </div>`).join('')}
    `);
    return body;
  }

  _renderOfflineModal(rw) {
    const hrs = Math.floor(rw.minutes / 60);
    const mins = rw.minutes % 60;
    const body = this._wrapModal(SVG_ICONS.auto, '離線掛機收益結算（0.5x 減半）', `
      <div style="text-align:center;margin-bottom:12px;">
        <div style="font-size:15px;color:#c6d9f5;">離線時間：<strong style="color:#ffe599;">${hrs} 小時 ${mins} 分鐘</strong>${rw.capped ? '（已達 12h 上限）' : ''}</div>
        <div style="font-size:13px;color:#ffbe76;margin-top:4px;">依 V2.3 平衡規則，離線經驗按 0.5x 減半倍率計算</div>
      </div>
      <div class="cost-grid">
        <div class="cost-pill"><span>經驗值</span><strong style="color:#ffe599;">+${rw.exp.toLocaleString()}</strong></div>
        <div class="cost-pill"><span>金幣</span><strong style="color:#ffd966;">+${rw.gold.toLocaleString()}</strong></div>
        <div class="cost-pill"><span>強化石</span><strong style="color:#78dcff;">+${rw.stones}</strong></div>
        <div class="cost-pill"><span>紅藥水</span><strong style="color:#ff8fa8;">+${rw.redPotions}</strong></div>
      </div>
      ${rw.loot?.length ? `<div style="font-size:14px;color:#d59cff;margin-bottom:10px;text-align:center;">額外獲得裝備：${rw.loot.map((l) => esc(l.name)).join('、')}</div>` : ''}
      <button id="claim-offline-btn" class="btn-primary" style="width:100%;" type="button">收下離線收益</button>
    `);
    body.querySelector('#claim-offline-btn').addEventListener('click', () => {
      this.cb.onClaimOffline?.(rw);
      this.closeModal();
    });
  }

  _renderResetConfirm() {
    const body = this._wrapModal(SVG_ICONS.reset, '重設遊戲進度', `
      <div style="font-size:15px;line-height:1.55;margin-bottom:14px;color:#ffdfe5;">
        確定要徹底清除所有進度（等級、裝備、聖印、懸賞、試煉塔、劇情 CG 紀錄），重新以 <strong>Lv.1</strong> 開始嗎？
      </div>
      <div style="display:flex;gap:10px;">
        <button id="reset-cancel" class="btn-secondary" style="flex:1;" type="button">取消</button>
        <button id="reset-confirm" class="btn-danger" style="flex:1;" type="button">確定重設</button>
      </div>
    `);
    body.querySelector('#reset-cancel').addEventListener('click', () => this.closeModal());
    body.querySelector('#reset-confirm').addEventListener('click', () => {
      this.closeModal();
      this.cb.onResetProgress?.();
    });
  }
}
