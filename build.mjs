import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const ORDER = ['core.js', 'views.js', 'sheets.js', 'app.js'];

function read(name) {
  const file = path.join(SRC, name);
  if (!fs.existsSync(file)) throw new Error(`缺少文件: ${file}`);
  return fs.readFileSync(file, 'utf8');
}

let html = read('index.html');
if (!html.includes('<!--STYLE-->') || !html.includes('<!--SCRIPT-->')) {
  throw new Error('index.html 缺少 <!--STYLE--> 或 <!--SCRIPT--> 占位符');
}
const css = read('styles.css').trim();
const js = ORDER.map(name => `/* ===== ${name} ===== */\n${read(name).trim()}`).join('\n\n');
html = html.replace('<!--STYLE-->', () => `<style>\n${css}\n</style>`);
html = html.replace('<!--SCRIPT-->', () => `<script>\n${js}\n</script>`);

fs.mkdirSync(DIST, { recursive: true });
const out = path.join(DIST, 'index.html');
fs.writeFileSync(out, html, 'utf8');
console.log(`built ${out}  (${(fs.statSync(out).size / 1024).toFixed(1)} KB)`);
