import { expect, test, type Page } from '@playwright/test';

/**
 * End-to-end smoke tests.
 *
 * They prove the built game boots, reaches a level, survives input, completes
 * a level, unlocks the next one, and starts it — all without a runtime error.
 *
 *   npx playwright install chromium
 *   npm run test:e2e
 */

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  return errors;
}

async function activeScenes(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    return (game?.scene.getScenes(true) ?? []).map((scene: any) => scene.scene.key as string);
  });
}

async function bootToTitle(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => {
    const game = (window as { __DECODIFY__?: { isBooted?: boolean } }).__DECODIFY__;
    return Boolean(game?.isBooted);
  });
  await page.waitForTimeout(700);
  await expect.poll(() => activeScenes(page)).toContain('Title');
}

async function bootToLevel(page: Page): Promise<void> {
  await bootToTitle(page);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect(await activeScenes(page)).toContain('LevelSelect');

  await page.keyboard.press('Enter');
  await page.waitForTimeout(700);

  const scenes = await activeScenes(page);
  expect(scenes).toContain('Game');
  expect(scenes).toContain('Hud');
}

test('boots, starts 1-1, and survives movement input', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(350);
  await page.keyboard.press('Space');
  await page.waitForTimeout(350);
  await page.keyboard.up('ArrowRight');

  expect(errors, errors.join('\n')).toEqual([]);
});

test('completing 1-1 unlocks 1-2 and Enter starts the next level', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);

  // Move the player onto the goal instead of playing the whole level. This
  // tests the completion -> save -> next-level path without a long input
  // sequence that would be brittle.
  await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
  });

  await page.waitForFunction(
    () => (window as { __DECODIFY__?: any }).__DECODIFY__.scene.isActive('Result'),
    null,
    { timeout: 8000 },
  );

  const result = await page.evaluate(() => {
    const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
    const scene = game.scene.getScene('Result');
    const save = JSON.parse(localStorage.getItem('decodify.save.v1') ?? 'null');
    return {
      outcome: scene?.result?.outcome ?? null,
      unlocked: save?.unlocked ?? [],
      best: save?.best ?? {},
    };
  });

  expect(result.outcome).toBe('complete');
  expect(result.unlocked).toContain('1-2');
  expect(result.best['1-1']).toBeTruthy();

  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => {
      const game = (window as { __DECODIFY__?: any }).__DECODIFY__;
      const scene = game.scene.getScene('Game');
      return game.scene.isActive('Game') && scene?.levelDef?.id === '1-2';
    },
    null,
    { timeout: 8000 },
  );

  expect(await activeScenes(page)).toContain('Hud');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('U unlocks level 2 for keyboard selection and returning keeps it unlocked', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToTitle(page);

  await page.keyboard.press('KeyZ');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('KeyU');
  await expect
    .poll(() =>
      page.evaluate(() => JSON.parse(localStorage.getItem('decodify.save.v1') ?? '{}').unlocked ?? []),
    )
    .toContain('1-2');
  await page.keyboard.press('KeyD');
  await page.keyboard.press('KeyW');
  await expect.poll(() => activeScenes(page)).toContain('Game');
  const activeLevel = () =>
    page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').levelDef.id);
  expect(await activeLevel()).toBe('1-2');

  await page.keyboard.press('Escape');
  await expect.poll(() => activeScenes(page)).toContain('Pause');
  await page.keyboard.press('KeyQ');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('Digit2');
  await expect.poll(() => activeScenes(page)).toContain('Game');
  expect(await activeLevel()).toBe('1-2');
  expect(errors, errors.join('\n')).toEqual([]);
});

