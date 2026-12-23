import { defineConfig } from 'vitest/config';

// Used by testpack (npm run safePublish), which copies the tests into a folder where the packages
// are installed from the tarballs that `npm publish` would upload; unlike vitest.config.ts, this
// config therefore resolves the packages' names to node_modules rather than to their sources.

export default defineConfig({
    resolve: {
        // react-native-svg's web components import resolveAssetUri without a platform suffix.
        extensions: ['.web.js', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
        alias: [
            // @loyc/hydral-native's tests run in jsdom, where react-native-web stands in for React Native
            { find: /^react-native$/, replacement: 'react-native-web' },
            { find: /^react-native-svg$/, replacement: 'react-native-svg/lib/module/elements.web.js' },
        ],
    },
    test: {
        // Vite must resolve the imports of react-native-svg and of the installed
        // packages (such as `react-native` in @loyc/hydral-native) with the aliases and
        // extensions above.
        server: { deps: { inline: ['react-native-svg', /@loyc\/hydral/] } },
        environment: 'jsdom',
        include: ['@loyc/hydral*/src/**/*.test.{ts,tsx}'],
    },
});
