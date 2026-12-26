import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { LoadQueue, type HomePart } from './loadQueue';

let log: HomePart[];
let queue: LoadQueue;

beforeEach(() => {
    vi.useFakeTimers();
    log = [];
    queue = new LoadQueue(['panel', 'hydra', 'html', '3d']);
});
afterEach(() => {
    vi.useRealTimers();
});

test('parts load one at a time, in order, whatever the order in which they ask', async () => {
    await ask('3d', 'hydra', 'html');
    expect(log).toEqual([]); // the panel has not asked yet
    await ask('panel');
    expect(log).toEqual(['panel']);
    await finish('panel');
    expect(log).toEqual(['panel', 'hydra']);
    await finish('hydra');
    await finish('html');
    expect(log).toEqual(['panel', 'hydra', 'html', '3d']);
    expect(queue.isIdle()).toBe(false);
    await finish('3d');
    expect(queue.isIdle()).toBe(true);
});

test('a part that is out of view does not hold up others, and loads after them once it asks', async () => {
    queue.skip('panel');
    queue.skip('html');
    await ask('hydra', '3d');
    expect(log).toEqual(['hydra']);
    await ask('panel');
    expect(log).toEqual(['hydra']);
    await finish('hydra');
    expect(log).toEqual(['hydra', 'panel']);
    await finish('panel');
    expect(log).toEqual(['hydra', 'panel', '3d']);
});

test('a part that takes too long loses its turn', async () => {
    await ask('panel', 'hydra');
    await vi.advanceTimersByTimeAsync(9_000);
    expect(log).toEqual(['panel']);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(log).toEqual(['panel', 'hydra']);
});

test('a part that is finished while it waits, as when another head shows first in the panel, can load', async () => {
    queue.skip('panel');
    await ask('hydra', 'panel');
    await finish('panel');
    expect(log).toEqual(['hydra', 'panel']);
});

test('a part that has had its turn, such as a scene that starts again, does not wait', async () => {
    await ask('panel');
    await ask('panel');
    await finish('panel');
    await ask('panel');
    expect(log).toEqual(['panel', 'panel', 'panel']);
});

async function ask(...parts: HomePart[]) {
    for (const part of parts)
        void queue.waitForTurn(part).then(() => log.push(part));
    await vi.advanceTimersByTimeAsync(100);
}

async function finish(part: HomePart) {
    queue.finish(part);
    await vi.advanceTimersByTimeAsync(100);
}
