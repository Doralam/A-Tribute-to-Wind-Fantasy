/**
 * src/main.js — V2.0
 * 啟動與協調核心：
 * - SAVE_VERSION 自動清舊存檔重置 Lv.1
 * - 離線掛機結算 (>=5 分鐘，上限 12h，0.5x 減半經驗)
 * - 6 大地圖跨圖多人同步與朋友所在位置
 * - 每日誓約懸賞 / 祭風試煉塔 / 迷你波利寵物 / 三格裝備無損繼承強化
 * - 精簡 AVG 節點（開場、Lv.20 搞笑選項一轉、Lv.60 覺醒終章；絕不打斷衝裝慶祝！）
 */

import { loadAllAssets, ENHANCE_TABLE, MAPS } from './assetManifest.js';
import { AudioEngine } from './audio.js';
import { GameEngine } from './engine.js';
import { NetworkManager } from './network.js';
import { GameUI } from './ui.js';
import {
  REQUIRED_SEALS,
  loadSave,
  persistSave,
  purgeAllSaveData,
  calcOfflineReward,
  generateEquipment,
  starterEquipment,
  addItemToBag,
  equipItemByUid,
  equipBestAll,
  salvageCommonAndWeak,
  getTowerFloorDef,
  getTodayKey,
  ensureDailyReset,
  calcExpNeeded,
  MAX_LEVEL,
} from './progression.js';
import { STORY_SCENES, getNpcQuestMarker, getGoalStatus } from './story.js';

function getRoomFromUrl() {
  try {
    const params = new URLSearchParams(window.location.search);
    const r = (params.get('room') || '').trim().toUpperCase();
    return r || '';
  } catch {
    return '';
  }
}

