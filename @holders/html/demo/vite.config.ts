import { defineConfig } from 'vite';

import { coreSourceAliases } from '../../../scripts/coreSourceAliases.js';

// The demo runs from core's sources, so it needs no build.
export default defineConfig({
    resolve: { alias: coreSourceAliases },
});
