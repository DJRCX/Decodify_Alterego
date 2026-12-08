import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { hex, NEON } from '@/config/theme';

/**
 * All art in the starter is **generated at runtime** with the canvas API.
 *
 * That is a deliberate choice:
 *  - no external asset downloads, no licensing questions
 *  - every pixel is replaceable — see docs/ASSETS.md
 *  - participants can read exactly how a sprite is made
 *
 * To use your own art, drop a PNG in `public/assets/` and either load it in
 * PreloadScene or replace a generator here.
 */

export const TEX = {
  hero: 'hero',
  walker: 'walker',
  npc: 'npc',
  coin: 'coin',
  goal: 'goal',
  spring: 'spring',
  spike: 'spike',
  platform: 'platform',
  particle: 'particle',
  tileGrass: 'tile-grass',
  tileDirt: 'tile-dirt',
  tileOneway: 'tile-oneway',
  display: 'signal-display',
  relay: 'signal-relay',
  relayRed: 'relay-red',
  relayBlue: 'relay-blue',
  glitchBlock: 'glitch-block',
} as const;

/** The hero sheet is 8 frames of 32×32, laid out left to right. */
export const HERO_FRAME_SIZE = 32;
export const HERO_FRAME_COUNT = 8;

type Ctx = CanvasRenderingContext2D;

function makeCanvas(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: Ctx) => void,
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.getContext();
  ctx.imageSmoothingEnabled = false;
  draw(ctx);
  texture.refresh();
}

function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function circle(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.closePath();
}

function glow(ctx: Ctx, color: number, blur = 5): void {
  ctx.shadowColor = hex(color);
  ctx.shadowBlur = blur;
}

function path(ctx: Ctx, points: readonly (readonly [number, number])[], closed = false): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (closed) ctx.closePath();
}

function drawDirt(ctx: Ctx): void {
  ctx.fillStyle = '#121a2f';
  ctx.fillRect(0, 0, 32, 32);
  ctx.strokeStyle = '#263653';
  ctx.strokeRect(0.5, 0.5, 31, 31);
  ctx.strokeStyle = '#334969';
  path(ctx, [
    [2, 21],
    [11, 21],
    [17, 15],
    [29, 15],
  ]);
  ctx.stroke();
  ctx.fillStyle = '#567791';
  ctx.fillRect(5, 6, 2, 2);
  ctx.fillRect(27, 24, 2, 2);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);
  const edge = ctx.createLinearGradient(0, 0, 0, 15);
  edge.addColorStop(0, '#3a8492');
  edge.addColorStop(1, '#121a2f00');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 32, 15);
  ctx.fillStyle = hex(NEON.cyan);
  ctx.fillRect(0, 0, 32, 2);
  ctx.fillStyle = '#e6ffff';
  ctx.fillRect(2, 0, 6, 1);
  ctx.fillRect(18, 0, 10, 1);
}

function drawOneway(ctx: Ctx): void {
  ctx.fillStyle = '#442749';
  ctx.fillRect(0, 1, 32, 7);
  ctx.fillStyle = '#7e456e';
  ctx.fillRect(0, 2, 32, 2);
  ctx.fillStyle = hex(NEON.magenta);
  ctx.fillRect(0, 0, 32, 1);
  ctx.fillRect(2, 7, 5, 2);
  ctx.fillRect(18, 7, 5, 2);
}

