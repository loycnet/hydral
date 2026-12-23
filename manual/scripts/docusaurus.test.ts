import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { combineReloads } from './docusaurus.mjs';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test('Bug_2026_12_ManyReloads: a burst of changes reloads each changed plugin once', async () => {
    const reloaded: string[] = [];
    const reload = combineReloads(async (plugin: string) => void reloaded.push(plugin), 300);
    for (let i = 0; i < 600; i++)
        reload(i % 2 ? 'docs' : 'pages');
    await vi.advanceTimersByTimeAsync(299);
    expect(reloaded).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(reloaded).toEqual(['pages', 'docs']);
});

test('waits for the last change in a burst and still reloads later edits', async () => {
    const reloaded: string[] = [];
    const reload = combineReloads((plugin: string) => void reloaded.push(plugin), 300);
    reload('docs');
    await vi.advanceTimersByTimeAsync(200);
    reload('docs');
    await vi.advanceTimersByTimeAsync(299);
    expect(reloaded).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(reloaded).toEqual(['docs']);
    reload('docs');
    await vi.advanceTimersByTimeAsync(300);
    expect(reloaded).toEqual(['docs', 'docs']);
});

test('changes during a reload cause one more reload, after it ends', async () => {
    const events: string[] = [];
    const reload = combineReloads(async (plugin: string) => {
        events.push(`start ${plugin}`);
        await new Promise(resolve => setTimeout(resolve, 1000));
        events.push(`end ${plugin}`);
    }, 300);
    reload('docs');
    reload('pages');
    await vi.advanceTimersByTimeAsync(400);
    reload('docs');
    reload('docs');
    await vi.advanceTimersByTimeAsync(5000);
    expect(events).toEqual(['start docs', 'end docs', 'start pages', 'end pages', 'start docs', 'end docs']);
});
