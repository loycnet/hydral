import { useBrowserClipboard } from '@loyc/hydral-html';
import { nativeHead } from '@loyc/hydral-native';

import { setUpHead } from './demoHost.js';

// React Native's components run in web pages through react-native-web (see scripts/buildHeads.mts)
export const mountDemo = setUpHead({ ...nativeHead, useClipboard: useBrowserClipboard }, (example, { isDark, size }) => (
    // The native head's default styles are for light backgrounds only
    <div style={size ? { ...size, background: '#ffffff' } : isDark ? { padding: 12, borderRadius: 6, background: '#ffffff' } : undefined}>{example}</div>
), {
    '@loyc/hydral-native': () => import('@loyc/hydral-native'),
    'react-native': () => import('react-native'),
});
