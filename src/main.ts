import './style.css';
import { GameEngineBabylon } from './babylon/GameEngineBabylon';
import { OverlayUI } from './ui/OverlayUI';
import { TouchControls } from './ui/TouchControls';

const app = document.getElementById('app');
if (!app) {
  throw new Error('#app container not found');
}

const holder: { engine: GameEngineBabylon | null } = { engine: null };

const touch = new TouchControls(app, {
  onVirtualInput: (id, action, active) => holder.engine?.setVirtualInput(id, action, active),
  onAutoPartnerChange: (mode) => holder.engine?.setAutoPartner(mode),
});

const ui = new OverlayUI(app, {
  onStartLevel: (idx) => holder.engine?.startLevel(idx, false),
  onReplay: () => holder.engine?.startLevel(0, false),
  onMenu: () => holder.engine?.showMenu(),
  onToggleMute: () => holder.engine?.toggleMute(),
  onRestart: () => holder.engine?.restartCurrentLevel(),
  onToggleTouch: () => touch.toggleEnabled(),
});

holder.engine = new GameEngineBabylon(
  app,
  (state) => {
    ui.updateHud(state);
    touch.setInGameplay(state.mode === 'playing');
  },
  (labels) => ui.updateLabels(labels),
  (loading, text) => ui.setLoading(loading, text),
);
