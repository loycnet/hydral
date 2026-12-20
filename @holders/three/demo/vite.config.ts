import { defineConfig } from 'vite';

import { workspaceSourceAliases } from '../../../scripts/workspaceSourceAliases.js';

// Runs from @holders/core and @holders/html sources directly, so it needs no build.
export default defineConfig({
    resolve: { alias: workspaceSourceAliases },
});
