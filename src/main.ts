import Phaser from 'phaser';
import './style.css';
import { createPhaserConfig } from './config/gameConfig';
import { BootScene } from './scenes/BootScene';
import { GameScene } from './scenes/GameScene';
import { MenuScene } from './scenes/MenuScene';
import { UIScene } from './scenes/UIScene';
import { VictoryScene } from './scenes/VictoryScene';

new Phaser.Game(
  createPhaserConfig([BootScene, MenuScene, GameScene, UIScene, VictoryScene]),
);
