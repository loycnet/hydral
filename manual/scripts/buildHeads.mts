// Builds each head's module in the heads folder, from the packages' sources, into a bundle of its own
// in generated/static/heads, which Docusaurus serves. The bundles share nothing: see demoHost.tsx.
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

import { convertJsx } from '../../scripts/convertJsx.js';
import { keepWidgetRegistrations } from '../../scripts/keepWidgetRegistrations.js';
import { nativeOnWeb } from '../../scripts/nativeOnWeb.js';
import { headBundles } from '../src/heads.js';

const root = fileURLToPath(new URL('..', import.meta.url));

const entries = [
    ...headBundles.map(name => ({ name, entry: `heads/${name}.tsx` })),
    { name: 'demo', entry: '../demo/web/mount.ts' }, // for src/pages/demo.tsx
];

await Promise.all(entries.map(({ name, entry }) => build({
    root,
    configFile: false,
    // Its warnings are about the heads' libraries, such as MUI's 'use client' directives
    logLevel: 'error',
    base: './',
    publicDir: false,
    define: { 'process.env.NODE_ENV': '"production"', ...nativeOnWeb.define },
    plugins: [keepWidgetRegistrations(),
              name === 'native' || name === 'terminal' ? convertJsx('datatable-tree') : undefined],
    resolve: nativeOnWeb.resolve,
    build: {
        outDir: `generated/static/heads/${name}`,
        emptyOutDir: true,
        minify: true,
        chunkSizeWarningLimit: 3000,
        lib: { entry, formats: ['es'], fileName: () => 'index.js' },
        rolldownOptions: { output: { chunkFileNames: '[name]-[hash].js' } },
    },
})));
console.log(`Built the heads: ${entries.map(({ name }) => name).join(', ')}`);
