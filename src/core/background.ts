import Phaser from 'phaser';
import { DEPTH, GAME } from '@/config/game';
import { hex, rgba } from '@/config/theme';
import { TEX } from '@/core/textures';
import type { Theme } from '@/types';
import { seededRandom } from '@/utils/math';

export function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

function ensureSkyTexture(scene: Phaser.Scene, theme: Theme): string {
  const key = `sky-${theme.sky.toString(16)}-${theme.skyHorizon.toString(16)}-${theme.accent.toString(16)}`;
  if (scene.textures.exists(key)) return key;

  const tex = scene.textures.createCanvas(key, GAME.WIDTH / 2, GAME.HEIGHT / 2);
  if (!tex) return key;
  const ctx = tex.getContext();
  ctx.scale(0.5, 0.5);
  const { WIDTH, HEIGHT } = GAME;

  // Deep multi-stop atmospheric sky gradient
  const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  grad.addColorStop(0, hex(theme.sky));
  grad.addColorStop(0.55, rgba(theme.skyHorizon, 0.85));
  grad.addColorStop(0.84, hex(theme.skyHorizon));
  grad.addColorStop(1, hex(theme.sky));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Soft horizon atmospheric glow bloom
  const cx = WIDTH * 0.5;
  const cy = HEIGHT * 0.64;
  const bloom = ctx.createRadialGradient(cx, cy, 18, cx, cy, 340);
  bloom.addColorStop(0, rgba(theme.accent, 0.28));
  bloom.addColorStop(0.35, rgba(theme.secondary, 0.14));
  bloom.addColorStop(0.75, rgba(theme.skyHorizon, 0.05));
  bloom.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Sliced neon signal orb on the horizon
  const orbR = 92;
  const orbY = HEIGHT * 0.58;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, orbY, orbR, 0, Math.PI * 2);
  ctx.clip();
  const orbGrad = ctx.createLinearGradient(cx, orbY - orbR, cx, orbY + orbR);
  orbGrad.addColorStop(0, rgba(theme.accent, 0.32));
  orbGrad.addColorStop(0.55, rgba(theme.secondary, 0.22));
  orbGrad.addColorStop(1, rgba(theme.sky, 0.05));
  ctx.fillStyle = orbGrad;
  ctx.fillRect(cx - orbR, orbY - orbR, orbR * 2, orbR * 2);

  // Synthwave horizontal scan slices through lower half of orb
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 6; i++) {
    const sy = orbY + 12 + i * 13;
    const sh = 2 + i * 1.1;
    ctx.fillRect(cx - orbR, sy, orbR * 2, sh);
  }
  ctx.restore();

  // Subtle concentric signal rings around the orb
  ctx.strokeStyle = rgba(theme.accent, 0.14);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, orbY, orbR + 18, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rgba(theme.secondary, 0.09);
  ctx.beginPath();
  ctx.arc(cx, orbY, orbR + 42, 0, Math.PI * 2);
  ctx.stroke();

  // Twinkling starfield in upper sky
  const rand = seededRandom(theme.sky ^ 0x51a7);
  for (let i = 0; i < 70; i++) {
    const sx = rand() * WIDTH;
    const sy = rand() * HEIGHT * 0.56;
    const sr = rand() > 0.85 ? 1.6 : 0.9;
    ctx.fillStyle = rgba(rand() > 0.65 ? theme.accent : 0xffffff, 0.22 + rand() * 0.45);
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant vertical light beams baked into sky (0 per-frame cost)
  const beamRand = seededRandom(109);
  for (let bx = 85; bx < WIDTH; bx += 190 + Math.floor(beamRand() * 140)) {
    const bw = 20 + Math.floor(beamRand() * 24);
    const col = beamRand() > 0.45 ? theme.accent : theme.secondary;
    const bg = ctx.createLinearGradient(bx - bw / 2, 0, bx + bw / 2, 0);
    bg.addColorStop(0, rgba(col, 0));
    bg.addColorStop(0.5, rgba(col, 0.14));
    bg.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = bg;
    ctx.fillRect(bx - bw / 2, 0, bw, HEIGHT);
    ctx.fillStyle = rgba(col, 0.22);
    ctx.fillRect(bx - 1, 0, 2, HEIGHT);
  }

  // Subtle fading cyber grid baked into sky (0 per-frame cost)
  ctx.lineWidth = 1;
  for (let x = 0; x <= WIDTH; x += 48) {
    ctx.strokeStyle = rgba(theme.cloud, x % 192 === 0 ? 0.16 : 0.06);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y <= HEIGHT; y += 48) {
    ctx.strokeStyle = rgba(theme.cloud, y % 192 === 0 ? 0.16 : 0.06);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(WIDTH, y);
    ctx.stroke();
  }

  tex.refresh();
  return key;
}

