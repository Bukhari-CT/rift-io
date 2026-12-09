import { defineConfig } from 'vite';
import { rmSync } from 'node:fs';
import { resolve } from 'node:path';

// `vite build`              → game only (play.html). public/lab/ (review-lab assets) is not shipped.
// `vite build --mode full`  → game + legacy review lab (index.html + public/lab/).
export default defineConfig(({ mode }) => {
  const full = mode === 'full';
  let outDir = 'dist';
  const input: Record<string, string> = full ? { lab: 'index.html', play: 'play.html' } : { play: 'play.html' };
  return {
    base: './',
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 5100,
      rollupOptions: { input },
    },
    plugins: [{
      name: 'rift-game-only-package',
      apply: 'build' as const,
      configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
      // The lab page links to itself from the game footer; drop that link when the lab is not shipped.
      transformIndexHtml(html) { return full ? html : html.replace(/<a href="\.\/#phase04Review">[^<]*<\/a>/, ''); },
      closeBundle() { if (!full) rmSync(resolve(outDir, 'lab'), { recursive: true, force: true }); },
    }],
  };
});
