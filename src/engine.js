/**
 * src/engine.js
 * 天使風色幻想 Web — 2.5D 渲染引擎與 5 倍私服爽感玩法核心
 *
 * 包含：
 * - 3072×1728 大世界地圖（天使城安全區／鐵匠阿福／彩虹草原／世界王祭壇）
 * - Y-Sorting 深度排序與單圖 Q 彈 2.5D 動態演出（壓扁拉伸、腳底陰影縮放、左右翻轉、坐下回魔光環）
 * - 滑鼠／觸控點擊地面移動、鎖定怪物、WASD、1-4／F1-F4 放招、Space 普攻／執裝
 * - 一鍵私服內掛（自動尋怪、放技、撿寶、自動飲水）
 * - 5 倍經驗升級聖光柱、滿地噴寶光柱、多人共享世界王「黃金熾天使波利王」
 * - 強化視覺光效（+5 藍光／+7 金環／+9 紫炎／+10 會拍翼的發光熾天使之翼）
 */

import { CLASSES, MOBS } from './assetManifest.js';

export const WORLD_W = 3072;
export const WORLD_H = 1728;

// 地圖關鍵座標（對齊 map_angel_city.jpg 1024×576 × 3）
export const FOUNTAIN_OBSTACLE = { cx: 1105, cy: 790, rx: 285, ry: 220 };
export const PLAYER_SPAWN = { x: 1090, y: 1185 };
export const BLACKSMITH_POS = { x: 1625, y: 605 };
export const BOSS_ALTAR_POS = { x: 2680, y: 390 };

