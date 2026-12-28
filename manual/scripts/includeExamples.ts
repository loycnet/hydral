import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Not `new URL('..', import.meta.url)`, which Vite rewrites in tests
const manual = join(fileURLToPath(import.meta.url), '../../');

/** Copies code into the pages that show it: a module into each block that starts with a line like
 *  "```tsx demo file=examples/TankTable.tsx", and one exported function or constant of a module,
 *  with its doc comment, into "```tsx from=../demo/blocks/head.ts#blocksHead". The pages keep a
 *  copy, rather than including the module when Docusaurus builds them, because its cache would not
 *  notice a change to the module. */
export function includeExamples(): void {
    for (const { path, text } of findOutdatedPages())
        writeFileSync(path, text);
}

/** Finds the pages whose copy of some code differs from it, each with its corrected text. */
export function findOutdatedPages(): { path: string; text: string }[] {
    return readdirSync(manual + 'docs', { recursive: true, encoding: 'utf8' })
        .filter(name => /\.mdx?$/.test(name))
        .flatMap(name => {
            const path = join(manual, 'docs', name), oldText = readFileSync(path, 'utf8');
            const text = replaceIncludedCode(oldText, file => readFileSync(manual + file, 'utf8'));
            return text === oldText ? [] : [{ path, text }];
        });
}

/** Replaces the code in each block that has the option `file` or `from`. */
export function replaceIncludedCode(markdown: string, readFile: (path: string) => string): string {
    return markdown.replace(/^(```tsx\b.*?\s(?:file|from)=([^\s#]+)(?:#(\w+))?.*\n)[\s\S]*?^(?=```\s*$)/gm,
        (_, fence: string, path: string, name?: string) => {
            const code = readFile(path).replaceAll('\r', '');
            return fence + (name ? findExport(code, name) : code.trimEnd()) + '\n';
        });
}

/** Gets the code of an exported function or constant, and of the doc comment before it. */
function findExport(code: string, name: string): string {
    const comment = String.raw`(?:^\/\*\*(?:(?!\*\/)[^])*\*\/\n)?`;
    const found = new RegExp(`${comment}^export (?:function|const) ${name}\\b[^]*?^[\\])}].*$`, 'm').exec(code);
    if (!found)
        throw new Error(`There is no exported function or constant ${name}`);
    return found[0];
}
