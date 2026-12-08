import Phaser from 'phaser';
import { oracle, type RetryHint } from '@/ai/oracle';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { TUNING } from '@/config/physics';
import { NEON, resolveTheme } from '@/config/theme';
import { createBackground, prefersReducedMotion } from '@/core/background';
import { bus } from '@/core/EventBus';
import { playSfx } from '@/core/sfx';
import { TEX } from '@/core/textures';
import { createPlayer } from '@/content/player';
import type { Coin } from '@/entities/Coin';
import type { EchoGlitch } from '@/entities/EchoGlitch';
import type { Enemy } from '@/entities/Enemy';
import type { MovingPlatform } from '@/entities/MovingPlatform';
import type { Npc } from '@/entities/Npc';
import type { Player } from '@/entities/Player';
import { RELAY_COLOR, type SignalRelay } from '@/entities/SignalRelay';
import type { GlitchBlock, RelayBridge } from '@/entities/SignalPlatform';
import type { Spring } from '@/entities/Spring';
import { getLevel, nextLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { input } from '@/systems/InputManager';
import { LevelManager } from '@/systems/LevelManager';
import { save } from '@/systems/SaveManager';
import { RelayCircuit } from '@/systems/signal';
import { TuningPanel } from '@/ui/TuningPanel';
import type { LevelDef, RunResult } from '@/types';

export interface WorldGroups {
  coins: Phaser.Physics.Arcade.Group;
  enemies: Phaser.Physics.Arcade.Group;
  npcs: Phaser.Physics.Arcade.StaticGroup;
  springs: Phaser.Physics.Arcade.StaticGroup;
  hazards: Phaser.Physics.Arcade.StaticGroup;
  platforms: Phaser.Physics.Arcade.Group;
}

interface GameSceneData {
  levelId?: string;
}

/**
 * The level scene: builds the world, owns the player, and resolves every
 * interaction (collect, stomp, hurt, bounce, finish).
 *
 * Deliberately flat — you can read it top to bottom. Systems live in
 * `src/systems` so this file stays about *rules*, not plumbing.
 */
export class GameScene extends Phaser.Scene {
  groups!: WorldGroups;
  level!: LevelManager;
  player!: Player;
  levelDef!: LevelDef;
  relays: SignalRelay[] = [];
  relayBridges: RelayBridge[] = [];
  glitchBlocks: GlitchBlock[] = [];
  echo?: EchoGlitch;

  private circuit = new RelayCircuit();
  private signalTime = 0;
  private flashUntil = 0;
  private nextGlitchSfx = 0;
  private signalStatus = '';
  private finished = false;
  private dying = false;
  private hitstop = false;
  private fallSpeed = 0;
  private reduceMotion = false;
  private tuning?: TuningPanel;
  private oracleScene?: { spoken: Set<Npc>; hint?: RetryHint };
  /** Last-seen platform positions, so we can compute their per-frame motion. */
  private platformPrev = new Map<MovingPlatform, { x: number; y: number }>();

  constructor() {
    super(SCENES.GAME);
  }

  create(data: GameSceneData): void {
    const levelId = data.levelId ?? gameState.currentLevelId;
    const def = getLevel(levelId);
    if (!def) {
      this.scene.start(SCENES.LEVEL_SELECT);
      return;
    }

    this.levelDef = def;
    this.finished = false;
    this.dying = false;
    this.hitstop = false;
    this.fallSpeed = 0;
    this.reduceMotion = prefersReducedMotion();
    this.platformPrev.clear();
    this.circuit = new RelayCircuit();
    this.relays = [];
    this.relayBridges = [];
    this.glitchBlocks = [];
    this.echo = undefined;
    this.signalTime = 0;
    this.flashUntil = 0;
    this.nextGlitchSfx = 0;
    this.signalStatus = '';
    gameState.startLevel(def.id);
    const retryHint = oracle.takeRetryHint(def.id);
    this.oracleScene = { spoken: new Set(), hint: retryHint };
    input.clearTransient();

    this.physics.world.gravity.y = TUNING.gravity;

    this.groups = {
      coins: this.physics.add.group({ allowGravity: false }),
      enemies: this.physics.add.group(),
      npcs: this.physics.add.staticGroup(),
      springs: this.physics.add.staticGroup(),
      hazards: this.physics.add.staticGroup(),
      platforms: this.physics.add.group({ allowGravity: false }),
    };

    this.level = new LevelManager(this, def);
    createBackground(this, resolveTheme(def.theme), this.level.widthPx, this.level.heightPx);
    this.level.build();

    const spawn = this.level.tileToWorld(def.playerStart.x, def.playerStart.y);
    this.player = createPlayer(this, spawn.x, spawn.y);

    this.setupCamera();
    this.setupCollisions();

    // HUD is a parallel scene so it never scrolls or fades with the camera.
    this.scene.launch(SCENES.HUD, { levelId: def.id, retryHint: retryHint?.authored });
    this.scene.bringToTop(SCENES.HUD);
    if (retryHint) this.time.delayedCall(0, () => this.rephraseHint(retryHint));

    bus.emit('level:started', {
      levelId: def.id,
      name: def.name,
      hint: def.hint,
      lives: gameState.lives,
      coins: gameState.coins,
      score: gameState.score,
    });

    this.bindKeys();

    this.events.once('shutdown', () => {
      this.oracleScene = undefined;
      this.scene.stop(SCENES.HUD);
      this.tuning?.destroy();
      this.tuning = undefined;
    });
  }

  override update(time: number, delta: number): void {
    if (!this.level || !this.player) return;

    // Live-tunable gravity.
    this.physics.world.gravity.y = TUNING.gravity;

    if (this.finished || this.dying || this.hitstop) return;

    const body = this.player.body;
    if (body.blocked.down && this.fallSpeed > 150) {
      playSfx('land');
      this.burst(this.player.x, body.bottom - 2, NEON.cyan, 5);
    }

    this.player.update(time, delta);
    this.carryRiders();
    this.fallSpeed = body.blocked.down ? 0 : body.velocity.y;

    if (this.player.y > this.level.heightPx + 120) this.killPlayer();
    else this.updateSignal(delta);
  }

  /* ------------------------------------------------------------- setup */

  private setupCamera(): void {
    const cam = this.cameras.main;
    cam.setZoom(1.38);
    cam.setBounds(0, -72, this.level.widthPx, Math.max(this.level.heightPx, GAME.HEIGHT) + 172);
    cam.startFollow(this.player, true, 0.14, 0.14, 0, 40);
    cam.setDeadzone(106, 40);
    cam.fadeIn(220, 0, 0, 0);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.player, this.level.solids);
    this.physics.add.collider(this.player, this.level.oneways, undefined, (_player, platform) =>
      this.player.collidesWithOneWay(
        (platform as Phaser.GameObjects.GameObject).body as Phaser.Physics.Arcade.StaticBody,
      ),
    );
    this.physics.add.collider(this.player, this.groups.platforms);
    this.physics.add.collider(this.player, [...this.relayBridges, ...this.glitchBlocks]);

    this.physics.add.collider(this.groups.enemies, this.level.solids);
    this.physics.add.collider(this.groups.enemies, this.level.oneways);
    this.physics.add.collider(this.groups.enemies, this.groups.platforms);
    this.physics.add.collider(this.groups.enemies, this.groups.enemies);

    this.physics.add.overlap(this.player, this.groups.coins, (_p, object) => {
      this.handleCoin(object as Coin);
    });

    this.physics.add.overlap(this.player, this.groups.enemies, (_p, object) => {
      this.handleEnemy(object as Enemy);
    });

    this.physics.add.overlap(this.player, this.groups.hazards, () => {
      this.killPlayer();
    });

    this.physics.add.overlap(this.player, this.groups.springs, (_p, object) => {
      this.handleSpring(object as Spring);
    });

    this.physics.add.overlap(this.player, this.groups.npcs, (_p, object) => {
      this.talkToNpc(object as Npc);
    });

    if (this.level.goal) {
      this.physics.add.overlap(this.player, this.level.goal, () => {
        this.completeLevel();
      });
    }
  }

  private bindKeys(): void {
    this.input.keyboard?.on('keydown-ESC', () => this.pauseGame());
    this.input.keyboard?.on('keydown-P', () => this.pauseGame());
    this.input.keyboard?.on('keydown-R', () => {
      if (!this.finished) {
        playSfx('menu');
        this.scene.restart({ levelId: this.levelDef.id });
      }
    });
    this.input.keyboard?.on('keydown-BACKTICK', () => {
      if (!this.tuning) this.tuning = new TuningPanel(this.scene.get(SCENES.HUD), this.input.keyboard);
      this.tuning.toggle();
    });
  }

  /* ------------------------------------------------------- interaction */

  private oracleContext() {
    return {
      level: this.levelDef.name,
      theme: this.levelDef.theme ?? 'meadow',
      deaths: oracle.deathsFor(this.levelDef.id),
      score: gameState.score,
    };
  }

  private talkToNpc(npc: Npc): void {
    npc.talk(this.time.now);
    const scene = this.oracleScene;
    if (!scene || scene.spoken.has(npc)) return;
    scene.spoken.add(npc);
    void oracle.dialogue(this.oracleContext(), npc.npcName).then((lines) => {
      if (this.oracleScene !== scene || this.finished || !npc.active) return;
      bus.emit('oracle:status', { online: oracle.online });
      if (lines) npc.setLines(lines);
    });
  }

  private recordDeath(): void {
    const hint = oracle.recordDeath(this.levelDef.id, this.player.x / this.level.tileSize);
    if (!hint || !this.oracleScene) return;
    this.oracleScene.hint = hint;
    bus.emit('toast', { text: hint.authored });
    this.rephraseHint(hint);
  }

  private rephraseHint(hint: RetryHint): void {
    const scene = this.oracleScene;
    void oracle.rephrase(this.levelDef.id, this.oracleContext(), hint).then((text) => {
      if (!scene || this.oracleScene !== scene || this.finished) return;
      bus.emit('oracle:status', { online: oracle.online });
      if (text && scene.hint === hint) bus.emit('toast', { text });
    });
  }

  private updateSignal(delta: number): void {
    this.signalTime += delta;
    const time = this.signalTime;
    const body = this.player.body;
    for (const relay of this.relays) {
      if (!relay.step(body, this.circuit, time)) continue;
      this.flashUntil = time + 140;
      playSfx('relay');
      this.burst(relay.x, relay.y, RELAY_COLOR[this.circuit.phase], 11);
    }
    const flash = time < this.flashUntil;
    for (const relay of this.relays) relay.showPhase(this.circuit.phase, flash);
    for (const bridge of this.relayBridges) bridge.step(this.circuit.phase, flash, body);
    for (const block of this.glitchBlocks) {
      if (
        block.step(time, body, this.reduceMotion) &&
        time >= this.nextGlitchSfx &&
        Math.abs(block.x - this.player.x) < block.width / 2 + 180 &&
        Math.abs(block.y - this.player.y) < 145
      ) {
        playSfx('glitch');
        this.nextGlitchSfx = time + 220;
      }
    }
    if (this.echo?.step(delta, this.player)) this.hurtPlayer(this.echo.x);
    const phase = this.relays.length || this.relayBridges.length ? this.circuit.phase : undefined;
    const echoSeconds = this.echo ? Math.ceil(this.echo.remaining / 1000) : undefined;
    const status = `${phase}:${echoSeconds}`;
    if (status !== this.signalStatus) {
      this.signalStatus = status;
      if (phase || echoSeconds !== undefined) bus.emit('signal:changed', { phase, echoSeconds });
    }
  }

  private handleCoin(coin: Coin): void {
    if (!coin.collect()) return;
    gameState.addCoin(this.level.objectId(coin));
    playSfx('coin');
    this.burst(coin.x, coin.y, NEON.lime, 9);
  }

  private handleEnemy(enemy: Enemy): void {
    if (!enemy.alive || this.hitstop) return;

    const player = this.player;
    const stomping = player.body.velocity.y > 40 && player.body.bottom <= enemy.body.top + 18;

    if (stomping) {
      enemy.kill();
      player.bounce();
      gameState.addScore(enemy.points, this.level.objectId(enemy));
      playSfx('stomp');
      this.burst(enemy.x, enemy.y, NEON.magenta, 13);
      this.freezeImpact();
      if (!this.reduceMotion) this.cameras.main.shake(80, 0.0035);
      return;
    }

    this.hurtPlayer(enemy.x);
  }

  private hurtPlayer(x: number): void {
    const player = this.player;
    if (this.dying || this.finished || !player.hurt(x, this.time.now)) return;
    playSfx('hurt');
    this.burst(player.x, player.y, NEON.magenta, 8);
    if (!this.reduceMotion) this.cameras.main.shake(130, 0.006);
    this.recordDeath();
    if (!gameState.loseLife()) {
      this.echo?.reset();
      this.gameOver();
    }
  }

  private handleSpring(spring: Spring): void {
    const player = this.player;
    // Only launch when not already travelling upward: avoids re-triggering.
    if (player.body.velocity.y < -50 || !spring.canTrigger()) return;
    spring.trigger();
    player.springBounce();
    playSfx('jump');
    this.burst(spring.x, spring.y - 8, NEON.lime, 6);
  }

  /* ------------------------------------------------------------- state */

  private killPlayer(): void {
    if (this.dying || this.finished) return;
    this.dying = true;

    this.echo?.reset();
    this.player.kill();
    this.recordDeath();
    const alive = gameState.loseLife();
    playSfx('hurt');
    if (!this.reduceMotion) this.cameras.main.shake(140, 0.009);

    this.time.delayedCall(780, () => {
      if (alive) this.scene.restart({ levelId: this.levelDef.id });
      else this.gameOver();
    });
  }

  private gameOver(): void {
    if (this.finished) return;
    this.dying = true;
    this.time.delayedCall(120, () => this.finishRun('gameover'));
  }

  private completeLevel(): void {
    if (this.finished || this.dying) return;
    this.finished = true;

    this.player.body.setVelocity(0, 0);
    this.player.body.enable = false;

    save.recordBest(this.levelDef.id, {
      coins: gameState.levelCoins,
      score: gameState.levelScore,
    });

    const next = nextLevel(this.levelDef.id);
    if (next) save.unlock(next.id);

    bus.emit('level:complete', {
      levelId: this.levelDef.id,
      coins: gameState.levelCoins,
      score: gameState.levelScore,
      lives: gameState.lives,
    });

    playSfx('goal');
    this.burst(this.player.x, this.player.y - 24, NEON.cyan, 18);

    this.time.delayedCall(550, () => this.finishRun('complete'));
  }

  private finishRun(outcome: RunResult['outcome']): void {
    if (this.finished && outcome === 'gameover') return;
    this.finished = true;

    const result: RunResult = {
      outcome,
      levelId: this.levelDef.id,
      coins: gameState.coins,
      score: gameState.score,
      lives: outcome === 'gameover' ? 0 : gameState.lives,
    };

    this.scene.stop(SCENES.HUD);
    this.scene.start(SCENES.RESULT, result);
  }

  private pauseGame(): void {
    if (this.finished || this.dying) return;
    playSfx('menu');
    this.scene.pause();
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelDef.id });
  }

  /* -------------------------------------------------------- platform ride */

  /**
   * Carry whoever stands on a moving platform by its per-frame motion.
   *
   * We cannot use `platform.body.deltaX()` here: Arcade resets its delta after
   * the physics step, so by the time the scene's `update` runs it is always 0.
   * Instead we remember where each platform was last frame and move the rider
   * by the difference.
   */
  private carryRiders(): void {
    const body = this.player.body;
    const seen = new Set<MovingPlatform>();

    for (const child of this.groups.platforms.getChildren()) {
      const platform = child as MovingPlatform;
      const platformBody = platform.body;
      if (!platformBody || !platformBody.enable) continue;

      seen.add(platform);
      const prev = this.platformPrev.get(platform);
      const dx = prev ? platform.x - prev.x : 0;
      const dy = prev ? platform.y - prev.y : 0;
      this.platformPrev.set(platform, { x: platform.x, y: platform.y });
      if (dx === 0 && dy === 0) continue;

      if (!body.blocked.down) continue;
      if (Math.abs(body.bottom - platformBody.top) > 8) continue;
      if (body.right <= platformBody.left || body.left >= platformBody.right) continue;

      this.player.x += dx;
      this.player.y += dy;
    }

    for (const platform of this.platformPrev.keys()) {
      if (!seen.has(platform)) this.platformPrev.delete(platform);
    }
  }

  /* ------------------------------------------------------------ effects */

  private freezeImpact(): void {
    this.hitstop = true;
    this.physics.world.pause();
    this.time.delayedCall(65, () => {
      this.physics.world.resume();
      this.hitstop = false;
    });
  }

  private burst(x: number, y: number, tint: number, quantity: number): void {
    const emitter = this.add.particles(x, y, TEX.particle, {
      speed: { min: 60, max: 190 },
      angle: { min: 200, max: 340 },
      lifespan: 420,
      gravityY: 520,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 1, end: 0 },
      tint,
      emitting: false,
    });
    emitter.setDepth(DEPTH.effects);
    emitter.explode(quantity);
    this.time.delayedCall(700, () => emitter.destroy());
  }
}
