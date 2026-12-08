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
 * A small labelled button used by the menus. Box + text in a container, with
 * hover/press feedback. Nothing fancy — easy to restyle.
 */
export class Button extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Rectangle;
  private labelText: Phaser.GameObjects.Text;
  private normal: number;
  private hover: number;
  private border: number;

  constructor(scene: Phaser.Scene, x: number, y: number, label: string, options: ButtonOptions) {
    super(scene, x, y);

    const width = options.width ?? 240;
    const height = options.height ?? 46;
    this.normal = options.primary ? NEON.raised : NEON.panel;
    this.hover = options.primary ? 0x204760 : NEON.raised;
    this.border = options.primary ? NEON.cyan : NEON.border;

    this.bg = scene.add.rectangle(0, 0, width, height, this.normal, 1).setOrigin(0.5);
    this.bg.setStrokeStyle(options.primary ? 2 : 1, this.border);

    this.labelText = scene.add
      .text(0, 0, label, {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        color: hex(NEON.white),
      })
      .setOrigin(0.5);

    this.add([this.bg, this.labelText]);
    this.setSize(width, height);
    this.setInteractive({ useHandCursor: true });

    this.on('pointerover', () => this.bg.setFillStyle(this.hover));
    this.on('pointerout', () => this.bg.setFillStyle(this.normal));
    this.on('pointerdown', () => {
      this.bg.setFillStyle(this.normal);
      options.onClick();
    });

    scene.add.existing(this);
  }

  setSelected(selected: boolean): void {
    this.bg.setFillStyle(selected ? this.hover : this.normal);
    this.bg.setStrokeStyle(selected ? 2 : 1, selected ? NEON.cyan : this.border);
  }
}
