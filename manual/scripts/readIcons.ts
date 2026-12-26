import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import type { IconEntry } from '../src/icons/findIcons.js';

// Not `new URL('../..', import.meta.url)`, which Vite rewrites in tests
const root = join(fileURLToPath(import.meta.url), '../../../');

export const iconPackages = ['hydral-icons', 'hydral-icons-more'] as const;

/** Reads the icons of an installed package, the most popular first, with what iconInfo.json (which
 *  the repository loycnet/hydral-icons generates) says about them. */
export function readIcons(packageName: typeof iconPackages[number]): IconEntry[] {
    const folder = `${root}node_modules/@loyc/${packageName}/src/icons/`;
    const info: Record<string, [name: string, quality: number, searchWords: string]> =
        JSON.parse(readFileSync(root + 'manual/src/icons/iconInfo.json', 'utf8'));
    const moduleNames = new Set(readdirSync(folder).map(file => file.replace(/\.js$/, '')));
    const unknown = [...moduleNames].filter(name => !Object.hasOwn(info, name));
    if (unknown.length)
        throw new Error(`manual/src/icons/iconInfo.json lacks ${unknown.join(', ')}. Generate it again: see AGENTS.md `
            + 'of loycnet/hydral-icons.');
    return Object.entries(info).filter(([moduleName]) => moduleNames.has(moduleName))
        .map(([moduleName, [name, quality, searchWords]]) =>
            ({ moduleName, name, quality, searchWords, icon: readIcon(moduleName) }));

    /** Evaluates `export default{...}`, since importing thousands of modules takes seconds. */
    function readIcon(moduleName: string): IconEntry['icon'] {
        const code = readFileSync(`${folder}${moduleName}.js`, 'utf8');
        return new Function(code.replace('export default', 'return'))();
    }
}
