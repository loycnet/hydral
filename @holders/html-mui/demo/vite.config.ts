import { defineConfig } from 'vite';

import { workspaceSourceAliases } from '../../../scripts/workspaceSourceAliases.js';

// Runs from the sources of @holders/core and @holders/html, so it needs no build.
export default defineConfig({
    resolve: { alias: workspaceSourceAliases },
});
