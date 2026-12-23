// @vitest-environment node
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { expect, test } from 'vitest';

test('Regression_2026_12_23: a production build of the demo keeps the widgets that register themselves', async () => {
    const root = fileURLToPath(new URL('../demo', import.meta.url));
    const result = await build({ root, logLevel: 'silent', build: { write: false } });
    if (!('output' in result))
        throw new Error('Expected the output of one build');
    const modules = result.output.flatMap(file => file.type === 'chunk' ? file.moduleIds : []);
    expect(modules.some(id => id.endsWith('/dateBox.tsx'))).toBe(true);
});
