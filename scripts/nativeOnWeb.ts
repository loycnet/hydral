import { workspaceSourceAliases } from './workspaceSourceAliases.js';

/** Vite's settings for code that may include the React Native head: `workspaceSourceAliases`, and
 *  react-native-web in place of React Native. */
export const nativeOnWeb = {
    define: { __DEV__: 'false', global: 'globalThis' },
    resolve: {
        // react-native-svg's web components import resolveAssetUri without a platform suffix
        extensions: ['.web.js', '.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json'],
        alias: [
            ...workspaceSourceAliases,
            { find: /^react-native$/, replacement: 'react-native-web' },
            { find: /^react-native-svg$/, replacement: 'react-native-svg/lib/module/elements.web.js' },
        ],
    },
};
