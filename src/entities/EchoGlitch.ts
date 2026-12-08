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
  private trailTimer = 0;
  private halo?: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y, TEX.hero, 7);
    scene.add.existing(this);
    this.setDepth(DEPTH.enemies).setTint(NEON.magenta).setVisible(false);

    if (scene.textures.exists(TEX.glow)) {
      this.halo = scene.add
        .image(x, y, TEX.glow)
        .setDepth(DEPTH.enemies - 1)
        .setTint(NEON.crimson)
        .setScale(1.3)
        .setAlpha(0.32)
        .setVisible(false);
      this.once('destroy', () => this.halo?.destroy());
    }
  }

  get remaining(): number {
    return this.history.remaining;
  }

  step(delta: number, player: Player): boolean {
    const frame = this.history.advance(delta, player);
    if (!frame) return false;
    if (!this.visible) playSfx('echo');
    this.age += delta;
    this.trailTimer += delta;

    // Subtle glitch jitter every few hundred ms
    const jitter = Math.sin(this.age * 0.045) > 0.92 ? (Math.sin(this.age) > 0 ? 2 : -2) : 0;
    this.setPosition(frame.x + jitter, frame.y)
      .setFlipX(frame.flipX)
      .setVisible(true)
      .setAlpha(0.84);
    this.halo?.setPosition(frame.x, frame.y).setVisible(true);

    if (this.trailTimer >= 55) {
      this.trailTimer = 0;
      const ghost = this.scene.add
        .image(frame.x, frame.y, TEX.hero, 7)
        .setFlipX(frame.flipX)
        .setDepth(DEPTH.enemies - 1)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setTint(NEON.magenta)
        .setAlpha(0.32);
      this.scene.tweens.add({
        targets: ghost,
        alpha: 0,
        duration: 210,
        onComplete: () => ghost.destroy(),
      });
    }

    return this.age >= 240 && touches(player.body, frame.x, frame.y, 10, 11);
  }

  reset(): void {
    this.history.reset();
    this.age = 0;
    this.trailTimer = 0;
    this.setVisible(false);
    this.halo?.setVisible(false);
  }
}
