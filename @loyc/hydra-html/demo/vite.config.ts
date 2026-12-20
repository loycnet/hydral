import { defineConfig } from 'vite';

import { workspaceSourceAliases } from '../../../scripts/workspaceSourceAliases.js';

// The demo runs from workspace sources, so it needs no build.
export default defineConfig({
    resolve: { alias: workspaceSourceAliases },
});