function drawSpike(ctx: Ctx): void {
  ctx.fillStyle = '#521d50';
  ctx.fillRect(2, 27, 28, 4);
  ctx.save();
  glow(ctx, NEON.magenta);
  ctx.strokeStyle = hex(NEON.magenta);
  ctx.fillStyle = '#35152e';
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    path(
      ctx,
      [
        [x, 27],
        [x + 3.5, 13],
        [x + 7, 27],
      ],
      true,
    );
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSpring(ctx: Ctx): void {
  ctx.fillStyle = '#293047';
  ctx.fillRect(3, 26, 26, 5);
  ctx.save();
  glow(ctx, NEON.lime);
  ctx.strokeStyle = hex(NEON.lime);
  ctx.lineWidth = 2;
  path(ctx, [
    [9, 26],
    [23, 23],
    [9, 20],
    [23, 17],
    [9, 13],
  ]);
  ctx.stroke();
  ctx.fillStyle = hex(NEON.lime);
  ctx.fillRect(4, 10, 24, 3);
  ctx.restore();
}

function drawPlatform(ctx: Ctx): void {
  ctx.fillStyle = '#1b2b40';
  rounded(ctx, 1, 3, 94, 18, 5);
  ctx.fill();
  ctx.strokeStyle = '#4a7190';
  ctx.stroke();
  ctx.save();
  glow(ctx, NEON.cyan);
  ctx.fillStyle = hex(NEON.cyan);
  ctx.fillRect(5, 3, 86, 2);
  for (let x = 13; x < 90; x += 14) ctx.fillRect(x, 13, 5, 2);
  ctx.restore();
}

function drawCoin(ctx: Ctx): void {
  ctx.save();
  glow(ctx, NEON.lime, 6);
  ctx.strokeStyle = hex(NEON.lime);
  ctx.lineWidth = 2;
  ctx.fillStyle = '#30372b';
  path(
    ctx,
    [
      [12, 2],
      [21, 8],
      [21, 16],
      [12, 22],
      [3, 16],
      [3, 8],
    ],
    true,
  );
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#edffd7';
  path(
    ctx,
    [
      [13, 5],
      [8, 13],
      [12, 13],
      [11, 19],
      [17, 10],
      [13, 10],
    ],
    true,
  );
  ctx.fill();
  ctx.restore();
}

function drawGoal(ctx: Ctx): void {
  const column = ctx.createLinearGradient(0, 0, 32, 0);
  column.addColorStop(0, '#51f7ff00');
  column.addColorStop(0.5, '#51f7ff77');
  column.addColorStop(1, '#51f7ff00');
  ctx.fillStyle = column;
  ctx.fillRect(2, 22, 28, 65);
  ctx.save();
  glow(ctx, NEON.cyan, 7);
  ctx.strokeStyle = hex(NEON.cyan);
  ctx.lineWidth = 1.5;
  for (const [y, r] of [
    [17, 11],
    [17, 6],
    [82, 10],
  ] as const) {
    circle(ctx, 16, y, r);
    ctx.stroke();
  }
  ctx.fillStyle = '#ebffff';
  ctx.fillRect(15, 9, 2, 79);
  ctx.fillStyle = hex(NEON.cyan);
  ctx.fillRect(3, 89, 26, 2);
  ctx.restore();
  ctx.fillStyle = '#263e55';
  ctx.fillRect(3, 91, 26, 5);
}

function drawNpc(ctx: Ctx): void {
  ctx.save();
  glow(ctx, NEON.lime);
  ctx.strokeStyle = hex(NEON.lime);
  ctx.fillStyle = '#26353b';
  rounded(ctx, 4, 9, 24, 19, 4);
  ctx.fill();
  ctx.stroke();
  path(ctx, [
    [16, 9],
    [16, 4],
    [20, 4],
  ]);
  ctx.stroke();
  ctx.fillStyle = hex(NEON.lime);
  ctx.fillRect(9, 15, 4, 4);
  ctx.fillRect(19, 15, 4, 4);
  ctx.fillRect(12, 22, 8, 1);
  ctx.restore();
}

function drawWalker(ctx: Ctx): void {
  for (let index = 0; index < 2; index++) {
    ctx.save();
    ctx.translate(index * 32, 0);
    glow(ctx, NEON.magenta);
    ctx.fillStyle = '#3a2448';
    ctx.strokeStyle = hex(NEON.magenta);
    path(
      ctx,
      [
        [2, 12],
        [8, 6],
        [25, 6],
        [30, 12],
        [26, 23],
        [6, 23],
      ],
      true,
    );
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hex(NEON.magenta);
    ctx.fillRect(6, 13, 16, 2);
    path(ctx, [
      [8, 23],
      [7 + index * 5, 29],
      [3 + index * 5, 29],
    ]);
    ctx.stroke();
    path(ctx, [
      [22, 23],
      [25 - index * 5, 29],
      [29 - index * 5, 29],
    ]);
    ctx.stroke();
    ctx.fillStyle = hex(NEON.white);
    ctx.fillRect(8, 12, 3, 4);
    ctx.restore();
  }
}

function drawHero(ctx: Ctx): void {
  for (let index = 0; index < HERO_FRAME_COUNT; index++) {
    ctx.save();
    ctx.translate(index * HERO_FRAME_SIZE, 0);
    const tint = index === 7 ? NEON.magenta : NEON.cyan;
    const stride = [0, -3, 0, 3, 0, -1, -4, -3][index];
    const lift = index === 5 ? 3 : 0;
    glow(ctx, tint, 4);
    ctx.strokeStyle = hex(tint);
    ctx.lineWidth = 1.2;
    ctx.fillStyle = '#1c304a';
    path(
      ctx,
      [
        [8, 6],
        [21, 6],
        [26, 11],
        [26, 20],
        [21, 24],
        [8, 24],
        [5, 19],
        [5, 11],
      ],
      true,
    );
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hex(tint);
    ctx.fillRect(8, 10, 15, 5);
    ctx.fillRect(9 + stride, 25 - lift, 6, 4);
    ctx.fillRect(18 - stride, 25 - lift, 6, 4);
    ctx.shadowBlur = 0;
    ctx.fillStyle = hex(NEON.white);
    ctx.fillRect(18, 11, 4, 2);
    ctx.fillStyle = hex(NEON.magenta);
    ctx.fillRect(12, 19, 7, 2);
    ctx.restore();
  }
}

function drawDisplay(ctx: Ctx): void {
  const { WIDTH, HEIGHT } = GAME;
  const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 160, WIDTH / 2, HEIGHT / 2, 550);
  vignette.addColorStop(0, '#00000000');
  vignette.addColorStop(0.7, '#00000027');
  vignette.addColorStop(1, '#00000090');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.fillStyle = '#00000016';
  for (let y = 0; y < HEIGHT; y += 4) ctx.fillRect(0, y, WIDTH, 1);
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.display, GAME.WIDTH, GAME.HEIGHT, drawDisplay);
  makeCanvas(scene, TEX.relay, 32, 32, (ctx) => {
    glow(ctx, NEON.white, 4);
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = '#515c76';
    ctx.lineWidth = 2;
    path(
      ctx,
      [
        [16, 3],
        [28, 16],
        [16, 29],
        [4, 16],
      ],
      true,
    );
    ctx.fill();
    ctx.stroke();
    path(ctx, [
      [11, 16],
      [15, 20],
      [22, 12],
    ]);
    ctx.stroke();
  });
  for (const [texture, pattern] of [
    [TEX.relayRed, '/'],
    [TEX.relayBlue, '+'],
    [TEX.glitchBlock, '='],
  ]) {
    makeCanvas(scene, texture, 32, 16, (ctx) => {
      ctx.fillStyle = '#363a52';
      ctx.fillRect(0, 1, 32, 14);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, 32, 2);
      ctx.fillStyle = '#b6bdd2';
      ctx.fillRect(0, 14, 32, 1);
      ctx.fillRect(0, 4, 1, 8);
      ctx.font = 'bold 12px monospace';
      ctx.fillText(pattern, 12, 12);
    });
  }
  makeCanvas(scene, TEX.tileDirt, 32, 32, drawDirt);
  makeCanvas(scene, TEX.tileGrass, 32, 32, drawGrassTop);
  makeCanvas(scene, TEX.tileOneway, 32, 32, drawOneway);
  makeCanvas(scene, TEX.spike, 32, 32, drawSpike);
  makeCanvas(scene, TEX.spring, 32, 32, drawSpring);
  makeCanvas(scene, TEX.platform, 96, 24, drawPlatform);
  makeCanvas(scene, TEX.coin, 24, 24, drawCoin);
  makeCanvas(scene, TEX.goal, 32, 96, drawGoal);
  makeCanvas(scene, TEX.npc, 32, 32, drawNpc);
  makeCanvas(scene, TEX.walker, 64, 32, drawWalker);
  makeCanvas(scene, TEX.particle, 8, 8, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(2, 2, 4, 4);
  });

  // Hero and walker are strips, so we slice them into frames manually.
  makeCanvas(scene, TEX.hero, HERO_FRAME_SIZE * HERO_FRAME_COUNT, HERO_FRAME_SIZE, (ctx) => {
    drawHero(ctx);
  });
  addStripFrames(scene, TEX.hero, HERO_FRAME_COUNT, HERO_FRAME_SIZE);

  addStripFrames(scene, TEX.walker, 2, 32);
}

function addStripFrames(scene: Phaser.Scene, key: string, count: number, size: number): void {
  const texture = scene.textures.get(key);
  if (texture.frameTotal > 1) return;
  for (let i = 0; i < count; i++) {
    texture.add(i, 0, i * size, 0, size, size);
  }
}
