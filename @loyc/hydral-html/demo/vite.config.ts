import { defineConfig } from 'vite';

import { keepWidgetRegistrations } from '../../../scripts/keepWidgetRegistrations.js';
import { workspaceSourceAliases } from '../../../scripts/workspaceSourceAliases.js';

// The demo runs from workspace sources, so it needs no build.
export default defineConfig({
    plugins: [keepWidgetRegistrations()],
    resolve: { alias: workspaceSourceAliases },
});