test('zero grace periods preserve jump and S drops through a one-way platform', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('decodify.tuning.v1', JSON.stringify({ coyoteMs: 0, jumpBufferMs: 0 }));
    localStorage.setItem('decodify.save.v1', JSON.stringify({ version: 1, unlocked: ['1-2'], best: {} }));
  });
  await bootToTitle(page);
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('Digit2');
  await expect.poll(() => activeScenes(page)).toContain('Hud');

  await page.waitForFunction(
    () => (window as any).__DECODIFY__.scene.getScene('Game').player.body.blocked.down,
  );
  const playerY = () =>
    page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').player.y);
  await page.keyboard.down('Space');
  await expect.poll(playerY).toBeLessThan(440);
  await page.keyboard.up('Space');

  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    scene.player.body.reset(360, 342);
  });
  await expect.poll(playerY).toBeCloseTo(371);
  await page.keyboard.down('KeyS');
  await expect.poll(playerY).toBeGreaterThan(375);
  await page.keyboard.up('KeyS');
  await expect.poll(playerY).toBeGreaterThan(410);
});

test('the campaign unlocks all four routes in order and U exposes every route', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToLevel(page);
  const result = () => page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Result').result);
  const unlocked = () => page.evaluate(() =>
    JSON.parse(localStorage.getItem('decodify.save.v1') ?? '{}').unlocked ?? [],
  );
  const activeLevel = () => page.evaluate(() => (window as any).__DECODIFY__.scene.getScene('Game').levelDef.id);

  for (const [id, next] of [['1-1', '1-2'], ['1-2', '1-3'], ['1-3', '1-4']]) {
    await expect.poll(activeLevel).toBe(id);
    expect(await unlocked()).not.toContain(next);
    await page.evaluate(() => {
      const scene = (window as any).__DECODIFY__.scene.getScene('Game');
      scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
    });
    await expect.poll(() => activeScenes(page)).toContain('Result');
    expect(await result()).toMatchObject({ levelId: id, outcome: 'complete' });
    expect(await unlocked()).toContain(next);
    await page.keyboard.press('Enter');
    await expect.poll(() => activeScenes(page)).toContain('Game');
  }
  await expect.poll(activeLevel).toBe('1-4');
  await page.evaluate(() => localStorage.clear());
  await bootToTitle(page);
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('KeyU');
  await expect.poll(unlocked).toEqual(['1-1', '1-2', '1-3', '1-4']);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the Echo Glitch appears, hurts a stationary player, and resets on restart', async ({ page }) => {
  const errors = collectErrors(page);
  await bootToTitle(page);
  await page.keyboard.press('Enter');
  await expect.poll(() => activeScenes(page)).toContain('LevelSelect');
  await page.keyboard.press('KeyU');
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('decodify.save.v1') ?? '{}').unlocked?.includes('1-4'));
  await page.keyboard.press('Digit4');
  await expect.poll(() => activeScenes(page)).toContain('Game');

  const echo = () => page.evaluate(() => {
    const game = (window as any).__DECODIFY__;
    const echo = game.scene.getScene('Game').echo;
    const hud = game.scene.getScene('Hud');
    return { visible: echo.visible, remaining: echo.remaining, lives: hud.livesText?.text };
  });
  await expect.poll(echo).toMatchObject({ visible: false, lives: '♥♥♥' });
  await expect.poll(echo, { timeout: 10000 }).toMatchObject({ visible: true, lives: '♥♥♡' });
  await page.keyboard.press('KeyR');
  await expect.poll(echo).toMatchObject({ visible: false, lives: '♥♥♡' });
  expect((await echo()).remaining).toBeGreaterThan(2000);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('the offline Oracle keeps authored dialogue and offers a hint after three deaths in a zone', async ({ page }) => {
  const errors = collectErrors(page);
  const requests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/chat/completions')) requests.push(request.url());
  });
  await bootToLevel(page);
  const oracleStatus = () => page.evaluate(() => {
    const hud = (window as any).__DECODIFY__.scene.getScene('Hud');
    return hud.children.list.find((child: any) => child.text?.startsWith('ORACLE:'))?.text;
  });
  expect(await oracleStatus()).toBe('ORACLE: OFFLINE');
  await page.keyboard.down('ArrowRight');
  await expect.poll(() => page.evaluate(() => {
    const game = (window as any).__DECODIFY__.scene.getScene('Game');
    return game.groups.npcs.getChildren()[0].bubble?.text;
  })).toContain('The network went dark');
  await page.keyboard.up('ArrowRight');

  for (const lives of ['♥♥♡', '♥♡♡', '♡♡♡']) {
    await page.evaluate(() => {
      const scene = (window as any).__DECODIFY__.scene.getScene('Game');
      scene.player.body.reset(700, 520);
    });
    await expect.poll(() => page.evaluate(() => {
      const game = (window as any).__DECODIFY__;
      return game.scene.getScene('Hud').livesText?.text;
    })).toBe(lives);
    if (lives !== '♡♡♡') {
      await page.waitForFunction(() => {
        const scene = (window as any).__DECODIFY__.scene.getScene('Game');
        return !scene.dying && scene.player.x < 200;
      });
    }
  }
  await expect.poll(() => activeScenes(page)).toContain('Result');
  await page.keyboard.press('KeyR');
  await expect.poll(() => activeScenes(page)).toContain('Hud');
  await expect.poll(() => page.evaluate(() =>
    (window as any).__DECODIFY__.scene.getScene('Hud').toast.text,
  )).toContain('Build speed before the gap');
  expect(await oracleStatus()).toBe('ORACLE: OFFLINE');
  expect(requests).toEqual([]);
  expect(errors, errors.join('\n')).toEqual([]);
});