async function bootstrap() {
  const barFill = document.getElementById('loading-bar-fill');
  const loadText = document.getElementById('loading-text');
  const loadOverlay = document.getElementById('loading-overlay');
  const canvas = document.getElementById('game-canvas');
  const uiRoot = document.getElementById('ui-root');

  const { assets } = await loadAllAssets((ratio, done, total) => {
    const pct = Math.round(ratio * 100);
    if (barFill) barFill.style.width = `${pct}%`;
    if (loadText) loadText.textContent = `正在載入 6 大地圖與魔物素材… ${done}/${total} (${pct}%)`;
  });

  if (loadOverlay) loadOverlay.classList.add('hidden');

  const { save: loadedSave, wasReset } = loadSave();
  let save = loadedSave;
  const audio = new AudioEngine();
  let engine = null;
  let network = null;
  let ui = null;

  const bumpBounty = (id, delta = 1) => {
    ensureDailyReset(save);
    const task = save.daily?.tasks?.find((t) => t.id === id);
    if (task && !task.claimed) {
      task.progress = Math.min(task.target, task.progress + delta);
    }
  };

  const triggerForge = (useProtect) => {
    if (!save || ui.forgeBusy) return;
    const enh = save.enhance || 0;
    if (enh >= 10) return;
    const cfg = ENHANCE_TABLE[enh];
    if ((save.gold || 0) < cfg.gold) {
      ui.forgeResultMsg = `金幣不足！需要 ${cfg.gold} 金幣`;
      ui.refreshModalIfOpen('forge');
      return;
    }
    if ((save.stones || 0) < cfg.stones) {
      ui.forgeResultMsg = `祝福強化石不足！需要 ${cfg.stones} 粒`;
      ui.refreshModalIfOpen('forge');
      return;
    }

    const actuallyProtect = Boolean(useProtect && cfg.failDrop > 0 && (save.scrolls || 0) > 0);
    save.gold -= cfg.gold;
    save.stones -= cfg.stones;
    if (actuallyProtect) save.scrolls -= 1;
    bumpBounty('enhance_try', 1);
    persistSave(save);

    ui.forgeBusy = true;
    ui.forgeProgress = 0;
    ui.forgeResultMsg = '';
    ui.refreshModalIfOpen('forge');

    let step = 0;
    const iv = setInterval(() => {
      step += 1;
      audio.playForgeClang(step);
      ui.forgeProgress = Math.min(1, step / 6);
      ui.refreshModalIfOpen('forge');
      if (step >= 6) {
        clearInterval(iv);
        ui.forgeBusy = false;
        const ok = Math.random() <= cfg.rate;
        if (ok) {
          save.enhance = enh + 1;
          audio.playForgeSuccess(save.enhance);
          ui.forgeResultMsg = save.enhance >= 10
            ? '奇蹟誕生！成功衝上 +10【熾天使之翼】已展開！'
            : `強化成功！武器閃耀至 +${save.enhance}！`;
          if (save.enhance >= 7) {
            const msg = `${save.name} 成功將武器強化至 +${save.enhance}！`;
            ui.showBroadcast(msg);
            network?.sendBroadcast(msg);
          }
        } else if (actuallyProtect) {
          audio.playForgeFail(true);
          ui.forgeResultMsg = `強化失敗！幸好「防爆守護卷」保住了 +${enh}！`;
        } else {
          const drop = cfg.failDrop || 0;
          save.enhance = Math.max(0, enh - drop);
          audio.playForgeFail(false);
          ui.forgeResultMsg = drop > 0
            ? `強化失敗… 武器降 ${drop} 級至 +${save.enhance}`
            : `強化失敗，保持 +${save.enhance}`;
          if (drop >= 2) {
            const msg = `${save.name} 衝裝手滑降級至 +${save.enhance}，大家幫佢打氣呀！`;
            ui.showBroadcast(msg);
            network?.sendBroadcast(msg);
          }
        }
        persistSave(save);
        engine.syncFromSave(false);
        ui.refreshModalIfOpen('forge');
      }
    }, 250);
  };

  const maybeTriggerAdvancement20 = () => {
    if (save.lv >= 20 && !save.storyFlags?.adv20Done) {
      save.storyFlags.adv20Done = true;
      persistSave(save);
      setTimeout(() => {
        ui.showAvgScene(STORY_SCENES.advancement_20, () => {
          save.stones = (save.stones || 0) + 3;
          save.scrolls = (save.scrolls || 0) + 1;
          save.gold = (save.gold || 0) + 3000;
          persistSave(save);
          engine.syncFromSave(false);
          ui.addChatMessage('system', '系統', '完成一轉〈天使城誓約者〉！獲贈強化石 ×3、防爆卷 ×1、金幣 3,000，已解鎖第 3 招全屏奧義！');
        });
      }, 650);
    }
  };

  const maybeTriggerAwakening = () => {
    if (!save.awakened && save.lv >= 60 && (save.angelSeals || 0) >= REQUIRED_SEALS) {
      save.awakened = true;
      save.storyFlags.awakeningDone = true;
      save.stones = (save.stones || 0) + 10;
      save.scrolls = (save.scrolls || 0) + 3;
      save.gold = (save.gold || 0) + 20000;
      save.monument.unshift({
        name: save.name,
        classId: save.classId,
        lv: save.lv,
        enhance: save.enhance,
        date: getTodayKey(),
        note: '覺醒熾天使',
      });
      persistSave(save);
      engine.syncFromSave(true);
      const msg = `恭賀 ${save.name} 完成〈Lv.60 熾天使覺醒試煉〉，熾天使之翼永久展開並刻名英雄碑！`;
      ui.showBroadcast(msg);
      network?.sendBroadcast(msg);
      ui.showAvgScene(STORY_SCENES.awakening_60, () => {
        ui.openModal('monument');
      });
    }
  };

  ui = new GameUI(uiRoot, assets, audio, {
    onEnterGame: async ({ name, classId, roomCode }) => {
      const changedClass = save.classId !== classId;
      save.name = name;
      save.classId = classId;
      save.roomCode = roomCode;
      if (changedClass && save.lv === 1) {
        save.equipped = starterEquipment(classId);
      }

      const offlineRw = calcOfflineReward(save);
      persistSave(save);

      engine.bindSaveData(save);
      engine.start();

      network = new NetworkManager(save.playerId, {
        onStatusChange: (st) => {
          ui.setNetworkInfo({ mode: st.mode, roomCode: st.roomCode, allPlayers: network.getAllPlayers() });
        },
        onPlayersUpdate: (players) => {
          engine.applyRemotePlayers(players);
          ui.setNetworkInfo({ allPlayers: players });
        },
        onPlayerLeave: (id) => engine.removeRemotePlayer(id),
        onBossUpdate: (boss) => engine.applyBossUpdate(boss),
        onChat: (sender, text) => ui.addChatMessage('normal', sender, text),
        onBroadcast: (text) => ui.showBroadcast(text),
      });
      await network.connect(roomCode, engine.getNetworkState());

      ui.addChatMessage('system', '系統', '歡迎來到 V2.0 天使城！手動打怪 100% 經驗，內掛開啟減半為 0.5x。');
      if (offlineRw) {
        ui.openModal('offline', offlineRw);
      } else if (!save.storyFlags?.openingDone) {
        save.storyFlags.openingDone = true;
        persistSave(save);
        setTimeout(() => ui.showAvgScene(STORY_SCENES.opening), 450);
      }
    },
    onDialogueActive: (flag) => engine?.setDialogueActive(flag),
    onUseSkill: (i) => engine?.useSkill(i),
    onUseRedPotion: () => engine?.useRedPotion(false),
    onToggleAutoBot: () => {
      const on = engine?.toggleAutoBot();
      ui.addChatMessage('system', '內掛', on ? '已開啟內掛（自動尋怪/補血；經驗減半 0.5x）' : '已關閉內掛（恢復 100% 手動經驗）');
    },
    onToggleSit: () => engine?.toggleSit(),
    onTeleportMap: (mapId) => engine?.teleportToMap(mapId),
    onGoalNavigate: () => {
      const g = getGoalStatus(save, engine?.currentMapId || 'angel_city');
      engine?.autoNavigateToTarget(g.targetMapId, g.targetX, g.targetY);
    },
    onSendChat: (text) => {
      engine?.showPlayerChat(text);
      ui.addChatMessage('normal', save.name, text);
      network?.sendChat(save.name, text);
    },
    onSendEmote: (icon) => {
      engine?.showPlayerEmote(icon);
      network?.sendState(engine.getNetworkState());
    },
    onStartForge: (useProtect) => triggerForge(useProtect),
    onEquipItem: (uid) => {
      const res = equipItemByUid(save, uid);
      if (res) {
        persistSave(save);
        engine?.syncFromSave(false);
        ui.addChatMessage('system', '裝備', `已裝備 ${res.equipped.name}${res.keptEnhance > 0 ? `（無損繼承 +${res.keptEnhance}）` : ''}`);
      }
    },
    onEquipBest: () => {
      const ch = equipBestAll(save);
      persistSave(save);
      engine?.syncFromSave(false);
      ui.addChatMessage('system', '裝備', ch > 0 ? `已一鍵換上 ${ch} 件更強裝備（武器強化無損繼承）` : '目前已係最強配置！');
    },
    onSalvageBag: () => {
      const res = salvageCommonAndWeak(save);
      persistSave(save);
      engine?.syncFromSave(false);
      ui.addChatMessage('system', '背囊', res.count > 0 ? `已分解 ${res.count} 件裝備，獲 ${res.totalGold} 金幣${res.totalPetExp ? ` ＋ 寵物經驗 ${res.totalPetExp}` : ''}` : '冇可分解嘅低階裝備');
    },
    onClaimBounty: (taskId) => {
      const t = save.daily?.tasks?.find((x) => x.id === taskId);
      if (!t || t.claimed || t.progress < t.target) return;
      t.claimed = true;
      save.gold = (save.gold || 0) + t.reward.gold;
      save.stones = (save.stones || 0) + t.reward.stones;
      audio.playQuestComplete();
      persistSave(save);
      ui.updateHud(engine.getHudSnapshot(), save);
    },
    onClaimBountyBonus: () => {
      const d = save.daily;
      if (!d || d.bonusClaimed || !d.tasks.every((x) => x.claimed)) return;
      d.bonusClaimed = true;
      save.angelSeals = (save.angelSeals || 0) + 1;
      save.scrolls = (save.scrolls || 0) + 1;
      save.stones = (save.stones || 0) + 5;
      audio.playLevelUp();
      persistSave(save);
      ui.showBroadcast(`${save.name} 完成每日誓約懸賞，獲得【天使聖印】(${save.angelSeals}/${REQUIRED_SEALS})！`);
      ui.updateHud(engine.getHudSnapshot(), save);
    },
    onStartTower: (floor) => {
      const fDef = getTowerFloorDef(floor);
      engine?.startTowerFloor(fDef);
    },
    onExitTower: () => engine?.exitTower(),
    onSweepTower: () => {
      const highest = save.tower?.highestCleared || 0;
      if (highest <= 0 || save.tower.sweepDate === getTodayKey()) return;
      save.tower.sweepDate = getTodayKey();
      const gold = highest * 420;
      const stones = Math.min(10, Math.max(2, Math.floor(highest / 3)));
      const scrolls = highest >= 5 ? 1 : 0;
      save.gold += gold;
      save.stones += stones;
      save.scrolls += scrolls;
      bumpBounty('tower_clear', 1);
      audio.playQuestComplete();
      persistSave(save);
      ui.addChatMessage('system', '試煉塔', `掃蕩第 1–${highest} 層完成：金幣 +${gold}、強化石 +${stones}${scrolls ? '、防爆卷 +1' : ''}`);
      ui.updateHud(engine.getHudSnapshot(), save);
    },
    onSwitchRoom: async (nextRoom) => {
      save.roomCode = nextRoom;
      persistSave(save);
      await network?.connect(nextRoom, engine.getNetworkState());
      ui.addChatMessage('system', '連線', `已切換至房間：${nextRoom}`);
    },
    onClaimOffline: (rw) => {
      save.gold += rw.gold;
      save.stones += rw.stones;
      save.redPotions += rw.redPotions;
      for (const it of rw.loot || []) addItemToBag(save, it);
      if (save.lv < MAX_LEVEL && rw.exp > 0) {
        save.exp += rw.exp;
        while (save.lv < MAX_LEVEL && save.exp >= calcExpNeeded(save.lv)) {
          save.exp -= calcExpNeeded(save.lv);
          save.lv += 1;
        }
      }
      if (save.lv >= 12 && !save.pet.unlocked) save.pet.unlocked = true;
      persistSave(save);
      engine?.syncFromSave(true);
      maybeTriggerAdvancement20();
      ui.addChatMessage('system', '離線結算', `已領取 ${rw.minutes} 分鐘 0.5x 離線收益！`);
    },
    onResetProgress: () => {
      const fresh = purgeAllSaveData();
      window.location.reload();
      return fresh;
    },
  });

  engine = new GameEngine(canvas, assets, audio, {
    onHudUpdate: (hud) => ui.updateHud(hud, save),
    onStateSync: (state) => network?.sendState(state),
    onSaveNeeded: () => persistSave(save),
    onSystemMsg: (msg) => ui.addChatMessage('system', '系統', msg),
    onBroadcastLocal: (msg) => { ui.showBroadcast(msg); network?.sendBroadcast(msg); },
    onOpenWorldMap: () => ui.openModal('world_map'),
    onOpenBag: () => ui.openModal('bag'),
    onOpenMonument: () => ui.openModal('monument'),
    onFocusChat: () => ui.focusChat(),
    getNpcMarker: (npcId) => getNpcQuestMarker(npcId, save),
    onNpcInteract: (npcId) => {
      if (npcId === 'blacksmith') { ui.openModal('forge'); return; }
      if (npcId === 'sebas' && save.lv >= 20 && !save.storyFlags?.adv20Done) {
        maybeTriggerAdvancement20();
        return;
      }
      if (npcId === 'lilith') {
        ui.showAvgScene(STORY_SCENES.opening);
      } else {
        ui.openModal('monument');
      }
    },
    onMobKilled: (mobType) => {
      save.totalKills = (save.totalKills || 0) + 1;
      save.bestiary[mobType] = (save.bestiary[mobType] || 0) + 1;
      bumpBounty('kill_mobs', 1);
      persistSave(save);
    },
    onGearDropped: ({ lv, rarity }) => {
      const item = generateEquipment({ lv, rarity });
      const res = addItemToBag(save, item);
      if (res.autoSalvaged) {
        ui.addChatMessage('system', '背囊滿', `自動分解 ${item.name} 獲 ${res.gold} 金幣`);
      } else {
        ui.addChatMessage('system', '掉寶', `獲得裝備：[${item.rarity}] ${item.name}`);
      }
      persistSave(save);
    },
    onSealGained: (total) => {
      const msg = `${save.name} 獲得了【天使聖印】(${total}/${REQUIRED_SEALS})！`;
      ui.showBroadcast(msg);
      network?.sendBroadcast(msg);
    },
    onLevelUp: (lv) => {
      if (lv >= 12 && !save.pet.unlocked) {
        save.pet.unlocked = true;
        ui.addChatMessage('system', '寵物', '恭喜升上 Lv.12！跟尾寵物【迷你波利】已加入冒險！');
      }
      if (lv === 40) {
        ui.showBroadcast(`${save.name} 突破 Lv.40 完成二轉，周身星光粒子光環已解鎖！`);
      }
      maybeTriggerAdvancement20();
      persistSave(save);
    },
    onHitBoss: (dmg) => network?.damageBoss(dmg),
    onBossRespawnReady: () => network?.resetBoss(),
    onBossDefeated: () => {
      save.bestiary.angel_king = (save.bestiary.angel_king || 0) + 1;
      const msg = `${save.name} 成功討伐【真．黃金熾天使波利王】！`;
      ui.showBroadcast(msg);
      network?.sendBroadcast(msg);
      persistSave(save);
      maybeTriggerAwakening();
    },
    onTowerClear: (fDef) => {
      if (fDef.floor > (save.tower?.highestCleared || 0)) {
        save.tower.highestCleared = fDef.floor;
      }
      save.gold += fDef.reward.gold;
      save.stones += fDef.reward.stones;
      save.scrolls += fDef.reward.scrolls || 0;
      const gear = generateEquipment({ lv: fDef.recLv, rarity: fDef.reward.gearRarity });
      addItemToBag(save, gear);
      bumpBounty('tower_clear', 1);
      persistSave(save);
      ui.addChatMessage('system', '試煉塔', `通關第 ${fDef.floor} 層！獲金幣 ${fDef.reward.gold}、強化石 ×${fDef.reward.stones}、裝備 ${gear.name}`);
      engine.exitTower();
      setTimeout(() => ui.openModal('tower'), 450);
    },
    onTowerFail: (fDef) => {
      ui.addChatMessage('system', '試煉塔', `第 ${fDef.floor} 層挑戰失敗，提升強化或等級後再來吧！`);
    },
    onMapChanged: (mapId) => {
      if (MAPS[mapId]) ui.addChatMessage('system', '傳送', `已進入 ${MAPS[mapId].name}`);
    },
  });

  const startRoom = getRoomFromUrl() || save.roomCode || 'ANGEL-01';
  ui.showLoginModal(save, startRoom, wasReset);
}

bootstrap();
