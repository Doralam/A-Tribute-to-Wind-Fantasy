/**
 * src/ui.js
 * 天使風色幻想 Web — 雙端適配經典 RPG 介面、AVG 劇情對話框、自動尋路任務欄、大地圖與連線設定彈窗
 */

import {
  CLASSES,
  CLASS_ORDER,
  EMOTES,
  ENHANCE_TABLE,
  createPortraitDataUrl,
} from './assetManifest.js';
import {
  PLAZA_AUTO_POS,
  PRAIRIE_AUTO_POS,
  BOSS_AUTO_POS,
  STORY_NPCS,
} from './story.js';

function assetSrc(img) {
  if (!img) return '';
  if (img.src) return img.src;
  if (typeof img.toDataURL === 'function') return img.toDataURL();
  return '';
}

function isMobileViewport() {
  return window.innerWidth <= 768 || ('ontouchstart' in window && window.innerWidth < 900);
}

export class GameUI {
  constructor(root, assets, audio, callbacks) {
    this.root = root;
    this.assets = assets;
    this.audio = audio;
    this.cb = callbacks || {};

    this.selectedClassId = 'maid';
    this.chatTab = 'general';
    this.chatMessages = { general: [], broadcast: [], system: [] };
    this.chatTranslucent = false;
    this.mobileChatOpen = false;
    this.questCollapsed = false;
    this.emoteOpen = false;
    this.forgeOpen = false;
    this.forging = false;
    this.useProtectScroll = false;
    this.broadcastQueue = [];
    this.broadcastPlaying = false;
    this.lastHud = null;
    this.connMode = { mode: 'local', roomCode: 'ANGEL-01' };

    // AVG 對話狀態
    this.avgQueue = [];
    this.avgIndex = 0;
    this.avgTyping = false;
    this.avgFullText = '';
    this.avgCharIdx = 0;
    this.avgTimer = null;
    this.avgOnComplete = null;

    this._renderSkeleton();
    this._bindEvents();
  }

