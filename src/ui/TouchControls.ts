export type TouchAction = 'left' | 'right' | 'jump' | 'crouch';
export type TouchPlayerId = 'mirac' | 'elis_eva';
export type AutoPartnerMode = 'off' | 'elis_follows' | 'mirac_follows';
export type TouchLayoutMode = 'solo' | 'duo';

export interface TouchControlsCallbacks {
  onVirtualInput: (id: TouchPlayerId, action: TouchAction, active: boolean) => void;
  onAutoPartnerChange: (mode: AutoPartnerMode) => void;
}

/**
 * SuperEva v5.0 — Tam Multitouch Mobil & Tablet Oyun Kumandası.
 * - Telefon (`solo`): Sol alt ←/→/↓ (parmak kaydırma destekli), Sağ alt büyük ⬆ ZIPLA + P1/P2 geçiş.
 *   Kontrol edilmeyen partner akıllı takip yapay zekasıyla otomatik oynar!
 * - Tablet (`duo`): Aynı ekranda sol yarı Elis Eva, sağ yarı Miraç bağımsız multitouch.
 * - `pointercancel` ve `lostpointercapture` ile takılı kalma sıfır.
 */
export class TouchControls {
  private readonly root: HTMLDivElement;
  private readonly topStrip: HTMLDivElement;
  private readonly modeBtn: HTMLButtonElement;
  private readonly activeCharBtn: HTMLButtonElement;
  private readonly soloPad: HTMLDivElement;
  private readonly duoPad: HTMLDivElement;
  private readonly callbacks: TouchControlsCallbacks;

  private readonly isTouchCapable: boolean;
  private enabled = false;
  private inGameplay = false;
  private layoutMode: TouchLayoutMode;
  private activePlayer: TouchPlayerId = 'mirac';
  private readonly pressedKeys = new Set<string>();

  constructor(parent: HTMLElement, callbacks: TouchControlsCallbacks) {
    this.callbacks = callbacks;
    this.isTouchCapable =
      window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints ?? 0) > 0;
    this.enabled = this.isTouchCapable;
    this.layoutMode = window.innerWidth >= 900 ? 'duo' : 'solo';

    this.root = document.createElement('div');
    this.root.className = 'touch-root hidden';
    parent.appendChild(this.root);

    this.root.addEventListener('contextmenu', (e) => e.preventDefault());

    // Kompakt mobil mod geçiş şeridi
    this.topStrip = document.createElement('div');
    this.topStrip.className = 'touch-mode-strip';
    this.modeBtn = document.createElement('button');
    this.modeBtn.type = 'button';
    this.modeBtn.className = 'touch-chip';
    this.modeBtn.addEventListener('click', () => this.toggleLayoutMode());

    this.activeCharBtn = document.createElement('button');
    this.activeCharBtn.type = 'button';
    this.activeCharBtn.className = 'touch-chip';
    this.activeCharBtn.addEventListener('click', () => this.toggleActivePlayer());

    this.topStrip.appendChild(this.modeBtn);
    this.topStrip.appendChild(this.activeCharBtn);
    this.root.appendChild(this.topStrip);

    // SOLO (Telefon + Oto Partner) Pad
    this.soloPad = document.createElement('div');
    this.soloPad.className = 'touch-pad-solo';
    this.soloPad.innerHTML = `
      <div class="touch-cluster left-cluster">
        <div class="touch-dpad-row" data-swipe-group="solo">
          <button type="button" class="touch-btn dir" data-action="left" aria-label="Sola">◀</button>
          <button type="button" class="touch-btn dir" data-action="right" aria-label="Sağa">▶</button>
        </div>
        <button type="button" class="touch-btn crouch" data-action="crouch" aria-label="Eğil">▼ Eğil</button>
      </div>
      <div class="touch-cluster right-cluster">
        <button type="button" class="touch-btn jump" data-action="jump" aria-label="Zıpla">⬆<span>ZIPLA</span></button>
      </div>
    `;
    this.root.appendChild(this.soloPad);

