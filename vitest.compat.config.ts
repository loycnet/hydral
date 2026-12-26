import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

import { workspaceSourceAliases } from './scripts/workspaceSourceAliases.js';

// Used by scripts/test-compat.mts, which installs a version of React (or Preact) in .compat/<COMPAT>.
const folder = resolve('.compat', process.env.COMPAT!);
const installed = Object.keys(JSON.parse(readFileSync(`${folder}/package.json`, 'utf8')).dependencies);
const isPreact = installed.includes('preact');

export default defineConfig({
    plugins: [preferInstalledPackages()],
    resolve: {
        alias: [
            ...workspaceSourceAliases,
            ...isPreact ? [
                { find: /^@testing-library\/react$/, replacement: resolve('test-kit/preactTesting.ts') },
                // It has only a CommonJS build, which mobx-react-lite needs for React 17
                { find: /^use-sync-external-store\/shim(\/index\.js)?$/, replacement: 'react' },
            ] : [],
        ],
        mainFields: ['module', 'main'],
    },
    test: {
        // Vite must resolve all imports of Preact, as Node would load a second copy, in another format
        server: { deps: { inline: isPreact ? [/\.compat/] : [] } },
        environment: 'jsdom',
        // The cached modules import the packages of one target
        fsModuleCachePath: `${folder}/.vitest-cache`,
        include: [
            '@loyc/hydral/src/**/*.test.{ts,tsx}', '@loyc/hydral-html/src/**/*.test.{ts,tsx}',
            '@loyc/hydral-html-3d/src/**/*.test.{ts,tsx}',
            ...isPreact ? [] : ['@loyc/hydral-html-mui/src/**/*.test.{ts,tsx}'],
        ],
        // globallyReplaceElementCreation is for heads that do not render HTML, which need React itself,
        // and rendering on a server with Preact needs another package
        exclude: isPreact ? ['**/tsx/global.test.ts', '**/serverRendering.test.tsx'] : [],
    },
});

/** Resolves imports of the packages in `folder` to its copies, whichever file imports them. (Vite
 *  ignores an importer that does not exist, so package.json stands in for the importing file.) */
function preferInstalledPackages(): Plugin {
    return {
        name: 'prefer-installed-packages',
        enforce: 'pre',
        resolveId(id, _importer, options) {
            const name = /^(@[^/]+\/)?[^/]+/.exec(id)?.[0];
            if (name && installed.includes(name))
                return this.resolve(id, `${folder}/package.json`, { ...options, skipSelf: true });
        },
    };
}
