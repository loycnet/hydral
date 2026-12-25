import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'vite';

import { registersOnImport } from '../../scripts/keepWidgetRegistrations.js';
import { markPureCalls } from '../../scripts/markPureCalls.js';
import { workspaceSourceAliases } from '../../scripts/workspaceSourceAliases.js';
import { bundleExamples, getMainModule, type BundleExampleName } from '../src/bundleExamples.js';
import { findComponentName } from '../src/exampleCode.js';
import { formCode, sharedCode } from '../src/home/formCode.js';
import { findAllExamples } from './findAllExamples.js';

/** Sizes of minified bundles after gzip, in bytes. */
export interface BundleSizes {
    /** React and React DOM, which the other sizes leave out. */
    react: number;
    /** datatable-tree and its style sheet, which the size of TankTable leaves out. */
    datatableTree: number;
    examples: Record<BundleExampleName, {
        /** With only the widgets in `bundleExamples`. */
        widgets: number;
        /** With the partial heads of those widgets. */
        partial: number;
        /** With all of `htmlHead`. */
        htmlHead: number;
        /** With `htmlLazyHead`: what the page needs before it can show, and what it loads meanwhile. */
        htmlLazyHead: { first: number; later: number };
    }>;
}

const root = fileURLToPath(import.meta.url).replace(/[\\/]scripts[\\/][^\\/]*$/, '');

/** Bundles each of `bundleExamples` as an app for browsers would, from the packages' sources, and
 *  measures the bundles. */
export async function measureBundles(): Promise<BundleSizes> {
    const pages = new Map(findAllExamples().map(({ code }) => [findComponentName(code), code]));
    const names = Object.keys(bundleExamples) as BundleExampleName[];
    const [react, datatableTree, ...sizes] = await Promise.all([
        measureBundle({ main: `import * as react from 'react'; import * as runtime from 'react/jsx-runtime';
            import { createRoot } from 'react-dom/client'; console.log(react, runtime, createRoot);` }, []),
        measureBundle({ main: `import { DataTable, TableConfig, WatchableSet } from 'datatable-tree';
            import 'datatable-tree/datatable.css'; console.log(DataTable, TableConfig, WatchableSet);` }),
        ...names.flatMap(name => (['widgets', 'partial', 'htmlHead', 'htmlLazyHead'] as const).map(heads => {
            const code = name === 'HydraForm' ? formCode : `${pages.get(name)}\nexport { ${name} };`;
            return measureBundle({ main: getMainModule(name, heads), [name]: code, shared: sharedCode },
                                 [...reactModules, 'datatable-tree']);
        })),
    ]);
    const examples = names.map((name, i) => {
        const [widgets, partial, htmlHead, htmlLazyHead] = sizes.slice(4 * i);
        return [name, { widgets: widgets.first, partial: partial.first, htmlHead: htmlHead.first, htmlLazyHead }];
    });
    return { react: react.first, datatableTree: datatableTree.first, examples: Object.fromEntries(examples) };
}

const reactModules = [/^react(-dom)?(\/|$)/];

/** Bundles modules, given by name, starting with `main`. Returns the size of what loads first, and of
 *  what `import()` loads later. */
async function measureBundle(modules: Record<string, string>, external: (string | RegExp)[] = reactModules)
    : Promise<{ first: number; later: number }> {
    const result = await build({
        root, configFile: false, logLevel: 'error', publicDir: false,
        define: { 'process.env.NODE_ENV': '"production"' },
        resolve: { alias: workspaceSourceAliases },
        // Even in tests, whose NODE_ENV would make Vite compile JSX for development
        oxc: { jsx: { runtime: 'automatic', development: false } },
        plugins: [serveModules(modules), publishSources()],
        build: {
            write: false, minify: true, target: 'es2022', modulePreload: false,
            rolldownOptions: { input: 'main', external },
        },
    });
    if (!('output' in result))
        throw new Error('Expected the output of one build');
    const chunks = new Map(result.output.map(file => [file.fileName, file]));
    const first = new Set(result.output.filter(file => file.type === 'asset' || file.isEntry)
        .map(file => file.fileName));
    for (const name of first) { // which grows meanwhile
        const file = chunks.get(name);
        if (file?.type === 'chunk')
            file.imports.filter(id => chunks.has(id)).forEach(id => first.add(id));
    }
    const sizes = { first: 0, later: 0 };
    for (const file of result.output) {
        const text = file.type === 'chunk' ? file.code : file.source;
        sizes[first.has(file.fileName) ? 'first' : 'later'] += gzipSync(text, { level: 9 }).length;
    }
    return sizes;
}

function serveModules(modules: Record<string, string>): Plugin {
    const suffix = '.bundle-example.tsx';
    return {
        name: 'serve-modules',
        enforce: 'pre',
        resolveId(id) {
            const name = id.replace(/^\.\//, '');
            return name in modules ? `${root}/${name}${suffix}` : undefined;
        },
        load: id => id.endsWith(suffix) ? modules[id.slice(root.length + 1, -suffix.length)] : undefined,
    };
}

/** Makes the packages' sources bundle as the built packages do. */
function publishSources(): Plugin {
    return {
        name: 'publish-sources',
        enforce: 'pre',
        transform: (code, id) => /[\\/]@loyc[\\/][^?]*\.tsx?$/.test(id) ? {
            code: markPureCalls(code), map: null,
            // package.json's sideEffects lists only the built modules
            moduleSideEffects: registersOnImport(code),
        } : undefined,
    };
}
