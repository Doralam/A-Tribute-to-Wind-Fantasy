/**
 * src/main.js
 * 天使風色幻想 Web — 主程式入口
 * 串接：資源預載、localStorage 存檔、AudioEngine、GameEngine、NetworkManager、GameUI。
 */

import { loadAllAssets } from './assetManifest.js';
import { AudioEngine } from './audio.js';
import { GameEngine, WORLD_W, WORLD_H } from './engine.js';
import { GameUI } from './ui.js';
import { NetworkManager } from './network.js';
import { isFirebaseConfigured } from './firebaseConfig.js';

const SAVE_KEY = 'wind_fantasy_save_v1';
const PLAYER_ID_KEY = 'wind_fantasy_pid_v1';

function getOrCreatePlayerId() {
  // 每個分頁使用 sessionStorage 確保「開兩個分頁測試雙人連線」擁有獨立 ID！
  let id = sessionStorage.getItem(PLAYER_ID_KEY);
  if (!id) {
    id = `p_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36).slice(-4)}`;
    sessionStorage.setItem(PLAYER_ID_KEY, id);
  }
  return id;
}

function loadSaveData() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function persistSaveData(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

function defaultSave() {
  return {
    name: '',
    classId: 'maid',
    lv: 1,
    exp: 0,
    gold: 5000,
    stones: 6,
    scrolls: 2,
    redPotions: 30,
    bluePotions: 30,
    gearBonus: 0,
    enhance: 0,
  };
}

function getRoomFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('room');
  if (!raw) return 'ANGEL-01';
  return raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 12) || 'ANGEL-01';
}

