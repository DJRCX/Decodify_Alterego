import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { NEON } from '@/config/theme';
import { TEX } from '@/core/textures';
import type { GameScene } from '@/scenes/GameScene';

/**
 * The exit. Its origin is at the bottom so it always stands on the floor of
 * the tile it was placed in.
 */
export class Goal extends Phaser.Physics.Arcade.Image {
  declare body: Phaser.Physics.Arcade.StaticBody;

  constructor(scene: GameScene, x: number, y: number) {
    super(scene, x, y, TEX.goal);
    this.setOrigin(0.5, 1);
    this.y = y + GAME.TILE_SIZE / 2;
    this.setDepth(DEPTH.items);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);

    if (scene.textures.exists(TEX.glow)) {
      const halo = scene.add
        .image(this.x, this.y - 60, TEX.glow)
        .setDepth(DEPTH.items - 1)
        .setTint(NEON.cyan)
        .setScale(1.8)
        .setAlpha(0.28);
      scene.tweens.add({
        targets: halo,
        scale: 2.2,
        alpha: 0.16,
        duration: 1400,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.once('destroy', () => halo.destroy());
    }

    scene.tweens.add({
      targets: this,
      scaleX: 1.05,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}
