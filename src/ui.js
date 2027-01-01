/**
 * src/ui.js
 * 2009–2013 經典港台日系 MMORPG 介面疊加層
 * 包含：懷舊登入／開房大廳、左上狀態框、正上跑馬燈＋世界王血條、
 * 右上雷達小地圖、左下分頁聊天室、正下 F1-F8 技能快捷列、表情面板、鐵匠阿福衝裝爐。
 */

import {
  CLASSES,
  CLASS_ORDER,
  EMOTES,
  ENHANCE_TABLE,
  createPortraitDataUrl,
} from './assetManifest.js';

function assetSrc(img) {
  if (!img) return '';
  if (img.src) return img.src;
  if (typeof img.toDataURL === 'function') return img.toDataURL();
  return '';
}

export class GameUI {
  constructor(root, assets, audio, callbacks) {
    this.root = root;
    this.assets = assets;
    this.audio = audio;
    this.cb = callbacks || {};

    this.selectedClassId = 'maid';
    this.chatTab = 'general'; // general | broadcast | system
    this.chatMessages = { general: [], broadcast: [], system: [] };
    this.chatTranslucent = false;
    this.emoteOpen = false;
    this.forgeOpen = false;
    this.forging = false;
    this.useProtectScroll = false;
    this.broadcastQueue = [];
    this.broadcastPlaying = false;
    this.lastHud = null;
    this.connMode = { mode: 'local', roomCode: 'ANGEL-01' };

    this._renderSkeleton();
    this._bindEvents();
  }

