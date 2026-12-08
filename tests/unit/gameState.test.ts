import { beforeEach, describe, expect, it } from 'vitest';
import { gameState } from '@/systems/GameState';

describe('gameState scoring', () => {
  beforeEach(() => gameState.startRun('1-1'));

  it('preserves points on a level restart without crediting the same objects twice', () => {
    gameState.addCoin(0);
    gameState.addScore(100, 1);
    gameState.startLevel('1-1');
    gameState.addCoin(0);
    gameState.addScore(100, 1);
    gameState.addCoin(2);

    expect(gameState.coins).toBe(2);
    expect(gameState.score).toBe(120);
    expect(gameState.levelCoins).toBe(2);
    expect(gameState.levelScore).toBe(120);
  });

  it('tracks score separately across levels and clears credits for a new run', () => {
    gameState.addCoin(0);
    gameState.startLevel('1-2');
    gameState.addCoin(0);

    expect(gameState.score).toBe(20);
    expect(gameState.levelCoins).toBe(1);
    expect(gameState.levelScore).toBe(10);

    gameState.startRun('1-2');
    gameState.addCoin(0);
    expect(gameState.score).toBe(10);
  });
});