    // DUO (Tablet 2 Kişilik Aynı Ekran) Pad
    this.duoPad = document.createElement('div');
    this.duoPad.className = 'touch-pad-duo';
    this.duoPad.innerHTML = `
      <div class="touch-half elis-half">
        <div class="touch-badge pink">Elis Eva</div>
        <div class="touch-duo-row">
          <button type="button" class="touch-btn dir sm pink" data-player="elis_eva" data-action="left" aria-label="Elis Sola">◀</button>
          <button type="button" class="touch-btn dir sm pink" data-player="elis_eva" data-action="right" aria-label="Elis Sağa">▶</button>
          <button type="button" class="touch-btn crouch sm pink" data-player="elis_eva" data-action="crouch" aria-label="Elis Eğil">▼</button>
          <button type="button" class="touch-btn jump sm pink" data-player="elis_eva" data-action="jump" aria-label="Elis Zıpla">⬆</button>
        </div>
      </div>
      <div class="touch-half mirac-half">
        <div class="touch-badge blue">Miraç</div>
        <div class="touch-duo-row">
          <button type="button" class="touch-btn dir sm blue" data-player="mirac" data-action="left" aria-label="Miraç Sola">◀</button>
          <button type="button" class="touch-btn dir sm blue" data-player="mirac" data-action="right" aria-label="Miraç Sağa">▶</button>
          <button type="button" class="touch-btn crouch sm blue" data-player="mirac" data-action="crouch" aria-label="Miraç Eğil">▼</button>
          <button type="button" class="touch-btn jump sm blue" data-player="mirac" data-action="jump" aria-label="Miraç Zıpla">⬆</button>
        </div>
      </div>
    `;
    this.root.appendChild(this.duoPad);

