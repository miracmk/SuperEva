import type { HudState, ProjectedLabel } from '../babylon/GameEngineBabylon';

export interface OverlayCallbacks {
  onStartLevel: (levelIndex: number) => void;
  onReplay: () => void;
  onMenu: () => void;
  onToggleMute: () => void;
  onRestart: () => void;
  onToggleTouch: () => void;
}

export class OverlayUI {
  private readonly root: HTMLDivElement;
  private readonly menuEl: HTMLDivElement;
  private readonly hudEl: HTMLDivElement;
  private readonly victoryEl: HTMLDivElement;
  private readonly bannerEl: HTMLDivElement;
  private readonly labelsEl: HTMLDivElement;
  private readonly loadingEl: HTMLDivElement;
  private readonly loadingTextEl: HTMLDivElement;

  private readonly miracHeartsEl: HTMLSpanElement;
  private readonly miracStatusEl: HTMLSpanElement;
  private readonly elisHeartsEl: HTMLSpanElement;
  private readonly elisStatusEl: HTMLSpanElement;
  private readonly levelEl: HTMLDivElement;
  private readonly scoreEl: HTMLDivElement;
  private readonly muteBtn: HTMLButtonElement;
  private readonly bossWrap: HTMLDivElement;
  private readonly bossFill: HTMLDivElement;
  private readonly victoryScoreEl: HTMLDivElement;
  private readonly bannerTitleEl: HTMLDivElement;
  private readonly bannerSubEl: HTMLDivElement;

  private readonly labelPool = new Map<string, HTMLDivElement>();

