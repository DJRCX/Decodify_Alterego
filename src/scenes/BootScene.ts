import Phaser from 'phaser';
import { GAME, SCENES } from '@/config/game';
import { loadTuningOverrides } from '@/config/physics';
import { hex, NEON, resolveTheme } from '@/config/theme';
import { registerAnimations } from '@/core/animations';
import { addDisplayOverlay, createBackground, prefersReducedMotion } from '@/core/background';
import { playSfx } from '@/core/sfx';
import { createGameTextures, TEX } from '@/core/textures';
import { PLAYER_SPEC } from '@/content/player';
import { save } from '@/systems/SaveManager';

/**
 * Boot: build the generated art and restore tuning, then move on.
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
 */
export class PreloadScene extends Phaser.Scene {
  constructor() {
    super(SCENES.PRELOAD);
  }

  preload(): void {
    // External sprites can be loaded here — see docs/CHARACTERS.md.
  }

  create(): void {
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

    // Sleek top telemetry bar
    this.add.rectangle(centerX, 24, GAME.WIDTH, 48, NEON.void, 0.55);
    this.add.rectangle(centerX, 48, GAME.WIDTH - 72, 1, NEON.border, 0.55);
    this.add.rectangle(44, 48, 84, 2, NEON.cyan, 0.85).setOrigin(0, 0.5);
    this.add.text(44, 18, 'SIGNAL RECOVERY NETWORK  //  BUILD 2026', {
      fontFamily: GAME.MONO,
      fontSize: '12px',
      color: hex(NEON.muted),
    });

    const statusDot = this.add.circle(GAME.WIDTH - 172, 24, 4, NEON.crimson);
    this.add
      .text(GAME.WIDTH - 44, 18, 'STATUS: LINK LOST', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        fontStyle: 'bold',
        color: hex(NEON.magenta),
      })
      .setOrigin(1, 0);

    // Chromatic glitching DECODIFY wordmark with soft bloom behind it
    if (this.textures.exists(TEX.glow)) {
      this.add
        .image(centerX, 140, TEX.glow)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(NEON.cyan)
        .setScale(6.5, 2.2)
        .setAlpha(0.16);
    }

    const wordmark: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: GAME.FONT,
      fontSize: '88px',
      fontStyle: 'bold',
      color: hex(NEON.white),
    };
    const cyan = this.add
      .text(centerX - 3, 136, 'DECODIFY', { ...wordmark, color: hex(NEON.cyan) })
      .setOrigin(0.5)
      .setLetterSpacing(12)
      .setAlpha(0.7);
    const magenta = this.add
      .text(centerX + 3, 139, 'DECODIFY', { ...wordmark, color: hex(NEON.magenta) })
      .setOrigin(0.5)
      .setLetterSpacing(12)
      .setAlpha(0.7);
    this.add
      .text(centerX, 137, 'DECODIFY', wordmark)
      .setOrigin(0.5)
      .setLetterSpacing(12)
      .setShadow(0, 0, hex(NEON.cyan), 18);

    // Framed subtitle with glowing accent rules
    this.add.rectangle(centerX - 156, 206, 62, 1.5, NEON.cyan, 0.7);
    this.add.rectangle(centerX + 156, 206, 62, 1.5, NEON.magenta, 0.7);
    this.add
      .text(centerX, 206, 'SIGNAL LOST', {
        fontFamily: GAME.MONO,
        fontSize: '24px',
        fontStyle: 'bold',
        color: hex(NEON.cyan),
      })
      .setOrigin(0.5)
      .setLetterSpacing(9);

    this.add
      .text(centerX, 238, 'Decode the grid. Outrun your echo. Restore the beacon.', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: hex(NEON.muted),
      })
      .setOrigin(0.5);

    // Hero showcase medallion with orbiting glow rings
    if (this.textures.exists(TEX.glow)) {
      this.add
        .image(centerX, 314, TEX.glow)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(NEON.cyan)
        .setScale(2.5)
        .setAlpha(0.28);
    }
    this.add.circle(centerX, 314, 52, NEON.panel, 0.84).setStrokeStyle(1.5, NEON.border, 0.9);
    const innerRing = this.add
      .circle(centerX, 314, 44)
      .setStrokeStyle(1.5, NEON.cyan, 0.65);
    const outerRing = this.add
      .circle(centerX, 314, 60)
      .setStrokeStyle(1, NEON.magenta, 0.32);
    const hero = this.add.sprite(centerX, 314, PLAYER_SPEC.texture, 0).setScale(2.55);
    hero.play('player-run');

    // Chamfered glowing CTA button
    const ctaW = 304;
    const ctaH = 48;
    const ctaY = 412;
    const ctaGfx = this.add.graphics();
    const drawCta = (glowAlpha: number) => {
      const hw = ctaW / 2;
      const hh = ctaH / 2;
      const cut = 12;
      const trace = () => {
        ctaGfx.beginPath();
        ctaGfx.moveTo(centerX - hw + cut, ctaY - hh);
        ctaGfx.lineTo(centerX + hw, ctaY - hh);
        ctaGfx.lineTo(centerX + hw, ctaY + hh - cut);
        ctaGfx.lineTo(centerX + hw - cut, ctaY + hh);
        ctaGfx.lineTo(centerX - hw, ctaY + hh);
        ctaGfx.lineTo(centerX - hw, ctaY - hh + cut);
        ctaGfx.closePath();
      };
      ctaGfx.clear();
      ctaGfx.lineStyle(6, NEON.cyan, glowAlpha * 0.24);
      trace();
      ctaGfx.strokePath();

      ctaGfx.fillStyle(0x102a49, 0.96);
      trace();
      ctaGfx.fillPath();

      ctaGfx.lineStyle(2, NEON.cyan, 0.95);
      trace();
      ctaGfx.strokePath();
    };
    drawCta(0.75);

    const ctaText = this.add
      .text(centerX, ctaY, 'ENTER / TAP TO START', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        fontStyle: 'bold',
        color: hex(NEON.white),
      })
      .setOrigin(0.5)
      .setLetterSpacing(2);

    if (!prefersReducedMotion()) {
      this.tweens.add({
        targets: statusDot,
        alpha: 0.25,
        duration: 750,
        yoyo: true,
        repeat: -1,
      });
      this.tweens.add({
        targets: [innerRing, outerRing],
        scale: 1.07,
        alpha: 0.3,
        duration: 1600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: ctaText,
        alpha: 0.78,
        duration: 1100,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.time.addEvent({
        delay: 2200,
        loop: true,
        callback: () => {
          cyan.setPosition(centerX + 9, 141);
          magenta.setPosition(centerX - 10, 134);
          this.time.delayedCall(60, () => {
            cyan.setPosition(centerX - 6, 136);
            magenta.setPosition(centerX + 6, 139);
          });
          this.time.delayedCall(120, () => {
            cyan.setPosition(centerX - 3, 136);
            magenta.setPosition(centerX + 3, 139);
          });
        },
      });
    }

    // Keycap hint strip
    this.add
      .rectangle(centerX, 468, 610, 28, NEON.void, 0.65)
      .setStrokeStyle(1, NEON.border, 0.45);
    this.add
      .text(centerX, 468, '[A/D] MOVE    [SPACE] JUMP    [S/↓] DROP    [ESC] PAUSE', {
        fontFamily: GAME.MONO,
        fontSize: '12px',
        color: hex(NEON.muted),
      })
      .setOrigin(0.5);

    this.footer = this.add
      .text(centerX, GAME.HEIGHT - 22, 'R  RESET SAVED PROGRESS', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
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
