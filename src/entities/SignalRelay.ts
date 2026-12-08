import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { NEON } from '@/config/theme';
import { TEX } from '@/core/textures';
import { RelayContact } from '@/systems/signal';
import type { RelayCircuit } from '@/systems/signal';
import type { RelayPhase } from '@/types';

export const RELAY_COLOR = { blue: 0x51d9ff, red: 0xff567d } satisfies Record<RelayPhase, number>;

export class SignalRelay extends Phaser.GameObjects.Image {
  private contact = new RelayContact();

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, TEX.relay);
    scene.add.existing(this);
    this.setDepth(DEPTH.items);
  }

  step(player: Phaser.Physics.Arcade.Body, circuit: RelayCircuit, time: number): boolean {
    return this.contact.update(touches(player, this.x, this.y, 13, 13), circuit, time);
  }

  showPhase(phase: RelayPhase, flash: boolean): void {
    this.setTint(flash ? NEON.white : RELAY_COLOR[phase]);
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
