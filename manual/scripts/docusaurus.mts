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
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

interface ReloadableSite {
    reloadPlugin(plugin: object): Promise<void> | void;
}
interface StartUtils {
    createReloadableSite(params: object): Promise<ReloadableSite>;
}

// Tests import this file without running Docusaurus
if (process.argv[1] === fileURLToPath(import.meta.url)) {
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
