import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Vite aliases that point workspace package names (`@loyc/hydral`, its subpaths,
 *  `@loyc/hydral-html`) at their sources, so tests and demos import them by name, as consumers do,
 *  without depending on a build. They match whole names, because a plain string alias would also
 *  rewrite the start of '@loyc/hydral/css'. The paths are real paths (e.g. on D: when C:\Dev
 *  links to D:), as Vite uses for its own paths, so modules don't load twice under two names,
 *  with two copies of React. */
export const workspaceSourceAliases = [
    { find: /^@loyc\/hydral$/, replacement: getPackageSourcePath('hydral/src/index.ts') },
    { find: /^@loyc\/hydral\/css$/, replacement: getPackageSourcePath('hydral/src/css/index.ts') },
    { find: /^@loyc\/hydral\/css\/namedColors$/, replacement: getPackageSourcePath('hydral/src/css/namedColors.ts') },
    { find: /^@loyc\/hydral\/react$/, replacement: getPackageSourcePath('hydral/src/react/index.ts') },
    { find: /^@loyc\/hydral\/impl$/, replacement: getPackageSourcePath('hydral/src/impl.ts') },
    // The modules of plain widgets, such as @loyc/hydral/react/dateBox
    { find: /^@loyc\/hydral\/react\/(\w+)$/, replacement: getPackageSourcePath('hydral/src/react/widgets') + '/$1.tsx' },
    { find: /^@loyc\/hydral\/mobx$/, replacement: getPackageSourcePath('hydral/src/mobx.ts') },
    { find: /^@loyc\/hydral\/jsx$/, replacement: getPackageSourcePath('hydral/src/tsx/index.ts') },
    { find: /^@loyc\/hydral\/jsx\/jsx-runtime$/, replacement: getPackageSourcePath('hydral/src/tsx/jsx-runtime.ts') },
    { find: /^@loyc\/hydral\/jsx\/jsx-dev-runtime$/,
      replacement: getPackageSourcePath('hydral/src/tsx/jsx-dev-runtime.ts') },
    { find: /^@loyc\/hydral-tui\/browser$/, replacement: getPackageSourcePath('hydral-tui/src/web-host/index.ts') },
    { find: /^@loyc\/hydral-html\/partial-heads$/,
      replacement: getPackageSourcePath('hydral-html/src/partial-heads.ts') },
    // The heads, such as @loyc/hydral-html and @loyc/hydral-html-mui
    { find: /^@loyc\/(hydral-(?:html(?:-\w+)?|native|tui))$/,
      replacement: getPackageSourcePath('') + '/$1/src/index.ts' },
];

function getPackageSourcePath(path: string) {
    return realpathSync.native(fileURLToPath(new URL(`../@loyc/${path}`, import.meta.url)));
}
