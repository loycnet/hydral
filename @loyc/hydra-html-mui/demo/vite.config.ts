import { defineConfig } from 'vite';

import { workspaceSourceAliases } from '../../../scripts/workspaceSourceAliases.js';

// Runs from the sources of @loyc/hydra and @loyc/hydra-html, so it needs no build.
export default defineConfig({
    resolve: { alias: workspaceSourceAliases },
});