    this.bindSoloButtons();
    this.bindDuoButtons();
    this.refreshUI();
  }

  public get isEnabled(): boolean {
    return this.enabled;
  }

  public setInGameplay(active: boolean): void {
    this.inGameplay = active;
    if (!active) {
      this.releaseAll();
      this.callbacks.onAutoPartnerChange('off');
    } else {
      this.syncAutoPartner();
    }
    this.refreshUI();
  }

  public toggleEnabled(): void {
    this.enabled = !this.enabled;
    if (!this.enabled) {
      this.releaseAll();
      this.callbacks.onAutoPartnerChange('off');
    } else {
      this.syncAutoPartner();
    }
    this.refreshUI();
  }

  private toggleLayoutMode(): void {
    this.releaseAll();
    this.layoutMode = this.layoutMode === 'solo' ? 'duo' : 'solo';
    this.syncAutoPartner();
    this.refreshUI();
  }

  private toggleActivePlayer(): void {
    this.releaseAll();
    this.activePlayer = this.activePlayer === 'mirac' ? 'elis_eva' : 'mirac';
    this.syncAutoPartner();
    this.refreshUI();
  }

  private syncAutoPartner(): void {
    if (!this.enabled || !this.inGameplay || this.layoutMode === 'duo') {
      this.callbacks.onAutoPartnerChange('off');
      return;
    }
    this.callbacks.onAutoPartnerChange(
      this.activePlayer === 'mirac' ? 'elis_follows' : 'mirac_follows',
    );
  }

  private emit(id: TouchPlayerId, action: TouchAction, active: boolean): void {
    const key = `${id}:${action}`;
    if (active) {
      this.pressedKeys.add(key);
    } else {
      this.pressedKeys.delete(key);
    }
    this.callbacks.onVirtualInput(id, action, active);
  }

  private releaseAll(): void {
    for (const key of Array.from(this.pressedKeys)) {
      const [id, action] = key.split(':') as [TouchPlayerId, TouchAction];
      this.callbacks.onVirtualInput(id, action, false);
    }
    this.pressedKeys.clear();
    this.root.querySelectorAll('.touch-btn.active').forEach((el) => el.classList.remove('active'));
  }

  private bindSoloButtons(): void {
    const swipeRow = this.soloPad.querySelector('[data-swipe-group="solo"]') as HTMLDivElement;
    const leftBtn = swipeRow.querySelector('[data-action="left"]') as HTMLButtonElement;
    const rightBtn = swipeRow.querySelector('[data-action="right"]') as HTMLButtonElement;
    const rowPointers = new Map<number, 'left' | 'right'>();

    const applyRowState = (): void => {
      let hasLeft = false;
      let hasRight = false;
      for (const dir of rowPointers.values()) {
        if (dir === 'left') hasLeft = true;
        if (dir === 'right') hasRight = true;
      }
      leftBtn.classList.toggle('active', hasLeft);
      rightBtn.classList.toggle('active', hasRight);
      this.emit(this.activePlayer, 'left', hasLeft);
      this.emit(this.activePlayer, 'right', hasRight);
    };

    const pickDir = (clientX: number): 'left' | 'right' => {
      const rect = swipeRow.getBoundingClientRect();
      return clientX < rect.left + rect.width * 0.5 ? 'left' : 'right';
    };

    swipeRow.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      swipeRow.setPointerCapture(e.pointerId);
      rowPointers.set(e.pointerId, pickDir(e.clientX));
      applyRowState();
    });
    swipeRow.addEventListener('pointermove', (e) => {
      if (!rowPointers.has(e.pointerId)) return;
      e.preventDefault();
      rowPointers.set(e.pointerId, pickDir(e.clientX));
      applyRowState();
    });
    const endRow = (e: PointerEvent): void => {
      if (!rowPointers.delete(e.pointerId)) return;
      applyRowState();
    };
    swipeRow.addEventListener('pointerup', endRow);
    swipeRow.addEventListener('pointercancel', endRow);
    swipeRow.addEventListener('lostpointercapture', endRow);

    this.soloPad.querySelectorAll('[data-action="jump"], [data-action="crouch"]').forEach((el) => {
      const btn = el as HTMLButtonElement;
      const action = btn.dataset.action as TouchAction;
      const activeIds = new Set<number>();
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        activeIds.add(e.pointerId);
        btn.classList.add('active');
        this.emit(this.activePlayer, action, true);
      });
      const release = (e: PointerEvent): void => {
        if (!activeIds.delete(e.pointerId)) return;
        if (activeIds.size === 0) {
          btn.classList.remove('active');
          this.emit(this.activePlayer, action, false);
        }
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    });
  }

  private bindDuoButtons(): void {
    this.duoPad.querySelectorAll('.touch-btn').forEach((el) => {
      const btn = el as HTMLButtonElement;
      const pid = btn.dataset.player as TouchPlayerId;
      const action = btn.dataset.action as TouchAction;
      const activeIds = new Set<number>();
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        activeIds.add(e.pointerId);
        btn.classList.add('active');
        this.emit(pid, action, true);
      });
      const release = (e: PointerEvent): void => {
        if (!activeIds.delete(e.pointerId)) return;
        if (activeIds.size === 0) {
          btn.classList.remove('active');
          this.emit(pid, action, false);
        }
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('lostpointercapture', release);
    });
  }

  private refreshUI(): void {
    const show = this.enabled && this.inGameplay;
    this.root.classList.toggle('hidden', !show);
    this.soloPad.classList.toggle('hidden', this.layoutMode !== 'solo');
    this.duoPad.classList.toggle('hidden', this.layoutMode !== 'duo');
    this.activeCharBtn.classList.toggle('hidden', this.layoutMode !== 'solo');
    this.modeBtn.textContent = this.layoutMode === 'solo' ? '📱 Tek Ekran' : '🎮 2P Tablet';
    this.activeCharBtn.textContent =
      this.activePlayer === 'mirac' ? 'P1 Miraç (Oto: Elis)' : 'P2 Elis Eva (Oto: Miraç)';
  }
}
