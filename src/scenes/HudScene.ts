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
 */
export class HudScene extends Phaser.Scene {
  private coinsText!: Phaser.GameObjects.Text;
  private scoreText!: Phaser.GameObjects.Text;
  private livesText!: Phaser.GameObjects.Text;
  private toastGroup!: Phaser.GameObjects.Container;
  private toastBg!: Phaser.GameObjects.Rectangle;
  private toastAccent!: Phaser.GameObjects.Rectangle;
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

    // Translucent glass top HUD bar with glowing cyan center accent
    this.add
      .rectangle(0, 0, GAME.WIDTH, 50, NEON.void, 0.84)
      .setOrigin(0)
      .setScrollFactor(0)
      .setDepth(DEPTH.hud - 1);
    this.add.rectangle(GAME.WIDTH / 2, 50, GAME.WIDTH, 1, NEON.border, 0.7).setDepth(DEPTH.hud);
    this.add.rectangle(GAME.WIDTH / 2, 50, 220, 2, NEON.cyan, 0.95).setDepth(DEPTH.hud);

    // Left shard + score pill
    this.add
      .rectangle(128, 25, 226, 30, NEON.panel, 0.85)
      .setStrokeStyle(1, NEON.border, 0.65)
      .setDepth(DEPTH.hud - 1);
    this.add.image(34, 25, TEX.coin).setScale(0.92).setScrollFactor(0).setDepth(DEPTH.hud);
    this.coinsText = this.add
      .text(52, 25, '', {
        fontFamily: GAME.MONO,
        fontSize: '16px',
        fontStyle: 'bold',
        color: hex(NEON.lime),
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    this.add.rectangle(104, 25, 1, 16, NEON.border, 0.65).setDepth(DEPTH.hud);

    this.scoreText = this.add
      .text(118, 25, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: hex(NEON.white),
      })
      .setOrigin(0, 0.5)
      .setDepth(DEPTH.hud);

    // Center level title
    this.add
      .text(GAME.WIDTH / 2, 25, `${this.levelId}  //  ${level?.name ?? ''}`, {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        fontStyle: 'bold',
        color: hex(NEON.white),
      })
      .setOrigin(0.5)
      .setLetterSpacing(1)
      .setDepth(DEPTH.hud);

    // Oracle online/offline status pill
    const oracleDot = this.add.circle(GAME.WIDTH - 294, 25, 3.5, NEON.muted).setDepth(DEPTH.hud);
    const oracleStatus = this.add
      .text(GAME.WIDTH - 178, 25, '', {
        fontFamily: GAME.MONO,
        fontSize: '11px',
        fontStyle: 'bold',
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);
    const showOracle = (online: boolean) => {
      oracleDot.setFillStyle(online ? NEON.lime : NEON.muted);
      oracleStatus
        .setText(online ? 'ORACLE: ONLINE' : 'ORACLE: OFFLINE')
        .setColor(hex(online ? NEON.lime : NEON.muted));
    };
    showOracle(oracle.online);

    // Right lives + pause pill
    this.add
      .rectangle(GAME.WIDTH - 90, 25, 152, 30, NEON.panel, 0.85)
      .setStrokeStyle(1, NEON.border, 0.65)
      .setDepth(DEPTH.hud - 1);

    this.livesText = this.add
      .text(GAME.WIDTH - 64, 25, '', {
        fontFamily: GAME.FONT,
        fontSize: '19px',
        color: hex(NEON.magenta),
      })
      .setOrigin(1, 0.5)
      .setDepth(DEPTH.hud);

    this.add.rectangle(GAME.WIDTH - 52, 25, 1, 16, NEON.border, 0.65).setDepth(DEPTH.hud);

    this.add
      .text(GAME.WIDTH - 32, 25, '❚❚', {
        fontFamily: GAME.MONO,
        fontSize: '15px',
        color: hex(NEON.cyan),
        padding: { x: 8, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(DEPTH.hud)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pauseGame());

    // Sleek compact glass toast bar with glowing left cyan accent stripe
    const toastY = hasSignal ? 102 : 66;
    this.toastBg = this.add
      .rectangle(0, 0, 580, 44, NEON.panel, 0.92)
      .setStrokeStyle(1, NEON.border, 0.8);
    this.toastAccent = this.add.rectangle(-288, 0, 4, 44, NEON.cyan, 1);
    this.toast = this.add
      .text(0, 0, '', {
        fontFamily: GAME.MONO,
        fontSize: '13px',
        color: hex(NEON.white),
        align: 'center',
        wordWrap: { width: 540 },
      })
      .setOrigin(0.5);
    this.toastGroup = this.add
      .container(GAME.WIDTH / 2, toastY, [this.toastBg, this.toastAccent, this.toast])
      .setDepth(DEPTH.hud)
      .setAlpha(0);

    this.refreshStats();

    if (hasSignal) {
      const relayBg = this.add
        .rectangle(GAME.WIDTH / 2, 70, 174, 24, NEON.panel, 0.9)
        .setStrokeStyle(1, NEON.cyan, 0.75)
        .setDepth(DEPTH.hud);
      const relay = this.add
        .text(GAME.WIDTH / 2, 70, '', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.hud);

      const echoBg = this.add
        .rectangle(GAME.WIDTH - 92, 70, 138, 24, 0x26102c, 0.92)
        .setStrokeStyle(1, NEON.crimson, 0.85)
        .setDepth(DEPTH.hud);
      const echo = this.add
        .text(GAME.WIDTH - 92, 70, '', {
          fontFamily: GAME.MONO,
          fontSize: '12px',
          fontStyle: 'bold',
          color: hex(NEON.magenta),
        })
        .setOrigin(0.5)
        .setDepth(DEPTH.hud);

      const showSignal = ({ phase, echoSeconds }: GameEvents['signal:changed']) => {
        relayBg.setVisible(Boolean(phase));
        relay.setVisible(Boolean(phase));
        if (phase) {
          relayBg.setStrokeStyle(1, RELAY_COLOR[phase], 0.85);
          relay
            .setText(`RELAY  //  ${phase.toUpperCase()} ${phase === 'blue' ? '+' : '/'}`)
            .setColor(hex(RELAY_COLOR[phase]));
        }
        const showEcho = echoSeconds !== undefined;
        echoBg.setVisible(showEcho);
        echo.setVisible(showEcho);
        if (showEcho) {
          echo.setText(echoSeconds > 0 ? `ECHO IN  ${echoSeconds}s` : 'ECHO ACTIVE');
        }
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
    this.tweens.killTweensOf(this.toastGroup);
    this.toast.setText(text);
    this.toastGroup.setAlpha(0);
    if (!text) return;

    const w = Math.min(620, Math.max(240, this.toast.width + 40));
    const h = Math.max(36, this.toast.height + 18);
    this.toastBg.setSize(w, h);
    this.toastAccent.setPosition(-w / 2 + 2, 0).setSize(4, h);

    this.tweens.add({ targets: this.toastGroup, alpha: 1, duration: 180 });
    this.toastExpiry = this.time.delayedCall(4400, () => {
      this.tweens.add({ targets: this.toastGroup, alpha: 0, duration: 400 });
    });
  }

  private pauseGame(): void {
    if (this.scene.isPaused(SCENES.GAME)) return;
    playSfx('menu');
    this.scene.pause(SCENES.GAME);
    this.scene.launch(SCENES.PAUSE, { levelId: this.levelId });
  }
}