const PRAIRIE_SPAWNS = [
  { type: 'slime', x: 2140, y: 740 },
  { type: 'slime', x: 2280, y: 840 },
  { type: 'slime', x: 2160, y: 1020 },
  { type: 'slime', x: 2370, y: 1120 },
  { type: 'slime', x: 2240, y: 1360 },
  { type: 'slime', x: 2470, y: 1470 },
  { type: 'rabbit', x: 2560, y: 770 },
  { type: 'rabbit', x: 2740, y: 880 },
  { type: 'rabbit', x: 2610, y: 1040 },
  { type: 'rabbit', x: 2820, y: 1180 },
  { type: 'rabbit', x: 2740, y: 1390 },
  { type: 'rabbit', x: 2440, y: 630 },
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
  return { maxHp, maxMp, atk, def, crit, range: cls.baseStats.range, speed: cls.baseStats.speed };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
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
    this.camera = { x: PLAYER_SPAWN.x, y: PLAYER_SPAWN.y };
    this.shakeTime = 0;
    this.shakeMag = 0;

    this.time = 0;
    this.lastTs = 0;
    this.rafId = null;
    this.running = false;
    this.inGame = false;

    this.keys = new Set();
    this.pointerDownPos = null;
    this.clickRing = null;

    // 玩家本體狀態
    this.player = {
      id: 'local',
      name: '天使旅人',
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
      range: 135,
      speed: 245,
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
      action: 'idle', // idle | walk | attack | sit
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

    this.autoBot = false;
    this.selectedTargetId = null;
    this.openForgeOnArrive = false;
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
      lastSpawnTag: 1,
    };

    this.drops = [];
    this.floatingTexts = [];
    this.vfxList = [];
    this.ambientParticles = [];
    this.nextDropId = 1;
    this.netSyncAccum = 0;
    this.hudSyncAccum = 0;
    this.mobAttackAggroTimer = 0;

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
    // 天使城粉紅櫻花瓣
    for (let i = 0; i < 36; i++) {
      this.ambientParticles.push({
        kind: 'sakura',
        x: Math.random() * 1900,
        y: Math.random() * WORLD_H,
        vx: 14 + Math.random() * 20,
        vy: 18 + Math.random() * 22,
        size: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 2.4,
        phase: Math.random() * Math.PI * 2,
      });
    }
    // 彩虹草原陽光螢光點
    for (let i = 0; i < 32; i++) {
      this.ambientParticles.push({
        kind: 'pollen',
        x: 1850 + Math.random() * 1200,
        y: 220 + Math.random() * 1400,
        vx: -8 + Math.random() * 16,
        vy: -10 - Math.random() * 12,
        size: 2.5 + Math.random() * 3.5,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  _bindEvents() {
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);

    this._onKeyDown = (e) => {
      if (!this.inGame) return;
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
      if (!this.inGame) return;
      if (e.button !== undefined && e.button !== 0) return;
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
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

    const cls = CLASSES[this.player.classId];
    this.player.skillMaxCooldowns = cls.skills.map((s) => s.cooldown);
    this.player.skillCooldowns = [0, 0, 0, 0];

    this.recomputeStats(true);
    this.inGame = true;
    this.camera.x = this.player.x;
    this.camera.y = this.player.y;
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

  getHudSnapshot() {
    const p = this.player;
    const now = Date.now();
    return {
      name: p.name,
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
      zoneName: p.x < 1940 ? '天使城．聖光廣場（5倍經驗分流）' : p.x > 2480 && p.y < 600 ? '熾天使祭壇高地（世界王）' : '彩虹草原（5倍經驗刷怪區）',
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
      blacksmith: BLACKSMITH_POS,
      boss: { x: this.boss.x, y: this.boss.y, alive: this.boss.alive },
    };
  }

  // ----- 世界座標與碰撞 -----
  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: this.camera.x - this.viewW / 2 + sx,
      y: this.camera.y - this.viewH / 2 + sy,
    };
  }

  constrainPosition(x, y) {
    let nx = clamp(x, 260, WORLD_W - 110);
    let ny = clamp(y, 260, WORLD_H - 95);

    // 左側浮空雲海邊界避免走進虛空
    if (nx < 520 && ny > 1060) {
      nx = Math.max(nx, 520 - (1420 - ny) * 0.45);
    }
    if (nx < 430 && ny < 540) {
      nx = Math.max(nx, 430);
    }

    // 中央天使水晶噴泉橢圓碰撞滑行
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

  moveToWorldPoint(wx, wy, showRing = true) {
    const pt = this.constrainPosition(wx, wy);
    this.player.targetX = pt.x;
    this.player.targetY = pt.y;
    if (this.player.action === 'sit') {
      this.player.action = 'idle';
    }
    if (showRing) {
      this.clickRing = { x: pt.x, y: pt.y, age: 0, maxAge: 0.65 };
    }
    this.cb.onStateSync?.(this.getNetworkState(), false);
  }

  handleWorldClick(clientX, clientY) {
    const wp = this.screenToWorld(clientX, clientY);
    this.audio?.unlock();

    // 1. 點擊鐵匠阿福
    if (dist(wp.x, wp.y, BLACKSMITH_POS.x, BLACKSMITH_POS.y - 68) < 92) {
      this.selectedTargetId = null;
      this.audio?.playClick();
      if (dist(this.player.x, this.player.y, BLACKSMITH_POS.x, BLACKSMITH_POS.y) < 175) {
        this.cb.onOpenForge?.();
      } else {
        this.openForgeOnArrive = true;
        this.moveToWorldPoint(BLACKSMITH_POS.x - 95, BLACKSMITH_POS.y + 60, true);
      }
      return;
    }
    this.openForgeOnArrive = false;

    // 2. 點擊掉落物直接撿取／走近
    for (const d of this.drops) {
      if (dist(wp.x, wp.y, d.x, d.y - 16) < 42) {
        if (dist(this.player.x, this.player.y, d.x, d.y) < 130) {
          this.collectDrop(d);
        } else {
          this.moveToWorldPoint(d.x, d.y, true);
        }
        return;
      }
    }

    // 3. 點擊世界王
    if (this.boss.alive && dist(wp.x, wp.y, this.boss.x, this.boss.y - 95) < 145) {
      this.selectedTargetId = this.boss.id;
      if (this.player.action === 'sit') this.player.action = 'idle';
      this.audio?.playClick();
      this.spawnRingVfx(this.boss.x, this.boss.y, '#ff5f6d', 110);
      return;
    }

    // 4. 點擊一般怪物
    for (const m of this.mobs) {
      if (!m.alive) continue;
      if (dist(wp.x, wp.y, m.x, m.y - 46) < 68) {
        this.selectedTargetId = m.id;
        if (this.player.action === 'sit') this.player.action = 'idle';
        this.audio?.playClick();
        this.spawnRingVfx(m.x, m.y, '#ffe066', 58);
        return;
      }
    }

    // 5. 點擊地面移動（關閉自動鎖定或取消原目標）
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
      if (bd < bestD && (this.player.lv >= 4 || bd < 420)) {
        best = this.boss;
      }
    }
    return best;
  }

  // ----- 玩家操作指令 -----
  spaceAction() {
    // 優先撿取附近掉落物
    const nearDrop = this.drops.find((d) => dist(this.player.x, this.player.y, d.x, d.y) < 120);
    if (nearDrop) {
      this.collectDrop(nearDrop);
      return;
    }
    let target = this.getTargetEntityById(this.selectedTargetId);
    if (!target) {
      target = this.findNearestEnemy(this.player.range + 220);
      if (target) this.selectedTargetId = target.id;
    }
    if (target) {
      const d = dist(this.player.x, this.player.y, target.x, target.y);
      if (d <= this.player.range + (target.type === 'angel_king' ? 75 : 22)) {
        this.performBasicAttack(target);
      } else {
        this.moveToWorldPoint(target.x, target.y, false);
      }
    } else {
      // 原地帥氣空揮
      this.performBasicAttack(null);
    }
  }

  useSkill(idx) {
    if (!this.inGame) return;
    const cls = CLASSES[this.player.classId] || CLASSES.maid;
    const sk = cls.skills[idx];
    if (!sk) return;
    if (this.player.skillCooldowns[idx] > 0) return;
    if (this.player.mp < sk.mpCost) {
      this.spawnFloatingText(this.player.x, this.player.y - 115, 'MP 不足！', '#6cc8ff', 18);
      return;
    }

    this.player.mp -= sk.mpCost;
    this.player.skillCooldowns[idx] = sk.cooldown;
    this.player.skillMaxCooldowns[idx] = sk.cooldown;
    if (this.player.action === 'sit') this.player.action = 'idle';

    // 治療／輔助技
    if (sk.healPct) {
      const heal = Math.round(this.player.maxHp * sk.healPct);
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
      this.audio?.playSkill('heal');
      this.spawnSkillVfx('heal', this.player.x, this.player.y, this.player.x, this.player.y, 110);
      this.spawnFloatingText(this.player.x, this.player.y - 120, `+${heal} HP`, '#6aff9a', 26);
      this.cb.onHudUpdate?.(this.getHudSnapshot());
      return;
    }

    let target = this.getTargetEntityById(this.selectedTargetId);
    if (!target) {
      target = this.findNearestEnemy(this.player.range + 280);
      if (target) this.selectedTargetId = target.id;
    }

    const tx = target ? target.x : this.player.x + this.player.facing * 120;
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
    this.spawnSkillVfx(sk.vfxType, this.player.x, this.player.y - 64, tx, ty - 42, sk.aoeRadius);

    // 範圍傷害結算
    const radius = sk.aoeRadius + 40;
    let hitAny = false;
    const allTargets = [...this.mobs.filter((m) => m.alive)];
    if (this.boss.alive) allTargets.push(this.boss);

    for (const m of allTargets) {
      const bonus = m.type === 'angel_king' ? 75 : 22;
      if (dist(tx, ty, m.x, m.y) <= radius + bonus) {
        this.applyDamageToEnemy(m, sk.dmgMult, idx === 3 ? 0.15 : 0.05);
        hitAny = true;
      }
    }

    if (hitAny && idx === 3) {
      this.addScreenShake(0.22, 6.5);
    }
    this.cb.onStateSync?.(this.getNetworkState(), true);
  }

  performBasicAttack(target) {
    if (this.player.attackCooldown > 0) return;
    if (this.player.action === 'sit') this.player.action = 'idle';

    const tx = target ? target.x : this.player.x + this.player.facing * 95;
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
      this.spawnSkillVfx('magic_star', this.player.x, this.player.y - 64, tx, ty - 40, 56);
    } else if (this.player.classId === 'gunner') {
      this.spawnSkillVfx('bullet_twin', this.player.x, this.player.y - 60, tx, ty - 42, 48);
    } else {
      this.spawnSkillVfx('slash_basic', this.player.x, this.player.y - 60, tx, ty - 42, 72);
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
      this.addScreenShake(0.14, 4.5);
      this.spawnFloatingText(enemy.x + (Math.random() - 0.5) * 36, enemy.y - (enemy.type === 'angel_king' ? 195 : 102), `CRITICAL!`, '#ff4c5b', 21, true);
      this.spawnFloatingText(enemy.x + (Math.random() - 0.5) * 28, enemy.y - (enemy.type === 'angel_king' ? 168 : 76), `${dmg}`, '#ffd84d', 36, true);
    } else {
      this.spawnFloatingText(enemy.x + (Math.random() - 0.5) * 32, enemy.y - (enemy.type === 'angel_king' ? 168 : 84), `${dmg}`, '#ffffff', 25, false);
    }

    this.spawnHitSpark(enemy.x, enemy.y - (enemy.type === 'angel_king' ? 95 : 44), isCrit ? '#ffd84d' : '#c6f1ff', isCrit ? 12 : 6);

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
    this.spawnHitSpark(mob.x, mob.y - 36, '#fff4b0', 16);

    // 5 倍爽感滿地噴寶！
    const goldVal = Math.round(def.goldRange[0] + Math.random() * (def.goldRange[1] - def.goldRange[0]));
    this.spawnDrop('gold', mob.x, mob.y, goldVal, '金幣袋');

    if (Math.random() < 0.72) {
      this.spawnDrop('stone', mob.x, mob.y, 1, '祝福強化石');
    }
    if (Math.random() < 0.42) {
      this.spawnDrop(Math.random() < 0.55 ? 'red' : 'blue', mob.x, mob.y, 2, '藥水');
    }
    if (Math.random() < 0.24) {
      this.spawnDrop('scroll', mob.x, mob.y, 1, '防爆守護卷');
    }
    if (Math.random() < 0.16) {
      this.spawnDrop('gear', mob.x, mob.y, 5, '職業神裝');
    }
  }

  spawnDrop(kind, ox, oy, value, label) {
    const angle = Math.random() * Math.PI * 2;
    const rad = 32 + Math.random() * 58;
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
      this.spawnFloatingText(this.player.x, this.player.y - 110, `+${drop.value} G`, '#ffd84d', 18);
      this.cb.onSystemLog?.(`拾獲【金幣袋】獲得 ${drop.value} 金幣`);
    } else if (drop.kind === 'stone') {
      this.player.stones += drop.value;
      this.spawnFloatingText(this.player.x, this.player.y - 110, `+${drop.value} 強化石`, '#8ce5ff', 19);
      this.cb.onSystemLog?.(`拾獲【祝福強化石】×${drop.value}`);
    } else if (drop.kind === 'scroll') {
      this.player.scrolls += drop.value;
      this.spawnFloatingText(this.player.x, this.player.y - 114, `★ 防爆守護卷 +${drop.value}`, '#e1a8ff', 21, true);
      this.cb.onSystemLog?.(`★ 稀有掉寶！拾獲【防爆守護卷】×${drop.value}`);
    } else if (drop.kind === 'gear') {
      this.player.gearBonus += drop.value;
      this.recomputeStats(false);
      this.spawnFloatingText(this.player.x, this.player.y - 120, `✦ 神裝 +${drop.value} 攻`, '#ffe670', 22, true);
      this.cb.onSystemLog?.(`✦ 傳說掉寶！獲得【職業神裝】永久攻擊力 +${drop.value}！`);
    } else if (drop.kind === 'red') {
      this.player.redPotions += drop.value;
      this.spawnFloatingText(this.player.x, this.player.y - 108, `+${drop.value} 紅水`, '#ff9494', 17);
    } else if (drop.kind === 'blue') {
      this.player.bluePotions += drop.value;
      this.spawnFloatingText(this.player.x, this.player.y - 108, `+${drop.value} 藍水`, '#94d0ff', 17);
    }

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
      this.spawnFloatingText(this.player.x, this.player.y - 145, 'LEVEL UP!!', '#ffe66d', 34, true);
      this.spawnSkillVfx('levelup', this.player.x, this.player.y, this.player.x, this.player.y, 145);
      this.cb.onSystemLog?.(`✨ 恭喜升級至 Lv.${this.player.lv}！HP/MP 已完全回復！`);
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
    this.addScreenShake(0.35, 8);
    this.spawnHitSpark(this.boss.x, this.boss.y - 95, '#ffe066', 28);
    this.spawnSkillVfx('holy_burst', this.boss.x, this.boss.y - 80, this.boss.x, this.boss.y - 80, 260);

    if (this.boss.contributed) {
      this.boss.contributed = false;
      this.player.gold += 3000;
      this.player.stones += 5;
      this.player.scrolls += 2;
      this.gainExp(MOBS.angel_king.exp);
      this.spawnDrop('gear', this.boss.x, this.boss.y, 10, '熾天使神裝');
      this.spawnDrop('scroll', this.boss.x, this.boss.y, 1, '防爆守護卷');
      this.cb.onSystemLog?.('👑 參與討伐「黃金熾天使波利王」！獲得 2800 EXP、3000G、強化石×5、防爆守護卷×2！');
      this.cb.onSave?.(this.getSaveSnapshot());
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
      this.cb.onSystemLog?.('👑 黃金熾天使波利王 已於「熾天使祭壇高地」降臨！');
    } else if (!bossState.alive && prevAlive) {
      this.handleBossDefeated(false);
    } else {
      this.boss.alive = Boolean(bossState.alive);
    }
  }

  useRedPotion() {
    if (this.player.redPotions <= 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 108, '紅水用完！', '#ff8c8c', 17);
      return false;
    }
    if (this.player.hp >= this.player.maxHp) return false;
    this.player.redPotions -= 1;
    const heal = Math.round(this.player.maxHp * 0.55);
    this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    this.audio?.playPotion();
    this.spawnFloatingText(this.player.x, this.player.y - 115, `+${heal} HP`, '#ff6e7f', 21);
    this.cb.onSave?.(this.getSaveSnapshot());
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  useBluePotion() {
    if (this.player.bluePotions <= 0) {
      this.spawnFloatingText(this.player.x, this.player.y - 108, '藍水用完！', '#88d4ff', 17);
      return false;
    }
    if (this.player.mp >= this.player.maxMp) return false;
    this.player.bluePotions -= 1;
    const heal = Math.round(this.player.maxMp * 0.65);
    this.player.mp = Math.min(this.player.maxMp, this.player.mp + heal);
    this.audio?.playPotion();
    this.spawnFloatingText(this.player.x, this.player.y - 115, `+${heal} MP`, '#69c6ff', 21);
    this.cb.onSave?.(this.getSaveSnapshot());
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    return true;
  }

  toggleSit() {
    this.audio?.playClick();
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
    this.audio?.playClick();
    if (this.autoBot && this.player.action === 'sit') {
      this.player.action = 'idle';
    }
    this.spawnFloatingText(
      this.player.x,
      this.player.y - 122,
      this.autoBot ? 'AUTO 內掛啟動！' : 'AUTO 內掛關閉',
      this.autoBot ? '#ffe66d' : '#d8e8ff',
      20,
      this.autoBot,
    );
    this.cb.onSystemLog?.(this.autoBot ? '🤖 已開啟【一鍵私服內掛】：自動尋怪、放技、撿寶、低血飲水！' : '🤖 已關閉內掛模式。');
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
      this.spawnSkillVfx('levelup', this.player.x, this.player.y, this.player.x, this.player.y, newEnhance >= 10 ? 190 : 120);
      this.spawnFloatingText(this.player.x, this.player.y - 135, `強化 +${newEnhance} 成功!`, '#ffe66d', 28, true);
    } else if (protectedFail) {
      this.spawnFloatingText(this.player.x, this.player.y - 130, '守護卷抵銷爆裝!', '#d9a4ff', 24, true);
    } else {
      this.addScreenShake(0.28, 7);
      this.spawnFloatingText(this.player.x, this.player.y - 130, '💥 強化失敗歸零', '#ff6470', 26, true);
    }
    this.cb.onSave?.(this.getSaveSnapshot());
    this.cb.onHudUpdate?.(this.getHudSnapshot());
    this.cb.onStateSync?.(this.getNetworkState(), true);
  }

  // ----- 遠端玩家同步 -----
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

  // ----- 視覺特效工廠 -----
  addScreenShake(duration, mag) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  spawnFloatingText(x, y, text, color = '#fff', size = 24, boldPop = false) {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      size,
      boldPop,
      age: 0,
      maxAge: boldPop ? 1.25 : 0.95,
      vy: boldPop ? -72 : -58,
    });
  }

  spawnRingVfx(x, y, color, radius) {
    this.vfxList.push({ kind: 'ring', x, y, color, radius, age: 0, maxAge: 0.42 });
  }

  spawnHitSpark(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 170;
      this.vfxList.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        size: 3 + Math.random() * 4.5,
        color,
        age: 0,
        maxAge: 0.32 + Math.random() * 0.25,
      });
    }
  }

  spawnSkillVfx(vfxType, sx, sy, tx, ty, radius) {
    if (vfxType === 'heal' || vfxType === 'levelup') {
      this.vfxList.push({ kind: vfxType, x: tx, y: ty, radius: radius || 110, age: 0, maxAge: vfxType === 'levelup' ? 1.5 : 0.85 });
      return;
    }
    this.vfxList.push({
      kind: vfxType,
      sx,
      sy,
      x: tx,
      y: ty,
      radius: radius || 110,
      age: 0,
      maxAge: vfxType === 'meteor' || vfxType === 'vortex' ? 0.85 : 0.5,
    });
    if (vfxType === 'meteor' || vfxType === 'holy_burst' || vfxType === 'star_cross' || vfxType === 'frost_ring') {
      this.spawnHitSpark(tx, ty, vfxType === 'frost_ring' ? '#a0eeff' : '#ffe378', 18);
    }
  }

  // ----- 主更新迴圈 -----
  update(dt) {
    this.time += dt;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }

    // 氛圍粒子永遠飄動（登入畫面背景都好靚）
    for (const pt of this.ambientParticles) {
      pt.phase += dt * 1.8;
      if (pt.kind === 'sakura') {
        pt.x += (pt.vx + Math.sin(pt.phase) * 18) * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.vrot * dt;
        if (pt.y > WORLD_H + 20 || pt.x > 2050) {
          pt.x = Math.random() * 1700;
          pt.y = -20;
        }
      } else {
        pt.x += (pt.vx + Math.sin(pt.phase) * 10) * dt;
        pt.y += pt.vy * dt;
        if (pt.y < 180) {
          pt.y = 1600;
          pt.x = 1850 + Math.random() * 1200;
        }
      }
    }

    if (!this.inGame) {
      // 登入畫面緩慢欣賞噴泉與草原
      this.camera.x = 1140 + Math.sin(this.time * 0.22) * 120;
      this.camera.y = 850 + Math.cos(this.time * 0.18) * 55;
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

    // 自然／坐下回血回魔
    if (p.action === 'sit') {
      p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.085 * dt);
      p.mp = Math.min(p.maxMp, p.mp + p.maxMp * 0.14 * dt);
    } else {
      p.mp = Math.min(p.maxMp, p.mp + (4 + p.maxMp * 0.025) * dt);
      if (p.x < 1940) {
        // 天使城安全區柔和回復
        p.hp = Math.min(p.maxHp, p.hp + p.maxHp * 0.045 * dt);
      }
    }

    // 鍵盤 WASD／方向鍵控制
    let kx = 0;
    let ky = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) ky -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) ky += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) kx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) kx += 1;

    if (kx !== 0 || ky !== 0) {
      const klen = Math.hypot(kx, ky);
      const nx = p.x + (kx / klen) * p.speed * dt;
      const ny = p.y + (ky / klen) * p.speed * dt;
      const clamped = this.constrainPosition(nx, ny);
      p.x = clamped.x;
      p.y = clamped.y;
      p.targetX = clamped.x;
      p.targetY = clamped.y;
      p.facing = kx >= 0 ? 1 : -1;
      p.action = 'walk';
      p.walkPhase += dt * 13;
      this.openForgeOnArrive = false;
    } else if (this.autoBot) {
      this._updateAutoBot(dt);
    } else if (this.selectedTargetId) {
      const target = this.getTargetEntityById(this.selectedTargetId);
      if (!target) {
        this.selectedTargetId = null;
      } else {
        const d = dist(p.x, p.y, target.x, target.y);
        const reach = p.range + (target.type === 'angel_king' ? 75 : 22);
        if (d > reach) {
          this._stepToward(target.x, target.y, dt);
        } else {
          p.targetX = p.x;
          p.targetY = p.y;
          if (p.attackCooldown <= 0) this.performBasicAttack(target);
        }
      }
    } else {
      const d = dist(p.x, p.y, p.targetX, p.targetY);
      if (d > 7) {
        this._stepToward(p.targetX, p.targetY, dt);
      } else {
        if (p.action === 'walk') p.action = 'idle';
        if (this.openForgeOnArrive && dist(p.x, p.y, BLACKSMITH_POS.x, BLACKSMITH_POS.y) < 180) {
          this.openForgeOnArrive = false;
          this.cb.onOpenForge?.();
        }
      }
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
      if (d.t >= 0.7 && dist(p.x, p.y, d.x, d.y) < 96) {
        this.collectDrop(d);
      } else if (d.age > 35) {
        this.drops.splice(i, 1);
      }
    }

    // 一般怪物 AI 與重生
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

      if (m.aggro && p.x > 1880) {
        const dp = dist(m.x, m.y, p.x, p.y);
        if (dp > 440) {
          m.aggro = false;
        } else if (dp > 68) {
          const ang = Math.atan2(p.y - m.y, p.x - m.x);
          m.x += Math.cos(ang) * def.speed * 1.15 * dt;
          m.y += Math.sin(ang) * def.speed * 1.15 * dt;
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
          m.patrolX = clamp(m.homeX + (Math.random() - 0.5) * 200, 1980, WORLD_W - 140);
          m.patrolY = clamp(m.homeY + (Math.random() - 0.5) * 160, 480, WORLD_H - 130);
        }
        const dp = dist(m.x, m.y, m.patrolX, m.patrolY);
        if (dp > 10) {
          const ang = Math.atan2(m.patrolY - m.y, m.patrolX - m.x);
          m.x += Math.cos(ang) * def.speed * 0.55 * dt;
          m.y += Math.sin(ang) * def.speed * 0.55 * dt;
          m.facing = Math.cos(ang) >= 0 ? 1 : -1;
        }
      }
    }

    // 世界王更新與重生
    const boss = this.boss;
    if (boss.alive) {
      boss.hopPhase += dt * 3.2;
      boss.hurtFlash = Math.max(0, boss.hurtFlash - dt);
      const db = dist(boss.x, boss.y, p.x, p.y);
      boss.facing = p.x >= boss.x ? 1 : -1;
      if (db < 260 && p.x > 2100) {
        boss.atkTimer -= dt;
        if (boss.atkTimer <= 0) {
          boss.atkTimer = 2.2;
          this._mobHitPlayer(MOBS.angel_king.atk);
          this.spawnRingVfx(boss.x, boss.y, '#ffd85e', 175);
        }
      }
    } else if (boss.respawnAt > 0 && Date.now() >= boss.respawnAt) {
      boss.alive = true;
      boss.hp = boss.maxHp;
      boss.contributed = false;
      this.cb.onBossRespawn?.();
      this.cb.onSystemLog?.('👑 黃金熾天使波利王 已在右上角「熾天使祭壇高地」華麗重生！');
    }

    // 遠端玩家平滑內插 (Interpolation)
    for (const rp of this.remotePlayers.values()) {
      const lx = (rp.x ?? rp.renderX) - rp.renderX;
      const ly = (rp.y ?? rp.renderY) - rp.renderY;
      const ld = Math.hypot(lx, ly);
      const lerp = Math.min(1, dt * 11);
      rp.renderX += lx * lerp;
      rp.renderY += ly * lerp;
      if (ld > 4 || rp.action === 'walk') {
        rp.walkPhase = (rp.walkPhase || 0) + dt * 12;
      }
    }

    // 飄字與 VFX 更新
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
        v.vy += 260 * dt;
      }
      if (v.age >= v.maxAge) this.vfxList.splice(i, 1);
    }

    if (this.clickRing) {
      this.clickRing.age += dt;
      if (this.clickRing.age >= this.clickRing.maxAge) this.clickRing = null;
    }

    // 平滑鏡頭跟隨
    const camLerp = Math.min(1, dt * 6.5);
    this.camera.x += (p.x - this.camera.x) * camLerp;
    this.camera.y += (p.y - 45 - this.camera.y) * camLerp;
    const halfW = this.viewW / 2;
    const halfH = this.viewH / 2;
    if (WORLD_W > this.viewW) {
      this.camera.x = clamp(this.camera.x, halfW, WORLD_W - halfW);
    } else {
      this.camera.x = WORLD_W / 2;
    }
    if (WORLD_H > this.viewH) {
      this.camera.y = clamp(this.camera.y, halfH, WORLD_H - halfH);
    } else {
      this.camera.y = WORLD_H / 2;
    }

    // 節流同步網路與 UI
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
    this.spawnFloatingText(p.x + (Math.random() - 0.5) * 20, p.y - 108, `-${dmg}`, '#ff8a95', 19);
    if (p.hp <= 15 && p.redPotions <= 0) {
      // 安全回滿防止死鎖（懷舊私服爽感）
      p.hp = p.maxHp;
      this.spawnFloatingText(p.x, p.y - 135, '女神聖光守護！', '#ffe675', 22, true);
    }
  }

  _updateAutoBot(dt) {
    const p = this.player;
    // 自動喝紅水／藍水
    if (p.hp / p.maxHp < 0.55 && p.redPotions > 0) this.useRedPotion();
    if (p.mp / p.maxMp < 0.25 && p.bluePotions > 0) this.useBluePotion();

    // 優先撿取附近寶物
    const nearDrop = this.drops.find((d) => dist(p.x, p.y, d.x, d.y) < 240 && d.t >= 0.6);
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
    const reach = p.range + (target.type === 'angel_king' ? 75 : 20);
    if (d > reach) {
      this._stepToward(target.x, target.y, dt);
    } else {
      // 自動輪放技能 4 -> 2 -> 1，低血放 3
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

    // 淡天藍背景底色（防止縮放邊緣黑邊）
    ctx.fillStyle = '#b9e3f7';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // 鏡頭震動偏移
    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      sx = (Math.random() - 0.5) * this.shakeMag * 2;
      sy = (Math.random() - 0.5) * this.shakeMag * 2;
    }

    ctx.translate(
      Math.round(this.viewW / 2 - this.camera.x + sx),
      Math.round(this.viewH / 2 - this.camera.y + sy),
    );

    // 1. 核心世界地圖
    const mapImg = this.assets.map_angel_city;
    if (mapImg) {
      ctx.drawImage(mapImg, 0, 0, WORLD_W, WORLD_H);
    }

    // 2. 地面裝飾層：世界王金色魔法祭壇、鐵匠暖爐光圈、區域名稱牌、滑鼠點擊指示圈
    this._drawBossAltar(ctx);
    this._drawForgeGlow(ctx);
    this._drawZoneSignposts(ctx);
    if (this.clickRing) this._drawClickRing(ctx, this.clickRing);

    // 3. Y-Sorting 實體清單（按腳底 Y 座標由上至下繪製）
    const renderList = [];

    renderList.push({
      y: BLACKSMITH_POS.y,
      draw: () => this._drawBlacksmith(ctx),
    });

    for (const d of this.drops) {
      renderList.push({
        y: d.y,
        draw: () => this._drawDrop(ctx, d),
      });
    }

    for (const m of this.mobs) {
      if (!m.alive) continue;
      renderList.push({
        y: m.y,
        draw: () => this._drawMob(ctx, m),
      });
    }

    if (this.boss.alive) {
      renderList.push({
        y: this.boss.y,
        draw: () => this._drawBoss(ctx),
      });
    }

    for (const rp of this.remotePlayers.values()) {
      renderList.push({
        y: rp.renderY,
        draw: () => this._drawCharacter(ctx, {
          x: rp.renderX,
          y: rp.renderY,
          facing: rp.facing || 1,
          classId: rp.classId || 'maid',
          name: rp.name || '冒險者',
          lv: rp.lv || 1,
          enhance: rp.enhance || 0,
          action: rp.action || 'idle',
          walkPhase: rp.walkPhase || 0,
          attackAnim: 0,
          hurtFlash: 0,
          levelUpTimer: 0,
          chatText: rp.chatText || '',
          emoteIcon: rp.emoteIcon || '',
          isLocal: false,
        }),
      });
    }

    if (this.inGame) {
      renderList.push({
        y: this.player.y,
        draw: () => this._drawCharacter(ctx, {
          ...this.player,
          isLocal: true,
        }),
      });
    }

    renderList.sort((a, b) => a.y - b.y);
    for (const item of renderList) item.draw();

    // 4. 技能／粒子特效層
    this._drawVfxLayer(ctx);

    // 5. 飄浮傷害數字層
    this._drawFloatingTexts(ctx);

    // 6. 前景櫻花瓣與陽光螢光粒子
    this._drawAmbientParticles(ctx);

    ctx.restore();
  }

  _drawBossAltar(ctx) {
    const { x, y } = BOSS_ALTAR_POS;
    ctx.save();
    ctx.translate(x, y + 6);
    ctx.scale(1, 0.56);
    ctx.rotate(this.time * 0.45);
    const pulse = 0.72 + Math.sin(this.time * 2.5) * 0.18;
    ctx.strokeStyle = this.boss.alive ? `rgba(255, 215, 92, ${pulse})` : 'rgba(200, 225, 255, 0.42)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 145, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 118, 0, Math.PI * 2);
    ctx.stroke();

    // 六芒星幾何魔法紋
    for (let s = 0; s < 2; s++) {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 + (s * Math.PI) / 3;
        const px = Math.cos(a) * 116;
        const py = Math.sin(a) * 116;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawForgeGlow(ctx) {
    const { x, y } = BLACKSMITH_POS;
    ctx.save();
    const g = ctx.createRadialGradient(x, y - 10, 12, x, y - 10, 110);
    g.addColorStop(0, 'rgba(255, 200, 95, 0.42)');
    g.addColorStop(0.55, 'rgba(255, 165, 70, 0.16)');
    g.addColorStop(1, 'rgba(255, 165, 70, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y - 8, 110, 62, 0, 0, Math.PI * 2);
    ctx.fill();

    // 浮動金色小火花
    for (let i = 0; i < 6; i++) {
      const ph = (this.time * 0.9 + i * 0.65) % 1;
      const fx = x - 34 + Math.sin(this.time * 2 + i) * 28;
      const fy = y - 16 - ph * 88;
      ctx.globalAlpha = 1 - ph;
      ctx.fillStyle = i % 2 === 0 ? '#ffe57a' : '#ff9848';
      ctx.beginPath();
      ctx.arc(fx, fy, 3 * (1 - ph * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawZoneSignposts(ctx) {
    ctx.save();
    ctx.font = 'bold 14px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    const signs = [
      { x: 1105, y: 1410, text: '✦ 天使城．聖光廣場（安全區）', bg: 'rgba(220, 244, 255, 0.78)', border: '#d9b562' },
      { x: 2310, y: 1580, text: '✿ 彩虹草原（5倍經驗刷怪區）', bg: 'rgba(228, 252, 214, 0.78)', border: '#7eb55e' },
      { x: 2680, y: 515, text: '👑 熾天使祭壇（世界王區）', bg: 'rgba(255, 241, 200, 0.85)', border: '#d99834' },
    ];
    for (const s of signs) {
      const w = ctx.measureText(s.text).width + 24;
      ctx.fillStyle = s.bg;
      ctx.strokeStyle = s.border;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(s.x - w / 2, s.y - 16, w, 26, 13);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#3d2f28';
      ctx.fillText(s.text, s.x, s.y + 2);
    }
    ctx.restore();
  }

  _drawClickRing(ctx, ring) {
    const p = ring.age / ring.maxAge;
    ctx.save();
    ctx.translate(ring.x, ring.y);
    ctx.scale(1, 0.56);
    ctx.strokeStyle = `rgba(92, 224, 255, ${1 - p})`;
    ctx.lineWidth = 4 * (1 - p * 0.5);
    ctx.beginPath();
    ctx.arc(0, 0, 12 + p * 38, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 255, 255, ${(1 - p) * 0.9})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 6 + p * 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _drawBlacksmith(ctx) {
    const { x, y } = BLACKSMITH_POS;
    const img = this.assets.npc_blacksmith;
    const bob = Math.sin(this.time * 2.4) * 2.2;

    // 腳底陰影
    ctx.save();
    ctx.fillStyle = 'rgba(42, 34, 48, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y, 42, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    if (img) {
      const targetH = 158;
      const ratio = img.width / img.height;
      const dw = targetH * ratio;
      ctx.drawImage(img, x - dw / 2, y - targetH + bob, dw, targetH);
    }

    // 頭頂 NPC 金牌標籤（可點擊）
    const tag = '⚒️ 鐵匠阿福【+10 衝裝爐】';
    ctx.font = 'bold 14px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    const tw = ctx.measureText(tag).width + 22;
    ctx.fillStyle = 'rgba(255, 245, 210, 0.94)';
    ctx.strokeStyle = '#c88d2c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(x - tw / 2, y - 196 + bob * 0.5, tw, 26, 13);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#5a3610';
    ctx.fillText(tag, x, y - 178 + bob * 0.5);
    ctx.restore();
  }

  _drawSeraphWings(ctx, x, y, t) {
    // +10 專屬：背後展開會輕輕拍翼的半透明發光熾天使之翼
    const flap = Math.sin(t * 4.2) * 0.16;
    ctx.save();
    ctx.translate(x, y - 88);
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      ctx.rotate(-0.18 + flap);

      // 聖金羽光暈
      ctx.shadowColor = 'rgba(255, 224, 128, 0.95)';
      ctx.shadowBlur = 18;

      const grad = ctx.createLinearGradient(0, 0, 92, -45);
      grad.addColorStop(0, 'rgba(255, 252, 232, 0.94)');
      grad.addColorStop(0.55, 'rgba(255, 232, 160, 0.78)');
      grad.addColorStop(1, 'rgba(210, 242, 255, 0.45)');

      // 上層大羽翼
      ctx.fillStyle = grad;
      ctx.strokeStyle = 'rgba(232, 186, 78, 0.85)';
      ctx.lineWidth = 1.6;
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

      // 下層副翼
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
    if (enhance >= 5) {
      // +5 蒼藍靈光底座
      ctx.translate(x, y);
      ctx.scale(1, 0.45);
      const col = enhance >= 9 ? 'rgba(202, 118, 255, 0.65)' : enhance >= 7 ? 'rgba(255, 215, 92, 0.72)' : 'rgba(92, 218, 255, 0.62)';
      ctx.strokeStyle = col;
      ctx.lineWidth = enhance >= 7 ? 5 : 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, enhance >= 7 ? 56 : 46, 0, Math.PI * 2);
      ctx.stroke();
      if (enhance >= 7) {
        ctx.rotate(this.time * 1.4);
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, 68, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    ctx.restore();

    if (enhance >= 9) {
      // +9 紫炎上昇粒子
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const ph = (this.time * 1.4 + i * 0.37) % 1;
        const px = x + Math.sin(this.time * 3 + i * 2.1) * 34;
        const py = y - 16 - ph * 135;
        ctx.globalAlpha = (1 - ph) * 0.85;
        ctx.fillStyle = enhance >= 10 && i % 2 === 0 ? '#ffe87c' : '#c678ff';
        ctx.beginPath();
        ctx.arc(px, py, 5 * (1 - ph * 0.45), 0, Math.PI * 2);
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
    const hop = isWalking ? Math.abs(Math.sin(c.walkPhase)) * 11 : 0;
    const squat = isSitting ? 16 : 0;

    // 1. 強化光環（腳底）
    this._drawEnhanceAura(ctx, c.x, c.y, c.enhance || 0);

    // 2. 腳底橢圓陰影（隨跳躍高度柔和縮放）
    const shScale = clamp(1 - hop * 0.025, 0.72, 1);
    ctx.save();
    ctx.fillStyle = 'rgba(38, 34, 52, 0.28)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 38 * shScale, 13 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 3. 坐下回魔光環
    if (isSitting) {
      ctx.save();
      const pulse = 0.45 + Math.sin(this.time * 3.5) * 0.25;
      ctx.translate(c.x, c.y);
      ctx.scale(1, 0.48);
      ctx.strokeStyle = `rgba(112, 224, 255, ${pulse})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 48 + Math.sin(this.time * 3) * 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. +10 熾天使之翼（繪製於角色背後）
    if ((c.enhance || 0) >= 10) {
      this._drawSeraphWings(ctx, c.x, c.y - hop + squat * 0.6, this.time);
    }

    // 5. 角色本體單圖 Q 彈 2.5D 動態演出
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
      scaleX = 1.07;
      scaleY = 0.87;
    } else {
      const br = Math.sin(this.time * 2.8 + (c.isLocal ? 0 : 1.5)) * 0.018;
      scaleX = 1 - br;
      scaleY = 1 + br;
    }

    if (c.attackAnim > 0) {
      const ap = Math.sin((c.attackAnim / 0.28) * Math.PI);
      lungeX = (c.attackDirX || 0) * ap * 24;
      lungeY = (c.attackDirY || 0) * ap * 12;
      scaleX *= 1.06;
      scaleY *= 0.96;
    }

    ctx.save();
    ctx.translate(c.x + lungeX, c.y - hop + squat + lungeY);
    ctx.rotate(tilt);
    ctx.scale((c.facing || 1) * scaleX, scaleY);

    if (c.hurtFlash > 0) {
      ctx.filter = 'brightness(1.38)';
    }

    if (img) {
      const targetH = 152;
      const dw = targetH * (img.width / img.height);
      ctx.drawImage(img, -dw / 2, -targetH, dw, targetH);
    }
    ctx.restore();

    // 6. 升級聖光柱
    if (c.levelUpTimer > 0) {
      const alpha = Math.min(1, c.levelUpTimer / 0.8);
      ctx.save();
      const grad = ctx.createLinearGradient(c.x, c.y - 340, c.x, c.y + 10);
      grad.addColorStop(0, 'rgba(255, 240, 145, 0)');
      grad.addColorStop(0.5, `rgba(255, 232, 118, ${alpha * 0.45})`);
      grad.addColorStop(1, `rgba(255, 255, 220, ${alpha * 0.72})`);
      ctx.fillStyle = grad;
      ctx.fillRect(c.x - 52, c.y - 340, 104, 355);
      ctx.restore();
    }

    // 7. 頭頂名字徽章
    const headY = c.y - 160 - hop + squat;
    const enhTag = (c.enhance || 0) > 0 ? ` +${c.enhance}` : '';
    const nameLabel = `Lv.${c.lv} ${c.name}${enhTag}`;
    ctx.save();
    ctx.font = 'bold 13px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = 'rgba(38, 28, 36, 0.88)';
    ctx.strokeText(nameLabel, c.x, headY);
    ctx.fillStyle = c.enhance >= 10 ? '#ffe985' : c.isLocal ? '#d8fbff' : '#fff7e6';
    ctx.fillText(nameLabel, c.x, headY);

    // 8. 頭頂白色圓角對話氣泡
    let bubbleY = headY - 18;
    if (c.chatText) {
      ctx.font = 'bold 13px "Noto Sans TC", sans-serif';
      const maxW = 210;
      const shown = c.chatText.length > 26 ? `${c.chatText.slice(0, 26)}…` : c.chatText;
      const tw = Math.min(maxW, ctx.measureText(shown).width + 22);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = '#7bb9df';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(c.x - tw / 2, bubbleY - 28, tw, 28, 12);
      ctx.fill();
      ctx.stroke();

      // 小尾巴
      ctx.beginPath();
      ctx.moveTo(c.x - 5, bubbleY);
      ctx.lineTo(c.x, bubbleY + 7);
      ctx.lineTo(c.x + 5, bubbleY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.fillText(shown, c.x, bubbleY - 9);
      bubbleY -= 38;
    }

    // 9. 動漫頭頂表情符號
    if (c.emoteIcon) {
      const eb = Math.sin(this.time * 10) * 4;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.strokeStyle = '#e5bd62';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, bubbleY - 18 + eb, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '24px sans-serif';
      ctx.fillText(c.emoteIcon, c.x, bubbleY - 10 + eb);
    }
    ctx.restore();
  }

  _drawMob(ctx, m) {
    const def = MOBS[m.type];
    const img = this.assets[def.spriteKey];
    const isTarget = this.selectedTargetId === m.id;
    const hop = Math.abs(Math.sin(m.hopPhase)) * (m.type === 'rabbit' ? 14 : 9);
    const sq = Math.sin(m.hopPhase * 2) * 0.06;

    // 鎖定準星圈
    if (isTarget) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.scale(1, 0.5);
      ctx.rotate(this.time * 2.5);
      ctx.strokeStyle = '#ffdf5e';
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 陰影
    ctx.save();
    ctx.fillStyle = 'rgba(34, 42, 30, 0.25)';
    ctx.beginPath();
    ctx.ellipse(m.x, m.y, 34 * (1 - hop * 0.015), 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(m.x, m.y - hop);
    ctx.scale(m.facing * (1 + sq), 1 - sq);
    if (m.hurtFlash > 0) ctx.filter = 'brightness(1.7)';
    if (img) {
      const th = def.renderHeight;
      const dw = th * (img.width / img.height);
      ctx.drawImage(img, -dw / 2, -th, dw, th);
    }
    ctx.restore();

    // 名稱與迷你血條
    const topY = m.y - def.renderHeight - hop - 14;
    ctx.save();
    ctx.font = 'bold 12px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(32, 26, 26, 0.85)';
    ctx.strokeText(`Lv.${def.lv} ${def.name}`, m.x, topY);
    ctx.fillStyle = '#fff5d8';
    ctx.fillText(`Lv.${def.lv} ${def.name}`, m.x, topY);

    if (m.hp < m.maxHp || isTarget) {
      const bw = 70;
      const pct = clamp(m.hp / m.maxHp, 0, 1);
      ctx.fillStyle = 'rgba(28, 20, 28, 0.78)';
      ctx.fillRect(m.x - bw / 2 - 1, topY + 4, bw + 2, 7);
      ctx.fillStyle = '#ff6070';
      ctx.fillRect(m.x - bw / 2, topY + 5, bw * pct, 5);
    }
    ctx.restore();
  }

  _drawBoss(ctx) {
    const b = this.boss;
    const img = this.assets.mob_angel_king;
    const hover = Math.sin(b.hopPhase) * 14;
    const isTarget = this.selectedTargetId === b.id;

    // 巨大神聖光環背景
    ctx.save();
    const g = ctx.createRadialGradient(b.x, b.y - 105 - hover, 25, b.x, b.y - 105 - hover, 155);
    g.addColorStop(0, 'rgba(255, 240, 150, 0.48)');
    g.addColorStop(1, 'rgba(255, 220, 90, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y - 105 - hover, 155, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (isTarget) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(1, 0.5);
      ctx.rotate(-this.time * 1.8);
      ctx.strokeStyle = '#ff5964';
      ctx.lineWidth = 5;
      ctx.setLineDash([18, 10]);
      ctx.beginPath();
      ctx.arc(0, 0, 118, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 陰影
    ctx.save();
    ctx.fillStyle = 'rgba(42, 34, 24, 0.30)';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 82, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(b.x, b.y - hover);
    ctx.scale(b.facing * (1 + Math.sin(b.hopPhase * 2) * 0.03), 1 - Math.sin(b.hopPhase * 2) * 0.03);
    if (b.hurtFlash > 0) ctx.filter = 'brightness(1.55)';
    if (img) {
      const th = MOBS.angel_king.renderHeight;
      const dw = th * (img.width / img.height);
      ctx.drawImage(img, -dw / 2, -th, dw, th);
    }
    ctx.restore();

    ctx.save();
    ctx.font = 'bold 15px "Noto Sans TC", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(65, 22, 16, 0.9)';
    const lbl = `👑 WORLD BOSS・${b.name}`;
    ctx.strokeText(lbl, b.x, b.y - 238 - hover);
    ctx.fillStyle = '#ffe26a';
    ctx.fillText(lbl, b.x, b.y - 238 - hover);
    ctx.restore();
  }

  _drawDrop(ctx, d) {
    const bounce = d.t < 1 ? Math.sin(d.t * Math.PI) * 58 : Math.abs(Math.sin(this.time * 4 + d.id)) * 4;
    ctx.save();

    // 稀有掉寶金／紫光柱！
    if (d.rarity === 'gold' || d.rarity === 'purple') {
      const col = d.rarity === 'gold' ? '255, 218, 92' : '212, 128, 255';
      const grad = ctx.createLinearGradient(d.x, d.y - 190, d.x, d.y + 4);
      grad.addColorStop(0, `rgba(${col}, 0)`);
      grad.addColorStop(0.55, `rgba(${col}, 0.35)`);
      grad.addColorStop(1, `rgba(${col}, 0.85)`);
      ctx.fillStyle = grad;
      ctx.fillRect(d.x - 16, d.y - 190, 32, 194);
    }

    ctx.fillStyle = 'rgba(30, 30, 30, 0.25)';
    ctx.beginPath();
    ctx.ellipse(d.x, d.y, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const icons = { gold: '💰', stone: '💎', scroll: '📜', gear: '⚔️', red: '🧪', blue: '🔹' };
    ctx.font = '24px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(icons[d.kind] || '✨', d.x, d.y - 8 - bounce);

    ctx.font = 'bold 11px "Noto Sans TC", sans-serif';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(20, 20, 28, 0.85)';
    ctx.strokeText(d.label, d.x, d.y - 34 - bounce);
    ctx.fillStyle = d.rarity === 'gold' ? '#ffe66e' : d.rarity === 'purple' ? '#e7adff' : '#ffffff';
    ctx.fillText(d.label, d.x, d.y - 34 - bounce);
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
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 18 + v.radius * p, 0, Math.PI * 2);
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
        ctx.shadowBlur = 16;
        ctx.lineWidth = 10 * (1 - p * 0.6);
        ctx.beginPath();
        ctx.arc(-20, 0, v.radius * (0.55 + p * 0.35), -1.1, 1.1);
        ctx.stroke();
      } else if (v.kind === 'bullet_twin' || v.kind === 'bullet_fan' || v.kind === 'bullet_storm') {
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = '#d9fcff';
        ctx.shadowColor = '#66e2ff';
        ctx.shadowBlur = 12;
        ctx.lineWidth = 4;
        const count = v.kind === 'bullet_storm' ? 8 : v.kind === 'bullet_fan' ? 5 : 2;
        for (let i = 0; i < count; i++) {
          const spread = (i - (count - 1) / 2) * 18;
          ctx.beginPath();
          ctx.moveTo(v.sx, v.sy);
          ctx.lineTo(v.x + spread, v.y + (i % 2 === 0 ? -spread * 0.4 : spread * 0.4));
          ctx.stroke();
        }
      } else if (v.kind === 'frost_ring' || v.kind === 'vortex' || v.kind === 'holy_burst' || v.kind === 'star_cross' || v.kind === 'magic_star' || v.kind === 'meteor') {
        ctx.translate(v.x, v.y);
        ctx.globalAlpha = alpha;
        const col = v.kind === 'frost_ring' ? '#8ce9ff' : v.kind === 'vortex' ? '#f5a8ff' : v.kind === 'meteor' ? '#ffb357' : '#ffe478';
        ctx.fillStyle = col;
        ctx.strokeStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 22;

        ctx.save();
        ctx.scale(1, 0.56);
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, v.radius * (0.35 + p * 0.72), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        if (v.kind === 'star_cross' || v.kind === 'holy_burst') {
          ctx.fillRect(-16 * alpha, -240, 32 * alpha, 260);
        }
        if (v.kind === 'meteor') {
          for (let i = 0; i < 4; i++) {
            const ox = (i - 1.5) * 44;
            const oy = -260 * (1 - p) + (i % 2) * 28;
            ctx.beginPath();
            ctx.arc(ox, oy, 16 * (1 - p * 0.3), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (v.kind === 'heal' || v.kind === 'levelup') {
        ctx.globalAlpha = alpha;
        ctx.translate(v.x, v.y);
        ctx.scale(1, 0.5);
        ctx.strokeStyle = v.kind === 'levelup' ? '#ffe66e' : '#7dffa9';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 30 + v.radius * p, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  _drawFloatingTexts(ctx) {
    for (const ft of this.floatingTexts) {
      const p = ft.age / ft.maxAge;
      const alpha = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
      const scale = ft.boldPop && p < 0.16 ? 1 + (0.16 - p) * 2.5 : 1;
      ctx.save();
      ctx.translate(ft.x, ft.y);
      ctx.scale(scale, scale);
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.font = `900 ${ft.size}px "Noto Sans TC", "Trebuchet MS", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = ft.boldPop ? 6 : 4.5;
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
        ctx.fillStyle = 'rgba(255, 204, 220, 0.82)';
        ctx.beginPath();
        ctx.ellipse(0, 0, pt.size, pt.size * 0.55, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        const pulse = 0.45 + Math.sin(pt.phase * 1.5) * 0.4;
        ctx.fillStyle = `rgba(255, 250, 178, ${pulse})`;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
