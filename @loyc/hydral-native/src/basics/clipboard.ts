import type { TextClipboard } from '@loyc/hydral/react';

/** A clipboard module of React Native, which has none of its own: `@react-native-clipboard/clipboard`
 *  (its default export) or `expo-clipboard` (`import * as Clipboard from 'expo-clipboard'`). */
export type ClipboardModule =
    | { setString(text: string): void; getString(): Promise<string> }
    | { setStringAsync(text: string): Promise<unknown>; getStringAsync(): Promise<string> };

let clipboardModule: ClipboardModule | undefined;

/** Gives the native head a clipboard module, which `useClipboard()` uses from then on. Until then,
 *  writing does nothing and reading gets undefined. */
export function setClipboardModule(module: ClipboardModule): void {
    clipboardModule = module;
}

const nativeClipboard: TextClipboard = {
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
};

/** Gets the clipboard of the module that the app gave: the native head's `useClipboard`. */
export function useNativeClipboard(): TextClipboard {
    return nativeClipboard;
}
