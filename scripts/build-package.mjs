// Builds the package in the current directory twice from the same sources, so that `import` and
// `require` each get a native module: ES modules in dist/esm and CommonJS in dist/cjs, each with
// its own .d.ts files. The package's tsconfig.build.json chooses which files to compile.
import { execSync } from 'node:child_process';
import { globSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { markPureCalls } from './markPureCalls.ts';

rmSync('dist', { recursive: true, force: true });
// nodenext makes tsc enforce the explicit .js extensions that node's ES module loader requires.
runTsc('--outDir dist/esm --module nodenext --moduleResolution nodenext');
for (const file of globSync('dist/esm/**/*.js'))
    writeFileSync(file, markPureCalls(readFileSync(file, 'utf8')));
// TypeScript 5.9 rejects bundler resolution with CommonJS output. TypeScript 7.0 accepts it but
// has removed node10 (both tested with 7.0.2), so upgrading to TypeScript 7 means changing this.
runTsc('--outDir dist/cjs --module commonjs --moduleResolution node10');
// The package says "type": "module", so node and tsc treat dist/cjs as CommonJS only because of
// this nested package.json.
writeFileSync('dist/cjs/package.json', '{ "type": "commonjs" }\n');

function runTsc(flags) {
    execSync(`tsc -p tsconfig.build.json --noEmit false --declaration --rootDir src ${flags}`,
        { stdio: 'inherit' });
}
