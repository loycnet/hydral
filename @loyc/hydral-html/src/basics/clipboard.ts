import type { TextClipboard } from '@loyc/hydral/react';

/** The browser's clipboard (`navigator.clipboard`), for `useClipboard()`. Browsers allow it only
 *  in secure contexts (HTTPS or localhost), and may ask the user before reading. */
const browserClipboard: TextClipboard = {
    writeText(text) {
        navigator.clipboard?.writeText(text).catch(() => {});
    },
    async readText() {
        return navigator.clipboard?.readText().catch(() => undefined);
    },
};

/** Gets the browser's clipboard: the HTML heads' `useClipboard`. */
export function useBrowserClipboard(): TextClipboard {
    return browserClipboard;
}
