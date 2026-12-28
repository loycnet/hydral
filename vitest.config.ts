import { defineConfig } from 'vitest/config';

import { convertJsx } from './scripts/convertJsx.js';
import { nativeOnWeb } from './scripts/nativeOnWeb.js';

export default defineConfig({
    plugins: [convertJsx('datatable-tree', '/manual/src/jsxRuntimeForTests.ts')],
    // @loyc/hydral-native's tests run in jsdom
    resolve: nativeOnWeb.resolve,
    test: {
        // Vite must resolve react-native-svg's own imports with the aliases and extensions above, and
        // datatable-tree's with `convertJsx`.
        server: { deps: { inline: ['react-native-svg', 'datatable-tree'] } },
        environment: 'jsdom',
        include: ['@loyc/hydral*/{src,scripts}/**/*.test.{ts,tsx}', 'demo/{blocks,src,web}/**/*.test.{ts,tsx}',
                  'manual/{src,scripts}/**/*.test.{ts,tsx}', 'scripts/**/*.test.ts'],
    },
});
