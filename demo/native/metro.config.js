const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

const { workspaceSourceAliases } = require('../../scripts/workspaceSourceAliases.ts');

// The demo is a workspace of the Hydral repository, whose packages npm installs in the
// repository's node_modules (as links, for the @loyc/hydral packages).
const repoRoot = path.resolve(__dirname, '../..');

/** @type {import('@react-native/metro-config').MetroConfig} */
const config = {
    watchFolders: [repoRoot],
    resolver: {
        nodeModulesPaths: [path.join(repoRoot, 'node_modules')],
        resolveRequest(context, name, platform) {
            // The demo runs from the sources of the @loyc/hydral packages, so it needs no build
            const alias = workspaceSourceAliases.find(({ find }) => find.test(name));
            if (alias)
                return { type: 'sourceFile', filePath: path.normalize(name.replace(alias.find, alias.replacement)) };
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
