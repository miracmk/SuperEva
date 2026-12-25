import './style.css';
import { GameEngine3D } from './engine3d/GameEngine3D';
import { OverlayUI } from './ui/OverlayUI';

const app = document.getElementById('app');
if (!app) {
  throw new Error('#app container not found');
}

const holder: { engine: GameEngine3D | null } = { engine: null };

const ui = new OverlayUI(app, {
  onStartLevel: (idx) => holder.engine?.startLevel(idx, false),
  onReplay: () => holder.engine?.startLevel(0, false),
  onMenu: () => holder.engine?.showMenu(),
  onToggleMute: () => holder.engine?.toggleMute(),
  onRestart: () => holder.engine?.restartCurrentLevel(),
});

holder.engine = new GameEngine3D(
  app,
  (state) => ui.updateHud(state),
  (labels) => ui.updateLabels(labels),
);
