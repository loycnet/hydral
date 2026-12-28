import { expect, test } from 'vitest';

import { findOutdatedPages, replaceIncludedCode } from '../scripts/includeExamples';

test('replaceIncludedCode replaces only the code of blocks that name a file', () => {
    const getPage = (code: string) => 'Text\n```tsx demo\n<e.A/>\n```\n\n'
        + `\`\`\`tsx demo height=300 file=examples/B.tsx code-below\n${code}\`\`\`\n\n\`\`\`js\nc();\n\`\`\`\n`;
    const code = 'const price = `$1 $& ${2}`;\n';
    for (const oldCode of ['', 'old();\n\nolder();\n', code]) {
        for (const file of [code, code.trimEnd()])
            expect(replaceIncludedCode(getPage(oldCode), path => path === 'examples/B.tsx' ? file : ''))
                .toBe(getPage(code));
    }
});

test('replaceIncludedCode can quote one export of a module, with its doc comment', () => {
    const code = '/** Not this. */\nexport const a = {\n};\n\n/** Adds\n *  one. */\nexport function b(x) {\n    return x + 1;\n}\n\n'
        + 'export function bc() {\n}\n\nexport const d = make({\n    e: 1,\n});\n';
    const quote = (name: string) => replaceIncludedCode(`\`\`\`tsx from=x.ts#${name}\nold\n\`\`\`\n`, () => code).split('\n').slice(1, -2);
    expect(quote('b')).toEqual(['/** Adds', ' *  one. */', 'export function b(x) {', '    return x + 1;', '}']);
    expect(quote('bc')).toEqual(['export function bc() {', '}']);
    expect(quote('d')).toEqual(['export const d = make({', '    e: 1,', '});']);
    expect(() => quote('x')).toThrow('There is no exported function or constant x');
});

test('the pages show the current code of manual/examples and demo/blocks (if not, run `npm run typecheck`)', () => {
    expect(findOutdatedPages().map(({ path }) => path)).toEqual([]);
});
