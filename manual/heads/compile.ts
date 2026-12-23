import * as React from 'react';
import { transform } from 'sucrase';

/** The modules that an example can import, by name, loaded when one does. */
export type ModuleLoaders = Record<string, () => Promise<object>>;

const coreModules: ModuleLoaders = {
    react: async () => React,
    '@loyc/hydra': () => import('@loyc/hydra'),
    '@loyc/hydra/css': () => import('@loyc/hydra/css'),
    '@loyc/hydra/react': () => import('@loyc/hydra/react'),
    '@loyc/hydra/react/plain': () => import('@loyc/hydra/react/plain'),
    ...makeLoaders('@loyc/hydra/react/', import.meta.glob([
        '../../@loyc/hydra/src/react/{date,time,dateTime}Box.tsx',
        '../../@loyc/hydra/src/react/{presetColors,colorWheel,colorBar,colorChoice,colorSelect}.tsx',
    ])),
    // A few icons, since each would be a file in each head's bundle
    ...makeLoaders('@loyc/hydra-icons/', import.meta.glob(
        '../../node_modules/@loyc/hydra-icons/src/icons/{CheckCircle,ChevronRight,Delete,ExpandMore,Home,Save,Search,Settings,Warning}.js')),
    '@loyc/hydra/mobx': () => import('@loyc/hydra/mobx'),
    mobx: () => import('mobx'),
    'datatable-tree': () => import('datatable-tree'),
    // The homepage's panel
    './lair': () => import('../src/home/lair/LairPanel.js'),
};

/** Turns what `import.meta.glob` returns, loaders by path, into loaders by module name. */
function makeLoaders(prefix: string, loaders: Record<string, () => Promise<unknown>>): ModuleLoaders {
    return Object.fromEntries(Object.entries(loaders).map(([path, load]) =>
        [prefix + /([^/]+)\.\w+$/.exec(path)![1], load as () => Promise<object>]));
}

/** Compiles an example's module, ignoring its TypeScript annotations, and runs it; returns its
 *  component `name`. Throws an error to show the reader if it cannot. */
export async function compileExample(code: string, name: string, headModules: ModuleLoaders)
    : Promise<React.ComponentType> {
    const { code: js } = transform(code, { transforms: ['typescript', 'jsx', 'imports'], production: true });
    const loaders = { ...coreModules, ...headModules }, modules: Record<string, object> = {};
    for (const [, id] of js.matchAll(/\brequire\(['"]([^'"]+)['"]\)/g)) {
        // __esModule makes default imports get the module's default export
        if (Object.hasOwn(loaders, id))
            modules[id] = { __esModule: true, ...await loaders[id]() };
    }
    const exports: { example?: React.ComponentType } = {};
    new Function('require', 'exports', 'React', `${js}\nexports.example = typeof ${name} === 'function' ? ${name} : undefined;`)(
        require, exports, React);
    if (!exports.example)
        throw new Error(`Can't find the component ${name}. Did you rename it?`);
    return exports.example;

    function require(id: string): object {
        if (!modules[id])
            throw new Error(`This code imports '${id}', which is not available in this tab.`);
        return modules[id];
    }
}
