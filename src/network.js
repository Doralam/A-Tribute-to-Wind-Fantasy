/**
 * src/network.js
 * 多人即時連線雙引擎（Firebase Realtime Database ＋ BroadcastChannel 本地多開無縫 Fallback）
 *
 * 統一對外介面：
 * - connect(roomCode, initialState)
 * - sendState(state)
 * - sendChat(sender, text)
 * - sendEmote(icon)
 * - sendBroadcast(text)
 * - damageBoss(dmg)
 * - resetBoss()
 * - disconnect()
 */

import { firebaseConfig, isFirebaseConfigured } from './firebaseConfig.js';
import { MOBS } from './assetManifest.js';

export class NetworkManager {
  constructor(playerId, callbacks) {
    this.playerId = playerId;
    this.cb = callbacks || {};
    this.roomCode = 'ANGEL-01';
    this.mode = 'local'; // 'firebase' | 'local'

    // Firebase handles
    this.db = null;
    this._fb = null;
    this.unsubs = [];
    this.playerRef = null;
    this.bossRef = null;
    this.eventsRef = null;
    this.joinTs = Date.now();

    // BroadcastChannel handles
    this.channel = null;
    this.localPeers = new Map();
    this.localBoss = {
      alive: true,
      hp: MOBS.angel_king.maxHp,
      maxHp: MOBS.angel_king.maxHp,
      respawnAt: 0,
    };
    this.heartbeatTimer = null;
    this.cleanupTimer = null;
    this._onUnload = () => this.disconnect();
  }

  getMode() {
    return this.mode;
  }

  async connect(roomCode, initialState) {
    this.disconnect();
    this.roomCode = roomCode || 'ANGEL-01';
    this.joinTs = Date.now();

    window.addEventListener('beforeunload', this._onUnload);

    if (isFirebaseConfigured()) {
      try {
        await this._connectFirebase(initialState);
        this.mode = 'firebase';
        this.cb.onStatusChange?.({ mode: 'firebase', roomCode: this.roomCode });
        return;
      } catch (err) {
        console.warn('[Network] Firebase 連線失敗，自動切換為本地多開測試模式：', err);
      }
    }

    this._connectLocal(initialState);
    this.mode = 'local';
    this.cb.onStatusChange?.({ mode: 'local', roomCode: this.roomCode });
  }

  async _connectFirebase(initialState) {
    const { initializeApp, getApps } = await import('firebase/app');
    const {
      getDatabase,
      ref,
      set,
      push,
      onValue,
      onChildAdded,
      onDisconnect,
      runTransaction,
      remove,
    } = await import('firebase/database');
    this._fb = { set, push, runTransaction, remove };

    const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
    this.db = getDatabase(app);

    const roomPath = `rooms/${this.roomCode}`;
    this.playerRef = ref(this.db, `${roomPath}/players/${this.playerId}`);
    const playersRef = ref(this.db, `${roomPath}/players`);
    this.bossRef = ref(this.db, `${roomPath}/boss`);
    this.eventsRef = ref(this.db, `${roomPath}/events`);

    // 斷線自動清除角色殘影
    await onDisconnect(this.playerRef).remove();
    await set(this.playerRef, initialState);

    // 同步全房玩家
    const unsubPlayers = onValue(playersRef, (snap) => {
      const val = snap.val() || {};
      this.cb.onPlayersUpdate?.(val);
    });
    this.unsubs.push(unsubPlayers);

    // 同步共享世界王
    const unsubBoss = onValue(this.bossRef, (snap) => {
      const val = snap.val();
      if (!val) {
        set(this.bossRef, {
          alive: true,
          hp: MOBS.angel_king.maxHp,
          maxHp: MOBS.angel_king.maxHp,
          respawnAt: 0,
        }).catch(() => {});
        return;
      }
      this.cb.onBossUpdate?.(val);
    });
    this.unsubs.push(unsubBoss);

    // 同步聊天與全服廣播事件（只顯示進入房間後的新訊息）
    const unsubEvents = onChildAdded(this.eventsRef, (snap) => {
      const ev = snap.val();
      if (!ev || (ev.ts && ev.ts < this.joinTs - 3000)) return;
      if (ev.playerId === this.playerId) return; // 自己發出已即時顯示
      if (ev.kind === 'chat') {
        this.cb.onChat?.(ev.sender, ev.text);
      } else if (ev.kind === 'broadcast') {
        this.cb.onBroadcast?.(ev.text);
      }
    });
    this.unsubs.push(unsubEvents);
  }

  _connectLocal(initialState) {
    this.localPeers.clear();
    this.localBoss = {
      alive: true,
      hp: MOBS.angel_king.maxHp,
      maxHp: MOBS.angel_king.maxHp,
      respawnAt: 0,
    };

    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(`angel-wind-fantasy:${this.roomCode}`);
      this.channel.onmessage = (e) => this._handleLocalMsg(e.data);
      this.channel.postMessage({ type: 'hello', from: this.playerId, state: initialState });
    }

    // 2 秒心跳與 6 秒過期清除
    this.heartbeatTimer = setInterval(() => {
      if (this.lastSentState && this.channel) {
        this.channel.postMessage({ type: 'state', from: this.playerId, state: this.lastSentState });
      }
    }, 2000);

