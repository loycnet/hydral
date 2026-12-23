const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// The demo is a workspace of the Hydral repository, whose packages npm installs in the
// repository's node_modules (as links, for the @loyc/hydral packages).
const repoRoot = path.resolve(__dirname, '../../..');

// The demo runs from the sources of the @loyc/hydral packages, so it needs no build (the HTML demo
// does the same with scripts/coreSourceAliases.ts)
const sourcePaths = {
    '@loyc/hydral': '@loyc/hydral/src/index.ts',
    '@loyc/hydral/css': '@loyc/hydral/src/css/index.ts',
    '@loyc/hydral/css/namedColors': '@loyc/hydral/src/css/namedColors.ts',
    '@loyc/hydral/react': '@loyc/hydral/src/react/index.ts',
    '@loyc/hydral/mobx': '@loyc/hydral/src/mobx.ts',
    '@loyc/hydral/jsx': '@loyc/hydral/src/jsx/index.ts',
    '@loyc/hydral/jsx/jsx-runtime': '@loyc/hydral/src/jsx/jsx-runtime.ts',
    '@loyc/hydral/jsx/jsx-dev-runtime': '@loyc/hydral/src/jsx/jsx-dev-runtime.ts',
    '@loyc/hydral-native': '@loyc/hydral-native/src/index.ts',
};

/** @type {import('@react-native/metro-config').MetroConfig} */
const config = {
    watchFolders: [repoRoot],
    resolver: {
        nodeModulesPaths: [path.join(repoRoot, 'node_modules')],
        resolveRequest(context, name, platform) {
            // The modules of plain widgets, such as @loyc/hydral/react/dateBox
            const plainModule = /^@loyc\/hydral\/react\/(\w+)$/.exec(name);
            const sourcePath = plainModule ? `@loyc/hydral/src/react/${plainModule[1]}.tsx` : sourcePaths[name];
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
