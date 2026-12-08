import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { NEON } from '@/config/theme';
import { TEX } from '@/core/textures';
import { RelayContact } from '@/systems/signal';
import type { RelayCircuit } from '@/systems/signal';
import type { RelayPhase } from '@/types';

export const RELAY_COLOR = { blue: 0x38f5ff, red: 0xff467e } satisfies Record<RelayPhase, number>;

export class SignalRelay extends Phaser.GameObjects.Image {
  private contact = new RelayContact();
  private halo?: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, TEX.relay);
    scene.add.existing(this);
    this.setDepth(DEPTH.items);

    if (scene.textures.exists(TEX.glow)) {
      this.halo = scene.add
        .image(x, y, TEX.glow)
        .setDepth(DEPTH.items - 1)
        .setTint(RELAY_COLOR.blue)
        .setScale(1.15)
        .setAlpha(0.28);
      this.once('destroy', () => this.halo?.destroy());
    }
  }

  step(player: Phaser.Physics.Arcade.Body, circuit: RelayCircuit, time: number): boolean {
    return this.contact.update(touches(player, this.x, this.y, 13, 13), circuit, time);
  }

  showPhase(phase: RelayPhase, flash: boolean): void {
    const color = flash ? NEON.white : RELAY_COLOR[phase];
    this.setTint(color);
    this.halo?.setTint(color);
  }
}

export function touches(
  body: Phaser.Physics.Arcade.Body,
  x: number,
  y: number,
  halfWidth: number,
  halfHeight: number,
): boolean {
  return (
    body.right > x - halfWidth &&
    body.left < x + halfWidth &&
    body.bottom > y - halfHeight &&
    body.top < y + halfHeight
  );
}
