import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * CJK display font, subset to exactly the characters the site uses.
 * Scans src/ for CJK characters and asks Google Fonts for only those glyphs
 * (a few KB instead of several MB). Add a word anywhere in src/ and it is included.
 */
function cjkSubsetFont(): Plugin {
  const CJK = /[　-〿㐀-䶿一-鿿豈-﫿]/gu;
  const scan = (dir: string, out: Set<string>) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) scan(p, out);
      else if (/\.(tsx?|css)$/.test(name)) for (const ch of readFileSync(p, 'utf8').match(CJK) ?? []) out.add(ch);
    }
    return out;
  };
  return {
    name: 'cjk-subset-font',
    transformIndexHtml() {
      const chars = [...scan(join(process.cwd(), 'src'), new Set<string>())].sort().join('');
      const href = `https://fonts.googleapis.com/css2?family=Noto+Serif+TC:wght@900&text=${encodeURIComponent(chars)}&display=swap`;
      return [
        { tag: 'link', attrs: { rel: 'preconnect', href: 'https://fonts.googleapis.com' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'stylesheet', href }, injectTo: 'head' },
      ];
    },
  };
}

export default defineConfig({
  plugins: [react(), cjkSubsetFont()],
  build: {
    target: 'es2020',
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined;
          if (/[\\/](gsap|@gsap|lenis)[\\/]/.test(id)) return 'motion';
          if (/[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return 'react';
          return undefined;
        },
      },
    },
  },
});
