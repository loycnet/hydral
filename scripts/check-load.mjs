// Loads each built package the way a consumer would, through the "exports" map in its
// package.json: once with `import` (the ES module build) and once with `require` (the CommonJS
// build). `npm test` cannot catch a broken "exports" map or build, because vitest compiles the
// sources directly. Run `npm run build` first.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const expectedFunctions = {
    '@holders/core': ['hold', 'holdValue', 'holdProp'],
    '@holders/core/css': ['StyleEngine', 'parseSelector'],
    '@holders/html': ['TextBox', 'CheckBox', 'Slider'],
};

for (const [packageName, functionNames] of Object.entries(expectedFunctions)) {
    const loaded = { import: await import(packageName), require: require(packageName) };
    for (const [how, module] of Object.entries(loaded)) {
        for (const name of functionNames) {
            assert.equal(typeof module[name], 'function', `${how} '${packageName}' should give ${name}`);
        }
    }
}
assert.equal(require('@holders/core').hold(7).get(), 7, 'the CommonJS build should work, too');

console.log(`check-load: ${Object.keys(expectedFunctions).join(', ')} load with import and require`);
