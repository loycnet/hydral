import { defineConfig } from 'vite';

import { workspaceSourceAliases } from '../../../scripts/workspaceSourceAliases.js';

// Runs from @loyc/hydra and @loyc/hydra-html sources directly, so it needs no build.
export default defineConfig({
    resolve: { alias: workspaceSourceAliases },
});
