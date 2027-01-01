/**
 * src/engine.js
 * 天使風色幻想 Web — 2.5D 渲染引擎（手機寬視野高清縮放、真實地形碰撞、三大廣場 NPC、自動尋路）
 */

import { CLASSES, MOBS } from './assetManifest.js';
import { STORY_NPCS, NPC_ORDER } from './story.js';

export const WORLD_W = 2048;
export const WORLD_H = 1152;

// 精確對齊 map_angel_city.jpg (1024×576 × 2)
export const FOUNTAIN_OBSTACLE = { cx: 741, cy: 525, rx: 222, ry: 152 };
export const PLAYER_SPAWN = { x: 735, y: 765 };
export const BLACKSMITH_POS = { x: STORY_NPCS.blacksmith.x, y: STORY_NPCS.blacksmith.y };
export const BOSS_ALTAR_POS = { x: 1790, y: 270 };

// 天使城 ↔ 彩虹草原 唯一兩條合法通道
export const ARCHWAY_WEST = { x: 1165, y: 355 };
export const ARCHWAY_EAST = { x: 1445, y: 345 };
export const STAIRS_WEST = { x: 1085, y: 795 };
export const STAIRS_EAST = { x: 1355, y: 920 };

const PRAIRIE_SPAWNS = [
  { type: 'slime', x: 1500, y: 490 },
  { type: 'slime', x: 1620, y: 560 },
  { type: 'slime', x: 1495, y: 695 },
  { type: 'slime', x: 1680, y: 735 },
  { type: 'slime', x: 1575, y: 895 },
  { type: 'slime', x: 1745, y: 970 },
  { type: 'rabbit', x: 1735, y: 515 },
  { type: 'rabbit', x: 1855, y: 610 },
  { type: 'rabbit', x: 1790, y: 760 },
  { type: 'rabbit', x: 1900, y: 835 },
  { type: 'rabbit', x: 1845, y: 945 },
  { type: 'rabbit', x: 1630, y: 425 },
];

export function calcExpNeeded(lv) {
  return Math.round(120 + (lv - 1) * 95 + Math.pow(lv - 1, 1.55) * 42);
}

export function calcPlayerStats(saveData) {
  const cls = CLASSES[saveData.classId] || CLASSES.maid;
  const lv = saveData.lv || 1;
  const enhance = saveData.enhance || 0;
  const gearBonus = saveData.gearBonus || 0;
  const maxHp = Math.round(cls.baseStats.hp + (lv - 1) * 58 + enhance * 22);
  const maxMp = Math.round(cls.baseStats.mp + (lv - 1) * 26 + enhance * 8);
  const enhanceAtkMul = 1 + enhance * 0.14 + (enhance >= 7 ? 0.18 : 0) + (enhance >= 10 ? 0.35 : 0);
  const atk = Math.round((cls.baseStats.atk + (lv - 1) * 8 + gearBonus) * enhanceAtkMul);
  const def = Math.round(cls.baseStats.def + (lv - 1) * 2.5 + enhance * 2);
  const crit = Math.min(0.75, cls.baseStats.crit + enhance * 0.018);
  // 2048 世界空間提升約 28% 跑圖爽快手感
  const speed = Math.round(cls.baseStats.speed * 0.98);
  const range = Math.round(cls.baseStats.range * 0.72);
  return { maxHp, maxMp, atk, def, crit, range, speed };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function segmentCrossesEllipse(ax, ay, bx, by, cx, cy, rx, ry) {
  const steps = 16;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const px = ax + (bx - ax) * t;
    const py = ay + (by - ay) * t;
    if (Math.hypot((px - cx) / rx, (py - cy) / ry) < 1.02) {
      return true;
    }
  }
  return false;
}

function isInPlaza(x, y) {
  return x < 1295 && y < 940;
}

