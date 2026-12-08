import type Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { TEX } from '@/core/textures';
import type { Theme } from '@/types';
import { seededRandom } from '@/utils/math';

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  heightPx: number = GAME.HEIGHT,
): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  const grid = scene.add
    .graphics()
    .setScrollFactor(0.15)
    .setDepth(DEPTH.hills - 1);
  const gridWidth = GAME.WIDTH + widthPx * 0.15 + 96;
  const gridHeight = GAME.HEIGHT + heightPx * 0.15 + 96;
  for (let x = -96; x <= gridWidth; x += 24) {
    grid.lineStyle(1, theme.cloud, x % 96 === 0 ? 0.31 : 0.13);
    grid.lineBetween(x, -96, x, gridHeight);
  }
  for (let y = -96; y <= gridHeight; y += 24) {
    grid.lineStyle(1, theme.cloud, y % 96 === 0 ? 0.31 : 0.13);
    grid.lineBetween(-96, y, gridWidth, y);
  }

  const signal = scene.add.graphics().setScrollFactor(0.21).setDepth(DEPTH.hills);
  for (let x = 210; x < GAME.WIDTH + widthPx * 0.21; x += 620) {
    signal.lineStyle(1, theme.accent, 0.22).strokeCircle(x, 154, 72);
    signal.lineStyle(1, theme.accent, 0.11).strokeCircle(x, 154, 87);
    signal.lineBetween(x - 96, 154, x + 96, 154);
    signal.lineBetween(x, 58, x, 250);
    signal.fillStyle(theme.accent, 0.44).fillRect(x - 2, 152, 4, 4);
  }

  for (const [factor, base, color, seed] of [
    [0.28, 358, theme.hillFar, 23],
    [0.46, 434, theme.hillNear, 47],
  ] as const) {
    const skyline = scene.add
      .graphics()
      .setScrollFactor(factor)
      .setDepth(DEPTH.hills + 1);
    const random = seededRandom(seed);
    const bottom = Math.max(heightPx, GAME.HEIGHT) + 240;
    for (let x = -70; x < GAME.WIDTH + widthPx * factor + 100;) {
      const width = 25 + Math.floor(random() * 52);
      const y = base - Math.floor(random() * 136);
      skyline.fillStyle(color, 0.94).fillRect(x, y, width, bottom - y);
      skyline.lineStyle(1, theme.cloud, 0.38).lineBetween(x, y, x + width, y);
      skyline.fillStyle(theme.accent, 0.28);
      for (let j = 10; j < width - 5; j += 11) {
        for (let k = 12; k < base - y + 46; k += 14) {
          if (random() > 0.76) skyline.fillRect(x + j, y + k, 3, 2);
        }
      }
      x += width + 8 + Math.floor(random() * 22);
    }
  }
}

export function addDisplayOverlay(scene: Phaser.Scene, depth = -1): void {
  scene.add.image(0, 0, TEX.display).setOrigin(0).setScrollFactor(0).setDepth(depth);
}
