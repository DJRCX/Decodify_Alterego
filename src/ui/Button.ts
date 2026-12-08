import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { hex, NEON } from '@/config/theme';

export interface ButtonOptions {
  width?: number;
  height?: number;
  primary?: boolean;
  onClick: () => void;
}

/**
 * Chamfered sci-fi menu button with hover glow and subtle lift.
 */
export class Button extends Phaser.GameObjects.Container {
  private gfx: Phaser.GameObjects.Graphics;
  private labelText: Phaser.GameObjects.Text;
  private btnWidth: number;
  private btnHeight: number;
  private primary: boolean;
  private hovered = false;
  private selected = false;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    this.btnWidth = options.width ?? 260;
    this.btnHeight = options.height ?? 46;
    this.primary = Boolean(options.primary);

    this.gfx = scene.add.graphics();
    this.labelText = scene.add
      .text(0, 0, label.toUpperCase(), {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        fontStyle: 'bold',
        color: hex(this.primary ? NEON.white : NEON.muted),
      })
      .setOrigin(0.5)
      .setLetterSpacing(1.5);

    this.add([this.gfx, this.labelText]);
    this.setSize(this.btnWidth, this.btnHeight);
    this.setInteractive({ useHandCursor: true });
    this.redraw();

    this.on('pointerover', () => {
      this.hovered = true;
      this.redraw();
      scene.tweens.add({ targets: this, scale: 1.025, duration: 90, ease: 'Sine.easeOut' });
    });
    this.on('pointerout', () => {
      this.hovered = false;
      this.redraw();
      scene.tweens.add({ targets: this, scale: 1, duration: 90, ease: 'Sine.easeOut' });
    });
    this.on('pointerdown', () => {
      this.hovered = false;
      this.setScale(0.98);
      this.redraw();
      options.onClick();
    });

    scene.add.existing(this);
  }

  setSelected(selected: boolean): void {
    this.selected = selected;
    this.redraw();
  }

  private redraw(): void {
    const active = this.hovered || this.selected;
    const hw = this.btnWidth / 2;
    const hh = this.btnHeight / 2;
    const cut = 10;

    const fill = active
      ? this.primary
        ? 0x184366
        : 0x1a2c4d
      : this.primary
        ? 0x102845
        : NEON.panel;
    const stroke = active || this.primary ? NEON.cyan : NEON.border;
    const strokeWidth = active ? 2 : this.primary ? 1.8 : 1.2;

    this.gfx.clear();
    // Outer soft glow on hover/primary
    if (active || this.primary) {
      this.gfx.lineStyle(active ? 5 : 3, NEON.cyan, active ? 0.22 : 0.1);
      this.traceChamfer(hw, hh, cut);
      this.gfx.strokePath();
    }

    // Chamfered body
    this.gfx.fillStyle(fill, 0.96);
    this.traceChamfer(hw, hh, cut);
    this.gfx.fillPath();

    // Top specular highlight line
    this.gfx.lineStyle(1, NEON.white, active ? 0.35 : 0.14);
    this.gfx.lineBetween(-hw + cut + 4, -hh + 2, hw - 6, -hh + 2);

    // Crisp border
    this.gfx.lineStyle(strokeWidth, stroke, active ? 1 : 0.85);
    this.traceChamfer(hw, hh, cut);
    this.gfx.strokePath();

    // Small glowing left accent bar
    this.gfx.fillStyle(active || this.primary ? NEON.cyan : NEON.border, active ? 1 : 0.75);
    this.gfx.fillRect(-hw + 6, -hh + 12, 3, this.btnHeight - 24);

    this.labelText.setColor(hex(active || this.primary ? NEON.white : NEON.muted));
  }

  private traceChamfer(hw: number, hh: number, cut: number): void {
    this.gfx.beginPath();
    this.gfx.moveTo(-hw + cut, -hh);
    this.gfx.lineTo(hw, -hh);
    this.gfx.lineTo(hw, hh - cut);
    this.gfx.lineTo(hw - cut, hh);
    this.gfx.lineTo(-hw, hh);
    this.gfx.lineTo(-hw, -hh + cut);
    this.gfx.closePath();
  }
}
