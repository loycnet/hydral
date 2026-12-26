import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

import { compileDefaults } from './compileDefaults.js';

// The package does not contain these sources, so testpack skips this test ("nontest" in the root
// package.json).
test('css/defaultCss.ts is up to date (if not, run `npm run css -w @loyc/hydral-html`)', () => {
    const file = join(fileURLToPath(import.meta.url), '../../src/css/defaultCss.ts');
    expect(readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).toBe(compileDefaults());
});
