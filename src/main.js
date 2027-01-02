/**
 * src/main.js — V2.2《天使風色幻想：天空的最後誓言》
 * 啟動與協調核心：
 * - SAVE_VERSION = 'v2.2_full_story_cg' 自動清舊存檔重置 Lv.1，確保完整體驗序章 CG
 * - 接入電影級 CutsceneEngine 與完整 7 段主線劇本觸發鏈（含防硬切佇列、側邊賀電氣泡、劇情相簿重溫）
 * - 離線掛機結算 (>=5 分鐘，上限 12h，0.5x 減半經驗)
 * - 6 大地圖跨圖多人同步、Boss 50% 誓言庇護、終章慢動作覺醒與彩虹寶箱波利跑馬燈
 */

import { loadAllAssets, ENHANCE_TABLE, MAPS } from './assetManifest.js';
import { AudioEngine } from './audio.js';
import { CutsceneEngine } from './cutscene.js';
import { GameEngine } from './engine.js';
import { NetworkManager } from './network.js';
import { GameUI } from './ui.js';
import {
  BAG_LIMIT,
  REQUIRED_SEALS,
  RARITY_META,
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
  getRarityLabel,
  feedPetExp,
} from './progression.js';
import { STORY_SCENES, getNpcQuestMarker, getGoalStatus } from './story.js';
import {
  SIDE_QUESTS,
  SIDE_QUEST_MAP,
  ensureBoardReset,
  rollBoardQuest,
  getSideQuestState,
  recordSideQuestKill,
  recordBoardPerfectDodge,
  recordBlessingTalk,
  calcFullQuestExp,
} from './sideQuests.js';
import {
  getOutfitItem,
  getSeraphimOutfitId,
  getClassOutfitPaths,
  migrateSkinsToV32,
} from './skins.js';
import { preloadOutfitPaths } from './assetManifest.js';
import {
  getVillageNpcById,
  getEquipShopStock,
  getItemShopStock,
} from './villages.js';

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
    if (loadText) loadText.textContent = `正在載入 6 大地圖與村落素材… ${done}/${total} (${pct}%)`;
  });

  if (loadOverlay) loadOverlay.classList.add('hidden');

  const { save: loadedSave, wasReset, wasMigrated } = loadSave();
  let save = loadedSave;
  save.story = save.story || {
    chapter: 0,
    unlockedCgs: [],
    completedScenes: [],
    prairieShards: 0,
    rabbitKills: 0,
    ch1TransitionDone: false,
    killedWolf: false,
    killedCrab: false,
    killedWyvern: false,
    killedGargoyle: false,
    lv5ToastShown: false,
  };
  save.story.rabbitKills = save.story.rabbitKills || 0;
  save.pet = save.pet || { name: '小翼', unlocked: false, hasCrown: false, lv: 1, exp: 0, expMax: 80 };
  save.skins = migrateSkinsToV32(save.classId || 'maid', save.skins, Boolean(save.awakened));
  save.metNpcs = save.metNpcs && typeof save.metNpcs === 'object' ? save.metNpcs : {};
  save.petTreats = typeof save.petTreats === 'number' ? save.petTreats : 2;
  ensureBoardReset(save);
  if (wasMigrated) persistSave(save);

  const audio = new AudioEngine();
  let engine = null;
  let network = null;
  let ui = null;
  let cutscene = null;
  let forgeActive = false;
  const claimingSideQuests = new Set();
  const pendingStoryTriggers = new Set();

  const hasDone = (sceneId) => (save.story?.completedScenes || []).includes(sceneId);
  const markDone = (sceneId) => {
    if (!save.story.completedScenes) save.story.completedScenes = [];
    if (!save.story.completedScenes.includes(sceneId)) {
      save.story.completedScenes.push(sceneId);
      persistSave(save);
    }
  };
  const unlockCg = (cgKey) => {
    if (!cgKey) return;
    if (!save.story.unlockedCgs) save.story.unlockedCgs = [];
    if (!save.story.unlockedCgs.includes(cgKey)) {
      save.story.unlockedCgs.push(cgKey);
      persistSave(save);
    }
  };

  const bumpBounty = (id, delta = 1) => {
    ensureDailyReset(save);
    const task = save.daily?.tasks?.find((t) => t.id === id);
    if (task && !task.claimed) {
      task.progress = Math.min(task.target, task.progress + delta);
    }
  };

  const triggerPetRescue = () => {
    if (hasDone('ch2_pet') || save.pet?.unlocked) return;
    markDone('ch2_pet');
    save.pet.unlocked = true;
    save.pet.name = '小翼';
    persistSave(save);
    cutscene?.enqueue(STORY_SCENES.ch2_pet, {
      delayMs: 500,
      onComplete: () => {
        engine?.syncFromSave(false);
        ui.addChatMessage('system', '小翼', '【小翼】已加入冒險！餵養多餘裝備可提升掉寶與拾取範圍！');
      },
    });
  };

  const triggerAdvancement20 = () => {
    if (save.lv < 20 || !save.story.killedWolf || hasDone('ch2_adv20') || pendingStoryTriggers.has('ch2_adv20')) return;
    pendingStoryTriggers.add('ch2_adv20');
    cutscene?.enqueue(STORY_SCENES.ch2_adv20, {
      delayMs: 400,
      onComplete: () => {
        pendingStoryTriggers.delete('ch2_adv20');
        if (hasDone('ch2_adv20')) return;
        markDone('ch2_adv20');
        save.stones = (save.stones || 0) + 3;
        save.scrolls = (save.scrolls || 0) + 1;
        save.gold = (save.gold || 0) + 3000;
        persistSave(save);
        engine?.syncFromSave(false);
        ui.showActionToast('一轉誓約完成！獲贈強化石 ×3、防爆卷 ×1、3,000 金', 'safe');
        ui.addChatMessage('system', '一轉誓約', '完成一轉〈天使城誓約者〉！獲贈強化石 ×3、防爆卷 ×1、金幣 3,000，已解鎖第 3 招全屏奧義！');
      },
    });
  };

  const triggerTruthCh4 = () => {
    if (save.lv < 40 || !save.story.killedWyvern || hasDone('ch4_truth')) return;
    markDone('ch4_truth');
    persistSave(save);
    cutscene?.enqueue(STORY_SCENES.ch4_truth, {
      delayMs: 500,
      onComplete: () => {
        engine?.syncFromSave(false);
        ui.showBroadcast(`${save.name} 突破 Lv.40 完成二轉，揭開千年前黃金熾天使的真相！`);
        network?.sendBroadcast(`${save.name} 突破 Lv.40 完成二轉，周身星光粒子光環已解鎖！`);
      },
    });
  };

  const triggerSunsetCh5 = () => {
    if (!save.story.killedGargoyle || (save.angelSeals || 0) < REQUIRED_SEALS || hasDone('ch5_sunset')) return;
    markDone('ch5_sunset');
    persistSave(save);
    cutscene?.enqueue(STORY_SCENES.ch5_sunset, {
      delayMs: 500,
      onComplete: () => {
        ui.addChatMessage('system', '主線', '三枚天使聖印已匯聚成雲端光橋！前往【祭風聖光祭壇】迎接終章決戰！');
      },
    });
  };

  const triggerAwakening = () => {
    if (save.awakened) return;
    save.awakened = true;
    save.pet.hasCrown = true;
    const seraphId = getSeraphimOutfitId(save.classId);
    if (!save.skins.owned.includes(seraphId)) save.skins.owned.push(seraphId);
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
    markDone('ch6_awakening');
    persistSave(save);
    engine?.syncFromSave(true);
    const msg = `恭賀 ${save.name} 完成〈天空的最後誓言〉，熾天使之翼永久展開、純白聖天使皮膚解鎖並刻名英雄碑！`;
    ui.showBroadcast(msg);
    network?.sendBroadcast(msg);
    cutscene?.enqueue(STORY_SCENES.ch6_awakening, {
      delayMs: 250,
      onComplete: () => ui.openModal('monument'),
    });
  };

  const claimSideQuest = (qId) => {
    const q = SIDE_QUEST_MAP[qId];
    if (!q || claimingSideQuests.has(q.id)) return;
    const st = getSideQuestState(save, q);
    if (st.status !== 'ready') return;
    claimingSideQuests.add(q.id);

    const grantRewards = () => {
      try {
        if (save.sideQuests.completed[q.id]) return;
        save.sideQuests.completed[q.id] = true;
        const fullExp = calcFullQuestExp(save.lv, q.expPct);
        engine?.grantQuestExp(fullExp, '支線獎勵');
        const r = q.rewards || {};
        const parts = [`EXP +${fullExp.toLocaleString()}`];
        if (r.gold) { save.gold = (save.gold || 0) + r.gold; parts.push(`金幣 +${r.gold}`); }
        if (r.redPotions) { save.redPotions = (save.redPotions || 0) + r.redPotions; parts.push(`紅水 ×${r.redPotions}`); }
        if (r.bluePotions) { save.bluePotions = (save.bluePotions || 0) + r.bluePotions; parts.push(`藍水 ×${r.bluePotions}`); }
        if (r.petTreats) { save.petTreats = (save.petTreats || 0) + r.petTreats; parts.push(`小翼糖果 ×${r.petTreats}`); }
        if (r.stones) { save.stones = (save.stones || 0) + r.stones; parts.push(`強化石 ×${r.stones}`); }
        if (r.scrolls) { save.scrolls = (save.scrolls || 0) + r.scrolls; parts.push(`防爆守護卷 ×${r.scrolls}`); }
        if (r.gearBox) {
          const eq = generateEquipment({ lv: save.lv, rarity: r.gearBox.rarity, slot: r.gearBox.slot });
          addItemToBag(save, eq);
          parts.push(`[${getRarityLabel(eq.rarity)}] ${eq.name}`);
        }
        if (r.petExp) {
          feedPetExp(save, r.petExp);
          parts.push(`小翼經驗 +${r.petExp}`);
        }
        if (r.blessingBuffMin) {
          save.blessingBuffUntil = Date.now() + r.blessingBuffMin * 60000;
          parts.push(`${r.blessingBuffMin} 分鐘攻+15%`);
        }
        persistSave(save);
        engine?.syncFromSave(false);
        ui.showActionToast(`支線完成！〈${q.title}〉已發放獎勵`, 'safe');
        ui.addChatMessage('system', '支線完成', `〈${q.title}〉已領獎：${parts.join('・')}（100% 全額經驗）`);
        ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
        ui.refreshModalIfOpen('side_quests');
      } finally {
        claimingSideQuests.delete(q.id);
      }
    };

    if (q.turninScene) {
      ui.closeModal();
      cutscene?.play(q.turninScene, { onComplete: grantRewards });
    } else {
      grantRewards();
    }
  };

  const claimBoardQuest = () => {
    ensureBoardReset(save);
    const bq = save.boardQuests?.active;
    if (!bq || bq.progress < bq.target) return;
    const fullExp = calcFullQuestExp(save.lv, bq.expPct || 0.11);
    save.gold = (save.gold || 0) + (bq.gold || 0);
    if (bq.stones) save.stones = (save.stones || 0) + bq.stones;
    save.boardQuests.completedCount = Math.min(5, (save.boardQuests.completedCount || 0) + 1);
    const doneTitle = bq.title;
    const doneClient = bq.client || '天使城冒險公會';
    const doneLine = bq.completionLine || '委託完成，多謝你嘅協助！';
    const stoneTxt = bq.stones ? `・強化石 ×${bq.stones}` : '';
    if (save.boardQuests.completedCount < 5) {
      save.boardQuests.active = rollBoardQuest(save, bq.kind);
    } else {
      save.boardQuests.active = null;
    }
    engine?.grantQuestExp(fullExp, '委託獎勵');
    persistSave(save);
    ui.addChatMessage('system', '委託板', `完成〈${doneTitle}〉(${save.boardQuests.completedCount}/5)：EXP +${fullExp.toLocaleString()}・金幣 +${bq.gold || 0}${stoneTxt}｜${doneClient}：「${doneLine}」`);
    cutscene?.showSideToast({
      speaker: 'npc_quest_ranger',
      name: doneClient,
      badge: '委託謝詞',
      text: doneLine,
      duration: 4200,
    });
    ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
    ui.refreshModalIfOpen('side_quests');
  };

  const rerollBoardQuest = () => {
    ensureBoardReset(save);
    if ((save.boardQuests?.completedCount || 0) >= 5) return;
    const prevKind = save.boardQuests?.active?.kind || '';
    save.boardQuests.active = rollBoardQuest(save, prevKind);
    persistSave(save);
    ui.addChatMessage('system', '委託板', `已更換今日委託：〈${save.boardQuests.active.title}〉`);
    ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
    ui.refreshModalIfOpen('side_quests');
  };

  const triggerForge = (useProtect) => {
    if (!save || forgeActive) return;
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

    forgeActive = true;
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
        forgeActive = false;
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
          // 防硬切保護：衝上 +3 後等待關窗並延遲 1.5s 再彈第一章後續對話
          if (save.enhance >= 3 && !hasDone('ch1_plus3')) {
            markDone('ch1_plus3');
            cutscene?.enqueue(STORY_SCENES.ch1_plus3, { delayMs: 1500 });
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

  ui = new GameUI(uiRoot, assets, audio, {
    onEnterGame: async ({ name, classId, roomCode }) => {
      const changedClass = save.classId !== classId;
      save.name = name;
      save.classId = classId;
      save.roomCode = roomCode;
      if (changedClass && save.lv === 1) {
        save.equipped = starterEquipment(classId);
      }
      save.skins = migrateSkinsToV32(classId, changedClass && save.lv === 1 ? null : save.skins, Boolean(save.awakened));
      preloadOutfitPaths(getClassOutfitPaths(classId), () => ui?.refreshOutfitViews?.());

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

      ui.addChatMessage('system', '系統', '歡迎來到天使城！6 大村落商店與專屬水彩時裝已開放，拖曳畫面即可自由移動。');
      if (offlineRw) {
        ui.openModal('offline', offlineRw);
      }
      if (!hasDone('prologue')) {
        cutscene?.enqueue(STORY_SCENES.prologue, {
          delayMs: 500,
          onComplete: () => {
            ui.addChatMessage('system', '序章', '請點擊目標條【搵阿福】，前往廣場搵鐵匠阿福領取強化石！');
          },
        });
      }
    },
    onDialogueActive: (flag) => engine?.setDialogueActive(flag),
    onModalToggle: (open) => { if (open) engine?.clearInputs(); },
    onUseSkill: (i) => engine?.useSkill(i),
    onUseRedPotion: () => engine?.useRedPotion(false),
    onUseBluePotion: () => engine?.useBluePotion(false),
    onFeedPetTreat: () => engine?.feedPetTreat(),
    onMiniMapClick: (rx, ry) => engine?.navigateByMiniMapRatio(rx, ry),
    onSellBagItem: (uid) => {
      const idx = (save.bag || []).findIndex((x) => x.uid === uid);
      if (idx === -1) return;
      const it = save.bag[idx];
      const gold = RARITY_META[it.rarity || 'common']?.sellGold || 22;
      save.bag.splice(idx, 1);
      save.gold = (save.gold || 0) + gold;
      audio.playPickup();
      persistSave(save);
      engine?.syncFromSave(false);
      ui.showActionToast(`已售出 ${it.name} (+${gold} 金)`, 'info');
      ui.addChatMessage('system', '出售', `已售出 ${it.name}，獲得 +${gold} 金幣！`);
      ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
      ui.refreshModalIfOpen('bag');
      ui.refreshModalIfOpen('equip_shop');
    },
    onBuyEquipItem: (mapId, shopId) => {
      const stock = getEquipShopStock(mapId);
      const entry = stock.find((x) => x.shopId === shopId);
      if (!entry) return;
      if ((save.gold || 0) < entry.price) {
        ui.showActionToast(`金幣不足！需要 ${entry.price.toLocaleString()} 金`, 'warn');
        ui.addChatMessage('system', '商店', `金幣不足！需要 ${entry.price.toLocaleString()} 金幣。`);
        return;
      }
      if ((save.bag || []).length >= BAG_LIMIT) {
        ui.showActionToast(`背囊已滿 (${BAG_LIMIT}/${BAG_LIMIT})`, 'warn');
        ui.addChatMessage('system', '商店', `背囊已滿（${BAG_LIMIT}/${BAG_LIMIT}），請先出售或分解裝備！`);
        return;
      }
      save.gold -= entry.price;
      const bought = {
        ...entry,
        uid: `buy_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      };
      delete bought.price;
      delete bought.shopId;
      save.bag.push(bought);
      audio.playPickup();
      persistSave(save);
      engine?.syncFromSave(false);
      ui.showActionToast(`購入 ${bought.name}，已放入背囊`, 'safe');
      ui.addChatMessage('system', '裝備商', `已購入 [${getRarityLabel(bought.rarity)}] ${bought.name}，已放入背囊！`);
      ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
      ui.refreshModalIfOpen('equip_shop');
    },
    onBuyShopConsumable: (mapId, stockId) => {
      const stock = getItemShopStock(mapId, save.classId);
      const entry = stock.find((x) => x.id === stockId);
      if (!entry) return;
      if (entry.kind === 'outfit') {
        const owned = save.skins.owned;
        const item = getOutfitItem(save.classId, entry.outfitId);
        if (owned.includes(entry.outfitId) || (item?.unlockOnAwakened && save.awakened)) {
          ui.showActionToast('你已經擁有呢套時裝啦！', 'info');
          ui.addChatMessage('system', '道具商', '你已經擁有呢套時裝啦，可以去【換裝】隨時切換！');
          return;
        }
      }
      if ((save.gold || 0) < entry.price) {
        ui.showActionToast(`金幣不足！需要 ${entry.price.toLocaleString()} 金`, 'warn');
        ui.addChatMessage('system', '商店', `金幣不足！需要 ${entry.price.toLocaleString()} 金幣。`);
        return;
      }
      save.gold -= entry.price;
      if (entry.kind === 'redPot') save.redPotions = (save.redPotions || 0) + entry.qty;
      else if (entry.kind === 'bluePot') save.bluePotions = (save.bluePotions || 0) + entry.qty;
      else if (entry.kind === 'stone') save.stones = (save.stones || 0) + entry.qty;
      else if (entry.kind === 'scroll') save.scrolls = (save.scrolls || 0) + entry.qty;
      else if (entry.kind === 'petTreat') save.petTreats = (save.petTreats || 0) + entry.qty;
      else if (entry.kind === 'outfit') {
        if (!save.skins.owned.includes(entry.outfitId)) save.skins.owned.push(entry.outfitId);
        save.skins.equipped = entry.outfitId;
        engine?.syncFromSave(false);
        network?.sendState(engine.getNetworkState());
      }
      audio.playPickup();
      persistSave(save);
      engine?.syncFromSave(false);
      ui.showActionToast(`已購入 ${entry.name}${entry.kind === 'outfit' ? ' 並換上' : ''}`, 'safe');
      ui.addChatMessage('system', '道具商', `已購入 ${entry.name}${entry.kind === 'outfit' ? ' 並自動換上！' : '！'}`);
      ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
      ui.refreshModalIfOpen('item_shop');
      ui.refreshModalIfOpen('wardrobe');
      ui.refreshModalIfOpen('bag');
    },
    onBuyOrEquipOutfit: (outfitId) => {
      const sk = getOutfitItem(save.classId, outfitId);
      if (!sk || sk.id !== outfitId) return;
      const owned = save.skins.owned;
      const isOwned = owned.includes(outfitId) || (sk.unlockOnAwakened && save.awakened);
      if (!isOwned) {
        if ((save.gold || 0) < sk.price) {
          ui.showActionToast(`金幣不足！需要 ${sk.price.toLocaleString()} 金`, 'warn');
          ui.addChatMessage('system', '衣櫃', `金幣不足！需要 ${sk.price.toLocaleString()} 金幣購買「${sk.name}」。`);
          return;
        }
        save.gold -= sk.price;
        owned.push(outfitId);
        ui.showActionToast(`已購買並換上「${sk.name}」`, 'safe');
        ui.addChatMessage('system', '衣櫃', `已購買並換上「${sk.name}」（${sk.bonusLabel}）！`);
      } else {
        ui.showActionToast(`已換上「${sk.name}」`, 'info');
        ui.addChatMessage('system', '衣櫃', `已換上「${sk.name}」（${sk.bonusLabel}）！`);
      }
      save.skins.equipped = outfitId;
      audio.playPickup();
      persistSave(save);
      engine?.syncFromSave(false);
      network?.sendState(engine.getNetworkState());
      ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
      ui.refreshModalIfOpen('wardrobe');
      ui.refreshModalIfOpen('bag');
    },
    onTalkToNpcStory: (npcId) => {
      const vNpc = getVillageNpcById(npcId);
      if (!vNpc?.talkScene) return;
      ui.closeModal();
      cutscene?.play(vNpc.talkScene);
    },
    onToggleAutoBot: () => {
      const on = engine?.toggleAutoBot();
      ui.addChatMessage('system', '內掛', on ? '內掛中 • 0.5x EXP' : '已關內掛 • 100% EXP');
    },
    onToggleSit: () => engine?.toggleSit(),
    onTeleportMap: (mapId) => engine?.teleportToMap(mapId),
    onGoalNavigate: () => {
      const g = getGoalStatus(save, engine?.currentMapId || 'angel_city');
      if (g.npcId) {
        engine?.autoNavigateToNpc(g.npcId);
      } else {
        engine?.autoNavigateToMob(g.targetMapId, g.targetMobType || null, g.targetX, g.targetY);
      }
    },
    onClaimSideQuest: (qId) => claimSideQuest(qId),
    onClaimBoardQuest: () => claimBoardQuest(),
    onRerollBoardQuest: () => rerollBoardQuest(),
    onNavigateSideQuest: (kind, qId) => {
      ui.closeModal();
      if (kind === 'board') {
        const bq = save.boardQuests?.active;
        if (!bq) return;
        engine?.autoNavigateToMob(bq.mapId || 'angel_city', bq.mobType || null);
        return;
      }
      const q = SIDE_QUEST_MAP[qId];
      if (!q) return;
      const st = getSideQuestState(save, q);
      if (q.kind === 'talk_trio') {
        const nextNpc = q.npcs.find((id) => !save.sideQuests?.blessingTalked?.[id]) || 'lilith';
        engine?.autoNavigateToNpc(nextNpc);
        return;
      }
      if (st.status === 'ready') {
        claimSideQuest(q.id);
        return;
      }
      const nav = q.navTarget || { mapId: q.mapId, mobType: q.mobType };
      engine?.autoNavigateToMob(nav.mapId, nav.mobType || null, nav.x, nav.y);
    },
    onCallFriends: () => {
      const rc = save.roomCode || 'ANGEL-01';
      const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(rc)}`;
      navigator.clipboard?.writeText(inviteUrl).catch(() => {});
      ui.addChatMessage('system', '連線', `已複製房間邀請連結（房號 ${rc}）！貼給朋友一齊推倒波利王！`);
      ui.showGoldMarquee(`已複製邀請連結（房號 ${rc}），快叫朋友幫推！`);
    },
    onReplayScene: (sceneId) => {
      const scene = STORY_SCENES[sceneId];
      if (!scene) return;
      ui.closeModal();
      cutscene?.play(scene);
    },
    onSendChat: (text) => {
      engine?.showPlayerChat(text);
      ui.addChatMessage('normal', save.name, text);
      network?.sendChat(save.name, text);
    },
    onSendEmote: (emoteId) => {
      engine?.showPlayerEmote(emoteId);
      network?.sendState(engine.getNetworkState());
    },
    onStartForge: (useProtect) => triggerForge(useProtect),
    onEquipItem: (uid) => {
      const res = equipItemByUid(save, uid);
      if (res) {
        persistSave(save);
        engine?.syncFromSave(false);
        ui.showActionToast(`已裝備 ${res.equipped.name}`, 'safe');
        ui.addChatMessage('system', '裝備', `已裝備 ${res.equipped.name}${res.keptEnhance > 0 ? `（無損繼承 +${res.keptEnhance}）` : ''}`);
        ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
      }
    },
    onEquipBest: () => {
      const ch = equipBestAll(save);
      persistSave(save);
      engine?.syncFromSave(false);
      ui.showActionToast(ch > 0 ? `已一鍵換上 ${ch} 件最強裝備` : '目前已係最強配置', 'info');
      ui.addChatMessage('system', '裝備', ch > 0 ? `已一鍵換上 ${ch} 件更強裝備（武器強化無損繼承）` : '目前已係最強配置！');
      ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
    },
    onSalvageBag: () => {
      const res = salvageCommonAndWeak(save);
      persistSave(save);
      engine?.syncFromSave(false);
      ui.showActionToast(res.count > 0 ? `分解 ${res.count} 件獲 ${res.totalGold} 金` : '冇可分解嘅低階裝備', 'info');
      ui.addChatMessage('system', '背囊', res.count > 0 ? `已分解 ${res.count} 件裝備，獲 ${res.totalGold} 金幣${res.totalPetExp ? ` ＋ 小翼經驗 ${res.totalPetExp}` : ''}` : '冇可分解嘅低階裝備');
      ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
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
      if (save.angelSeals >= REQUIRED_SEALS) triggerSunsetCh5();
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
      if (save.lv >= 12 && !save.pet.unlocked) triggerPetRescue();
      persistSave(save);
      engine?.syncFromSave(true);
      triggerAdvancement20();
      triggerTruthCh4();
      ui.addChatMessage('system', '離線結算', `已領取 ${rw.minutes} 分鐘 0.5x 離線收益！`);
    },
    onResetProgress: () => {
      purgeAllSaveData();
      window.location.reload();
    },
  });

  cutscene = new CutsceneEngine(
    uiRoot.querySelector('#avg-layer'),
    uiRoot.querySelector('#side-toast-layer'),
    assets,
    audio,
    {
      getPlayerClassId: () => save.classId,
      getPlayerOutfitId: () => save.skins?.equipped,
      isUiBusy: () => Boolean(ui.activeModal || forgeActive),
      onDialogueActive: (flag) => engine?.setDialogueActive(flag),
      onUnlockCg: (key) => unlockCg(key),
      onSceneComplete: (sceneId) => {
        markDone(sceneId);
        ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
      },
    },
  );
  ui.setCutscene(cutscene);

  engine = new GameEngine(canvas, assets, audio, {
    isUiBlocking: () => Boolean(ui.activeModal || ui.chatOpen),
    onSafeZoneEnter: (vName) => ui.showActionToast(`已進入${vName || '安全區'}・自動回復 HP/MP`, 'safe'),
    onHudUpdate: (hud) => ui.updateHud(hud, save),
    onStateSync: (state) => network?.sendState(state),
    onSaveNeeded: () => persistSave(save),
    onSystemMsg: (msg) => ui.addChatMessage('system', '系統', msg),
    onBroadcastLocal: (msg) => { ui.showBroadcast(msg); network?.sendBroadcast(msg); },
    onChestSpawn: () => ui.showGoldMarquee('彩虹寶箱波利出現！限時 25 秒捕獲必掉防爆卷！'),
    onChestGone: (defeated) => ui.clearChestTicker(
      defeated
        ? '彩虹寶箱波利已被捕獲，獲得防爆卷與神裝！'
        : '彩虹寶箱波利已逃走，靜待下一次出現。',
    ),
    onPerfectDodge: () => {
      if (recordBoardPerfectDodge(save)) {
        ui.addChatMessage('system', '委託板', '今日委託「完美閃避」已達成！可點擊任務膠囊領獎！');
      }
      persistSave(save);
    },
    onOpenWorldMap: () => ui.openModal('world_map'),
    onOpenBag: () => ui.openModal('bag'),
    onOpenMonument: () => ui.openModal('monument'),
    onFocusChat: () => ui.focusChat(),
    getNpcMarker: (npcId) => getNpcQuestMarker(npcId, save, engine?.currentMapId),
    onNpcInteract: (npcId) => {
      // 1. 主線最高優先
      if (npcId === 'blacksmith') {
        if (!hasDone('ch1_afuk') && !pendingStoryTriggers.has('ch1_afuk')) {
          pendingStoryTriggers.add('ch1_afuk');
          cutscene.play(STORY_SCENES.ch1_afuk, {
            onComplete: () => {
              pendingStoryTriggers.delete('ch1_afuk');
              if (!hasDone('ch1_afuk')) {
                markDone('ch1_afuk');
                save.stones = (save.stones || 0) + 5;
                persistSave(save);
                engine.syncFromSave(false);
                ui.showActionToast('獲得阿福贈送：祝福強化石 ×5', 'safe');
                ui.addChatMessage('system', '劇情獎勵', '鐵匠阿福免費贈送「祝福強化石 ×5」！快衝上 +3 吧！');
              }
              ui.openModal('forge');
            },
          });
          return;
        }
        if ((save.enhance || 0) >= 3 && !hasDone('ch1_plus3')) {
          markDone('ch1_plus3');
          cutscene.play(STORY_SCENES.ch1_plus3);
          return;
        }
      }
      if (npcId === 'sebas' && save.lv >= 20 && save.story.killedWolf && !hasDone('ch2_adv20')) {
        triggerAdvancement20();
        return;
      }

      // 2. 支線 sq_blessing（三人最後祝福對話）
      const bless = recordBlessingTalk(save, npcId);
      if (bless?.newlyTalked) {
        persistSave(save);
        cutscene.play(bless.scene, {
          onComplete: () => {
            if (bless.allThreeDone) {
              ui.addChatMessage('system', '支線完成', '已集齊三人祝福！請於【委託與支線】領取〈三人的最後祝福〉！');
            }
            ui.updateHud(engine?.getHudSnapshot?.() || {}, save);
          },
        });
        return;
      }

      // 3. 交付對應 NPC 嘅已完成支線（覆蓋全部 21 位 NPC）
      for (const q of SIDE_QUESTS) {
        if (q.giver !== npcId) continue;
        if (getSideQuestState(save, q).status === 'ready') {
          claimSideQuest(q.id);
          return;
        }
      }

      // 4. 6 地圖村落 18 位 NPC（裝備商 / 道具商 / 委託聯絡官）
      const vNpc = getVillageNpcById(npcId);
      if (vNpc) {
        const firstMeet = !save.metNpcs[npcId];
        if (firstMeet) {
          save.metNpcs[npcId] = true;
          persistSave(save);
        }
        const openRolePanel = () => {
          if (vNpc.role === 'equip_shop') {
            ui.equipShopTab = 'buy';
            ui.openModal('equip_shop', { npc: vNpc });
          } else if (vNpc.role === 'item_shop') {
            ui.openModal('item_shop', { npc: vNpc });
          } else {
            ui.sideModalTab = 'regional';
            ui.openModal('side_quests', { npc: vNpc });
          }
        };
        if (firstMeet && vNpc.talkScene) {
          cutscene.play(vNpc.talkScene, { onComplete: openRolePanel });
        } else {
          openRolePanel();
        }
        return;
      }

      // 5. 天使城主線 3 位預設互動
      if (npcId === 'blacksmith') {
        ui.openModal('forge');
        return;
      }
      if (npcId === 'sebas') {
        ui.openModal('monument');
        return;
      }
      if (npcId === 'lilith') {
        if (!hasDone('prologue')) {
          cutscene.play(STORY_SCENES.prologue);
        } else {
          ui.sideModalTab = 'regional';
          ui.openModal('side_quests');
        }
      }
    },
    onMobKilled: (mobType, isAuto, isElite) => {
      save.totalKills = (save.totalKills || 0) + 1;
      save.bestiary[mobType] = (save.bestiary[mobType] || 0) + 1;
      bumpBounty('kill_mobs', 1);

      // 地域支線與每日委託板進度
      const readyNotices = recordSideQuestKill(save, mobType, isAuto, isElite, engine.currentMapId);
      for (const note of readyNotices) {
        ui.addChatMessage('system', '可領獎', `${note} 已完成！可打開【支線】領取 100% 全額經驗！`);
      }

      // 第一章草原魔力殘片（0/6）與彩虹白兔（0/3 或 Lv.6+）
      if (mobType === 'rabbit' && hasDone('ch1_plus3')) {
        save.story.rabbitKills = (save.story.rabbitKills || 0) + 1;
      }
      if ((mobType === 'slime' || mobType === 'rabbit') && hasDone('ch1_plus3') && (save.story.prairieShards || 0) < 6) {
        save.story.prairieShards = (save.story.prairieShards || 0) + 1;
        ui.addChatMessage('system', '主線收集', `拾取「草原魔力殘片」(${save.story.prairieShards}/6)`);
      }
      if (
        hasDone('ch1_plus3')
        && (save.story.prairieShards || 0) >= 6
        && ((save.story.rabbitKills || 0) >= 3 || save.lv >= 6)
        && !hasDone('ch1_lv10')
      ) {
        markDone('ch1_lv10');
        save.story.ch1TransitionDone = true;
        engine.portalBurstFx();
        cutscene.enqueue(STORY_SCENES.ch1_lv10, { delayMs: 500 });
      }
      // 第二章翡翠迷霧森林收編小翼
      if (mobType === 'mushroom' && save.lv >= 12 && !save.pet.unlocked && !hasDone('ch2_pet')) {
        triggerPetRescue();
      }
      // 第二章翡翠巨狼精英
      if (mobType === 'wolf' && !save.story.killedWolf) {
        save.story.killedWolf = true;
        if (save.lv >= 20 && !hasDone('ch2_adv20')) {
          cutscene.showSideToast({
            speaker: 'sebas',
            name: '賽巴斯',
            badge: '一轉就緒',
            text: '討伐翡翠巨狼完成！快回天使城廣場搵我進行一轉儀式吧！',
          });
        }
      }
      // 第三章珊瑚巨蟹精英＋古代石碑回音
      if (mobType === 'crab') {
        save.story.killedCrab = true;
        if (!hasDone('ch3_tablet')) {
          markDone('ch3_tablet');
          cutscene.enqueue(STORY_SCENES.ch3_tablet, { delayMs: 500 });
        }
      }
      // 第四章紫晶飛龍精英＋真相壁畫
      if (mobType === 'wyvern') {
        save.story.killedWyvern = true;
        if (save.lv >= 40) triggerTruthCh4();
      }
      // 第五章遺跡石像鬼精英＋夕陽送行
      if (mobType === 'gargoyle') {
        save.story.killedGargoyle = true;
        triggerSunsetCh5();
      }

      persistSave(save);
    },
    onGearDropped: ({ lv, rarity }) => {
      const item = generateEquipment({ lv, rarity });
      const res = addItemToBag(save, item);
      const rLabel = getRarityLabel(item.rarity);
      if (res.autoSalvaged) {
        ui.addChatMessage('system', '背囊滿', `自動分解 [${rLabel}] ${item.name} 獲 ${res.gold} 金幣`);
      } else {
        ui.addChatMessage('system', '掉寶', `獲得裝備：[${rLabel}] ${item.name}`);
      }
      persistSave(save);
    },
    onSealGained: (total) => {
      const msg = `${save.name} 獲得了【天使聖印】(${total}/${REQUIRED_SEALS})！`;
      ui.showBroadcast(msg);
      network?.sendBroadcast(msg);
      triggerSunsetCh5();
    },
    onLevelUp: (lv) => {
      if (lv >= 5 && !save.story.lv5ToastShown) {
        save.story.lv5ToastShown = true;
        cutscene.showSideToast({
          speaker: 'lilith',
          name: '莉莉絲',
          badge: '技2 解鎖',
          text: '恭喜升上 Lv.5！第 2 招華麗職業技能已解鎖！',
        });
      }
      if (lv >= 6 && (save.story.prairieShards || 0) >= 6 && !hasDone('ch1_lv10')) {
        markDone('ch1_lv10');
        save.story.ch1TransitionDone = true;
        engine.portalBurstFx();
        cutscene.enqueue(STORY_SCENES.ch1_lv10, { delayMs: 500 });
      }
      if (lv >= 12 && !save.pet.unlocked && engine.currentMapId !== 'emerald_forest') {
        triggerPetRescue();
      }
      if (lv === 20 && save.story.killedWolf && !hasDone('ch2_adv20')) {
        cutscene.showSideToast({
          speaker: 'sebas',
          name: '賽巴斯',
          badge: '一轉就緒',
          text: '已達 Lv.20！快返天使城搵我展開旋轉金陣與奧義吧！',
        });
      }
      if (lv >= 40) {
        if (save.story.killedWyvern) {
          triggerTruthCh4();
        } else if (lv === 40) {
          ui.showBroadcast(`${save.name} 突破 Lv.40 完成二轉，周身星光粒子光環已解鎖！`);
        }
      }
      persistSave(save);
    },
    onHitBoss: (dmg) => network?.damageBoss(dmg),
    onBossRespawnReady: () => network?.resetBoss(),
    onBossApproach: () => {
      if (!hasDone('ch6_boss_intro')) {
        markDone('ch6_boss_intro');
        cutscene.enqueue(STORY_SCENES.ch6_boss_intro, { delayMs: 250 });
      }
    },
    onBossHalfHp: () => {
      cutscene.showSideToast({
        speaker: 'xiaoyi',
        name: '小翼',
        badge: '誓言庇護',
        text: '噗扭！已為全隊回復 30% HP 並提升 25% 攻擊力（10 秒）！',
        duration: 5000,
      });
    },
    onBossDefeated: () => {
      save.bestiary.angel_king = (save.bestiary.angel_king || 0) + 1;
      const msg = `${save.name} 成功討伐【真．黃金熾天使波利王】！`;
      ui.showBroadcast(msg);
      network?.sendBroadcast(msg);
      persistSave(save);
      triggerAwakening();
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
      ui.addChatMessage('system', '試煉塔', `通關第 ${fDef.floor} 層！獲金幣 ${fDef.reward.gold}、強化石 ×${fDef.reward.stones}、裝備 [${getRarityLabel(gear.rarity)}] ${gear.name}`);
      engine.exitTower();
      setTimeout(() => ui.openModal('tower'), 450);
    },
    onTowerFail: (fDef) => {
      ui.addChatMessage('system', '試煉塔', `第 ${fDef.floor} 層挑戰失敗，提升強化或等級後再來吧！`);
    },
    onMapChanged: (mapId) => {
      if (MAPS[mapId]) ui.addChatMessage('system', '傳送', `已進入 ${MAPS[mapId].name}`);
      if (mapId === 'emerald_forest' && !hasDone('ch2_enter')) {
        markDone('ch2_enter');
        cutscene.enqueue(STORY_SCENES.ch2_enter, { delayMs: 1400 });
      }
      if (mapId === 'coral_bay' && !hasDone('ch3_enter')) {
        markDone('ch3_enter');
        cutscene.enqueue(STORY_SCENES.ch3_enter, { delayMs: 1400 });
      }
    },
  });

  engine.setMiniMapCanvas(ui.getMiniMapCanvas());
  const startRoom = getRoomFromUrl() || save.roomCode || 'ANGEL-01';
  ui.showLoginModal(save, startRoom, wasReset);
}

bootstrap();
