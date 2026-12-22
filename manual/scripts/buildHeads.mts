// Builds each head's module in the heads folder, from the packages' sources, into a bundle of its own
// in generated/static/heads, which Docusaurus serves. The bundles share nothing: see demoHost.tsx.
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

import { convertJsx } from '../../scripts/convertJsx.js';
import { workspaceSourceAliases } from '../../scripts/workspaceSourceAliases.js';
import { headNames } from '../src/heads.js';

const root = fileURLToPath(new URL('..', import.meta.url));

await Promise.all(headNames.map(name => build({
    root,
    configFile: false,
    // Its warnings are about the heads' libraries, such as MUI's 'use client' directives
    logLevel: 'error',
    base: './',
    publicDir: false,
    define: { 'process.env.NODE_ENV': '"production"', __DEV__: 'false', global: 'globalThis' },
    plugins: [{
        // Core's package.json lists only its built modules in sideEffects, so without this the bundler
        // would drop `import './colorWheel.js'`, which registers a widget
        name: 'keep-widget-registrations',
        transform: code => code.includes('setRegistryDefaults({') ? { code, moduleSideEffects: true } : undefined,
    }, name === 'native' || name === 'terminal' ? convertJsx('datatable-tree') : undefined],
    resolve: {
        // As in vitest.config.ts, react-native-web stands in for React Native
        extensions: ['.web.js', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
        alias: [
            ...workspaceSourceAliases,
            { find: /^react-native$/, replacement: 'react-native-web' },
            { find: /^react-native-svg$/, replacement: 'react-native-svg/lib/module/elements.web.js' },
        ],
    },
    build: {
        outDir: `generated/static/heads/${name}`,
        emptyOutDir: true,
        minify: true,
        chunkSizeWarningLimit: 3000,
        lib: { entry: `heads/${name}.tsx`, formats: ['es'], fileName: () => 'index.js' },
        rolldownOptions: { output: { chunkFileNames: '[name]-[hash].js' } },
    },
})));
console.log(`Built the heads: ${headNames.join(', ')}`);
