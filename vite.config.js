import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// base: './' keeps asset paths relative so the build works on GitHub Pages or any sub-folder.
// PROTOTYPE branch: index.html is the SaaS product shell (React + Fluent UI 2); planner.html is the 3D planner.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html'), planner: resolve(__dirname, 'planner.html') } } },
});