export function createBackground(
  scene: Phaser.Scene,
  theme: Theme,
  widthPx: number,
  heightPx: number = GAME.HEIGHT,
): void {
  scene.cameras.main.setBackgroundColor(theme.sky);

  const skyKey = ensureSkyTexture(scene, theme);
  scene.add
    .image(GAME.WIDTH / 2, GAME.HEIGHT / 2, skyKey)
    .setDisplaySize(GAME.WIDTH, GAME.HEIGHT)
    .setScrollFactor(0)
    .setDepth(DEPTH.background);

  // Two rich parallax skyline layers with spires, rooftop beacons, and neon trim
  const layers = [
    { factor: 0.25, base: 365, color: theme.hillFar, seed: 23, depth: DEPTH.hills, alpha: 0.92 },
    { factor: 0.44, base: 438, color: theme.hillNear, seed: 47, depth: DEPTH.hills + 1, alpha: 0.97 },
  ] as const;

  for (const layer of layers) {
    const skyline = scene.add
      .graphics()
      .setScrollFactor(layer.factor)
      .setDepth(layer.depth);
    const random = seededRandom(layer.seed);
    const bottom = Math.max(heightPx, GAME.HEIGHT) + 260;

    for (let x = -80; x < GAME.WIDTH + widthPx * layer.factor + 140; ) {
      const width = 34 + Math.floor(random() * 58);
      const heightVar = Math.floor(random() * 160);
      const y = layer.base - heightVar;

      // Building body
      skyline.fillStyle(layer.color, layer.alpha);
      skyline.fillRect(x, y, width, bottom - y);

      // Architectural crown: stepped roof or antenna spire
      const crown = random();
      if (crown > 0.65) {
        const inset = Math.floor(width * 0.22);
        skyline.fillRect(x + inset, y - 14, width - inset * 2, 14);
        skyline.lineStyle(1, theme.accent, 0.35);
        skyline.lineBetween(x + inset, y - 14, x + width - inset, y - 14);
        // Spire + blinking beacon dot
        const sx = x + width / 2;
        skyline.lineStyle(1, theme.cloud, 0.55);
        skyline.lineBetween(sx, y - 14, sx, y - 34);
        skyline.fillStyle(random() > 0.5 ? theme.secondary : theme.accent, 0.85);
        skyline.fillCircle(sx, y - 35, 2);
      } else if (crown > 0.35) {
        // Glowing neon top trim strip
        skyline.fillStyle(theme.accent, 0.45);
        skyline.fillRect(x, y, width, 2);
      } else {
        skyline.lineStyle(1, theme.cloud, 0.35);
        skyline.lineBetween(x, y, x + width, y);
      }

      // Vertical edge highlight on one side for 3D depth
      skyline.lineStyle(1, theme.cloud, 0.18);
      skyline.lineBetween(x + 1, y, x + 1, bottom);

      // Lit window bands / holo strips
      const windowColor = random() > 0.3 ? theme.accent : theme.secondary;
      for (let row = 12; row < layer.base - y + 54; row += 12) {
        if (random() > 0.62) {
          const strip = random() > 0.72;
          if (strip) {
            skyline.fillStyle(windowColor, 0.22);
            skyline.fillRect(x + 6, y + row, width - 12, 2);
          } else {
            skyline.fillStyle(windowColor, 0.32);
            for (let col = 7; col < width - 7; col += 9) {
              if (random() > 0.58) skyline.fillRect(x + col, y + row, 4, 2);
            }
          }
        }
      }

      // Occasional glowing vertical neon sign on near buildings
      if (layer.factor > 0.35 && random() > 0.76 && width > 42) {
        const signColor = random() > 0.5 ? theme.secondary : theme.accent;
        skyline.fillStyle(signColor, 0.65);
        skyline.fillRect(x + width - 6, y + 18, 2, 24);
      }

      x += width + 6 + Math.floor(random() * 20);
    }
  }

  // Ambient drifting luminous data motes (lightweight circles for 60fps on software WebGL)
  if (!prefersReducedMotion()) {
    const moteRand = seededRandom(733);
    for (let i = 0; i < 8; i++) {
      const mx = moteRand() * GAME.WIDTH;
      const my = moteRand() * GAME.HEIGHT;
      const mote = scene.add
        .circle(mx, my, 1.5 + moteRand() * 1.5, moteRand() > 0.4 ? theme.accent : theme.secondary, 0.4)
        .setScrollFactor(0.32)
        .setDepth(DEPTH.clouds);

      scene.tweens.add({
        targets: mote,
        y: my - 24 - moteRand() * 36,
        alpha: { from: 0.15, to: 0.6 },
        duration: 3600 + moteRand() * 2800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }
}

export function addDisplayOverlay(scene: Phaser.Scene, depth = -1): void {
  scene.add.image(0, 0, TEX.display).setOrigin(0).setScrollFactor(0).setDepth(depth);
}
