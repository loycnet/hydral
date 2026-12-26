import { EventEmitter } from 'node:events';
import { mkdirSync, mkdtempSync, rmSync, watch, writeFileSync, type FSWatcher } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

import { combineReloads, watchAcrossDeletion } from './docusaurus.mjs';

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

test('Bug_2026_12_DeletedFolder: a watcher survives the deletion of its folder without a flood of events', async () => {
    vi.useRealTimers();
    const root = mkdtempSync(join(tmpdir(), 'hydral-watch-')), folder = join(root, 'docs');
    mkdirSync(folder);
    let events = 0;
    const watcher = watchAcrossDeletion(watch)(folder, () => events++);
    try {
        rmSync(folder, { recursive: true });
        await sleep(300);
        mkdirSync(folder);
        await sleep(300);
        // Without the fix, Windows has sent tens of thousands
        expect(events).toBeLessThan(20);
        const before = events;
        writeFileSync(join(folder, 'page.md'), 'text');
        await vi.waitFor(() => expect(events).toBeGreaterThan(before));
    } finally {
        watcher.close();
        rmSync(root, { recursive: true });
    }
});

test.each(['pending', 'deletion handler', 'rescan handler'])(
    'Bug_2026_12_CloseDeletedWatcher: closing from %s stops retries and ignores queued events',
    async when => {
        const open = vi.fn(() => new TestWatcher());
        const watcher = watchAcrossDeletion(open)('docs');
        const changes = vi.fn(), closes = vi.fn();
        watcher.on('change', changes).on('close', closes);
        if (when === 'deletion handler')
            watcher.once('change', () => watcher.close());
        open.mock.results[0].value.emit('change', 'rename', '\\\\?\\D:\\docs');
        if (when === 'pending')
            watcher.close();
        if (when === 'rescan handler')
            watcher.once('change', () => watcher.close());
        await vi.advanceTimersByTimeAsync(500);
        for (const { value } of open.mock.results)
            value.emit('change', 'rename', '\\\\?\\D:\\docs');
        watcher.close();
        await vi.advanceTimersByTimeAsync(500);
        expect(open).toHaveBeenCalledTimes(when === 'rescan handler' ? 2 : 1);
        expect(changes).toHaveBeenCalledTimes(when === 'rescan handler' ? 2 : 1);
        expect(changes.mock.calls.every(([, name]) => typeof name === 'string')).toBe(true);
        expect(closes).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);
    },
);

test.each([false, true])('Bug_2026_12_WatcherPersistence: replacements preserve persistent=%s', async persistent => {
    const open = vi.fn(() => new TestWatcher());
    const watcher = watchAcrossDeletion(open)('docs', { persistent: !persistent });
    expect(watcher[persistent ? 'ref' : 'unref']()).toBe(watcher);
    open.mock.results[0].value.emit('change', 'rename', '\\\\?\\D:\\docs');
    await vi.advanceTimersByTimeAsync(100);
    const replacement = open.mock.results[1].value;
    expect(replacement[persistent ? 'ref' : 'unref']).toHaveBeenCalled();
    const closes = vi.fn();
    watcher.on('close', closes);
    replacement.close();
    await vi.advanceTimersByTimeAsync(100);
    expect(closes).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
});

test('Bug_2026_12_WatchpackDeletion: watchpack rescans instead of emitting EPERM for a replaced folder', async () => {
    const { createHandleChangeEvent }: {
        createHandleChangeEvent(watcher: FSWatcher, path: string,
            handleChange: (event: string, name: string) => void):
            (event: string, name: string) => void;
    } = createRequire(import.meta.url)('watchpack/lib/watchEventSource.js');
    const open = vi.fn(() => new TestWatcher());
    const watcher = watchAcrossDeletion(open)('D:\\docs');
    const changes = vi.fn(), errors = vi.fn();
    watcher.on('change', createHandleChangeEvent(watcher, 'D:\\docs', changes));
    watcher.on('error', errors);
    open.mock.results[0].value.emit('change', 'rename', '\\\\?\\D:\\docs');
    await vi.advanceTimersByTimeAsync(100);
    expect(changes.mock.calls).toEqual([['rename', ''], ['rename', '']]);
    expect(errors).not.toHaveBeenCalled();
    watcher.close();
});

/** Models native close events arriving after close() returns. */
class TestWatcher extends EventEmitter {
    close = vi.fn(() => { queueMicrotask(() => this.emit('close')); });
    ref = vi.fn(() => this);
    unref = vi.fn(() => this);
}
