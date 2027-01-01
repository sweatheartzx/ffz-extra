import { describe, expect, it, vi } from 'vitest';
import { channel, valid, PERIOD } from '../src/core/shared';
import { slotFor } from '../src/core/storage';
import { parseViewerCount, sample } from '../src/core/twitch';
import type { Client, FFZ, State } from '../src/core/types';

describe('Channel navigation', () => {
  it('normalizes channel URLs', () => expect(channel('/Some_Name/')).toBe('some_name'));
  it.each([
    '/',
    '/directory',
    '/videos/12',
    '/abc/about',
    '/settings',
    '/drops',
    '/INVENTORY/',
    '/turbo',
    '/prime',
    '/search',
    '/drops/inventory',
  ])('skips %s', (path) => expect(channel(path)).toBeNull());
});
describe('Counts and storage keys', () => {
  it('keeps zero separate from a missing count', () => {
    expect(valid(0)).toBe(true);
    for (const x of [null, undefined, -1, Infinity, 1.2, '5']) expect(valid(x)).toBe(false);
  });
  it('accepts only exact, correctly grouped viewer counts', () => {
    const english = new Intl.NumberFormat('en-US');
    const russian = new Intl.NumberFormat('ru-RU');
    const german = new Intl.NumberFormat('de-DE');
    expect(parseViewerCount('0', english)).toBe(0);
    expect(parseViewerCount('1500', english)).toBe(1500);
    expect(parseViewerCount('1,500', english)).toBe(1500);
    expect(parseViewerCount('1\u00a0500', russian)).toBe(1500);
    expect(parseViewerCount('1\u202f500', russian)).toBe(1500);
    expect(parseViewerCount('1.500', german)).toBe(1500);
    for (const raw of ['', '1.5', '1,5', '1.5K', '12,,345', '9007199254740992'])
      expect(parseViewerCount(raw, english)).toBeNull();
  });
  it('retains old polling buckets', () => expect(slotFor(PERIOD + 1)).toBe(1));
  it('deduplicates the same event across tabs without merging different timestamps', () => {
    const time = 1797448191.715358;
    expect(slotFor(1, time)).toBe(slotFor(2, time));
    expect(slotFor(1, time)).not.toBe(slotFor(1, time + 0.1));
  });
  it('separates events on whole boundaries from polling keys', () => {
    expect(slotFor(PERIOD, 30)).not.toBe(slotFor(PERIOD));
  });
});

describe('Twitch history query recovery', () => {
  it('uses FFZ metadata during a 400 cooldown and retries on the same channel', async () => {
    vi.useFakeTimers();
    try {
      const ffz = { resolve: () => ({ getStreamMeta: async () => ({ id: 'stream' }) }) } as unknown as FFZ;
      const chat = { channel: { chatters: { count: 25 } } };
      const query = vi.fn<Client['query']>()
        .mockRejectedValueOnce({ networkError: { statusCode: 400 } })
        .mockResolvedValueOnce({ data: chat })
        .mockResolvedValueOnce({ data: chat })
        .mockResolvedValueOnce({
          data: { ...chat, user: { id: '42', stream: { id: 'stream', viewersCount: 120 } } },
        });
      const state = { login: 'channel' } as State;
      const event = { trusted: true, viewers: 100 } as NonNullable<Parameters<typeof sample>[4]>;
      await expect(sample(ffz, { query }, state, true, event))
        .resolves.toMatchObject({ stream: 'channel/stream', chat: 25, viewers: 100 });
      expect(query).toHaveBeenCalledTimes(2);
      await vi.advanceTimersByTimeAsync(30_000);
      await sample(ffz, { query }, state, true, event);
      expect(query).toHaveBeenCalledTimes(3);
      await vi.advanceTimersByTimeAsync(270_000);
      await expect(sample(ffz, { query }, state, true))
        .resolves.toMatchObject({ stream: 'channel/stream', viewers: 120 });
      expect(query).toHaveBeenCalledTimes(4);
      expect(state.retryFullQueryAt).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});

import { bars } from '../src/modules/ambient';
describe('Ambient bar geometry', () => {
  it('uses only unused horizontal and vertical space', () => {
    expect(bars(1280, 720, 1920, 1080)).toBeNull();
    expect(bars(1281, 720, 1920, 1080)).toBeNull();
    expect(bars(0, 0, 1920, 1080)).toBeNull();
    expect(bars(1920, 1080, 0, 0)).toBeNull();
    expect(bars(1440, 720, 1920, 1080)).toEqual({ sides: true, size: 80 });
    expect(bars(1280, 900, 1920, 1080)).toEqual({ sides: false, size: 90 });
    expect(bars(1280, 720, 720, 1280)).toEqual({ sides: true, size: 437.5 });
  });
});

import { blendWeight } from '../src/modules/ambient';
import { timeline } from '../src/modules/timeline';
describe('Time-based lighting', () => {
  it('matches the old blend and changes instantly at zero', () => {
    expect(blendWeight(67, 50)).toBeCloseTo(0.38, 2);
    expect(blendWeight(10, 0)).toBe(1);
    expect(blendWeight(10, 100)).toBeLessThan(blendWeight(10, 50));
  });
  it('converges equally at different refresh rates', () => {
    for (const fps of [10, 30, 60, 144]) {
      const remaining = (1 - blendWeight(1000 / fps, 50)) ** fps;
      expect(remaining).toBeCloseTo(1 - blendWeight(1000, 50), 10);
    }
  });
});
describe('Compressed timeline', () => {
  const data = (...times: number[]) => times.map((t) => ({ t: t * 1000 }));
  it('keeps actual times on both sides and separates sessions with fixed breaks', () => {
    const points = data(0, 30, 160, 190, 7200, 7260);
    const axis = timeline(points, 0, 336);
    expect(points.map(axis.x)).toEqual([0, 75, 93, 168, 186, 336]);
    expect(axis.hit(84).gap?.duration).toBe(130000);
    expect(axis.hit(177).gap?.duration).toBe(7010000);
    for (const p of points) expect(axis.hit(axis.x(p)).point).toBe(p);
  });
  it('does not compress gaps at or below 90 seconds', () => {
    const points = data(0, 30, 120);
    const axis = timeline(points, 10, 210);
    expect(points.map(axis.x)).toEqual([10, 60, 210]);
    expect(axis.breaks).toEqual([]);
  });
  it('handles a single sample, isolated samples and many breaks', () => {
    const one = data(0);
    expect(timeline(one, 10, 210).x(one[0])).toBe(110);
    const points = data(0, 150, 340);
    const axis = timeline(points, 0, 200);
    expect(points.map(axis.x)).toEqual([0, 100, 200]);
    const segments = data(...Array.from({ length: 100 }, (_, i) => i * 160), 16000, 16030);
    const dense = timeline(segments, 0, 300);
    expect(dense.x(segments.at(-2)!)).toBeCloseTo(96);
    expect(dense.x(segments.at(-1)!)).toBeCloseTo(300);
  });
});
