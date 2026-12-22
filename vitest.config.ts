import { defineConfig } from 'vitest/config';

import { workspaceSourceAliases } from './scripts/workspaceSourceAliases.js';

export default defineConfig({
    resolve: {
        // react-native-svg's web components import resolveAssetUri without a platform suffix.
        extensions: ['.web.js', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
        alias: [
            ...workspaceSourceAliases,
            // @loyc/hydra-native's tests run in jsdom, where react-native-web stands in for React Native
            { find: /^react-native$/, replacement: 'react-native-web' },
            { find: /^react-native-svg$/, replacement: 'react-native-svg/lib/module/elements.web.js' },
        ],
    },
    test: {
        // Vite must resolve react-native-svg's own imports with the aliases and extensions above.
        server: { deps: { inline: ['react-native-svg'] } },
        environment: 'jsdom',
        include: ['@loyc/hydra*/src/**/*.test.{ts,tsx}', 'manual/src/**/*.test.{ts,tsx}'],
    },
});
