import { defineConfig } from 'vite';

import { keepWidgetRegistrations } from '../../../scripts/keepWidgetRegistrations.js';
import { workspaceSourceAliases } from '../../../scripts/workspaceSourceAliases.js';

// Runs from the sources of @loyc/hydral and @loyc/hydral-html, so it needs no build.
export default defineConfig({
    plugins: [keepWidgetRegistrations()],
    resolve: { alias: workspaceSourceAliases },
});
