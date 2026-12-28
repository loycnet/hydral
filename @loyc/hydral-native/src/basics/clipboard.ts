import type { HeadClipboard } from '@loyc/hydral/react';

/** A clipboard module of React Native, which has none of its own: `@react-native-clipboard/clipboard`
 *  (its default export) or `expo-clipboard` (`import * as Clipboard from 'expo-clipboard'`). */
export type ClipboardModule = (
    | { setString(text: string): void; getString(): Promise<string> }
    | { setStringAsync(text: string): Promise<unknown>; getStringAsync(): Promise<string> }
) & {
    // Each takes a PNG or JPEG image in base 64
    setImage?(image: string): void;
    setImageAsync?(image: string): Promise<void>;
};

let clipboardModule: ClipboardModule | undefined;

/** Gives the native head a clipboard module, which `useClipboard()` uses from then on.
 *  Until then, writing does nothing and reading gets undefined. */
export function setClipboardModule(module: ClipboardModule): void {
    clipboardModule = module;
}

/** The clipboard of the module that the app gave. */
const nativeClipboard: HeadClipboard = {
    writeText(text) {
        const module = clipboardModule;
        if (module && 'setString' in module)
            module.setString(text);
        else
            module?.setStringAsync(text).catch(() => {});
    },
    async readText() {
        const module = clipboardModule;
        return (module && 'getString' in module ? module.getString() : module?.getStringAsync())
            ?.catch(() => undefined);
    },
    async writeBlob(blob) {
        const module = clipboardModule, canWrite = !!(module?.setImage ?? module?.setImageAsync);
        try {
            if (canWrite && /^image\/(png|jpeg)$/.test(blob.type)) {
                const image = await getBase64(blob);
                if (module?.setImage)
                    module.setImage(image);
                else
                    await module?.setImageAsync?.(image);
                return true;
            }
        } catch {
            // The module refused the image
        }
        return false;
    },
};

/** Gets the clipboard of the app's module: the native head's `useClipboard`. */
export function useNativeClipboard(): HeadClipboard {
    return nativeClipboard;
}

function getBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).replace(/^.*?,/, '')); // a data URL
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}
