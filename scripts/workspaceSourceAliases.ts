import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Vite aliases that point workspace package names (`@holders/core`, its subpaths, and
 *  `@holders/html`) at their sources, so tests and demos import them by name, as consumers do,
 *  without depending on a build. They match whole names, because a plain string alias would also
 *  rewrite the start of '@holders/core/css'. The paths are real paths (e.g. on D: when C:\Dev
 *  links to D:), as Vite uses for its own paths, so modules don't load twice under two names,
 *  with two copies of React. */
export const workspaceSourceAliases = [
    { find: /^@holders\/core$/, replacement: getPackageSourcePath('core/src/index.ts') },
    { find: /^@holders\/core\/css$/, replacement: getPackageSourcePath('core/src/css/index.ts') },
    { find: /^@holders\/core\/react$/, replacement: getPackageSourcePath('core/src/react/index.ts') },
    { find: /^@holders\/core\/mobx$/, replacement: getPackageSourcePath('core/src/mobx.ts') },
    { find: /^@holders\/core\/jsx$/, replacement: getPackageSourcePath('core/src/jsx/index.ts') },
    { find: /^@holders\/core\/jsx\/jsx-runtime$/, replacement: getPackageSourcePath('core/src/jsx/jsx-runtime.ts') },
    { find: /^@holders\/core\/jsx\/jsx-dev-runtime$/,
      replacement: getPackageSourcePath('core/src/jsx/jsx-dev-runtime.ts') },
    { find: /^@holders\/html$/, replacement: getPackageSourcePath('html/src/index.ts') },
];

function getPackageSourcePath(path: string) {
    return realpathSync.native(fileURLToPath(new URL(`../@holders/${path}`, import.meta.url)));
}
