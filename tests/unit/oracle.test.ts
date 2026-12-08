import { describe, expect, it, vi } from 'vitest';
import type { askJson } from '@/ai/client';
import { OracleMemory, validDialogue, validHint } from '@/ai/oracle';

const context = { level: 'Relay Tower', theme: 'cave', deaths: 3, score: 50 };

describe('Oracle output', () => {
  it('accepts one to three short dialogue lines and a short single-field hint', () => {
    expect(validDialogue(['The uplink remembers.', 'Keep moving.'])).toBe(true);
    expect(validHint({ hint: 'Follow the blue bridge.' })).toBe(true);
  });

  it.each(
    [[], ['a', 'b', 'c', 'd'], [' '], ['x'.repeat(97)], ['a\nb'], ['a', 1], 'a'].map((value) => ({
      value,
    })),
  )('rejects invalid dialogue %#', ({ value }) => expect(validDialogue(value)).toBe(false));

  it.each([
    null,
    {},
    { hint: '' },
    { hint: 'x'.repeat(133) },
    { hint: 'a\nb' },
    { hint: 'a', more: true },
  ])('rejects invalid hints %#', (value) => expect(validHint(value)).toBe(false));
});

describe('Oracle fallback and cache', () => {
  function mockProvider(payload: unknown) {
    const requests = vi.fn<(prompt: string) => void>();
    const query: typeof askJson = async (prompt, guard) => {
      requests(prompt);
      return guard(payload) ? payload : null;
    };
    return { requests, query };
  }

  it('counts deaths per level and zone and yields an authored hint without contacting a disabled provider', async () => {
    const provider = mockProvider(null);
    const oracle = new OracleMemory(provider.query, () => false);
    expect(oracle.recordDeath('1-3', 17)).toBeUndefined();
    expect(oracle.recordDeath('1-3', 22)).toBeUndefined();
    expect(oracle.recordDeath('1-3', 30)).toBeUndefined();
    expect(oracle.recordDeath('1-4', 17)).toBeUndefined();
    const hint = oracle.recordDeath('1-3', 18)!;
    expect(hint).toMatchObject({
      zone: 2,
      deaths: 3,
      authored: expect.stringContaining('hanging relay'),
    });
    expect(oracle.takeRetryHint('1-3')).toBe(hint);
    expect(oracle.takeRetryHint('1-3')).toBeUndefined();
    expect(oracle.deathsFor('1-3')).toBe(4);
    expect(await oracle.rephrase('1-3', context, hint)).toBeNull();
    expect(await oracle.dialogue(context, 'Keeper')).toBeNull();
    expect(oracle.online).toBe(false);
    expect(provider.requests).not.toHaveBeenCalled();
  });

  it('caches one in-flight or completed request per level and zone, including failures', async () => {
    const provider = mockProvider({ hint: '  Follow the relay.  ' });
    const failure = mockProvider(null);
    const oracle = new OracleMemory(provider.query, () => true);
    const offline = new OracleMemory(failure.query, () => true);
    const hint = { zone: 2, deaths: 3, authored: 'Touch the next switch.' };
    const request = oracle.rephrase('1-3', context, hint);
    expect(oracle.rephrase('1-3', context, hint)).toBe(request);
    expect(await request).toBe('Follow the relay.');
    expect(oracle.online).toBe(true);
    expect(await oracle.rephrase('1-3', context, { ...hint, deaths: 4 })).toBe('Follow the relay.');
    expect(provider.requests).toHaveBeenCalledTimes(1);
    expect(await offline.rephrase('1-3', context, hint)).toBeNull();
    expect(await offline.rephrase('1-3', context, hint)).toBeNull();
    expect(offline.online).toBe(false);
    expect(failure.requests).toHaveBeenCalledTimes(1);
    expect(hint.authored).toBe('Touch the next switch.');
  });

  it('uses valid generated dialogue with level context; invalid responses yield no replacement', async () => {
    const provider = mockProvider(['  Hello, runner.  ']);
    const oracle = new OracleMemory(provider.query, () => true);
    expect(await oracle.dialogue(context, 'Keeper')).toEqual(['Hello, runner.']);
    expect(provider.requests.mock.calls[0][0]).toContain(
      JSON.stringify({ ...context, name: 'Keeper' }),
    );
    expect(oracle.online).toBe(true);
    const invalid = new OracleMemory(mockProvider(['x'.repeat(97)]).query, () => true);
    expect(await invalid.dialogue(context, 'Keeper')).toBeNull();
    expect(invalid.online).toBe(false);
  });
});
