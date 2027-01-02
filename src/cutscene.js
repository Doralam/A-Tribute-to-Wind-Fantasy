/**
 * src/cutscene.js — V2.2 電影級 AVG 過場動畫引擎
 * 功能：
 * - 上下半透明電影黑邊 (Letterbox)
 * - 16:9 劇情 CG 舞台＋平滑 Ken Burns 鏡頭推近／平移
 * - 過場特效：white_flash、purple_lightning、shake、gold_burst、gold_feather_rain、ancient_echo
 * - 左右大頭立繪情緒動態（bounce / shake / comm 水晶通訊波紋框）＋ 頭頂 SVG 表情氣泡
 * - 深藍金邊高可讀對話框（15–16px、行距 1.55）、逐字打字機音效、跳過掣、2 選 1 互動選項
 * - 防硬切佇列：開住彈窗／衝裝期間自動排隊，等關窗後 0.8s（衝裝成功 1.5s）先彈出
 * - 非阻斷側邊賀電氣泡 showSideToast()（Lv.5 技 2 解鎖、Boss 50% 小翼「噗扭！」庇護）
 */

import { SVG_ICONS, CG_CATALOG, CLASSES, createPortraitDataUrl, getOutfitImage } from './assetManifest.js';
import { renderOutfitPortraitDataUrl } from './skins.js';

