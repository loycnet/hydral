const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// The demo is a workspace of the holders repository, whose packages npm installs in the
// repository's node_modules (as links, for the @holders packages).
const repoRoot = path.resolve(__dirname, '../../..');

// The demo runs from the sources of the @holders packages, so it needs no build (the HTML demo
// does the same with scripts/coreSourceAliases.ts)
const sourcePaths = {
    '@holders/core': '@holders/core/src/index.ts',
    '@holders/core/css': '@holders/core/src/css/index.ts',
    '@holders/core/react': '@holders/core/src/react/index.ts',
    '@holders/core/mobx': '@holders/core/src/mobx.ts',
    '@holders/core/jsx': '@holders/core/src/jsx/index.ts',
    '@holders/core/jsx/jsx-runtime': '@holders/core/src/jsx/jsx-runtime.ts',
    '@holders/core/jsx/jsx-dev-runtime': '@holders/core/src/jsx/jsx-dev-runtime.ts',
    '@holders/native': '@holders/native/src/index.ts',
};

/** @type {import('@react-native/metro-config').MetroConfig} */
const config = {
    watchFolders: [repoRoot],
    resolver: {
        nodeModulesPaths: [path.join(repoRoot, 'node_modules')],
        resolveRequest(context, name, platform) {
            const sourcePath = sourcePaths[name];
            if (sourcePath)
                return { type: 'sourceFile', filePath: path.join(repoRoot, sourcePath) };
            // The sources import TypeScript files by the names of their compiled files (`./x.js`)
            if (/^\.\.?\/.*\.js$/.test(name)) {
                try {
                    return context.resolveRequest(context, name.slice(0, -3), platform);
                } catch {
                    // It is a JavaScript file after all
                }
            }
            return context.resolveRequest(context, name, platform);
        },
    },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
