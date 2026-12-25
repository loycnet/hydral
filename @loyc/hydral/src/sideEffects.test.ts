// @vitest-environment node
import { existsSync, globSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test } from 'vitest';

import { registersOnImport } from '../../../scripts/keepWidgetRegistrations.js';

const packages = fileURLToPath(new URL('../../', import.meta.url));

// Otherwise bundlers drop `import '@loyc/hydral/react/dateBox'` from users' apps, and e.DateBox is missing
test.each(globSync('*/package.json', { cwd: packages }))(
    '`sideEffects` in %s lists the modules that register widgets or translations when imported', file => {
        const folder = packages + file.replace('package.json', '');
        const { sideEffects }: { sideEffects: string[] | false } = JSON.parse(readFileSync(packages + file, 'utf8'));
        const listed = (sideEffects || []).map(name => name.replace('./dist/', 'src/').replace(/\.js$/, ''));
        const registering = globSync('src/**/*.{ts,tsx}', { cwd: folder })
            .filter(name => registersOnImport(readFileSync(folder + name, 'utf8')))
            .map(name => name.replace(/\\/g, '/').replace(/\.tsx?$/, ''));
        expect(registering.filter(name => !listed.includes(name))).toEqual([]);
        expect(listed.filter(name => !['.ts', '.tsx'].some(ext => existsSync(folder + name + ext)))).toEqual([]);
    });
