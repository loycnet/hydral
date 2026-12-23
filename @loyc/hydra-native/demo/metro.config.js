const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// The demo is a workspace of the Hydra repository, whose packages npm installs in the
// repository's node_modules (as links, for the @loyc/hydra packages).
const repoRoot = path.resolve(__dirname, '../../..');

// The demo runs from the sources of the @loyc/hydra packages, so it needs no build (the HTML demo
// does the same with scripts/coreSourceAliases.ts)
const sourcePaths = {
    '@loyc/hydra': '@loyc/hydra/src/index.ts',
    '@loyc/hydra/css': '@loyc/hydra/src/css/index.ts',
    '@loyc/hydra/css/namedColors': '@loyc/hydra/src/css/namedColors.ts',
    '@loyc/hydra/react': '@loyc/hydra/src/react/index.ts',
    '@loyc/hydra/mobx': '@loyc/hydra/src/mobx.ts',
    '@loyc/hydra/jsx': '@loyc/hydra/src/jsx/index.ts',
    '@loyc/hydra/jsx/jsx-runtime': '@loyc/hydra/src/jsx/jsx-runtime.ts',
    '@loyc/hydra/jsx/jsx-dev-runtime': '@loyc/hydra/src/jsx/jsx-dev-runtime.ts',
    '@loyc/hydra-native': '@loyc/hydra-native/src/index.ts',
};

/** @type {import('@react-native/metro-config').MetroConfig} */
const config = {
    watchFolders: [repoRoot],
    resolver: {
        nodeModulesPaths: [path.join(repoRoot, 'node_modules')],
        resolveRequest(context, name, platform) {
            // The modules of plain widgets, such as @loyc/hydra/react/dateBox
            const plainModule = /^@loyc\/hydra\/react\/(\w+)$/.exec(name);
            const sourcePath = plainModule ? `@loyc/hydra/src/react/${plainModule[1]}.tsx` : sourcePaths[name];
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
