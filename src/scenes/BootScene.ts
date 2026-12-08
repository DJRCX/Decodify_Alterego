import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { hex, NEON, resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { addDisplayOverlay, createBackground, prefersReducedMotion } from '@/core/background';
import { playSfx } from '@/core/sfx';
import { createGameTextures } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { save } from '@/systems/SaveManager';

/**
 * Boot: build the generated art and restore tuning, then move on.
 * Nothing is drawn here — this scene exists so the rest of the game can assume
 * textures already exist. Animations are registered at the end of preload, so
 * custom spritesheets have loaded by then.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENES.BOOT);
  }

  create(): void {
    loadTuningOverrides();
    createGameTextures(this);
    this.scene.start(SCENES.PRELOAD);
  }
}

/**
 * Preload: the place to load external files.
 *
 * The starter has none, so this scene is instant. It is still here because
 * every workshop participant eventually adds a sprite, and this is where it
 * goes. See docs/CHARACTERS.md for the full draw → export → load walkthrough.
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // Ready-made examples live in public/assets/demo-*.png. Uncomment to try
    // them before drawing your own (see docs/CHARACTERS.md).
    // this.load.spritesheet('demo-hero', 'assets/demo-hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    // this.load.image('demo-npc', 'assets/demo-npc.png');
    // this.load.spritesheet('demo-enemy', 'assets/demo-enemy.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // Your hero: an 8-frame strip, 32×32 per frame (256×32 total).
    // this.load.spritesheet('my-hero', 'assets/hero.png', {
    //   frameWidth: 32,
    //   frameHeight: 32,
    // });
    //
    // NPC or single sprite: a 32×32 PNG with a transparent background.
    // this.load.image('npc-smith', 'assets/npc-smith.png');
    //
    // Then point `PLAYER_SPEC.texture` (src/content/player.ts) or the level
    // object's `"texture"` at the new key.
  }

  create(): void {
    // Animations are registered *after* preload, so a custom hero sheet is
    // guaranteed to exist when the animation frames are resolved.
    registerAnimations(this, PLAYER_SPEC);
    this.scene.start(SCENES.TITLE);
  }
}

export class TitleScene extends Phaser.Scene {
  private resetArmed = false;
  private footer!: Phaser.GameObjects.Text;

  constructor() {
    super(SCENES.TITLE);
  }

  create(): void {
    const theme = resolveTheme('meadow');
    createBackground(this, theme, GAME.WIDTH);
    addDisplayOverlay(this);
    this.resetArmed = false;

    const centerX = GAME.WIDTH / 2;
    this.add.rectangle(centerX, 51, GAME.WIDTH - 88, 1, NEON.border, 0.7);
    this.add.text(44, 31, 'SIGNAL RECOVERY NETWORK', {
      fontFamily: GAME.MONO,
      fontSize: '13px',
      color: hex(NEON.muted),
    });
    this.add
      .text(GAME.WIDTH - 44, 31, 'STATUS: LINK LOST', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: hex(NEON.magenta),
      })
      .setOrigin(1, 0);

    const wordmark: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: GAME.FONT,
      fontSize: '92px',
      fontStyle: 'bold',
      color: hex(NEON.white),
    };
    const cyan = this.add
      .text(centerX - 4, 142, 'DECODIFY', { ...wordmark, color: hex(NEON.cyan) })
      .setOrigin(0.5)
      .setLetterSpacing(10)
      .setAlpha(0.75);
    const magenta = this.add
      .text(centerX + 4, 146, 'DECODIFY', { ...wordmark, color: hex(NEON.magenta) })
      .setOrigin(0.5)
      .setLetterSpacing(10)
      .setAlpha(0.75);
    this.add
      .text(centerX, 144, 'DECODIFY', wordmark)
      .setOrigin(0.5)
      .setLetterSpacing(10)
      .setShadow(0, 0, hex(NEON.cyan), 14);
    if (!prefersReducedMotion()) {
      this.time.addEvent({
        delay: 2150,
        loop: true,
        callback: () => {
          cyan.setPosition(centerX + 10, 149);
          magenta.setPosition(centerX - 12, 141);
          this.time.delayedCall(65, () => {
            cyan.setPosition(centerX - 7, 142);
            magenta.setPosition(centerX + 7, 146);
          });
          this.time.delayedCall(125, () => {
            cyan.setPosition(centerX - 4, 142);
            magenta.setPosition(centerX + 4, 146);
          });
        },
      });
    }

    this.add
      .text(centerX, 217, 'Signal Lost', {
        fontFamily: GAME.MONO,
        fontSize: '30px',
        color: hex(NEON.cyan),
      })
      .setOrigin(0.5)
      .setLetterSpacing(6);
    this.add
      .text(centerX, 253, 'Find the beacon. Restore the connection.', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: hex(NEON.muted),
      })
      .setOrigin(0.5);

    this.add.circle(centerX, 323, 48, NEON.panel, 0.86).setStrokeStyle(1, NEON.border, 0.9);
    this.add.circle(centerX, 323, 42).setStrokeStyle(1, NEON.cyan, 0.45);
    const hero = this.add.sprite(centerX, 323, PLAYER_SPEC.texture, 0).setScale(2.4);
    hero.play('player-run');

    this.add.rectangle(centerX, 416, 278, 48, NEON.raised).setStrokeStyle(2, NEON.cyan);
    this.add
      .text(centerX, 416, 'ENTER / TAP TO START', {
        fontFamily: GAME.MONO,
        fontSize: '17px',
        fontStyle: 'bold',
        color: hex(NEON.white),
      })
      .setOrigin(0.5)
      .setLetterSpacing(1);

    this.add
      .text(centerX, 468, 'A / D  MOVE       SPACE  JUMP       DOWN / S  DROP       ESC  PAUSE', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: hex(NEON.muted),
      })
      .setOrigin(0.5);

    this.footer = this.add
      .text(centerX, GAME.HEIGHT - 24, 'R  RESET SAVED PROGRESS', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: hex(NEON.muted),
      })
      .setOrigin(0.5);

    for (const key of ['ENTER', 'SPACE', 'W', 'Z', 'UP']) {
      this.input.keyboard?.on(`keydown-${key}`, () => this.play());
    }
    this.input.once('pointerdown', () => this.play());
    this.input.keyboard?.on('keydown-R', () => this.resetProgress());
  }

  private play(): void {
    playSfx('menu');
    this.scene.start(SCENES.LEVEL_SELECT);
  }

  private resetProgress(): void {
    if (!this.resetArmed) {
      this.resetArmed = true;
      this.footer.setText('Press R again to erase saved progress').setColor(hex(NEON.magenta));
      this.time.delayedCall(2500, () => {
        this.resetArmed = false;
        this.footer.setText('R  RESET SAVED PROGRESS').setColor(hex(NEON.muted));
      });
      return;
    }

    save.reset();
    this.resetArmed = false;
    this.footer.setText('Progress erased.').setColor(hex(NEON.lime));
  }
}
