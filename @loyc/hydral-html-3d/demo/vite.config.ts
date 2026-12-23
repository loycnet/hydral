import { defineConfig } from 'vite';

import { workspaceSourceAliases } from '../../../scripts/workspaceSourceAliases.js';

// Runs from @loyc/hydral and @loyc/hydral-html sources directly, so it needs no build.
export default defineConfig({
    resolve: { alias: workspaceSourceAliases },
});
