import Phaser from 'phaser';
import { oracle } from '@/ai/oracle';
import { DEPTH, GAME, SCENES } from '@/config/game';
import { hex, NEON } from '@/config/theme';
import { addDisplayOverlay } from '@/core/background';
import { bus } from '@/core/EventBus';
import { playSfx } from '@/core/sfx';
import { TEX } from '@/core/textures';
import { RELAY_COLOR } from '@/entities/SignalRelay';
import { getLevel } from '@/levels/worlds';
import { gameState } from '@/systems/GameState';
import { TouchControls } from '@/ui/TouchControls';
import { SIGNAL_OBJECT, type GameEvents } from '@/types';

/**
 * Heads-up display, running as a parallel scene above the game.
 *
 * It listens to the event bus rather than reaching into GameScene. That keeps
 * the HUD replaceable: delete this file and the game still runs.
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private toastExpiry?: Phaser.Time.TimerEvent;
  private touch?: TouchControls;
  private unsubscribers: Array<() => void> = [];
  private levelId = '';

  constructor() {
    super(SCENES.HUD);
  }

  create(data: { levelId?: string; retryHint?: string }): void {
    this.levelId = data.levelId ?? gameState.currentLevelId;
    const level = getLevel(this.levelId);
    const hasSignal = level?.objects?.some(
      ({ type }) =>
        type === SIGNAL_OBJECT.relay ||
        type === SIGNAL_OBJECT.bridge ||
        type === SIGNAL_OBJECT.echo,
    );
    addDisplayOverlay(this, DEPTH.hud - 2);

    this.add
      .rectangle(0, 0, GAME.WIDTH, 54, NEON.void, 0.97)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);
    this.add.rectangle(GAME.WIDTH / 2, 54, GAME.WIDTH, 1, NEON.border).setDepth(DEPTH.hud);
    this.add.rectangle(GAME.WIDTH / 2, 54, 184, 2, NEON.cyan).setDepth(DEPTH.hud);
    for (const x of [118, GAME.WIDTH - 164, GAME.WIDTH - 53]) {
      this.add.rectangle(x, 27, 1, 22, NEON.border).setDepth(DEPTH.hud);
    }

    this.add.image(30, 27, TEX.coin).setScrollFactor(0).setDepth(DEPTH.hud);

    this.coinsText = this.add
      .text(48, 27, '', { fontFamily: GAME.MONO, fontSize: '18px', color: hex(NEON.lime) })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(136, 27, '', { fontFamily: GAME.MONO, fontSize: '14px', color: hex(NEON.muted) })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    const oracleStatus = this.add
      .text(GAME.WIDTH - 175, 27, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);
    const showOracle = (online: boolean) =>
      oracleStatus
        .setText(online ? 'ORACLE: ONLINE' : 'ORACLE: OFFLINE')
        .setColor(hex(online ? NEON.lime : NEON.muted));
    showOracle(oracle.online);

    this.add
      .text(GAME.WIDTH / 2, 27, `${this.levelId}  //  ${level?.name ?? ''}`, {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: hex(NEON.white),
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud);

    this.livesText = this.add
      .text(GAME.WIDTH - 65, 27, '', {
        fontFamily: GAME.FONT,
        fontSize: '20px',
        color: hex(NEON.magenta),
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 27, 27, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        color: hex(NEON.cyan),
        padding: { x: 11, y: 8 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    this.toast = this.add
      .text(GAME.WIDTH / 2, hasSignal ? 106 : 72, '', {
        fontFamily: GAME.MONO,
        fontSize: '14px',
        color: hex(NEON.white),
        backgroundColor: '#10182df4',
        padding: { x: 14, y: 8 },
        align: 'center',
        wordWrap: { width: 620 },
      })
      .setOrigin(0.5, 0)
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();

    if (hasSignal) {
      const relay = this.add
        .text(GAME.WIDTH / 2, 63, '', {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          fontStyle: 'bold',
          backgroundColor: hex(NEON.panel),
          padding: { x: 10, y: 5 },
        })
        .setOrigin(0.5, 0)
        .setDepth(DEPTH.hud);
      const echo = this.add
        .text(GAME.WIDTH - 28, 63, '', {
          fontFamily: GAME.MONO,
          fontSize: '13px',
          fontStyle: 'bold',
          color: hex(NEON.magenta),
          backgroundColor: hex(NEON.panel),
          padding: { x: 10, y: 5 },
        })
        .setOrigin(1, 0)
        .setDepth(DEPTH.hud);
      const showSignal = ({ phase, echoSeconds }: GameEvents['signal:changed']) => {
        relay.setVisible(Boolean(phase));
        if (phase)
          relay
            .setText(`RELAY  //  ${phase.toUpperCase()} ${phase === 'blue' ? '+' : '/'}`)
            .setColor(hex(RELAY_COLOR[phase]));
        echo.setVisible(echoSeconds !== undefined);
        if (echoSeconds !== undefined)
          echo.setText(echoSeconds > 0 ? `ECHO IN  ${echoSeconds}s` : 'ECHO ACTIVE');
      };
      showSignal({
        phase: level?.objects?.some(
          ({ type }) => type === SIGNAL_OBJECT.relay || type === SIGNAL_OBJECT.bridge,
        )
          ? 'blue'
          : undefined,
        echoSeconds: level?.objects?.some(({ type }) => type === SIGNAL_OBJECT.echo)
          ? 3
          : undefined,
      });
      this.unsubscribers.push(bus.on('signal:changed', showSignal));
    }

    const intro =
      !data.retryHint && level?.hint
        ? this.time.delayedCall(400, () => this.showToast(level.hint ?? ''))
        : undefined;
    this.unsubscribers.push(
      bus.on('coins:changed', () => this.refreshStats()),
      bus.on('score:changed', () => this.refreshStats()),
      bus.on('lives:changed', () => this.refreshStats()),
      bus.on('oracle:status', ({ online }) => showOracle(online)),
      bus.on('toast', ({ text }) => {
        intro?.remove();
        this.showToast(text);
      }),
    );

    if (data.retryHint) this.showToast(data.retryHint);

    if (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches) {
      this.touch = new TouchControls(this);
    }

    this.events.once('shutdown', () => {
      this.toastExpiry = undefined;
      this.unsubscribers.forEach((off) => off());
      this.unsubscribers = [];
      this.touch?.destroy();
      this.touch = undefined;
    });
  }

  private refreshStats(): void {
    this.coinsText.setText(`${gameState.coins}`);
    this.scoreText.setText(`SCORE ${gameState.score}`);
    const filled = '♥'.repeat(gameState.lives);
    const empty = '♡'.repeat(Math.max(0, 3 - gameState.lives));
    this.livesText.setText(filled + empty);
  }

  private showToast(text: string): void {
    this.toastExpiry?.remove();
    this.tweens.killTweensOf(this.toast);
    this.toast.setText(text).setAlpha(0);
    if (!text) return;

    this.tweens.add({ targets: this.toast, alpha: 1, duration: 180 });
    this.toastExpiry = this.time.delayedCall(4400, () => {
      this.tweens.add({ targets: this.toast, alpha: 0, duration: 400 });
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    playSfx('menu');
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