  _renderSkeleton() {
    const classCardsHtml = CLASS_ORDER.map((cid) => {
      const c = CLASSES[cid];
      const imgSrc = assetSrc(this.assets[c.spriteKey]);
      return `
        <button type="button" class="class-card ${cid === this.selectedClassId ? 'selected' : ''}" data-class="${cid}">
          <img src="${imgSrc}" alt="${c.name}" draggable="false" />
          <div class="class-card-name">${c.name}</div>
          <div class="class-card-title">${c.title}</div>
        </button>
      `;
    }).join('');

    const emotesHtml = EMOTES.map(
      (e) => `<button type="button" class="emote-btn" data-emote="${e.icon}" title="${e.label}">${e.icon}</button>`,
    ).join('');

    this.root.innerHTML = `
      <!-- 1. 登入／開房視窗 -->
      <div id="login-backdrop" class="login-backdrop">
        <div class="crystal-panel login-card">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>
          <div class="login-header">
            <div class="login-title">✦ 天使風色幻想 Web ✦</div>
            <div class="login-badge">2.5D 懷舊日系 MMORPG・5 倍經驗私服連線版</div>
          </div>

          <div id="class-grid" class="class-grid">${classCardsHtml}</div>
          <div id="class-detail-bar" class="class-detail-bar"></div>

          <div class="login-form-row">
            <div class="form-group">
              <label for="input-nickname">角色暱稱</label>
              <input id="input-nickname" class="rpg-input" type="text" maxlength="12" placeholder="輸入你的勇者暱稱" />
            </div>
            <div class="form-group">
              <label for="input-room">分流房號（預設 ANGEL-01）</label>
              <div class="room-input-row">
                <input id="input-room" class="rpg-input" type="text" maxlength="12" placeholder="ANGEL-01" />
                <button type="button" id="btn-create-room" class="rpg-btn blue" style="white-space:nowrap;">建立私人房</button>
                <button type="button" id="btn-copy-login-link" class="rpg-btn" style="white-space:nowrap;" title="複製邀請連結">複製</button>
              </div>
            </div>
          </div>

          <div class="login-actions">
            <div>
              <div id="login-conn-hint" class="login-hint">🟡 未設定 Firebase，將以本地多開測試模式啟動（開兩個分頁即可雙人連線）</div>
              <button type="button" id="btn-reset-save" class="text-link-btn">重置本機角色存檔</button>
            </div>
            <button type="button" id="btn-enter-game" class="rpg-btn login-enter-btn">✦ 進入天使城 ✦</button>
          </div>
        </div>
      </div>

      <!-- 2. 左上角狀態框 -->
      <div id="hud-status" class="crystal-panel hud-status hidden">
        <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
        <div class="corner-gem bl"></div><div class="corner-gem br"></div>
        <div class="portrait-wrap">
          <div class="portrait-frame"><img id="hud-portrait" alt="頭像" /></div>
          <div id="hud-lv" class="lv-badge">LV.1</div>
        </div>
        <div class="status-info">
          <div class="status-name-row">
            <div id="hud-name" class="status-name">天使旅人</div>
            <div id="hud-enh" class="enhance-pill">+0</div>
          </div>
          <div id="hud-title" class="status-title-sub">天使城侍從長</div>

          <div class="bar-row"><div id="bar-hp" class="bar-fill hp" style="width:100%"></div><div class="bar-label"><span>HP</span><span id="txt-hp">360/360</span></div></div>
          <div class="bar-row"><div id="bar-mp" class="bar-fill mp" style="width:100%"></div><div class="bar-label"><span>MP</span><span id="txt-mp">180/180</span></div></div>
          <div class="bar-row"><div id="bar-exp" class="bar-fill exp" style="width:0%"></div><div class="bar-label"><span>EXP 5x</span><span id="txt-exp">0%</span></div></div>

          <div class="res-strip">
            <span id="res-gold">💰 5000</span>
            <span id="res-stones">💎 6</span>
            <span id="res-scrolls">📜 2</span>
          </div>
        </div>
      </div>

      <!-- 3. 正上方全服跑馬燈與世界王血條 -->
      <div id="hud-top-center" class="hud-top-center hidden">
        <div id="marquee-banner" class="marquee-banner hidden">
          <span id="marquee-text" class="marquee-text"></span>
        </div>
        <div id="boss-bar-panel" class="boss-bar-panel">
          <div class="boss-bar-header">
            <span>👑 黃金熾天使波利王（世界王）</span>
            <span id="boss-status-txt">Lv.20・出沒中</span>
          </div>
          <div class="boss-hp-track">
            <div id="boss-hp-fill" class="boss-hp-fill" style="width:100%"></div>
            <div id="boss-hp-num" class="boss-hp-num">9000 / 9000</div>
          </div>
        </div>
      </div>

      <!-- 4. 右上角雷達小地圖 -->
      <div id="hud-minimap" class="crystal-panel hud-minimap hidden">
        <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
        <div class="corner-gem bl"></div><div class="corner-gem br"></div>
        <div id="minimap-title" class="minimap-title">天使城．聖光廣場（5倍經驗分流）</div>
        <div id="minimap-wrap" class="minimap-canvas-wrap" title="點擊小地圖快速移動">
          <canvas id="minimap-canvas" width="214" height="120"></canvas>
        </div>
        <div class="minimap-legend">
          <span>🟢我</span><span>🔵隊友</span><span>🟡鐵匠</span><span>💀王</span><span id="online-count">在線 1</span>
        </div>
        <div class="minimap-controls">
          <button type="button" id="btn-copy-room" class="rpg-btn blue mini-btn">複製房號</button>
          <button type="button" id="btn-mute" class="rpg-btn mini-btn">🔊 音效</button>
        </div>
        <div id="conn-pill" class="conn-pill local">🟡 本地多開測試模式（開兩個分頁即可測試雙人連線）</div>
      </div>

      <!-- 5. 左下角分頁聊天室 -->
      <div id="hud-chat" class="crystal-panel hud-chat hidden">
        <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
        <div class="corner-gem bl"></div><div class="corner-gem br"></div>
        <div class="chat-tabs">
          <button type="button" class="chat-tab active" data-tab="general">一般</button>
          <button type="button" class="chat-tab" data-tab="broadcast">全服廣播</button>
          <button type="button" class="chat-tab" data-tab="system">系統／掉寶</button>
          <button type="button" id="btn-chat-alpha" class="chat-util-btn" title="切換半透明">半透</button>
        </div>
        <div id="chat-log" class="chat-log"></div>
        <form id="chat-form" class="chat-input-row">
          <input id="chat-input" class="rpg-input" type="text" maxlength="60" placeholder="按 Enter 吹水（頭頂彈對話氣泡）" />
          <button type="submit" class="rpg-btn blue" style="padding:5px 10px;font-size:12px;">發送</button>
        </form>
      </div>

      <!-- 6. 正下方 F1–F8 經典技能快捷列與表情面板 -->
      <div id="hud-hotbar-wrap" class="hud-hotbar-wrap hidden">
        <div id="emote-picker" class="crystal-panel emote-picker hidden">${emotesHtml}</div>
        <div class="crystal-panel hud-hotbar">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>

          <button type="button" class="slot-btn" data-skill="0"><span class="slot-key">F1</span><span class="slot-icon" id="sk-ic-0">🧹</span><div class="slot-cd" id="sk-cd-0"></div></button>
          <button type="button" class="slot-btn" data-skill="1"><span class="slot-key">F2</span><span class="slot-icon" id="sk-ic-1">🪽</span><div class="slot-cd" id="sk-cd-1"></div></button>
          <button type="button" class="slot-btn" data-skill="2"><span class="slot-key">F3</span><span class="slot-icon" id="sk-ic-2">🍵</span><div class="slot-cd" id="sk-cd-2"></div></button>
          <button type="button" class="slot-btn" data-skill="3"><span class="slot-key">F4</span><span class="slot-icon" id="sk-ic-3">🌀</span><div class="slot-cd" id="sk-cd-3"></div></button>

          <div class="hotbar-divider"></div>

          <button type="button" class="slot-btn" id="btn-red-pot" title="紅水回復 HP (F5)"><span class="slot-key">F5</span><span class="slot-icon">🧪</span><span class="slot-sub" id="cnt-red">30</span></button>
          <button type="button" class="slot-btn" id="btn-blue-pot" title="藍水回復 MP (F6)"><span class="slot-key">F6</span><span class="slot-icon">🔹</span><span class="slot-sub" id="cnt-blue">30</span></button>
          <button type="button" class="slot-btn" id="btn-sit" title="坐下快速回魔 (F7 / Insert)"><span class="slot-key">F7</span><span class="slot-icon">🪑</span><span class="slot-sub">坐</span></button>
          <button type="button" class="slot-btn" id="btn-autobot" title="一鍵私服內掛 (F8)"><span class="slot-key">F8</span><span class="slot-icon">🤖</span><span class="slot-sub">掛</span></button>

          <div class="hotbar-divider"></div>

          <button type="button" class="slot-btn" id="btn-open-forge" title="鐵匠阿福 +10 衝裝爐"><span class="slot-icon">⚒️</span><span class="slot-sub">強化</span></button>
          <button type="button" class="slot-btn" id="btn-toggle-emote" title="頭頂動漫表情"><span class="slot-icon">😊</span><span class="slot-sub">表情</span></button>
        </div>
      </div>

      <!-- 7. 鐵匠阿福 +1~+10 衝裝爐視窗 -->
      <div id="forge-backdrop" class="modal-backdrop hidden">
        <div class="crystal-panel forge-card">
          <div class="corner-gem tl"></div><div class="corner-gem tr"></div>
          <div class="corner-gem bl"></div><div class="corner-gem br"></div>
          <div class="forge-header">
            <div class="forge-title">⚒️ 鐵匠阿福・聖光衝裝爐（+1 ~ +10）</div>
            <button type="button" id="btn-close-forge" class="rpg-btn rose" style="padding:3px 10px;">關閉</button>
          </div>

          <div class="forge-body">
            <div id="forge-npc-box" class="forge-npc">
              <img src="${assetSrc(this.assets.npc_blacksmith)}" alt="鐵匠阿福" />
              <div style="font-size:11px;font-weight:900;color:#5e3408;">叮叮噹噹～包準發光！</div>
            </div>
            <div id="forge-stats" class="forge-stats"></div>
          </div>

          <div id="forge-milestones" class="forge-milestones">
            <div class="milestone-tag" data-ms="5">+5<br/>蒼藍靈光</div>
            <div class="milestone-tag" data-ms="7">+7<br/>聖金光環</div>
            <div class="milestone-tag" data-ms="9">+9<br/>紫炎粒子</div>
            <div class="milestone-tag" data-ms="10">+10<br/>熾天使之翼</div>
          </div>

          <label class="forge-protect-row">
            <input type="checkbox" id="chk-protect" />
            <span>使用【防爆守護卷】保護（失敗不歸零，持有：<strong id="forge-scroll-cnt">0</strong> 張）</span>
          </label>

          <div class="forge-progress-wrap">
            <div id="forge-progress-fill" class="forge-progress-fill"></div>
          </div>
          <div id="forge-result" class="forge-result">準備好就可以敲落去喇！(+1~+4 必成)</div>

          <div style="display:flex;justify-content:center;gap:10px;">
            <button type="button" id="btn-do-forge" class="rpg-btn" style="padding:9px 28px;font-size:15px;">🔨 開始強化</button>
          </div>
        </div>
      </div>
    `;

    this.root.classList.remove('hidden');
    this._refreshClassDetail();
    this._updateMuteBtn();
  }