  constructor(parent: HTMLElement, callbacks: OverlayCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'ui-root';
    parent.appendChild(this.root);

    this.labelsEl = document.createElement('div');
    this.labelsEl.className = 'labels-layer';
    this.root.appendChild(this.labelsEl);

    this.loadingEl = document.createElement('div');
    this.loadingEl.className = 'loading-overlay hidden';
    this.loadingEl.innerHTML = `
      <div class="loading-card">
        <div class="loading-spinner"></div>
        <div id="loading-text" class="loading-text">3D Dünya & İskelet Modelleri Yükleniyor...</div>
      </div>
    `;
    this.root.appendChild(this.loadingEl);
    this.loadingTextEl = this.loadingEl.querySelector('#loading-text') as HTMLDivElement;

    // Konsept C Frosted-Glass HUD with miniature Pixar character portraits!
    this.hudEl = document.createElement('div');
    this.hudEl.className = 'hud-bar hidden';
    this.hudEl.innerHTML = `
      <div class="player-pill">
        <img src="./assets/characters/mirac.png" class="hud-avatar blue-ring" alt="Miraç" />
        <div class="player-meta">
          <div class="hud-name blue">P1 Miraç</div>
          <div class="hud-row">
            <span id="hud-mirac-hearts" class="hud-hearts"></span>
            <span id="hud-mirac-status" class="hud-status"></span>
          </div>
        </div>
      </div>
      <div class="hud-center-pill">
        <div id="hud-level" class="hud-level">Bölüm 1/4 — Güneşli Vadi</div>
        <div id="hud-score" class="hud-score">⭐ Skor: 0</div>
      </div>
      <div class="hud-right-wrap">
        <div class="player-pill">
          <div class="player-meta right">
            <div class="hud-name pink">P2 Elis Eva</div>
            <div class="hud-row">
              <span id="hud-elis-status" class="hud-status"></span>
              <span id="hud-elis-hearts" class="hud-hearts"></span>
            </div>
          </div>
          <img src="./assets/characters/elis_eva.png" class="hud-avatar pink-ring" alt="Elis Eva" />
        </div>
        <div class="hud-actions">
          <button id="hud-touch" class="icon-btn" title="Dokunmatik Kontroller">🎮</button>
          <button id="hud-mute" class="icon-btn" title="Ses Aç/Kapat [M]">🔊</button>
          <button id="hud-restart" class="icon-btn" title="Yeniden Başlat [R]">↺</button>
          <button id="hud-menu" class="icon-btn" title="Ana Menü [ESC]">☰</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.hudEl);

    this.bossWrap = document.createElement('div');
    this.bossWrap.className = 'boss-bar hidden';
    this.bossWrap.innerHTML = `
      <div class="boss-title">👑 Gölge Kralı</div>
      <div class="boss-track"><div id="boss-fill" class="boss-fill"></div></div>
    `;
    this.root.appendChild(this.bossWrap);

    this.bannerEl = document.createElement('div');
    this.bannerEl.className = 'level-banner hidden';
    this.bannerEl.innerHTML = `
      <span id="banner-title" class="banner-title"></span>
      <span class="banner-sep">•</span>
      <span id="banner-sub" class="banner-sub"></span>
    `;
    this.root.appendChild(this.bannerEl);

    // Menu Overlay over live Konsept A 3D diorama (tek hizalı sky-glass/pill kartlar!)
    this.menuEl = document.createElement('div');
    this.menuEl.className = 'menu-overlay';
    this.menuEl.innerHTML = `
      <div class="menu-header">
        <h1 class="game-title">SuperEva</h1>
        <p class="game-subtitle">Güneşli Vadi’den Gölge Şatosu’na — Felekşan’ı Kurtarın!</p>
      </div>
      <div class="menu-footer">
        <div class="controls-strip">
          <div class="ctrl-card blue-border">
            <img src="./assets/characters/mirac.png" class="ctrl-thumb" alt="Miraç" />
            <div class="ctrl-text"><strong>Miraç</strong><br/><kbd>←</kbd> <kbd>→</kbd> Koş • <kbd>↑</kbd> <kbd>Space</kbd> Zıpla • <kbd>↓</kbd> Eğil</div>
          </div>
          <div class="ctrl-card pink-border">
            <img src="./assets/characters/elis_eva.png" class="ctrl-thumb" alt="Elis Eva" />
            <div class="ctrl-text"><strong>Elis Eva</strong><br/><kbd>A</kbd> <kbd>D</kbd> Koş • <kbd>W</kbd> Zıpla • <kbd>S</kbd> Eğil</div>
          </div>
        </div>
        <button id="btn-play" class="btn-primary">OYUNA BAŞLA</button>
        <div class="level-pills">
          <button data-lvl="0" class="pill">1: Güneşli Vadi</button>
          <button data-lvl="1" class="pill">2: Kristal Mağara</button>
          <button data-lvl="2" class="pill">3: Bulut Krallığı</button>
          <button data-lvl="3" class="pill boss">4: Gölge Şatosu (Boss)</button>
        </div>
        <div class="menu-hint-pill">[M] Ses • [R] Yeniden • [ESC] Menü • ⚡ Yıldız Gücü • 🛡️ Kristal Kalkan</div>
      </div>
      <div class="version-badge">v5.0 • Konsept A + Mobil</div>
    `;
    this.root.appendChild(this.menuEl);

    // Victory Overlay
    this.victoryEl = document.createElement('div');
    this.victoryEl.className = 'victory-overlay hidden';
    this.victoryEl.innerHTML = `
      <div class="victory-header">
        <h2 class="victory-title">Felekşan’ı Kurtardınız!</h2>
        <p class="victory-sub">Tebrikler Miraç ve Elis Eva!</p>
        <div id="victory-score" class="victory-score">Toplam Skor: 0</div>
      </div>
      <div class="victory-actions">
        <button id="btn-replay" class="btn-primary green">TEKRAR OYNA</button>
        <button id="btn-home" class="btn-secondary">ANA MENÜ</button>
      </div>
    `;
    this.root.appendChild(this.victoryEl);

    this.miracHeartsEl = this.hudEl.querySelector('#hud-mirac-hearts') as HTMLSpanElement;
    this.miracStatusEl = this.hudEl.querySelector('#hud-mirac-status') as HTMLSpanElement;
    this.elisHeartsEl = this.hudEl.querySelector('#hud-elis-hearts') as HTMLSpanElement;
    this.elisStatusEl = this.hudEl.querySelector('#hud-elis-status') as HTMLSpanElement;
    this.levelEl = this.hudEl.querySelector('#hud-level') as HTMLDivElement;
    this.scoreEl = this.hudEl.querySelector('#hud-score') as HTMLDivElement;
    this.muteBtn = this.hudEl.querySelector('#hud-mute') as HTMLButtonElement;
    this.bossFill = this.bossWrap.querySelector('#boss-fill') as HTMLDivElement;
    this.victoryScoreEl = this.victoryEl.querySelector('#victory-score') as HTMLDivElement;
    this.bannerTitleEl = this.bannerEl.querySelector('#banner-title') as HTMLDivElement;
    this.bannerSubEl = this.bannerEl.querySelector('#banner-sub') as HTMLDivElement;

    this.menuEl.querySelector('#btn-play')?.addEventListener('click', () => callbacks.onStartLevel(0));
    this.menuEl.querySelectorAll('[data-lvl]').forEach((el) => {
      el.addEventListener('click', () => {
        const idx = Number((el as HTMLElement).dataset.lvl ?? '0');
        callbacks.onStartLevel(idx);
      });
    });
    this.victoryEl.querySelector('#btn-replay')?.addEventListener('click', () => callbacks.onReplay());
    this.victoryEl.querySelector('#btn-home')?.addEventListener('click', () => callbacks.onMenu());
    this.muteBtn.addEventListener('click', () => callbacks.onToggleMute());
    this.hudEl.querySelector('#hud-touch')?.addEventListener('click', () => callbacks.onToggleTouch());
    this.hudEl.querySelector('#hud-restart')?.addEventListener('click', () => callbacks.onRestart());
    this.hudEl.querySelector('#hud-menu')?.addEventListener('click', () => callbacks.onMenu());
  }

  private renderHearts(count: number): string {
    return [0, 1, 2].map((i) => (i < count ? '❤️' : '🖤')).join('');
  }

  public setLoading(active: boolean, text?: string): void {
    if (text) {
      this.loadingTextEl.textContent = text;
    }
    this.loadingEl.classList.toggle('hidden', !active);
  }

  public updateHud(state: HudState): void {
    this.menuEl.classList.toggle('hidden', state.mode !== 'menu');
    this.hudEl.classList.toggle('hidden', state.mode !== 'playing' && state.mode !== 'level_clear');
    this.victoryEl.classList.toggle('hidden', state.mode !== 'victory');

    if (state.mode === 'playing' || state.mode === 'level_clear') {
      this.levelEl.textContent = `Bölüm ${state.levelId}/${state.totalLevels} — ${state.levelName}`;
      this.scoreEl.textContent = `⭐ Skor: ${state.score}`;
      this.muteBtn.textContent = state.muted ? '🔇' : '🔊';
      this.miracHeartsEl.textContent = this.renderHearts(state.miracHearts);
      this.elisHeartsEl.textContent = this.renderHearts(state.elisHearts);

      if (state.miracRespawnSec > 0) {
        this.miracStatusEl.style.color = '#fde047';
        this.miracStatusEl.textContent = `Dönüyor: ${state.miracRespawnSec}s`;
      } else if (state.miracPower) {
        this.miracStatusEl.style.color = state.miracPower.color;
        this.miracStatusEl.textContent = state.miracPower.label;
      } else {
        this.miracStatusEl.textContent = '';
      }

      if (state.elisRespawnSec > 0) {
        this.elisStatusEl.style.color = '#fde047';
        this.elisStatusEl.textContent = `Dönüyor: ${state.elisRespawnSec}s`;
      } else if (state.elisPower) {
        this.elisStatusEl.style.color = state.elisPower.color;
        this.elisStatusEl.textContent = state.elisPower.label;
      } else {
        this.elisStatusEl.textContent = '';
      }

      const showBoss = state.bossMaxHp > 0 && state.bossHp > 0;
      this.bossWrap.classList.toggle('hidden', !showBoss);
      if (showBoss) {
        this.bossFill.style.width = `${(state.bossHp / state.bossMaxHp) * 100}%`;
      }
    } else {
      this.bossWrap.classList.add('hidden');
    }

    if (state.bannerTitle) {
      this.bannerTitleEl.textContent = state.bannerTitle;
      this.bannerSubEl.textContent = state.bannerSub;
      this.bannerEl.classList.remove('hidden');
    } else {
      this.bannerEl.classList.add('hidden');
    }

    if (state.mode === 'victory') {
      this.victoryScoreEl.textContent = `Toplam Skor: ${state.score}`;
    }
  }

  public updateLabels(labels: ProjectedLabel[]): void {
    const alive = new Set<string>();
    for (const l of labels) {
      alive.add(l.id);
      let el = this.labelPool.get(l.id);
      if (!el) {
        el = document.createElement('div');
        el.className = `floating-label ${l.size ?? 'sm'}`;
        this.labelsEl.appendChild(el);
        this.labelPool.set(l.id, el);
      }
      el.textContent = l.text;
      el.style.color = l.color;
      el.style.transform = `translate(${Math.round(l.x)}px, ${Math.round(l.y)}px) translate(-50%, -100%)`;
    }
    for (const [id, el] of this.labelPool.entries()) {
      if (!alive.has(id)) {
        el.remove();
        this.labelPool.delete(id);
      }
    }
  }
}
