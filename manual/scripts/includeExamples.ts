import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Not `new URL('..', import.meta.url)`, which Vite rewrites in tests
const manual = join(fileURLToPath(import.meta.url), '../../');

/** Copies the modules in `examples/` into the pages that show them, in each block that starts with
 *  a line like "```tsx demo file=examples/TankTable.tsx". The pages keep a copy, rather than
 *  including the module when Docusaurus builds them, because its cache would not notice a change
 *  to the module. */
export function includeExamples(): void {
    for (const { path, text } of findOutdatedPages())
        writeFileSync(path, text);
}

/** Finds the pages whose copy of a module differs from it, each with its corrected text. */
export function findOutdatedPages(): { path: string; text: string }[] {
    return readdirSync(manual + 'docs', { recursive: true, encoding: 'utf8' })
        .filter(name => /\.mdx?$/.test(name))
        .flatMap(name => {
            const path = join(manual, 'docs', name), oldText = readFileSync(path, 'utf8');
            const text = replaceIncludedCode(oldText, file => readFileSync(manual + file, 'utf8'));
            return text === oldText ? [] : [{ path, text }];
        });
}

/** Replaces the code in each `tsx demo` block that has a `file` option. */
export function replaceIncludedCode(markdown: string, readFile: (path: string) => string): string {
    return markdown.replace(/^(```tsx demo\b.*?\sfile=(\S+).*\n)[\s\S]*?^(?=```\s*$)/gm,
        (_, fence: string, path: string) => fence + readFile(path).trimEnd() + '\n');
}
