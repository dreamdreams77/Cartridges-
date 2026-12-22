#!/usr/bin/env node
/**
 * Turn the Vite build in dist/ into ONE self-contained HTML file in
 * dist-single/index.html: no network, no other files. Handy for playing on a
 * phone, emailing to a friend, or opening straight from a folder (file://).
 *
 *   npm run build && node tools/singlefile.mjs [--embed]
 *
 * --embed  also drops viewport-fit=cover and adds search metadata, for hosts
 *          that show the page inside another app.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const out = join(root, 'dist-single');
const embed = process.argv.includes('--embed');

let html = readFileSync(join(dist, 'index.html'), 'utf8');
// The icons and manifest are separate files, which a single page does not have.
html = html.replace(/<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>\s*/g, '');
// The link preview belongs to the hosted copy, not to a file someone was sent.
html = html.replace(/<!-- The card people see[^>]*-->\s*/, '').replace(/<meta (?:property="og:|name="twitter:)[^>]*>\s*/g, '');

const scripts = [];
html = html.replace(/<script type="module" crossorigin src="\.\/([^"]+)"><\/script>\s*/g, (_, file) => {
  scripts.push(
    readFileSync(join(dist, file), 'utf8')
      .replace(/\/\/# sourceMappingURL=.*$/m, '')
      .replace(/<\/script/gi, '<\\/script'),
  );
  return '';
});
// The script goes at the end of <body> so the canvas exists when it runs.
for (const js of scripts) html = html.replace('</body>', () => `<script type="module">${js}</script>\n</body>`);
html = html.replace(/<link rel="stylesheet" crossorigin href="\.\/([^"]+)">\s*/g, (_, file) => `<style>${readFileSync(join(dist, file), 'utf8')}</style>\n`);

if (embed) {
  html = html.replace(', viewport-fit=cover', '');
  html = html.replace(
    '</title>',
    '</title>\n    <meta name="claude:search" content="A retro pixel-art action adventure game for the browser, played with the keyboard or on-screen touch controls. You find an unlabelled game cartridge in an abandoned studio, step into the world inside it, and explore a small town and a dark forest, talking to the people who still remember it. Similar to classic top-down 16-bit adventure and action RPG games." />',
  );
}

if (/(src|href)="\.?\/?assets\//.test(html)) throw new Error('Some assets were not inlined');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'index.html'), html);
console.log(`dist-single/index.html  ${(html.length / 1024).toFixed(1)} kB`);
