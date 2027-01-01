import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
// Alpha numbering: 0.<build>.<fix>. Raise it in package.json with every release.
import { version } from './package.json' with { type: 'json' };
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const CSP = "default-src 'self'; script-src 'self' https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://world.openfoodfacts.org https://api.anthropic.com https://generativelanguage.googleapis.com https://api.openai.com https://raw.githubusercontent.com https://accounts.google.com/gsi/ https://health.googleapis.com https://api.web3forms.com; frame-src https://accounts.google.com/gsi/ https://www.youtube-nocookie.com/embed/; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";

const walk = (dir: string): string[] => readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? walk(join(dir, n)) : [join(dir, n)]));

/** Production only: lock the page to its own origin (plus the food database, the three AI services and Google Health) and write the precache list into sw.js. */
function offline(): Plugin {
  let out = 'dist';
  return {
    name: 'offline-shell',
    apply: 'build',
    configResolved: (c) => { out = join(c.root, c.build.outDir); },
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' as const }],
    closeBundle() {
      const files = walk(out).filter((f) => !f.endsWith('sw.js')).sort();
      const template = readFileSync(join(out, 'sw.js'), 'utf8');
      const hash = createHash('sha256').update(template);
      for (const f of files) hash.update(relative(out, f)).update(readFileSync(f));
      const list = ['./', ...files.map((f) => `./${relative(out, f)}`)];
      writeFileSync(join(out, 'sw.js'), template.replace("'__VERSION__'", `'${hash.digest('hex').slice(0, 12)}'`).replace('__FILES__', JSON.stringify(list)));
    },
  };
}

/* The AI coach's moving intro. Off unless VITE_COACH_INTRO=1, so a normal build (and publish.sh) never
   carries it: the Enhanced journey then shows a still portrait with the same voice. The video is
   rendered by pilot/render.sh and relies on models that are not cleared for commercial use. */
const coachOn = process.env.VITE_COACH_INTRO === '1';
function coachIntro(): Plugin {
  return {
    name: 'coach-intro',
    apply: 'build',
    generateBundle() {
      if (!coachOn) return;
      for (const name of ['coach-intro.mp4', 'poster.jpg']) {
        const file = join(import.meta.dirname, 'pilot/out/intro', name);
        if (!existsSync(file)) this.error(`Missing ${file}. Run: sh pilot/render.sh`);
        this.emitFile({ type: 'asset', fileName: `coach/${name}`, source: readFileSync(file) });
      }
    },
  };
}

export default defineConfig(({ command }) => ({
  base: './',
  define: { __COACH_INTRO__: JSON.stringify(coachOn), __VERSION__: JSON.stringify(version), __BUILD__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' ')) },
  plugins: [react(), tailwindcss(), coachIntro(), offline()],
  build: { chunkSizeWarningLimit: 1200 },
}));
