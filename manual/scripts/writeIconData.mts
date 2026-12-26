// Writes what the icon page shows, a file of icons (`IconEntry[]`) for each icon package, in
// generated/static/icon-data, which Docusaurus serves.
import { mkdirSync, writeFileSync } from 'node:fs';

import { iconPackages, readIcons } from './readIcons.js';

const folder = new URL('../generated/static/icon-data/', import.meta.url);
mkdirSync(folder, { recursive: true });
for (const name of iconPackages) {
    const icons = readIcons(name);
    writeFileSync(new URL(`${name}.json`, folder), JSON.stringify(icons));
    console.log(`Wrote the ${icons.length} icons of @loyc/${name}`);
}
