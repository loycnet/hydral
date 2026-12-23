// Writes every live example in the packages' doc comments and the manual's pages to
// generated/examples, as the module that readers see, so that `npm run typecheck` checks them.
// It leaves out those in examples/, which `npm run typecheck` checks where they are.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { findComponentName } from '../src/exampleCode.js';
import { findAllExamples } from './findAllExamples.js';
import { includeExamples } from './includeExamples.js';

includeExamples();

const folder = new URL('../generated/examples/', import.meta.url);
rmSync(folder, { recursive: true, force: true });
mkdirSync(folder, { recursive: true });

const examples = findAllExamples().filter(({ code }) => {
    const file = new URL(`../examples/${findComponentName(code)}.tsx`, import.meta.url);
    return !existsSync(file) || readFileSync(file, 'utf8').trim() !== code.trim();
});
const counts = new Map<string, number>();
for (const { code, source } of examples) {
    const name = findComponentName(code)!, count = (counts.get(name) ?? 0) + 1;
    counts.set(name, count);
    writeFileSync(new URL(`${name}${count > 1 ? count : ''}.tsx`, folder), `// From ${source}\n${code}`);
}
console.log(`Extracted ${examples.length} examples`);
