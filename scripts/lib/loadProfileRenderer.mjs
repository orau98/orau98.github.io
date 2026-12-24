import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';

// Bundle the same JSX and production environment as the browser. The server
// bundle and its lazy chunks are temporary build inputs, never Pages assets.
export async function loadProfileRenderer() {
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const directory = fs.mkdtempSync(path.join(root, 'node_modules', '.profile-render-'));
  const dispose = () => fs.rmSync(directory, { recursive: true, force: true });
  try {
    await build({
      root,
      configFile: false,
      logLevel: 'error',
      publicDir: false,
      plugins: [react()],
      resolve: { dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom'] },
      ssr: { noExternal: ['react-router', 'react-router-dom'] },
      build: {
        ssr: path.join(root, 'scripts/profileFirstPaint.jsx'),
        outDir: directory,
        rollupOptions: { output: { entryFileNames: 'profile.mjs' } },
      },
    });
    const { renderProfileFirstPaint } = await import(pathToFileURL(path.join(directory, 'profile.mjs')));
    return { renderProfileFirstPaint, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
