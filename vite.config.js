import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import i18n from './scripts/i18n-babel.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, 'web');
// Eén plek voor het versienummer: package.json
const { version } = JSON.parse(fs.readFileSync(path.join(here, 'package.json'), 'utf8'));

// Engels staat naast het Nederlands: zie web/src/lib/lang.js
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/en.json'), 'utf8'));

export default defineConfig({
  root,
  plugins: [react({ include: /\.(jsx?|mjs)$/, exclude: /node_modules/, babel: { plugins: [[i18n, { catalog }]] } })],
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: {
    outDir: path.join(root, 'dist'),
    emptyOutDir: true,
    chunkSizeWarningLimit: 900,
  },
});
