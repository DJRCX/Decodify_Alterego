import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { hex, NEON, resolveTheme } from '@/config/theme';
import { addDisplayOverlay, createBackground } from '@/core/background';
import { playSfx } from '@/core/sfx';
import { WORLDS } from '@/levels/worlds';
import { save } from '@/systems/SaveManager';
import { gameState } from '@/systems/GameState';
import type { LevelDef } from '@/types';
import { Button } from '@/ui/Button';

const COLUMNS = 3;
const PAGE_SIZE = COLUMNS * 2;
const CARD_WIDTH = 242;
const CARD_HEIGHT = 148;
const CARD_GAP = 22;

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
  glowFrame: Phaser.GameObjects.Rectangle;
  accent: number;
  locked: boolean;
}

/**
 * Level select. Shows every level in the world, greys out locked ones, and
 * starts the chosen level. Progression is read from the save file.
 */
export class LevelSelectScene extends Phaser.Scene {
  private cards: Card[] = [];
  private selected = 0;
  private pageLabel?: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.LEVEL_SELECT);
  }

  create(): void {
    this.cards = [];
    this.selected = 0;
    this.pageLabel = undefined;
    const theme = resolveTheme('meadow');
    createBackground(this, theme, GAME.WIDTH);
    addDisplayOverlay(this);

    // Top telemetry strip
    this.add.rectangle(GAME.WIDTH / 2, 22, GAME.WIDTH, 44, NEON.void, 0.58);
    this.add.rectangle(GAME.WIDTH / 2, 44, GAME.WIDTH - 72, 1, NEON.border, 0.55);
    this.add.rectangle(44, 44, 96, 2, NEON.cyan, 0.85).setOrigin(0, 0.5);
    this.add.text(44, 15, 'DECODIFY  //  SIGNAL LOST', {
      fontFamily: GAME.MONO,
      fontSize: '12px',
      fontStyle: 'bold',
      color: hex(NEON.cyan),
    });
    this.add
      .text(GAME.WIDTH - 44, 15, 'SECTOR SELECT', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: hex(NEON.muted),
      })
      .setOrigin(1, 0);

    this.add
      .text(GAME.WIDTH / 2, 78, 'CHOOSE A SECTOR', {
        fontFamily: GAME.FONT,
        fontSize: '36px',
        fontStyle: 'bold',
        color: hex(NEON.white),
      })
      .setOrigin(0.5)
      .setLetterSpacing(4)
      .setShadow(0, 0, hex(NEON.cyan), 12);

    this.add
      .text(GAME.WIDTH / 2, 110, 'Reach each extraction beacon to unlock the next route.', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: hex(NEON.muted),
      })
      .setOrigin(0.5);

    const levels = WORLDS.flatMap((world) =>
      world.levels.map((level) => ({ level, worldName: world.name })),
    );
    levels.forEach(({ level, worldName }, index) => {
      const slot = index % PAGE_SIZE;
      const row = Math.floor(slot / COLUMNS);
      const rowStart = index - (slot % COLUMNS);
      const count = Math.min(COLUMNS, levels.length - rowStart);
      const x = GAME.WIDTH / 2 + ((slot % COLUMNS) - (count - 1) / 2) * (CARD_WIDTH + CARD_GAP);
      const y = levels.length <= COLUMNS ? 255 : 212 + row * (CARD_HEIGHT + CARD_GAP);
      this.createCard(level, worldName, x, y, index + 1);
    });

    if (levels.length > PAGE_SIZE) {
      new Button(this, GAME.WIDTH / 2 - 155, 466, 'Previous', {
        width: 120,
        height: 36,
        onClick: () => this.movePage(-1),
      });
      this.pageLabel = this.add
        .text(GAME.WIDTH / 2, 466, '', {
          fontFamily: GAME.MONO,
          fontSize: '14px',
          color: hex(NEON.white),
        })
        .setOrigin(0.5);
      new Button(this, GAME.WIDTH / 2 + 155, 466, 'Next', {
        width: 120,
        height: 36,
        onClick: () => this.movePage(1),
      });
    }

    // Bottom keycap footer bar
    this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT - 27, GAME.WIDTH - 72, 34, NEON.void, 0.85)
      .setStrokeStyle(1, NEON.border, 0.65);
    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 27,
        '[← → / A D] SELECT    [ENTER] PLAY    [1-9] QUICK PLAY    [U] UNLOCK ALL    [ESC] BACK',
        { fontFamily: GAME.MONO, fontSize: '12px', color: hex(NEON.white) },
      )
      .setOrigin(0.5);

    this.select(0);

    for (const key of ['LEFT', 'A']) this.input.keyboard?.on(`keydown-${key}`, () => this.move(-1));
    for (const key of ['RIGHT', 'D']) this.input.keyboard?.on(`keydown-${key}`, () => this.move(1));
    for (const key of ['ENTER', 'SPACE', 'W', 'Z', 'UP']) {
      this.input.keyboard?.on(`keydown-${key}`, () => this.startSelected());
    }
    this.input.keyboard?.on('keydown-U', () => {
      playSfx('menu');
      save.unlockAll(WORLDS.flatMap((w) => w.levels.map((l) => l.id)));
      this.scene.restart();
    });
    this.input.keyboard?.on('keydown-ESC', () => {
      playSfx('menu');
      this.scene.start(SCENES.TITLE);
    });
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      const match = /^Digit([1-9])$/.exec(event.code);
      if (!match) return;
      const index = Number(match[1]) - 1;
      if (index < this.cards.length) {
        this.select(index);
        this.startSelected();
      }
    });
  }

  private createCard(
    level: LevelDef,
    worldName: string,
    x: number,
    y: number,
    slotNum: number,
  ): void {
    const unlocked = save.isUnlocked(level.id);
    const levelTheme = resolveTheme(level.theme);
    const accent = unlocked ? levelTheme.accent : NEON.border;
    const width = CARD_WIDTH;
    const height = CARD_HEIGHT;

    const glowFrame = this.add
      .rectangle(0, 0, width + 6, height + 6, accent, 0)
      .setStrokeStyle(3, accent, 0.25);

    const frame = this.add.rectangle(0, 0, width, height, NEON.panel, 0.92).setOrigin(0.5);
    frame.setStrokeStyle(1.5, unlocked ? NEON.border : 0x1e2c45);

    // Theme-tinted top accent banner strip
    const headerBg = this.add.rectangle(0, -height / 2 + 16, width - 2, 30, levelTheme.skyHorizon, 0.65);
    const topBar = this.add.rectangle(0, -height / 2 + 1.5, width, 3, accent, unlocked ? 0.95 : 0.45);

    const numBadge = this.add
      .text(-width / 2 + 14, -height / 2 + 16, `0${slotNum}`, {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: hex(accent),
      })
      .setOrigin(0, 0.5);

    const idLabel = this.add
      .text(width / 2 - 14, -height / 2 + 16, `${worldName} · ${level.id}`, {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: hex(NEON.muted),
      })
      .setOrigin(1, 0.5);

    const name = this.add
      .text(0, -10, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '21px',
        fontStyle: 'bold',
        color: hex(unlocked ? NEON.white : NEON.muted),
        align: 'center',
        wordWrap: { width: width - 28 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const stats = this.add
      .text(0, 22, best ? `BEST  ${best.coins} SHARDS · ${best.score} PTS` : 'UNEXPLORED', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        color: hex(best ? NEON.lime : NEON.muted),
        align: 'center',
      })
      .setOrigin(0.5);

    const pillBg = this.add
      .rectangle(0, height / 2 - 22, 92, 22, unlocked ? 0x12384a : 0x26132b, 0.95)
      .setStrokeStyle(1, unlocked ? accent : NEON.magenta, 0.85);

    const badge = this.add
      .text(0, height / 2 - 22, unlocked ? 'PLAY ▶' : 'LOCKED', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
        color: hex(unlocked ? NEON.white : NEON.magenta),
      })
      .setOrigin(0.5)
      .setLetterSpacing(1);

    const container = this.add.container(x, y, [
      glowFrame,
      frame,
      headerBg,
      topBar,
      numBadge,
      idLabel,
      name,
      stats,
      pillBg,
      badge,
    ]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, glowFrame, accent, locked: !unlocked });
  }

  private select(index: number): void {
    if (this.cards.length === 0) return;
    this.selected = (index + this.cards.length) % this.cards.length;
    const page = Math.floor(this.selected / PAGE_SIZE);
    this.pageLabel?.setText(`${page + 1} / ${Math.ceil(this.cards.length / PAGE_SIZE)}`);
    this.cards.forEach((card, i) => {
      const visible = Math.floor(i / PAGE_SIZE) === page;
      card.container.setVisible(visible);
      if (card.container.input) card.container.input.enabled = visible;
      const active = i === this.selected;
      card.frame.setStrokeStyle(active ? 2 : 1.5, active ? card.accent : NEON.border);
      card.frame.setFillStyle(active ? NEON.raised : NEON.panel, 0.95);
      card.glowFrame.setVisible(active);
      card.container.setScale(active ? 1.03 : 1);
    });
  }

  private move(delta: number): void {
    playSfx('menu');
    this.select(this.selected + delta);
  }

  private movePage(delta: number): void {
    playSfx('menu');
    const count = Math.ceil(this.cards.length / PAGE_SIZE);
    const page = (Math.floor(this.selected / PAGE_SIZE) + delta + count) % count;
    this.select(page * PAGE_SIZE);
  }

  private startSelected(): void {
    const card = this.cards[this.selected];
    if (!card) return;
    playSfx('menu');

    if (card.locked) {
      this.cameras.main.shake(120, 0.004);
      return;
    }

    gameState.startRun(card.level.id);
    this.scene.start(SCENES.GAME, { levelId: card.level.id });
  }
}
