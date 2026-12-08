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
const CARD_WIDTH = 230;
const CARD_HEIGHT = 140;
const CARD_GAP = 24;

interface Card {
  level: LevelDef;
  container: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Rectangle;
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
    this.add.rectangle(GAME.WIDTH / 2, 41, GAME.WIDTH - 88, 1, NEON.border, 0.7);
    this.add.text(44, 20, 'DECODIFY  //  SIGNAL LOST', {
      fontFamily: GAME.MONO,
      fontSize: '12px',
      color: hex(NEON.cyan),
    });
    this.add
      .text(GAME.WIDTH - 44, 20, 'ROUTE SELECT', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: hex(NEON.muted),
      })
      .setOrigin(1, 0);

    this.add
      .text(GAME.WIDTH / 2, 77, 'Choose a Level', {
        fontFamily: GAME.FONT,
        fontSize: '42px',
        fontStyle: 'bold',
        color: hex(NEON.white),
      })
      .setOrigin(0.5)
      .setLetterSpacing(1);

    this.add
      .text(GAME.WIDTH / 2, 112, 'Reach each beacon to unlock the next route.', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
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
      const y = levels.length <= COLUMNS ? 245 : 210 + row * (CARD_HEIGHT + CARD_GAP);
      this.createCard(level, worldName, x, y);
    });
    if (levels.length <= COLUMNS) {
      this.add
        .rectangle(GAME.WIDTH / 2, 380, 484, 48, NEON.panel, 0.96)
        .setStrokeStyle(1, NEON.border, 0.9);
      this.add
        .text(GAME.WIDTH / 2, 380, 'MISSION  //  RECOVER THE SIGNAL', {
          fontFamily: GAME.MONO,
          fontSize: '14px',
          color: hex(NEON.muted),
        })
        .setOrigin(0.5)
        .setLetterSpacing(1);
    }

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

    this.add
      .rectangle(GAME.WIDTH / 2, GAME.HEIGHT - 29, GAME.WIDTH - 88, 38, NEON.void, 0.94)
      .setStrokeStyle(1, NEON.border, 0.8);
    this.add
      .text(
        GAME.WIDTH / 2,
        GAME.HEIGHT - 29,
        '← → / A D  select      ENTER  play      1-9  quick play      U  unlock all      ESC  back',
        { fontFamily: GAME.MONO, fontSize: '13px', color: hex(NEON.white) },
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

  private createCard(level: LevelDef, worldName: string, x: number, y: number): void {
    const unlocked = save.isUnlocked(level.id);
    const width = CARD_WIDTH;
    const height = CARD_HEIGHT;

    const frame = this.add.rectangle(0, 0, width, height, NEON.panel, 0.98).setOrigin(0.5);
    frame.setStrokeStyle(1, NEON.border);
    const edge = this.add.rectangle(
      -width / 2 + 9,
      0,
      2,
      height - 18,
      unlocked ? NEON.cyan : NEON.border,
      0.9,
    );

    const number = this.add
      .text(0, -height / 2 + 12, `${worldName} · ${level.id}`, {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: hex(NEON.muted),
      })
      .setOrigin(0.5, 0);

    const name = this.add
      .text(0, -17, level.name, {
        fontFamily: GAME.FONT,
        fontSize: '22px',
        color: hex(unlocked ? NEON.white : NEON.muted),
        align: 'center',
        wordWrap: { width: width - 30 },
      })
      .setOrigin(0.5);

    const best = save.bestFor(level.id);
    const stats = this.add
      .text(0, 24, best ? `best  ${best.coins} coins  ·  ${best.score} pts` : 'not played yet', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: hex(NEON.muted),
        align: 'center',
      })
      .setOrigin(0.5);

    const badge = this.add
      .text(0, height / 2 - 17, unlocked ? 'PLAY' : 'LOCKED', {
        fontFamily: GAME.FONT,
        fontSize: '14px',
        fontStyle: 'bold',
        color: hex(unlocked ? NEON.lime : NEON.magenta),
      })
      .setOrigin(0.5);

    const container = this.add.container(x, y, [frame, edge, number, name, stats, badge]);
    container.setSize(width, height);
    container.setInteractive({ useHandCursor: true });

    const cardIndex = this.cards.length;
    container.on('pointerover', () => this.select(cardIndex));
    container.on('pointerdown', () => {
      this.select(cardIndex);
      this.startSelected();
    });

    this.cards.push({ level, container, frame, locked: !unlocked });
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
      card.frame.setStrokeStyle(active ? 2 : 1, active ? NEON.cyan : NEON.border);
      card.frame.setFillStyle(active ? NEON.raised : NEON.panel, 0.98);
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
