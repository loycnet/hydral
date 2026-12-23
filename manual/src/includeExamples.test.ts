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

test('the pages show the current code of manual/examples (if not, run `npm run typecheck`)', () => {
    expect(findOutdatedPages().map(({ path }) => path)).toEqual([]);
});
