// Runs Docusaurus's command line with plugin reloads combined, to prevent this error, which
// Docusaurus 3.10 often printed when many files changed during `docusaurus start` (e.g. when a
// script rewrote docs/api), while its progress bar never advanced:
//
//     [ERROR] Loading of version failed for version current
//     [ERROR] Site plugin reload failure - Plugin docs@default
//     [Error: EMFILE: too many open files, open 'D:\hydral\manual\docs\getting-started.md']
//
// It starts a reload for every changed file, without waiting for the others, and each reload of the
// docs opens all of them (over 600) at once.
//
// It also replaces the watchers of deleted folders: see watchAcrossDeletion.
import { EventEmitter } from 'node:events';
import fs, { type FSWatcher } from 'node:fs';
import { createRequire, syncBuiltinESMExports } from 'node:module';
import { fileURLToPath } from 'node:url';

interface ReloadableSite {
    reloadPlugin(plugin: object): Promise<void> | void;
}
interface StartUtils {
    createReloadableSite(params: object): Promise<ReloadableSite>;
}

// Tests import this file without running Docusaurus
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    // Before anything loads the file watchers, which may keep a reference to `watch`
    if (process.platform === 'win32') {
        fs.watch = watchAcrossDeletion(fs.watch) as typeof fs.watch;
        syncBuiltinESMExports();
    }
    combinePluginReloads();
    // @ts-expect-error: it has no type declarations
    await import('@docusaurus/core/bin/docusaurus.mjs');
}

/** Docusaurus has no option for this, so this patches its CommonJS export before the CLI loads. */
function combinePluginReloads() {
    const utils: StartUtils = createRequire(import.meta.url)('@docusaurus/core/lib/commands/start/utils.js');
    const { createReloadableSite } = utils;
    utils.createReloadableSite = async params => {
        const site = await createReloadableSite(params);
        return { ...site, reloadPlugin: combineReloads(site.reloadPlugin) };
    };
}

/** Combines calls into fewer reloads: once no call has come for `delay` milliseconds, `reload` runs
 *  once for each different item of those calls, and never for two items at a time. `reload` must
 *  handle its own errors. */
export function combineReloads<T>(reload: (item: T) => Promise<void> | void, delay = 300): (item: T) => void {
    const changed = new Set<T>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let isReloading = false;

    return item => {
        changed.add(item);
        startTimer();
    };

    function startTimer() {
        clearTimeout(timer);
        timer = setTimeout(reloadChanged, delay);
    }

    async function reloadChanged() {
        if (isReloading) {
            startTimer();
        } else {
            isReloading = true;
            const items = [...changed];
            changed.clear();
            for (const item of items)
                await reload(item);
            isReloading = false;
        }
    }
}

type Watch = (path: fs.PathLike, ...args: unknown[]) => FSWatcher;

/** Makes a version of `fs.watch` whose watchers work around a bug of Node.js (seen in 24.16) on
 *  Windows: once a watched folder is deleted, its watcher reports `rename \\?\D:\...\docs\api` (the
 *  folder's own path) endlessly, over 100,000 times per second, even if the folder is made again.
 *  After a script or a git command replaced a folder of docs, that kept the dev server so busy that
 *  a build never ended ("emitting after emit"), and so browsers waited forever for main.js and
 *  showed an empty page, without any error. These watchers report the deletion once, and watch the
 *  new folder when there is one. */
export function watchAcrossDeletion(watch: typeof fs.watch): Watch {
    return (path, ...args) => {
        const listener = typeof args.at(-1) === 'function' ? args.pop() as (...args: unknown[]) => void : undefined;
        let watcher: FSWatcher | undefined, retry: NodeJS.Timeout | number | undefined;
        let closed = false;
        let persistent = (args[0] as fs.WatchOptions | undefined)?.persistent !== false;
        const result = Object.assign(new EventEmitter(), {
            close() {
                if (!closed) {
                    closed = true;
                    clearInterval(retry);
                    watcher?.close();
                    watcher = undefined;
                    process.nextTick(() => result.emit('close'));
                }
            },
            ref: () => (setPersistent(true), result),
            unref: () => (setPersistent(false), result),
        }) as FSWatcher;
        if (listener)
            result.on('change', listener);
        start();
        return result;

        function setPersistent(value: boolean) {
            persistent = value;
            const method = value ? 'ref' : 'unref';
            watcher?.[method]();
            if (typeof retry === 'object')
                retry[method]();
        }

        function start() {
            const current = watcher = (watch as Watch)(path, ...args);
            setPersistent(persistent);
            current.on('close', () => {
                if (watcher === current)
                    result.close();
            });
            current.on('error', error => {
                if (watcher === current && !closed)
                    result.emit('error', error);
            });
            current.on('change', (event, name) => {
                if (watcher === current && !closed) {
                    if (event === 'rename' && String(name).startsWith('\\\\?\\')) {
                        watcher = undefined;
                        current.close();
                        retry = setInterval(restartIfPossible, 100);
                        setPersistent(persistent);
                        reportUnknownChange();
                    } else {
                        result.emit('change', event, name);
                    }
                }
            });
        }

        function restartIfPossible() {
            try {
                start();
            } catch {
                return; // There is no new folder yet
            }
            clearInterval(retry);
            // The new folder may have got files before this watched it
            reportUnknownChange();
        }

        /** Makes chokidar and watchpack read the folder again. (If watchpack got the folder's own
         *  path, it would stop watching a folder that was replaced quickly.) */
        function reportUnknownChange() {
            // Rspack's watchpack calls path.isAbsolute(null), which throws ERR_INVALID_ARG_TYPE:
            // 'The "path" argument must be of type string. Received null'
            result.emit('change', 'rename', '');
        }
    };
}
