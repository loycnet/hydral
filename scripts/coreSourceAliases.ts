import { fileURLToPath } from 'node:url';

/** Vite aliases that point the names of @holders/core and its subpaths at core's sources, so tests
 *  and demos import @holders/core by name, as consumers do, without depending on a build. They
 *  match whole names, because a plain string alias would also rewrite the start of
 *  '@holders/core/css'. */
export const coreSourceAliases = [
    { find: /^@holders\/core$/, replacement: getCoreSourcePath('index.ts') },
    { find: /^@holders\/core\/css$/, replacement: getCoreSourcePath('css/index.ts') },
    { find: /^@holders\/core\/react$/, replacement: getCoreSourcePath('react/index.ts') },
    { find: /^@holders\/core\/mobx$/, replacement: getCoreSourcePath('mobx.ts') },
];

function getCoreSourcePath(path: string) {
    return fileURLToPath(new URL(`../@holders/core/src/${path}`, import.meta.url));
}
