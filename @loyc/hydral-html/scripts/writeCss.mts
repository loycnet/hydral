// Compiles src/css/defaults.ts, the head's style sheet, into src/css/defaultCss.ts: `npm run css -w @loyc/hydral-html`
import { writeFileSync } from 'node:fs';

import { compileDefaults } from './compileDefaults.js';

writeFileSync(new URL('../src/css/defaultCss.ts', import.meta.url), compileDefaults());
