import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { defineConfig } from 'vitest/config';

// Used by testpack (npm run safePublish), which copies the tests into a folder where the packages
// are installed from the tarballs that `npm publish` would upload; unlike vitest.config.ts, this
// config therefore resolves the packages' names to node_modules rather than to their sources.
// In testpack's cjs variant, every entry point of the packages resolves to its CommonJS build,
// which Node loads (with its own `require`), so that each module loads once.
const isCjsVariant = process.env.TESTPACK_VARIANT === 'cjs';

export default defineConfig({
    resolve: {
        // react-native-svg's web components import resolveAssetUri without a platform suffix.
        extensions: ['.web.js', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
        alias: [
            ...(isCjsVariant ? getCommonJsEntryPointAliases() : []),
            // @loyc/hydra-native's tests run in jsdom, where react-native-web stands in for React Native
            { find: /^react-native$/, replacement: 'react-native-web' },
            { find: /^react-native-svg$/, replacement: 'react-native-svg/lib/module/elements.web.js' },
        ],
    },
    test: {
        // Vite must resolve the imports of react-native-svg and, in the esm variant, of the
        // installed packages (such as `react-native` in @loyc/hydra-native) with the aliases and
        // extensions above.
        server: { deps: { inline: ['react-native-svg', ...(isCjsVariant ? [] : [/@loyc\/hydra/])] } },
        environment: 'jsdom',
        include: ['@loyc/hydra*/src/**/*.test.{ts,tsx}'],
    },
});

/** Aliases each entry point in the "exports" of the installed @loyc packages, such as
 *  `@loyc/hydra/react`, to the file that `require` loads for it; likewise `three`, which also has
 *  both builds, so that a test's `instanceof` sees the class that the packages use. */
function getCommonJsEntryPointAliases() {
    const require = createRequire(import.meta.url);
    const folder = './node_modules/@loyc';
    const entryPoints = readdirSync(folder).flatMap(name => {
        const exports = JSON.parse(readFileSync(`${folder}/${name}/package.json`, 'utf8')).exports;
        return Object.keys(exports).map(subpath => `@loyc/${name}${subpath.slice(1)}`);
    });
    return [...entryPoints, 'three'].map(entryPoint =>
        ({ find: new RegExp(`^${entryPoint.replace(/[/.]/g, '\\$&')}$`), replacement: require.resolve(entryPoint) }));
}