test('Signal Lost frames gameplay and plays synthesized feedback on real interactions', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    const probe = { tones: [] as number[], sawHitstop: false };
    Object.assign(window, { __signalProbe: probe });
    const createOscillator = AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator = function () {
      const oscillator = createOscillator.call(this);
      const parameter = oscillator.frequency;
      const setValue = parameter.setValueAtTime.bind(parameter);
      parameter.setValueAtTime = (frequency, time) => {
        probe.tones.push(frequency);
        return setValue(frequency, time);
      };
      return oscillator;
    };
  });
  await bootToLevel(page);

  const frame = await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    const camera = scene.cameras.main;
    return {
      zoom: camera.zoom,
      y: camera.height / 2 + (scene.player.y - camera.midPoint.y) * camera.zoom,
    };
  });
  expect(frame.zoom).toBeGreaterThan(1);
  expect(frame.y).toBeLessThan(390);

  const tones = () => page.evaluate(() => (window as any).__signalProbe.tones as number[]);
  await expect.poll(tones).toContain(480);
  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    scene.player.body.reset(scene.level.goal.x, scene.level.goal.y - 30);
  });
  await expect.poll(tones).toContain(392);
  await expect.poll(() => activeScenes(page)).toContain('Result');
  await page.keyboard.press('KeyR');
  await expect.poll(() => activeScenes(page)).toContain('Hud');
  await page.waitForFunction(
    () => (window as any).__DECODIFY__.scene.getScene('Game').player.body.blocked.down,
  );

  const beforeJump = (await tones()).length;
  await page.keyboard.down('Space');
  await expect.poll(tones).toContain(220);
  await page.keyboard.up('Space');
  await expect.poll(async () => (await tones()).slice(beforeJump)).toContain(105);

  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    const coin = scene.groups.coins.getChildren()[0];
    scene.player.body.reset(coin.x, coin.y);
  });
  await expect.poll(tones).toContain(740);

  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    const enemy = scene.groups.enemies.getChildren()[0];
    scene.physics.world.once('pause', () => ((window as any).__signalProbe.sawHitstop = true));
    scene.player.body.reset(enemy.x, enemy.body.top - 15);
    scene.player.body.setVelocityY(250);
  });
  await expect.poll(tones).toContain(205);
  expect(await page.evaluate(() => (window as any).__signalProbe.sawHitstop)).toBe(true);
  await expect
    .poll(() =>
      page.evaluate(() => {
        const scene = (window as any).__DECODIFY__.scene.getScene('Game');
        return scene.physics.world.isPaused;
      }),
    )
    .toBe(false);

  await page.evaluate(() => {
    const scene = (window as any).__DECODIFY__.scene.getScene('Game');
    const enemy = scene.groups.enemies.getChildren().find((entity: any) => entity.alive);
    scene.player.body.reset(enemy.x, enemy.y);
  });
  await expect.poll(tones).toContain(360);

  expect(errors, errors.join('\n')).toEqual([]);
});
