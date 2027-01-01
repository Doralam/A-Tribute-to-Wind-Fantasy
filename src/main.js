/**
 * src/main.js
 * 天使風色幻想 Web — 串接主線劇情（StoryManager）、自動尋路、音效 BGM、2.5D 引擎與雙引擎連線
 */

import { loadAllAssets } from './assetManifest.js';
import { AudioEngine } from './audio.js';
import { GameEngine, WORLD_W, WORLD_H } from './engine.js';
import { GameUI } from './ui.js';
import { NetworkManager } from './network.js';
import { StoryManager } from './story.js';
import { isFirebaseConfigured } from './firebaseConfig.js';

const SAVE_KEY = 'wind_fantasy_save_v1';
const PLAYER_ID_KEY = 'wind_fantasy_pid_v1';

function isMobileScreen() {
  return window.innerWidth <= 768 || ('ontouchstart' in window && window.innerWidth < 900);
}

function getOrCreatePlayerId() {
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
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function persistSaveData(data) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage errors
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

  const { assets } = await loadAllAssets((ratio, done, total) => {
    const pct = Math.round(ratio * 100);
    loadingFill.style.width = `${pct}%`;
    loadingText.textContent = `正在召喚天使城聖光資源… ${pct}% (${done}/${total})`;
  });

  const playerId = getOrCreatePlayerId();
  const audio = new AudioEngine();
  const story = new StoryManager();
  let saveData = { ...defaultSave(), ...(loadSaveData() || {}) };

  let ui = null;
  let engine = null;
  let network = null;

  const refreshQuestUi = () => {
    ui?.updateQuestTracker(story.getTrackerInfo(engine?.player?.enhance ?? saveData.enhance, isMobileScreen()));
    ui?.setBossBarVisible(story.shouldShowBossBar(engine?.player?.x ?? 0));
  };

  const handleNpcInteract = (npcId) => {
    const res = story.handleNpcInteract(npcId, engine.player.enhance);
    if (res.shake) engine.addScreenShake(0.45, 7);
    if (res.rewards) {
      engine.grantRewards(res.rewards);
      if (res.rewards.titleUnlocked) engine.setPlayerTitle(res.rewards.titleUnlocked);
    }
    if (res.questChanged) refreshQuestUi();

    const after = () => {
      if (res.openForge) ui.openForge();
    };
    if (res.dialogue) {
      ui.playDialogue(res.dialogue, after);
    } else {
      after();
    }
  };

  network = new NetworkManager(playerId, {
    onStatusChange: (status) => ui?.setConnectionStatus(status),
    onPlayersUpdate: (playersMap) => engine?.updateRemotePlayers(playersMap),
    onPlayerLeave: (id) => engine?.removeRemotePlayer(id),
    onBossUpdate: (bossState) => engine?.syncBossFromNetwork(bossState),
    onChat: (sender, text) => ui?.addChat('general', text, sender),
    onBroadcast: (text) => ui?.enqueueBroadcast(text),
  });

  engine = new GameEngine(canvas, assets, audio, {
    getNpcMarker: (npcId) => story.getNpcMarker(npcId, engine?.player?.enhance ?? 0),
    onNpcInteract: handleNpcInteract,
    onMobKilled: (mobType) => {
      const res = story.onMobKilled(mobType);
      if (res.systemMsg) ui?.addChat('system', res.systemMsg, '【主線】');
      if (res.questChanged) refreshQuestUi();
    },
    onBossQuestDefeated: () => {
      const res = story.onBossDefeated();
      if (res.rewards) engine.grantRewards(res.rewards);
      if (res.broadcast) {
        ui.enqueueBroadcast(res.broadcast);
        network.sendBroadcast(res.broadcast);
      }
      if (res.systemMsg) ui.addChat('system', res.systemMsg, '【主線】');
      if (res.dialogue) ui.playDialogue(res.dialogue);
      if (res.questChanged) refreshQuestUi();
    },
    onHudUpdate: (snap) => {
      ui?.updateHud(snap);
      ui?.drawMinimap(engine.getMinimapData());
      ui?.setBossBarVisible(story.shouldShowBossBar(snap.x));
    },
    onStateSync: (state) => network?.sendState(state),
    onDamageBoss: (dmg) => network?.damageBoss(dmg),
    onBossRespawn: () => network?.resetBoss(),
    onSave: (snap) => {
      saveData = snap;
      persistSaveData(snap);
    },
    onSystemLog: (msg) => ui?.addChat('system', msg, '【系統】'),
    onBroadcast: (msg) => {
      ui?.enqueueBroadcast(msg);
      network?.sendBroadcast(msg);
    },
    onFocusChat: () => ui?.focusChat(),
  });

  ui = new GameUI(uiRoot, assets, audio, {
    onDialogueState: (active) => engine.setDialogueActive(active),
    onEnterGame: async ({ nickname, classId, roomCode }) => {
      saveData = { ...saveData, name: nickname, classId };
      persistSaveData(saveData);

      ui.enterGameView(classId);
      engine.applySaveData(saveData, playerId);
      engine.setPlayerTitle(story.getUnlockedTitle());
      refreshQuestUi();
      audio.setBgmZone('town');

      try {
        const u = new URL(window.location.href);
        u.searchParams.set('room', roomCode);
        window.history.replaceState({}, '', u.toString());
      } catch {
        // ignore
      }

      await network.connect(roomCode, engine.getNetworkState());
      const tip = isMobileScreen()
        ? '點擊地面移動、點左上【主線任務】自動尋路、點【掛機】輕鬆刷怪！'
        : '點擊地面移動、點左上【主線任務】自動尋路、按 F8 自動掛機！';
      ui.addChat('system', `歡迎【${nickname}】降臨天使城！${tip}`, '【系統】');

      // 首次入城 0.5 秒後自動彈出莉莉絲序章對話
      if (story.shouldPlayPrologue()) {
        setTimeout(() => {
          ui.playDialogue(story.getPrologueDialogue(), () => refreshQuestUi());
        }, 500);
      }
    },
    onSwitchRoom: async (roomCode) => {
      try {
        const u = new URL(window.location.href);
        u.searchParams.set('room', roomCode);
        window.history.replaceState({}, '', u.toString());
      } catch {
        // ignore
      }
      await network.connect(roomCode, engine.getNetworkState());
      ui.addChat('system', `已切換至房號：${roomCode}`, '【連線】');
    },
    onCopyInvite: (roomCode) => copyInviteLink(roomCode, ui),
    onResetSave: () => {
      localStorage.removeItem(SAVE_KEY);
      story.reset();
      saveData = defaultSave();
      ui.prefillLogin({
        nickname: '',
        classId: 'maid',
        roomCode: getRoomFromUrl(),
        isFirebase: isFirebaseConfigured(),
      });
    },
    onQuestTrackerClick: () => {
      const info = story.getTrackerInfo(engine.player.enhance, isMobileScreen());
      if (!info?.targetPos) return;
      if (info.targetType === 'forge') {
        engine.startAutoPath(info.targetPos.x, info.targetPos.y, {
          viaArchway: true,
          onArrive: () => ui.openForge(),
        });
      } else if (info.targetType === 'npc' && info.targetNpc) {
        engine.startAutoPath(info.targetPos.x, info.targetPos.y, {
          viaArchway: info.viaArchway,
          onArrive: () => handleNpcInteract(info.targetNpc),
        });
      } else if (info.targetType === 'prairie') {
        engine.startAutoPath(info.targetPos.x, info.targetPos.y, {
          viaArchway: true,
          onArrive: () => {
            const msg = isMobileScreen()
              ? '已到達彩虹草原！點右下【掛機】就可以自動刷怪撿寶啦～'
              : '已到達彩虹草原！可按 F8 或點【掛機】自動刷怪！';
            ui.addChat('system', msg, '【提示】');
          },
        });
      } else if (info.targetType === 'boss') {
        engine.startAutoPath(info.targetPos.x, info.targetPos.y, {
          viaArchway: true,
          onArrive: () => ui.addChat('system', '👑 已抵達熾天使祭壇！與朋友聯手討伐「黃金熾天使波利王」！', '【提示】'),
        });
      }
    },
    onQuickTravel: (wx, wy, viaArchway, npcId) => {
      engine.startAutoPath(wx, wy, {
        viaArchway,
        onArrive: npcId ? () => handleNpcInteract(npcId) : null,
      });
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
    onMinimapClick: (rx, ry) => engine.startAutoPath(rx * WORLD_W, ry * WORLD_H, { viaArchway: false }),
    onForgeResult: ({ newEnhance, oldEnhance, goldCost, stoneCost, scrollUsed, success, protectedFail }) => {
      engine.applyForgeOutcome({ newEnhance, goldCost, stoneCost, scrollUsed, success, protectedFail });
      const pname = engine.player.name;

      // 全服廣播
      if (success && newEnhance >= 7) {
        const msg = newEnhance === 10
          ? `神蹟！！恭喜 ${pname} 衝上【+10 熾天使之翼】！！全天使城為你拍翼歡呼！`
          : `歐氣爆發！恭喜 ${pname} 成功強化武器至 +${newEnhance}！`;
        ui.enqueueBroadcast(msg);
        network.sendBroadcast(msg);
      } else if (!success && !protectedFail && oldEnhance >= 5) {
        const msg = `拍拍 ${pname}！挑戰 +${oldEnhance + 1} 時武器爆裝歸零了…`;
        ui.enqueueBroadcast(msg);
        network.sendBroadcast(msg);
      }

      // 主線強化里程碑推進（Ch.1 +3 / Ch.3 +5）
      if (success) {
        const qRes = story.onEnhanceChanged(newEnhance);
        if (qRes.completed) {
          if (qRes.rewards) engine.grantRewards(qRes.rewards);
          ui.closeForge();
          if (qRes.dialogue) ui.playDialogue(qRes.dialogue);
        }
        refreshQuestUi();
      }
    },
  });

  ui.prefillLogin({
    nickname: saveData.name || '',
    classId: saveData.classId || 'maid',
    roomCode: getRoomFromUrl(),
    isFirebase: isFirebaseConfigured(),
  });
  engine.start();

  loadingOverlay.style.opacity = '0';
  setTimeout(() => loadingOverlay.remove(), 420);
}

boot().catch((err) => {
  console.error('[Boot Error]', err);
});
