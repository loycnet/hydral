import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// npx vite manual/src/hydra3d/dev, in the repository's root
export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    server: { port: Number(process.env.PORT) || 5391, strictPort: true, hmr: false, fs: { strict: false } },
    cacheDir: fileURLToPath(new URL('../../../../node_modules/.vite-hydra3d', import.meta.url)),
});
