import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Vite aliases that point workspace package names (`@loyc/hydra`, its subpaths,
 *  `@loyc/hydra-html`) at their sources, so tests and demos import them by name, as consumers do,
 *  without depending on a build. They match whole names, because a plain string alias would also
 *  rewrite the start of '@loyc/hydra/css'. The paths are real paths (e.g. on D: when C:\Dev
 *  links to D:), as Vite uses for its own paths, so modules don't load twice under two names,
 *  with two copies of React. */
export const workspaceSourceAliases = [
    { find: /^@loyc\/hydra$/, replacement: getPackageSourcePath('hydra/src/index.ts') },
    { find: /^@loyc\/hydra\/css$/, replacement: getPackageSourcePath('hydra/src/css/index.ts') },
    { find: /^@loyc\/hydra\/css\/namedColors$/, replacement: getPackageSourcePath('hydra/src/css/namedColors.ts') },
    { find: /^@loyc\/hydra\/react$/, replacement: getPackageSourcePath('hydra/src/react/index.ts') },
    // The modules of plain widgets, such as @loyc/hydra/react/dateBox
    { find: /^@loyc\/hydra\/react\/(\w+)$/, replacement: getPackageSourcePath('hydra/src/react') + '/$1.tsx' },
    { find: /^@loyc\/hydra\/mobx$/, replacement: getPackageSourcePath('hydra/src/mobx.ts') },
    { find: /^@loyc\/hydra\/jsx$/, replacement: getPackageSourcePath('hydra/src/jsx/index.ts') },
    { find: /^@loyc\/hydra\/jsx\/jsx-runtime$/, replacement: getPackageSourcePath('hydra/src/jsx/jsx-runtime.ts') },
    { find: /^@loyc\/hydra\/jsx\/jsx-dev-runtime$/,
      replacement: getPackageSourcePath('hydra/src/jsx/jsx-dev-runtime.ts') },
    { find: /^@loyc\/hydra-tui\/browser$/, replacement: getPackageSourcePath('hydra-tui/src/browser/index.ts') },
    // The heads, such as @loyc/hydra-html and @loyc/hydra-html-mui
    { find: /^@loyc\/(hydra-(?:html(?:-\w+)?|native|tui))$/, replacement: getPackageSourcePath('') + '/$1/src/index.ts' },
];

function getPackageSourcePath(path: string) {
    return realpathSync.native(fileURLToPath(new URL(`../@loyc/${path}`, import.meta.url)));
}