  _bindEvents() {
    // 選擇職業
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

    // 建私人房
    this.root.querySelector('#btn-create-room').addEventListener('click', () => {
      this.audio?.playClick();
      const code = this._generateRoomCode();
      this.root.querySelector('#input-room').value = code;
      const hint = this.root.querySelector('#login-conn-hint');
      if (hint) {
        hint.textContent = `✨ 已建立私人房號：${code}（按「複製」即可分享邀請連結 ?room=${code} 俾朋友）`;
      }
      this.addChat('system', `已生成私人房號：${code}（按「複製」可分享連結俾朋友！）`);
    });

    // 複製邀請連結
    const copyAction = (ev) => {
      this.audio?.playClick();
      const btn = ev?.currentTarget;
      const roomVal = (this.root.querySelector('#input-room').value || this.connMode.roomCode || 'ANGEL-01').trim().toUpperCase();
      this.cb.onCopyInvite?.(roomVal);
      if (btn) {
        if (!btn.dataset.origLabel) btn.dataset.origLabel = btn.textContent;
        btn.textContent = '已複製 ✓';
        clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(() => {
          btn.textContent = btn.dataset.origLabel;
        }, 1800);
      }
    };
    this.root.querySelector('#btn-copy-login-link').addEventListener('click', copyAction);
    this.root.querySelector('#btn-copy-room').addEventListener('click', copyAction);

    // 重置本機存檔
    this.root.querySelector('#btn-reset-save').addEventListener('click', () => {
      this.audio?.playClick();
      this.cb.onResetSave?.();
    });

    // 進入遊戲
    this.root.querySelector('#btn-enter-game').addEventListener('click', () => {
      this.audio?.unlock();
      this.audio?.playClick();
      const nickname = (this.root.querySelector('#input-nickname').value || '天使旅人').trim().slice(0, 12);
      const roomCode = (this.root.querySelector('#input-room').value || 'ANGEL-01').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '') || 'ANGEL-01';
      this.cb.onEnterGame?.({ nickname, classId: this.selectedClassId, roomCode });
    });

