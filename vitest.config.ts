import { defineConfig } from 'vitest/config';

import { convertJsx } from './scripts/convertJsx.js';
import { workspaceSourceAliases } from './scripts/workspaceSourceAliases.js';

export default defineConfig({
    plugins: [convertJsx('datatable-tree', '/manual/src/jsxRuntimeForTests.ts')],
    resolve: {
        // react-native-svg's web components import resolveAssetUri without a platform suffix.
        extensions: ['.web.js', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
        alias: [
            ...workspaceSourceAliases,
            // @loyc/hydral-native's tests run in jsdom, where react-native-web stands in for React Native
            { find: /^react-native$/, replacement: 'react-native-web' },
            { find: /^react-native-svg$/, replacement: 'react-native-svg/lib/module/elements.web.js' },
        ],
    },
    test: {
        // Vite must resolve react-native-svg's own imports with the aliases and extensions above, and
        // datatable-tree's with `convertJsx`.
        server: { deps: { inline: ['react-native-svg', 'datatable-tree'] } },
        environment: 'jsdom',
        include: ['@loyc/hydral*/{src,scripts}/**/*.test.{ts,tsx}', 'demo/{src,web}/**/*.test.{ts,tsx}',
                  'manual/{src,scripts}/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    },
});
