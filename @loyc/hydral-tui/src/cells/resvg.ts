import { initWasm, Resvg } from '@resvg/resvg-wasm';

// The only module that knows resvg, a third-party SVG renderer in WebAssembly. rasterizer.ts imports
// it when the first drawing needs it, since its WebAssembly takes 2.5 MB. To use another renderer,
// replace this module.

/** Starts resvg. Returns a function that draws an SVG document at its `width` and `height`, as the
 *  premultiplied RGBA bytes of its pixels, and throws if the document is not valid. */
export async function loadResvg(): Promise<(svg: string) => Uint8Array> {
    try {
        await initWasm(await findWebAssembly());
    } catch (error) {
        // An app that uses resvg too may have started it
        if (!String(error).includes('Already initialized'))
            throw error;
    }
    return svg => {
        // (Do not free them if drawing throws: that would throw another error, which hides the first)
        const drawing = new Resvg(svg, { font: { loadSystemFonts: false } }), image = drawing.render();
        const { pixels } = image;
        image.free();
        drawing.free();
        return pixels;
    };
}

/** Reads the WebAssembly file in Node, or gets its URL in a browser. `getBuiltinModule` spares
 *  bundlers for browsers an import of a Node module, which they could not find. */
async function findWebAssembly(): Promise<Uint8Array<ArrayBuffer> | URL | string> {
    const node = typeof process === 'undefined' ? undefined : process;
    if (node?.getBuiltinModule) {
        const { createRequire } = node.getBuiltinModule('node:module');
        const path = createRequire(import.meta.url).resolve('@resvg/resvg-wasm/index_bg.wasm');
        return new Uint8Array(await node.getBuiltinModule('node:fs/promises').readFile(path));
    }
    // Vite's dev server moves this module to node_modules/.vite/deps, where the expression at the
    // bottom would get a wrong URL
    const url = import.meta.url, movedUrl = url.replace(/\.vite\/deps\/.*/, '@resvg/resvg-wasm/index_bg.wasm');
    if (movedUrl !== url)
        return movedUrl;
    // Bundlers replace this expression with the URL of their copy of the file
    return new URL('@resvg/resvg-wasm/index_bg.wasm', import.meta.url);
}
