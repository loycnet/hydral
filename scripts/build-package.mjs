// Compiles the package in the current directory to ES modules and .d.ts files in dist. The package's
// tsconfig.build.json chooses which files to compile.
import { execSync } from 'node:child_process';
import { globSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { markPureCalls } from './markPureCalls.ts';

rmSync('dist', { recursive: true, force: true });
// nodenext makes tsc enforce the explicit .js extensions that node's ES module loader requires.
execSync('tsc -p tsconfig.build.json --noEmit false --declaration --rootDir src --outDir dist --module nodenext '
         + '--moduleResolution nodenext', { stdio: 'inherit' });
for (const file of globSync('dist/**/*.js'))
    writeFileSync(file, markPureCalls(readFileSync(file, 'utf8')));
