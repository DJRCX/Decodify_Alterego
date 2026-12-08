import { describe, expect, it } from 'vitest';
import { EchoHistory, glitchPhase, RelayCircuit, RelayContact } from '@/systems/signal';

describe('Signal Relay', () => {
  it('toggles the whole circuit on new contact and guards against held contact and rapid retriggers', () => {
    const circuit = new RelayCircuit();
    const first = new RelayContact();
    const second = new RelayContact();
    expect(circuit.phase).toBe('blue');
    expect(first.update(true, circuit, 100)).toBe(true);
    expect(circuit.phase).toBe('red');
    expect(second.update(true, circuit, 200)).toBe(false);
    expect(first.update(true, circuit, 800)).toBe(false);
    expect(second.update(true, circuit, 801)).toBe(false);
    second.update(false, circuit, 802);
    expect(second.update(true, circuit, 803)).toBe(true);
    expect(circuit.phase).toBe('blue');
  });
});

describe('Glitch Block beat', () => {
  it('cycles solid, warning, off and solid, including positive and negative offsets', () => {
    expect(glitchPhase(0, 2000, 0)).toBe('on');
    expect(glitchPhase(1160, 2000, 0)).toBe('warn');
    expect(glitchPhase(1480, 2000, 0)).toBe('off');
    expect(glitchPhase(2000, 2000, 0)).toBe('on');
    expect(glitchPhase(0, 2000, 1200)).toBe('warn');
    expect(glitchPhase(0, 2000, -200)).toBe('off');
  });
});

describe('Echo history', () => {
  it('waits three seconds and interpolates recorded positions instead of tracking the current player', () => {
    const history = new EchoHistory();
    expect(history.advance(0, { x: 0, y: 0, flipX: false })).toBeUndefined();
    expect(history.advance(1000, { x: 100, y: 200, flipX: true })).toBeUndefined();
    expect(history.remaining).toBe(2000);
    expect(history.advance(2000, { x: 300, y: 300, flipX: true })).toEqual({
      x: 0,
      y: 0,
      flipX: false,
    });
    expect(history.advance(500, { x: 900, y: 100, flipX: false })).toEqual({
      x: 50,
      y: 100,
      flipX: false,
    });
    expect(history.advance(2500, { x: 999, y: 500, flipX: false })).toEqual({
      x: 300,
      y: 300,
      flipX: true,
    });
  });

  it('discards the old trail and restarts the countdown when reset', () => {
    const history = new EchoHistory();
    history.advance(3000, { x: 3, y: 3, flipX: true });
    history.reset();
    expect(history.remaining).toBe(3000);
    expect(history.advance(1, { x: 50, y: 51, flipX: false })).toBeUndefined();
    expect(history.advance(2999, { x: 56, y: 57, flipX: true })).toEqual({
      x: 50,
      y: 51,
      flipX: false,
    });
  });

  it('records positions exposed as getters rather than own properties', () => {
    class Pose {
      get x() { return 51; }
      get y() { return 70; }
      get flipX() { return true; }
    }
    const history = new EchoHistory();
    history.advance(1, new Pose());
    expect(history.advance(2999, { x: 500, y: 700, flipX: false })).toEqual({
      x: 51, y: 70, flipX: true,
    });
  });
});
