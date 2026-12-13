import fs from 'node:fs';
const publicDir = new URL('../public/', import.meta.url);
export function snapshot(inventory) {
  const html = fs.readFileSync(new URL('index.html', publicDir), 'utf8');
  const css = fs.readFileSync(new URL('style.css', publicDir), 'utf8');
  const js = fs.readFileSync(new URL('app.js', publicDir), 'utf8');
  const safe = JSON.stringify(inventory).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return html.replace(/<link\b(?=[^>]*\brel=["']stylesheet["'])(?=[^>]*\bhref=["']\/style\.css["'])[^>]*>/i, () => `<style>${css}</style>`)
    .replace(/<script\b[^>]*\bsrc=["']\/app\.js["'][^>]*>\s*<\/script>/i, '')
    .replace('</body>', () => `<script>window.SKILL_ATLAS_SNAPSHOT=${safe};</script><script>${js.replace(/<\/script/gi, '<\\/script')}</script></body>`);
}
