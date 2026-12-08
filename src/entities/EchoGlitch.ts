import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { NEON } from '@/config/theme';
import { playSfx } from '@/core/sfx';
import { TEX } from '@/core/textures';
import { touches } from '@/entities/SignalRelay';
import { EchoHistory } from '@/systems/signal';
import type { Player } from '@/entities/Player';

export class EchoGlitch extends Phaser.GameObjects.Sprite {
  private history = new EchoHistory();
  private age = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, TEX.hero, 7);
    scene.add.existing(this);
    this.setDepth(DEPTH.enemies).setTint(NEON.magenta).setVisible(false);
  }

  get remaining(): number {
    return this.history.remaining;
  }

  step(delta: number, player: Player): boolean {
    const frame = this.history.advance(delta, player);
    if (!frame) return false;
    if (!this.visible) playSfx('echo');
    this.age += delta;
    this.setPosition(frame.x, frame.y).setFlipX(frame.flipX).setVisible(true).setAlpha(0.75);
    return this.age >= 240 && touches(player.body, this.x, this.y, 10, 11);
  }

  reset(): void {
    this.history.reset();
    this.age = 0;
    this.setVisible(false);
  }
}
