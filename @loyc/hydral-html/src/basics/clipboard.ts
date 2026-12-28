import type { HeadClipboard } from '@loyc/hydral/react';

/** The browser's clipboard (`navigator.clipboard`), for `useClipboard()`. Browsers allow it only
 *  in secure contexts (HTTPS or localhost), and may ask the user before reading. */
const browserClipboard: HeadClipboard = {
    writeText(text) {
        navigator.clipboard?.writeText(text).catch(() => {});
    },
    async readText() {
        return navigator.clipboard?.readText().catch(() => undefined);
    },
    async writeBlob(blob) {
        try {
            await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
            return true;
        } catch {
            return false; // The browser lacks the API, or refuses the blob's type or the page
        }
    },
};

/** Gets the browser's clipboard: the HTML heads' `useClipboard`. */
export function useBrowserClipboard(): HeadClipboard {
    return browserClipboard;
}
