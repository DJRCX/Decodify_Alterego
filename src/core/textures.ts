import Phaser from 'phaser';
import { GAME } from '@/config/game';
import { hex, NEON, rgba } from '@/config/theme';

/**
 * All art is generated at runtime with Canvas2D — smooth gradients,
 * layered highlights, neon rims, and soft radial blooms with zero external
 * asset dependencies.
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
  glow: 'soft-glow',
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
  ctx.imageSmoothingEnabled = true;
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

function glow(ctx: Ctx, color: number, blur = 6): void {
  ctx.shadowColor = hex(color);
  ctx.shadowBlur = blur;
}

function path(ctx: Ctx, points: readonly (readonly [number, number])[], closed = false): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  if (closed) ctx.closePath();
}

function drawSoftGlow(ctx: Ctx): void {
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.28, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
}

function drawDirt(ctx: Ctx): void {
  // Seamless deep obsidian metallic panel (no harsh 32px box borders)
  const bg = ctx.createLinearGradient(0, 0, 0, 32);
  bg.addColorStop(0, '#0e172c');
  bg.addColorStop(1, '#091021');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 32, 32);

  // Subtle horizontal structural seam
  ctx.fillStyle = 'rgba(72, 118, 168, 0.14)';
  ctx.fillRect(0, 15, 32, 1);

  // Recessed micro-circuit trace
  ctx.strokeStyle = 'rgba(56, 245, 255, 0.16)';
  ctx.lineWidth = 1;
  path(ctx, [
    [0, 23],
    [10, 23],
    [15, 18],
    [24, 18],
    [32, 23],
  ]);
  ctx.stroke();

  // Micro rivets / data nodes
  ctx.fillStyle = 'rgba(56, 245, 255, 0.28)';
  ctx.fillRect(10, 22, 2, 2);
  ctx.fillRect(23, 17, 2, 2);
  ctx.fillStyle = 'rgba(130, 175, 220, 0.14)';
  ctx.fillRect(4, 6, 4, 2);
  ctx.fillRect(22, 8, 5, 2);
}

function drawGrassTop(ctx: Ctx): void {
  drawDirt(ctx);

  // Soft downward neon energy bleed on top surface
  const edge = ctx.createLinearGradient(0, 0, 0, 14);
  edge.addColorStop(0, rgba(NEON.cyan, 0.42));
  edge.addColorStop(0.4, rgba(NEON.cyan, 0.14));
  edge.addColorStop(1, 'rgba(56, 245, 255, 0)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, 32, 14);

  // Metallic bevel lip
  ctx.fillStyle = '#183854';
  ctx.fillRect(0, 3, 32, 3);

  // Crisp glowing top rail
  ctx.fillStyle = hex(NEON.cyan);
  ctx.fillRect(0, 0, 32, 2.5);

  // Bright specular energy segments
  ctx.fillStyle = '#e8ffff';
  ctx.fillRect(2, 0, 9, 1.2);
  ctx.fillRect(19, 0, 8, 1.2);
}

function drawOneway(ctx: Ctx): void {
  // Soft downward holo projection glow
  const bleed = ctx.createLinearGradient(0, 4, 0, 16);
  bleed.addColorStop(0, rgba(NEON.magenta, 0.28));
  bleed.addColorStop(1, 'rgba(255, 79, 216, 0)');
  ctx.fillStyle = bleed;
  ctx.fillRect(0, 4, 32, 12);

  // Sleek dark chassis rail
  const body = ctx.createLinearGradient(0, 1, 0, 8);
  body.addColorStop(0, '#4c2258');
  body.addColorStop(1, '#221030');
  ctx.fillStyle = body;
  ctx.fillRect(0, 2, 32, 6);

  // Glowing top magenta edge
  ctx.fillStyle = hex(NEON.magenta);
  ctx.fillRect(0, 0, 32, 2);
  ctx.fillStyle = '#ffdbf8';
  ctx.fillRect(4, 0, 10, 1);
  ctx.fillRect(20, 0, 8, 1);

  // Underside emitter nodes
  ctx.fillStyle = rgba(NEON.magenta, 0.85);
  ctx.fillRect(3, 8, 6, 1.5);
  ctx.fillRect(19, 8, 6, 1.5);
}

function drawSpike(ctx: Ctx): void {
  // Dark metallic emitter base
  const base = ctx.createLinearGradient(0, 26, 0, 32);
  base.addColorStop(0, '#3a1a45');
  base.addColorStop(1, '#1a0a24');
  ctx.fillStyle = base;
  rounded(ctx, 1, 26, 30, 5, 2);
  ctx.fill();
  ctx.fillStyle = rgba(NEON.magenta, 0.7);
  ctx.fillRect(3, 26, 26, 1);

  // Razor plasma blades
  ctx.save();
  glow(ctx, NEON.crimson, 6);
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 7;
    const blade = ctx.createLinearGradient(x + 3.5, 11, x + 3.5, 27);
    blade.addColorStop(0, '#ffffff');
    blade.addColorStop(0.25, hex(NEON.magenta));
    blade.addColorStop(1, '#4f103d');
    ctx.fillStyle = blade;
    path(
      ctx,
      [
        [x + 0.5, 26.5],
        [x + 3.5, 11.5],
        [x + 6.5, 26.5],
      ],
      true,
    );
    ctx.fill();
  }
  ctx.restore();
}

function drawSpring(ctx: Ctx): void {
  // Base housing
  ctx.fillStyle = '#18243a';
  rounded(ctx, 2, 25, 28, 6, 2);
  ctx.fill();
  ctx.strokeStyle = '#3c5a7a';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Glowing kinetic chevrons
  ctx.save();
  glow(ctx, NEON.lime, 6);
  ctx.strokeStyle = hex(NEON.lime);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const y of [22, 16]) {
    path(ctx, [
      [8, y + 3],
      [16, y - 2],
      [24, y + 3],
    ]);
    ctx.stroke();
  }

  // Luminous launch plate
  const top = ctx.createLinearGradient(4, 9, 28, 9);
  top.addColorStop(0, hex(NEON.lime));
  top.addColorStop(0.5, '#f4ffcf');
  top.addColorStop(1, hex(NEON.lime));
  ctx.fillStyle = top;
  rounded(ctx, 3, 9, 26, 4, 2);
  ctx.fill();
  ctx.restore();
}

function drawPlatform(ctx: Ctx): void {
  // Soft cyan hover thrusters underneath
  const thrust = ctx.createLinearGradient(0, 16, 0, 24);
  thrust.addColorStop(0, rgba(NEON.cyan, 0.5));
  thrust.addColorStop(1, 'rgba(56, 245, 255, 0)');
  ctx.fillStyle = thrust;
  ctx.fillRect(12, 17, 18, 6);
  ctx.fillRect(66, 17, 18, 6);

  // Chamfered metallic shuttle hull
  const hull = ctx.createLinearGradient(0, 2, 0, 19);
  hull.addColorStop(0, '#223b5a');
  hull.addColorStop(1, '#0e192e');
  ctx.fillStyle = hull;
  rounded(ctx, 2, 3, 92, 15, 5);
  ctx.fill();
  ctx.strokeStyle = '#4f7fa8';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Glowing top cyan energy strip
  ctx.save();
  glow(ctx, NEON.cyan, 5);
  ctx.fillStyle = hex(NEON.cyan);
  rounded(ctx, 6, 3, 84, 2.5, 1.2);
  ctx.fill();
  ctx.fillStyle = '#e8ffff';
  ctx.fillRect(16, 3.3, 64, 1);

  // Side indicator pips
  for (let x = 14; x <= 78; x += 16) {
    ctx.fillStyle = rgba(NEON.cyan, 0.85);
    ctx.fillRect(x, 11, 6, 2);
  }
  ctx.restore();
}

function drawCoin(ctx: Ctx): void {
  ctx.save();
  // Soft radial halo
  const halo = ctx.createRadialGradient(12, 12, 1, 12, 12, 11.5);
  halo.addColorStop(0, rgba(NEON.lime, 0.48));
  halo.addColorStop(1, 'rgba(186, 255, 92, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 24, 24);

  glow(ctx, NEON.lime, 6);
  // Faceted diamond crystal
  const crystal = ctx.createLinearGradient(5, 2, 19, 22);
  crystal.addColorStop(0, '#f4ffcf');
  crystal.addColorStop(0.45, hex(NEON.lime));
  crystal.addColorStop(1, '#397c36');
  ctx.fillStyle = crystal;
  path(
    ctx,
    [
      [12, 2],
      [20, 12],
      [12, 22],
      [4, 12],
    ],
    true,
  );
  ctx.fill();

  // Crisp bright upper facet + dark lower-right facet for 3D gem feel
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  path(
    ctx,
    [
      [12, 2.8],
      [16.5, 11.5],
      [12, 11.5],
      [7.5, 11.5],
    ],
    true,
  );
  ctx.fill();

  ctx.fillStyle = 'rgba(15, 45, 28, 0.35)';
  path(
    ctx,
    [
      [12, 12],
      [19.5, 12],
      [12, 21.2],
    ],
    true,
  );
  ctx.fill();

  // Inner bright core diamond
  ctx.fillStyle = '#ffffff';
  path(
    ctx,
    [
      [12, 7.5],
      [14.5, 12],
      [12, 16.5],
      [9.5, 12],
    ],
    true,
  );
  ctx.fill();
  ctx.restore();
}

function drawGoal(ctx: Ctx): void {
  // Volumetric ascending energy column
  const column = ctx.createLinearGradient(0, 0, 32, 0);
  column.addColorStop(0, 'rgba(56, 245, 255, 0)');
  column.addColorStop(0.32, 'rgba(56, 245, 255, 0.18)');
  column.addColorStop(0.5, 'rgba(220, 255, 255, 0.55)');
  column.addColorStop(0.68, 'rgba(56, 245, 255, 0.18)');
  column.addColorStop(1, 'rgba(56, 245, 255, 0)');
  ctx.fillStyle = column;
  ctx.fillRect(0, 10, 32, 80);

  ctx.save();
  glow(ctx, NEON.cyan, 8);
  // Floating beacon crystal at top
  const gem = ctx.createLinearGradient(16, 4, 16, 28);
  gem.addColorStop(0, '#ffffff');
  gem.addColorStop(0.5, hex(NEON.cyan));
  gem.addColorStop(1, '#125e80');
  ctx.fillStyle = gem;
  path(
    ctx,
    [
      [16, 4],
      [23, 16],
      [16, 28],
      [9, 16],
    ],
    true,
  );
  ctx.fill();

  // Concentric signal rings
  ctx.strokeStyle = rgba(NEON.cyan, 0.85);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(16, 16, 13, 5, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = rgba(NEON.lime, 0.6);
  ctx.beginPath();
  ctx.ellipse(16, 82, 12, 4, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Central plasma core beam
  ctx.fillStyle = '#f2ffff';
  ctx.fillRect(15, 16, 2, 72);
  ctx.restore();

  // Sleek metallic emitter pedestal
  const base = ctx.createLinearGradient(2, 88, 2, 96);
  base.addColorStop(0, '#2c4f73');
  base.addColorStop(1, '#101d32');
  ctx.fillStyle = base;
  rounded(ctx, 2, 89, 28, 7, 2);
  ctx.fill();
  ctx.fillStyle = hex(NEON.cyan);
  ctx.fillRect(4, 88.5, 24, 2);
}

function drawNpc(ctx: Ctx): void {
  ctx.save();
  // Soft hovering holo glow beneath
  const under = ctx.createRadialGradient(16, 28, 1, 16, 28, 10);
  under.addColorStop(0, rgba(NEON.lime, 0.55));
  under.addColorStop(1, 'rgba(186, 255, 92, 0)');
  ctx.fillStyle = under;
  ctx.fillRect(4, 20, 24, 12);

  glow(ctx, NEON.lime, 6);
  // Outer holographic ring
  ctx.strokeStyle = rgba(NEON.lime, 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(16, 17, 14, 5, -0.18, 0, Math.PI * 2);
  ctx.stroke();

  // Sleek rounded AI drone chassis
  const hull = ctx.createLinearGradient(6, 7, 26, 26);
  hull.addColorStop(0, '#274552');
  hull.addColorStop(1, '#0f1e2b');
  ctx.fillStyle = hull;
  rounded(ctx, 5, 8, 22, 18, 8);
  ctx.fill();
  ctx.strokeStyle = hex(NEON.lime);
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Dark glass visor faceplate
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#07121b';
  rounded(ctx, 8, 12, 16, 10, 4);
  ctx.fill();

  // Expressive glowing LED eyes
  glow(ctx, NEON.lime, 4);
  ctx.fillStyle = hex(NEON.lime);
  rounded(ctx, 10.5, 14.5, 3.8, 4.5, 1.5);
  ctx.fill();
  rounded(ctx, 17.7, 14.5, 3.8, 4.5, 1.5);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(11.3, 15.2, 1.4, 1.6);
  ctx.fillRect(18.5, 15.2, 1.4, 1.6);

  // Top signal antenna + glowing tip
  ctx.strokeStyle = hex(NEON.lime);
  ctx.lineWidth = 1.4;
  path(ctx, [
    [16, 8],
    [16, 3.5],
  ]);
  ctx.stroke();
  ctx.fillStyle = '#f4ffcf';
  circle(ctx, 16, 3, 2);
  ctx.fill();
  ctx.restore();
}

function drawWalker(ctx: Ctx): void {
  for (let index = 0; index < 2; index++) {
    ctx.save();
    ctx.translate(index * 32, 0);

    // Underglow
    const under = ctx.createRadialGradient(16, 25, 1, 16, 25, 12);
    under.addColorStop(0, rgba(NEON.magenta, 0.35));
    under.addColorStop(1, 'rgba(255, 79, 216, 0)');
    ctx.fillStyle = under;
    ctx.fillRect(2, 16, 28, 16);

    // Articulated metallic spider legs
    ctx.strokeStyle = hex(NEON.magenta);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const swing = index === 0 ? 0 : 4;
    // Left legs
    path(ctx, [
      [8, 21],
      [4, 24],
      [3 + swing, 30],
    ]);
    ctx.stroke();
    path(ctx, [
      [12, 22],
      [11, 26],
      [12 - swing * 0.5, 30],
    ]);
    ctx.stroke();
    // Right legs
    path(ctx, [
      [24, 21],
      [28, 24],
      [29 - swing, 30],
    ]);
    ctx.stroke();
    path(ctx, [
      [20, 22],
      [21, 26],
      [20 + swing * 0.5, 30],
    ]);
    ctx.stroke();

    // Armored hexagonal dome carapace
    glow(ctx, NEON.magenta, 5);
    const dome = ctx.createLinearGradient(16, 5, 16, 23);
    dome.addColorStop(0, '#4d235d');
    dome.addColorStop(0.6, '#261136');
    dome.addColorStop(1, '#150821');
    ctx.fillStyle = dome;
    path(
      ctx,
      [
        [4, 15],
        [9, 7],
        [23, 7],
        [28, 15],
        [25, 22],
        [7, 22],
      ],
      true,
    );
    ctx.fill();
    ctx.strokeStyle = hex(NEON.magenta);
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Dark scanner slit
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#0d0414';
    rounded(ctx, 7, 12, 18, 5, 2.5);
    ctx.fill();

    // Glowing crimson-white cyclops scanner eye
    glow(ctx, NEON.crimson, 5);
    const eyeX = index === 0 ? 11 : 15;
    ctx.fillStyle = hex(NEON.crimson);
    rounded(ctx, eyeX - 3, 13, 8, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, eyeX + 1, 14.5, 1.5);
    ctx.fill();

    ctx.restore();
  }
}

function drawHero(ctx: Ctx): void {
  // 8 frames: 0-1 idle, 2-4 run, 5 jump, 6 fall, 7 hurt
  for (let index = 0; index < HERO_FRAME_COUNT; index++) {
    ctx.save();
    ctx.translate(index * HERO_FRAME_SIZE, 0);

    const isHurt = index === 7;
    const isJump = index === 5;
    const isFall = index === 6;
    const tint = isHurt ? NEON.crimson : NEON.cyan;
    const secondary = isHurt ? NEON.amber : NEON.magenta;

    const bob = index === 1 ? 1 : isJump ? -1.5 : isFall ? 1 : 0;
    const stride = [0, 0, -3.5, 0, 3.5, -2.5, 2, -2][index];
    const scarfWave = [0, 1.5, -2.5, 0.5, 2.5, 4, -4, 2][index];

    // Flowing neon energy scarf streaming behind the hero (left side)
    ctx.save();
    glow(ctx, tint, 5);
    const scarf = ctx.createLinearGradient(1, 14, 12, 18);
    scarf.addColorStop(0, rgba(tint, 0.15));
    scarf.addColorStop(0.55, rgba(tint, 0.85));
    scarf.addColorStop(1, hex(tint));
    ctx.fillStyle = scarf;
    path(
      ctx,
      [
        [10, 15 + bob],
        [2, 13 + bob + scarfWave * 0.7],
        [4, 17 + bob + scarfWave],
        [10, 19 + bob],
      ],
      true,
    );
    ctx.fill();
    ctx.restore();

    // Jump/fall boot thruster flare
    if (isJump || isFall) {
      const flare = ctx.createRadialGradient(16, 28, 0.5, 16, 28, 7);
      flare.addColorStop(0, '#ffffff');
      flare.addColorStop(0.4, rgba(tint, 0.75));
      flare.addColorStop(1, 'rgba(56, 245, 255, 0)');
      ctx.fillStyle = flare;
      ctx.fillRect(9, 22, 14, 10);
    }

    // Articulated cyber boots
    ctx.fillStyle = '#142642';
    ctx.strokeStyle = hex(tint);
    ctx.lineWidth = 1.2;
    const leftBootY = isJump ? 22.5 : 24.5;
    const rightBootY = isJump ? 24 : 24.5;
    rounded(ctx, 10 + stride * 0.6, leftBootY, 5.5, 5, 2);
    ctx.fill();
    ctx.stroke();
    rounded(ctx, 16.5 - stride * 0.6, rightBootY, 5.5, 5, 2);
    ctx.fill();
    ctx.stroke();

    // Armored cyber-runner torso & hood
    ctx.save();
    glow(ctx, tint, 5);
    const armor = ctx.createLinearGradient(8, 4 + bob, 24, 24 + bob);
    armor.addColorStop(0, '#244166');
    armor.addColorStop(0.55, '#132440');
    armor.addColorStop(1, '#0a1428');
    ctx.fillStyle = armor;
    rounded(ctx, 8, 5 + bob, 16, 19, 6);
    ctx.fill();
    ctx.strokeStyle = hex(tint);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();

    // Top helmet specular ridge
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    rounded(ctx, 11, 6.2 + bob, 10, 2, 1);
    ctx.fill();

    // Sleek dark visor bay (shifted slightly right to show forward facing)
    ctx.fillStyle = '#060c1a';
    rounded(ctx, 11, 9.5 + bob, 12.5, 6.5, 3);
    ctx.fill();

    // Glowing cyan visor strip + bright eye glint
    ctx.save();
    glow(ctx, tint, 4);
    const visor = ctx.createLinearGradient(12, 11 + bob, 23, 14 + bob);
    visor.addColorStop(0, rgba(tint, 0.7));
    visor.addColorStop(0.65, hex(tint));
    visor.addColorStop(1, '#ffffff');
    ctx.fillStyle = visor;
    rounded(ctx, 12.2, 11 + bob, 10.2, 3.6, 1.8);
    ctx.fill();
    ctx.restore();

    // Glowing chest energy core
    ctx.fillStyle = hex(secondary);
    rounded(ctx, 13.5, 18.5 + bob, 5, 2.4, 1.2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(15.2, 19 + bob, 1.6, 1.2);

    ctx.restore();
  }
}

function drawDisplay(ctx: Ctx): void {
  const { WIDTH, HEIGHT } = GAME;
  // Subtle cinematic edge vignette (keeps center bright and vivid)
  const vignette = ctx.createRadialGradient(WIDTH / 2, HEIGHT / 2, 220, WIDTH / 2, HEIGHT / 2, 580);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(0.75, 'rgba(0,0,0,0.14)');
  vignette.addColorStop(1, 'rgba(2,4,12,0.52)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Ultra-subtle scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let y = 0; y < HEIGHT; y += 3) ctx.fillRect(0, y, WIDTH, 1);
}

/* ------------------------------------------------------------------- entry */

