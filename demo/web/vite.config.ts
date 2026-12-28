import { defineConfig } from 'vite';

import { keepWidgetRegistrations } from '../../scripts/keepWidgetRegistrations.js';
import { nativeOnWeb } from '../../scripts/nativeOnWeb.js';

// The demo runs from workspace sources, so it needs no build.
export default defineConfig({
    plugins: [keepWidgetRegistrations()],
    ...nativeOnWeb,
});
