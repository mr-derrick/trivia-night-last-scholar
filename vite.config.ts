import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function collectDistFiles(dir: string, baseDir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const urls: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      urls.push(...collectDistFiles(full, baseDir));
    } else if (entry.isFile()) {
      const rel = './' + path.relative(baseDir, full).replace(/\\/g, '/');
      if (rel === './sw.js' || rel.endsWith('.map')) continue;
      urls.push(rel);
    }
  }
  return urls;
}

function pwaPrecachePlugin(): Plugin {
  return {
    name: 'pwa-precache-manifest',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const files = collectDistFiles(distDir, distDir).sort();
      const precacheUrls = Array.from(new Set(['./', ...files]));
      const cacheName = `last-scholar-${Date.now()}`;

      let swContent = fs.readFileSync(swPath, 'utf-8');
      swContent = swContent.replace(
        /const CACHE_NAME = ['"][^'"]+['"];/,
        `const CACHE_NAME = '${cacheName}';`
      );
      swContent = swContent.replace(
        /const PRECACHE_URLS = \[[\s\S]*?\];/,
        `const PRECACHE_URLS = ${JSON.stringify(precacheUrls, null, 2)};`
      );
      fs.writeFileSync(swPath, swContent, 'utf-8');
    }
  };
}

export default defineConfig({
  plugins: [react(), pwaPrecachePlugin()],
  server: {
    proxy: {
      '/api': 'http://localhost:3456',
      '/ws': {
        target: 'ws://localhost:3456',
        ws: true
      }
    }
  }
});
