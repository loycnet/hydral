import * as React from 'react';
import { transform } from 'sucrase';

import { jsxImportSource } from '../src/exampleCode.js';

/** The modules that an example can import, by name, loaded when one does. */
export type ModuleLoaders = Record<string, () => Promise<object>>;

const coreModules: ModuleLoaders = {
    react: async () => React,
    '@loyc/hydral': () => import('@loyc/hydral'),
    '@loyc/hydral/jsx': () => import('@loyc/hydral/jsx'),
    '@loyc/hydral/jsx/jsx-runtime': () => import('@loyc/hydral/jsx/jsx-runtime'),
    '@loyc/hydral/css': () => import('@loyc/hydral/css'),
    '@loyc/hydral/react': () => import('@loyc/hydral/react'),
    '@loyc/hydral/react/plain': () => import('@loyc/hydral/react/plain'),
    ...makeLoaders('@loyc/hydral/react/', import.meta.glob([
        '../../@loyc/hydral/src/react/widgets/{date,time,dateTime}Box.tsx',
        '../../@loyc/hydral/src/react/widgets/{presetColors,colorWheel,colorBar,colorChoice,colorSelect}.tsx',
    ])),
    // A few icons, since each would be a file in each head's bundle
    ...makeLoaders('@loyc/hydral-icons/', import.meta.glob(
        '../../node_modules/@loyc/hydral-icons/src/icons/{CheckCircle,ChevronRight,Delete,ExpandMore,Home,Save,Search,Settings,Warning}.js')),
    '@loyc/hydral/mobx': () => import('@loyc/hydral/mobx'),
    mobx: () => import('mobx'),
    'datatable-tree': () => import('datatable-tree'),
    // The homepage's panel
    './lair': () => import('../src/home/lair/LairPanel.js'),
    // The icon page's search
    './icons': () => import('../src/icons/IconBrowser.js'),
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
    // Sucrase ignores the comment
    const runtime = jsxImportSource.exec(code)?.[1];
    const { code: js } = transform(code, {
        transforms: ['typescript', 'jsx', 'imports'], production: true,
        ...runtime && { jsxRuntime: 'automatic', jsxImportSource: runtime },
    });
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
