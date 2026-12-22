import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { findExamples } from '../src/exampleCode.js';

// Not `new URL('../..', import.meta.url)`, which Vite rewrites in tests
const root = join(fileURLToPath(import.meta.url), '../../../');

/** Gets the live examples of the whole repository, each with its `source`, such as
 *  `@loyc/hydra/src/react/registry.ts:43`. */
export function findAllExamples(): { code: string; source: string }[] {
    const packages = readdirSync(root + '@loyc').filter(name => !name.startsWith('hydra-icons'));
    return [...packages.map(name => `@loyc/${name}/src/`), 'manual/docs/'].flatMap(folder =>
        readdirSync(root + folder, { recursive: true, encoding: 'utf8' })
            .map(path => path.replaceAll('\\', '/'))
            // The pages in docs/api are generated from the doc comments
            .filter(path => /\.(tsx?|mdx?)$/.test(path) && !/\.test\./.test(path) && !path.startsWith('api/'))
            .flatMap(path => findExamples(readFileSync(root + folder + path, 'utf8'))
                .map(({ code, line }) => ({ code, source: `${folder}${path}:${line}` }))));
}
