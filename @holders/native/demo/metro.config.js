const path = require('path');
const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');

// The demo is a workspace of the holders repository, whose packages npm installs in the
// repository's node_modules (as links, for the @holders packages).
const repoRoot = path.resolve(__dirname, '../../..');

/** @type {import('@react-native/metro-config').MetroConfig} */
const config = {
    watchFolders: [repoRoot],
    resolver: { nodeModulesPaths: [path.join(repoRoot, 'node_modules')] },
};

module.exports = mergeConfig(getDefaultConfig(__dirname), config);