function isInPrairie(x, y) {
  return x >= 1375;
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
    this.camera = { x: PLAYER_SPAWN.x, y: 540 };
    this.shakeTime = 0;
    this.shakeMag = 0;

    this.time = 0;
    this.lastTs = 0;
    this.rafId = null;
    this.running = false;
    this.inGame = false;

    this.keys = new Set();
    this.clickRing = null;

    // 玩家本體狀態
    this.player = {
      id: 'local',
      name: '天使旅人',
      title: '',
      classId: 'maid',
      lv: 1,
      exp: 0,
      expMax: calcExpNeeded(1),
      hp: 360,
      maxHp: 360,
      mp: 180,
      maxMp: 180,
      atk: 44,
      def: 12,
      crit: 0.22,
      range: 98,
      speed: 240,
      gold: 5000,
      stones: 6,
      scrolls: 2,
      redPotions: 30,
      bluePotions: 30,
      gearBonus: 0,
      enhance: 0,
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
      skillCooldowns: [0, 0, 0, 0],
      skillMaxCooldowns: [1, 1, 1, 1],
      hurtFlash: 0,
      levelUpTimer: 0,
      chatText: '',
      chatTimer: 0,
      emoteIcon: '',
      emoteTimer: 0,
    };

    // 自動尋路航點佇列
    this.pathQueue = [];
    this.pathOnArrive = null;

    // NPC 趣味對話氣泡計時器
    this.npcBubbles = {
      lilith: { text: STORY_NPCS.lilith.idleBubbles[0], timer: 4.5, idx: 0, nextIn: 5.5 },
      sebas: { text: '', timer: 0, idx: 0, nextIn: 3.5 },
      blacksmith: { text: '', timer: 0, idx: 0, nextIn: 7.0 },
    };

    this.autoBot = false;
    this.selectedTargetId = null;
    this.remotePlayers = new Map();

    // 世界怪物與共享世界王
    this.mobs = [];
    this.boss = {
      id: 'boss_angel_king',
      type: 'angel_king',
      name: MOBS.angel_king.name,
      lv: MOBS.angel_king.lv,
      x: BOSS_ALTAR_POS.x,
      y: BOSS_ALTAR_POS.y,
      homeX: BOSS_ALTAR_POS.x,
      homeY: BOSS_ALTAR_POS.y,
      hp: MOBS.angel_king.maxHp,
      maxHp: MOBS.angel_king.maxHp,
      alive: true,
      respawnAt: 0,
      facing: -1,
      hopPhase: 0,
      hurtFlash: 0,
      atkTimer: 1.5,
      contributed: false,
    };

    this.drops = [];
    this.floatingTexts = [];
    this.vfxList = [];
    this.ambientParticles = [];
    this.fountainGlints = [];
    this.nextDropId = 1;
    this.netSyncAccum = 0;
    this.hudSyncAccum = 0;
    this.dialogueActive = false;

    this._initMobs();
    this._initAmbientParticles();
    this._bindEvents();
    this.resize();
  }

  _initMobs() {
    this.mobs = PRAIRIE_SPAWNS.map((sp, i) => {
      const def = MOBS[sp.type];
      return {
        id: `mob_${i}_${sp.type}`,
        type: sp.type,
        name: def.name,
        lv: def.lv,
        x: sp.x,
        y: sp.y,
        homeX: sp.x,
        homeY: sp.y,
        patrolX: sp.x,
        patrolY: sp.y,
        patrolTimer: 1 + Math.random() * 3,
        hp: def.maxHp,
        maxHp: def.maxHp,
        alive: true,
        respawnTimer: 0,
        facing: Math.random() < 0.5 ? -1 : 1,
        hopPhase: Math.random() * Math.PI * 2,
        hurtFlash: 0,
        aggro: false,
        atkTimer: 1.2,
      };
    });
  }

  _initAmbientParticles() {
    this.ambientParticles = [];
    // 天使城輕柔粉紅櫻花瓣（濃度適中更夢幻）
    for (let i = 0; i < 42; i++) {
      this.ambientParticles.push({
        kind: 'sakura',
        x: Math.random() * 1380,
        y: Math.random() * WORLD_H,
        vx: 10 + Math.random() * 15,
        vy: 14 + Math.random() * 18,
        size: 3 + Math.random() * 3.8,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.1,
        phase: Math.random() * Math.PI * 2,
      });
    }
    // 彩虹草原陽光螢光點
    for (let i = 0; i < 28; i++) {
      this.ambientParticles.push({
        kind: 'pollen',
        x: 1320 + Math.random() * 710,
        y: 160 + Math.random() * 940,
        vx: -6 + Math.random() * 12,
        vy: -8 - Math.random() * 10,
        size: 2 + Math.random() * 2.6,
        phase: Math.random() * Math.PI * 2,
      });
    }
    // 噴水池藍色水光閃爍點
    this.fountainGlints = [];
    for (let i = 0; i < 16; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 0.25 + Math.random() * 0.65;
      this.fountainGlints.push({
        x: FOUNTAIN_OBSTACLE.cx + Math.cos(a) * FOUNTAIN_OBSTACLE.rx * r * 0.72,
        y: FOUNTAIN_OBSTACLE.cy - 28 + Math.sin(a) * FOUNTAIN_OBSTACLE.ry * r * 0.68,
        phase: Math.random() * Math.PI * 2,
        spd: 2.2 + Math.random() * 2.5,
      });
    }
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
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8'].includes(k)) {
        e.preventDefault();
      }

      if (k === '1' || k === 'f1') { this.useSkill(0); return; }
      if (k === '2' || k === 'f2') { this.useSkill(1); return; }
      if (k === '3' || k === 'f3') { this.useSkill(2); return; }
      if (k === '4' || k === 'f4') { this.useSkill(3); return; }
      if (k === 'f5') { this.useRedPotion(); return; }
      if (k === 'f6') { this.useBluePotion(); return; }
      if (k === 'f7' || k === 'insert') { this.toggleSit(); return; }
      if (k === 'f8') { this.toggleAutoBot(); return; }
      if (k === ' ') { this.spaceAction(); return; }
      if (k === 'enter') { this.cb.onFocusChat?.(); return; }

      this.keys.add(k);
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.key.toLowerCase());
    };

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

    // 拉遠鏡頭保持背景高清銳利並確保手機豎屏視野開闊
    if (this.viewW >= 900) {
      this.cameraZoom = Math.max(this.viewW / WORLD_W, this.viewH / WORLD_H, 0.82);
    } else if (this.viewW >= 600) {
      this.cameraZoom = Math.max(this.viewH / WORLD_H, 0.68);
    } else {
      // iPhone 390px -> ~0.60x，清楚睇到成座噴水池、3 位 NPC 同東邊拱門方向
      this.cameraZoom = Math.max(0.56, Math.min(0.66, this.viewW / 650));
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
    if (flag) {
      this.keys.clear();
    }
  }

  setPlayerTitle(title) {
    this.player.title = title || '';
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  applySaveData(saveData, playerId) {
    this.player.id = playerId || this.player.id;
    this.player.name = saveData.name || '天使旅人';
    this.player.classId = CLASSES[saveData.classId] ? saveData.classId : 'maid';
    this.player.lv = Math.max(1, saveData.lv || 1);
    this.player.exp = saveData.exp || 0;
    this.player.expMax = calcExpNeeded(this.player.lv);
    this.player.gold = saveData.gold ?? 5000;
    this.player.stones = saveData.stones ?? 6;
    this.player.scrolls = saveData.scrolls ?? 2;
    this.player.redPotions = saveData.redPotions ?? 30;
    this.player.bluePotions = saveData.bluePotions ?? 30;
    this.player.gearBonus = saveData.gearBonus ?? 0;
    this.player.enhance = clamp(saveData.enhance ?? 0, 0, 10);
    this.player.x = PLAYER_SPAWN.x;
    this.player.y = PLAYER_SPAWN.y;
    this.player.targetX = PLAYER_SPAWN.x;
    this.player.targetY = PLAYER_SPAWN.y;
    this.pathQueue = [];
    this.pathOnArrive = null;

    const cls = CLASSES[this.player.classId];
    this.player.skillMaxCooldowns = cls.skills.map((s) => s.cooldown);
    this.player.skillCooldowns = [0, 0, 0, 0];

    this.recomputeStats(true);
    this.inGame = true;
    this.camera.x = this.player.x;
    this.camera.y = 545;
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    this.cb.onStateSync?.(this.getNetworkState(), true);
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
    this.player.expMax = calcExpNeeded(this.player.lv);
    if (fullHeal) {
      this.player.hp = st.maxHp;
      this.player.mp = st.maxMp;
    } else {
      this.player.hp = Math.min(this.player.hp, st.maxHp);
      this.player.mp = Math.min(this.player.mp, st.maxMp);
    }
  }

  getSaveSnapshot() {
    const p = this.player;
    return {
      name: p.name,
      classId: p.classId,
      lv: p.lv,
      exp: p.exp,
      gold: p.gold,
      stones: p.stones,
      scrolls: p.scrolls,
      redPotions: p.redPotions,
      bluePotions: p.bluePotions,
      gearBonus: p.gearBonus,
      enhance: p.enhance,
    };
  }

  getNetworkState() {
    const p = this.player;
    return {
      id: p.id,
      name: p.name,
      classId: p.classId,
      lv: p.lv,
      enhance: p.enhance,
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

  getZoneId() {
    const p = this.player;
    if (p.x >= 1620 && p.y <= 460 && this.boss.alive) return 'boss';
    if (p.x >= 1310) return 'field';
    return 'town';
  }

  getHudSnapshot() {
    const p = this.player;
    const now = Date.now();
    const zoneId = this.getZoneId();
    const shortZone = zoneId === 'boss' ? '熾天使祭壇' : zoneId === 'field' ? '彩虹草原' : '天使城廣場';
    return {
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
      gold: Math.floor(p.gold),
      stones: p.stones,
      scrolls: p.scrolls,
      redPotions: p.redPotions,
      bluePotions: p.bluePotions,
      gearBonus: p.gearBonus,
      enhance: p.enhance,
      autoBot: this.autoBot,
      sitting: p.action === 'sit',
      skillCooldowns: [...p.skillCooldowns],
      skillMaxCooldowns: [...p.skillMaxCooldowns],
      boss: {
        alive: this.boss.alive,
        hp: Math.max(0, Math.round(this.boss.hp)),
        maxHp: this.boss.maxHp,
        respawnSec: this.boss.alive ? 0 : Math.max(0, Math.ceil((this.boss.respawnAt - now) / 1000)),
      },
      onlineCount: 1 + this.remotePlayers.size,
      zoneId,
      zoneName: zoneId === 'boss' ? '熾天使祭壇（世界王）' : zoneId === 'field' ? '彩虹草原（5倍經驗區）' : '天使城．聖光廣場',
      shortZone,
    };
  }

  getMinimapData() {
    const remotes = [];
    for (const rp of this.remotePlayers.values()) {
      remotes.push({ x: rp.x, y: rp.y, name: rp.name });
    }
    return {
      worldW: WORLD_W,
      worldH: WORLD_H,
      self: { x: this.player.x, y: this.player.y },
      remotes,
      npcs: NPC_ORDER.map((id) => ({ id, x: STORY_NPCS[id].x, y: STORY_NPCS[id].y })),
      blacksmith: BLACKSMITH_POS,
      boss: { x: this.boss.x, y: this.boss.y, alive: this.boss.alive },
    };
  }

  // ----- 世界座標轉換與真實碰撞邊界 -----
  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: this.camera.x + (sx - this.viewW / 2) / this.cameraZoom,
      y: this.camera.y + (sy - this.viewH / 2) / this.cameraZoom,
    };
  }

  constrainPosition(x, y) {
    let nx = clamp(x, 220, WORLD_W - 65);
    let ny = clamp(y, 185, WORLD_H - 60);

    // 左上方主城牆與左側浮空雲海欄杆邊界
    if (nx < 1265) {
      if (ny < 295) ny = 295;
      if (ny > 845 && nx < 955) ny = 845;
      if (nx < 310 + Math.max(0, (ny - 420) * 0.16)) {
        nx = 310 + Math.max(0, (ny - 420) * 0.16);
      }
      if (nx < 415 && ny < 355) nx = 415;
    }

    // 廣場東側花圃與石牆阻擋：只保留【天使拱門】y∈[280,415] 及【東南石階】y∈[725,945]
    if (nx > 1250 && nx < 1395) {
      if (ny > 415 && ny < 725) {
        if (Math.abs(nx - 1250) < Math.abs(nx - 1395)) {
          nx = 1250;
        } else {
          nx = 1395;
        }
      }
      if (ny < 280) ny = 280;
    }

    // 草原北邊懸崖邊界
    if (nx >= 1395 && ny < 165) {
      ny = 165;
    }

    // 中央天使水晶噴泉嚴格橢圓碰撞滑行
    const { cx, cy, rx, ry } = FOUNTAIN_OBSTACLE;
    const dx = (nx - cx) / rx;
    const dy = (ny - cy) / ry;
    const d = Math.hypot(dx, dy);
    if (d < 1.0) {
      if (d < 0.001) {
        ny = cy + ry;
      } else {
        nx = cx + (dx / d) * rx;
        ny = cy + (dy / d) * ry;
      }
    }
    return { x: nx, y: ny };
  }

  _buildWaypoints(sx, sy, tx, ty, viaArchway = false) {
    const pts = [];
    const startPlaza = isInPlaza(sx, sy);
    const endPrairie = isInPrairie(tx, ty);
    const startPrairie = isInPrairie(sx, sy);
    const endPlaza = isInPlaza(tx, ty);

    const addBypassIfNeeded = (ax, ay, bx, by) => {
      const { cx, cy, rx, ry } = FOUNTAIN_OBSTACLE;
      if (segmentCrossesEllipse(ax, ay, bx, by, cx, cy, rx * 0.96, ry * 0.96)) {
        const northY = cy - ry - 32;
        const southY = cy + ry + 32;
        const northCost = dist(ax, ay, cx, northY) + dist(cx, northY, bx, by);
        const southCost = dist(ax, ay, cx, southY) + dist(cx, southY, bx, by);
        const midY = northCost <= southCost ? northY : southY;
        pts.push({ x: cx + (ax < cx ? -100 : 100), y: midY });
        pts.push({ x: cx + (bx < cx ? -100 : 100), y: midY });
      }
    };

    if (startPlaza && endPrairie) {
      const useArch = viaArchway || sy < 560 || ty < 520;
      const entry = useArch ? ARCHWAY_WEST : STAIRS_WEST;
      const exit = useArch ? ARCHWAY_EAST : STAIRS_EAST;
      addBypassIfNeeded(sx, sy, entry.x, entry.y);
      pts.push(entry, exit);
      pts.push({ x: tx, y: ty });
      return pts;
    }

    if (startPrairie && endPlaza) {
      const useArch = viaArchway || sy < 560 || ty < 520;
      const entry = useArch ? ARCHWAY_EAST : STAIRS_EAST;
      const exit = useArch ? ARCHWAY_WEST : STAIRS_WEST;
      pts.push(entry, exit);
      addBypassIfNeeded(exit.x, exit.y, tx, ty);
      pts.push({ x: tx, y: ty });
      return pts;
    }

    addBypassIfNeeded(sx, sy, tx, ty);
    pts.push({ x: tx, y: ty });
    return pts;
  }

  startAutoPath(wx, wy, options = {}) {
    const dest = this.constrainPosition(wx, wy);
    this.selectedTargetId = null;
    this.autoBot = false;
    if (this.player.action === 'sit') this.player.action = 'idle';
    this.pathQueue = this._buildWaypoints(this.player.x, this.player.y, dest.x, dest.y, Boolean(options.viaArchway));
    this.pathOnArrive = options.onArrive || null;
    this.clickRing = { x: dest.x, y: dest.y, age: 0, maxAge: 0.72 };
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  moveToWorldPoint(wx, wy, showRing = true) {
    const pt = this.constrainPosition(wx, wy);
    this.pathQueue = this._buildWaypoints(this.player.x, this.player.y, pt.x, pt.y, false);
    this.pathOnArrive = null;
    this.player.targetX = pt.x;
    this.player.targetY = pt.y;
    if (this.player.action === 'sit') this.player.action = 'idle';
    if (showRing) {
      this.clickRing = { x: pt.x, y: pt.y, age: 0, maxAge: 0.65 };
    }
    this.cb.onStateSync?.(this.getNetworkState(), false);
  }

  handleWorldClick(clientX, clientY) {
    const wp = this.screenToWorld(clientX, clientY);
    this.audio?.unlock();

    // 1. 點擊三位廣場 NPC（莉莉絲／賽巴斯／鐵匠阿福）
    for (const npcId of NPC_ORDER) {
      const npc = STORY_NPCS[npcId];
      if (dist(wp.x, wp.y, npc.x, npc.y - 46) < 58) {
        this.selectedTargetId = null;
        this.audio?.playClick();
        if (dist(this.player.x, this.player.y, npc.x, npc.y) < 135) {
          this.cb.onNpcInteract?.(npcId);
        } else {
          this.startAutoPath(npc.x - 52, npc.y + 32, {
            viaArchway: true,
            onArrive: () => this.cb.onNpcInteract?.(npcId),
          });
        }
        return;
      }
    }

    // 2. 點擊掉落物撿取
    for (const d of this.drops) {
      if (dist(wp.x, wp.y, d.x, d.y - 12) < 34) {
        if (dist(this.player.x, this.player.y, d.x, d.y) < 100) {
          this.collectDrop(d);
        } else {
          this.moveToWorldPoint(d.x, d.y, true);
        }
        return;
      }
    }

    // 3. 點擊世界王
    if (this.boss.alive && dist(wp.x, wp.y, this.boss.x, this.boss.y - 68) < 96) {
      this.selectedTargetId = this.boss.id;
      this.pathQueue = [];
      this.pathOnArrive = null;
      if (this.player.action === 'sit') this.player.action = 'idle';
      this.audio?.playClick();
      this.spawnRingVfx(this.boss.x, this.boss.y, '#ff5f6d', 76);
      return;
    }

    // 4. 點擊一般怪物
    for (const m of this.mobs) {
      if (!m.alive) continue;
      if (dist(wp.x, wp.y, m.x, m.y - 28) < 48) {
        this.selectedTargetId = m.id;
        this.pathQueue = [];
        this.pathOnArrive = null;
        if (this.player.action === 'sit') this.player.action = 'idle';
        this.audio?.playClick();
        this.spawnRingVfx(m.x, m.y, '#ffe066', 38);
        return;
      }
    }

    // 5. 點擊地面移動（自動繞過噴水池）
    this.selectedTargetId = null;
    this.moveToWorldPoint(wp.x, wp.y, true);
  }

  getTargetEntityById(id) {
    if (!id) return null;
    if (id === this.boss.id) return this.boss.alive ? this.boss : null;
    return this.mobs.find((m) => m.id === id && m.alive) || null;
  }

  findNearestEnemy(preferRange = 9999) {
    let best = null;
    let bestD = preferRange;
    for (const m of this.mobs) {
      if (!m.alive) continue;
      const d = dist(this.player.x, this.player.y, m.x, m.y);
      if (d < bestD) { bestD = d; best = m; }
    }
    if (this.boss.alive) {
      const bd = dist(this.player.x, this.player.y, this.boss.x, this.boss.y);
      if (bd < bestD && (this.player.lv >= 4 || bd < 280)) {
        best = this.boss;
      }
    }
    return best;
  }

  spaceAction() {
    const nearDrop = this.drops.find((d) => dist(this.player.x, this.player.y, d.x, d.y) < 90);
    if (nearDrop) {
      this.collectDrop(nearDrop);
      return;
    }
    let target = this.getTargetEntityById(this.selectedTargetId);
    if (!target) {
      target = this.findNearestEnemy(this.player.range + 180);
      if (target) this.selectedTargetId = target.id;
    }
    if (target) {
      const d = dist(this.player.x, this.player.y, target.x, target.y);
      if (d <= this.player.range + (target.type === 'angel_king' ? 56 : 18)) {
        this.performBasicAttack(target);
      } else {
        this.moveToWorldPoint(target.x, target.y, false);
      }
    } else {
      this.performBasicAttack(null);
    }
  }

  useSkill(idx) {
    if (!this.inGame || this.dialogueActive) return;
    this.audio?.unlock();
    const cls = CLASSES[this.player.classId] || CLASSES.maid;
    const sk = cls.skills[idx];
    if (!sk) return;
    if (this.player.skillCooldowns[idx] > 0) return;
    if (this.player.mp < sk.mpCost) {
      this.spawnFloatingText(this.player.x, this.player.y - 110, 'MP 不足！', '#6cc8ff', 16);
      return;
    }

    this.player.mp -= sk.mpCost;
    this.player.skillCooldowns[idx] = sk.cooldown;
    this.player.skillMaxCooldowns[idx] = sk.cooldown;
    if (this.player.action === 'sit') this.player.action = 'idle';

    if (sk.healPct) {
      const heal = Math.round(this.player.maxHp * sk.healPct);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.audio?.playSkill('heal');
      this.spawnSkillVfx('heal', this.player.x, this.player.y, this.player.x, this.player.y, 76);
      this.spawnFloatingText(this.player.x, this.player.y - 108, `+${heal} HP`, '#6aff9a', 20);
      this.cb.onHudUpdate?.(this.getHudSnapshot());
      return;
    }

    let target = this.getTargetEntityById(this.selectedTargetId);
    if (!target) {
      target = this.findNearestEnemy(this.player.range + 220);
      if (target) this.selectedTargetId = target.id;
    }

    const tx = target ? target.x : this.player.x + this.player.facing * 90;
    const ty = target ? target.y : this.player.y;
    const dx = tx - this.player.x;
    const dy = ty - this.player.y;
    const dlen = Math.hypot(dx, dy) || 1;
    this.player.attackDirX = dx / dlen;
    this.player.attackDirY = dy / dlen;
    this.player.facing = dx >= 0 ? 1 : -1;
    this.player.attackAnim = 0.28;
    this.player.action = 'attack';
    this.player.attackCooldown = Math.max(this.player.attackCooldown, 0.35);

    this.audio?.playSkill(sk.vfxType);
    this.spawnSkillVfx(sk.vfxType, this.player.x, this.player.y - 44, tx, ty - 28, Math.round(sk.aoeRadius * 0.68));

    const radius = sk.aoeRadius * 0.72 + 28;
    let hitAny = false;
    const allTargets = [...this.mobs.filter((m) => m.alive)];
    if (this.boss.alive) allTargets.push(this.boss);

    for (const m of allTargets) {
      const bonus = m.type === 'angel_king' ? 56 : 16;
      if (dist(tx, ty, m.x, m.y) <= radius + bonus) {
        this.applyDamageToEnemy(m, sk.dmgMult, idx === 3 ? 0.15 : 0.05);
        hitAny = true;
      }
    }

    if (hitAny && idx === 3) {
      this.addScreenShake(0.2, 5.2);
    }
    this.cb.onStateSync?.(this.getNetworkState(), true);
  }

  performBasicAttack(target) {
    if (this.player.attackCooldown > 0) return;
    if (this.player.action === 'sit') this.player.action = 'idle';

    const tx = target ? target.x : this.player.x + this.player.facing * 75;
    const ty = target ? target.y : this.player.y;
    const dx = tx - this.player.x;
    const dy = ty - this.player.y;
    const len = Math.hypot(dx, dy) || 1;
    this.player.attackDirX = dx / len;
    this.player.attackDirY = dy / len;
    this.player.facing = dx >= 0 ? 1 : -1;
    this.player.attackAnim = 0.22;
    this.player.attackCooldown = this.player.classId === 'gunner' ? 0.42 : 0.56;
    this.player.action = 'attack';

    this.audio?.playAttack(this.player.classId);

    if (this.player.classId === 'mage') {
      this.spawnSkillVfx('magic_star', this.player.x, this.player.y - 44, tx, ty - 26, 40);
    } else if (this.player.classId === 'gunner') {
      this.spawnSkillVfx('bullet_twin', this.player.x, this.player.y - 42, tx, ty - 28, 34);
    } else {
      this.spawnSkillVfx('slash_basic', this.player.x, this.player.y - 42, tx, ty - 28, 52);
    }

    if (target) {
      this.applyDamageToEnemy(target, 1.0, 0);
    }
    this.cb.onStateSync?.(this.getNetworkState(), true);
  }

  applyDamageToEnemy(enemy, dmgMult = 1.0, bonusCrit = 0) {
    const variance = 0.88 + Math.random() * 0.24;
    const isCrit = Math.random() < Math.min(0.88, this.player.crit + bonusCrit);
    const dmg = Math.max(1, Math.round(this.player.atk * dmgMult * variance * (isCrit ? 1.85 : 1.0)));

    enemy.hurtFlash = 0.16;
    this.audio?.playHit(isCrit);

    if (isCrit) {
      this.addScreenShake(0.14, 3.8);
      this.spawnFloatingText(enemy.x + (Math.random() - 0.5) * 26, enemy.y - (enemy.type === 'angel_king' ? 148 : 80), 'CRITICAL!', '#ff4c5b', 16, true);
      this.spawnFloatingText(enemy.x + (Math.random() - 0.5) * 20, enemy.y - (enemy.type === 'angel_king' ? 128 : 62), `${dmg}`, '#ffd84d', 26, true);
    } else {
      this.spawnFloatingText(enemy.x + (Math.random() - 0.5) * 24, enemy.y - (enemy.type === 'angel_king' ? 128 : 64), `${dmg}`, '#ffffff', 19, false);
    }

    this.spawnHitSpark(enemy.x, enemy.y - (enemy.type === 'angel_king' ? 68 : 28), isCrit ? '#ffd84d' : '#c6f1ff', isCrit ? 10 : 5);

    if (enemy.type === 'angel_king') {
      if (!enemy.alive) return;
      enemy.contributed = true;
      enemy.hp = Math.max(0, enemy.hp - dmg);
      this.cb.onDamageBoss?.(dmg);
      if (enemy.hp <= 0) {
        this.handleBossDefeated(true);
      }
      return;
    }

    enemy.aggro = true;
    enemy.hp -= dmg;
    if (enemy.hp <= 0) {
      this.killMob(enemy);
    }
  }

  killMob(mob) {
    if (!mob.alive) return;
    mob.alive = false;
    mob.respawnTimer = 6.0;
    mob.aggro = false;
    if (this.selectedTargetId === mob.id) this.selectedTargetId = null;

    const def = MOBS[mob.type];
    this.gainExp(def.exp);
    this.spawnHitSpark(mob.x, mob.y - 26, '#fff4b0', 14);
    this.cb.onMobKilled?.(mob.type);

    const goldVal = Math.round(def.goldRange[0] + Math.random() * (def.goldRange[1] - def.goldRange[0]));
    this.spawnDrop('gold', mob.x, mob.y, goldVal, '金幣袋');
    if (Math.random() < 0.72) this.spawnDrop('stone', mob.x, mob.y, 1, '祝福強化石');
    if (Math.random() < 0.42) this.spawnDrop(Math.random() < 0.55 ? 'red' : 'blue', mob.x, mob.y, 2, '藥水');
    if (Math.random() < 0.24) this.spawnDrop('scroll', mob.x, mob.y, 1, '防爆守護卷');
    if (Math.random() < 0.16) this.spawnDrop('gear', mob.x, mob.y, 5, '職業神裝');
  }

  spawnDrop(kind, ox, oy, value, label) {
    const angle = Math.random() * Math.PI * 2;
    const rad = 22 + Math.random() * 44;
    const dest = this.constrainPosition(ox + Math.cos(angle) * rad, oy + Math.sin(angle) * rad * 0.65);
    const isRare = kind === 'scroll' || kind === 'gear';
    this.drops.push({
      id: this.nextDropId++,
      kind,
      value,
      label,
      x: ox,
      y: oy,
      startX: ox,
      startY: oy,
      destX: dest.x,
      destY: dest.y,
      t: 0,
      age: 0,
      rarity: kind === 'gear' ? 'gold' : kind === 'scroll' ? 'purple' : 'normal',
    });
    this.audio?.playDrop(isRare);
  }

  collectDrop(drop) {
    const idx = this.drops.indexOf(drop);
    if (idx === -1) return;
    this.drops.splice(idx, 1);
    this.audio?.playPickup();

    if (drop.kind === 'gold') {
      this.player.gold += drop.value;
      this.spawnFloatingText(this.player.x, this.player.y - 98, `+${drop.value} G`, '#ffd84d', 15);
      this.cb.onSystemLog?.(`拾獲【金幣袋】+${drop.value}G`);
    } else if (drop.kind === 'stone') {
      this.player.stones += drop.value;
      this.spawnFloatingText(this.player.x, this.player.y - 98, `+${drop.value} 強化石`, '#8ce5ff', 15);
      this.cb.onSystemLog?.(`拾獲【祝福強化石】×${drop.value}`);
    } else if (drop.kind === 'scroll') {
      this.player.scrolls += drop.value;
      this.spawnFloatingText(this.player.x, this.player.y - 102, `★ 防爆守護卷 +${drop.value}`, '#e1a8ff', 17, true);
      this.cb.onSystemLog?.(`★ 稀有掉寶！拾獲【防爆守護卷】×${drop.value}`);
    } else if (drop.kind === 'gear') {
      this.player.gearBonus += drop.value;
      this.recomputeStats(false);
      this.spawnFloatingText(this.player.x, this.player.y - 106, `✦ 神裝 +${drop.value} 攻`, '#ffe670', 18, true);
      this.cb.onSystemLog?.(`✦ 傳說掉寶！獲得【職業神裝】攻擊力 +${drop.value}`);
    } else if (drop.kind === 'red') {
      this.player.redPotions += drop.value;
      this.spawnFloatingText(this.player.x, this.player.y - 96, `+${drop.value} 紅水`, '#ff9494', 14);
    } else if (drop.kind === 'blue') {
      this.player.bluePotions += drop.value;
      this.spawnFloatingText(this.player.x, this.player.y - 96, `+${drop.value} 藍水`, '#94d0ff', 14);
    }

    this.cb.onSave?.(this.getSaveSnapshot());
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  grantRewards(rewards) {
    if (!rewards) return;
    if (rewards.gold) this.player.gold += rewards.gold;
    if (rewards.stones) this.player.stones += rewards.stones;
    if (rewards.scrolls) this.player.scrolls += rewards.scrolls;
    if (rewards.redPotions) this.player.redPotions += rewards.redPotions;
    if (rewards.bluePotions) this.player.bluePotions += rewards.bluePotions;
    if (rewards.titleUnlocked) this.player.title = rewards.titleUnlocked;
    if (rewards.minLevel && this.player.lv < rewards.minLevel) {
      this.player.lv = rewards.minLevel;
      this.player.exp = 0;
      this.recomputeStats(true);
      this.player.levelUpTimer = 2.4;
      this.audio?.playLevelUp();
      this.spawnFloatingText(this.player.x, this.player.y - 118, 'LEVEL UP!!', '#ffe66d', 24, true);
      this.spawnSkillVfx('levelup', this.player.x, this.player.y, this.player.x, this.player.y, 100);
    } else if (rewards.exp) {
      this.gainExp(rewards.exp);
    }
    this.audio?.playQuestComplete();
    this.cb.onSave?.(this.getSaveSnapshot());
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  gainExp(amount) {
    this.player.exp += amount;
    let leveled = false;
    while (this.player.exp >= this.player.expMax) {
      this.player.exp -= this.player.expMax;
      this.player.lv += 1;
      this.recomputeStats(true);
      leveled = true;
    }
    if (leveled) {
      this.player.levelUpTimer = 2.4;
      this.audio?.playLevelUp();
      this.spawnFloatingText(this.player.x, this.player.y - 118, 'LEVEL UP!!', '#ffe66d', 24, true);
      this.spawnSkillVfx('levelup', this.player.x, this.player.y, this.player.x, this.player.y, 100);
      this.cb.onSystemLog?.(`✨ 恭喜升級至 Lv.${this.player.lv}！HP/MP 已回滿！`);
      if (this.player.lv % 5 === 0) {
        this.cb.onBroadcast?.(`【賀電】${this.player.name} 達成 Lv.${this.player.lv}！聖光照耀天使城！`);
      }
      this.cb.onStateSync?.(this.getNetworkState(), true);
    }
    this.cb.onSave?.(this.getSaveSnapshot());
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  handleBossDefeated(triggerBroadcast = false) {
    if (!this.boss.alive) return;
    this.boss.alive = false;
    this.boss.hp = 0;
    this.boss.respawnAt = Date.now() + MOBS.angel_king.respawnSeconds * 1000;
    if (this.selectedTargetId === this.boss.id) this.selectedTargetId = null;

    this.audio?.playBossDefeat();
    this.addScreenShake(0.35, 7);
    this.spawnHitSpark(this.boss.x, this.boss.y - 68, '#ffe066', 24);
    this.spawnSkillVfx('holy_burst', this.boss.x, this.boss.y - 54, this.boss.x, this.boss.y - 54, 180);

    if (this.boss.contributed) {
      this.boss.contributed = false;
      this.player.gold += 3000;
      this.player.stones += 5;
      this.player.scrolls += 2;
      this.gainExp(MOBS.angel_king.exp);
      this.spawnDrop('gear', this.boss.x, this.boss.y, 10, '熾天使神裝');
      this.spawnDrop('scroll', this.boss.x, this.boss.y, 1, '防爆守護卷');
      this.cb.onSystemLog?.('👑 參與討伐「黃金熾天使波利王」！獲 2800 EXP、3000G、強化石×5、防爆卷×2！');
      this.cb.onSave?.(this.getSaveSnapshot());
      this.cb.onBossQuestDefeated?.();
    }

    if (triggerBroadcast) {
      this.cb.onBroadcast?.(`【世界王捷報】黃金熾天使波利王已被擊敗！${this.player.name} 等勇士榮耀凱旋，45 秒後重生！`);
    }
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  syncBossFromNetwork(bossState) {
    if (!bossState) return;
    const prevAlive = this.boss.alive;
    this.boss.maxHp = bossState.maxHp || MOBS.angel_king.maxHp;
    this.boss.hp = Math.max(0, Math.min(this.boss.maxHp, bossState.hp ?? this.boss.maxHp));
    this.boss.respawnAt = bossState.respawnAt || 0;

    if (bossState.alive && !prevAlive) {
      this.boss.alive = true;
      this.boss.contributed = false;
      this.cb.onSystemLog?.('👑 黃金熾天使波利王 已於「熾天使祭壇」降臨！');
    } else if (!bossState.alive && prevAlive) {
      this.handleBossDefeated(false);
    } else {
      this.boss.alive = Boolean(bossState.alive);
    }
  }

  useRedPotion() {
    this.audio?.unlock();
    if (this.player.redPotions <= 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 98, '紅水用完！', '#ff8c8c', 15);
      return false;
    }
    if (this.player.hp >= this.player.maxHp) return false;
    this.player.redPotions -= 1;
    const heal = Math.round(this.player.maxHp * 0.55);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.audio?.playPotion();
    this.spawnFloatingText(this.player.x, this.player.y - 102, `+${heal} HP`, '#ff6e7f', 18);
    this.cb.onSave?.(this.getSaveSnapshot());
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  useBluePotion() {
    this.audio?.unlock();
    if (this.player.bluePotions <= 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 98, '藍水用完！', '#88d4ff', 15);
      return false;
    }
    if (this.player.mp >= this.player.maxMp) return false;
    this.player.bluePotions -= 1;
    const heal = Math.round(this.player.maxMp * 0.65);
    this.player.mp = Math.min(this.player.maxMp, this.player.mp + heal);
    this.audio?.playPotion();
    this.spawnFloatingText(this.player.x, this.player.y - 102, `+${heal} MP`, '#69c6ff', 18);
    this.cb.onSave?.(this.getSaveSnapshot());
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  toggleSit() {
    this.audio?.playClick();
    this.pathQueue = [];
    this.pathOnArrive = null;
    if (this.player.action === 'sit') {
      this.player.action = 'idle';
    } else {
      this.player.action = 'sit';
      this.player.targetX = this.player.x;
      this.player.targetY = this.player.y;
      this.selectedTargetId = null;
      this.autoBot = false;
    }
    this.cb.onStateSync?.(this.getNetworkState(), true);
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  toggleAutoBot() {
    this.autoBot = !this.autoBot;
    this.audio?.unlock();
    this.audio?.playClick();
    this.pathQueue = [];
    this.pathOnArrive = null;
    if (this.autoBot && this.player.action === 'sit') {
      this.player.action = 'idle';
    }
    this.spawnFloatingText(
      this.player.x,
      this.player.y - 106,
      this.autoBot ? '自動掛機啟動！' : '自動掛機關閉',
      this.autoBot ? '#ffe66d' : '#d8e8ff',
      17,
      this.autoBot,
    );
    this.cb.onSystemLog?.(this.autoBot ? '🤖 已開啟自動掛機：自動尋怪、放技、撿寶、低血飲水！' : '🤖 已關閉自動掛機。');
    this.cb.onHudUpdate?.(this.getHudSnapshot());
  }

  showChatBubble(text) {
    this.player.chatText = text;
    this.player.chatTimer = 5.5;
    this.cb.onStateSync?.(this.getNetworkState(), true);
  }

  showEmote(icon) {
    this.player.emoteIcon = icon;
    this.player.emoteTimer = 3.2;
    this.audio?.playEmote();
    this.cb.onStateSync?.(this.getNetworkState(), true);
  }

  applyForgeOutcome({ newEnhance, goldCost, stoneCost, scrollUsed, success, protectedFail }) {
    this.player.gold = Math.max(0, this.player.gold - goldCost);
    this.player.stones = Math.max(0, this.player.stones - stoneCost);
    if (scrollUsed) this.player.scrolls = Math.max(0, this.player.scrolls - 1);
    this.player.enhance = newEnhance;
    this.recomputeStats(false);

    if (success) {
      this.spawnSkillVfx('levelup', this.player.x, this.player.y, this.player.x, this.player.y, newEnhance >= 10 ? 128 : 84);
      this.spawnFloatingText(this.player.x, this.player.y - 114, `強化 +${newEnhance} 成功!`, '#ffe66d', 21, true);
    } else if (protectedFail) {
      this.spawnFloatingText(this.player.x, this.player.y - 110, '守護卷抵銷爆裝!', '#d9a4ff', 19, true);
    } else {
      this.addScreenShake(0.28, 6);
      this.spawnFloatingText(this.player.x, this.player.y - 110, '💥 強化失敗歸零', '#ff6470', 20, true);
    }
    this.cb.onSave?.(this.getSaveSnapshot());
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    this.cb.onStateSync?.(this.getNetworkState(), true);
  }

  updateRemotePlayers(playersMap) {
    const aliveIds = new Set();
    for (const [id, data] of Object.entries(playersMap || {})) {
      if (!data || id === this.player.id) continue;
      aliveIds.add(id);
      const existing = this.remotePlayers.get(id);
      if (!existing) {
        this.remotePlayers.set(id, {
          ...data,
          renderX: data.x ?? PLAYER_SPAWN.x,
          renderY: data.y ?? PLAYER_SPAWN.y,
          walkPhase: 0,
        });
      } else {
        Object.assign(existing, data);
      }
    }
    for (const id of this.remotePlayers.keys()) {
      if (!aliveIds.has(id)) this.remotePlayers.delete(id);
    }
  }

  removeRemotePlayer(id) {
    this.remotePlayers.delete(id);
  }

  addScreenShake(duration, mag) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  spawnFloatingText(x, y, text, color = '#fff', size = 19, boldPop = false) {
    this.floatingTexts.push({
      x, y, text, color, size, boldPop,
      age: 0,
      maxAge: boldPop ? 1.25 : 0.95,
      vy: boldPop ? -56 : -44,
    });
  }

  spawnRingVfx(x, y, color, radius) {
    this.vfxList.push({ kind: 'ring', x, y, color, radius, age: 0, maxAge: 0.42 });
  }

  spawnHitSpark(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 120;
      this.vfxList.push({
        kind: 'spark',
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 24,
        size: 2.2 + Math.random() * 3.2,
        color,
        age: 0,
        maxAge: 0.3 + Math.random() * 0.22,
      });
    }
  }

  spawnSkillVfx(vfxType, sx, sy, tx, ty, radius) {
    if (vfxType === 'heal' || vfxType === 'levelup') {
      this.vfxList.push({ kind: vfxType, x: tx, y: ty, radius: radius || 80, age: 0, maxAge: vfxType === 'levelup' ? 1.5 : 0.85 });
      return;
    }
    this.vfxList.push({
      kind: vfxType,
      sx, sy, x: tx, y: ty,
      radius: radius || 76,
      age: 0,
      maxAge: vfxType === 'meteor' || vfxType === 'vortex' ? 0.85 : 0.5,
    });
    if (vfxType === 'meteor' || vfxType === 'holy_burst' || vfxType === 'star_cross' || vfxType === 'frost_ring') {
      this.spawnHitSpark(tx, ty, vfxType === 'frost_ring' ? '#a0eeff' : '#ffe378', 14);
    }
  }

  // ----- 主更新迴圈 -----
  update(dt) {
    this.time += dt;
    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - dt);

    // 氛圍櫻花瓣與草原光點
    for (const pt of this.ambientParticles) {
      pt.phase += dt * 1.8;
      if (pt.kind === 'sakura') {
        pt.x += (pt.vx + Math.sin(pt.phase) * 14) * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;
        if (pt.y > WORLD_H + 16 || pt.x > 1420) {
          pt.x = Math.random() * 1240;
          pt.y = -16;
        }
      } else {
        pt.x += (pt.vx + Math.sin(pt.phase) * 8) * dt;
        pt.y += pt.vy * dt;
        if (pt.y < 140) {
          pt.y = 1080;
          pt.x = 1320 + Math.random() * 700;
        }
      }
    }

    // NPC 頭頂趣味氣泡輪播
    for (const npcId of NPC_ORDER) {
      const nb = this.npcBubbles[npcId];
      const def = STORY_NPCS[npcId];
      if (!nb || !def?.idleBubbles?.length) continue;
      if (nb.timer > 0) {
        nb.timer -= dt;
      } else {
        nb.nextIn -= dt;
        if (nb.nextIn <= 0) {
          nb.idx = (nb.idx + 1) % def.idleBubbles.length;
          nb.text = def.idleBubbles[nb.idx];
          nb.timer = 4.2;
          nb.nextIn = 6.5 + Math.random() * 4.5;
        }
      }
    }

    if (!this.inGame) {
      this.camera.x = 760 + Math.sin(this.time * 0.22) * 75;
      this.camera.y = 540 + Math.cos(this.time * 0.18) * 35;
      return;
    }

    const p = this.player;
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);
    p.attackAnim = Math.max(0, p.attackAnim - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);
    p.levelUpTimer = Math.max(0, p.levelUpTimer - dt);
    p.chatTimer = Math.max(0, p.chatTimer - dt);
    p.emoteTimer = Math.max(0, p.emoteTimer - dt);
    for (let i = 0; i < 4; i++) {
      p.skillCooldowns[i] = Math.max(0, p.skillCooldowns[i] - dt);
    }

    // 切換 BGM 區域
    this.audio?.setBgmZone(this.getZoneId());

    // 自然／坐下回復
    if (p.action === 'sit') {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.085 * dt);
      p.mp = Math.min(p.maxMp, p.mp + p.maxMp * 0.14 * dt);
    } else {
      p.mp = Math.min(p.maxMp, p.mp + (4 + p.maxMp * 0.025) * dt);
      if (p.x < 1310) {
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.045 * dt);
      }
    }

    // 鍵盤移動（對話框開啟時暫停）
    let kx = 0;
    let ky = 0;
    if (!this.dialogueActive) {
      if (this.keys.has('w') || this.keys.has('arrowup')) ky -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) ky += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) kx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) kx += 1;
    }

    if (kx !== 0 || ky !== 0) {
      this.pathQueue = [];
      this.pathOnArrive = null;
      this.selectedTargetId = null;
      this.autoBot = false;
      const klen = Math.hypot(kx, ky);
      const clamped = this.constrainPosition(p.x + (kx / klen) * p.speed * dt, p.y + (ky / klen) * p.speed * dt);
      p.x = clamped.x;
      p.y = clamped.y;
      p.targetX = clamped.x;
      p.targetY = clamped.y;
      p.facing = kx >= 0 ? 1 : -1;
      p.action = 'walk';
      p.walkPhase += dt * 13;
    } else if (!this.dialogueActive && this.pathQueue.length > 0) {
      const wp = this.pathQueue[0];
      const d = dist(p.x, p.y, wp.x, wp.y);
      if (d <= 12) {
        this.pathQueue.shift();
        if (this.pathQueue.length === 0) {
          p.action = 'idle';
          const cb = this.pathOnArrive;
          this.pathOnArrive = null;
          if (cb) cb();
        }
      } else {
        this._stepToward(wp.x, wp.y, dt);
      }
    } else if (!this.dialogueActive && this.autoBot) {
      this._updateAutoBot(dt);
    } else if (!this.dialogueActive && this.selectedTargetId) {
      const target = this.getTargetEntityById(this.selectedTargetId);
      if (!target) {
        this.selectedTargetId = null;
      } else {
        const d = dist(p.x, p.y, target.x, target.y);
        const reach = p.range + (target.type === 'angel_king' ? 56 : 18);
        if (d > reach) {
          this._stepToward(target.x, target.y, dt);
        } else {
          p.targetX = p.x;
          p.targetY = p.y;
          if (p.attackCooldown <= 0) this.performBasicAttack(target);
        }
      }
    } else if (p.action === 'walk') {
      p.action = 'idle';
    }

    // 掉落物彈跳與磁吸撿取
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.age += dt;
      if (d.t < 1) {
        d.t = Math.min(1, d.t + dt * 2.8);
        d.x = d.startX + (d.destX - d.startX) * d.t;
        d.y = d.startY + (d.destY - d.startY) * d.t;
      }
      if (d.t >= 0.7 && dist(p.x, p.y, d.x, d.y) < 72) {
        this.collectDrop(d);
      } else if (d.age > 35) {
        this.drops.splice(i, 1);
      }
    }

    // 一般怪物更新與重生
    for (const m of this.mobs) {
      if (!m.alive) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          m.alive = true;
          m.hp = m.maxHp;
          m.x = m.homeX;
          m.y = m.homeY;
          m.aggro = false;
        }
        continue;
      }
      m.hurtFlash = Math.max(0, m.hurtFlash - dt);
      m.hopPhase += dt * (m.type === 'rabbit' ? 8.5 : 5.5);
      const def = MOBS[m.type];
      const spd = def.speed * 0.72;

      if (m.aggro && p.x >= 1340) {
        const dp = dist(m.x, m.y, p.x, p.y);
        if (dp > 310) {
          m.aggro = false;
        } else if (dp > 46) {
          const ang = Math.atan2(p.y - m.y, p.x - m.x);
          m.x = clamp(m.x + Math.cos(ang) * spd * 1.15 * dt, 1410, WORLD_W - 65);
          m.y = clamp(m.y + Math.sin(ang) * spd * 1.15 * dt, 340, WORLD_H - 70);
          m.facing = Math.cos(ang) >= 0 ? 1 : -1;
        } else {
          m.atkTimer -= dt;
          if (m.atkTimer <= 0) {
            m.atkTimer = 1.45;
            this._mobHitPlayer(def.atk);
          }
        }
      } else {
        m.patrolTimer -= dt;
        if (m.patrolTimer <= 0) {
          m.patrolTimer = 2.5 + Math.random() * 3.5;
          m.patrolX = clamp(m.homeX + (Math.random() - 0.5) * 140, 1430, WORLD_W - 85);
          m.patrolY = clamp(m.homeY + (Math.random() - 0.5) * 110, 395, WORLD_H - 85);
        }
        const dp = dist(m.x, m.y, m.patrolX, m.patrolY);
        if (dp > 8) {
          const ang = Math.atan2(m.patrolY - m.y, m.patrolX - m.x);
          m.x += Math.cos(ang) * spd * 0.55 * dt;
          m.y += Math.sin(ang) * spd * 0.55 * dt;
          m.facing = Math.cos(ang) >= 0 ? 1 : -1;
        }
      }
    }

    // 世界王
    const boss = this.boss;
    if (boss.alive) {
      boss.hopPhase += dt * 3.2;
      boss.hurtFlash = Math.max(0, boss.hurtFlash - dt);
      const db = dist(boss.x, boss.y, p.x, p.y);
      boss.facing = p.x >= boss.x ? 1 : -1;
      if (db < 185 && p.x > 1420) {
        boss.atkTimer -= dt;
        if (boss.atkTimer <= 0) {
          boss.atkTimer = 2.2;
          this._mobHitPlayer(MOBS.angel_king.atk);
          this.spawnRingVfx(boss.x, boss.y, '#ffd85e', 125);
        }
      }
    } else if (boss.respawnAt > 0 && Date.now() >= boss.respawnAt) {
      boss.alive = true;
      boss.hp = boss.maxHp;
      boss.contributed = false;
      this.cb.onBossRespawn?.();
      this.cb.onSystemLog?.('👑 黃金熾天使波利王 已在「熾天使祭壇」重生！');
    }

    // 遠端玩家平滑內插
    for (const rp of this.remotePlayers.values()) {
      const lx = (rp.x ?? rp.renderX) - rp.renderX;
      const ly = (rp.y ?? rp.renderY) - rp.renderY;
      const ld = Math.hypot(lx, ly);
      const lerp = Math.min(1, dt * 11);
      rp.renderX += lx * lerp;
      rp.renderY += ly * lerp;
      if (ld > 3 || rp.action === 'walk') {
        rp.walkPhase = (rp.walkPhase || 0) + dt * 12;
      }
    }

    // 飄字與 VFX
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.age += dt;
      ft.y += ft.vy * dt;
      ft.vy *= 0.94;
      if (ft.age >= ft.maxAge) this.floatingTexts.splice(i, 1);
    }
    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const v = this.vfxList[i];
      v.age += dt;
      if (v.kind === 'spark') {
        v.x += v.vx * dt;
        v.y += v.vy * dt;
        v.vy += 200 * dt;
      }
      if (v.age >= v.maxAge) this.vfxList.splice(i, 1);
    }
    if (this.clickRing) {
      this.clickRing.age += dt;
      if (this.clickRing.age >= this.clickRing.maxAge) this.clickRing = null;
    }

    // 平滑鏡頭跟隨與邊界夾緊
    const camLerp = Math.min(1, dt * 6.5);
    this.camera.x += (p.x - this.camera.x) * camLerp;
    this.camera.y += (p.y - 36 - this.camera.y) * camLerp;

    const halfWorldW = (this.viewW / 2) / this.cameraZoom;
    const halfWorldH = (this.viewH / 2) / this.cameraZoom;
    if (WORLD_W > halfWorldW * 2) {
      this.camera.x = clamp(this.camera.x, halfWorldW, WORLD_W - halfWorldW);
    } else {
      this.camera.x = WORLD_W / 2;
    }
    if (WORLD_H > halfWorldH * 2) {
      this.camera.y = clamp(this.camera.y, halfWorldH, WORLD_H - halfWorldH);
    } else {
      this.camera.y = WORLD_H / 2;
    }

    this.netSyncAccum += dt;
    if (this.netSyncAccum >= 0.085) {
      this.netSyncAccum = 0;
      this.cb.onStateSync?.(this.getNetworkState(), false);
    }
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.1) {
      this.hudSyncAccum = 0;
      this.cb.onHudUpdate?.(this.getHudSnapshot());
    }
  }

  _stepToward(tx, ty, dt) {
    const p = this.player;
    const dx = tx - p.x;
    const dy = ty - p.y;
    const d = Math.hypot(dx, dy);
    if (d < 1) return;
    const step = Math.min(d, p.speed * dt);
    const pt = this.constrainPosition(p.x + (dx / d) * step, p.y + (dy / d) * step);
    p.x = pt.x;
    p.y = pt.y;
    p.facing = dx >= 0 ? 1 : -1;
    p.action = 'walk';
    p.walkPhase += dt * 13;
  }

  _mobHitPlayer(rawAtk) {
    const p = this.player;
    const dmg = Math.max(4, Math.round(rawAtk * (0.85 + Math.random() * 0.3) - p.def * 0.45));
    p.hp = Math.max(1, p.hp - dmg);
    p.hurtFlash = 0.15;
    this.spawnFloatingText(p.x + (Math.random() - 0.5) * 16, p.y - 98, `-${dmg}`, '#ff8a95', 15);
    if (p.hp <= 15 && p.redPotions <= 0) {
      p.hp = p.maxHp;
      this.spawnFloatingText(p.x, p.y - 114, '女神聖光守護！', '#ffe675', 17, true);
    }
  }

  _updateAutoBot(dt) {
    const p = this.player;
    if (p.hp / p.maxHp < 0.55 && p.redPotions > 0) this.useRedPotion();
    if (p.mp / p.maxMp < 0.25 && p.bluePotions > 0) this.useBluePotion();

    // 如果還在廣場，自動經天使拱門跑出彩虹草原！
    if (isInPlaza(p.x, p.y)) {
      this.startAutoPath(1580, 650, { viaArchway: true });
      this.autoBot = true;
      return;
    }

    const nearDrop = this.drops.find((d) => dist(p.x, p.y, d.x, d.y) < 170 && d.t >= 0.6);
    if (nearDrop) {
      this._stepToward(nearDrop.x, nearDrop.y, dt);
      return;
    }

    let target = this.getTargetEntityById(this.selectedTargetId);
    if (!target) {
      target = this.findNearestEnemy(9999);
      if (target) this.selectedTargetId = target.id;
    }
    if (!target) return;

    const d = dist(p.x, p.y, target.x, target.y);
    const reach = p.range + (target.type === 'angel_king' ? 56 : 16);
    if (d > reach) {
      this._stepToward(target.x, target.y, dt);
    } else {
      const cls = CLASSES[p.classId];
      if (p.hp / p.maxHp < 0.68 && p.skillCooldowns[2] <= 0 && p.mp >= cls.skills[2].mpCost) {
        this.useSkill(2);
      } else if (p.skillCooldowns[3] <= 0 && p.mp >= cls.skills[3].mpCost) {
        this.useSkill(3);
      } else if (p.skillCooldowns[1] <= 0 && p.mp >= cls.skills[1].mpCost) {
        this.useSkill(1);
      } else if (p.skillCooldowns[0] <= 0 && p.mp >= cls.skills[0].mpCost) {
        this.useSkill(0);
      } else if (p.attackCooldown <= 0) {
        this.performBasicAttack(target);
      }
    }
  }

  // ----- 渲染迴圈 -----
  render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 夢幻天空與草地背景漸層（手機豎屏邊緣柔和銜接，絕無黑邊或生硬色塊）
    const skyBg = ctx.createLinearGradient(0, 0, 0, this.viewH);
    skyBg.addColorStop(0, '#9dd5f7');
    skyBg.addColorStop(0.5, '#cdebfb');
    skyBg.addColorStop(1, '#84c17a');
    ctx.fillStyle = skyBg;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      sx = (Math.random() - 0.5) * this.shakeMag * 2;
      sy = (Math.random() - 0.5) * this.shakeMag * 2;
    }

    ctx.translate(this.viewW / 2 + sx, this.viewH / 2 + sy);
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    // 1. 世界地圖
    const mapImg = this.assets.map_angel_city;
    if (mapImg) {
      ctx.drawImage(mapImg, 0, 0, WORLD_W, WORLD_H);
    }

    // 2. 噴水池微弱藍水晶水光閃爍、世界王祭壇、鐵匠暖光、自動尋路光點
    this._drawFountainGlints(ctx);
    this._drawBossAltar(ctx);
    this._drawForgeGlow(ctx);
    this._drawAutoPathTrail(ctx);
    if (this.clickRing) this._drawClickRing(ctx, this.clickRing);

    // 3. Y-Sorting 實體清單
    const renderList = [];
    for (const npcId of NPC_ORDER) {
      const npc = STORY_NPCS[npcId];
      renderList.push({ y: npc.y, draw: () => this._drawNpc(ctx, npc) });
    }
    for (const d of this.drops) {
      renderList.push({ y: d.y, draw: () => this._drawDrop(ctx, d) });
    }
    for (const m of this.mobs) {
      if (m.alive) renderList.push({ y: m.y, draw: () => this._drawMob(ctx, m) });
    }
    if (this.boss.alive) {
      renderList.push({ y: this.boss.y, draw: () => this._drawBoss(ctx) });
    }
    for (const rp of this.remotePlayers.values()) {
      renderList.push({
        y: rp.renderY,
        draw: () => this._drawCharacter(ctx, {
          x: rp.renderX, y: rp.renderY, facing: rp.facing || 1,
          classId: rp.classId || 'maid', name: rp.name || '冒險者',
          lv: rp.lv || 1, enhance: rp.enhance || 0, action: rp.action || 'idle',
          walkPhase: rp.walkPhase || 0, attackAnim: 0, hurtFlash: 0,
          levelUpTimer: 0, chatText: rp.chatText || '', emoteIcon: rp.emoteIcon || '',
          isLocal: false,
        }),
      });
    }
    if (this.inGame) {
      renderList.push({ y: this.player.y, draw: () => this._drawCharacter(ctx, { ...this.player, isLocal: true }) });
    }

    renderList.sort((a, b) => a.y - b.y);
    for (const item of renderList) item.draw();

    // 4. VFX、飄字與前景櫻花瓣
    this._drawVfxLayer(ctx);
    this._drawFloatingTexts(ctx);
    this._drawAmbientParticles(ctx);

    ctx.restore();
  }

  _drawFountainGlints(ctx) {
    ctx.save();
    for (const g of this.fountainGlints) {
      const a = 0.25 + Math.max(0, Math.sin(this.time * g.spd + g.phase)) * 0.65;
      ctx.globalAlpha = a;
      ctx.fillStyle = '#d4f6ff';
      ctx.beginPath();
      ctx.arc(g.x, g.y, 2.2 + a * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBossAltar(ctx) {
    const { x, y } = BOSS_ALTAR_POS;
    ctx.save();
    ctx.translate(x, y + 4);
    ctx.scale(1, 0.56);
    ctx.rotate(this.time * 0.45);
    const pulse = 0.68 + Math.sin(this.time * 2.5) * 0.2;
    ctx.strokeStyle = this.boss.alive ? `rgba(255, 215, 92, ${pulse})` : 'rgba(200, 225, 255, 0.42)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(0, 0, 102, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 82, 0, Math.PI * 2);
    ctx.stroke();
    for (let s = 0; s < 2; s++) {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + (s * Math.PI) / 3;
        const px = Math.cos(a) * 80;
        const py = Math.sin(a) * 80;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawForgeGlow(ctx) {
    const { x, y } = BLACKSMITH_POS;
    ctx.save();
    const g = ctx.createRadialGradient(x, y - 6, 8, x, y - 6, 76);
    g.addColorStop(0, 'rgba(255, 200, 95, 0.4)');
    g.addColorStop(0.55, 'rgba(255, 165, 70, 0.14)');
    g.addColorStop(1, 'rgba(255, 165, 70, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y - 4, 76, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const ph = (this.time * 0.9 + i * 0.65) % 1;
      const fx = x - 18 + Math.sin(this.time * 2 + i) * 18;
      const fy = y - 10 - ph * 58;
      ctx.globalAlpha = 1 - ph;
      ctx.fillStyle = i % 2 === 0 ? '#ffe57a' : '#ff9848';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.2 * (1 - ph * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawAutoPathTrail(ctx) {
    if (!this.pathQueue.length) return;
    ctx.save();
    let ax = this.player.x;
    let ay = this.player.y;
    for (const wp of this.pathQueue) {
      const d = dist(ax, ay, wp.x, wp.y);
      const count = Math.max(1, Math.floor(d / 42));
      for (let i = 1; i <= count; i++) {
        const t = i / count;
        const px = ax + (wp.x - ax) * t;
        const py = ay + (wp.y - ay) * t;
        ctx.fillStyle = `rgba(115, 238, 255, ${0.42 + 0.35 * Math.sin(this.time * 7 - i)})`;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ax = wp.x;
      ay = wp.y;
    }
    ctx.restore();
  }

  _drawClickRing(ctx, ring) {
    const p = ring.age / ring.maxAge;
    ctx.save();
    ctx.translate(ring.x, ring.y);
    ctx.scale(1, 0.56);
    ctx.strokeStyle = `rgba(92, 224, 255, ${1 - p})`;
    ctx.lineWidth = 3.2 * (1 - p * 0.4);
    ctx.beginPath();
    ctx.arc(0, 0, 8 + p * 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.9})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, 4 + p * 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawNpc(ctx, npc) {
    const { x, y, id, spriteKey, name } = npc;
    const img = this.assets[spriteKey];
    const bob = Math.sin(this.time * 2.4 + x * 0.01) * 1.6;
    const targetH = 92;

    // 腳底陰影
    ctx.save();
    ctx.fillStyle = 'rgba(42, 34, 48, 0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y, 24, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (img) {
      const dw = targetH * (img.width / img.height);
      ctx.drawImage(img, x - dw / 2, y - targetH + bob, dw, targetH);
    }

    // 精準頭頂名稱標籤（留足高度避免遮擋帽子）
    let topY = y - targetH + bob - 11;
    ctx.font = 'bold 11.5px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    const label = id === 'blacksmith' ? '⚒️ 鐵匠阿福' : name;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(42, 28, 16, 0.88)';
    ctx.strokeText(label, x, topY);
    ctx.fillStyle = id === 'blacksmith' ? '#ffe08a' : '#d8f6ff';
    ctx.fillText(label, x, topY);
    topY -= 14;

    // 企近鐵匠阿福顯示發光 [點擊衝裝]
    const nearPlayer = this.inGame && dist(this.player.x, this.player.y, x, y) < 170;
    if (id === 'blacksmith' && nearPlayer) {
      const hint = '[點擊衝裝]';
      const hw = ctx.measureText(hint).width + 14;
      ctx.fillStyle = 'rgba(255, 244, 194, 0.94)';
      ctx.strokeStyle = '#d49022';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(x - hw / 2, topY - 14, hw, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5c3102';
      ctx.font = 'bold 10.5px "Noto Sans TC", sans-serif';
      ctx.fillText(hint, x, topY - 1);
      topY -= 22;
    }

    // 任務金色跳動 [!] / [?] 標記
    const marker = this.cb.getNpcMarker?.(id);
    if (marker) {
      const mb = Math.abs(Math.sin(this.time * 5.2)) * 7;
      ctx.fillStyle = marker === '!' ? '#ffe14f' : '#7ef0ff';
      ctx.strokeStyle = '#6b3800';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(x, topY - 10 - mb, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#522200';
      ctx.font = '900 15px "Noto Sans TC", sans-serif';
      ctx.fillText(marker, x, topY - 4.5 - mb);
      topY -= 26;
    }

    // NPC 頭頂趣味氣泡（非對話中顯示）
    const nb = this.npcBubbles[id];
    if (nb && nb.timer > 0 && !this.dialogueActive && !(id === 'blacksmith' && nearPlayer && marker)) {
      ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
      const tw = ctx.measureText(nb.text).width + 16;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.strokeStyle = '#7bb9df';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x - tw / 2, topY - 22, tw, 22, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#2d4057';
      ctx.fillText(nb.text, x, topY - 7);
    }

    ctx.restore();
  }

  _drawSeraphWings(ctx, x, y, t) {
    const flap = Math.sin(t * 4.2) * 0.16;
    ctx.save();
    ctx.translate(x, y - 54);
    ctx.scale(0.62, 0.62);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(-0.18 + flap);
      ctx.shadowColor = 'rgba(255, 224, 128, 0.95)';
      ctx.shadowBlur = 16;
      const grad = ctx.createLinearGradient(0, 0, 92, -45);
      grad.addColorStop(0, 'rgba(255, 252, 232, 0.94)');
      grad.addColorStop(0.55, 'rgba(255, 232, 160, 0.78)');
      grad.addColorStop(1, 'rgba(210, 242, 255, 0.45)');
      ctx.fillStyle = grad;
      ctx.strokeStyle = 'rgba(232, 186, 78, 0.85)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.quadraticCurveTo(38, -58, 96, -64);
      ctx.quadraticCurveTo(78, -32, 92, -26);
      ctx.quadraticCurveTo(64, -12, 74, -4);
      ctx.quadraticCurveTo(46, 2, 54, 12);
      ctx.quadraticCurveTo(28, 12, 8, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(8, 10);
      ctx.quadraticCurveTo(36, 4, 72, 24);
      ctx.quadraticCurveTo(52, 26, 56, 38);
      ctx.quadraticCurveTo(34, 34, 10, 22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  _drawEnhanceAura(ctx, x, y, enhance) {
    if (enhance < 5) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, 0.46);
    const col = enhance >= 9 ? 'rgba(202, 118, 255, 0.68)' : enhance >= 7 ? 'rgba(255, 215, 92, 0.74)' : 'rgba(92, 218, 255, 0.68)';
    ctx.strokeStyle = col;
    ctx.lineWidth = enhance >= 7 ? 3.8 : 2.8;
    ctx.beginPath();
    ctx.arc(0, 0, enhance >= 7 ? 38 : 30, 0, Math.PI * 2);
    ctx.stroke();
    if (enhance >= 7) {
      ctx.rotate(this.time * 1.4);
      ctx.setLineDash([8, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, 45, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();

    if (enhance >= 9) {
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const ph = (this.time * 1.4 + i * 0.37) % 1;
        const px = x + Math.sin(this.time * 3 + i * 2.1) * 22;
        const py = y - 10 - ph * 86;
        ctx.globalAlpha = (1 - ph) * 0.85;
        ctx.fillStyle = enhance >= 10 && i % 2 === 0 ? '#ffe87c' : '#c678ff';
        ctx.beginPath();
        ctx.arc(px, py, 3.6 * (1 - ph * 0.45), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  _drawCharacter(ctx, c) {
    const cls = CLASSES[c.classId] || CLASSES.maid;
    const img = this.assets[cls.spriteKey];
    const isWalking = c.action === 'walk';
    const isSitting = c.action === 'sit';
    const hop = isWalking ? Math.abs(Math.sin(c.walkPhase)) * 7 : 0;
    const squat = isSitting ? 10 : 0;
    const targetH = 92;

    this._drawEnhanceAura(ctx, c.x, c.y, c.enhance || 0);

    // 腳底陰影
    const shScale = clamp(1 - hop * 0.028, 0.72, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(38, 34, 52, 0.26)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 24 * shScale, 8.5 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (isSitting) {
      ctx.save();
      const pulse = 0.45 + Math.sin(this.time * 3.5) * 0.25;
      ctx.translate(c.x, c.y);
      ctx.scale(1, 0.48);
      ctx.strokeStyle = `rgba(112, 224, 255, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 32 + Math.sin(this.time * 3) * 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if ((c.enhance || 0) >= 10) {
      this._drawSeraphWings(ctx, c.x, c.y - hop + squat * 0.6, this.time);
    }

    let scaleX = 1;
    let scaleY = 1;
    let tilt = 0;
    let lungeX = 0;
    let lungeY = 0;
    if (isWalking) {
      const sq = Math.sin(c.walkPhase * 2) * 0.045;
      scaleX = 1 + sq;
      scaleY = 1 - sq;
      tilt = Math.sin(c.walkPhase) * 0.055;
    } else if (isSitting) {
      scaleX = 1.06;
      scaleY = 0.87;
    } else {
      const br = Math.sin(this.time * 2.8 + (c.isLocal ? 0 : 1.5)) * 0.018;
      scaleX = 1 - br;
      scaleY = 1 + br;
    }
    if (c.attackAnim > 0) {
      const ap = Math.sin((c.attackAnim / 0.28) * Math.PI);
      lungeX = (c.attackDirX || 0) * ap * 16;
      lungeY = (c.attackDirY || 0) * ap * 8;
      scaleX *= 1.06;
      scaleY *= 0.96;
    }

    ctx.save();
    ctx.translate(c.x + lungeX, c.y - hop + squat + lungeY);
    ctx.rotate(tilt);
    ctx.scale((c.facing || 1) * scaleX, scaleY);
    if (c.hurtFlash > 0) ctx.filter = 'brightness(1.38)';
    if (img) {
      const dw = targetH * (img.width / img.height);
      ctx.drawImage(img, -dw / 2, -targetH, dw, targetH);
    }
    ctx.restore();

    if (c.levelUpTimer > 0) {
      const alpha = Math.min(1, c.levelUpTimer / 0.8);
      ctx.save();
      const grad = ctx.createLinearGradient(c.x, c.y - 240, c.x, c.y + 8);
      grad.addColorStop(0, 'rgba(255, 240, 145, 0)');
      grad.addColorStop(0.5, `rgba(255, 232, 118, ${alpha * 0.48})`);
      grad.addColorStop(1, `rgba(255, 255, 220, ${alpha * 0.72})`);
      ctx.fillStyle = grad;
      ctx.fillRect(c.x - 36, c.y - 240, 72, 248);
      ctx.restore();
    }

    // 精準計算帽尖上方安全 Y 軸偏移（永遠高過魔法帽帽尖 12–14px）
    const spriteTopY = c.y - hop + squat - targetH * scaleY;
    const headY = spriteTopY - 12;
    const enhTag = (c.enhance || 0) > 0 ? ` +${c.enhance}` : '';
    const nameLabel = `Lv.${c.lv} ${c.name}${enhTag}`;

    ctx.save();
    ctx.font = 'bold 11.5px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(38, 28, 36, 0.88)';
    ctx.strokeText(nameLabel, c.x, headY);
    ctx.fillStyle = c.enhance >= 10 ? '#ffe985' : c.isLocal ? '#d8fbff' : '#fff7e6';
    ctx.fillText(nameLabel, c.x, headY);

    let bubbleY = headY - 15;
    if (c.chatText) {
      ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
      const shown = c.chatText.length > 22 ? `${c.chatText.slice(0, 22)}…` : c.chatText;
      const tw = ctx.measureText(shown).width + 18;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = '#7bb9df';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(c.x - tw / 2, bubbleY - 22, tw, 22, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.fillText(shown, c.x, bubbleY - 7);
      bubbleY -= 28;
    }

    if (c.emoteIcon) {
      const eb = Math.sin(this.time * 10) * 3;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = '#e5bd62';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(c.x, bubbleY - 15 + eb, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '18px sans-serif';
      ctx.fillText(c.emoteIcon, c.x, bubbleY - 9 + eb);
    }
    ctx.restore();
  }

  _drawMob(ctx, m) {
    const def = MOBS[m.type];
    const img = this.assets[def.spriteKey];
    const isTarget = this.selectedTargetId === m.id;
    const targetH = m.type === 'rabbit' ? 62 : 56;
    const hop = Math.abs(Math.sin(m.hopPhase)) * (m.type === 'rabbit' ? 10 : 6);
    const sq = Math.sin(m.hopPhase * 2) * 0.06;

    if (isTarget) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.scale(1, 0.5);
      ctx.rotate(this.time * 2.5);
      ctx.strokeStyle = '#ffdf5e';
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = 'rgba(34, 42, 30, 0.24)';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, 22 * (1 - hop * 0.015), 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(m.x, m.y - hop);
    ctx.scale(m.facing * (1 + sq), 1 - sq);
    if (m.hurtFlash > 0) ctx.filter = 'brightness(1.7)';
    if (img) {
      const dw = targetH * (img.width / img.height);
      ctx.drawImage(img, -dw / 2, -targetH, dw, targetH);
    }
    ctx.restore();

    const topY = m.y - targetH - hop - 10;
    ctx.save();
    ctx.font = 'bold 10.5px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(32, 26, 26, 0.85)';
    ctx.strokeText(`Lv.${def.lv} ${def.name}`, m.x, topY);
    ctx.fillStyle = '#fff5d8';
    ctx.fillText(`Lv.${def.lv} ${def.name}`, m.x, topY);
    if (m.hp < m.maxHp || isTarget) {
      const bw = 48;
      const pct = clamp(m.hp / m.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(28, 20, 28, 0.78)';
      ctx.fillRect(m.x - bw / 2 - 1, topY + 3, bw + 2, 5.5);
      ctx.fillStyle = '#ff6070';
      ctx.fillRect(m.x - bw / 2, topY + 4, bw * pct, 3.5);
    }
    ctx.restore();
  }

  _drawBoss(ctx) {
    const b = this.boss;
    const img = this.assets.mob_angel_king;
    const targetH = 148;
    const hover = Math.sin(b.hopPhase) * 10;
    const isTarget = this.selectedTargetId === b.id;

    ctx.save();
    const g = ctx.createRadialGradient(b.x, b.y - 72 - hover, 18, b.x, b.y - 72 - hover, 108);
    g.addColorStop(0, 'rgba(255, 240, 150, 0.45)');
    g.addColorStop(1, 'rgba(255, 220, 90, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 72 - hover, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (isTarget) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(1, 0.5);
      ctx.rotate(-this.time * 1.8);
      ctx.strokeStyle = '#ff5964';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 78, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.fillStyle = 'rgba(42, 34, 24, 0.28)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 56, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(b.x, b.y - hover);
    ctx.scale(b.facing * (1 + Math.sin(b.hopPhase * 2) * 0.03), 1 - Math.sin(b.hopPhase * 2) * 0.03);
    if (b.hurtFlash > 0) ctx.filter = 'brightness(1.55)';
    if (img) {
      const dw = targetH * (img.width / img.height);
      ctx.drawImage(img, -dw / 2, -targetH, dw, targetH);
    }
    ctx.restore();

    ctx.save();
    ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.2;
    ctx.strokeStyle = 'rgba(65, 22, 16, 0.9)';
    const lbl = `👑 ${b.name}`;
    ctx.strokeText(lbl, b.x, b.y - targetH - 12 - hover);
    ctx.fillStyle = '#ffe26a';
    ctx.fillText(lbl, b.x, b.y - targetH - 12 - hover);
    ctx.restore();
  }

  _drawDrop(ctx, d) {
    const bounce = d.t < 1 ? Math.sin(d.t * Math.PI) * 38 : Math.abs(Math.sin(this.time * 4 + d.id)) * 3;
    ctx.save();
    if (d.rarity === 'gold' || d.rarity === 'purple') {
      const col = d.rarity === 'gold' ? '255, 218, 92' : '212, 128, 255';
      const grad = ctx.createLinearGradient(d.x, d.y - 125, d.x, d.y + 4);
      grad.addColorStop(0, `rgba(${col}, 0)`);
      grad.addColorStop(0.55, `rgba(${col}, 0.35)`);
      grad.addColorStop(1, `rgba(${col}, 0.85)`);
      ctx.fillStyle = grad;
      ctx.fillRect(d.x - 11, d.y - 125, 22, 128);
    }
    ctx.fillStyle = 'rgba(30, 30, 30, 0.22)';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, 10, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const icons = { gold: '💰', stone: '💎', scroll: '📜', gear: '⚔️', red: '🧪', blue: '🔹' };
    ctx.font = '18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(icons[d.kind] || '✨', d.x, d.y - 5 - bounce);

    ctx.font = 'bold 9.5px "Noto Sans TC", sans-serif';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = 'rgba(20, 20, 28, 0.85)';
    ctx.strokeText(d.label, d.x, d.y - 24 - bounce);
    ctx.fillStyle = d.rarity === 'gold' ? '#ffe66e' : d.rarity === 'purple' ? '#e7adff' : '#ffffff';
    ctx.fillText(d.label, d.x, d.y - 24 - bounce);
    ctx.restore();
  }

  _drawVfxLayer(ctx) {
    for (const v of this.vfxList) {
      const p = v.age / v.maxAge;
      const alpha = 1 - p;
      ctx.save();
      if (v.kind === 'ring') {
        ctx.translate(v.x, v.y);
        ctx.scale(1, 0.56);
        ctx.strokeStyle = v.color;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 12 + v.radius * p, 0, Math.PI * 2);
        ctx.stroke();
      } else if (v.kind === 'spark') {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = v.color;
        ctx.beginPath();
        ctx.arc(v.x, v.y, v.size * (1 - p * 0.5), 0, Math.PI * 2);
        ctx.fill();
      } else if (v.kind === 'slash_basic' || v.kind === 'slash_cyan' || v.kind === 'slash_gold' || v.kind === 'thrust_gold') {
        const ang = Math.atan2(v.y - v.sy, v.x - v.sx);
        ctx.translate(v.x, v.y);
        ctx.rotate(ang);
        ctx.globalAlpha = alpha;
        const col = v.kind === 'slash_gold' || v.kind === 'thrust_gold' ? '#ffe066' : '#8ef0ff';
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 12;
        ctx.lineWidth = 7 * (1 - p * 0.6);
        ctx.beginPath();
        ctx.arc(-14, 0, v.radius * (0.55 + p * 0.35), -1.1, 1.1);
        ctx.stroke();
      } else if (v.kind === 'bullet_twin' || v.kind === 'bullet_fan' || v.kind === 'bullet_storm') {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#d9fcff';
        ctx.shadowColor = '#66e2ff';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 3;
        const count = v.kind === 'bullet_storm' ? 8 : v.kind === 'bullet_fan' ? 5 : 2;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) / 2) * 14;
          ctx.beginPath();
          ctx.moveTo(v.sx, v.sy);
          ctx.lineTo(v.x + spread, v.y + (i % 2 === 0 ? -spread * 0.35 : spread * 0.35));
          ctx.stroke();
        }
      } else if (v.kind === 'frost_ring' || v.kind === 'vortex' || v.kind === 'holy_burst' || v.kind === 'star_cross' || v.kind === 'magic_star' || v.kind === 'meteor') {
        ctx.translate(v.x, v.y);
        ctx.globalAlpha = alpha;
        const col = v.kind === 'frost_ring' ? '#8ce9ff' : v.kind === 'vortex' ? '#f5a8ff' : v.kind === 'meteor' ? '#ffb357' : '#ffe478';
        ctx.fillStyle = col;
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 16;
        ctx.save();
        ctx.scale(1, 0.56);
        ctx.lineWidth = 3.8;
        ctx.beginPath();
        ctx.arc(0, 0, v.radius * (0.35 + p * 0.72), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        if (v.kind === 'star_cross' || v.kind === 'holy_burst') {
          ctx.fillRect(-12 * alpha, -170, 24 * alpha, 185);
        }
        if (v.kind === 'meteor') {
          for (let i = 0; i < 4; i++) {
            ctx.beginPath();
            ctx.arc((i - 1.5) * 32, -180 * (1 - p) + (i % 2) * 20, 11 * (1 - p * 0.3), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (v.kind === 'heal' || v.kind === 'levelup') {
        ctx.globalAlpha = alpha;
        ctx.translate(v.x, v.y);
        ctx.scale(1, 0.5);
        ctx.strokeStyle = v.kind === 'levelup' ? '#ffe66e' : '#7dffa9';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, 20 + v.radius * p, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawFloatingTexts(ctx) {
    for (const ft of this.floatingTexts) {
      const p = ft.age / ft.maxAge;
      const alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      const scale = ft.boldPop && p < 0.16 ? 1 + (0.16 - p) * 2.2 : 1;
      ctx.save();
      ctx.translate(ft.x, ft.y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `900 ${ft.size}px "Noto Sans TC", "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = ft.boldPop ? 4.8 : 3.6;
      ctx.strokeStyle = '#381e20';
      ctx.strokeText(ft.text, 0, 0);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }
  }

  _drawAmbientParticles(ctx) {
    ctx.save();
    for (const pt of this.ambientParticles) {
      if (pt.kind === 'sakura') {
        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.fillStyle = 'rgba(255, 198, 218, 0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const pulse = 0.4 + Math.sin(pt.phase * 1.5) * 0.4;
        ctx.fillStyle = `rgba(255, 250, 178, ${pulse})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