  _renderSkeleton() {
    const classCardsHtml = CLASS_ORDER.map((cid) => {
      const c = CLASSES[cid];
      return `
        <button type="button" class="class-card ${cid === this.selectedClassId ? 'selected' : ''}" data-class="${cid}">
          <img src="${assetSrc(this.assets[c.spriteKey])}" alt="${c.name}" draggable="false" />
          <div class="class-card-name">${c.name}</div>
          <div class="class-card-title">${c.title}</div>
        </button>
      `;
    }).join('');

    const emotesHtml = EMOTES.map(
      (e) => `<button type="button" class="emote-btn" data-emote="${e.icon}" title="${e.label}">${e.icon}</button>`,
    ).join('');

    this.root.innerHTML = `
      <!-- 1. 登入頁（一屏即入・房間設定可摺疊） -->
      <div id="login-backdrop" class="login-backdrop">
        <div class="crystal-panel login-card">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>
          <div class="login-header">
            <div class="login-title">✦ 天使風色幻想 Web ✦</div>
            <div class="login-badge">天使城的誓言・5 倍經驗懷舊 MMORPG</div>
          </div>

          <div id="class-grid" class="class-grid">${classCardsHtml}</div>
          <div id="class-detail-bar" class="class-detail-bar"></div>

          <div class="login-main-row">
            <div class="form-group login-nick-group">
              <label for="input-nickname">角色暱稱</label>
              <input id="input-nickname" class="rpg-input" type="text" maxlength="12" placeholder="輸入你的勇者暱稱" />
            </div>
            <button type="button" id="btn-enter-game" class="rpg-btn login-enter-btn">✦ 進入天使城 ✦</button>
          </div>

          <div class="login-room-toggle">
            <button type="button" id="btn-toggle-room-drawer" class="collapse-link-btn">🤝 與朋友開房連線 ▾</button>
            <button type="button" id="btn-reset-save" class="text-link-btn">重置本機存檔</button>
          </div>

          <div id="room-drawer" class="room-drawer hidden">
            <label for="input-room" style="font-size:11px;font-weight:900;color:#294666;">分流房號（預設 ANGEL-01）</label>
            <div class="room-input-row">
              <input id="input-room" class="rpg-input" type="text" maxlength="12" placeholder="ANGEL-01" />
              <button type="button" id="btn-create-room" class="rpg-btn blue" style="padding:5px 10px;font-size:11.5px;">開私人房</button>
              <button type="button" id="btn-copy-login-link" class="rpg-btn" style="padding:5px 10px;font-size:11.5px;">複製</button>
            </div>
            <div id="login-conn-note" class="login-conn-note">● 單機試玩模式（同瀏覽器開兩個分頁即可雙人連線）</div>
          </div>
        </div>
      </div>

      <!-- 2. 左上角：狀態框＋可收摺主線任務追蹤欄 -->
      <div id="hud-left-stack" class="hud-left-stack hidden">
        <div id="hud-status" class="crystal-panel hud-status">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>
          <div class="portrait-wrap">
            <div class="portrait-frame"><img id="hud-portrait" alt="頭像" /></div>
            <div id="hud-lv" class="lv-badge">LV.1</div>
          </div>
          <div class="status-info">
            <div class="status-name-row">
              <div class="status-name-wrap">
                <div id="hud-name" class="status-name">天使旅人</div>
                <span id="hud-title-tag" class="status-title-tag hidden"></span>
              </div>
              <div id="hud-enh" class="enhance-pill">+0</div>
            </div>
            <div class="bar-row"><div id="bar-hp" class="bar-fill hp" style="width:100%"></div><div class="bar-label"><span>HP</span><span id="txt-hp">360/360</span></div></div>
            <div class="bar-row"><div id="bar-mp" class="bar-fill mp" style="width:100%"></div><div class="bar-label"><span>MP</span><span id="txt-mp">180/180</span></div></div>
            <div class="bar-row"><div id="bar-exp" class="bar-fill exp" style="width:0%"></div><div class="bar-label"><span>EXP</span><span id="txt-exp">0%</span></div></div>
            <div class="res-strip">
              <span id="res-gold">💰5000</span>
              <span id="res-stones">💎6</span>
              <span id="res-scrolls">📜2</span>
            </div>
          </div>
        </div>

        <div id="hud-quest" class="hud-quest" title="點擊自動尋路前往目標">
          <div class="quest-row-top">
            <span id="quest-tag" class="quest-tag">序章</span>
            <span id="quest-title" class="quest-title">命運之子的覺醒</span>
            <span id="quest-prog" class="quest-prog">前往對話</span>
            <button type="button" id="btn-quest-collapse" class="quest-toggle-btn" title="收摺／展開">▾</button>
          </div>
          <div class="quest-row-goal">
            <span id="quest-goal">搵廣場「鐵匠阿福」報到</span>
            <span class="quest-go-hint">尋路 ▸</span>
          </div>
        </div>
      </div>

      <!-- 3. 正上方：全服跑馬燈＋動態世界王血條（只在草原／第四章出現） -->
      <div id="hud-top-center" class="hud-top-center hidden">
        <div id="marquee-banner" class="marquee-banner hidden">
          <span id="marquee-text" class="marquee-text"></span>
        </div>
        <div id="boss-bar-panel" class="boss-bar-panel hidden">
          <div class="boss-bar-header">
            <span class="boss-name-lbl">👑 黃金熾天使波利王</span>
            <span id="boss-status-txt">Lv.20</span>
          </div>
          <div class="boss-hp-track">
            <div id="boss-hp-fill" class="boss-hp-fill" style="width:100%"></div>
            <div id="boss-hp-num" class="boss-hp-num">9000/9000</div>
          </div>
        </div>
      </div>

      <!-- 4. 右上角：雷達小地圖＋極細連線膠囊 -->
      <div id="hud-right-stack" class="hud-right-stack hidden">
        <div id="hud-minimap" class="crystal-panel hud-minimap">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>
          <div class="minimap-head">
            <div id="minimap-title" class="minimap-title">天使城廣場</div>
            <button type="button" id="btn-mute" class="mini-icon-btn" title="靜音開關">🔊</button>
          </div>
          <div id="minimap-wrap" class="minimap-canvas-wrap" title="點擊展開大地圖／尋路">
            <canvas id="minimap-canvas" width="180" height="101"></canvas>
          </div>
          <div class="minimap-legend">
            <span>🟢我</span><span>🔵友</span><span>🟡NPC</span><span>💀王</span><span id="online-count">在線1</span>
          </div>
        </div>
        <button type="button" id="conn-capsule" class="conn-capsule" title="點擊檢視連線與邀請朋友">
          <span class="conn-dot"></span>
          <span id="conn-capsule-txt">單機試玩</span>
        </button>
      </div>

      <!-- 5. 左下角：聊天室（桌面展開 / 手機預設 1 行薄條） -->
      <div id="mobile-chat-ticker" class="mobile-chat-ticker hidden">
        <span id="ticker-text" class="ticker-text">歡迎降臨天使城！點擊任務欄即可自動尋路</span>
        <button type="button" id="btn-ticker-expand" class="ticker-expand-btn">💬 展開</button>
      </div>
      <div id="hud-chat" class="crystal-panel hud-chat hidden">
        <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
        <div class="corner-gem bl"></div><div class="corner-gem br"></div>
        <div class="chat-tabs">
          <button type="button" class="chat-tab active" data-tab="general">一般</button>
          <button type="button" class="chat-tab" data-tab="broadcast">廣播</button>
          <button type="button" class="chat-tab" data-tab="system">系統</button>
          <button type="button" id="btn-chat-alpha" class="chat-util-btn" title="半透明">半透</button>
          <button type="button" id="btn-chat-close-mobile" class="chat-util-btn mobile-only-slot" style="margin-left:4px;">收起</button>
        </div>
        <div id="chat-log" class="chat-log"></div>
        <form id="chat-form" class="chat-input-row">
          <input id="chat-input" class="rpg-input" type="text" maxlength="60" placeholder="輸入訊息吹水（頭頂彈氣泡）" />
          <button type="submit" class="rpg-btn blue" style="padding:4px 10px;font-size:12px;">送出</button>
        </form>
      </div>

      <!-- 6. 正下方快捷列（手機單行 8 格絕不溢出，桌面經典 F1–F8） -->
      <div id="hud-hotbar-wrap" class="hud-hotbar-wrap hidden">
        <div id="emote-picker" class="crystal-panel emote-picker hidden">
          ${emotesHtml}
          <button type="button" id="btn-drawer-sit" class="emote-util-btn mobile-only-slot">🪑 坐下</button>
          <button type="button" id="btn-drawer-blue" class="emote-util-btn mobile-only-slot">🔹 藍水(<span id="cnt-blue-m">30</span>)</button>
        </div>
        <div class="crystal-panel hud-hotbar">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>

          <button type="button" class="slot-btn" data-skill="0"><span class="slot-key">F1</span><span class="slot-icon" id="sk-ic-0">🧹</span><div class="slot-cd" id="sk-cd-0"></div></button>
          <button type="button" class="slot-btn" data-skill="1"><span class="slot-key">F2</span><span class="slot-icon" id="sk-ic-1">🪽</span><div class="slot-cd" id="sk-cd-1"></div></button>
          <button type="button" class="slot-btn" data-skill="2"><span class="slot-key">F3</span><span class="slot-icon" id="sk-ic-2">🍵</span><div class="slot-cd" id="sk-cd-2"></div></button>
          <button type="button" class="slot-btn" data-skill="3"><span class="slot-key">F4</span><span class="slot-icon" id="sk-ic-3">🌀</span><div class="slot-cd" id="sk-cd-3"></div></button>

          <div class="hotbar-divider"></div>

          <button type="button" class="slot-btn" id="btn-red-pot" title="紅水回復 HP"><span class="slot-key">F5</span><span class="slot-icon">🧪</span><span class="slot-sub" id="cnt-red">30</span></button>
          <button type="button" class="slot-btn desktop-only-slot" id="btn-blue-pot" title="藍水回復 MP"><span class="slot-key">F6</span><span class="slot-icon">🔹</span><span class="slot-sub" id="cnt-blue">30</span></button>
          <button type="button" class="slot-btn desktop-only-slot" id="btn-sit" title="坐下回魔"><span class="slot-key">F7</span><span class="slot-icon">🪑</span><span class="slot-sub">坐</span></button>
          <button type="button" class="slot-btn" id="btn-autobot" title="自動掛機"><span class="slot-key">F8</span><span class="slot-icon">🤖</span><span class="slot-sub">掛機</span></button>

          <div class="hotbar-divider"></div>

          <button type="button" class="slot-btn" id="btn-open-forge" title="鐵匠衝裝爐"><span class="slot-icon">⚒️</span><span class="slot-sub">衝裝</span></button>
          <button type="button" class="slot-btn" id="btn-toggle-emote" title="坐下／藍水／表情"><span class="slot-icon">😊</span><span class="slot-sub">表情</span></button>
        </div>
      </div>

      <!-- 7. 經典日系 AVG 劇情對話框 -->
      <div id="avg-overlay" class="avg-overlay hidden">
        <div class="avg-stage">
          <div id="avg-portrait" class="avg-portrait left"><img id="avg-portrait-img" alt="立繪" /></div>
          <div class="crystal-panel avg-box">
            <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
            <div class="corner-gem bl"></div><div class="corner-gem br"></div>
            <div class="avg-head-row">
              <div id="avg-speaker" class="avg-speaker">莉莉絲</div>
              <button type="button" id="btn-avg-skip" class="rpg-btn rose avg-skip-btn">跳過 ⏭</button>
            </div>
            <div id="avg-text" class="avg-text"></div>
            <div class="avg-next-hint">點擊繼續 ▼</div>
          </div>
        </div>
      </div>

      <!-- 8. 鐵匠阿福聖光衝裝爐彈窗（發光鍛造台＋圓形✕） -->
      <div id="forge-backdrop" class="modal-backdrop hidden">
        <div class="crystal-panel modal-card">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>
          <div class="modal-header">
            <div class="modal-title">⚒️ 鐵匠阿福・聖光衝裝爐</div>
            <button type="button" id="btn-close-forge" class="circle-close-btn" aria-label="關閉">✕</button>
          </div>

          <div class="forge-stage">
            <div id="forge-npc-box" class="forge-npc">
              <img src="${assetSrc(this.assets.npc_blacksmith)}" alt="鐵匠阿福" />
            </div>
            <div id="forge-pedestal" class="forge-pedestal"></div>
          </div>

          <div id="forge-cost-grid" class="forge-cost-grid"></div>

          <div id="forge-milestones" class="forge-milestones">
            <div class="milestone-tag" data-ms="5">+5<br/>蒼藍靈光</div>
            <div class="milestone-tag" data-ms="7">+7<br/>聖金光環</div>
            <div class="milestone-tag" data-ms="9">+9<br/>紫炎粒子</div>
            <div class="milestone-tag" data-ms="10">+10<br/>熾天使翼</div>
          </div>

          <label class="forge-protect-row">
            <input type="checkbox" id="chk-protect" />
            <span>使用【防爆守護卷】免歸零（持有：<strong id="forge-scroll-cnt">0</strong> 張）</span>
          </label>

          <div class="forge-progress-wrap"><div id="forge-progress-fill" class="forge-progress-fill"></div></div>
          <div id="forge-result" class="forge-result">準備好就可以敲落去喇！(+1~+4 必成)</div>

          <div style="display:flex;justify-content:center;">
            <button type="button" id="btn-do-forge" class="rpg-btn" style="padding:9px 28px;font-size:15px;">🔨 開始強化</button>
          </div>
        </div>
      </div>

      <!-- 9. 連線與邀請設定視窗 -->
      <div id="conn-modal-backdrop" class="modal-backdrop hidden">
        <div class="crystal-panel modal-card" style="width:min(380px,92vw);">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>
          <div class="modal-header">
            <div class="modal-title">🌐 連線與邀請朋友</div>
            <button type="button" id="btn-close-conn" class="circle-close-btn" aria-label="關閉">✕</button>
          </div>
          <div id="conn-modal-status" style="font-size:12px;font-weight:700;color:#274463;margin-bottom:10px;line-height:1.5;"></div>
          <div class="form-group">
            <label for="modal-room-input">目前房號</label>
            <div class="room-input-row">
              <input id="modal-room-input" class="rpg-input" type="text" maxlength="12" />
              <button type="button" id="btn-copy-room" class="rpg-btn blue" style="padding:6px 12px;font-size:12px;">複製連結</button>
            </div>
          </div>
          <div style="display:flex;justify-content:center;margin-top:10px;">
            <button type="button" id="btn-modal-switch-room" class="rpg-btn">切換／重連此房間</button>
          </div>
        </div>
      </div>

      <!-- 10. 互動大地圖視窗 -->
      <div id="bigmap-backdrop" class="modal-backdrop hidden">
        <div class="crystal-panel modal-card" style="width:min(520px,95vw);">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>
          <div class="modal-header">
            <div class="modal-title">🗺️ 天使城・彩虹草原地圖</div>
            <button type="button" id="btn-close-bigmap" class="circle-close-btn" aria-label="關閉">✕</button>
          </div>
          <div id="bigmap-wrap" class="bigmap-wrap" title="點擊地圖任意處自動尋路">
            <canvas id="bigmap-canvas" width="480" height="270"></canvas>
          </div>
          <div class="quick-travel-grid">
            <button type="button" class="rpg-btn blue" data-travel="plaza">🏛️ 聖光廣場</button>
            <button type="button" class="rpg-btn" data-travel="blacksmith">⚒️ 鐵匠阿福</button>
            <button type="button" class="rpg-btn blue" data-travel="prairie">🌿 彩虹草原</button>
            <button type="button" class="rpg-btn rose" data-travel="boss">👑 世界王祭壇</button>
          </div>
        </div>
      </div>
    `;

    this.root.classList.remove('hidden');
    this._refreshClassDetail();
    this._updateMuteBtn();
  }

