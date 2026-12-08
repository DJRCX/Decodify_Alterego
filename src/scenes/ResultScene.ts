import Phaser from 'phaser';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { hex, NEON, resolveTheme } from '@/config/theme';
import { addDisplayOverlay, createBackground } from '@/core/background';
import { bus } from '@/core/EventBus';
import { playSfx } from '@/core/sfx';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { save } from '@/systems/SaveManager';
import { Button } from '@/ui/Button';
import type { RunResult } from '@/types';

/** End-of-level / game-over screen. */
export class ResultScene extends Phaser.Scene {
  private result!: RunResult;

  constructor() {
    super(SCENES.RESULT);
  }

  create(data: RunResult): void {
    this.result = data;
    const complete = data.outcome === 'complete';
    const level = getLevel(data.levelId);
    const next = nextLevel(data.levelId);
    const best = save.bestFor(data.levelId);
    const accent = complete ? NEON.lime : NEON.magenta;
    createBackground(this, resolveTheme(complete ? 'cave' : 'dusk'), GAME.WIDTH);
    addDisplayOverlay(this, -3);

    this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 630, 478, accent, 0)
      .setStrokeStyle(4, accent, 0.18)
      .setDepth(-2);
    this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT / 2, 624, 472, NEON.panel, 0.95)
      .setStrokeStyle(1.5, NEON.border)
      .setDepth(-2);
    this.add.rectangle(GAME.WIDTH / 2, 34, 624, 3, accent).setDepth(-1);
    this.add
      .text(GAME.WIDTH / 2, 69, 'DECODIFY  //  TRANSMISSION REPORT', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: hex(NEON.muted),
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 118, complete ? 'LEVEL COMPLETE' : 'GAME OVER', {
        fontFamily: GAME.FONT,
        fontSize: '54px',
        fontStyle: 'bold',
        color: hex(accent),
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.add
      .text(GAME.WIDTH / 2, 172, level?.name ?? data.levelId, {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: hex(NEON.white),
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    const lines = complete
      ? [
          `Coins collected   ${data.coins}`,
          `Score             ${data.score}`,
          `Lives remaining   ${data.lives}`,
        ]
      : [`Coins collected   ${data.coins}`, `Score             ${data.score}`];

    this.add
      .rectangle(GAME.WIDTH / 2, 265, 352, 148, NEON.void, 0.86)
      .setStrokeStyle(1, NEON.border);
    this.add
      .text(GAME.WIDTH / 2, 216, lines.join('\n'), {
        fontFamily: GAME.MONO,
        fontSize: '17px',
        color: hex(NEON.white),
        align: 'center',
        lineSpacing: 8,
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.overlay);

    if (complete && best) {
      this.add
        .text(
          GAME.WIDTH / 2,
          316,
          `best on this level   ${best.coins} coins  ·  ${best.score} pts`,
          {
            fontFamily: GAME.MONO,
            fontSize: '13px',
            color: hex(NEON.muted),
          },
        )
        .setOrigin(0.5)
        .setDepth(DEPTH.overlay);
    }

    if (complete && next) {
      new Button(this, GAME.WIDTH / 2, 392, `Next: ${next.name}`, {
        primary: true,
        onClick: () => this.startNext(next.id),
      });
      new Button(this, GAME.WIDTH / 2, 452, 'Retry this level', { onClick: () => this.retry() });
    } else {
      new Button(this, GAME.WIDTH / 2, 392, complete ? 'Back to level select' : 'Try again', {
        primary: true,
        onClick: () => (complete ? this.toSelect() : this.retry()),
      });
      new Button(this, GAME.WIDTH / 2, 452, complete ? 'Retry this level' : 'Level select', {
        onClick: () => (complete ? this.retry() : this.toSelect()),
      });
    }

    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 26,
        complete && next
          ? 'ENTER  next      R  retry      ESC  level select'
          : 'ENTER / ESC  level select      R  retry',
        { fontFamily: GAME.MONO, fontSize: '12px', color: hex(NEON.muted) },
      )
      .setOrigin(0.5)
      .setDepth(DEPTH.overlay);

    this.input.keyboard?.on('keydown-ENTER', () => {
      if (complete && next) this.startNext(next.id);
      else this.toSelect();
    });
    this.input.keyboard?.on('keydown-ESC', () => this.toSelect());
    this.input.keyboard?.on('keydown-R', () => this.retry());
  }

  private startNext(levelId: string): void {
    playSfx('menu');
    this.scene.start(SCENES.GAME, { levelId });
  }

  private retry(): void {
    playSfx('menu');
    gameState.startRun(this.result.levelId);
    this.scene.start(SCENES.GAME, { levelId: this.result.levelId });
  }

  private toSelect(): void {
    playSfx('menu');
    bus.emit('toast', { text: '' });
    gameState.reset();
    this.scene.start(SCENES.LEVEL_SELECT);
  }
}
