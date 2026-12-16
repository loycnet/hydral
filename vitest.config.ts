import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

// Tests import @holders/core by name, as consumers do. The alias points that name at core's
// sources, so tests never depend on a build.
export default defineConfig({
    resolve: {
        alias: { '@holders/core': fileURLToPath(new URL('@holders/core/src/index.ts', import.meta.url)) },
    },
    test: {
        environment: 'jsdom',
        include: ['@holders/*/src/**/*.test.{ts,tsx}'],
    },
});
