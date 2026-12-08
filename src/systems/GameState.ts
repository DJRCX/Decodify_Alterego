import { bus } from '@/core/EventBus';

/**
 * Run state that must survive a scene restart: lives, coins, score.
 *
 * Kept as a module singleton on purpose — restarting the GameScene (death,
 * retry) should not wipe the run.
 */
class GameState {
  lives = 3;
  /** Coins collected across the whole run (shown in the HUD). */
  coins = 0;
  score = 0;
  /** Coins collected in the current level (saved as the level best). */
  levelCoins = 0;
  levelScore = 0;
  currentLevelId = '';
  private creditedObjects = new Set<number>();

  startRun(levelId: string): void {
    this.reset();
    this.startLevel(levelId);
  }

  /** Entering a new level keeps lives/score, resets per-level counters. */
  startLevel(levelId: string): void {
    if (this.currentLevelId === levelId) return;
    this.currentLevelId = levelId;
    this.levelCoins = 0;
    this.levelScore = 0;
    this.creditedObjects.clear();
  }

  addCoin(objectId?: number): void {
    if (!this.creditObject(objectId)) return;
    this.coins += 1;
    this.levelCoins += 1;
    this.addScore(10);
    bus.emit('coins:changed', { coins: this.coins });
  }

  addScore(points: number, objectId?: number): void {
    if (!this.creditObject(objectId)) return;
    this.score += points;
    this.levelScore += points;
    bus.emit('score:changed', { score: this.score });
  }

  private creditObject(objectId?: number): boolean {
    if (objectId === undefined) return true;
    if (this.creditedObjects.has(objectId)) return false;
    this.creditedObjects.add(objectId);
    return true;
  }

  /** Returns true when the player still has lives left. */
  loseLife(): boolean {
    this.lives = Math.max(0, this.lives - 1);
    bus.emit('lives:changed', { lives: this.lives });
    return this.lives > 0;
  }

  reset(): void {
    this.lives = 3;
    this.coins = 0;
    this.score = 0;
    this.levelCoins = 0;
    this.levelScore = 0;
    this.currentLevelId = '';
    this.creditedObjects.clear();
  }
}

export const gameState = new GameState();
