import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { hex, NEON } from '@/config/theme';
import { playSfx } from '@/core/sfx';
import { Button } from '@/ui/Button';
import { input } from '@/systems/InputManager';

/** Pause overlay. Runs above the frozen game scene. */
export class PauseScene extends Phaser.Scene {
  private levelId = '1-1';

  constructor() {
    super(SCENES.PAUSE);
  }

  create(data: { levelId?: string }): void {
    this.levelId = data.levelId ?? '1-1';
    input.clearTransient();
    this.scene.bringToTop();

    this.add
      .rectangle(0, 0, GAME.WIDTH, GAME.HEIGHT, NEON.void, 0.78)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.overlay - 1);

    this.add
      .rectangle(GAME.WIDTH / 2, 263, 474, 384, NEON.cyan, 0)
      .setStrokeStyle(4, NEON.cyan, 0.16)
      .setDepth(DEPTH.overlay - 1);
    this.add
      .rectangle(GAME.WIDTH / 2, 263, 468, 378, NEON.panel, 0.96)
      .setStrokeStyle(1.5, NEON.border)
      .setDepth(DEPTH.overlay - 1);
    this.add.rectangle(GAME.WIDTH / 2, 75, 468, 3, NEON.cyan).setDepth(DEPTH.overlay);
    this.add
      .text(GAME.WIDTH / 2, 105, 'DECODIFY  //  SIGNAL LOST', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: hex(NEON.cyan),
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);
    this.add
      .text(GAME.WIDTH / 2, 156, 'PAUSED', {
        fontFamily: GAME.FONT,
        fontSize: '52px',
        fontStyle: 'bold',
        color: hex(NEON.white),
      })
      .setOrigin(0.5)
      .setLetterSpacing(3)
      .setDepth(DEPTH.overlay);

    new Button(this, GAME.WIDTH / 2, 232, 'Resume', {
      primary: true,
      onClick: () => this.resume(),
    }).setDepth(DEPTH.overlay);
    new Button(this, GAME.WIDTH / 2, 292, 'Restart level', {
      onClick: () => this.restart(),
    }).setDepth(DEPTH.overlay);
    new Button(this, GAME.WIDTH / 2, 352, 'Quit to level select', {
      onClick: () => this.quit(),
    }).setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 424, 'ESC / P  resume      R  restart      Q  quit', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: hex(NEON.muted),
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ESC', () => this.resume());
    this.input.keyboard?.on('keydown-P', () => this.resume());
    this.input.keyboard?.on('keydown-R', () => this.restart());
    this.input.keyboard?.on('keydown-Q', () => this.quit());
  }

  private resume(): void {
    playSfx('menu');
    this.scene.resume(SCENES.GAME);
    this.scene.stop();
  }

  private restart(): void {
    playSfx('menu');
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.GAME, { levelId: this.levelId });
  }

  private quit(): void {
    playSfx('menu');
    const manager = this.scene.manager;
    manager.stop(SCENES.PAUSE);
    manager.stop(SCENES.HUD);
    manager.stop(SCENES.GAME);
    manager.start(SCENES.LEVEL_SELECT);
  }
}
