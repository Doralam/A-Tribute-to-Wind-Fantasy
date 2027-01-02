/**
 * src/engine.js — V2.2《天使風色幻想：天空的最後誓言》
 * 2.5D 渲染引擎：6 大獨立地圖專屬環境粒子（櫻花、螢火蟲+霧、彩泡、星塵、夕陽火星、紫金雷光/金羽雨）、
 * 嚴格防卡邊碰撞（花槽、石牆、樹叢、斜向小溪與石橋）、Soft Separation 柔和排斥、
 * 零對空氣放招防呆＋全職業多層次法術彈道 VFX、紅圈預警完美閃避、
 * 英雄碑實圖渲染、NPC 距離裁剪、小翼純白波利寵物、Boss 50% 誓言庇護與慢動作擊破。
 */

import { CLASSES, MOBS, MAPS, MAP_ORDER } from './assetManifest.js';
import { STORY_NPCS, NPC_ORDER } from './story.js';
import {
  MAX_LEVEL,
  calcExpNeeded,
  calcPlayerStats,
  getPetBonuses,
  getTierIndex,
  getTierTitle,
} from './progression.js';

export const WORLD_W = 2048;
export const WORLD_H = 1152;

// 地圖 1 天使城座標（精確對齊 map_angel_city.jpg 2048×1152）
export const FOUNTAIN_OBSTACLE = { cx: 741, cy: 525, rx: 222, ry: 152 };
export const FOREST_POOL_OBSTACLE = { cx: 740, cy: 330, rx: 300, ry: 115 };
export const HERO_MONUMENT_POS = { x: 430, y: 565 };
export const PLAYER_SPAWN = { x: 735, y: 765 };
export const BLACKSMITH_POS = { x: STORY_NPCS.blacksmith.x, y: STORY_NPCS.blacksmith.y };
export const BRIDGE_CENTER = { x: 1872, y: 622 };

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function getBrookBand(x) {
  if (x >= 1455 && x <= 1818) return { center: 720 - (x - 1500) * 0.16, halfW: 72 };
  if (x >= 1928 && x <= 2048) return { center: 626 - (x - 1930) * 0.42, halfW: 66 };
  return null;
}

function brookCenterY(x) {
  return x <= 1872 ? 720 - (x - 1500) * 0.16 : 626 - (x - 1930) * 0.42;
}

function isOnStoneBridge(x, y) {
  return x >= 1815 && x <= 1930 && y >= 545 && y <= 700;
}

function segmentCrossesEllipse(ax, ay, bx, by, cx, cy, rx, ry) {
  const steps = 14;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = ax + (bx - ax) * t;
    const py = ay + (by - ay) * t;
    if (Math.hypot((px - cx) / rx, (py - cy) / ry) < 1.03) return true;
  }
  return false;
}

function isInPlazaSafe(mapId, x) {
  return mapId === 'angel_city' && x < 1265;
}

export class GameEngine {
  constructor(canvas, assets, audio, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.assets = assets;
    this.audio = audio;
    this.cb = callbacks || {};

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.cameraZoom = 0.85;
    this.camera = { x: PLAYER_SPAWN.x, y: 550 };
    this.shakeTime = 0;
    this.shakeMag = 0;
    this.screenFlash = 0;

    this.time = 0;
    this.lastTs = 0;
    this.rafId = null;
    this.running = false;
    this.inGame = false;
    this.dialogueActive = false;

    this.currentMapId = 'angel_city';
    this.transitionAlpha = 0;
    this.transitionPhase = 'none'; // 'none' | 'out' | 'in'
    this.pendingSwitch = null;
    this.portalCooldown = 0;
    this.mapBannerText = '';
    this.mapBannerSub = '';
    this.mapBannerTimer = 0;

    this.keys = new Set();
    this.clickRing = null;

    this.player = {
      id: 'local',
      name: '天使旅人',
      title: '見習女僕',
      classId: 'maid',
      lv: 1,
      exp: 0,
      expMax: calcExpNeeded(1),
      hp: 380,
      maxHp: 380,
      mp: 180,
      maxMp: 180,
      atk: 44,
      def: 13,
      crit: 0.22,
      range: 86,
      speed: 260,
      enhance: 0,
      awakened: false,
      tierIdx: 0,
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      targetX: PLAYER_SPAWN.x,
      targetY: PLAYER_SPAWN.y,
      facing: 1,
      action: 'idle',
      walkPhase: 0,
      attackAnim: 0,
      attackDirX: 1,
      attackDirY: 0,
      attackCooldown: 0,
      skillCooldowns: [0, 0, 0],
      skillMaxCooldowns: [1.8, 3.6, 6.5],
      hurtFlash: 0,
      levelUpTimer: 0,
      perfectDodgeTimer: 0,
      chatText: '',
      chatTimer: 0,
      emoteIcon: '',
      emoteTimer: 0,
      petX: PLAYER_SPAWN.x - 42,
      petY: PLAYER_SPAWN.y - 10,
      equipped: null,
      pet: { name: '小翼', unlocked: false, hasCrown: false, lv: 1, exp: 0, expMax: 80 },
    };

    this.saveRef = null;
    this.pathQueue = [];
    this.pathOnArrive = null;

    this.npcBubbles = {
      lilith: { text: STORY_NPCS.lilith.idleBubbles[0], timer: 4.5, idx: 0, nextIn: 6 },
      sebas: { text: '', timer: 0, idx: 0, nextIn: 4 },
      blacksmith: { text: '', timer: 0, idx: 0, nextIn: 7.5 },
    };

    this.autoBot = false;
    this.selectedTargetId = null;
    this.pendingSkillIdx = null;
    this.engagedEliteId = null;
    this.remotePlayers = new Map();

    this.mobs = [];
    this.boss = null;
    this.bossShared = {
      alive: true,
      hp: MOBS.angel_king.maxHp,
      maxHp: MOBS.angel_king.maxHp,
      respawnAt: 0,
      contributed: false,
    };
    this.bossHalfTriggered = false;
    this.bossIntroShown = false;
    this.oathBuffTimer = 0;
    this.slowMoTimer = 0;

    this.chestTimer = 38; // 首次較快遇到驚喜，之後每 60s
    this.suppressHintCd = 0;
    this.telegraphs = [];
    this.drops = [];
    this.floatingTexts = [];
    this.vfxList = [];
    this.projectiles = [];
    this.hitParticles = [];
    this.ambientParticles = [];
    this.mistPuffs = [];
    this.fountainGlints = [];
    this.portalBurst = null;
    this.nextDropId = 1;
    this.nextMobUid = 1;
    this.netSyncAccum = 0;
    this.hudSyncAccum = 0;
    this.safeRegenAccum = 0;
    this.towerState = null;

    this._loadMapEntities('angel_city');
    this._initAmbientParticles('sakura');
    this._bindEvents();
    this.resize();
  }

