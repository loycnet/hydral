import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { build, type Plugin } from 'vite';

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
        /** With all of `htmlHead`. */
        htmlHead: number;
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
        ...names.flatMap(name => [false, true].map(hasWholeHead => {
            const code = name === 'HydraForm' ? formCode : `${pages.get(name)}\nexport { ${name} };`;
            return measureBundle({ main: getMainModule(name, hasWholeHead), [name]: code, shared: sharedCode },
                                 [...reactModules, 'datatable-tree']);
        })),
    ]);
    const examples = names.map((name, i) => [name, { widgets: sizes[2 * i], htmlHead: sizes[2 * i + 1] }]);
    return { react, datatableTree, examples: Object.fromEntries(examples) };
}

const reactModules = [/^react(-dom)?(\/|$)/];

/** Bundles modules, given by name, starting with `main`, and returns the size of the bundle. */
async function measureBundle(modules: Record<string, string>, external: (string | RegExp)[] = reactModules)
    : Promise<number> {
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
    return result.output.reduce((sum, file) =>
        sum + gzipSync(file.type === 'chunk' ? file.code : file.source, { level: 9 }).length, 0);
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
            // package.json's sideEffects lists only the built modules of the plain widgets
            moduleSideEffects: code.includes('setRegistryDefaults({'),
        } : undefined,
    };
}