export function createGameTextures(scene: Phaser.Scene): void {
  makeCanvas(scene, TEX.glow, 64, 64, drawSoftGlow);
  makeCanvas(scene, TEX.display, GAME.WIDTH, GAME.HEIGHT, drawDisplay);

  // Crystalline diamond Signal Relay switch
  makeCanvas(scene, TEX.relay, 32, 32, (ctx) => {
    ctx.save();
    glow(ctx, NEON.white, 6);
    const fill = ctx.createLinearGradient(16, 2, 16, 30);
    fill.addColorStop(0, '#ffffff');
    fill.addColorStop(0.5, '#9bb7d9');
    fill.addColorStop(1, '#2b3e5c');
    ctx.fillStyle = fill;
    ctx.strokeStyle = '#ffffff';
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

    // Inner glowing core diamond
    ctx.fillStyle = '#0e172c';
    path(
      ctx,
      [
        [16, 9],
        [22, 16],
        [16, 23],
        [10, 16],
      ],
      true,
    );
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    circle(ctx, 16, 16, 2.5);
    ctx.fill();
    ctx.restore();
  });

  // Sleek energy-bar bridges & glitch blocks (tinted at runtime by entity)
  for (const [texture, pattern] of [
    [TEX.relayRed, '/'],
    [TEX.relayBlue, '+'],
    [TEX.glitchBlock, '='],
  ]) {
    makeCanvas(scene, texture, 32, 16, (ctx) => {
      const bar = ctx.createLinearGradient(0, 1, 0, 15);
      bar.addColorStop(0, '#505b7a');
      bar.addColorStop(1, '#1d243a');
      ctx.fillStyle = bar;
      rounded(ctx, 0.5, 1.5, 31, 13, 3);
      ctx.fill();

      // Bright top energy rail
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(1, 0.5, 30, 2.2);

      // Subtle underside accent
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(2, 14, 28, 1);

      // Crisp centered phase glyph for colorblind accessibility
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(pattern, 16, 9);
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
  makeCanvas(scene, TEX.particle, 10, 10, (ctx) => {
    const g = ctx.createRadialGradient(5, 5, 0, 5, 5, 5);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, 'rgba(255,255,255,0.75)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 10, 10);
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