function esc(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export class CutsceneEngine {
  constructor(avgLayerEl, toastLayerEl, assets, audio, callbacks) {
    this.avgLayer = avgLayerEl;
    this.toastLayer = toastLayerEl;
    this.assets = assets;
    this.audio = audio;
    this.cb = callbacks || {};

    this.portraits = {
      lilith: createPortraitDataUrl(assets.char_maid, 'cut_lilith'),
      sebas: createPortraitDataUrl(assets.char_butler, 'cut_sebas'),
      blacksmith: createPortraitDataUrl(assets.npc_blacksmith, 'cut_blacksmith'),
      xiaoyi: createPortraitDataUrl(assets.mob_slime, 'cut_xiaoyi'),
      angel_king: createPortraitDataUrl(assets.mob_angel_king, 'cut_angel_king'),
      npc_merchant_equip: createPortraitDataUrl(assets.npc_merchant_equip, 'cut_equip_shop'),
      npc_merchant_item: createPortraitDataUrl(assets.npc_merchant_item, 'cut_item_shop'),
      npc_quest_ranger: createPortraitDataUrl(assets.npc_quest_ranger, 'cut_quest_ranger'),
    };
    this.cgUrls = {};
    for (const cg of CG_CATALOG) {
      const img = assets[cg.assetKey];
      if (img) {
        try {
          const c = document.createElement('canvas');
          c.width = img.naturalWidth || img.width || 1024;
          c.height = img.naturalHeight || img.height || 576;
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          this.cgUrls[cg.assetKey] = c.toDataURL('image/jpeg', 0.84);
        } catch {
          this.cgUrls[cg.assetKey] = `/assets/${cg.assetKey}.jpg`;
        }
      }
    }

    this.active = false;
    this.queue = [];
    this.pollTimer = null;
    this.typeTimer = null;
    this.state = null;
    this.toastTimer = null;
    this._onKeyDown = (e) => {
      if (!this.active || !this.state || this.state.awaitingChoice) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopPropagation();
        this._advance();
      }
    };
    window.addEventListener('keydown', this._onKeyDown);
  }

  destroy() {
    clearInterval(this.pollTimer);
    clearInterval(this.typeTimer);
    clearTimeout(this.toastTimer);
    window.removeEventListener('keydown', this._onKeyDown);
  }

  getCgUrl(assetKey) {
    return this.cgUrls[assetKey] || `/assets/${assetKey}.jpg`;
  }

  _getPortrait(speakerKey) {
    if (speakerKey === 'player') {
      const clsId = this.cb.getPlayerClassId?.() || 'maid';
      const cls = CLASSES[clsId] || CLASSES.maid;
      const outfitId = this.cb.getPlayerOutfitId?.();
      return renderOutfitPortraitDataUrl(clsId, outfitId, this.assets[cls.spriteKey], getOutfitImage)
        || createPortraitDataUrl(this.assets[cls.spriteKey], `cut_player_${clsId}`);
    }
    return this.portraits[speakerKey] || this.portraits.lilith;
  }

  isPlaying() {
    return this.active;
  }

  /**
   * 防硬切排隊播放：若玩家正開住衝裝／背囊等彈窗，等待關窗後延遲 delayMs 先播放
   */
  enqueue(scene, opts = {}) {
    if (!scene?.lines?.length) {
      opts.onComplete?.();
      return;
    }
    const readyAt = Date.now() + (opts.delayMs ?? 0);
    this.queue.push({ scene, opts, readyAt });
    this._scheduleQueuePoll();
  }

  _scheduleQueuePoll() {
    if (this.pollTimer) return;
    this.pollTimer = setInterval(() => {
      if (this.active) return;
      if (this.queue.length === 0) {
        clearInterval(this.pollTimer);
        this.pollTimer = null;
        return;
      }
      const busy = this.cb.isUiBusy?.();
      if (busy) {
        // 等玩家關窗後額外延遲 0.8s，唔好硬切畫面
        this.queue[0].readyAt = Math.max(this.queue[0].readyAt, Date.now() + 800);
        return;
      }
      if (Date.now() >= this.queue[0].readyAt) {
        const item = this.queue.shift();
        this.play(item.scene, item.opts);
      }
    }, 180);
  }

  play(scene, opts = {}) {
    if (!scene?.lines?.length) {
      opts.onComplete?.();
      return;
    }
    clearInterval(this.typeTimer);
    this.active = true;
    this.cb.onDialogueActive?.(true);

    if (scene.unlockCg) {
      this.cb.onUnlockCg?.(scene.unlockCg);
    }

    this.state = {
      scene,
      lines: scene.lines.map((l) => ({ ...l })),
      idx: 0,
      charIdx: 0,
      awaitingChoice: false,
      currentCg: scene.cg || '',
      currentKb: scene.kenBurns || 'kenburns-in',
      onComplete: opts.onComplete || null,
      leftSpeaker: '',
      rightSpeaker: '',
    };

    this._renderFrame();
  }

  _renderFrame() {
    const st = this.state;
    if (!st || st.idx >= st.lines.length) {
      this._finish();
      return;
    }

    const line = st.lines[st.idx];
    if (line.cg !== undefined) {
      st.currentCg = line.cg;
      if (line.cg) this.cb.onUnlockCg?.(line.cg);
    }
    if (line.kenBurns) st.currentKb = line.kenBurns;

    const side = line.side || (line.speaker === 'sebas' || line.speaker === 'blacksmith' || line.speaker === 'angel_king' ? 'right' : 'left');
    if (line.speaker && line.speaker !== 'narrator') {
      if (side === 'left') st.leftSpeaker = line.speaker;
      else st.rightSpeaker = line.speaker;
    }

    const letterbox = st.scene.letterbox !== false;
    const isComm = Boolean(line.comm);
    const fxClass = line.fx ? `cs-fx-${line.fx}` : '';
    const emoKey = line.emotionIcon || '';
    const emoSvg = emoKey && SVG_ICONS[emoKey] ? SVG_ICONS[emoKey] : '';
    const animClass = line.anim ? `port-anim-${line.anim}` : '';

    const featherHtml = line.fx === 'gold_feather_rain'
      ? Array.from({ length: 16 }).map((_, i) => `<span class="cs-feather" style="--fx:${(i * 6.5 + 3) % 98}%;--fd:-${(i * 0.45).toFixed(2)}s;--fdur:${5 + (i % 4)}s;"></span>`).join('')
      : '';

    const ancientQuoteHtml = line.fx === 'ancient_echo'
      ? `<div class="cs-ancient-tablet">
           <div class="cs-ancient-glow">${SVG_ICONS.seal}<span>古老石碑的回音</span></div>
           <div class="cs-ancient-text">${esc(line.tabletText || line.text)}</div>
         </div>`
      : '';

    this.avgLayer.innerHTML = `
      <div class="cutscene-overlay ${letterbox ? 'with-letterbox' : ''} ${fxClass}" id="cs-root">
        ${letterbox ? '<div class="cinema-bar top"></div><div class="cinema-bar bottom"></div>' : ''}
        <div class="cs-flash-layer ${line.fx === 'white_flash' ? 'flash-white' : line.fx === 'purple_lightning' ? 'flash-lightning' : line.fx === 'gold_burst' ? 'flash-gold' : ''}"></div>
        ${featherHtml ? `<div class="cs-feather-layer" aria-hidden="true">${featherHtml}</div>` : ''}

        <button id="cs-skip-btn" class="cs-skip-btn" type="button">跳過</button>

        <div class="cs-stage">
          ${st.currentCg ? `
            <div class="cutscene-cg-frame">
              <img class="cutscene-cg-img ${st.currentKb}" src="${esc(this.getCgUrl(st.currentCg))}" alt="" draggable="false" />
              <div class="cutscene-cg-vignette"></div>
            </div>
          ` : ''}
          ${ancientQuoteHtml}
        </div>

        <div class="cs-dialog-dock">
          <div class="cs-portraits-row">
            <div class="cs-portrait-slot left ${side === 'left' && line.speaker !== 'narrator' ? 'speaking' : 'dim'}">
              ${st.leftSpeaker ? `
                <div class="cs-port-frame ${side === 'left' && isComm ? 'comm-frame' : ''} ${side === 'left' ? animClass : ''}">
                  <img src="${this._getPortrait(st.leftSpeaker)}" alt="" draggable="false" />
                  ${side === 'left' && emoSvg ? `<span class="cs-emo-bubble">${emoSvg}</span>` : ''}
                </div>
              ` : ''}
            </div>
            <div class="cs-portrait-slot right ${side === 'right' && line.speaker !== 'narrator' ? 'speaking' : 'dim'}">
              ${st.rightSpeaker ? `
                <div class="cs-port-frame ${side === 'right' && isComm ? 'comm-frame' : ''} ${side === 'right' ? animClass : ''}">
                  <img src="${this._getPortrait(st.rightSpeaker)}" alt="" draggable="false" />
                  ${side === 'right' && emoSvg ? `<span class="cs-emo-bubble">${emoSvg}</span>` : ''}
                </div>
              ` : ''}
            </div>
          </div>

          <div class="cs-dialog-box ${isComm ? 'comm-box' : ''}" id="cs-box">
            <div class="cs-speaker-bar">
              <span class="cs-speaker-pill ${isComm ? 'comm-pill' : ''}">
                ${isComm ? SVG_ICONS.sparkle : ''}${esc(line.name || '旁白')}
              </span>
              <span class="cs-chapter-tag">${esc(st.scene.chapter || '')}</span>
            </div>
            <div id="cs-text" class="cs-text"></div>
            <div id="cs-choices" class="cs-choices hidden"></div>
            <div id="cs-hint" class="cs-hint">點擊任意處繼續 ▾</div>
          </div>
        </div>
      </div>
    `;

    const textEl = this.avgLayer.querySelector('#cs-text');
    const choicesEl = this.avgLayer.querySelector('#cs-choices');
    const hintEl = this.avgLayer.querySelector('#cs-hint');
    const fullText = line.text || '';

    clearInterval(this.typeTimer);
    st.charIdx = 0;
    st.awaitingChoice = false;

    this.typeTimer = setInterval(() => {
      st.charIdx += 1;
      textEl.textContent = fullText.slice(0, st.charIdx);
      if (st.charIdx % 3 === 0) this.audio?.playDialogueTick?.();
      if (st.charIdx >= fullText.length) {
        clearInterval(this.typeTimer);
        this._finishTyping(line, choicesEl, hintEl);
      }
    }, 24);

    this.avgLayer.querySelector('#cs-skip-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.audio?.playClick?.();
      clearInterval(this.typeTimer);
      st.idx = st.lines.length;
      this._renderFrame();
    });

    this.avgLayer.querySelector('#cs-root').addEventListener('click', (e) => {
      if (e.target.closest('.cs-choice-btn') || e.target.closest('#cs-skip-btn')) return;
      this._advance();
    });
  }

  _advance() {
    const st = this.state;
    if (!st || st.idx >= st.lines.length) return;
    const line = st.lines[st.idx];
    const fullText = line.text || '';
    const textEl = this.avgLayer.querySelector('#cs-text');
    const choicesEl = this.avgLayer.querySelector('#cs-choices');
    const hintEl = this.avgLayer.querySelector('#cs-hint');
    if (st.charIdx < fullText.length) {
      clearInterval(this.typeTimer);
      st.charIdx = fullText.length;
      if (textEl) textEl.textContent = fullText;
      if (choicesEl && hintEl) this._finishTyping(line, choicesEl, hintEl);
    } else if (!st.awaitingChoice) {
      this.audio?.playClick?.();
      st.idx += 1;
      this._renderFrame();
    }
  }

  _finishTyping(line, choicesEl, hintEl) {
    const st = this.state;
    if (!st || !line.choices?.length) return;
    st.awaitingChoice = true;
    hintEl.textContent = '請選擇你的回應';
    choicesEl.classList.remove('hidden');
    choicesEl.innerHTML = line.choices.map((ch, i) => `
      <button class="cs-choice-btn" data-ci="${i}" type="button">
        <span class="cs-choice-arrow">▸</span><span>${esc(ch.label)}</span>
      </button>
    `).join('');

    choicesEl.querySelectorAll('.cs-choice-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const choice = line.choices[Number(btn.dataset.ci)];
        this.audio?.playClick?.();
        st.awaitingChoice = false;
        if (choice.replies?.length) {
          st.lines.splice(st.idx + 1, 0, ...choice.replies.map((r) => ({ ...r })));
        } else if (choice.reply) {
          st.lines.splice(st.idx + 1, 0, {
            speaker: choice.replySpeaker || line.speaker,
            name: choice.replyName || line.name,
            side: choice.replySide,
            anim: choice.replyAnim || 'bounce',
            emotionIcon: choice.replyEmotion || '',
            text: choice.reply,
          });
        }
        st.idx += 1;
        this._renderFrame();
      });
    });
  }

  _finish() {
    clearInterval(this.typeTimer);
    this.avgLayer.innerHTML = '';
    const done = this.state?.onComplete;
    const finishedScene = this.state?.scene;
    this.state = null;
    this.active = false;
    this.cb.onDialogueActive?.(false);
    if (finishedScene?.id) {
      this.cb.onSceneComplete?.(finishedScene.id);
    }
    done?.();
  }

  /**
   * 輕量非阻斷側邊賀電氣泡（不打斷戰鬥）
   */
  showSideToast({ speaker = 'lilith', name = '莉莉絲', text = '', duration = 4200, badge = '' }) {
    if (!this.toastLayer) return;
    clearTimeout(this.toastTimer);
    const port = this._getPortrait(speaker);
    this.toastLayer.innerHTML = `
      <div class="side-toast">
        <img class="side-toast-port" src="${port}" alt="${esc(name)}" />
        <div class="side-toast-body">
          <div class="side-toast-title">${badge ? `<span class="side-toast-badge">${esc(badge)}</span>` : ''}${esc(name)}</div>
          <div class="side-toast-text">${esc(text)}</div>
        </div>
      </div>
    `;
    this.toastTimer = setTimeout(() => {
      if (this.toastLayer) this.toastLayer.innerHTML = '';
    }, duration);
  }
}
