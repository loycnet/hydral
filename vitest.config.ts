import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

// Tests import @holders/core by name, as consumers do. The aliases point those names at core's
// sources, so tests never depend on a build. They match whole names, because a plain string alias
// would also rewrite the start of '@holders/core/css'.
const coreSource = (path: string) => fileURLToPath(new URL(`@holders/core/src/${path}`, import.meta.url));

export default defineConfig({
    resolve: {
        // react-native-svg's web components import resolveAssetUri without a platform suffix.
        extensions: ['.web.js', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
        alias: [
            { find: /^@holders\/core$/, replacement: coreSource('index.ts') },
            { find: /^@holders\/core\/css$/, replacement: coreSource('css/index.ts') },
            { find: /^@holders\/core\/react$/, replacement: coreSource('react/index.ts') },
            { find: /^@holders\/core\/mobx$/, replacement: coreSource('mobx.ts') },
            // @holders/native's tests run in jsdom, where react-native-web stands in for React Native
            { find: /^react-native$/, replacement: 'react-native-web' },
            { find: /^react-native-svg$/, replacement: 'react-native-svg/lib/module/elements.web.js' },
        ],
    },
    test: {
        // Vite must resolve react-native-svg's own imports with the aliases and extensions above.
        server: { deps: { inline: ['react-native-svg'] } },
        environment: 'jsdom',
        include: ['@holders/*/src/**/*.test.{ts,tsx}'],
    },
});
