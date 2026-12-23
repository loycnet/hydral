import { defineConfig } from 'vite';

import { keepWidgetRegistrations } from '../../../scripts/keepWidgetRegistrations.js';
import { workspaceSourceAliases } from '../../../scripts/workspaceSourceAliases.js';

// Runs from @loyc/hydral and @loyc/hydral-html sources directly, so it needs no build.
export default defineConfig({
    plugins: [keepWidgetRegistrations()],
    resolve: { alias: workspaceSourceAliases },
});