  _bindEvents() {
    // 選職業
    this.root.querySelectorAll('.class-card').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio?.playClick();
        this.selectedClassId = btn.dataset.class;
        this.root.querySelectorAll('.class-card').forEach((b) => {
          b.classList.toggle('selected', b.dataset.class === this.selectedClassId);
        });
        this._refreshClassDetail();
      });
    });

    // 摺疊房間設定
    this.root.querySelector('#btn-toggle-room-drawer').addEventListener('click', (e) => {
      this.audio?.playClick();
      const drawer = this.root.querySelector('#room-drawer');
      const hidden = drawer.classList.toggle('hidden');
      e.currentTarget.textContent = hidden ? '🤝 與朋友開房連線 ▾' : '🤝 與朋友開房連線 ▴';
    });

    // 生成私人房
    this.root.querySelector('#btn-create-room').addEventListener('click', () => {
      this.audio?.playClick();
      const code = this._generateRoomCode();
      this.root.querySelector('#input-room').value = code;
      this.root.querySelector('#login-conn-note').textContent = `✨ 已建立私人房 ${code}，按「複製」即可分享連結俾朋友`;
    });

    const copyAction = (ev) => {
      this.audio?.playClick();
      const btn = ev?.currentTarget;
      const roomVal = (
        this.root.querySelector('#modal-room-input')?.value ||
        this.root.querySelector('#input-room')?.value ||
        this.connMode.roomCode ||
        'ANGEL-01'
      ).trim().toUpperCase();
      this.cb.onCopyInvite?.(roomVal);
      if (btn) {
        if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent;
        btn.textContent = '已複製 ✓';
        clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(() => { btn.textContent = btn.dataset.origLabel; }, 1600);
      }
    };
    this.root.querySelector('#btn-copy-login-link').addEventListener('click', copyAction);
    this.root.querySelector('#btn-copy-room').addEventListener('click', copyAction);

    this.root.querySelector('#btn-reset-save').addEventListener('click', () => {
      this.audio?.playClick();
      this.cb.onResetSave?.();
    });

    this.root.querySelector('#btn-enter-game').addEventListener('click', () => {
      this.audio?.unlock();
      this.audio?.playClick();
      const nickname = (this.root.querySelector('#input-nickname').value || '天使旅人').trim().slice(0, 12);
      const roomCode = (this.root.querySelector('#input-room').value || 'ANGEL-01').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'ANGEL-01';
      this.cb.onEnterGame?.({ nickname, classId: this.selectedClassId, roomCode });
    });

    // 主線任務欄：收摺 vs 點擊自動尋路
    this.root.querySelector('#btn-quest-collapse').addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio?.playClick();
      this.questCollapsed = !this.questCollapsed;
      this.root.querySelector('#hud-quest').classList.toggle('collapsed', this.questCollapsed);
      e.currentTarget.textContent = this.questCollapsed ? '▸' : '▾';
    });
    this.root.querySelector('#hud-quest').addEventListener('click', () => {
      this.audio?.unlock();
      this.audio?.playClick();
      this.cb.onQuestTrackerClick?.();
    });

    // 連線膠囊視窗
    this.root.querySelector('#conn-capsule').addEventListener('click', () => {
      this.audio?.playClick();
      this.root.querySelector('#modal-room-input').value = this.connMode.roomCode;
      this.root.querySelector('#conn-modal-status').textContent = this.connMode.mode === 'firebase'
        ? `🟢 全球即時連線中（Firebase Realtime DB）。分享連結即可與朋友同房冒險、打世界王！`
        : `🟡 目前為單機／本地多開測試模式（未填入 Firebase 設定）。同瀏覽器開兩個分頁輸入同房號即可測試雙人同步。`;
      this.root.querySelector('#conn-modal-backdrop').classList.remove('hidden');
    });
    this.root.querySelector('#btn-close-conn').addEventListener('click', () => {
      this.audio?.playClick();
      this.root.querySelector('#conn-modal-backdrop').classList.add('hidden');
    });
    this.root.querySelector('#btn-modal-switch-room').addEventListener('click', () => {
      this.audio?.playClick();
      const rc = (this.root.querySelector('#modal-room-input').value || 'ANGEL-01').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'ANGEL-01';
      this.root.querySelector('#conn-modal-backdrop').classList.add('hidden');
      this.cb.onSwitchRoom?.(rc);
    });

    // 小地圖點擊：桌面直接尋路／手機或點擊展開互動大地圖
    this.root.querySelector('#minimap-wrap').addEventListener('click', () => {
      this.audio?.playClick();
      this.root.querySelector('#bigmap-backdrop').classList.remove('hidden');
      if (this._lastMapData) this._drawMapCanvas(this.root.querySelector('#bigmap-canvas'), this._lastMapData, true);
    });
    this.root.querySelector('#btn-close-bigmap').addEventListener('click', () => {
      this.audio?.playClick();
      this.root.querySelector('#bigmap-backdrop').classList.add('hidden');
    });
    this.root.querySelector('#bigmap-wrap').addEventListener('click', (e) => {
      const c = this.root.querySelector('#bigmap-canvas');
      const r = c.getBoundingClientRect();
      this.root.querySelector('#bigmap-backdrop').classList.add('hidden');
      this.cb.onMinimapClick?.((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    });
    this.root.querySelectorAll('[data-travel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio?.playClick();
        this.root.querySelector('#bigmap-backdrop').classList.add('hidden');
        const dest = btn.dataset.travel;
        if (dest === 'plaza') this.cb.onQuickTravel?.(PLAZA_AUTO_POS.x, PLAZA_AUTO_POS.y, false);
        else if (dest === 'blacksmith') this.cb.onQuickTravel?.(STORY_NPCS.blacksmith.x - 66, STORY_NPCS.blacksmith.y + 30, true, 'blacksmith');
        else if (dest === 'prairie') this.cb.onQuickTravel?.(PRAIRIE_AUTO_POS.x, PRAIRIE_AUTO_POS.y, true);
        else if (dest === 'boss') this.cb.onQuickTravel?.(BOSS_AUTO_POS.x, BOSS_AUTO_POS.y, true);
      });
    });

    // 聊天室
    this.root.querySelectorAll('.chat-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio?.playClick();
        this.chatTab = btn.dataset.tab;
        this.root.querySelectorAll('.chat-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === this.chatTab));
        this._renderChatLog();
      });
    });
    this.root.querySelector('#btn-chat-alpha').addEventListener('click', () => {
      this.audio?.playClick();
      this.chatTranslucent = !this.chatTranslucent;
      this.root.querySelector('#hud-chat').classList.toggle('translucent', this.chatTranslucent);
    });
    this.root.querySelector('#btn-ticker-expand').addEventListener('click', () => {
      this.audio?.playClick();
      this.mobileChatOpen = true;
      this.root.querySelector('#hud-chat').classList.add('mobile-open');
      this.root.querySelector('#mobile-chat-ticker').classList.add('hidden');
    });
    this.root.querySelector('#btn-chat-close-mobile').addEventListener('click', () => {
      this.audio?.playClick();
      this.mobileChatOpen = false;
      this.root.querySelector('#hud-chat').classList.remove('mobile-open');
      this.root.querySelector('#mobile-chat-ticker').classList.remove('hidden');
    });
    this.root.querySelector('#chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = this.root.querySelector('#chat-input');
      const text = input.value.trim();
      if (!text) { input.blur(); return; }
      input.value = '';
      input.blur();
      this.cb.onSendChat?.(text);
    });

    // 快捷列
    this.root.querySelectorAll('[data-skill]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio?.unlock();
        this.cb.onUseSkill?.(Number(btn.dataset.skill));
      });
    });
    this.root.querySelector('#btn-red-pot').addEventListener('click', () => this.cb.onRedPotion?.());
    this.root.querySelector('#btn-blue-pot').addEventListener('click', () => this.cb.onBluePotion?.());
    this.root.querySelector('#btn-sit').addEventListener('click', () => this.cb.onToggleSit?.());
    this.root.querySelector('#btn-autobot').addEventListener('click', () => this.cb.onToggleAutoBot?.());
    this.root.querySelector('#btn-drawer-sit').addEventListener('click', () => {
      this.cb.onToggleSit?.();
      this._closeEmoteDrawer();
    });
    this.root.querySelector('#btn-drawer-blue').addEventListener('click', () => {
      this.cb.onBluePotion?.();
      this._closeEmoteDrawer();
    });
    this.root.querySelector('#btn-mute').addEventListener('click', () => {
      this.audio?.toggleMute();
      this._updateMuteBtn();
    });
    this.root.querySelector('#btn-toggle-emote').addEventListener('click', () => {
      this.audio?.playClick();
      this.emoteOpen = !this.emoteOpen;
      this.root.querySelector('#emote-picker').classList.toggle('hidden', !this.emoteOpen);
    });
    this.root.querySelectorAll('.emote-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onEmote?.(btn.dataset.emote);
        this._closeEmoteDrawer();
      });
    });

    // AVG 劇情對話框互動
    this.root.querySelector('#avg-overlay').addEventListener('click', (e) => {
      if (e.target.closest('#btn-avg-skip')) return;
      this.audio?.unlock();
      this._advanceAvg();
    });
    this.root.querySelector('#btn-avg-skip').addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio?.playClick();
      this._finishAvg();
    });

    // 衝裝爐
    this.root.querySelector('#btn-open-forge').addEventListener('click', () => {
      this.audio?.playClick();
      this.openForge();
    });
    this.root.querySelector('#btn-close-forge').addEventListener('click', () => {
      if (this.forging) return;
      this.audio?.playClick();
      this.closeForge();
    });
    this.root.querySelector('#chk-protect').addEventListener('change', (e) => {
      this.useProtectScroll = e.target.checked;
    });
    this.root.querySelector('#btn-do-forge').addEventListener('click', () => this._startForgeSequence());
  }

  _closeEmoteDrawer() {
    this.emoteOpen = false;
    this.root.querySelector('#emote-picker').classList.add('hidden');
  }

  _generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  _refreshClassDetail() {
    const c = CLASSES[this.selectedClassId];
    if (!c) return;
    this.root.querySelector('#class-detail-bar').innerHTML = `
      <div><strong>${c.name}</strong>・${c.bio}</div>
      <div class="class-stat-pills">
        <span class="stat-pill">HP ${c.baseStats.hp}</span>
        <span class="stat-pill">ATK ${c.baseStats.atk}</span>
        <span class="stat-pill">爆擊 ${Math.round(c.baseStats.crit * 100)}%</span>
      </div>
    `;
  }

  _updateMuteBtn() {
    const btn = this.root.querySelector('#btn-mute');
    if (btn) btn.textContent = this.audio?.isMuted() ? '🔇' : '🔊';
  }

  prefillLogin({ nickname, classId, roomCode, isFirebase }) {
    if (nickname) this.root.querySelector('#input-nickname').value = nickname;
    if (roomCode) this.root.querySelector('#input-room').value = roomCode;
    if (classId && CLASSES[classId]) {
      this.selectedClassId = classId;
      this.root.querySelectorAll('.class-card').forEach((b) => {
        b.classList.toggle('selected', b.dataset.class === classId);
      });
      this._refreshClassDetail();
    }
    const note = this.root.querySelector('#login-conn-note');
    if (note) {
      note.textContent = isFirebase
        ? '🟢 已連線 Firebase Realtime Database，進入即享全球同步！'
        : '● 單機試玩模式（同瀏覽器開兩個分頁即可測試雙人連線）';
    }
  }

  enterGameView(classId) {
    this.root.querySelector('#login-backdrop').classList.add('hidden');
    ['#hud-left-stack', '#hud-top-center', '#hud-right-stack', '#hud-chat', '#hud-hotbar-wrap'].forEach((sel) => {
      this.root.querySelector(sel).classList.remove('hidden');
    });
    if (isMobileViewport() && !this.mobileChatOpen) {
      this.root.querySelector('#mobile-chat-ticker').classList.remove('hidden');
    } else {
      this.root.querySelector('#mobile-chat-ticker').classList.add('hidden');
    }

    const cls = CLASSES[classId] || CLASSES.maid;
    this.root.querySelector('#hud-portrait').src = createPortraitDataUrl(this.assets[cls.spriteKey], cls.spriteKey);
    cls.skills.forEach((sk, i) => {
      this.root.querySelector(`#sk-ic-${i}`).textContent = sk.icon;
      const slot = this.root.querySelector(`[data-skill="${i}"]`);
      if (slot) slot.title = `${sk.name}（MP ${sk.mpCost}）：${sk.desc}`;
    });
    this._renderChatLog();
  }

  setConnectionStatus({ mode, roomCode }) {
    this.connMode = { mode, roomCode };
    const cap = this.root.querySelector('#conn-capsule');
    const txt = this.root.querySelector('#conn-capsule-txt');
    if (!cap || !txt) return;
    cap.classList.toggle('firebase', mode === 'firebase');
    txt.textContent = mode === 'firebase' ? `房號 ${roomCode}` : `單機試玩・${roomCode}`;
  }

  updateQuestTracker(info) {
    if (!info) return;
    this.root.querySelector('#quest-tag').textContent = info.chapterTag;
    this.root.querySelector('#quest-title').textContent = info.title;
    this.root.querySelector('#quest-prog').textContent = info.progressText;
    this.root.querySelector('#quest-goal').textContent = info.goalText;
  }

  setBossBarVisible(visible) {
    const el = this.root.querySelector('#boss-bar-panel');
    if (el) el.classList.toggle('hidden', !visible);
  }

  focusChat() {
    if (isMobileViewport()) {
      this.mobileChatOpen = true;
      this.root.querySelector('#hud-chat').classList.add('mobile-open');
      this.root.querySelector('#mobile-chat-ticker').classList.add('hidden');
    }
    this.root.querySelector('#chat-input')?.focus();
  }

  // ------ AVG 劇情對話系統 ------
  playDialogue(lines, onComplete) {
    if (!lines || !lines.length) {
      if (onComplete) onComplete();
      return;
    }
    this.avgQueue = lines;
    this.avgIndex = 0;
    this.avgOnComplete = onComplete || null;
    this.root.querySelector('#avg-overlay').classList.remove('hidden');
    this.cb.onDialogueState?.(true);
    this._showAvgLine(0);
  }

  _showAvgLine(idx) {
    const line = this.avgQueue[idx];
    if (!line) {
      this._finishAvg();
      return;
    }
    clearInterval(this.avgTimer);
    this.avgFullText = line.text;
    this.avgCharIdx = 0;
    this.avgTyping = true;

    const pBox = this.root.querySelector('#avg-portrait');
    pBox.className = `avg-portrait ${line.side === 'right' ? 'right' : 'left'}`;
    this.root.querySelector('#avg-portrait-img').src = createPortraitDataUrl(
      this.assets[line.portraitKey],
      `${line.portraitKey}_avg`,
    );
    this.root.querySelector('#avg-speaker').textContent = line.speaker;
    const textEl = this.root.querySelector('#avg-text');
    textEl.textContent = '';

    this.avgTimer = setInterval(() => {
      this.avgCharIdx += 1;
      textEl.textContent = this.avgFullText.slice(0, this.avgCharIdx);
      if (this.avgCharIdx % 3 === 0) this.audio?.playDialogueTick();
      if (this.avgCharIdx >= this.avgFullText.length) {
        clearInterval(this.avgTimer);
        this.avgTyping = false;
      }
    }, 26);
  }

  _advanceAvg() {
    if (this.avgTyping) {
      clearInterval(this.avgTimer);
      this.avgTyping = false;
      this.root.querySelector('#avg-text').textContent = this.avgFullText;
      return;
    }
    this.avgIndex += 1;
    if (this.avgIndex >= this.avgQueue.length) {
      this._finishAvg();
    } else {
      this._showAvgLine(this.avgIndex);
    }
  }

  _finishAvg() {
    clearInterval(this.avgTimer);
    this.avgTyping = false;
    this.avgQueue = [];
    this.root.querySelector('#avg-overlay').classList.add('hidden');
    this.cb.onDialogueState?.(false);
    const cb = this.avgOnComplete;
    this.avgOnComplete = null;
    if (cb) cb();
  }

  // ------ HUD 更新 ------
  updateHud(snap) {
    if (!snap) return;
    this.lastHud = snap;

    this.root.querySelector('#hud-lv').textContent = `LV.${snap.lv}`;
    this.root.querySelector('#hud-name').textContent = snap.name;
    const titleTag = this.root.querySelector('#hud-title-tag');
    if (snap.title) {
      titleTag.textContent = snap.title;
      titleTag.classList.remove('hidden');
    } else {
      titleTag.classList.add('hidden');
    }

    const enhEl = this.root.querySelector('#hud-enh');
    enhEl.textContent = `+${snap.enhance}`;
    enhEl.classList.toggle('wing', snap.enhance >= 10);

    const hpPct = Math.max(0, Math.min(100, (snap.hp / snap.maxHp) * 100));
    const mpPct = Math.max(0, Math.min(100, (snap.mp / snap.maxMp) * 100));
    const expPct = Math.max(0, Math.min(100, (snap.exp / snap.expMax) * 100));

    this.root.querySelector('#bar-hp').style.width = `${hpPct}%`;
    this.root.querySelector('#bar-mp').style.width = `${mpPct}%`;
    this.root.querySelector('#bar-exp').style.width = `${expPct}%`;
    this.root.querySelector('#txt-hp').textContent = `${snap.hp}/${snap.maxHp}`;
    this.root.querySelector('#txt-mp').textContent = `${snap.mp}/${snap.maxMp}`;
    this.root.querySelector('#txt-exp').textContent = `${expPct.toFixed(0)}%`;

    this.root.querySelector('#res-gold').textContent = `💰${snap.gold}`;
    this.root.querySelector('#res-stones').textContent = `💎${snap.stones}`;
    this.root.querySelector('#res-scrolls').textContent = `📜${snap.scrolls}`;

    this.root.querySelector('#cnt-red').textContent = String(snap.redPotions);
    this.root.querySelector('#cnt-blue').textContent = String(snap.bluePotions);
    this.root.querySelector('#cnt-blue-m').textContent = String(snap.bluePotions);
    this.root.querySelector('#btn-sit').classList.toggle('active-toggle', Boolean(snap.sitting));
    this.root.querySelector('#btn-autobot').classList.toggle('active-toggle', Boolean(snap.autoBot));

    for (let i = 0; i < 4; i++) {
      const cd = snap.skillCooldowns[i] || 0;
      const mx = Math.max(0.01, snap.skillMaxCooldowns[i] || 1);
      const cdEl = this.root.querySelector(`#sk-cd-${i}`);
      if (cd > 0.05) {
        const deg = Math.min(360, (cd / mx) * 360);
        cdEl.style.background = `conic-gradient(rgba(18,32,56,0.72) ${deg}deg, transparent ${deg}deg)`;
        cdEl.textContent = cd.toFixed(1);
      } else {
        cdEl.style.background = 'none';
        cdEl.textContent = '';
      }
    }

    const bossPct = snap.boss.alive ? Math.max(0, Math.min(100, (snap.boss.hp / snap.boss.maxHp) * 100)) : 0;
    this.root.querySelector('#boss-hp-fill').style.width = `${bossPct}%`;
    this.root.querySelector('#boss-hp-num').textContent = snap.boss.alive
      ? `${snap.boss.hp}/${snap.boss.maxHp}`
      : `${snap.boss.respawnSec}s 後降臨`;
    this.root.querySelector('#boss-status-txt').textContent = snap.boss.alive ? 'Lv.20' : `倒數 ${snap.boss.respawnSec}s`;

    this.root.querySelector('#online-count').textContent = `在線${snap.onlineCount}`;
    this.root.querySelector('#minimap-title').textContent = isMobileViewport() ? snap.shortZone : snap.zoneName;

    if (this.forgeOpen && !this.forging) {
      this._refreshForgePanel();
    }
  }

  drawMinimap(data) {
    this._lastMapData = data;
    this._drawMapCanvas(this.root.querySelector('#minimap-canvas'), data, false);
    const bigOpen = !this.root.querySelector('#bigmap-backdrop').classList.contains('hidden');
    if (bigOpen) {
      this._drawMapCanvas(this.root.querySelector('#bigmap-canvas'), data, true);
    }
  }

  _drawMapCanvas(canvas, data, showLabels) {
    if (!canvas || !data) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    if (this.assets.map_angel_city) {
      ctx.drawImage(this.assets.map_angel_city, 0, 0, w, h);
    }
    const sx = w / data.worldW;
    const sy = h / data.worldH;

    // NPC 黃點
    for (const npc of data.npcs || [data.blacksmith]) {
      ctx.fillStyle = npc.id === 'blacksmith' ? '#ffda44' : '#9cf2ff';
      ctx.strokeStyle = '#5c3400';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(npc.x * sx, npc.y * sy, showLabels ? 6 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // 世界王骷髏
    if (data.boss) {
      ctx.font = showLabels ? '16px sans-serif' : '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💀', data.boss.x * sx, data.boss.y * sy + 5);
    }
    // 隊友藍點
    for (const r of data.remotes) {
      ctx.fillStyle = '#38a3ff';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(r.x * sx, r.y * sy, showLabels ? 5.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    // 自己綠點
    ctx.fillStyle = '#34f577';
    ctx.strokeStyle = '#0e4f23';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(data.self.x * sx, data.self.y * sy, showLabels ? 6.5 : 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  addChat(tab, text, sender = '') {
    const entry = { sender, text, ts: Date.now(), kind: tab };
    this.chatMessages[tab]?.push(entry);
    if (this.chatMessages[tab]?.length > 80) this.chatMessages[tab].shift();
    if (tab !== 'general') {
      this.chatMessages.general.push(entry);
      if (this.chatMessages.general.length > 80) this.chatMessages.general.shift();
    }
    const ticker = this.root.querySelector('#ticker-text');
    if (ticker) ticker.textContent = sender ? `${sender}：${text}` : text;
    this._renderChatLog();
  }

  _renderChatLog() {
    const el = this.root.querySelector('#chat-log');
    if (!el) return;
    const list = this.chatMessages[this.chatTab] || [];
    el.innerHTML = '';
    for (const m of list) {
      const div = document.createElement('div');
      div.className = `chat-line ${m.kind}`;
      div.textContent = m.sender ? `${m.sender}：${m.text}` : m.text;
      el.appendChild(div);
    }
    el.scrollTop = el.scrollHeight;
  }

  enqueueBroadcast(text) {
    this.addChat('broadcast', text, '【全服】');
    this.broadcastQueue.push(text);
    this._pumpBroadcast();
  }

  _pumpBroadcast() {
    if (this.broadcastPlaying || this.broadcastQueue.length === 0) return;
    this.broadcastPlaying = true;
    const text = this.broadcastQueue.shift();
    const banner = this.root.querySelector('#marquee-banner');
    const txt = this.root.querySelector('#marquee-text');
    banner.classList.remove('hidden');
    txt.style.animation = 'none';
    void txt.offsetWidth;
    txt.textContent = `📣 ${text}`;
    txt.style.animation = '';
    setTimeout(() => {
      this.broadcastPlaying = false;
      if (this.broadcastQueue.length > 0) this._pumpBroadcast();
      else banner.classList.add('hidden');
    }, 10500);
  }

  // ------ 鐵匠阿福衝裝爐 ------
  openForge() {
    this.forgeOpen = true;
    this.root.querySelector('#forge-backdrop').classList.remove('hidden');
    this.root.querySelector('#forge-progress-fill').style.width = '0%';
    this.root.querySelector('#forge-result').className = 'forge-result';
    this.root.querySelector('#forge-result').textContent = '準備好就可以敲落去喇！(+1~+4 必成)';
    this._refreshForgePanel();
  }

  closeForge() {
    this.forgeOpen = false;
    this.root.querySelector('#forge-backdrop').classList.add('hidden');
  }

  _refreshForgePanel() {
    const snap = this.lastHud;
    if (!snap) return;
    const cls = CLASSES[snap.classId] || CLASSES.maid;
    const enh = snap.enhance || 0;
    const next = ENHANCE_TABLE[enh];

    this.root.querySelector('#forge-scroll-cnt').textContent = String(snap.scrolls);
    const chk = this.root.querySelector('#chk-protect');
    if (snap.scrolls <= 0 || !next || enh < 4) {
      chk.checked = false;
      this.useProtectScroll = false;
    }
    chk.disabled = !next || enh < 4 || snap.scrolls <= 0;

    this.root.querySelectorAll('.milestone-tag').forEach((el) => {
      el.classList.toggle('reached', enh >= Number(el.dataset.ms));
    });

    const auraTxt = enh >= 10 ? '✨ 熾天使之翼' : enh >= 9 ? '🔥 紫炎粒子' : enh >= 7 ? '🌟 聖金光環' : enh >= 5 ? '💠 蒼藍靈光' : '凡品微光';
    const ped = this.root.querySelector('#forge-pedestal');
    const costGrid = this.root.querySelector('#forge-cost-grid');
    const btn = this.root.querySelector('#btn-do-forge');

    if (!next) {
      ped.innerHTML = `
        <div class="forge-weapon-name">⚔️ ${cls.weaponName}</div>
        <div class="forge-big-level">+10 滿階</div>
        <div class="forge-aura-badge">${auraTxt}</div>
      `;
      costGrid.innerHTML = `<div class="cost-pill" style="grid-column:span 2;justify-content:center;">🎉 已覺醒最高階熾天使之翼！</div>`;
      btn.disabled = true;
      btn.textContent = '已達 +10 巔峰';
      return;
    }

    const rateTxt = next.rate >= 1.0 ? '100% 必成' : `${Math.round(next.rate * 100)}% 成功`;
    ped.innerHTML = `
      <div class="forge-weapon-name">⚔️ ${cls.weaponName}</div>
      <div class="forge-big-level">+${enh} → +${next.targetLv}</div>
      <div class="forge-aura-badge">${auraTxt}・${rateTxt}</div>
    `;
    const goldShort = snap.gold < next.gold;
    const stoneShort = snap.stones < next.stones;
    costGrid.innerHTML = `
      <div class="cost-pill ${goldShort ? 'short' : ''}"><span>💰 金幣</span><span>${next.gold} / ${snap.gold}</span></div>
      <div class="cost-pill ${stoneShort ? 'short' : ''}"><span>💎 強化石</span><span>${next.stones} / ${snap.stones}</span></div>
    `;

    const canAfford = !goldShort && !stoneShort;
    btn.disabled = !canAfford || this.forging;
    btn.textContent = canAfford ? `🔨 強化至 +${next.targetLv}` : '材料或金幣不足';
  }

  _startForgeSequence() {
    if (this.forging || !this.lastHud) return;
    const snap = this.lastHud;
    const enh = snap.enhance || 0;
    const next = ENHANCE_TABLE[enh];
    if (!next || snap.gold < next.gold || snap.stones < next.stones) return;

    const scrollUsed = Boolean(this.useProtectScroll && enh >= 4 && snap.scrolls > 0);
    this.forging = true;
    const btn = this.root.querySelector('#btn-do-forge');
    const closeBtn = this.root.querySelector('#btn-close-forge');
    const npcBox = this.root.querySelector('#forge-npc-box');
    const fill = this.root.querySelector('#forge-progress-fill');
    const res = this.root.querySelector('#forge-result');

    btn.disabled = true;
    closeBtn.disabled = true;
    npcBox.classList.add('clanging');
    res.className = 'forge-result';
    res.textContent = '叮～噹～叮～噹～聖光鍛造中…';

    const duration = 1500;
    const start = performance.now();
    let lastClangStep = -1;

    const timer = setInterval(() => {
      const elapsed = performance.now() - start;
      fill.style.width = `${Math.min(100, (elapsed / duration) * 100)}%`;

      const step = Math.floor(elapsed / 350);
      if (step > lastClangStep && step < 4) {
        lastClangStep = step;
        this.audio?.playForgeClang(step);
      }

      if (elapsed >= duration) {
        clearInterval(timer);
        npcBox.classList.remove('clanging');
        this.forging = false;
        closeBtn.disabled = false;

        const success = Math.random() < next.rate;
        let newEnhance = enh;
        let protectedFail = false;

        if (success) {
          newEnhance = next.targetLv;
          this.audio?.playForgeSuccess(newEnhance);
          res.className = 'forge-result success';
          res.textContent = newEnhance === 10 ? '🌟 神蹟！！+10 熾天使之翼覺醒！！' : `✨ 成功強化至 +${newEnhance}（${next.label}）！`;
        } else if (scrollUsed) {
          protectedFail = true;
          this.audio?.playForgeFail(true);
          res.className = 'forge-result protected';
          res.textContent = `🛡 守護卷發動！武器平安保留在 +${enh}！`;
        } else {
          newEnhance = 0;
          this.audio?.playForgeFail(false);
          res.className = 'forge-result fail';
          res.textContent = '💥 噹——！強化失敗歸零…';
        }

        this.cb.onForgeResult?.({
          newEnhance, oldEnhance: enh, goldCost: next.gold,
          stoneCost: next.stones, scrollUsed, success, protectedFail,
        });
        this._refreshForgePanel();
      }
    }, 35);
  }
}