async function copyInviteLink(roomCode, ui) {
  const url = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomCode)}`;
  try {
    await navigator.clipboard.writeText(url);
    ui.addChat('system', `📋 已複製邀請連結：${url}`);
  } catch {
    ui.addChat('system', `📋 邀請房號：${roomCode}（網址加上 ?room=${roomCode}）`);
  }
  try {
    const u = new URL(window.location.href);
    u.searchParams.set('room', roomCode);
    window.history.replaceState({}, '', u.toString());
  } catch {
    // ignore
  }
}

async function boot() {
  const canvas = document.getElementById('game-canvas');
  const uiRoot = document.getElementById('ui-root');
  const loadingOverlay = document.getElementById('loading-overlay');
  const loadingFill = document.getElementById('loading-bar-fill');
  const loadingText = document.getElementById('loading-text');

  // 1. 預載圖片資源
  const { assets, failed } = await loadAllAssets((ratio, done, total) => {
    const pct = Math.round(ratio * 100);
    loadingFill.style.width = `${pct}%`;
    loadingText.textContent = `正在召喚天使城聖光資源… ${pct}% (${done}/${total})`;
  });

  if (failed.length > 0) {
    console.info('[Boot] 部分資源使用粉彩佔位圖：', failed);
  }

  // 2. 初始化核心模組
  const playerId = getOrCreatePlayerId();
  const audio = new AudioEngine();
  let saveData = { ...defaultSave(), ...(loadSaveData() || {}) };

  let ui = null;
  let engine = null;
  let network = null;

  network = new NetworkManager(playerId, {
    onStatusChange: (status) => {
      ui?.setConnectionStatus(status);
    },
    onPlayersUpdate: (playersMap) => {
      engine?.updateRemotePlayers(playersMap);
    },
    onPlayerLeave: (id) => {
      engine?.removeRemotePlayer(id);
    },
    onBossUpdate: (bossState) => {
      engine?.syncBossFromNetwork(bossState);
    },
    onChat: (sender, text) => {
      ui?.addChat('general', text, sender);
    },
    onBroadcast: (text) => {
      ui?.enqueueBroadcast(text);
    },
  });

  engine = new GameEngine(canvas, assets, audio, {
    onHudUpdate: (snap) => {
      ui?.updateHud(snap);
      ui?.drawMinimap(engine.getMinimapData());
    },
    onStateSync: (state) => {
      network?.sendState(state);
    },
    onDamageBoss: (dmg) => {
      network?.damageBoss(dmg);
    },
    onBossRespawn: () => {
      network?.resetBoss();
    },
    onSave: (snap) => {
      saveData = snap;
      persistSaveData(snap);
    },
    onSystemLog: (msg) => {
      ui?.addChat('system', msg, '【系統】');
    },
    onBroadcast: (msg) => {
      ui?.enqueueBroadcast(msg);
      network?.sendBroadcast(msg);
    },
    onOpenForge: () => {
      ui?.openForge();
    },
    onFocusChat: () => {
      ui?.focusChat();
    },
  });

  ui = new GameUI(uiRoot, assets, audio, {
    onEnterGame: async ({ nickname, classId, roomCode }) => {
      saveData = {
        ...saveData,
        name: nickname,
        classId,
      };
      persistSaveData(saveData);

      ui.enterGameView(classId);
      engine.applySaveData(saveData, playerId);

      // 更新網址房號方便分享
      try {
        const u = new URL(window.location.href);
        u.searchParams.set('room', roomCode);
        window.history.replaceState({}, '', u.toString());
      } catch {
        // ignore
      }

      await network.connect(roomCode, engine.getNetworkState());
      ui.addChat('system', `歡迎【${nickname}】降臨天使城！房號：${roomCode}（5倍經驗／極高掉率已啟動）`, '【系統】');
      ui.addChat('system', '提示：點擊右側【彩虹草原】打怪撿寶、點廣場【鐵匠阿福】衝 +10 熾天使之翼、按 F8 一鍵內掛！', '【系統】');
      if (network.getMode() === 'local') {
        ui.addChat('system', '目前為本地多開測試模式：喺瀏覽器再開多個相同網址分頁，即可即時見到雙人同步走位、吹水同天使翼！', '【系統】');
      }
    },
    onCopyInvite: (roomCode) => copyInviteLink(roomCode, ui),
    onResetSave: () => {
      localStorage.removeItem(SAVE_KEY);
      saveData = defaultSave();
      ui.prefillLogin({
        nickname: '',
        classId: 'maid',
        roomCode: getRoomFromUrl(),
        isFirebase: isFirebaseConfigured(),
      });
      ui.addChat('system', '已重置本機存檔，請重新輸入暱稱與職業。');
    },
    onSendChat: (text) => {
      const sender = engine.player.name;
      ui.addChat('general', text, sender);
      engine.showChatBubble(text);
      network.sendChat(sender, text);
    },
    onUseSkill: (idx) => engine.useSkill(idx),
    onRedPotion: () => engine.useRedPotion(),
    onBluePotion: () => engine.useBluePotion(),
    onToggleSit: () => engine.toggleSit(),
    onToggleAutoBot: () => engine.toggleAutoBot(),
    onEmote: (icon) => engine.showEmote(icon),
    onMinimapClick: (rx, ry) => {
      engine.moveToWorldPoint(rx * WORLD_W, ry * WORLD_H, true);
    },
    onForgeResult: ({ newEnhance, oldEnhance, goldCost, stoneCost, scrollUsed, success, protectedFail }) => {
      engine.applyForgeOutcome({ newEnhance, goldCost, stoneCost, scrollUsed, success, protectedFail });
      const pname = engine.player.name;
      if (success && newEnhance >= 7) {
        const msg = newEnhance === 10
          ? `神蹟！！恭喜 ${pname} 衝上【+10 熾天使之翼】！！全天使城為你拍翼歡呼！`
          : `歐氣爆發！恭喜 ${pname} 成功強化武器至 +${newEnhance}！`;
        ui.enqueueBroadcast(msg);
        network.sendBroadcast(msg);
      } else if (!success && !protectedFail && oldEnhance >= 5) {
        const msg = `拍拍 ${pname}！挑戰 +${oldEnhance + 1} 時武器「噹」一聲爆裝歸零了…`;
        ui.enqueueBroadcast(msg);
        network.sendBroadcast(msg);
      }
    },
  });

  // 3. 預填登入資訊並啟動背景渲染
  ui.prefillLogin({
    nickname: saveData.name || '',
    classId: saveData.classId || 'maid',
    roomCode: getRoomFromUrl(),
    isFirebase: isFirebaseConfigured(),
  });
  engine.start();

  // 淡出載入遮罩
  loadingOverlay.style.opacity = '0';
  setTimeout(() => loadingOverlay.remove(), 420);
}

boot().catch((err) => {
  console.error('[Boot Error]', err);
});
