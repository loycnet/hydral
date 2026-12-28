import { useBrowserClipboard } from '@loyc/hydral-html';
import { nativeHead } from '@loyc/hydral-native';

import type { Mode } from './modes.js';

/** The React Native head, whose components run in web pages through react-native-web. The app in
 *  the folder `native` shows the same page on a phone. */
export const nativeMode: Mode = {
    head: { ...nativeHead, useClipboard: useBrowserClipboard },
    // The head's default styles are for light backgrounds only
    Frame: ({ children }) =>
        <div style={{ minHeight: 'var(--demo-height, 100vh)', background: '#fafafa', colorScheme: 'light' }}>{children}</div>,
};
