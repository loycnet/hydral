// Builds the icon package in the current directory (@loyc/hydra-icons or @loyc/hydra-icons-more)
// without tsc, since its modules are data. `import` loads the ES modules of src/icons as they are;
// for `require`, dist/cjs/icons gets the same modules as CommonJS, whose `require` gives
// `{ __esModule: true, default: icon }`, which bundlers turn into a default export. The packages'
// icon.d.ts and icon.d.cts declare the types of every module.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

rmSync('dist', { recursive: true, force: true });
mkdirSync('dist/cjs/icons', { recursive: true });
for (const file of readdirSync('src/icons')) {
    const code = readFileSync(`src/icons/${file}`, 'utf8');
    writeFileSync(`dist/cjs/icons/${file}`, code.replace(/^export default/, 'exports.__esModule=true;exports.default='));
}
// The package says "type": "module", so node treats dist/cjs as CommonJS only because of this
// nested package.json.
writeFileSync('dist/cjs/package.json', '{ "type": "commonjs" }\n');