  _bindEvents() {
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    this._onKeyDown = (e) => {
      if (!this.inGame || this.dialogueActive) return;
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || document.activeElement?.isContentEditable) {
        if (e.key === 'Escape') document.activeElement.blur();
        return;
      }
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === '1') { this.useSkill(0); return; }
      if (k === '2') { this.useSkill(1); return; }
      if (k === '3') { this.useSkill(2); return; }
      if (k === 'q' || k === '4') { this.useRedPotion(); return; }
      if (k === 'e') { this.toggleSit(); return; }
      if (k === ' ') { this.spaceAction(); return; }
      if (k === 'm') { this.cb.onOpenWorldMap?.(); return; }
      if (k === 'b') { this.cb.onOpenBag?.(); return; }
      if (k === 'enter') { this.cb.onFocusChat?.(); return; }
      this.keys.add(k);
    };

    this._onKeyUp = (e) => this.keys.delete(e.key.toLowerCase());

    this._onPointerDown = (e) => {
      if (!this.inGame || this.dialogueActive) return;
      if (e.button !== undefined && e.button !== 0) return;
      this.handleWorldClick(e.clientX, e.clientY);
    };

    this._onContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.canvas.addEventListener('pointerdown', this._onPointerDown);
    this.canvas.addEventListener('contextmenu', this._onContextMenu);
  }

  destroy() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.canvas.removeEventListener('pointerdown', this._onPointerDown);
    this.canvas.removeEventListener('contextmenu', this._onContextMenu);
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;

    const minZoomToCover = Math.max(this.viewW / WORLD_W, this.viewH / WORLD_H);
    if (this.viewW >= 960) {
      this.cameraZoom = Math.max(minZoomToCover, 0.82);
    } else if (this.viewW >= 620) {
      this.cameraZoom = Math.max(minZoomToCover, 0.68);
    } else {
      // 390×844 手機豎屏：確保 100% 鋪滿畫面無黑邊（minZoomToCover ≈ 0.733）
      this.cameraZoom = minZoomToCover;
    }
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTs = performance.now();
    const tick = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  setDialogueActive(flag) {
    this.dialogueActive = Boolean(flag);
    if (flag) this.keys.clear();
  }

  bindSaveData(save) {
    this.saveRef = save;
    this.player.id = save.playerId || this.player.id;
    this.player.name = save.name || '天使旅人';
    this.player.classId = CLASSES[save.classId] ? save.classId : 'maid';
    this.player.lv = Math.max(1, Math.min(MAX_LEVEL, save.lv || 1));
    this.player.exp = save.exp || 0;
    this.player.enhance = clamp(save.enhance ?? 0, 0, 10);
    this.player.awakened = Boolean(save.awakened);
    this.player.equipped = save.equipped;
    this.player.pet = save.pet;

    const cls = CLASSES[this.player.classId];
    this.player.skillMaxCooldowns = cls.skills.map((s) => s.cooldown);
    this.player.skillCooldowns = [0, 0, 0];

    this.recomputeStats(true);

    const startMap = MAPS[save.lastMapId] ? save.lastMapId : 'angel_city';
    this.currentMapId = startMap;
    const def = MAPS[startMap];
    this.player.x = def.spawn.x;
    this.player.y = def.spawn.y;
    this.player.targetX = def.spawn.x;
    this.player.targetY = def.spawn.y;
    this.player.petX = def.spawn.x - 42;
    this.player.petY = def.spawn.y - 8;
    this.pathQueue = [];
    this.pathOnArrive = null;
    this.towerState = null;

    this._loadMapEntities(startMap);
    this._initAmbientParticles(def.ambient);
    this.audio?.setBgmBiome?.(def.bgm || startMap);

    this.inGame = true;
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
    this._showMapBanner(def.name, `${def.recText} • ${def.desc}`);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    this.cb.onStateSync?.(this.getNetworkState(), true);
  }

  syncFromSave(fullHeal = false) {
    if (!this.saveRef) return;
    this.player.enhance = clamp(this.saveRef.enhance ?? 0, 0, 10);
    this.player.awakened = Boolean(this.saveRef.awakened);
    this.player.equipped = this.saveRef.equipped;
    this.player.pet = this.saveRef.pet;
    this.player.lv = Math.max(1, Math.min(MAX_LEVEL, this.saveRef.lv || 1));
    this.player.exp = this.saveRef.exp || 0;
    this.recomputeStats(fullHeal);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  recomputeStats(fullHeal = false) {
    const st = calcPlayerStats(this.player);
    this.player.maxHp = st.maxHp;
    this.player.maxMp = st.maxMp;
    this.player.atk = st.atk;
    this.player.def = st.def;
    this.player.crit = st.crit;
    this.player.range = st.range;
    this.player.speed = st.speed;
    this.player.tierIdx = st.tierIdx;
    this.player.title = getTierTitle(this.player.classId, this.player.lv, this.player.awakened);
    this.player.expMax = calcExpNeeded(this.player.lv);
    if (fullHeal) {
      this.player.hp = st.maxHp;
      this.player.mp = st.maxMp;
    } else {
      this.player.hp = Math.min(this.player.hp, st.maxHp);
      this.player.mp = Math.min(this.player.mp, st.maxMp);
    }
  }

  getNetworkState() {
    const p = this.player;
    return {
      id: p.id,
      name: p.name,
      classId: p.classId,
      mapId: this.towerState?.active ? 'trial_tower' : this.currentMapId,
      lv: p.lv,
      enhance: p.enhance,
      awakened: p.awakened,
      hp: Math.round(p.hp),
      maxHp: Math.round(p.maxHp),
      x: Math.round(p.x),
      y: Math.round(p.y),
      targetX: Math.round(p.targetX),
      targetY: Math.round(p.targetY),
      facing: p.facing,
      action: p.action,
      chatText: p.chatTimer > 0 ? p.chatText : '',
      emoteIcon: p.emoteTimer > 0 ? p.emoteIcon : '',
      updatedAt: Date.now(),
    };
  }

  getHudSnapshot() {
    const p = this.player;
    const mapDef = MAPS[this.currentMapId] || MAPS.angel_city;
    const now = Date.now();
    const isSafeZone = !this.towerState?.active && isInPlazaSafe(this.currentMapId, p.x);

    // 只在聖光祭壇或戰鬥中遇見精英／寶箱波利／試煉塔王時回傳血條資訊
    let activeBossBar = null;
    if (this.towerState?.active) {
      const tb = this.mobs.find((m) => m.alive && m.isTowerBoss);
      if (tb) {
        activeBossBar = {
          kind: 'tower',
          name: `試煉塔第 ${this.towerState.floor} 層 • ${tb.name}`,
          lv: tb.lv,
          hp: Math.max(0, Math.round(tb.hp)),
          maxHp: tb.maxHp,
          respawnSec: 0,
        };
      }
    } else if (this.currentMapId === 'sky_altar' && this.boss) {
      activeBossBar = {
        kind: 'world',
        name: this.boss.name,
        lv: this.boss.lv,
        hp: Math.max(0, Math.round(this.bossShared.hp)),
        maxHp: this.bossShared.maxHp,
        alive: this.bossShared.alive,
        respawnSec: this.bossShared.alive ? 0 : Math.max(0, Math.ceil((this.bossShared.respawnAt - now) / 1000)),
      };
    } else {
      const chest = this.mobs.find((m) => m.alive && m.isChest);
      if (chest && (dist(p.x, p.y, chest.x, chest.y) < 780 || this.engagedEliteId === chest.id)) {
        activeBossBar = {
          kind: 'chest',
          name: '彩虹寶箱波利',
          lv: chest.lv,
          hp: Math.max(0, Math.round(chest.hp)),
          maxHp: chest.maxHp,
          countdownSec: Math.max(1, Math.ceil(chest.lifeLeft)),
          respawnSec: 0,
        };
      } else if (this.engagedEliteId) {
        const el = this.mobs.find((m) => m.id === this.engagedEliteId && m.alive && m.isElite);
        if (el && dist(p.x, p.y, el.x, el.y) < 520) {
          activeBossBar = {
            kind: el.isChest ? 'chest' : 'elite',
            name: el.isChest ? '彩虹寶箱波利' : `精英 • ${el.name}`,
            lv: el.lv,
            hp: Math.max(0, Math.round(el.hp)),
            maxHp: el.maxHp,
            countdownSec: el.isChest ? Math.max(1, Math.ceil(el.lifeLeft)) : 0,
            respawnSec: 0,
          };
        } else {
          this.engagedEliteId = null;
        }
      }
    }

    return {
      mapId: this.currentMapId,
      mapName: mapDef.name,
      shortMapName: mapDef.shortName,
      recText: mapDef.recText,
      isSafeZone,
      x: p.x,
      y: p.y,
      name: p.name,
      title: p.title,
      classId: p.classId,
      lv: p.lv,
      exp: Math.floor(p.exp),
      expMax: p.expMax,
      hp: Math.ceil(p.hp),
      maxHp: p.maxHp,
      mp: Math.ceil(p.mp),
      maxMp: p.maxMp,
      atk: p.atk,
      def: p.def,
      crit: p.crit,
      gold: Math.floor(this.saveRef?.gold || 0),
      stones: this.saveRef?.stones || 0,
      scrolls: this.saveRef?.scrolls || 0,
      redPotions: this.saveRef?.redPotions || 0,
      bluePotions: this.saveRef?.bluePotions || 0,
      enhance: p.enhance,
      angelSeals: this.saveRef?.angelSeals || 0,
      awakened: p.awakened,
      autoBot: this.autoBot,
      sitting: p.action === 'sit',
      perfectDodgeSec: Math.max(0, p.perfectDodgeTimer),
      oathBuffSec: Math.max(0, this.oathBuffTimer),
      blessingBuffSec: Math.max(0, ((this.saveRef?.blessingBuffUntil || 0) - now) / 1000),
      skillCooldowns: [...p.skillCooldowns],
      skillMaxCooldowns: [...p.skillMaxCooldowns],
      bossBar: activeBossBar,
      tower: this.towerState?.active
        ? {
            active: true,
            floor: this.towerState.floor,
            timer: Math.max(0, Math.ceil(this.towerState.timer)),
            remaining: this.mobs.filter((m) => m.alive).length,
          }
        : { active: false },
      sameMapCount: 1 + this._countSameMapPeers(),
      onlineCount: 1 + this.remotePlayers.size,
    };
  }

  _countSameMapPeers() {
    let c = 0;
    const myMap = this.towerState?.active ? 'trial_tower' : this.currentMapId;
    for (const rp of this.remotePlayers.values()) {
      if ((rp.mapId || 'angel_city') === myMap) c += 1;
    }
    return c;
  }

  portalBurstFx() {
    const portal = (MAPS[this.currentMapId]?.portals || [])[0];
    if (!portal) return;
    this.portalBurst = { x: portal.x, y: portal.y, age: 0, life: 1.8 };
    this._spawnVfx('holy_burst', portal.x, portal.y, '#7ae8ff', 140);
    this._spawnHitParticles(portal.x, portal.y - 16, '#9be8ff', 22);
    this._shake(0.25, 4);
    this.audio?.playLevelUp?.();
  }

  // ----- 地圖載入、傳送與試煉塔 -----
  _showMapBanner(title, sub) {
    this.mapBannerText = title;
    this.mapBannerSub = sub || '';
    this.mapBannerTimer = 2.6;
  }

  _loadMapEntities(mapId) {
    const def = MAPS[mapId] || MAPS.angel_city;
    this.telegraphs = [];
    this.drops = [];
    this.vfxList = [];
    this.projectiles = [];
    this.hitParticles = [];
    this.selectedTargetId = null;
    this.pendingSkillIdx = null;
    this.engagedEliteId = null;
    this.chestTimer = mapId === 'angel_city' ? 42 : 34;

    this.mobs = (def.mobSpawns || []).map((sp, i) => {
      const mDef = MOBS[sp.type];
      return {
        id: `m_${mapId}_${i}_${this.nextMobUid++}`,
        type: sp.type,
        name: mDef.name,
        lv: mDef.lv,
        x: sp.x,
        y: sp.y,
        homeX: sp.x,
        homeY: sp.y,
        patrolX: sp.x,
        patrolY: sp.y,
        patrolTimer: 1 + Math.random() * 2.5,
        hp: mDef.maxHp,
        maxHp: mDef.maxHp,
        atk: mDef.atk,
        def: mDef.def || 0,
        exp: mDef.exp,
        alive: true,
        respawnTimer: 0,
        facing: Math.random() < 0.5 ? -1 : 1,
        hopPhase: Math.random() * Math.PI * 2,
        hurtFlash: 0,
        knockX: 0,
        knockY: 0,
        aggro: false,
        atkTimer: 1.2 + Math.random() * 0.8,
        telegraphCd: 3.5 + Math.random() * 3,
        isElite: Boolean(mDef.isElite),
        isChest: false,
        isTowerBoss: false,
      };
    });

    if (def.hasBoss) {
      this.boss = {
        id: 'boss_angel_king',
        type: 'angel_king',
        name: MOBS.angel_king.name,
        lv: MOBS.angel_king.lv,
        x: def.bossPos.x,
        y: def.bossPos.y,
        homeX: def.bossPos.x,
        homeY: def.bossPos.y,
        hp: this.bossShared.hp,
        maxHp: this.bossShared.maxHp,
        alive: this.bossShared.alive,
        facing: -1,
        hopPhase: 0,
        hurtFlash: 0,
        atkTimer: 1.8,
        specialCd: 4.5,
        specialIdx: 0,
      };
    } else {
      this.boss = null;
    }
  }

  _initAmbientParticles(kind) {
    this.ambientParticles = [];
    this.mistPuffs = [];
    const bubblePalette = ['rgba(180,244,255,0.72)', 'rgba(255,204,232,0.68)', 'rgba(210,255,210,0.68)', 'rgba(214,204,255,0.68)'];
    const count = kind === 'sakura' ? 42 : kind === 'holy' ? 40 : 34;
    for (let i = 0; i < count; i++) {
      this.ambientParticles.push({
        kind,
        x: kind === 'sakura' ? Math.random() * 1350 : Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        vx: kind === 'sakura' ? 12 + Math.random() * 16 : kind === 'holy' ? (Math.random() - 0.5) * 26 : (Math.random() - 0.5) * 22,
        vy:
          kind === 'sakura' ? 16 + Math.random() * 18
            : kind === 'bubble' ? -(22 + Math.random() * 24)
              : kind === 'ember' ? -(26 + Math.random() * 28)
                : kind === 'holy' ? (16 + Math.random() * 22)
                  : (Math.random() - 0.5) * 16,
        size: kind === 'bubble' ? 3.5 + Math.random() * 5.2 : 2.8 + Math.random() * 4.2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.4,
        phase: Math.random() * Math.PI * 2,
        color: kind === 'bubble'
          ? bubblePalette[i % bubblePalette.length]
          : kind === 'crystal'
            ? (i % 2 === 0 ? 'rgba(188, 224, 255, 0.88)' : 'rgba(218, 178, 255, 0.88)')
            : kind === 'ember'
              ? (i % 2 === 0 ? 'rgba(255, 172, 86, 0.88)' : 'rgba(255, 118, 68, 0.84)')
              : '',
      });
    }
    if (kind === 'firefly') {
      for (let i = 0; i < 8; i++) {
        this.mistPuffs.push({
          x: Math.random() * WORLD_W,
          y: 260 + Math.random() * 680,
          rx: 180 + Math.random() * 140,
          ry: 55 + Math.random() * 40,
          vx: 10 + Math.random() * 12,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }
    this.fountainGlints = [];
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.25 + Math.random() * 0.65;
      this.fountainGlints.push({
        x: FOUNTAIN_OBSTACLE.cx + Math.cos(a) * FOUNTAIN_OBSTACLE.rx * r * 0.72,
        y: FOUNTAIN_OBSTACLE.cy - 28 + Math.sin(a) * FOUNTAIN_OBSTACLE.ry * r * 0.68,
        phase: Math.random() * Math.PI * 2,
        spd: 2.2 + Math.random() * 2.4,
      });
    }
  }

  switchMap(mapId, spawnPos = null, opts = {}) {
    if (!MAPS[mapId]) return;
    if (this.transitionPhase === 'out') return;
    this.pendingSwitch = { mapId, spawnPos, opts };
    this.transitionPhase = 'out';
    this.portalCooldown = 1.6;
    this.pendingSkillIdx = null;
    this.keys.clear();
  }

  _commitMapSwitch({ mapId, spawnPos, opts }) {
    const def = MAPS[mapId];
    this.currentMapId = mapId;
    if (this.saveRef && !opts?.isTower) {
      this.saveRef.lastMapId = mapId;
      this.cb.onSaveNeeded?.();
    }
    const pos = spawnPos || def.spawn;
    const c = this.constrainPosition(pos.x, pos.y);
    this.player.x = c.x;
    this.player.y = c.y;
    this.player.targetX = c.x;
    this.player.targetY = c.y;
    this.player.petX = c.x - 42;
    this.player.petY = c.y - 8;
    this.camera.x = c.x;
    this.camera.y = c.y;
    this.pathQueue = opts?.preservePath ? this.pathQueue : [];
    this.pathOnArrive = opts?.preservePath ? this.pathOnArrive : null;

    if (opts?.isTower) {
      this._spawnTowerEntities(opts.floorDef);
      this._showMapBanner(`祭風試煉塔・第 ${opts.floorDef.floor} 層`, `限時 ${opts.floorDef.timeLimit} 秒 • 清空全部魔物！`);
    } else {
      this.towerState = null;
      this._loadMapEntities(mapId);
      this._showMapBanner(def.name, `${def.recText} • ${def.desc}`);
    }

    this._initAmbientParticles(def.ambient);
    this.audio?.setBgmBiome?.(opts?.isTower ? 'crimson_ruins' : (def.bgm || mapId));
    this.cb.onMapChanged?.(mapId);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    this.cb.onStateSync?.(this.getNetworkState(), true);
  }

  teleportToMap(mapId) {
    if (!MAPS[mapId]) return;
    if (this.towerState?.active) {
      this.towerState = null;
    }
    this.audio?.playClick?.();
    this.switchMap(mapId, MAPS[mapId].spawn);
  }

  startTowerFloor(floorDef) {
    if (!floorDef) return;
    const returnMapId = this.towerState?.active ? this.towerState.returnMapId : this.currentMapId;
    const returnX = this.towerState?.active ? this.towerState.returnX : this.player.x;
    const returnY = this.towerState?.active ? this.towerState.returnY : this.player.y;
    this.towerState = {
      active: true,
      floor: floorDef.floor,
      timer: floorDef.timeLimit,
      maxTime: floorDef.timeLimit,
      def: floorDef,
      returnMapId,
      returnX,
      returnY,
      resolved: false,
    };
    this.autoBot = false;
    this.switchMap(floorDef.mapId, { x: 820, y: 760 }, { isTower: true, floorDef });
  }

  _spawnTowerEntities(floorDef) {
    this.mobs = [];
    this.boss = null;
    this.telegraphs = [];
    this.drops = [];
    this.selectedTargetId = null;
    let idx = 0;
    for (const group of floorDef.enemies) {
      const mDef = MOBS[group.type] || MOBS.slime;
      for (let i = 0; i < group.count; i++) {
        const angle = (Math.PI * 2 * idx) / 6 + 0.4;
        const distR = group.isBoss ? 140 : 210 + (i % 2) * 55;
        const pos = this.constrainPosition(1040 + Math.cos(angle) * distR, 590 + Math.sin(angle) * distR * 0.6);
        this.mobs.push({
          id: `tw_${floorDef.floor}_${idx}_${this.nextMobUid++}`,
          type: group.type,
          name: mDef.name,
          lv: group.lv,
          x: pos.x,
          y: pos.y,
          homeX: pos.x,
          homeY: pos.y,
          patrolX: pos.x,
          patrolY: pos.y,
          patrolTimer: 1.5,
          hp: Math.round(mDef.maxHp * (group.hpMult || 1) * 0.65),
          maxHp: Math.round(mDef.maxHp * (group.hpMult || 1) * 0.65),
          atk: Math.round(mDef.atk * (0.75 + floorDef.floor * 0.03)),
          def: Math.round((mDef.def || 0) * (group.isBoss ? 1.15 : 0.8)),
          exp: Math.round(mDef.exp * 0.4),
          alive: true,
          respawnTimer: 999999,
          facing: -1,
          hopPhase: Math.random() * Math.PI * 2,
          hurtFlash: 0,
          aggro: true,
          atkTimer: 1.3 + i * 0.25,
          telegraphCd: 3.2,
          isElite: Boolean(group.isBoss || mDef.isElite),
          isTowerBoss: Boolean(group.isBoss),
          isChest: false,
          noRespawn: true,
        });
        idx += 1;
      }
    }
  }

  exitTower() {
    if (!this.towerState) return;
    const retMap = this.towerState.returnMapId || 'angel_city';
    const retPos = { x: this.towerState.returnX || PLAYER_SPAWN.x, y: this.towerState.returnY || PLAYER_SPAWN.y };
    this.towerState = null;
    this.switchMap(retMap, retPos);
  }

  // ----- 碰撞約束 -----
  constrainPosition(x, y, prevX = x, prevY = y) {
    let nx = clamp(x, 120, WORLD_W - 85);
    let ny = clamp(y, 170, WORLD_H - 65);

    if (this.currentMapId === 'angel_city') {
      nx = clamp(x, 220, WORLD_W - 65);
      ny = clamp(y, 185, WORLD_H - 60);

      // 主城左牆與欄杆
      if (nx < 1265) {
        if (ny < 295) ny = 295;
        if (ny > 845 && nx < 955) ny = 845;
        const leftEdge = 310 + Math.max(0, (ny - 420) * 0.16);
        if (nx < leftEdge) nx = leftEdge;
        if (nx < 415 && ny < 355) nx = 415;
      }

      // 封實東側花槽與石牆欄杆（x∈[1235..1445], y∈[435..690]）
      if (nx > 1235 && nx < 1445) {
        if (ny > 435 && ny < 690) {
          const dLeft = Math.abs(nx - 1235);
          const dRight = Math.abs(nx - 1445);
          const dTop = Math.abs(ny - 435);
          const dBot = Math.abs(ny - 690);
          const minD = Math.min(dLeft, dRight, dTop, dBot);
          if (minD === dLeft) nx = 1235;
          else if (minD === dRight) nx = 1445;
          else if (minD === dTop) ny = 435;
          else ny = 690;
        }
        if (ny < 260) ny = 260;
      }

      // 封實東側懸崖樹叢（x∈[1395..1645], y∈[475..650]）
      if (nx > 1395 && nx < 1645 && ny > 475 && ny < 650) {
        const dTop = Math.abs(ny - 475);
        const dBot = Math.abs(ny - 650);
        const dRight = Math.abs(nx - 1645);
        const minD = Math.min(dTop, dBot, dRight);
        if (minD === dTop) ny = 475;
        else if (minD === dBot) ny = 650;
        else nx = 1645;
      }

      // 封實北側懸崖樹林（x∈[1220..1495], y < 235）
      if (nx > 1220 && nx < 1495 && ny < 235) ny = 235;

      if (nx >= 1395 && ny < 175) ny = 175;

      // 草原斜向小溪嚴格禁入（只留石橋 x∈[1815..1930], y∈[545..700] 通行）
      const band = getBrookBand(nx);
      if (band && !isOnStoneBridge(nx, ny)) {
        const crossed = !isOnStoneBridge(prevX, prevY)
          && ((prevY < band.center && ny > band.center) || (prevY > band.center && ny < band.center));
        if (Math.abs(ny - band.center) < band.halfW || crossed) {
          const refY = prevY !== ny ? prevY : ny;
          ny = refY <= band.center ? band.center - band.halfW : band.center + band.halfW;
        }
      }

      // 中央天使噴水池橢圓滑行
      const { cx, cy, rx, ry } = FOUNTAIN_OBSTACLE;
      const dx = (nx - cx) / rx;
      const dy = (ny - cy) / ry;
      const d = Math.hypot(dx, dy);
      if (d < 1.0) {
        if (d < 0.001) ny = cy + ry;
        else {
          nx = cx + (dx / d) * rx;
          ny = cy + (dy / d) * ry;
        }
      }
    } else if (this.currentMapId === 'emerald_forest') {
      ny = clamp(y, 260, WORLD_H - 95);
      // 上方林間清泉池障礙
      const { cx, cy, rx, ry } = FOREST_POOL_OBSTACLE;
      const dx = (nx - cx) / rx;
      const dy = (ny - cy) / ry;
      const d = Math.hypot(dx, dy);
      if (d < 1.0) {
        nx = cx + (dx / (d || 1)) * rx;
        ny = cy + (dy / (d || 1)) * ry;
      }
    } else if (this.currentMapId === 'coral_bay') {
      nx = clamp(x, 155, WORLD_W - 140);
      ny = clamp(y, 285, 810);
    } else if (this.currentMapId === 'crystal_canyon') {
      nx = clamp(x, 260, WORLD_W - 220);
      ny = clamp(y, 240, 935);
    } else if (this.currentMapId === 'crimson_ruins') {
      nx = clamp(x, 150, WORLD_W - 180);
      ny = clamp(y, 245, 985);
    } else if (this.currentMapId === 'sky_altar') {
      const cx = 1024;
      const cy = 620;
      const rx = 740;
      const ry = 390;
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      const d = Math.hypot(dx, dy);
      if (d > 1.0) {
        nx = cx + (dx / d) * rx;
        ny = cy + (dy / d) * ry;
      } else {
        nx = x;
        ny = y;
      }
    }

    return { x: nx, y: ny };
  }

  _buildWaypoints(fromX, fromY, toX, toY) {
    const dest = this.constrainPosition(toX, toY);
    const pts = [];

    if (this.currentMapId === 'angel_city') {
      const fromPlaza = fromX < 1265;
      const toPlaza = dest.x < 1265;
      if (fromPlaza !== toPlaza) {
        const useNorth = fromPlaza ? dest.y < 590 : fromY < 590;
        if (fromPlaza) {
          pts.push(useNorth ? { x: 1185, y: 350 } : { x: 1135, y: 805 });
          pts.push(useNorth ? { x: 1480, y: 355 } : { x: 1470, y: 830 });
        } else {
          pts.push(useNorth ? { x: 1480, y: 355 } : { x: 1470, y: 830 });
          pts.push(useNorth ? { x: 1185, y: 350 } : { x: 1135, y: 805 });
        }
      } else if (fromX >= 1455 && dest.x >= 1455) {
        const fromNorth = fromY < brookCenterY(fromX);
        const toNorth = dest.y < brookCenterY(dest.x);
        if (fromNorth !== toNorth) {
          pts.push({ x: BRIDGE_CENTER.x, y: fromNorth ? 525 : 715 });
          pts.push({ x: BRIDGE_CENTER.x, y: toNorth ? 525 : 715 });
        }
      }
    }

    // 繞過噴水池或林間清泉
    const obs = this.currentMapId === 'angel_city'
      ? FOUNTAIN_OBSTACLE
      : this.currentMapId === 'emerald_forest'
        ? FOREST_POOL_OBSTACLE
        : null;

    const first = pts[0] || dest;
    if (obs && segmentCrossesEllipse(fromX, fromY, first.x, first.y, obs.cx, obs.cy, obs.rx - 10, obs.ry - 10)) {
      const goSouth = (fromY + first.y) / 2 >= obs.cy || this.currentMapId === 'emerald_forest';
      pts.unshift({
        x: obs.cx,
        y: goSouth ? obs.cy + obs.ry + 36 : obs.cy - obs.ry - 32,
      });
    }

    pts.push(dest);
    return pts;
  }

  autoNavigateToTarget(mapId, x, y, onArrive = null) {
    if (!MAPS[mapId]) return;
    this.audio?.playClick?.();
    if (this.towerState?.active) {
      this.cb.onSystemMsg?.('請先完成或離開試煉塔再跨地圖尋路！');
      return;
    }
    this.autoBot = false;
    this.selectedTargetId = null;
    this.pendingSkillIdx = null;
    if (mapId !== this.currentMapId) {
      this.pathQueue = [];
      this.pathOnArrive = null;
      this.switchMap(mapId, { x, y });
      if (onArrive) setTimeout(onArrive, 450);
      return;
    }
    const pts = this._buildWaypoints(this.player.x, this.player.y, x, y);
    this.pathQueue = pts;
    this.pathOnArrive = onArrive;
    this.player.targetX = pts[0].x;
    this.player.targetY = pts[0].y;
    this.clickRing = { x, y, t: 0, dur: 0.9 };
  }

  autoNavigateToNpc(npcId) {
    const npc = STORY_NPCS[npcId];
    if (!npc) return;
    this.autoNavigateToTarget('angel_city', npc.x, npc.y + 62, () => {
      this.cb.onNpcInteract?.(npcId);
    });
  }

  autoNavigateToMob(mapId, targetMobType = null, fallbackX = null, fallbackY = null) {
    if (!MAPS[mapId]) return;
    if (this.towerState?.active) {
      this.cb.onSystemMsg?.('請先完成或離開試煉塔再尋怪！');
      return;
    }
    const def = MAPS[mapId];
    const fx = fallbackX ?? def.spawn.x;
    const fy = fallbackY ?? def.spawn.y;
    if (mapId !== this.currentMapId) {
      this.autoNavigateToTarget(mapId, fx, fy);
      return;
    }
    this.audio?.playClick?.();
    let pool = this._getAliveEnemies().filter((e) => !e.isChest);
    if (targetMobType === 'angel_king') {
      pool = this.boss && this.boss.alive ? [this.boss] : [];
    } else if (targetMobType) {
      const matched = pool.filter((e) => e.type === targetMobType);
      if (matched.length > 0) pool = matched;
    }
    let best = null;
    let bestD = Infinity;
    for (const e of pool) {
      const d = dist(this.player.x, this.player.y, e.x, e.y);
      if (d < bestD) {
        best = e;
        bestD = d;
      }
    }
    if (!best) {
      this.autoNavigateToTarget(mapId, fx, fy);
      return;
    }
    this.autoBot = false;
    this.selectedTargetId = best.id;
    this.pendingSkillIdx = null;
    this.pathOnArrive = null;
    if (this.player.action === 'sit') this.player.action = 'idle';
    if (best.isElite || best.id === 'boss_angel_king') {
      this.engagedEliteId = best.id;
    }
    const pts = this._buildWaypoints(this.player.x, this.player.y, best.x, best.y);
    this.pathQueue = pts;
    this.player.targetX = pts[0].x;
    this.player.targetY = pts[0].y;
    this.clickRing = { x: best.x, y: best.y, t: 0, dur: 0.7, combat: true };
  }

  // ----- 互動與操作 -----
  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: this.camera.x + (sx - this.viewW / 2) / this.cameraZoom,
      y: this.camera.y + (sy - this.viewH / 2) / this.cameraZoom,
    };
  }

  handleWorldClick(clientX, clientY) {
    this.audio?.unlock?.();
    const world = this.screenToWorld(clientX, clientY);

    // 點擊天使城 NPC 或英雄碑
    if (this.currentMapId === 'angel_city' && !this.towerState?.active) {
      if (dist(world.x, world.y, HERO_MONUMENT_POS.x, HERO_MONUMENT_POS.y - 45) < 70) {
        this.audio?.playClick?.();
        this.pendingSkillIdx = null;
        if (dist(this.player.x, this.player.y, HERO_MONUMENT_POS.x, HERO_MONUMENT_POS.y) < 165) {
          this.cb.onOpenMonument?.();
        } else {
          this.autoNavigateToTarget('angel_city', HERO_MONUMENT_POS.x + 25, HERO_MONUMENT_POS.y + 42, () => {
            this.cb.onOpenMonument?.();
          });
        }
        return;
      }

      for (const npcId of NPC_ORDER) {
        const npc = STORY_NPCS[npcId];
        if (dist(world.x, world.y, npc.x, npc.y - 36) < 58) {
          this.audio?.playClick?.();
          this.pendingSkillIdx = null;
          if (dist(this.player.x, this.player.y, npc.x, npc.y) < 170) {
            this.cb.onNpcInteract?.(npcId);
          } else {
            this.autoNavigateToNpc(npcId);
          }
          return;
        }
      }
    }

    // 點擊怪物或世界王
    const clickedEnemy = this._pickEnemyAt(world.x, world.y);
    if (clickedEnemy) {
      this.selectedTargetId = clickedEnemy.id;
      this.pendingSkillIdx = null;
      this.pathQueue = [];
      this.pathOnArrive = null;
      if (this.player.action === 'sit') this.player.action = 'idle';
      if (clickedEnemy.isElite || clickedEnemy.id === 'boss_angel_king') {
        this.engagedEliteId = clickedEnemy.id;
      }
      this.clickRing = { x: clickedEnemy.x, y: clickedEnemy.y, t: 0, dur: 0.45, combat: true };
      this.audio?.playClick?.();
      return;
    }

    // 點擊地面移動（取消自動尋路與坐下）
    const dest = this.constrainPosition(world.x, world.y);
    this.selectedTargetId = null;
    this.pendingSkillIdx = null;
    this.pathOnArrive = null;
    this.pathQueue = this._buildWaypoints(this.player.x, this.player.y, dest.x, dest.y);
    this.player.targetX = this.pathQueue[0].x;
    this.player.targetY = this.pathQueue[0].y;
    if (this.player.action === 'sit') this.player.action = 'idle';
    this.clickRing = { x: dest.x, y: dest.y, t: 0, dur: 0.65 };
  }

  _pickEnemyAt(wx, wy) {
    if (this.boss && this.boss.alive && dist(wx, wy, this.boss.x, this.boss.y - 52) < 105) {
      return this.boss;
    }
    let best = null;
    let bestD = 58;
    for (const m of this.mobs) {
      if (!m.alive) continue;
      const hitR = m.isElite ? 66 : 50;
      const d = dist(wx, wy, m.x, m.y - (m.isElite ? 42 : 28));
      if (d < Math.min(bestD + 16, hitR)) {
        best = m;
        bestD = d;
      }
    }
    return best;
  }

  toggleAutoBot() {
    this.audio?.unlock?.();
    this.audio?.playClick?.();
    this.autoBot = !this.autoBot;
    if (this.autoBot && this.player.action === 'sit') {
      this.player.action = 'idle';
    }
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return this.autoBot;
  }

  toggleSit() {
    this.audio?.unlock?.();
    this.audio?.playClick?.();
    this.pendingSkillIdx = null;
    if (this.player.action === 'sit') {
      this.player.action = 'idle';
    } else {
      this.autoBot = false;
      this.pathQueue = [];
      this.selectedTargetId = null;
      this.player.action = 'sit';
      this.player.targetX = this.player.x;
      this.player.targetY = this.player.y;
    }
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  useRedPotion(silentIfFull = false) {
    if (!this.saveRef || (this.saveRef.redPotions || 0) <= 0) {
      if (!silentIfFull) this.cb.onSystemMsg?.('紅藥水已用完！打怪或離線掛機可補充。');
      return false;
    }
    if (silentIfFull && this.player.hp >= this.player.maxHp * 0.96) return false;
    this.saveRef.redPotions -= 1;
    const heal = Math.round(this.player.maxHp * 0.42 + 95);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.audio?.playPotion?.();
    this._spawnFloatingText(this.player.x, this.player.y - 82, `+${heal} HP`, '#5aff9c', 1.15);
    this._spawnVfx('heal_ring', this.player.x, this.player.y, '#5aff9c', 52);
    this.cb.onSaveNeeded?.();
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  useSkill(idx, fromPending = false) {
    this.audio?.unlock?.();
    const cls = CLASSES[this.player.classId] || CLASSES.maid;
    const sk = cls.skills[idx];
    if (!sk) return false;
    if (this.player.lv < sk.unlockLv) {
      this._spawnFloatingText(this.player.x, this.player.y - 86, `Lv.${sk.unlockLv} 解鎖`, '#ffd966', 0.95);
      return false;
    }
    if (this.player.skillCooldowns[idx] > 0) return false;
    if (this.player.mp < sk.mpCost) {
      this._spawnFloatingText(this.player.x, this.player.y - 86, 'MP 不足', '#75ccff', 0.95);
      return false;
    }

    // 安全區防呆：絕不扣 MP、絕不觸發冷卻
    if (!this.towerState?.active && isInPlazaSafe(this.currentMapId, this.player.x)) {
      this._spawnFloatingText(this.player.x, this.player.y - 92, '安全區無法施法', '#ffe285', 1.0);
      return false;
    }

    const aliveEnemies = this._getAliveEnemies();
    if (aliveEnemies.length === 0) {
      this._spawnFloatingText(this.player.x, this.player.y - 92, '附近無可攻擊目標', '#c6d9f5', 0.96);
      return false;
    }

    // 找出鎖定目標或地圖內最近怪物
    const target = this._findBestTarget(9999);
    if (!target) return false;
    const castRange = Math.max(this.player.range, sk.aoeRadius) + (target.id === 'boss_angel_king' ? 75 : 35);
    if (dist(this.player.x, this.player.y, target.x, target.y) > castRange) {
      this.selectedTargetId = target.id;
      this.pendingSkillIdx = idx;
      this.pathQueue = [];
      this.pathOnArrive = null;
      if (this.player.action === 'sit') this.player.action = 'idle';
      if (!fromPending) {
        this._spawnFloatingText(this.player.x, this.player.y - 94, '鎖定目標・自動接近施放', '#9be8ff', 0.92);
      }
      return false;
    }

    this.pendingSkillIdx = null;
    this.player.mp -= sk.mpCost;
    this.player.skillCooldowns[idx] = sk.cooldown;
    this.player.skillMaxCooldowns[idx] = sk.cooldown;
    if (this.player.action === 'sit') this.player.action = 'idle';

    const tx = target.x;
    const ty = target.y;
    const dx = tx - this.player.x;
    const dy = ty - this.player.y;
    const d = Math.hypot(dx, dy) || 1;
    this.player.facing = dx >= 0 ? 1 : -1;
    this.player.attackDirX = dx / d;
    this.player.attackDirY = dy / d;
    this.player.attackAnim = 0.28;
    this.player.attackCooldown = 0.35;

    this.audio?.playSkill?.(sk.vfxType);
    const vfxColor = idx === 2 ? '#ffe169' : idx === 1 ? '#d59cff' : '#7ae8ff';

    // 遠程法師／雙槍發射清晰拖尾飛彈
    if (this.player.classId === 'mage' && (sk.vfxType === 'magic_star' || idx === 0)) {
      this._spawnProjectile({ kind: 'star_missile', x: this.player.x + this.player.facing * 20, y: this.player.y - 44, tx, ty: ty - 28, speed: 640, color: '#9cf4ff', radius: 11 });
    } else if (this.player.classId === 'gunner') {
      const shots = idx === 0 ? 2 : 3;
      for (let i = 0; i < shots; i++) {
        this._spawnProjectile({ kind: 'bullet', x: this.player.x + this.player.facing * 22, y: this.player.y - 42 + (i - 1) * 7, tx: tx + (i - 1) * 12, ty: ty - 26, speed: 920, color: idx === 2 ? '#ffe475' : '#9eeeff', radius: 6 });
      }
    }

    this._spawnVfx(sk.vfxType, tx, ty, vfxColor, sk.aoeRadius, this.player.facing);
    this._spawnHitParticles(tx, ty - 24, vfxColor, idx === 2 ? 24 : 14);
    if (idx === 2) {
      this.screenFlash = 0.32;
      this._shake(0.28, 7.5);
    } else {
      this._shake(0.12, 3.2);
    }

    // 二轉 Lv.40+ 技能傷害與範圍強化
    const tierMul = this.player.tierIdx >= 2 ? 1.24 : 1.0;
    const hitRadius = sk.aoeRadius * (this.player.tierIdx >= 2 ? 1.15 : 1.0);
    let hits = 0;

    for (const enemy of this._getAliveEnemies()) {
      if (dist(tx, ty, enemy.x, enemy.y) <= hitRadius + (enemy.id === 'boss_angel_king' ? 68 : 26)) {
        this._dealDamageToEnemy(enemy, sk.dmgMult * tierMul, idx === 2 ? 0.14 : 0.06);
        hits += 1;
      }
    }
    if (hits === 0 && target) {
      this._dealDamageToEnemy(target, sk.dmgMult * tierMul, 0.06);
    }

    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  spaceAction() {
    this.audio?.unlock?.();
    if (this._tryManualPickup()) return;
    if (!this.towerState?.active && isInPlazaSafe(this.currentMapId, this.player.x)) {
      this._spawnFloatingText(this.player.x, this.player.y - 92, '安全區無法攻擊', '#ffe285', 0.96);
      return;
    }
    const target = this._findBestTarget(9999);
    if (!target) {
      this._spawnFloatingText(this.player.x, this.player.y - 92, '附近無可攻擊目標', '#c6d9f5', 0.95);
      return;
    }
    this.selectedTargetId = target.id;
    const effRange = this.player.range + (target.id === 'boss_angel_king' ? 72 : 26);
    if (dist(this.player.x, this.player.y, target.x, target.y) <= effRange) {
      this.pendingSkillIdx = null;
      this._basicAttack(target);
    } else {
      this.pendingSkillIdx = 'basic';
      this.pathQueue = [];
      this.pathOnArrive = null;
      this._spawnFloatingText(this.player.x, this.player.y - 94, '自動接近目標', '#9be8ff', 0.9);
    }
  }

  _tryManualPickup() {
    let picked = false;
    const radius = 92 + getPetBonuses(this.saveRef?.pet).pickupBonus;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      if (dist(this.player.x, this.player.y, this.drops[i].x, this.drops[i].y) <= radius) {
        this._collectDrop(this.drops[i]);
        this.drops.splice(i, 1);
        picked = true;
      }
    }
    return picked;
  }

  _getAliveEnemies() {
    const list = this.mobs.filter((m) => m.alive);
    if (this.boss && this.boss.alive) list.push(this.boss);
    return list;
  }

  _findBestTarget(maxDist = 600) {
    if (this.selectedTargetId) {
      const sel = this._getAliveEnemies().find((e) => e.id === this.selectedTargetId);
      if (sel) return sel;
    }
    let best = null;
    let bestD = maxDist;
    for (const e of this._getAliveEnemies()) {
      const d = dist(this.player.x, this.player.y, e.x, e.y);
      if (d < bestD) {
        best = e;
        bestD = d;
      }
    }
    return best;
  }

  _basicAttack(target) {
    if (this.player.attackCooldown > 0) return;
    const dx = target.x - this.player.x;
    const dy = target.y - this.player.y;
    const d = Math.hypot(dx, dy) || 1;
    this.player.facing = dx >= 0 ? 1 : -1;
    this.player.attackDirX = dx / d;
    this.player.attackDirY = dy / d;
    this.player.attackAnim = 0.22;
    this.player.attackCooldown = this.player.classId === 'gunner' ? 0.34 : 0.44;
    if (this.player.action === 'sit') this.player.action = 'idle';

    this.audio?.playAttack?.(this.player.classId);
    if (this.player.classId === 'mage') {
      this._spawnProjectile({ kind: 'star_missile', x: this.player.x + this.player.facing * 20, y: this.player.y - 44, tx: target.x, ty: target.y - 26, speed: 580, color: '#8ef0ff', radius: 9 });
      this._spawnVfx('magic_star', target.x, target.y - 24, '#c4f7ff', 48, this.player.facing);
    } else if (this.player.classId === 'gunner') {
      this._spawnProjectile({ kind: 'bullet', x: this.player.x + this.player.facing * 22, y: this.player.y - 42, tx: target.x, ty: target.y - 24, speed: 940, color: '#ffe594', radius: 5 });
      this._spawnVfx('slash_gold', target.x, target.y - 24, '#fff0b3', 38, this.player.facing);
    } else {
      this._spawnVfx(this.player.classId === 'knight' || this.player.classId === 'butler' ? 'slash_gold' : 'slash_cyan', target.x, target.y - 24, '#e6f9ff', 54, this.player.facing);
    }
    this._spawnHitParticles(target.x, target.y - 24, '#d9f7ff', 8);
    this._dealDamageToEnemy(target, 1.0, 0);
  }

  _dealDamageToEnemy(enemy, dmgMult, bonusCrit = 0) {
    const p = this.player;
    const perfectMul = p.perfectDodgeTimer > 0 ? 2.0 : 1.0;
    const oathMul = this.oathBuffTimer > 0 ? 1.25 : 1.0;
    const blessingMul = (this.saveRef?.blessingBuffUntil || 0) > Date.now() ? 1.15 : 1.0;
    const enemyDef = enemy.id === 'boss_angel_king' ? (MOBS.angel_king.def || 85) : (enemy.def || 0);
    const effAtk = Math.max(p.atk * 0.28, p.atk - enemyDef * 0.55);

    let suppressMul = 1.0;
    const lvDiff = (enemy.lv || 1) - p.lv;
    if (!enemy.isChest && lvDiff >= 5) {
      suppressMul = Math.max(0.15, 1 - (lvDiff - 4) * 0.11);
      if (this.suppressHintCd <= 0) {
        this.suppressHintCd = 2.6;
        this._spawnFloatingText(enemy.x, enemy.y - (enemy.id === 'boss_angel_king' ? 152 : 92), '等級壓制!', '#ff99a8', 1.12);
      }
    }

    const isCrit = p.perfectDodgeTimer > 0 || Math.random() < Math.min(0.95, p.crit + bonusCrit);
    const variance = 0.9 + Math.random() * 0.2;
    const raw = Math.max(4, Math.round(effAtk * dmgMult * variance * oathMul * blessingMul * suppressMul * (isCrit ? 1.85 : 1.0) * (perfectMul > 1 ? 1.25 : 1.0)));

    enemy.hurtFlash = 0.2;
    if (enemy.id !== 'boss_angel_king') {
      const dx = enemy.x - p.x;
      const dy = enemy.y - p.y;
      const d = Math.hypot(dx, dy) || 1;
      const kb = isCrit ? 16 : 9;
      enemy.knockX = (dx / d) * kb;
      enemy.knockY = (dy / d) * kb * 0.55;
    }
    if (enemy.isElite || enemy.id === 'boss_angel_king') {
      this.engagedEliteId = enemy.id;
    }

    this.audio?.playHit?.(isCrit);
    this._spawnFloatingText(
      enemy.x + (Math.random() - 0.5) * 28,
      enemy.y - (enemy.id === 'boss_angel_king' ? 128 : 68),
      isCrit ? `CRIT ${raw}!` : `${raw}`,
      isCrit ? '#ffd954' : suppressMul < 1 ? '#ffc2cc' : '#ffffff',
      isCrit ? 1.48 : 1.12,
    );

    if (isCrit) this._shake(0.14, 4.8);

    if (enemy.id === 'boss_angel_king') {
      this.bossShared.contributed = true;
      this.cb.onHitBoss?.(raw);
      enemy.hp = Math.max(0, enemy.hp - raw);
      this.bossShared.hp = Math.max(0, this.bossShared.hp - raw);

      // Boss 跌破 50% 血量：羽翼風暴預警＋小翼「噗扭！」全隊回血 30%＋10s 攻擊 +25%
      if (this.bossShared.hp > 0 && this.bossShared.hp <= this.bossShared.maxHp * 0.5 && !this.bossHalfTriggered) {
        this.bossHalfTriggered = true;
        this._spawnTelegraph({ kind: 'circle', x: enemy.x, y: enemy.y, radius: 195, duration: 1.5, dmg: 450, ownerId: enemy.id, attackerLv: MOBS.angel_king.lv });
        const healAmt = Math.round(p.maxHp * 0.3);
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        this.oathBuffTimer = 10;
        this.screenFlash = 0.36;
        this._shake(0.28, 6);
        this._spawnVfx('holy_burst', p.x, p.y, '#ffe97d', 135);
        this._spawnFloatingText(p.x, p.y - 122, `+${healAmt} HP 誓言庇護!`, '#ffe97d', 1.25);
        this.cb.onBossHalfHp?.();
      }

      if (this.bossShared.hp <= 0 && this.bossShared.alive) {
        this._handleBossDefeat();
      }
      return;
    }

    enemy.aggro = true;
    enemy.hp -= raw;
    if (enemy.hp <= 0) {
      this._handleMobDefeat(enemy);
    }
  }

  _handleMobDefeat(mob) {
    mob.alive = false;
    mob.hp = 0;
    mob.respawnTimer = mob.noRespawn ? 999999 : mob.isElite ? 18 : 7.5;
    if (this.selectedTargetId === mob.id) this.selectedTargetId = null;
    if (this.engagedEliteId === mob.id) this.engagedEliteId = null;

    const mDef = MOBS[mob.type] || MOBS.slime;
    const isAuto = this.autoBot;

    // 嚴格執行：手動擊殺 100% 經驗，內掛開啟時減半為 0.5x 經驗！
    const baseExp = mob.exp || mDef.exp;
    const gainedExp = isAuto ? Math.max(1, Math.floor(baseExp * 0.5)) : baseExp;
    this._grantExp(gainedExp, isAuto ? '掛機 0.5x' : '');

    // 掉寶率維持不變（不受 0.5x 影響）
    const goldMin = mDef.goldRange[0];
    const goldMax = mDef.goldRange[1];
    const goldAmt = Math.round(goldMin + Math.random() * (goldMax - goldMin));
    this._spawnDrop(mob.x, mob.y, 'gold', goldAmt, `${goldAmt} 金`, '#ffd966');

    const dropBonus = getPetBonuses(this.saveRef?.pet).dropBonus;

    if (mob.isChest) {
      // 彩虹寶箱波利：必掉防爆守護卷 ×1 ＋ 稀有紫／金裝備
      this._spawnDrop(mob.x + 24, mob.y, 'scroll', 1, '防爆守護卷', '#d9a6ff', true, 'epic');
      const rar = Math.random() < 0.35 ? 'legend' : 'epic';
      this._spawnDrop(
        mob.x - 24,
        mob.y,
        'gear',
        { lv: this.player.lv, rarity: rar },
        rar === 'legend' ? '傳說裝備' : '史詩裝備',
        rar === 'legend' ? '#ffd966' : '#d59cff',
        true,
        rar,
      );
      this.cb.onBroadcastLocal?.(`恭喜 ${this.player.name} 捕獲【彩虹寶箱波利】，獲得防爆卷與神裝！`);
      this.cb.onChestGone?.(true);
    } else if (!mob.noRespawn) {
      // 祝福強化石掉落
      if (Math.random() < (mob.isElite ? 0.52 : 0.16) + dropBonus * 0.35) {
        this._spawnDrop(mob.x + 18, mob.y, 'stone', 1, '祝福強化石', '#78dcff', mob.isElite, mob.isElite ? 'rare' : '');
      }
      // 紅藥水掉落收緊（維持消耗與補充價值）
      if (Math.random() < (mob.isElite ? 0.16 : 0.07)) {
        this._spawnDrop(mob.x - 18, mob.y, 'redPot', 1, '生命紅水', '#ff7b9c');
      }
      // 普通小怪唔會濫掉防爆卷；只有 Lv.45+ 精英怪極低機率掉落防爆卷／聖印
      if (mob.isElite && mob.lv >= 45) {
        if (Math.random() < 0.06) {
          this._spawnDrop(mob.x + 28, mob.y - 10, 'scroll', 1, '防爆守護卷', '#d9a6ff', true, 'epic');
        }
        if (Math.random() < 0.005) {
          this._spawnDrop(mob.x - 28, mob.y - 10, 'seal', 1, '天使聖印', '#ffe46e', true, 'legend');
        }
      }
      // 裝備掉落（集中史詩／傳說於精英、寶箱波利與試煉塔）
      const gearChance = (mob.isElite ? 0.42 : 0.08) + dropBonus * (mob.isElite ? 0.35 : 0.25);
      if (Math.random() < gearChance) {
        let rarity = 'common';
        const r = Math.random();
        if (mob.isElite) {
          if (mob.lv >= 40 && r < 0.14) rarity = 'legend';
          else if (mob.lv >= 20 && r < 0.38) rarity = 'epic';
          else rarity = 'rare';
        } else {
          if (mob.lv >= 30 && r < 0.008) rarity = 'epic';
          else if (r < 0.10) rarity = 'rare';
          else rarity = 'common';
        }
        const gearLbl = rarity === 'legend' ? '傳說裝備' : rarity === 'epic' ? '史詩裝備' : rarity === 'rare' ? '稀有裝備' : '普通裝備';
        const gearCol = rarity === 'legend' ? '#ffd966' : rarity === 'epic' ? '#d59cff' : rarity === 'rare' ? '#6dd2ff' : '#dce6f5';
        this._spawnDrop(mob.x, mob.y + 12, 'gear', { lv: mob.lv, rarity }, gearLbl, gearCol, rarity !== 'common', rarity);
      }
    }

    this.cb.onMobKilled?.(mob.type, isAuto, mob.isElite, Boolean(mob.isChest));

    // 內掛零發呆：撃敗目標後即時切換下一隻最近怪物
    if (this.autoBot) {
      if (!isInPlazaSafe(this.currentMapId, this.player.x)) {
        this.pathQueue = [];
        this.pathOnArrive = null;
      }
      const nextTarget = this._findBestTarget(9999);
      if (nextTarget) this.selectedTargetId = nextTarget.id;
    }

    // 試煉塔清怪判定
    if (this.towerState?.active && !this.towerState.resolved) {
      if (this.mobs.every((m) => !m.alive)) {
        this.towerState.resolved = true;
        const clearedDef = this.towerState.def;
        this.audio?.playQuestComplete?.();
        setTimeout(() => {
          this.cb.onTowerClear?.(clearedDef);
        }, 650);
      }
    }
  }

  _handleBossDefeat() {
    this.bossShared.alive = false;
    this.bossShared.hp = 0;
    this.bossShared.respawnAt = Date.now() + (MOBS.angel_king.respawnSeconds || 60) * 1000;
    if (this.boss) {
      this.boss.alive = false;
      this.boss.hp = 0;
    }
    this.telegraphs = [];
    this.slowMoTimer = 0.7;
    this.audio?.playBossDefeat?.();
    this._shake(0.55, 10);
    this.screenFlash = 0.52;
    const bx = this.boss ? this.boss.x : 1024;
    const by = this.boss ? this.boss.y : 535;
    this._spawnVfx('holy_burst', bx, by, '#ffe875', 220);
    this._spawnHitParticles(bx, by - 60, '#ffe875', 32);

    if (this.bossShared.contributed) {
      this.bossShared.contributed = false;
      const isAuto = this.autoBot;
      const bossExp = isAuto ? Math.floor(MOBS.angel_king.exp * 0.5) : MOBS.angel_king.exp;
      this._grantExp(bossExp, isAuto ? '掛機 0.5x' : '世界王');
      this._spawnDrop(bx - 36, by + 20, 'scroll', 1, '防爆守護卷', '#d9a6ff', true, 'epic');
      this._spawnDrop(bx + 36, by + 20, 'stone', 3, '強化石×3', '#78dcff', true, 'rare');
      this._spawnDrop(bx, by + 35, 'gear', { lv: 60, rarity: 'legend' }, '傳說裝備', '#ffd966', true, 'legend');
      setTimeout(() => {
        this.cb.onBossDefeated?.();
      }, 650);
    }
  }

  _grantExp(amount, tag = '') {
    if (!this.saveRef || amount <= 0) return;
    if (this.player.lv >= MAX_LEVEL) {
      this._spawnFloatingText(this.player.x, this.player.y - 102, '已滿級 Lv.60', '#ffe477', 0.95);
      return;
    }
    this.player.exp += amount;
    this.saveRef.exp = this.player.exp;
    this._spawnFloatingText(
      this.player.x + (Math.random() - 0.5) * 18,
      this.player.y - 104,
      tag ? `+${amount} EXP (${tag})` : `+${amount} EXP`,
      tag.includes('0.5x') ? '#ffd280' : '#a8f0ff',
      tag.includes('0.5x') ? 0.92 : 1.0,
    );

    let leveled = false;
    while (this.player.lv < MAX_LEVEL && this.player.exp >= this.player.expMax) {
      this.player.exp -= this.player.expMax;
      this.player.lv += 1;
      this.saveRef.lv = this.player.lv;
      this.saveRef.exp = this.player.exp;
      this.player.expMax = calcExpNeeded(this.player.lv);
      leveled = true;
      this.recomputeStats(true);
      this.player.levelUpTimer = 2.0;
      this.audio?.playLevelUp?.();
      this._spawnFloatingText(this.player.x, this.player.y - 128, `LEVEL UP! Lv.${this.player.lv}`, '#ffe866', 1.45);
      this._spawnVfx('levelup_pillar', this.player.x, this.player.y, '#ffe169', 95);
      this.cb.onLevelUp?.(this.player.lv);
    }
    if (leveled) {
      this.cb.onSaveNeeded?.();
    }
  }

  grantQuestExp(amount, label = '支線獎勵') {
    if (!this.saveRef || amount <= 0) return;
    this.audio?.playSideQuestComplete?.();
    if (this.player.lv >= MAX_LEVEL) {
      this._spawnFloatingText(this.player.x, this.player.y - 116, `${label}・已滿級`, '#ffe866', 1.15);
      return;
    }
    this.player.exp += amount;
    this.saveRef.exp = this.player.exp;
    this._spawnFloatingText(
      this.player.x,
      this.player.y - 122,
      `EXP +${amount}`,
      '#ffe866',
      1.42,
    );
    let leveled = false;
    while (this.player.lv < MAX_LEVEL && this.player.exp >= this.player.expMax) {
      this.player.exp -= this.player.expMax;
      this.player.lv += 1;
      this.saveRef.lv = this.player.lv;
      this.saveRef.exp = this.player.exp;
      this.player.expMax = calcExpNeeded(this.player.lv);
      leveled = true;
      this.recomputeStats(true);
      this.player.levelUpTimer = 2.0;
      this.audio?.playLevelUp?.();
      this._spawnFloatingText(this.player.x, this.player.y - 142, `LEVEL UP! Lv.${this.player.lv}`, '#ffe866', 1.48);
      this._spawnVfx('levelup_pillar', this.player.x, this.player.y, '#ffe169', 95);
      this.cb.onLevelUp?.(this.player.lv);
    }
    this.cb.onSaveNeeded?.();
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  _spawnDrop(x, y, kind, value, label, color, isRare = false, rarity = '') {
    const pos = this.constrainPosition(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 22);
    this.drops.push({
      id: this.nextDropId++,
      kind,
      value,
      label,
      color,
      isRare,
      rarity,
      pickupDelay: (kind === 'gear' || isRare) ? 0.85 : 0.35,
      x: pos.x,
      y: pos.y,
      age: 0,
      life: 32,
      bobPhase: Math.random() * Math.PI * 2,
    });
    if (rarity === 'rare' || rarity === 'epic' || rarity === 'legend') {
      this.audio?.playRareDropBeam?.(rarity);
    } else {
      this.audio?.playDrop?.(isRare);
    }
  }

  _collectDrop(d) {
    this.audio?.playPickup?.();
    if (d.kind === 'gold') {
      this.saveRef.gold = (this.saveRef.gold || 0) + d.value;
      this._spawnFloatingText(d.x, d.y - 24, `+${d.value} 金幣`, '#ffd966', 0.92);
    } else if (d.kind === 'stone') {
      this.saveRef.stones = (this.saveRef.stones || 0) + d.value;
      this._spawnFloatingText(d.x, d.y - 28, `獲得 ${d.label}`, '#78dcff', 1.0);
    } else if (d.kind === 'scroll') {
      this.saveRef.scrolls = (this.saveRef.scrolls || 0) + d.value;
      this._spawnFloatingText(d.x, d.y - 30, `獲得 ${d.label}!`, '#e3b0ff', 1.08);
    } else if (d.kind === 'seal') {
      this.saveRef.angelSeals = (this.saveRef.angelSeals || 0) + d.value;
      this._spawnFloatingText(d.x, d.y - 34, `獲得 天使聖印!`, '#ffe966', 1.25);
      this.cb.onSealGained?.(this.saveRef.angelSeals);
    } else if (d.kind === 'redPot') {
      this.saveRef.redPotions = (this.saveRef.redPotions || 0) + d.value;
      this._spawnFloatingText(d.x, d.y - 24, `+${d.value} 紅水`, '#ff8fa8', 0.9);
    } else if (d.kind === 'gear') {
      this.cb.onGearDropped?.(d.value);
    }
    this.cb.onSaveNeeded?.();
  }

  _spawnFloatingText(x, y, text, color = '#fff', scale = 1.0) {
    this.floatingTexts.push({ x, y, text, color, scale, age: 0, life: 1.05, vy: -46 });
  }

  _spawnVfx(type, x, y, color = '#8beeff', radius = 90, dir = 1) {
    const life = type === 'levelup_pillar' ? 1.0
      : type === 'meteor' || type === 'vortex' ? 0.72
        : type === 'frost_ring' ? 0.68
          : type === 'holy_burst' || type === 'star_cross' ? 0.54
            : 0.44;
    this.vfxList.push({ type, x, y, color, radius, dir, age: 0, life });
  }

  _spawnProjectile({ kind, x, y, tx, ty, speed = 640, color = '#9cf4ff', radius = 9 }) {
    const dx = tx - x;
    const dy = ty - y;
    const d = Math.hypot(dx, dy) || 1;
    const life = Math.max(0.08, Math.min(0.6, d / speed));
    this.projectiles.push({
      kind,
      x,
      y,
      vx: (dx / d) * speed,
      vy: (dy / d) * speed,
      color,
      radius,
      age: 0,
      life,
      trail: [],
    });
  }

  _spawnHitParticles(x, y, color = '#ffffff', count = 10) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 75 + Math.random() * 170;
      this.hitParticles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        color: i % 3 === 0 ? '#ffffff' : color,
        size: 2.5 + Math.random() * 3.8,
        age: 0,
        life: 0.28 + Math.random() * 0.24,
      });
    }
  }

  _shake(dur, mag) {
    this.shakeTime = Math.max(this.shakeTime, dur);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  _spawnChestPoring() {
    if (this.towerState?.active) return;
    if (this.mobs.some((m) => m.isChest && m.alive)) return;
    const def = MAPS[this.currentMapId];
    const xBase = def.safeLeftX ? 1560 + Math.random() * 340 : 420 + Math.random() * 1160;
    const yBase = 360 + Math.random() * 480;
    let pos = this.constrainPosition(xBase, yBase);
    if (this.currentMapId === 'angel_city') {
      const band = getBrookBand(pos.x);
      if (band && Math.abs(pos.y - band.center) < band.halfW + 20) {
        pos = this.constrainPosition(pos.x, 850);
      }
    }
    this.mobs.push({
      id: `chest_${this.nextMobUid++}`,
      type: 'chest_poring',
      name: MOBS.chest_poring.name,
      lv: Math.max(1, this.player.lv),
      x: pos.x,
      y: pos.y,
      homeX: pos.x,
      homeY: pos.y,
      patrolX: pos.x,
      patrolY: pos.y,
      patrolTimer: 1.0,
      hp: Math.max(220, this.player.atk * 5),
      maxHp: Math.max(220, this.player.atk * 5),
      atk: 0,
      def: 0,
      exp: 420,
      alive: true,
      respawnTimer: 999999,
      facing: 1,
      hopPhase: 0,
      hurtFlash: 0,
      knockX: 0,
      knockY: 0,
      aggro: false,
      atkTimer: 99,
      lifeLeft: 25,
      isElite: true,
      isChest: true,
      noRespawn: true,
    });
    this.cb.onChestSpawn?.();
    this.cb.onSystemMsg?.('彩虹寶箱波利出現！限時 25 秒捕獲必掉防爆卷！');
  }

  applyBossUpdate(state) {
    if (!state) return;
    const wasDead = !this.bossShared.alive;
    this.bossShared.alive = Boolean(state.alive);
    this.bossShared.hp = Math.max(0, state.hp ?? MOBS.angel_king.maxHp);
    this.bossShared.maxHp = state.maxHp || MOBS.angel_king.maxHp;
    this.bossShared.respawnAt = state.respawnAt || 0;
    if (wasDead && this.bossShared.alive) {
      this.bossHalfTriggered = false;
      this.bossIntroShown = false;
    }
    if (this.boss) {
      this.boss.alive = this.bossShared.alive;
      this.boss.hp = this.bossShared.hp;
      this.boss.maxHp = this.bossShared.maxHp;
    }
  }

  applyRemotePlayers(playersObj) {
    const myId = this.player.id;
    const seen = new Set();
    for (const [id, st] of Object.entries(playersObj || {})) {
      if (id === myId || !st) continue;
      seen.add(id);
      const ex = this.remotePlayers.get(id);
      if (ex) {
        ex.targetX = st.x ?? ex.targetX;
        ex.targetY = st.y ?? ex.targetY;
        ex.facing = st.facing ?? ex.facing;
        ex.action = st.action || 'idle';
        ex.lv = st.lv || ex.lv;
        ex.enhance = st.enhance ?? ex.enhance;
        ex.awakened = Boolean(st.awakened);
        ex.mapId = st.mapId || 'angel_city';
        ex.chatText = st.chatText || '';
        ex.emoteIcon = st.emoteIcon || '';
        ex.classId = st.classId || ex.classId;
        ex.name = st.name || ex.name;
      } else {
        this.remotePlayers.set(id, {
          ...st,
          mapId: st.mapId || 'angel_city',
          targetX: st.x ?? PLAYER_SPAWN.x,
          targetY: st.y ?? PLAYER_SPAWN.y,
          walkPhase: 0,
        });
      }
    }
    for (const id of Array.from(this.remotePlayers.keys())) {
      if (!seen.has(id)) this.remotePlayers.delete(id);
    }
  }

  removeRemotePlayer(id) {
    this.remotePlayers.delete(id);
  }

  showPlayerChat(text) {
    this.player.chatText = text;
    this.player.chatTimer = 4.6;
  }

  showPlayerEmote(icon) {
    this.player.emoteIcon = icon;
    this.player.emoteTimer = 3.2;
    this.audio?.playEmote?.();
  }

  // ----- 主迴圈 Update -----
  update(rawDt) {
    let dt = rawDt;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
      dt = rawDt * 0.28;
    }
    this.time += dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - rawDt);
    if (this.screenFlash > 0) this.screenFlash = Math.max(0, this.screenFlash - rawDt * 1.4);
    if (this.mapBannerTimer > 0) this.mapBannerTimer = Math.max(0, this.mapBannerTimer - rawDt);
    if (this.portalCooldown > 0) this.portalCooldown = Math.max(0, this.portalCooldown - dt);
    if (this.oathBuffTimer > 0) this.oathBuffTimer = Math.max(0, this.oathBuffTimer - dt);
    if (this.suppressHintCd > 0) this.suppressHintCd = Math.max(0, this.suppressHintCd - dt);
    if (this.portalBurst) {
      this.portalBurst.age += dt;
      if (this.portalBurst.age >= this.portalBurst.life) this.portalBurst = null;
    }

    // 淡入淡出轉場
    if (this.transitionPhase === 'out') {
      this.transitionAlpha = Math.min(1, this.transitionAlpha + rawDt * 4.2);
      if (this.transitionAlpha >= 1 && this.pendingSwitch) {
        const sw = this.pendingSwitch;
        this.pendingSwitch = null;
        this._commitMapSwitch(sw);
        this.transitionPhase = 'in';
      }
    } else if (this.transitionPhase === 'in') {
      this.transitionAlpha = Math.max(0, this.transitionAlpha - rawDt * 3.4);
      if (this.transitionAlpha <= 0) this.transitionPhase = 'none';
    }

    if (!this.inGame) return;

    this._updateAmbient(dt);
    if (this.currentMapId === 'angel_city') this._updateNpcBubbles(dt);

    const p = this.player;
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.attackAnim = Math.max(0, p.attackAnim - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    p.levelUpTimer = Math.max(0, p.levelUpTimer - dt);
    p.perfectDodgeTimer = Math.max(0, p.perfectDodgeTimer - dt);
    p.chatTimer = Math.max(0, p.chatTimer - dt);
    p.emoteTimer = Math.max(0, p.emoteTimer - dt);
    for (let i = 0; i < p.skillCooldowns.length; i++) {
      p.skillCooldowns[i] = Math.max(0, p.skillCooldowns[i] - dt);
    }

    // 試煉塔倒數
    if (this.towerState?.active && !this.towerState.resolved) {
      this.towerState.timer -= dt;
      if (this.towerState.timer <= 0) {
        this.towerState.resolved = true;
        const fDef = this.towerState.def;
        this.cb.onTowerFail?.(fDef);
        this.exitTower();
      }
    }

    // 安全區每秒回血 8% HP / 10% MP；坐下額外加速
    if (!this.towerState?.active && isInPlazaSafe(this.currentMapId, p.x)) {
      this.safeRegenAccum += dt;
      if (this.safeRegenAccum >= 1.0) {
        this.safeRegenAccum -= 1.0;
        if (p.hp < p.maxHp) {
          const h = Math.round(p.maxHp * 0.08);
          p.hp = Math.min(p.maxHp, p.hp + h);
          this._spawnFloatingText(p.x, p.y - 84, `+${h}`, '#5aff9c', 0.85);
        }
        if (p.mp < p.maxMp) {
          p.mp = Math.min(p.maxMp, p.mp + Math.round(p.maxMp * 0.1));
        }
      }
    } else {
      // 戰鬥區自然緩慢回魔
      p.mp = Math.min(p.maxMp, p.mp + (p.action === 'sit' ? p.maxMp * 0.12 : 4.2) * dt);
      if (p.action === 'sit') p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.06 * dt);
    }

    if (!this.dialogueActive) {
      this._updatePlayerMovementAndCombat(dt);
      this._updateMobs(dt);
      this._updateBoss(dt);
      this._updateTelegraphs(dt);
    }
    this._updatePet(dt);
    this._updateDrops(dt);
    this._updateRemotePlayers(dt);
    this._updateEffects(dt);

    // 彩虹寶箱波利每 60s 刷新
    if (!this.towerState?.active) {
      this.chestTimer -= dt;
      if (this.chestTimer <= 0) {
        this.chestTimer = 60;
        this._spawnChestPoring();
      }
    }

    // 檢查傳送陣踩入觸發
    if (!this.towerState?.active && this.portalCooldown <= 0 && this.transitionPhase === 'none') {
      const mapDef = MAPS[this.currentMapId];
      for (const portal of mapDef.portals || []) {
        if (dist(p.x, p.y, portal.x, portal.y) < 58) {
          this.audio?.playClick?.();
          this.switchMap(portal.targetMap, portal.targetPos);
          break;
        }
      }
    }

    // 平滑跟隨鏡頭
    const halfViewW = (this.viewW / 2) / this.cameraZoom;
    const halfViewH = (this.viewH / 2) / this.cameraZoom;
    const targetCamX = WORLD_W <= halfViewW * 2 ? WORLD_W / 2 : clamp(p.x, halfViewW, WORLD_W - halfViewW);
    const targetCamY = WORLD_H <= halfViewH * 2 ? WORLD_H / 2 : clamp(p.y, halfViewH, WORLD_H - halfViewH);
    this.camera.x += (targetCamX - this.camera.x) * Math.min(1, rawDt * 7.5);
    this.camera.y += (targetCamY - this.camera.y) * Math.min(1, rawDt * 7.5);

    this.netSyncAccum += rawDt;
    if (this.netSyncAccum >= 0.14) {
      this.netSyncAccum = 0;
      this.cb.onStateSync?.(this.getNetworkState(), false);
    }

    this.hudSyncAccum += rawDt;
    if (this.hudSyncAccum >= 0.12) {
      this.hudSyncAccum = 0;
      this.cb.onHudUpdate?.(this.getHudSnapshot());
    }
  }

  _updatePlayerMovementAndCombat(dt) {
    const p = this.player;
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) moveY -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) moveY += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) moveX -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) moveX += 1;

    if (moveX !== 0 || moveY !== 0) {
      const len = Math.hypot(moveX, moveY);
      moveX /= len;
      moveY /= len;
      this.pathQueue = [];
      this.pathOnArrive = null;
      this.selectedTargetId = null;
      this.pendingSkillIdx = null;
      if (p.action === 'sit') p.action = 'idle';
      const next = this.constrainPosition(p.x + moveX * p.speed * dt, p.y + moveY * p.speed * dt, p.x, p.y);
      p.x = next.x;
      p.y = next.y;
      p.targetX = p.x;
      p.targetY = p.y;
      p.facing = moveX < 0 ? -1 : moveX > 0 ? 1 : p.facing;
      p.action = 'walk';
      p.walkPhase += dt * 13.5;
      return;
    }

    // 內掛自動尋怪、放技、撿寶、HP < 50% 自動飲紅水
    if (this.autoBot) {
      if (p.hp < p.maxHp * 0.5) {
        this.useRedPotion(true);
      }

      // 優先拾取附近已完成光柱演出的掉落物
      const petR = 110 + getPetBonuses(this.saveRef?.pet).pickupBonus;
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const dItem = this.drops[i];
        if (dItem.age >= (dItem.pickupDelay ?? 0.35) && dist(p.x, p.y, dItem.x, dItem.y) <= petR) {
          this._collectDrop(dItem);
          this.drops.splice(i, 1);
        }
      }

      // 若身處天使城安全區，自動走出城去草原（經東南石階直往南側史萊姆）
      if (isInPlazaSafe(this.currentMapId, p.x) && this.pathQueue.length === 0) {
        this.pathQueue = this._buildWaypoints(p.x, p.y, 1505, 815);
      }

      if (this.pathQueue.length === 0) {
        const nearest = this._findBestTarget(9999);
        if (nearest) {
          this.selectedTargetId = nearest.id;
          const d = dist(p.x, p.y, nearest.x, nearest.y);
          const effectiveRange = p.range + (nearest.id === 'boss_angel_king' ? 68 : 22);
          if (d <= effectiveRange) {
            p.facing = nearest.x >= p.x ? 1 : -1;
            const cls = CLASSES[p.classId];
            let usedSkill = false;
            for (const sIdx of [2, 1, 0]) {
              if (p.lv >= cls.skills[sIdx].unlockLv && p.skillCooldowns[sIdx] <= 0 && p.mp >= cls.skills[sIdx].mpCost) {
                usedSkill = this.useSkill(sIdx, true);
                if (usedSkill) break;
              }
            }
            if (!usedSkill) this._basicAttack(nearest);
            p.action = p.attackAnim > 0 ? 'attack' : 'idle';
            return;
          }
          // 若在天使城草原隔咗條小溪，先繞石橋
          if (this.currentMapId === 'angel_city' && Math.abs(p.y - nearest.y) > 90 && (p.y < brookCenterY(p.x)) !== (nearest.y < brookCenterY(nearest.x))) {
            this.pathQueue = this._buildWaypoints(p.x, p.y, nearest.x, nearest.y);
          } else {
            const ang = Math.atan2(nearest.y - p.y, nearest.x - p.x);
            const next = this.constrainPosition(p.x + Math.cos(ang) * p.speed * dt, p.y + Math.sin(ang) * p.speed * dt, p.x, p.y);
            p.x = next.x;
            p.y = next.y;
            p.targetX = nearest.x;
            p.targetY = nearest.y;
            p.facing = Math.cos(ang) >= 0 ? 1 : -1;
            p.action = 'walk';
            p.walkPhase += dt * 13.5;
            return;
          }
        }
      }
    }

    // 跟隨手動鎖定目標攻擊或自動施放排隊技能
    if (this.selectedTargetId && this.pathQueue.length === 0) {
      const target = this._getAliveEnemies().find((e) => e.id === this.selectedTargetId);
      if (target) {
        const d = dist(p.x, p.y, target.x, target.y);
        const cls = CLASSES[p.classId] || CLASSES.maid;
        let effRange = p.range + (target.id === 'boss_angel_king' ? 72 : 24);
        if (typeof this.pendingSkillIdx === 'number' && cls.skills[this.pendingSkillIdx]) {
          effRange = Math.max(p.range, cls.skills[this.pendingSkillIdx].aoeRadius) + (target.id === 'boss_angel_king' ? 75 : 35);
        }
        if (d <= effRange) {
          if (typeof this.pendingSkillIdx === 'number') {
            const sIdx = this.pendingSkillIdx;
            this.pendingSkillIdx = null;
            this.useSkill(sIdx, true);
          } else {
            this.pendingSkillIdx = null;
            this._basicAttack(target);
          }
          p.action = p.attackAnim > 0 ? 'attack' : 'idle';
          return;
        }
        // 天使城過小溪自動尋橋
        if (this.currentMapId === 'angel_city' && Math.abs(p.y - target.y) > 90 && (p.y < brookCenterY(p.x)) !== (target.y < brookCenterY(target.x))) {
          this.pathQueue = this._buildWaypoints(p.x, p.y, target.x, target.y);
        } else {
          const ang = Math.atan2(target.y - p.y, target.x - p.x);
          const next = this.constrainPosition(p.x + Math.cos(ang) * p.speed * dt, p.y + Math.sin(ang) * p.speed * dt, p.x, p.y);
          p.x = next.x;
          p.y = next.y;
          p.facing = Math.cos(ang) >= 0 ? 1 : -1;
          p.action = 'walk';
          p.walkPhase += dt * 13.5;
          return;
        }
      } else {
        this.selectedTargetId = null;
        this.pendingSkillIdx = null;
      }
    }

    // 航點佇列移動
    if (this.pathQueue.length > 0) {
      const wp = this.pathQueue[0];
      const dx = wp.x - p.x;
      const dy = wp.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 16) {
        this.pathQueue.shift();
        if (this.pathQueue.length === 0 && this.pathOnArrive) {
          const fn = this.pathOnArrive;
          this.pathOnArrive = null;
          fn();
        }
      } else {
        const step = Math.min(d, p.speed * dt);
        const next = this.constrainPosition(p.x + (dx / d) * step, p.y + (dy / d) * step, p.x, p.y);
        p.x = next.x;
        p.y = next.y;
        p.targetX = wp.x;
        p.targetY = wp.y;
        p.facing = dx >= 0 ? 1 : -1;
        p.action = 'walk';
        p.walkPhase += dt * 13.5;
        return;
      }
    }

    if (p.action === 'walk') p.action = 'idle';
  }

  _updatePet(dt) {
    const p = this.player;
    if (!p.pet?.unlocked) return;
    const goalX = p.x - p.facing * 48;
    const goalY = p.y - 6;
    p.petX += (goalX - p.petX) * Math.min(1, dt * 6.5);
    p.petY += (goalY - p.petY) * Math.min(1, dt * 6.5);
  }

  _updateMobs(dt) {
    const p = this.player;
    for (let i = this.mobs.length - 1; i >= 0; i--) {
      const m = this.mobs[i];
      if (!m.alive) {
        if (!m.noRespawn) {
          m.respawnTimer -= dt;
          if (m.respawnTimer <= 0) {
            m.alive = true;
            m.hp = m.maxHp;
            m.x = m.homeX;
            m.y = m.homeY;
            m.knockX = 0;
            m.knockY = 0;
            m.aggro = false;
            this._spawnVfx('heal_ring', m.x, m.y, '#9be8ff', 40);
          }
        }
        continue;
      }

      m.hurtFlash = Math.max(0, m.hurtFlash - dt);
      if (m.knockX || m.knockY) {
        const decay = Math.pow(0.06, dt);
        m.knockX *= decay;
        m.knockY *= decay;
        if (Math.abs(m.knockX) < 0.4) m.knockX = 0;
        if (Math.abs(m.knockY) < 0.4) m.knockY = 0;
      }
      m.hopPhase += dt * (m.isChest ? 12 : 4.2);

      // 彩虹寶箱波利限時逃走
      if (m.isChest) {
        m.lifeLeft -= dt;
        if (m.lifeLeft <= 0) {
          this._spawnFloatingText(m.x, m.y - 45, '寶箱波利逃走了…', '#ffe0a8', 0.9);
          if (this.selectedTargetId === m.id) this.selectedTargetId = null;
          if (this.engagedEliteId === m.id) this.engagedEliteId = null;
          this.mobs.splice(i, 1);
          this.cb.onChestGone?.(false);
          if (this.autoBot) {
            const nextT = this._findBestTarget(9999);
            if (nextT) this.selectedTargetId = nextT.id;
          }
          continue;
        }
        const dToP = dist(p.x, p.y, m.x, m.y);
        if (dToP < 360) {
          const ang = Math.atan2(m.y - p.y, m.x - p.x);
          const next = this.constrainPosition(m.x + Math.cos(ang) * 120 * dt, m.y + Math.sin(ang) * 120 * dt, m.x, m.y);
          m.x = next.x;
          m.y = next.y;
          m.facing = Math.cos(ang) >= 0 ? 1 : -1;
        }
        continue;
      }

      const dToP = dist(p.x, p.y, m.x, m.y);
      const canAggro = !isInPlazaSafe(this.currentMapId, p.x);

      if (canAggro && (m.aggro || dToP < (m.isElite ? 260 : 185))) {
        m.aggro = true;
        if (dToP > 540 && !m.noRespawn) {
          m.aggro = false;
        } else {
          // 預警撲擊／水圈攻擊
          const mDef = MOBS[m.type];
          if (mDef?.telegraph && mDef.telegraph !== 'none' && dToP < 210) {
            m.telegraphCd -= dt;
            if (m.telegraphCd <= 0) {
              m.telegraphCd = m.isElite ? 5.2 : 6.8;
              this._spawnTelegraph({
                kind: mDef.telegraph === 'water_ring' ? 'water_ring' : 'circle',
                x: p.x,
                y: p.y,
                radius: m.isElite ? 92 : 70,
                duration: 1.05,
                dmg: Math.round((m.atk || 25) * 1.85),
                ownerId: m.id,
                attackerLv: m.lv,
              });
            }
          }

          if (dToP <= 66) {
            m.atkTimer -= dt;
            if (m.atkTimer <= 0) {
              m.atkTimer = 1.45;
              this._damagePlayer(m.atk || 15, m.lv);
            }
          } else {
            let aimX = p.x;
            let aimY = p.y;
            if (
              this.currentMapId === 'angel_city'
              && m.x >= 1455
              && p.x >= 1455
              && (m.y < brookCenterY(m.x)) !== (p.y < brookCenterY(p.x))
            ) {
              aimX = BRIDGE_CENTER.x;
              aimY = BRIDGE_CENTER.y;
            }
            const ang = Math.atan2(aimY - m.y, aimX - m.x);
            const spd = (mDef?.speed || 58) * (m.isElite ? 1.15 : 1.0);
            const next = this.constrainPosition(m.x + Math.cos(ang) * spd * dt, m.y + Math.sin(ang) * spd * dt, m.x, m.y);
            m.x = next.x;
            m.y = next.y;
            m.facing = Math.cos(ang) >= 0 ? 1 : -1;
          }
          continue;
        }
      }

      // 輕鬆巡邏
      m.patrolTimer -= dt;
      if (m.patrolTimer <= 0) {
        m.patrolTimer = 2.4 + Math.random() * 2.5;
        const pos = this.constrainPosition(m.homeX + (Math.random() - 0.5) * 130, m.homeY + (Math.random() - 0.5) * 90, m.homeX, m.homeY);
        m.patrolX = pos.x;
        m.patrolY = pos.y;
      }
      const pd = dist(m.x, m.y, m.patrolX, m.patrolY);
      if (pd > 12) {
        const ang = Math.atan2(m.patrolY - m.y, m.patrolX - m.x);
        const next = this.constrainPosition(m.x + Math.cos(ang) * 32 * dt, m.y + Math.sin(ang) * 32 * dt, m.x, m.y);
        m.x = next.x;
        m.y = next.y;
        m.facing = Math.cos(ang) >= 0 ? 1 : -1;
      }
    }

    // Soft Separation：防止怪物重疊於玩家或彼此身上導致頭頂名牌炒埋一碟
    const alive = this.mobs.filter((m) => m.alive && !m.isChest);
    for (let i = 0; i < alive.length; i++) {
      const a = alive[i];
      // 怪與玩家排斥（minDist = 54）
      const pdx = a.x - p.x;
      const pdy = a.y - p.y;
      const pd = Math.hypot(pdx, pdy);
      if (pd > 0.01 && pd < 54) {
        const push = (54 - pd) * Math.min(1, dt * 8);
        const pos = this.constrainPosition(a.x + (pdx / pd) * push, a.y + (pdy / pd) * push, a.x, a.y);
        a.x = pos.x;
        a.y = pos.y;
      }
      // 怪與怪排斥（minDist = 46）
      for (let j = i + 1; j < alive.length; j++) {
        const b = alive[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d > 0.01 && d < 46) {
          const push = (46 - d) * 0.5 * Math.min(1, dt * 8);
          const nx = (dx / d) * push;
          const ny = (dy / d) * push;
          const pa = this.constrainPosition(a.x - nx, a.y - ny, a.x, a.y);
          const pb = this.constrainPosition(b.x + nx, b.y + ny, b.x, b.y);
          a.x = pa.x;
          a.y = pa.y;
          b.x = pb.x;
          b.y = pb.y;
        }
      }
    }
  }

  _updateBoss(dt) {
    if (!this.boss) return;
    const b = this.boss;
    const now = Date.now();
    if (!this.bossShared.alive) {
      if (this.bossShared.respawnAt > 0 && now >= this.bossShared.respawnAt) {
        this.cb.onBossRespawnReady?.();
      }
      return;
    }

    b.hurtFlash = Math.max(0, b.hurtFlash - dt);
    b.hopPhase += dt * 3.1;
    const p = this.player;
    const dToP = dist(p.x, p.y, b.x, b.y);
    b.facing = p.x >= b.x ? 1 : -1;

    if (dToP < 560) {
      if (this.currentMapId === 'sky_altar' && !this.bossIntroShown) {
        this.bossIntroShown = true;
        this._shake(0.35, 6);
        this.cb.onBossApproach?.();
      }
      // Lv.60 真．黃金熾天使波利王 三大紅圈預警大招
      b.specialCd -= dt;
      if (b.specialCd <= 0) {
        b.specialCd = 5.4;
        const move = b.specialIdx % 3;
        b.specialIdx += 1;
        if (move === 0) {
          // 聖光隕石雨
          this._spawnFloatingText(b.x, b.y - 165, '✦ 聖光隕石雨！快走位！', '#ff8282', 1.25);
          for (let i = 0; i < 5; i++) {
            const tx = i === 0 ? p.x : clamp(b.x + (Math.random() - 0.5) * 580, 420, 1620);
            const ty = i === 0 ? p.y : clamp(b.y + (Math.random() - 0.5) * 360, 320, 920);
            this._spawnTelegraph({ kind: 'meteor', x: tx, y: ty, radius: 92, duration: 1.35, dmg: 680, ownerId: b.id, attackerLv: MOBS.angel_king.lv });
          }
        } else if (move === 1) {
          // 十字聖光雷射
          this._spawnFloatingText(b.x, b.y - 165, '✦ 十字審判雷射！', '#ffaa5e', 1.25);
          this._spawnTelegraph({ kind: 'cross', x: b.x, y: b.y, radius: 420, halfW: 62, duration: 1.4, dmg: 820, ownerId: b.id, attackerLv: MOBS.angel_king.lv });
        } else {
          // 召喚護衛
          const extraGuards = this.mobs.filter((m) => m.alive && m.summoned).length;
          if (extraGuards < 2) {
            this._spawnFloatingText(b.x, b.y - 165, '✦ 召喚聖殿護衛！', '#ffe277', 1.2);
            const gDef = MOBS.guardian;
            for (let i = 0; i < 2 - extraGuards; i++) {
              this.mobs.push({
                id: `guard_${this.nextMobUid++}`,
                type: 'guardian',
                name: gDef.name,
                lv: gDef.lv,
                x: b.x + (i === 0 ? -150 : 150),
                y: b.y + 80,
                homeX: b.x,
                homeY: b.y + 80,
                patrolX: b.x,
                patrolY: b.y + 80,
                patrolTimer: 1,
                hp: Math.round(gDef.maxHp * 0.65),
                maxHp: Math.round(gDef.maxHp * 0.65),
                atk: gDef.atk,
                def: gDef.def || 0,
                exp: gDef.exp * 0.5,
                alive: true,
                respawnTimer: 999999,
                facing: -1,
                hopPhase: 0,
                hurtFlash: 0,
                knockX: 0,
                knockY: 0,
                aggro: true,
                atkTimer: 1.4,
                telegraphCd: 6,
                isElite: false,
                summoned: true,
                noRespawn: true,
              });
            }
          }
        }
      }

      if (dToP < 135) {
        b.atkTimer -= dt;
        if (b.atkTimer <= 0) {
          b.atkTimer = 1.65;
          this._damagePlayer(MOBS.angel_king.atk, MOBS.angel_king.lv);
        }
      }
    }
  }

  _spawnTelegraph(def) {
    const inside = this._isPointInTelegraph(this.player.x, this.player.y, def);
    this.telegraphs.push({
      ...def,
      elapsed: 0,
      wasPlayerInside: inside,
    });
    this.audio?.playTelegraphWarn?.();
  }

  _isPointInTelegraph(px, py, t) {
    if (t.kind === 'cross') {
      const hw = t.halfW || 60;
      const inH = Math.abs(py - t.y) <= hw && Math.abs(px - t.x) <= t.radius;
      const inV = Math.abs(px - t.x) <= hw && Math.abs(py - t.y) <= t.radius;
      return inH || inV;
    }
    return dist(px, py, t.x, t.y) <= t.radius;
  }

  _updateTelegraphs(dt) {
    const p = this.player;
    for (let i = this.telegraphs.length - 1; i >= 0; i--) {
      const t = this.telegraphs[i];
      t.elapsed += dt;
      if (t.elapsed >= t.duration) {
        const hit = this._isPointInTelegraph(p.x, p.y, t);
        this._spawnVfx(t.kind === 'water_ring' ? 'frost_ring' : 'holy_burst', t.x, t.y, t.kind === 'water_ring' ? '#58cfff' : '#ff6b6b', t.kind === 'cross' ? 170 : t.radius);
        this._shake(0.18, 5);
        if (hit) {
          this._damagePlayer(t.dmg, t.attackerLv || 0);
        } else if (t.wasPlayerInside && !this.autoBot) {
          // 完美閃避：手動走出預警紅圈 -> 送 4.5 秒雙倍爆擊！
          p.perfectDodgeTimer = 4.5;
          this.audio?.playPerfectDodge?.();
          this._spawnFloatingText(p.x, p.y - 115, '完美閃避！4.5s 雙倍爆擊', '#ffe966', 1.24);
          this._spawnVfx('heal_ring', p.x, p.y, '#ffe966', 64);
          this.cb.onPerfectDodge?.();
        }
        this.telegraphs.splice(i, 1);
      }
    }
  }

  _damagePlayer(rawAtk, attackerLv = 0) {
    if (this.dialogueActive) return;
    const p = this.player;
    if (p.hurtFlash > 0.25) return;
    let scaledAtk = rawAtk;
    if (attackerLv > 0 && attackerLv - p.lv >= 5) {
      scaledAtk = rawAtk * (1 + (attackerLv - p.lv - 4) * 0.24);
    }
    const dmg = Math.max(4, Math.round(scaledAtk - p.def * 0.55));
    p.hp = Math.max(0, p.hp - dmg);
    p.hurtFlash = 0.35;
    this._spawnFloatingText(p.x + (Math.random() - 0.5) * 20, p.y - 78, `-${dmg}`, '#ff6b81', 1.0);

    if (p.hp <= 0) {
      if (this.towerState?.active) {
        this.towerState.resolved = true;
        const fDef = this.towerState.def;
        this.recomputeStats(true);
        this.cb.onTowerFail?.(fDef);
        this.exitTower();
        return;
      }
      // 重生返天使城安全區滿血
      this.autoBot = false;
      this.recomputeStats(true);
      this.switchMap('angel_city', PLAYER_SPAWN);
      this.cb.onSystemMsg?.('你已力竭倒下，聖光將你傳送回天使城廣場並完全回復！');
    }
  }

  _updateDrops(dt) {
    const p = this.player;
    const pickupR = 64 + getPetBonuses(this.saveRef?.pet).pickupBonus;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      if (d.age >= d.life) {
        this.drops.splice(i, 1);
        continue;
      }
      if (d.age < (d.pickupDelay ?? 0.35)) continue;
      const distP = dist(p.x, p.y, d.x, d.y);
      if (distP <= pickupR + 85) {
        if (distP <= 38 || (!d.isRare && d.kind !== 'gear' && distP <= pickupR)) {
          this._collectDrop(d);
          this.drops.splice(i, 1);
          continue;
        }
        const ang = Math.atan2(p.y - d.y, p.x - d.x);
        const step = Math.min(distP, 340 * dt);
        d.x += Math.cos(ang) * step;
        d.y += Math.sin(ang) * step;
      }
    }
  }

  _updateRemotePlayers(dt) {
    for (const rp of this.remotePlayers.values()) {
      const dx = rp.targetX - rp.x;
      const dy = rp.targetY - rp.y;
      const d = Math.hypot(dx, dy);
      if (d > 2) {
        rp.x += dx * Math.min(1, dt * 8);
        rp.y += dy * Math.min(1, dt * 8);
        rp.walkPhase = (rp.walkPhase || 0) + dt * 12;
      }
    }
  }

  _updateEffects(dt) {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.age += dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      if (ft.age >= ft.life) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const v = this.vfxList[i];
      v.age += dt;
      if (v.age >= v.life) this.vfxList.splice(i, 1);
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.trail.push({ x: pr.x, y: pr.y });
      if (pr.trail.length > 7) pr.trail.shift();
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      pr.age += dt;
      if (pr.age >= pr.life) {
        this._spawnHitParticles(pr.x, pr.y, pr.color, 6);
        this.projectiles.splice(i, 1);
      }
    }
    for (let i = this.hitParticles.length - 1; i >= 0; i--) {
      const hp = this.hitParticles[i];
      hp.age += dt;
      hp.x += hp.vx * dt;
      hp.y += hp.vy * dt;
      hp.vy += 180 * dt;
      if (hp.age >= hp.life) this.hitParticles.splice(i, 1);
    }
    if (this.clickRing) {
      this.clickRing.t += dt;
      if (this.clickRing.t >= this.clickRing.dur) this.clickRing = null;
    }
  }

  _updateAmbient(dt) {
    for (const pt of this.ambientParticles) {
      pt.phase += dt * 1.8;
      pt.x += (pt.vx + Math.sin(pt.phase) * 10) * dt;
      pt.y += pt.vy * dt;
      pt.rot += pt.vrot * dt;
      if (pt.kind === 'sakura') {
        if (pt.y > WORLD_H) { pt.y = -12; pt.x = Math.random() * 1350; }
        if (pt.x > 1420) pt.x = 60;
      } else {
        if (pt.y < -15) pt.y = WORLD_H + 10;
        if (pt.y > WORLD_H + 15) pt.y = -10;
        if (pt.x < -15) pt.x = WORLD_W + 10;
        if (pt.x > WORLD_W + 15) pt.x = -10;
      }
    }
    for (const mp of this.mistPuffs) {
      mp.phase += dt * 0.6;
      mp.x += mp.vx * dt;
      if (mp.x - mp.rx > WORLD_W) mp.x = -mp.rx;
    }
  }

  _updateNpcBubbles(dt) {
    for (const id of NPC_ORDER) {
      const b = this.npcBubbles[id];
      const npc = STORY_NPCS[id];
      if (!b || !npc) continue;
      if (b.timer > 0) {
        b.timer -= dt;
        if (b.timer <= 0) {
          b.text = '';
          b.nextIn = 7 + Math.random() * 5;
        }
      } else {
        b.nextIn -= dt;
        if (b.nextIn <= 0) {
          b.idx = (b.idx + 1) % npc.idleBubbles.length;
          b.text = npc.idleBubbles[b.idx];
          b.timer = 4.6;
        }
      }
    }
  }

  // ----- 主繪圖 Render -----
  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = '#0d1930';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      sx = (Math.random() - 0.5) * this.shakeMag * 2;
      sy = (Math.random() - 0.5) * this.shakeMag * 2;
    }

    ctx.save();
    ctx.translate(this.viewW / 2 + sx, this.viewH / 2 + sy);
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // 1. 背景地圖
    const mapDef = MAPS[this.currentMapId] || MAPS.angel_city;
    const bgImg = this.assets[mapDef.bgKey];
    if (bgImg) {
      ctx.drawImage(bgImg, 0, 0, WORLD_W, WORLD_H);
    }

    // 2. 天使城噴泉閃光 & 英雄碑 & 草原石橋微光
    if (this.currentMapId === 'angel_city' && !this.towerState?.active) {
      this._renderAngelCityLandmarks(ctx);
    }

    // 3. 藍色魔法傳送陣
    if (!this.towerState?.active) {
      for (const portal of mapDef.portals || []) {
        this._renderPortal(ctx, portal);
      }
    }

    // 4. 預警紅圈／十字雷射
    this._renderTelegraphs(ctx);

    // 5. 點擊光圈指示器
    if (this.clickRing) this._renderClickRing(ctx);

    // 6. Y-Sorting 收集所有實體（NPC、玩家、寵物、遠端同圖朋友、怪、Boss、掉落物）
    const drawList = [];

    if (this.currentMapId === 'angel_city' && !this.towerState?.active) {
      for (const id of NPC_ORDER) {
        const npc = STORY_NPCS[id];
        drawList.push({ y: npc.y, draw: () => this._renderNpc(ctx, npc) });
      }
    }

    for (const d of this.drops) {
      drawList.push({ y: d.y, draw: () => this._renderDrop(ctx, d) });
    }

    for (const m of this.mobs) {
      if (!m.alive) continue;
      drawList.push({ y: m.y, draw: () => this._renderMob(ctx, m) });
    }

    if (this.boss && this.boss.alive) {
      drawList.push({ y: this.boss.y, draw: () => this._renderBoss(ctx, this.boss) });
    }

    const myMap = this.towerState?.active ? 'trial_tower' : this.currentMapId;
    for (const rp of this.remotePlayers.values()) {
      if ((rp.mapId || 'angel_city') !== myMap) continue;
      drawList.push({ y: rp.y, draw: () => this._renderCharacter(ctx, rp, false) });
    }

    if (this.player.pet?.unlocked) {
      drawList.push({ y: this.player.petY, draw: () => this._renderPet(ctx) });
    }

    drawList.push({ y: this.player.y, draw: () => this._renderCharacter(ctx, this.player, true) });

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // 7. 技能彈道、特效粒子、受擊碎片與環境粒子
    this._renderProjectiles(ctx);
    this._renderVfxList(ctx);
    this._renderHitParticles(ctx);
    this._renderAmbientParticles(ctx);

    // 8. 傷害與提示浮字
    this._renderFloatingTexts(ctx);

    ctx.restore();

    // 畫面閃光（大招／Boss 擊破）
    if (this.screenFlash > 0) {
      ctx.fillStyle = `rgba(255, 248, 210, ${this.screenFlash * 0.55})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // 地圖切換淡入淡出
    if (this.transitionAlpha > 0) {
      ctx.fillStyle = `rgba(9, 18, 38, ${this.transitionAlpha})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }

    // 地圖抵達優雅浮標（與對話框錯開顯示）
    if (this.mapBannerTimer > 0 && this.mapBannerText && !this.dialogueActive) {
      const a = Math.min(1, this.mapBannerTimer / 0.5, (2.6 - this.mapBannerTimer + 0.15) * 3);
      ctx.save();
      ctx.globalAlpha = clamp(a, 0, 1);
      const bw = Math.min(this.viewW * 0.86, 420);
      const bx = (this.viewW - bw) / 2;
      const by = this.viewW < 768 ? Math.max(this.viewH * 0.42, 315) : Math.max(this.viewH * 0.36, 255);
      ctx.fillStyle = 'rgba(14, 26, 54, 0.88)';
      ctx.strokeStyle = '#e6c474';
      ctx.lineWidth = 2;
      this._roundRect(ctx, bx, by, bw, 68, 16);
      ctx.fill();
      ctx.stroke();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffe599';
      ctx.font = 'bold 20px "Noto Sans TC", sans-serif';
      ctx.fillText(`✦ ${this.mapBannerText} ✦`, this.viewW / 2, by + 30);
      ctx.fillStyle = '#d9eeff';
      ctx.font = 'bold 13px "Noto Sans TC", sans-serif';
      ctx.fillText(this.mapBannerSub, this.viewW / 2, by + 53);
      ctx.restore();
    }

    ctx.restore();
  }

  _roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  _renderAngelCityLandmarks(ctx) {
    // 噴水池水光閃爍
    for (const g of this.fountainGlints) {
      const s = 0.4 + 0.6 * Math.sin(this.time * g.spd + g.phase);
      if (s < 0.45) continue;
      ctx.fillStyle = `rgba(215, 248, 255, ${s * 0.72})`;
      ctx.beginPath();
      ctx.arc(g.x, g.y, 2.5 + s * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 英雄碑：採用 Phase 1 AI 水彩透明貼圖 prop_monument.png
    const mx = HERO_MONUMENT_POS.x;
    const my = HERO_MONUMENT_POS.y;
    ctx.save();
    // 底座微光光環
    const pulse = 0.72 + Math.sin(this.time * 2.6) * 0.18;
    ctx.strokeStyle = `rgba(148, 224, 255, ${pulse * 0.72})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(mx, my + 2, 42, 15, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(18, 28, 48, 0.34)';
    ctx.beginPath();
    ctx.ellipse(mx, my + 2, 34, 11, 0, 0, Math.PI * 2);
    ctx.fill();

    const monImg = this.assets.prop_monument;
    if (monImg) {
      const iw = monImg.naturalWidth || monImg.width || 116;
      const ih = monImg.naturalHeight || monImg.height || 220;
      const drawH = 128;
      const drawW = (iw / ih) * drawH;
      ctx.drawImage(monImg, mx - drawW / 2, my - drawH + 4, drawW, drawH);
    } else {
      ctx.fillStyle = '#9edbff';
      ctx.fillRect(mx - 18, my - 88, 36, 88);
    }

    // 深藍金邊高對比名牌置於碑底
    ctx.font = 'bold 14px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    const lw = 76;
    ctx.fillStyle = 'rgba(14, 26, 54, 0.92)';
    ctx.strokeStyle = '#e6c474';
    ctx.lineWidth = 1.6;
    this._roundRect(ctx, mx - lw / 2, my + 8, lw, 24, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe694';
    ctx.fillText('英雄碑', mx, my + 25);
    ctx.restore();

    // 草原石橋微弱指引（標示可以由呢度過河）
    ctx.save();
    ctx.fillStyle = 'rgba(255, 244, 195, 0.22)';
    ctx.beginPath();
    ctx.ellipse(BRIDGE_CENTER.x, BRIDGE_CENTER.y, 74, 38, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _renderPortal(ctx, portal) {
    ctx.save();
    ctx.translate(portal.x, portal.y);
    const pulse = 0.85 + Math.sin(this.time * 4) * 0.15;
    const isBursting = this.portalBurst && dist(this.portalBurst.x, this.portalBurst.y, portal.x, portal.y) < 30;
    const burstScale = isBursting ? 1 + Math.sin((this.portalBurst.age / this.portalBurst.life) * Math.PI) * 0.75 : 1;

    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 58 * pulse * burstScale);
    grad.addColorStop(0, isBursting ? 'rgba(220, 252, 255, 0.98)' : 'rgba(180, 245, 255, 0.9)');
    grad.addColorStop(0.55, 'rgba(64, 168, 255, 0.55)');
    grad.addColorStop(1, 'rgba(64, 168, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 62 * pulse * burstScale, 34 * pulse * burstScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#d4f7ff';
    ctx.lineWidth = isBursting ? 5 : 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 44 * burstScale, 22 * burstScale, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 旋轉符文光點
    for (let i = 0; i < 6; i++) {
      const a = this.time * (isBursting ? 5.2 : 2.2) + (i * Math.PI * 2) / 6;
      const ox = Math.cos(a) * 44 * burstScale;
      const oy = Math.sin(a) * 22 * burstScale;
      ctx.fillStyle = '#fff5b8';
      ctx.beginPath();
      ctx.arc(ox, oy, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // 浮動傳送名稱（邊界 Clamp，距離螢幕左右邊緣至少保留 12px+）
    const labelStr = `» ${portal.label}`;
    ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
    const lw = Math.max(118, ctx.measureText(labelStr).width + 26);
    const halfViewW = (this.viewW / 2) / this.cameraZoom;
    const padWorld = 14 / this.cameraZoom;
    const minWorldX = this.camera.x - halfViewW + lw / 2 + padWorld;
    const maxWorldX = this.camera.x + halfViewW - lw / 2 - padWorld;
    const clampedWorldX = minWorldX <= maxWorldX ? clamp(portal.x, minWorldX, maxWorldX) : portal.x;
    const lx = clampedWorldX - portal.x;
    const ly = -56 + Math.sin(this.time * 3.2) * 5;
    ctx.fillStyle = 'rgba(14, 26, 54, 0.92)';
    ctx.strokeStyle = '#e6c474';
    ctx.lineWidth = 2;
    this._roundRect(ctx, lx - lw / 2, ly - 16, lw, 30, 12);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#9be8ff';
    ctx.fillText(labelStr, lx, ly + 5);
    ctx.restore();
  }

  _renderTelegraphs(ctx) {
    for (const t of this.telegraphs) {
      const pct = clamp(t.elapsed / t.duration, 0, 1);
      ctx.save();
      if (t.kind === 'cross') {
        const hw = t.halfW || 60;
        ctx.fillStyle = `rgba(255, 72, 88, ${0.18 + pct * 0.3})`;
        ctx.fillRect(t.x - t.radius, t.y - hw, t.radius * 2, hw * 2);
        ctx.fillRect(t.x - hw, t.y - t.radius, hw * 2, t.radius * 2);
        ctx.strokeStyle = 'rgba(255, 224, 130, 0.9)';
        ctx.lineWidth = 4;
        ctx.strokeRect(t.x - t.radius, t.y - hw, t.radius * 2, hw * 2);
        ctx.strokeRect(t.x - hw, t.y - t.radius, hw * 2, t.radius * 2);
      } else {
        const strokeCol = t.kind === 'water_ring' ? '#3ac6ff' : '#ff586b';
        const fillCol = t.kind === 'water_ring' ? 'rgba(58, 198, 255, 0.2)' : 'rgba(255, 72, 88, 0.2)';
        ctx.fillStyle = fillCol;
        ctx.beginPath();
        ctx.ellipse(t.x, t.y, t.radius, t.radius * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // 擴散填充圓
        ctx.fillStyle = t.kind === 'water_ring' ? `rgba(110, 225, 255, ${0.28 + pct * 0.22})` : `rgba(255, 92, 92, ${0.28 + pct * 0.22})`;
        ctx.beginPath();
        ctx.ellipse(t.x, t.y, t.radius * pct, t.radius * 0.62 * pct, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _renderLockOnRing(ctx, x, y, rx = 34, ry = 13) {
    const pulse = 1 + Math.sin(this.time * 8) * 0.1;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(255, 72, 90, 0.95)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * pulse, ry * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 232, 160, 0.9)';
    ctx.lineWidth = 2;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dx, dy] of dirs) {
      ctx.beginPath();
      ctx.moveTo(dx * rx * (pulse - 0.15), dy * ry * (pulse - 0.15));
      ctx.lineTo(dx * rx * (pulse + 0.18), dy * ry * (pulse + 0.18));
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderClickRing(ctx) {
    const r = this.clickRing;
    const p = r.t / r.dur;
    ctx.save();
    ctx.strokeStyle = r.combat ? `rgba(255, 110, 120, ${1 - p})` : `rgba(110, 232, 255, ${1 - p})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 12 + p * 34, (12 + p * 34) * 0.52, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _renderFlappingWings(ctx, x, y, scale = 1, isGolden = true) {
    const flap = Math.sin(this.time * 6.5) * 0.16;
    ctx.save();
    ctx.translate(x, y - 58 * scale);
    ctx.scale(scale, scale);

    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.scale(dir, 1);
      ctx.rotate(-0.18 + flap);
      const grad = ctx.createLinearGradient(0, -10, 58, -42);
      if (isGolden) {
        grad.addColorStop(0, 'rgba(255, 248, 210, 0.92)');
        grad.addColorStop(0.55, 'rgba(255, 218, 98, 0.72)');
        grad.addColorStop(1, 'rgba(255, 238, 165, 0.12)');
      } else {
        grad.addColorStop(0, 'rgba(235, 250, 255, 0.85)');
        grad.addColorStop(1, 'rgba(130, 210, 255, 0.1)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(4, 2);
      ctx.quadraticCurveTo(32, -48, 66, -34);
      ctx.quadraticCurveTo(48, -12, 58, 0);
      ctx.quadraticCurveTo(36, 4, 44, 18);
      ctx.quadraticCurveTo(22, 16, 4, 8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 238, 155, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  _renderVectorEmote(ctx, emoteId, x, y) {
    const bob = Math.sin(this.time * 7) * 3;
    ctx.save();
    ctx.translate(x, y + bob);
    // 柔和白色氣泡圓底
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = '#6c8ab5';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (emoteId === 'heart') {
      ctx.fillStyle = '#ff6b98';
      ctx.beginPath();
      ctx.moveTo(0, 9);
      ctx.bezierCurveTo(-11, 2, -12, -8, -5, -9);
      ctx.bezierCurveTo(-2, -9, 0, -6, 0, -4);
      ctx.bezierCurveTo(0, -6, 2, -9, 5, -9);
      ctx.bezierCurveTo(12, -8, 11, 2, 0, 9);
      ctx.fill();
    } else if (emoteId === 'sweat') {
      ctx.fillStyle = '#5ac8ff';
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.quadraticCurveTo(8, 0, 6, 6);
      ctx.arc(0, 4, 6, 0, Math.PI);
      ctx.quadraticCurveTo(-8, 0, 0, -10);
      ctx.fill();
    } else if (emoteId === 'anger') {
      ctx.strokeStyle = '#ff4d63';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, -7); ctx.lineTo(-2, -2);
      ctx.moveTo(7, -7); ctx.lineTo(2, -2);
      ctx.moveTo(-7, 7); ctx.lineTo(-2, 2);
      ctx.moveTo(7, 7); ctx.lineTo(2, 2);
      ctx.stroke();
    } else if (emoteId === 'music') {
      ctx.fillStyle = '#3ca8f5';
      ctx.strokeStyle = '#e0a21c';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-3, 5); ctx.lineTo(-3, -7); ctx.lineTo(7, -9); ctx.lineTo(7, 3);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(-5, 6, 3.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(5, 4, 3.2, 0, Math.PI * 2); ctx.fill();
    } else if (emoteId === 'question') {
      ctx.fillStyle = '#d98f16';
      ctx.font = '900 20px "Noto Sans TC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('?', 0, 7);
    } else {
      ctx.fillStyle = '#ffcf38';
      ctx.beginPath();
      ctx.moveTo(0, -10); ctx.lineTo(3, -3); ctx.lineTo(10, 0); ctx.lineTo(3, 3);
      ctx.lineTo(0, 10); ctx.lineTo(-3, 3); ctx.lineTo(-10, 0); ctx.lineTo(-3, -3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _renderCharacter(ctx, ch, isSelf) {
    const cls = CLASSES[ch.classId] || CLASSES.maid;
    const img = this.assets[cls.spriteKey];
    const walking = ch.action === 'walk';
    const sitting = ch.action === 'sit';
    const bounce = walking ? Math.abs(Math.sin(ch.walkPhase)) * 7 : 0;
    const squashX = walking ? 1 + Math.sin(ch.walkPhase * 2) * 0.045 : sitting ? 1.07 : 1;
    const squashY = walking ? 1 - Math.sin(ch.walkPhase * 2) * 0.045 : sitting ? 0.84 : 1;
    const enhance = ch.enhance || 0;
    const tierIdx = isSelf ? ch.tierIdx : getTierIndex(ch.lv || 1, Boolean(ch.awakened));
    const drawH = 96;

    // 腳底陰影
    ctx.fillStyle = 'rgba(18, 28, 48, 0.34)';
    ctx.beginPath();
    ctx.ellipse(ch.x, ch.y, 26 * (1 - bounce * 0.025), 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Lv.20+ 一轉淡金魔法陣 / 誓言庇護金陣 / 坐下回魔陣
    if (tierIdx >= 1 || sitting || (isSelf && this.oathBuffTimer > 0)) {
      ctx.save();
      ctx.translate(ch.x, ch.y);
      ctx.rotate(this.time * (this.oathBuffTimer > 0 ? 1.8 : 0.65));
      ctx.strokeStyle = isSelf && this.oathBuffTimer > 0
        ? 'rgba(255, 232, 110, 0.92)'
        : sitting ? 'rgba(110, 224, 255, 0.72)' : 'rgba(255, 220, 118, 0.62)';
      ctx.lineWidth = isSelf && this.oathBuffTimer > 0 ? 3.2 : 2.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, isSelf && this.oathBuffTimer > 0 ? 44 : 38, 17, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 強化光效（+5 藍、+7 金、+9 紫炎）
    if (enhance >= 5) {
      const auraCol = enhance >= 9 ? 'rgba(205, 112, 255, 0.42)' : enhance >= 7 ? 'rgba(255, 215, 92, 0.42)' : 'rgba(98, 206, 255, 0.38)';
      const grad = ctx.createRadialGradient(ch.x, ch.y - 44, 6, ch.x, ch.y - 44, 54);
      grad.addColorStop(0, auraCol);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ch.x, ch.y - 44, 54, 0, Math.PI * 2);
      ctx.fill();
    }

    // 完美閃避 4.5s 雙倍爆擊金色氣場
    if (isSelf && ch.perfectDodgeTimer > 0) {
      const pulse = 0.85 + Math.sin(this.time * 10) * 0.15;
      const g = ctx.createRadialGradient(ch.x, ch.y - 44, 10, ch.x, ch.y - 44, 62 * pulse);
      g.addColorStop(0, 'rgba(255, 245, 168, 0.56)');
      g.addColorStop(0.55, 'rgba(255, 208, 64, 0.28)');
      g.addColorStop(1, 'rgba(255, 208, 64, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ch.x, ch.y - 44, 62 * pulse, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 6; i++) {
        const a = this.time * 5.2 + (i * Math.PI * 2) / 6;
        const ox = ch.x + Math.cos(a) * 38;
        const oy = ch.y - 42 + Math.sin(a) * 22;
        ctx.fillStyle = '#fff4a3';
        ctx.beginPath();
        ctx.arc(ox, oy, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // +10 強化或 Lv.60 覺醒熾天使：拍翼發光天使之翼！
    if (enhance >= 10 || ch.awakened) {
      this._renderFlappingWings(ctx, ch.x, ch.y - bounce, 1.0, true);
    }

    // Lv.40+ 二轉環繞星光粒子
    if (tierIdx >= 2) {
      for (let i = 0; i < 4; i++) {
        const a = this.time * 2.6 + (i * Math.PI) / 2;
        const ox = ch.x + Math.cos(a) * 34;
        const oy = ch.y - 42 + Math.sin(a * 1.4) * 18;
        ctx.fillStyle = '#fff3a8';
        ctx.beginPath();
        ctx.arc(ox, oy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 角色立繪（腳底置中對齊 + 攻擊突進）
    const lungeX = isSelf && ch.attackAnim > 0 ? ch.attackDirX * Math.sin((ch.attackAnim / 0.28) * Math.PI) * 16 : 0;
    const lungeY = isSelf && ch.attackAnim > 0 ? ch.attackDirY * Math.sin((ch.attackAnim / 0.28) * Math.PI) * 8 : 0;

    if (img) {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const drawW = (iw / ih) * drawH;
      ctx.save();
      ctx.translate(ch.x + lungeX, ch.y - bounce + lungeY);
      ctx.scale((ch.facing >= 0 ? 1 : -1) * squashX, squashY);
      if (isSelf && ch.hurtFlash > 0.2) ctx.filter = 'brightness(1.5)';
      ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
    }

    // 頭頂名牌與血條（高於帽尖 14px，絕不壓頭）
    const labelY = ch.y - drawH - 18;
    const enhTag = enhance > 0 ? ` +${enhance}` : '';
    const nameStr = `Lv.${ch.lv || 1} ${ch.name}${enhTag}`;
    ctx.font = 'bold 14px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    const tw = Math.max(76, ctx.measureText(nameStr).width + 18);
    ctx.fillStyle = 'rgba(14, 26, 54, 0.88)';
    ctx.strokeStyle = isSelf && ch.awakened ? '#ffe866' : 'rgba(230, 196, 116, 0.65)';
    ctx.lineWidth = 1.4;
    this._roundRect(ctx, ch.x - tw / 2, labelY - 14, tw, 22, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isSelf ? (ch.awakened ? '#ffe866' : '#ffffff') : '#9ce8ff';
    ctx.fillText(nameStr, ch.x, labelY + 2);

    // 對話氣泡
    if (ch.chatText) {
      this._renderSpeechBubble(ctx, ch.x, labelY - 26, ch.chatText, '#ffffff');
    }
    // 向量表情氣泡（零系統原生 Emoji）
    if (ch.emoteIcon) {
      this._renderVectorEmote(ctx, ch.emoteIcon, ch.x, labelY - (ch.chatText ? 70 : 38));
    }
  }

  _renderPet(ctx) {
    const p = this.player;
    const bob = Math.sin(this.time * 5.2) * 5;
    const flap = Math.sin(this.time * 9) * 0.25;
    const hasCrown = Boolean(p.pet?.hasCrown || p.awakened);
    ctx.save();
    ctx.fillStyle = 'rgba(18, 28, 48, 0.24)';
    ctx.beginPath();
    ctx.ellipse(p.petX, p.petY, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.translate(p.petX, p.petY - 19 + bob);
    // 純淨金色天使小翼
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.translate(dir * 11, -3);
      ctx.scale(dir, 1);
      ctx.rotate(-0.2 + flap);
      ctx.fillStyle = 'rgba(255, 240, 165, 0.94)';
      ctx.strokeStyle = '#c89220';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(6, -1, 8, 4.4, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    // 純白半透明天使史萊姆「小翼」
    const g = ctx.createRadialGradient(-4, -6, 2, 0, 0, 16);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    g.addColorStop(0.65, 'rgba(232, 246, 255, 0.92)');
    g.addColorStop(1, 'rgba(185, 224, 255, 0.85)');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#5c7fa8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14.5, 12.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 臉頰微光與眼睛
    ctx.fillStyle = 'rgba(255, 175, 200, 0.65)';
    ctx.beginPath(); ctx.ellipse(-7, 2, 2.6, 1.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, 2, 2.6, 1.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2d1c36';
    ctx.beginPath(); ctx.arc(-4.5, -1.5, 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(4.5, -1.5, 1.8, 0, Math.PI * 2); ctx.fill();

    // 終章通關後戴上迷你金色皇冠
    if (hasCrown) {
      ctx.fillStyle = '#ffd94a';
      ctx.strokeStyle = '#855304';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-7, -11);
      ctx.lineTo(-8, -19);
      ctx.lineTo(-3, -15);
      ctx.lineTo(0, -21);
      ctx.lineTo(3, -15);
      ctx.lineTo(8, -19);
      ctx.lineTo(7, -11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#0e1a36';
    ctx.lineWidth = 3;
    const lbl = `${p.pet?.name || '小翼'} Lv.${p.pet?.lv || 1}`;
    const ly = hasCrown ? -27 : -19;
    ctx.strokeText(lbl, 0, ly);
    ctx.fillStyle = '#ffe599';
    ctx.fillText(lbl, 0, ly);
    ctx.restore();
  }

  _renderNpc(ctx, npc) {
    const img = this.assets[npc.spriteKey];
    const drawH = npc.id === 'blacksmith' ? 98 : 94;
    ctx.fillStyle = 'rgba(18, 28, 48, 0.34)';
    ctx.beginPath();
    ctx.ellipse(npc.x, npc.y, 26, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (img) {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const drawW = (iw / ih) * drawH;
      ctx.drawImage(img, npc.x - drawW / 2, npc.y - drawH, drawW, drawH);
    }

    // NPC 距離裁剪：出城或離 NPC 太遠即隱藏名牌、標記與對話氣泡，杜絕螢幕邊緣切半露頭
    if (this.player.x > 1300 || dist(this.player.x, this.player.y, npc.x, npc.y) > 520) {
      return;
    }

    const labelY = npc.y - drawH - 16;
    ctx.font = 'bold 14px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    const nw = Math.max(82, ctx.measureText(npc.name).width + 20);
    ctx.fillStyle = 'rgba(14, 26, 54, 0.92)';
    ctx.strokeStyle = '#e6c474';
    ctx.lineWidth = 1.5;
    this._roundRect(ctx, npc.x - nw / 2, labelY - 14, nw, 23, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffe58f';
    ctx.fillText(npc.name, npc.x, labelY + 2);

    // 任務或鐵匠標記（金色＝主線、天藍＝支線、橙＝衝裝）
    const marker = this.cb.getNpcMarker?.(npc.id);
    if (marker) {
      const isSide = marker.type === 'side_quest' || marker.type === 'side_turnin';
      const floatY = labelY - 30 + Math.sin(this.time * 4.5) * 4;
      ctx.fillStyle = isSide ? '#38c9ff' : marker.type === 'forge' ? '#ff9d3b' : '#ffe04b';
      ctx.strokeStyle = isSide ? '#0a3a5e' : '#5a3204';
      ctx.lineWidth = 2;
      const mw = marker.text.length > 1 ? 52 : 34;
      this._roundRect(ctx, npc.x - mw / 2, floatY - 12, mw, 24, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isSide ? '#ffffff' : '#261402';
      ctx.font = 'bold 14px "Noto Sans TC", sans-serif';
      ctx.fillText(marker.text, npc.x, floatY + 5);
    }

    const bub = this.npcBubbles[npc.id];
    if (bub?.text) {
      this._renderSpeechBubble(ctx, npc.x, labelY - (marker ? 58 : 26), bub.text, '#fffaf0');
    }
  }

  _renderMob(ctx, m) {
    const mDef = MOBS[m.type] || MOBS.slime;
    const img = this.assets[mDef.spriteKey];
    const bounce = Math.abs(Math.sin(m.hopPhase)) * (m.isChest ? 10 : 6);
    const drawH = mDef.renderH || (m.isElite ? 92 : 64);
    const mx = m.x + (m.knockX || 0);
    const my = m.y + (m.knockY || 0);

    // 目標鎖定脈動紅圈
    if (m.id === this.selectedTargetId) {
      this._renderLockOnRing(ctx, mx, my, m.isElite ? 44 : 32, m.isElite ? 16 : 12);
    }

    ctx.fillStyle = 'rgba(18, 28, 48, 0.3)';
    ctx.beginPath();
    ctx.ellipse(mx, my, m.isElite ? 34 : 22, m.isElite ? 11 : 7, 0, 0, Math.PI * 2);
    ctx.fill();

    if (m.isChest) {
      const g = ctx.createRadialGradient(mx, my - 26, 6, mx, my - 26, 46);
      g.addColorStop(0, 'rgba(255, 232, 105, 0.75)');
      g.addColorStop(1, 'rgba(255, 160, 220, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(mx, my - 26, 46, 0, Math.PI * 2);
      ctx.fill();
    } else if (m.isElite) {
      const auraCol = mDef.auraColor || '#ffc34b';
      const g = ctx.createRadialGradient(mx, my - 10, 6, mx, my - 10, 62);
      g.addColorStop(0, auraCol);
      g.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.save();
      ctx.globalAlpha = 0.28 + Math.sin(this.time * 4) * 0.08;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(mx, my - 4, 62, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(mx, my);
      ctx.scale(1, 0.4);
      ctx.rotate(this.time * 1.4);
      ctx.strokeStyle = auraCol;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([12, 10]);
      ctx.rotate(-this.time * 2.5);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI * 2) / 6;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 48, Math.sin(a) * 48, 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (img) {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const drawW = (iw / ih) * drawH;
      ctx.save();
      ctx.translate(mx, my - bounce);
      ctx.scale(m.facing >= 0 ? -1 : 1, 1);
      if (m.hurtFlash > 0) ctx.filter = 'brightness(2.2) contrast(1.1)';
      else if (m.isChest) ctx.filter = `hue-rotate(${Math.round((this.time * 160) % 360)}deg) saturate(1.4)`;
      ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
    }

    // 怪物加粗高對比血條與名字
    const topY = my - drawH - 16;
    if (m.hp < m.maxHp || m.id === this.selectedTargetId || m.isElite || m.isChest) {
      const bw = m.isElite ? 76 : 56;
      const bh = m.isElite ? 11 : 9;
      ctx.fillStyle = 'rgba(10, 18, 36, 0.94)';
      ctx.strokeStyle = m.id === this.selectedTargetId ? '#ff6b7c' : '#e6c474';
      ctx.lineWidth = 1.2;
      this._roundRect(ctx, mx - bw / 2, topY, bw, bh, 4);
      ctx.fill();
      ctx.stroke();
      const fillW = Math.max(0, (bw - 3) * (m.hp / Math.max(1, m.maxHp)));
      ctx.fillStyle = m.isChest ? '#ffe052' : m.isElite ? '#ff9d3b' : '#ff4d6a';
      ctx.fillRect(mx - bw / 2 + 1.5, topY + 1.5, fillW, bh - 3);
    }
    ctx.font = 'bold 13px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0e1a36';
    const mobTxt = m.isChest ? `寶箱波利 ${Math.ceil(m.lifeLeft)}s` : `Lv.${m.lv} ${m.name}`;
    ctx.strokeText(mobTxt, mx, topY - 5);
    ctx.fillStyle = m.isChest ? '#ffe866' : m.isElite ? '#ffd485' : '#f2f7ff';
    ctx.fillText(mobTxt, mx, topY - 5);
  }

  _renderBoss(ctx, b) {
    const img = this.assets.mob_angel_king;
    const drawH = MOBS.angel_king.renderH || 162;
    const bounce = Math.abs(Math.sin(b.hopPhase)) * 10;

    if (b.id === this.selectedTargetId) {
      this._renderLockOnRing(ctx, b.x, b.y, 102, 38);
    }

    // 祭壇聖光底陣
    ctx.save();
    ctx.translate(b.x, b.y);
    ctx.rotate(this.time * 0.4);
    ctx.strokeStyle = 'rgba(255, 224, 92, 0.72)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 88, 34, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    if (img) {
      const iw = img.naturalWidth || img.width;
      const ih = img.naturalHeight || img.height;
      const drawW = (iw / ih) * drawH;
      ctx.save();
      ctx.translate(b.x, b.y - bounce);
      if (b.hurtFlash > 0) ctx.filter = 'brightness(2.2)';
      ctx.drawImage(img, -drawW / 2, -drawH, drawW, drawH);
      ctx.restore();
    }

    ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#0f1b38';
    ctx.strokeText(`Lv.${b.lv} ${b.name}`, b.x, b.y - drawH - 13);
    ctx.fillStyle = '#ffe566';
    ctx.fillText(`Lv.${b.lv} ${b.name}`, b.x, b.y - drawH - 13);
  }

  _renderDrop(ctx, d) {
    const bob = Math.sin(this.time * 5 + d.bobPhase) * 4;
    const isPillar = d.isRare || d.rarity === 'rare' || d.rarity === 'epic' || d.rarity === 'legend';
    const pillarCol = d.rarity === 'legend' ? '#ffd94a'
      : d.rarity === 'epic' ? '#c978ff'
        : d.rarity === 'rare' ? '#58cfff'
          : d.color;
    const pillarH = d.rarity === 'legend' ? 210 : d.rarity === 'epic' ? 165 : 130;
    const pillarW = d.rarity === 'legend' ? 26 : d.rarity === 'epic' ? 22 : 18;
    ctx.save();
    if (isPillar) {
      const gg = ctx.createRadialGradient(d.x, d.y, 4, d.x, d.y, pillarW * 1.45);
      gg.addColorStop(0, pillarCol);
      gg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = gg;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y, pillarW * 1.45, pillarW * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();

      const g = ctx.createLinearGradient(d.x, d.y - pillarH, d.x, d.y);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.75, pillarCol);
      g.addColorStop(1, '#ffffff');
      ctx.globalAlpha = d.rarity === 'legend' ? 0.68 : 0.52;
      ctx.fillStyle = g;
      ctx.fillRect(d.x - pillarW / 2, d.y - pillarH, pillarW, pillarH);
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = isPillar ? pillarCol : d.color;
    ctx.strokeStyle = '#1b2640';
    ctx.lineWidth = 2;
    if (d.kind === 'gear') {
      const cy = d.y - 12 + bob;
      const r = isPillar ? 12 : 9;
      ctx.beginPath();
      ctx.moveTo(d.x, cy - r);
      ctx.lineTo(d.x + r, cy);
      ctx.lineTo(d.x, cy + r);
      ctx.lineTo(d.x - r, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(d.x, d.y - 10 + bob, isPillar ? 11 : 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.font = 'bold 13px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#0f1b38';
    ctx.strokeText(d.label, d.x, d.y - 28 + bob);
    ctx.fillStyle = isPillar ? pillarCol : d.color;
    ctx.fillText(d.label, d.x, d.y - 28 + bob);
    ctx.restore();
  }

  _renderSpeechBubble(ctx, x, y, text, bg) {
    ctx.save();
    ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
    const halfViewW = (this.viewW / 2) / this.cameraZoom;
    const w = Math.min(280, Math.min(halfViewW * 1.88, Math.max(108, ctx.measureText(text).width + 24)));
    const minX = this.camera.x - halfViewW + w / 2 + 10;
    const maxX = this.camera.x + halfViewW - w / 2 - 10;
    const bx = clamp(x, Math.min(minX, maxX), Math.max(minX, maxX));
    ctx.fillStyle = bg || '#ffffff';
    ctx.strokeStyle = '#5a7ea8';
    ctx.lineWidth = 2;
    this._roundRect(ctx, bx - w / 2, y - 28, w, 32, 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e2c48';
    ctx.textAlign = 'center';
    ctx.fillText(text, bx, y - 6, w - 18);
    ctx.restore();
  }

  _renderProjectiles(ctx) {
    for (const pr of this.projectiles) {
      ctx.save();
      // 拖尾光痕
      if (pr.trail.length > 1) {
        for (let i = 0; i < pr.trail.length; i++) {
          const t = (i + 1) / pr.trail.length;
          ctx.fillStyle = pr.color;
          ctx.globalAlpha = t * 0.55;
          ctx.beginPath();
          ctx.arc(pr.trail[i].x, pr.trail[i].y, pr.radius * t * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (pr.kind === 'star_missile') {
        ctx.translate(pr.x, pr.y);
        ctx.rotate(this.time * 12);
        const g = ctx.createRadialGradient(0, 0, 1, 0, 0, pr.radius * 2.2);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, pr.color);
        g.addColorStop(1, 'rgba(130, 225, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, pr.radius * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, -pr.radius);
        ctx.lineTo(pr.radius * 0.35, -pr.radius * 0.35);
        ctx.lineTo(pr.radius, 0);
        ctx.lineTo(pr.radius * 0.35, pr.radius * 0.35);
        ctx.lineTo(0, pr.radius);
        ctx.lineTo(-pr.radius * 0.35, pr.radius * 0.35);
        ctx.lineTo(-pr.radius, 0);
        ctx.lineTo(-pr.radius * 0.35, -pr.radius * 0.35);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pr.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _renderHitParticles(ctx) {
    for (const hp of this.hitParticles) {
      const a = Math.max(0, 1 - hp.age / hp.life);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = hp.color;
      ctx.beginPath();
      ctx.arc(hp.x, hp.y, hp.size * a + 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _renderVfxList(ctx) {
    for (const v of this.vfxList) {
      const p = v.age / v.life;
      const inv = Math.max(0, 1 - p);
      ctx.save();
      ctx.globalAlpha = inv;
      if (v.type === 'levelup_pillar') {
        const g = ctx.createLinearGradient(v.x, v.y - 340, v.x, v.y);
        g.addColorStop(0, 'rgba(255,245,180,0)');
        g.addColorStop(1, 'rgba(255,220,90,0.92)');
        ctx.fillStyle = g;
        ctx.fillRect(v.x - 46 * (1 - p * 0.3), v.y - 340, 92 * (1 - p * 0.3), 340);
      } else if (v.type === 'frost_ring') {
        // 冰霜星環：旋轉六芒魔法陣＋外環擴散＋冰晶碎片
        ctx.translate(v.x, v.y);
        const r = v.radius * (0.45 + p * 0.65);
        const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, r);
        grad.addColorStop(0, 'rgba(220, 250, 255, 0.5)');
        grad.addColorStop(0.6, 'rgba(84, 198, 255, 0.25)');
        grad.addColorStop(1, 'rgba(84, 198, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.58, 0, 0, Math.PI * 2); ctx.fill();

        ctx.strokeStyle = '#9cf0ff';
        ctx.lineWidth = 4.5 * inv;
        ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.58, 0, 0, Math.PI * 2); ctx.stroke();

        ctx.save();
        ctx.scale(1, 0.58);
        ctx.rotate(p * 1.4);
        ctx.strokeStyle = '#e8fbff';
        ctx.lineWidth = 3 * inv;
        for (const off of [0, Math.PI / 3]) {
          ctx.beginPath();
          for (let i = 0; i < 3; i++) {
            const a = off + (i * Math.PI * 2) / 3;
            const px = Math.cos(a) * r * 0.78;
            const py = Math.sin(a) * r * 0.78;
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
        ctx.restore();
      } else if (v.type === 'meteor') {
        // 4 道斜墜星辰光柱＋衝擊波
        for (let i = 0; i < 4; i++) {
          const prog = clamp((p - i * 0.1) * 1.5, 0, 1);
          const ox = v.x + (i - 1.5) * 65;
          const oy = v.y + (i % 2 === 0 ? -18 : 16);
          if (prog < 1) {
            const sy = oy - (1 - prog) * 340;
            const sx = ox + (1 - prog) * 110;
            const g = ctx.createLinearGradient(sx, sy - 90, sx, sy);
            g.addColorStop(0, 'rgba(255,235,140,0)');
            g.addColorStop(1, '#fff3a0');
            ctx.strokeStyle = g;
            ctx.lineWidth = 10;
            ctx.beginPath(); ctx.moveTo(sx + 36, sy - 110); ctx.lineTo(sx, sy); ctx.stroke();
          }
          if (prog > 0.45) {
            const rp = (prog - 0.45) / 0.55;
            ctx.strokeStyle = '#ffe169';
            ctx.lineWidth = 4 * (1 - rp);
            ctx.beginPath(); ctx.ellipse(ox, oy, 24 + rp * 64, (24 + rp * 64) * 0.58, 0, 0, Math.PI * 2); ctx.stroke();
          }
        }
      } else if (v.type === 'slash_cyan' || v.type === 'slash_gold' || v.type === 'thrust_gold') {
        ctx.translate(v.x, v.y);
        ctx.scale(v.dir || 1, 1);
        const col = v.type === 'slash_cyan' ? '#7ceeff' : '#ffe37a';
        const r = v.radius * (0.65 + p * 0.45);
        ctx.strokeStyle = col;
        ctx.lineWidth = 14 * inv;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(-r * 0.25, 0, r * 0.78, -Math.PI * 0.48, Math.PI * 0.48);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5 * inv;
        ctx.beginPath();
        ctx.arc(-r * 0.25, 0, r * 0.8, -Math.PI * 0.42, Math.PI * 0.42);
        ctx.stroke();
      } else if (v.type === 'vortex') {
        ctx.translate(v.x, v.y);
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate(p * 10 + (i * Math.PI) / 2);
          ctx.strokeStyle = i % 2 === 0 ? '#ffe57d' : '#80f0ff';
          ctx.lineWidth = 7 * inv;
          ctx.beginPath();
          ctx.arc(0, 0, v.radius * (0.28 + p * 0.68), 0, Math.PI * 0.85);
          ctx.stroke();
          ctx.restore();
        }
      } else if (v.type === 'star_cross') {
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 18 * inv;
        ctx.beginPath();
        ctx.moveTo(v.x - v.radius, v.y); ctx.lineTo(v.x + v.radius, v.y);
        ctx.moveTo(v.x, v.y - v.radius * 0.72); ctx.lineTo(v.x, v.y + v.radius * 0.72);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 6 * inv;
        ctx.stroke();
      } else if (v.type === 'holy_burst') {
        const g = ctx.createRadialGradient(v.x, v.y - 10, 6, v.x, v.y - 10, v.radius * (0.4 + p * 0.7));
        g.addColorStop(0, 'rgba(255, 250, 210, 0.85)');
        g.addColorStop(0.55, v.color);
        g.addColorStop(1, 'rgba(255, 230, 120, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(v.x, v.y - 10, v.radius * (0.4 + p * 0.7), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fff5b8';
        ctx.lineWidth = 5 * inv;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y, v.radius * (0.3 + p * 0.8), v.radius * 0.58 * (0.3 + p * 0.8), 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.type === 'magic_star') {
        ctx.translate(v.x, v.y);
        ctx.rotate(p * 3);
        const r = v.radius * (0.45 + p * 0.7);
        ctx.fillStyle = v.color;
        ctx.beginPath();
        ctx.moveTo(0, -r); ctx.lineTo(r * 0.28, -r * 0.28); ctx.lineTo(r, 0); ctx.lineTo(r * 0.28, r * 0.28);
        ctx.lineTo(0, r); ctx.lineTo(-r * 0.28, r * 0.28); ctx.lineTo(-r, 0); ctx.lineTo(-r * 0.28, -r * 0.28);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.strokeStyle = v.color;
        ctx.lineWidth = 4.5 * inv;
        ctx.beginPath();
        ctx.ellipse(v.x, v.y, v.radius * (0.25 + p * 0.75), v.radius * 0.58 * (0.25 + p * 0.75), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _renderAmbientParticles(ctx) {
    // 翡翠迷霧森林輕薄霧氣層
    for (const mp of this.mistPuffs) {
      ctx.save();
      const g = ctx.createRadialGradient(mp.x, mp.y, 12, mp.x, mp.y, mp.rx);
      g.addColorStop(0, `rgba(215, 255, 228, ${0.14 + 0.05 * Math.sin(mp.phase)})`);
      g.addColorStop(1, 'rgba(215, 255, 228, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(mp.x, mp.y, mp.rx, mp.ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const isAwakenedSky = this.currentMapId === 'sky_altar' && this.player?.awakened;
    for (const pt of this.ambientParticles) {
      ctx.save();
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot);
      if (pt.kind === 'sakura') {
        ctx.fillStyle = 'rgba(255, 198, 222, 0.84)';
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'firefly') {
        const alpha = 0.4 + 0.55 * Math.sin(pt.phase * 2.2);
        ctx.fillStyle = `rgba(182, 255, 148, ${alpha})`;
        ctx.shadowColor = '#a8ff78';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'bubble') {
        ctx.fillStyle = pt.color || 'rgba(195, 244, 255, 0.45)';
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (pt.kind === 'crystal') {
        ctx.fillStyle = pt.color || 'rgba(185, 222, 255, 0.82)';
        ctx.globalAlpha = 0.45 + 0.55 * Math.abs(Math.sin(pt.phase * 1.8));
        ctx.beginPath();
        ctx.moveTo(0, -pt.size * 1.2);
        ctx.lineTo(pt.size * 0.75, 0);
        ctx.lineTo(0, pt.size * 1.2);
        ctx.lineTo(-pt.size * 0.75, 0);
        ctx.closePath();
        ctx.fill();
      } else if (pt.kind === 'ember') {
        ctx.fillStyle = pt.color || 'rgba(255, 168, 92, 0.86)';
        ctx.shadowColor = '#ff7b38';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      } else if (isAwakenedSky) {
        // 通關後晴空金色羽毛雨
        ctx.fillStyle = 'rgba(255, 244, 182, 0.88)';
        ctx.strokeStyle = 'rgba(230, 178, 52, 0.75)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size * 2.1, pt.size * 0.7, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // 戰前紫金雷光星火
        const isPurple = Math.sin(pt.phase) > 0;
        ctx.fillStyle = isPurple ? 'rgba(208, 138, 255, 0.82)' : 'rgba(255, 226, 128, 0.85)';
        ctx.shadowColor = isPurple ? '#c066ff' : '#ffd24d';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(0, 0, pt.size * 0.85, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 祭風聖光祭壇戰前偶發紫金電弧
    if (this.currentMapId === 'sky_altar' && !this.player?.awakened && Math.sin(this.time * 5.7) > 0.92) {
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 175, 255, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const bx = 650 + ((Math.floor(this.time * 2) * 337) % 760);
      ctx.moveTo(bx, 60);
      ctx.lineTo(bx + 24, 170);
      ctx.lineTo(bx - 18, 260);
      ctx.lineTo(bx + 16, 360);
      ctx.stroke();
      ctx.restore();
    }
  }

  _renderFloatingTexts(ctx) {
    for (const ft of this.floatingTexts) {
      const alpha = Math.max(0, 1 - ft.age / ft.life);
      ctx.save();
      ctx.globalAlpha = alpha;
      const px = Math.round(16 * ft.scale);
      ctx.font = `900 ${px}px "Noto Sans TC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(12, 22, 46, 0.9)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }
  }
}
