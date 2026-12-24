import type { Plugin } from 'vite';

/** Vite plugin which makes the HTML-like tags of a package from npm, such as `<table>`, become
 *  widgets, by giving its modules another JSX runtime than React's. The manual shows
 *  readers a plugin that does so for all code (docs/third-party-components.mdx). */
export function convertJsx(packageName: string, runtime = '@loyc/hydral/jsx/jsx-runtime'): Plugin {
    return {
        name: 'convert-jsx',
        enforce: 'pre',
        resolveId(id, importer) {
            if (id === 'react/jsx-runtime' && importer?.includes(`/node_modules/${packageName}/`))
                return this.resolve(runtime, importer);
        },
    };
}
