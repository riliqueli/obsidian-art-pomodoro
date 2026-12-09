import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const i18nSrc = fs.readFileSync(path.join(root, 'src', 'i18n.js'), 'utf8').replace(/\r\n/g, '\n');
const mainSrc = fs.readFileSync(path.join(root, 'src', 'main.js'), 'utf8').replace(/\r\n/g, '\n');

const requireLine = "const { detectLocale, createTranslator } = require('./i18n');";
if (!mainSrc.includes(requireLine)) {
  throw new Error('Could not find ./i18n require marker in src/main.js');
}

const inlinedI18n = [
  'const { detectLocale, createTranslator } = (() => {',
  '  const module = { exports: {} };',
  '  const exports = module.exports;',
  i18nSrc.replace(/^'use strict';\n?/, ''),
  '  return module.exports;',
  '})();',
].join('\n');

const bundle = mainSrc.replace(requireLine, () => inlinedI18n);
const outPath = path.join(root, 'main.js');
fs.writeFileSync(outPath, bundle, 'utf8');

// Verify generated bundle parses cleanly in Node.js
execFileSync(process.execPath, ['--check', outPath], { stdio: 'inherit' });
console.log(`Built ${outPath} (${Buffer.byteLength(bundle, 'utf8')} bytes)`);
