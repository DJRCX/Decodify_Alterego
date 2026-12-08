import { describe, expect, it } from 'vitest';
import { validateLevel } from '@/utils/validateLevel';

function level(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: '1-1',
    world: 1,
    name: 'Test Level',
    playerStart: { x: 1, y: 1 },
    legend: { '#': 'solid', '^': 'spike' },
    map: ['#####', '#...#', '#...#', '#####'],
    objects: [{ type: 'goal', x: 3, y: 2 }],
    ...overrides,
  };
}

describe('validateLevel', () => {
  it('accepts signal objects with tile spans and millisecond timing', () => {
    const result = validateLevel(
      level({
        objects: [
          { type: 'goal', x: 3, y: 2 },
          { type: 'switch.relay', x: 1, y: 2 },
          { type: 'platform.relay', x: 2, y: 2, phase: 'red', width: 2 },
          { type: 'platform.glitch', x: 2, y: 1, period: 2400, offset: -800 },
          { type: 'enemy.echo', x: 1, y: 2 },
        ],
      }),
    );
    expect(result).toEqual({ errors: [], warnings: [] });
  });

  it('rejects invalid signal object fields and duplicate echoes', () => {
    const { errors } = validateLevel(
      level({
        objects: [
          { type: 'goal', x: 3, y: 2 },
          { type: 'platform.relay', x: 2, y: 2, phase: 'green', width: 0 },
          { type: 'platform.glitch', x: 0, y: 1, width: 2, period: 0, offset: 'late' },
          { type: 'enemy.echo', x: 1, y: 2 },
          { type: 'enemy.echo', x: 1, y: 2 },
        ],
      }),
    );
    expect(errors).toHaveLength(6);
    expect(errors.join('\n')).toMatch(/phase must be/);
    expect(errors.join('\n')).toMatch(/period must be/);
    expect(errors.join('\n')).toMatch(/only one Echo Glitch/);
  });

  it('accepts a well-formed level', () => {
    const { errors, warnings } = validateLevel(level(), 'ok.json');
    expect(errors).toEqual([]);
    expect(warnings).toEqual([]);
  });

  it('rejects ragged rows', () => {
    const { errors } = validateLevel(level({ map: ['#####', '#...'] }));
    expect(errors.join('\n')).toContain('all rows must match');
  });

  it('rejects characters missing from the legend', () => {
    const { errors } = validateLevel(level({ map: ['#####', '#..X#', '#####', '#####'] }));
    expect(errors.join('\n')).toContain('"X"');
  });

  it('rejects a spawn inside a solid tile', () => {
    const { errors } = validateLevel(level({ playerStart: { x: 0, y: 0 } }));
    expect(errors.join('\n')).toContain('inside a solid tile');
  });

  it.each([undefined, null])('rejects a missing or invalid playerStart (%s)', (playerStart) => {
    const { errors } = validateLevel(level({ playerStart }));
    expect(errors.join('\n')).toContain('`playerStart` must be an object');
  });

  it('rejects a level with no goal', () => {
    const { errors } = validateLevel(level({ objects: [] }));
    expect(errors.join('\n')).toContain('no `goal`');
  });

  it('rejects an unknown tile kind', () => {
    const { errors } = validateLevel(level({ legend: { '#': 'lava' } }));
    expect(errors.join('\n')).toContain('unknown tile kind');
  });

  it('warns about objects outside the map', () => {
    const { errors, warnings } = validateLevel(
      level({
        objects: [
          { type: 'goal', x: 3, y: 2 },
          { type: 'coin', x: 99, y: 2 },
        ],
      }),
    );
    expect(errors).toEqual([]);
    expect(warnings.join('\n')).toContain('outside the map');
  });

  it('rejects non-object input without throwing', () => {
    const { errors } = validateLevel(null);
    expect(errors.length).toBeGreaterThan(0);
  });

  it('rejects an empty map', () => {
    const { errors } = validateLevel(level({ map: [] }));
    expect(errors.join('\n')).toContain('non-empty');
  });
});