    this.cleanupTimer = setInterval(() => {
      const now = Date.now();
      let changed = false;
      for (const [id, st] of this.localPeers.entries()) {
        if (now - (st.updatedAt || 0) > 6500) {
          this.localPeers.delete(id);
          changed = true;
        }
      }
      if (changed) {
        this.cb.onPlayersUpdate?.(Object.fromEntries(this.localPeers));
      }
    }, 2500);
  }

  _handleLocalMsg(msg) {
    if (!msg || msg.from === this.playerId) return;

    if (msg.type === 'hello') {
      this.localPeers.set(msg.from, { ...msg.state, updatedAt: Date.now() });
      this.cb.onPlayersUpdate?.(Object.fromEntries(this.localPeers));
      if (this.lastSentState && this.channel) {
        this.channel.postMessage({ type: 'state', from: this.playerId, state: this.lastSentState });
        this.channel.postMessage({ type: 'boss', from: this.playerId, boss: this.localBoss });
      }
    } else if (msg.type === 'state') {
      this.localPeers.set(msg.from, { ...msg.state, updatedAt: Date.now() });
      this.cb.onPlayersUpdate?.(Object.fromEntries(this.localPeers));
    } else if (msg.type === 'leave') {
      this.localPeers.delete(msg.from);
      this.cb.onPlayerLeave?.(msg.from);
    } else if (msg.type === 'chat') {
      this.cb.onChat?.(msg.sender, msg.text);
    } else if (msg.type === 'broadcast') {
      this.cb.onBroadcast?.(msg.text);
    } else if (msg.type === 'boss_dmg') {
      if (this.localBoss.alive) {
        this.localBoss.hp = Math.max(0, this.localBoss.hp - (msg.dmg || 0));
        if (this.localBoss.hp <= 0) {
          this.localBoss.alive = false;
          this.localBoss.respawnAt = Date.now() + MOBS.angel_king.respawnSeconds * 1000;
        }
        this.cb.onBossUpdate?.({ ...this.localBoss });
      }
    } else if (msg.type === 'boss') {
      if (msg.boss) {
        this.localBoss = { ...msg.boss };
        this.cb.onBossUpdate?.({ ...this.localBoss });
      }
    }
  }

  sendState(state) {
    this.lastSentState = state;
    if (this.mode === 'firebase' && this.playerRef && this._fb) {
      this._fb.set(this.playerRef, state).catch(() => {});
    } else if (this.channel) {
      this.channel.postMessage({ type: 'state', from: this.playerId, state });
    }
  }

  sendChat(sender, text) {
    if (this.mode === 'firebase' && this.eventsRef && this._fb) {
      this._fb.push(this.eventsRef, {
        kind: 'chat',
        playerId: this.playerId,
        sender,
        text,
        ts: Date.now(),
      }).catch(() => {});
    } else if (this.channel) {
      this.channel.postMessage({ type: 'chat', from: this.playerId, sender, text });
    }
  }

  sendBroadcast(text) {
    if (this.mode === 'firebase' && this.eventsRef && this._fb) {
      this._fb.push(this.eventsRef, {
        kind: 'broadcast',
        playerId: this.playerId,
        text,
        ts: Date.now(),
      }).catch(() => {});
    } else if (this.channel) {
      this.channel.postMessage({ type: 'broadcast', from: this.playerId, text });
    }
  }

  damageBoss(dmg) {
    if (this.mode === 'firebase' && this.bossRef && this._fb) {
      this._fb.runTransaction(this.bossRef, (current) => {
        if (!current) {
          const hp = Math.max(0, MOBS.angel_king.maxHp - dmg);
          return {
            alive: hp > 0,
            hp,
            maxHp: MOBS.angel_king.maxHp,
            respawnAt: hp > 0 ? 0 : Date.now() + MOBS.angel_king.respawnSeconds * 1000,
          };
        }
        if (!current.alive) return current;
        const nextHp = Math.max(0, (current.hp ?? current.maxHp) - dmg);
        return {
          ...current,
          hp: nextHp,
          alive: nextHp > 0,
          respawnAt: nextHp > 0 ? 0 : Date.now() + MOBS.angel_king.respawnSeconds * 1000,
        };
      }).catch(() => {});
    } else {
      if (this.localBoss.alive) {
        this.localBoss.hp = Math.max(0, this.localBoss.hp - dmg);
        if (this.localBoss.hp <= 0) {
          this.localBoss.alive = false;
          this.localBoss.respawnAt = Date.now() + MOBS.angel_king.respawnSeconds * 1000;
        }
      }
      if (this.channel) {
        this.channel.postMessage({ type: 'boss_dmg', from: this.playerId, dmg });
      }
    }
  }

  resetBoss() {
    const fresh = {
      alive: true,
      hp: MOBS.angel_king.maxHp,
      maxHp: MOBS.angel_king.maxHp,
      respawnAt: 0,
    };
    if (this.mode === 'firebase' && this.bossRef && this._fb) {
      this._fb.set(this.bossRef, fresh).catch(() => {});
    } else {
      this.localBoss = fresh;
      if (this.channel) {
        this.channel.postMessage({ type: 'boss', from: this.playerId, boss: fresh });
      }
    }
  }

  disconnect() {
    window.removeEventListener('beforeunload', this._onUnload);
    for (const unsub of this.unsubs) {
      try { unsub(); } catch { /* ignore */ }
    }
    this.unsubs = [];

    if (this.playerRef && this._fb) {
      this._fb.remove(this.playerRef).catch(() => {});
      this.playerRef = null;
    }
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
    if (this.channel) {
      try {
        this.channel.postMessage({ type: 'leave', from: this.playerId });
        this.channel.close();
      } catch { /* ignore */ }
      this.channel = null;
    }
  }
}