    // 聊天分頁
    this.root.querySelectorAll('.chat-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.audio?.playClick();
        this.chatTab = btn.dataset.tab;
        this.root.querySelectorAll('.chat-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === this.chatTab));
        this._renderChatLog();
      });
    });

    // 半透明切換
    this.root.querySelector('#btn-chat-alpha').addEventListener('click', () => {
      this.audio?.playClick();
      this.chatTranslucent = !this.chatTranslucent;
      this.root.querySelector('#hud-chat').classList.toggle('translucent', this.chatTranslucent);
    });

    // 發送聊天
    this.root.querySelector('#chat-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = this.root.querySelector('#chat-input');
      const text = input.value.trim();
      if (!text) {
        input.blur();
        return;
      }
      input.value = '';
      input.blur();
      this.cb.onSendChat?.(text);
    });

    // 技能快捷鍵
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
    this.root.querySelector('#btn-mute').addEventListener('click', () => {
      this.audio?.toggleMute();
      this._updateMuteBtn();
    });

    // 表情面板
    this.root.querySelector('#btn-toggle-emote').addEventListener('click', () => {
      this.audio?.playClick();
      this.emoteOpen = !this.emoteOpen;
      this.root.querySelector('#emote-picker').classList.toggle('hidden', !this.emoteOpen);
    });
    this.root.querySelectorAll('.emote-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.cb.onEmote?.(btn.dataset.emote);
        this.emoteOpen = false;
        this.root.querySelector('#emote-picker').classList.add('hidden');
      });
    });

    // 點擊雷達小地圖移動
    this.root.querySelector('#minimap-wrap').addEventListener('click', (e) => {
      const canvas = this.root.querySelector('#minimap-canvas');
      const rect = canvas.getBoundingClientRect();
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      this.cb.onMinimapClick?.(rx, ry);
    });

    // 鐵匠衝裝爐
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

  _generateRoomCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  _refreshClassDetail() {
    const c = CLASSES[this.selectedClassId];
    if (!c) return;
    const bar = this.root.querySelector('#class-detail-bar');
    bar.innerHTML = `
      <div><strong>${c.name}</strong>・${c.bio}</div>
      <div class="class-stat-pills">
        <span class="stat-pill">HP ${c.baseStats.hp}</span>
        <span class="stat-pill">ATK ${c.baseStats.atk}</span>
        <span class="stat-pill">MP ${c.baseStats.mp}</span>
        <span class="stat-pill">爆擊 ${Math.round(c.baseStats.crit * 100)}%</span>
      </div>
    `;
  }

  _updateMuteBtn() {
    const btn = this.root.querySelector('#btn-mute');
    if (btn) btn.textContent = this.audio?.isMuted() ? '🔇 靜音' : '🔊 音效';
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
    const hint = this.root.querySelector('#login-conn-hint');
    if (hint) {
      hint.textContent = isFirebase
        ? '🟢 已偵測到 Firebase Realtime Database 設定，進入即開啟全球即時連線！'
        : '🟡 未設定 Firebase，將自動啟用「本地多開測試模式（開兩個分頁即可測試雙人連線）」';
    }
  }

  enterGameView(classId) {
    this.root.querySelector('#login-backdrop').classList.add('hidden');
    ['#hud-status', '#hud-top-center', '#hud-minimap', '#hud-chat', '#hud-hotbar-wrap'].forEach((sel) => {
      this.root.querySelector(sel).classList.remove('hidden');
    });

    const cls = CLASSES[classId] || CLASSES.maid;
    const portrait = createPortraitDataUrl(this.assets[cls.spriteKey], cls.spriteKey);
    this.root.querySelector('#hud-portrait').src = portrait;
    this.root.querySelector('#hud-title').textContent = cls.title;

    cls.skills.forEach((sk, i) => {
      this.root.querySelector(`#sk-ic-${i}`).textContent = sk.icon;
      const slot = this.root.querySelector(`[data-skill="${i}"]`);
      if (slot) slot.title = `${sk.key} ${sk.name}（MP ${sk.mpCost}）：${sk.desc}`;
    });
    this._renderChatLog();
  }

  setConnectionStatus({ mode, roomCode }) {
    this.connMode = { mode, roomCode };
    const pill = this.root.querySelector('#conn-pill');
    if (!pill) return;
    if (mode === 'firebase') {
      pill.className = 'conn-pill firebase';
      pill.textContent = `🟢 全球即時連線中・房號 ${roomCode}`;
    } else {
      pill.className = 'conn-pill local';
      pill.textContent = `🟡 本地多開測試模式（房號 ${roomCode}・開兩個分頁即可測試雙人連線）`;
    }
  }

  focusChat() {
    const input = this.root.querySelector('#chat-input');
    if (input) input.focus();
  }

  updateHud(snap) {
    if (!snap) return;
    this.lastHud = snap;

    this.root.querySelector('#hud-lv').textContent = `LV.${snap.lv}`;
    this.root.querySelector('#hud-name').textContent = snap.name;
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
    this.root.querySelector('#txt-exp').textContent = `${expPct.toFixed(1)}%`;

    this.root.querySelector('#res-gold').textContent = `💰 ${snap.gold}`;
    this.root.querySelector('#res-stones').textContent = `💎 ${snap.stones}`;
    this.root.querySelector('#res-scrolls').textContent = `📜 ${snap.scrolls}`;

    this.root.querySelector('#cnt-red').textContent = String(snap.redPotions);
    this.root.querySelector('#cnt-blue').textContent = String(snap.bluePotions);
    this.root.querySelector('#btn-sit').classList.toggle('active-toggle', Boolean(snap.sitting));
    this.root.querySelector('#btn-autobot').classList.toggle('active-toggle', Boolean(snap.autoBot));

    // 扇形冷卻遮罩 (conic-gradient)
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

    // 世界王血條
    const bossPct = snap.boss.alive ? Math.max(0, Math.min(100, (snap.boss.hp / snap.boss.maxHp) * 100)) : 0;
    this.root.querySelector('#boss-hp-fill').style.width = `${bossPct}%`;
    this.root.querySelector('#boss-hp-num').textContent = snap.boss.alive
      ? `${snap.boss.hp} / ${snap.boss.maxHp}`
      : `討伐完成・${snap.boss.respawnSec} 秒後降臨`;
    this.root.querySelector('#boss-status-txt').textContent = snap.boss.alive
      ? 'Lv.20・熾天使祭壇出沒中！'
      : `倒數 ${snap.boss.respawnSec}s 重生`;

    this.root.querySelector('#online-count').textContent = `在線 ${snap.onlineCount}`;
    this.root.querySelector('#minimap-title').textContent = snap.zoneName || '天使城．聖光廣場（5倍經驗分流）';

    if (this.forgeOpen && !this.forging) {
      this._refreshForgePanel();
    }
  }

  drawMinimap(data) {
    const canvas = this.root.querySelector('#minimap-canvas');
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

    // 鐵匠黃點
    ctx.fillStyle = '#ffe04d';
    ctx.strokeStyle = '#633c00';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(data.blacksmith.x * sx, data.blacksmith.y * sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 世界王紅骷髏
    if (data.boss) {
      ctx.font = data.boss.alive ? '12px sans-serif' : '9px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ff384c';
      ctx.fillText('💀', data.boss.x * sx, data.boss.y * sy + 4);
    }

    // 朋友藍點
    for (const r of data.remotes) {
      ctx.fillStyle = '#38a3ff';
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(r.x * sx, r.y * sy, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 自己綠點
    ctx.fillStyle = '#34f577';
    ctx.strokeStyle = '#0e4f23';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(data.self.x * sx, data.self.y * sy, 4.8, 0, Math.PI * 2);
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
    this.addChat('broadcast', text, '【全服公告】');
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
    // Reset animation cleanly
    txt.style.animation = 'none';
    void txt.offsetWidth;
    txt.textContent = `📣 ${text}`;
    txt.style.animation = '';

    setTimeout(() => {
      this.broadcastPlaying = false;
      if (this.broadcastQueue.length > 0) {
        this._pumpBroadcast();
      } else {
        banner.classList.add('hidden');
      }
    }, 10500);
  }

  // ------ 鐵匠阿福衝裝爐 ------
  openForge() {
    this.forgeOpen = true;
    this.root.querySelector('#forge-backdrop').classList.remove('hidden');
    this.root.querySelector('#forge-progress-fill').style.width = '0%';
    this.root.querySelector('#forge-result').className = 'forge-result';
    this.root.querySelector('#forge-result').textContent = '準備好就可以敲落去喇！(+1~+4 必成，+10 解鎖天使翼)';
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
      const ms = Number(el.dataset.ms);
      el.classList.toggle('reached', enh >= ms);
    });

    const statsEl = this.root.querySelector('#forge-stats');
    const btn = this.root.querySelector('#btn-do-forge');
    if (!next) {
      statsEl.innerHTML = `
        <div class="forge-weapon-line">✨ ${cls.weaponName} +10（神話滿階）</div>
        <div>🎉 恭喜！你嘅武器已經覺醒<strong>熾天使之翼</strong>！</div>
        <div>全房朋友即時見到你背後發光拍翼！</div>
      `;
      btn.disabled = true;
      btn.textContent = '已達最高 +10';
      return;
    }

    const canAfford = snap.gold >= next.gold && snap.stones >= next.stones;
    const riskTxt = next.rate >= 1.0 ? '<span style="color:#1b7e34">100% 必成</span>' : `<span style="color:#b82535">${Math.round(next.rate * 100)}%（失敗歸零）</span>`;
    statsEl.innerHTML = `
      <div class="forge-weapon-line">${cls.weaponName} <span style="color:#c47a00">+${enh} → +${next.targetLv}</span></div>
      <div>成功率：<strong>${riskTxt}</strong></div>
      <div>解鎖特效：<strong>${next.label}</strong></div>
      <div>花費：💰 <strong>${next.gold}</strong>（持有 ${snap.gold}） / 💎 <strong>${next.stones}</strong>（持有 ${snap.stones}）</div>
    `;
    btn.disabled = !canAfford || this.forging;
    btn.textContent = canAfford ? `🔨 強化至 +${next.targetLv}` : '金幣或強化石不足';
  }

  _startForgeSequence() {
    if (this.forging || !this.lastHud) return;
    const snap = this.lastHud;
    const enh = snap.enhance || 0;
    const next = ENHANCE_TABLE[enh];
    if (!next) return;
    if (snap.gold < next.gold || snap.stones < next.stones) return;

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
      const pct = Math.min(100, (elapsed / duration) * 100);
      fill.style.width = `${pct}%`;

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
          res.textContent = newEnhance === 10
            ? '🌟 神蹟降臨！！+10 熾天使之翼覺醒！！'
            : `✨ 恭喜成功強化至 +${newEnhance}（${next.label}）！`;
        } else if (scrollUsed) {
          protectedFail = true;
          this.audio?.playForgeFail(true);
          res.className = 'forge-result protected';
          res.textContent = `🛡 防爆守護卷發動！武器平安保留在 +${enh}！`;
        } else {
          newEnhance = 0;
          this.audio?.playForgeFail(false);
          res.className = 'forge-result fail';
          res.textContent = `💥 噹——！強化失敗，武器光輝消散歸零…`;
        }

        this.cb.onForgeResult?.({
          newEnhance,
          oldEnhance: enh,
          goldCost: next.gold,
          stoneCost: next.stones,
          scrollUsed,
          success,
          protectedFail,
        });
        this._refreshForgePanel();
      }
    }, 35);
  }
}
