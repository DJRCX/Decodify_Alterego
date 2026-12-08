import type { RelayPhase } from '@/types';

export class RelayCircuit {
  phase: RelayPhase = 'blue';
  private readyAt = 0;

  touch(time: number): boolean {
    if (time < this.readyAt) return false;
    this.readyAt = time + 550;
    this.phase = this.phase === 'blue' ? 'red' : 'blue';
    return true;
  }
}

export class RelayContact {
  private held = false;

  update(touching: boolean, circuit: RelayCircuit, time: number): boolean {
    const entered = touching && !this.held;
    this.held = touching;
    return entered && circuit.touch(time);
  }
}

export function glitchPhase(time: number, period: number, offset: number): 'on' | 'warn' | 'off' {
  const beat = ((((time + offset) % period) + period) % period) / period;
  return beat < 0.58 ? 'on' : beat < 0.74 ? 'warn' : 'off';
}

export const ECHO_DELAY = 3000;

export interface EchoFrame {
  x: number;
  y: number;
  flipX: boolean;
}

export class EchoHistory {
  private samples: (EchoFrame & { time: number })[] = [];
  private elapsed = 0;

  get remaining(): number {
    return Math.max(0, ECHO_DELAY - this.elapsed);
  }

  advance(delta: number, { x, y, flipX }: EchoFrame): EchoFrame | undefined {
    this.elapsed += Math.max(0, delta);
    const sample = { x, y, flipX, time: this.elapsed };
    if (this.samples.length === 0) this.samples.push({ x, y, flipX, time: 0 });
    if (sample.time > this.samples[this.samples.length - 1].time) this.samples.push(sample);
    const target = this.elapsed - ECHO_DELAY;
    if (target < 0) return;
    while (this.samples.length > 2 && this.samples[1].time <= target) this.samples.shift();
    const [from, to] = this.samples;
    if (!to) return from;
    const blend = (target - from.time) / (to.time - from.time);
    return {
      x: from.x + (to.x - from.x) * blend,
      y: from.y + (to.y - from.y) * blend,
      flipX: from.flipX,
    };
  }

  reset(): void {
    this.elapsed = 0;
    this.samples = [];
  }
}
