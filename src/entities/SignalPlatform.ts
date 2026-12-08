import Phaser from 'phaser';
import { DEPTH } from '@/config/game';
import { NEON } from '@/config/theme';
import { TEX } from '@/core/textures';
import { RELAY_COLOR, touches } from '@/entities/SignalRelay';
import { glitchPhase } from '@/systems/signal';
import type { RelayPhase } from '@/types';

export class SignalPlatform extends Phaser.GameObjects.TileSprite {
  declare body: Phaser.Physics.Arcade.StaticBody;

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    texture: string,
  ) {
    super(scene, x, y, width, height, texture);
    scene.add.existing(this);
    scene.physics.add.existing(this, true);
    this.setDepth(DEPTH.platforms);
    this.body.enable = false;
  }

  protected show(
    solid: boolean,
    alpha: number,
    color: number,
    player: Phaser.Physics.Arcade.Body,
  ): void {
    this.body.enable =
      solid &&
      (this.body.enable || !touches(player, this.x, this.y, this.width / 2, this.height / 2));
    this.setAlpha(this.body.enable ? alpha : Math.min(alpha, 0.25)).setTint(color);
  }
}

export class RelayBridge extends SignalPlatform {
  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    readonly phase: RelayPhase,
  ) {
    super(scene, x, y, width, height, phase === 'blue' ? TEX.relayBlue : TEX.relayRed);
  }

  step(phase: RelayPhase, flash: boolean, player: Phaser.Physics.Arcade.Body): void {
    this.show(
      this.phase === phase,
      1,
      flash && this.phase === phase ? NEON.white : RELAY_COLOR[this.phase],
      player,
    );
  }
}

export class GlitchBlock extends SignalPlatform {
  private previous: ReturnType<typeof glitchPhase> = 'off';

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    width: number,
    height: number,
    private period: number,
    private offset: number,
  ) {
    super(scene, x, y, width, height, TEX.glitchBlock);
  }

  step(time: number, player: Phaser.Physics.Arcade.Body, reducedMotion: boolean): boolean {
    const phase = glitchPhase(time, this.period, this.offset);
    const warning = phase === 'warn';
    const alpha = warning && !reducedMotion && Math.floor(time / 100) % 2 === 0 ? 0.52 : 1;
    this.show(phase !== 'off', alpha, warning ? NEON.lime : NEON.magenta, player);
    const startedWarning = warning && this.previous !== 'warn';
    this.previous = phase;
    return startedWarning;
  }
}
