// Code checks for this project. Run: npm run check   Fix the easy ones: npm run fix
// Errors stop a save. Warnings are worth a look: the CSS value check is sometimes wrong about new features.
// Not covered: JavaScript written inside an HTML file. Keep scripts in their own files.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import js from '@eslint/js';
import css from '@eslint/css';
import globals from 'globals';

const skip = /(^|\/)(node_modules|dist|vendor|test|tests|\.[^/]+)(\/|$)/;
const pages = readdirSync('.', { recursive: true }).map((f) => f.split(path.sep).join('/')).filter((f) => f.endsWith('.html') && !skip.test(f));

// Plain pages load several <script> files that share names. Collect the shared names so ESLint can
// tell a real typo from something another file provides, and stop if two files on one page declare
// the same name, which breaks the page.
const classic = new Set();
const shared = {};
for (const page of pages) {
  const owner = new Map();
  for (const [, attributes] of readFileSync(page, 'utf8').matchAll(/<script\b([^>]*)>/gi)) {
    const src = /\bsrc\s*=\s*["']?([^"'\s>]+)/i.exec(attributes)?.[1].split(/[?#]/)[0];
    if (!src || /^(https?:)?\/\//.test(src) || /\btype\s*=\s*["']?module/i.test(attributes)) continue;
    const file = path.posix.join(src.startsWith('/') ? '.' : path.posix.dirname(page), src);
    let code;
    try { code = readFileSync(file, 'utf8'); } catch { throw new Error(`${page} loads ${src}, which does not exist`); }
    classic.add(file);
    const add = (name, once) => {
      if (once && owner.has(name) && owner.get(name) !== file) throw new Error(`"${name}" is declared in both ${owner.get(name)} and ${file}, which breaks ${page}`);
      if (once) owner.set(name, file);
      shared[name] = 'writable';
    };
    for (const [, kind, name] of code.matchAll(/^(const|let|var|class|(?:async )?function\*?) +([\w$]+)/gm)) add(name, /const|let|class/.test(kind));
    for (const [, name] of code.matchAll(/\b(?:window|globalThis|self|root)\.([\w$]+) *= /g)) add(name, false);
    for (const [, names] of code.matchAll(/^(?:const|let|var) +[{[]([^}\]]*)[}\]]/gm)) {
      for (const part of names.split(',')) {
        const name = part.split(':').pop().split('=')[0].replace('...', '').trim();
        if (name) add(name, false);
      }
    }
  }
}

const rules = {
  ...js.configs.recommended.rules,
  eqeqeq: ['error', 'always', { null: 'ignore' }],
  'no-var': 'error',
  'prefer-const': ['error', { destructuring: 'all' }],
  'no-eval': 'error',
  'no-implied-eval': 'error',
  'no-new-func': 'error',
  'no-self-compare': 'error',
  'no-throw-literal': 'error',
  'no-unmodified-loop-condition': 'error',
  'array-callback-return': 'error',
  'no-await-in-loop': 'warn',
  'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none' }],
  'no-redeclare': ['error', { builtinGlobals: false }],
  'no-empty': ['error', { allowEmptyCatch: true }],
};

export default [
  { ignores: ['node_modules/', 'dist/', 'vendor/', '**/*.min.js'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  { files: ['**/*.js'], languageOptions: { sourceType: 'module', globals: globals.browser }, rules },
  ...(classic.size ? [{
    files: [...classic],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...shared, module: 'writable', require: 'readonly' } },
    rules: { 'no-unused-vars': ['error', { vars: 'local', args: 'after-used', caughtErrors: 'none' }] },
  }] : []),
  { files: ['test/**/*.js', '**/*.test.js'], languageOptions: { sourceType: classic.size ? 'commonjs' : 'module', globals: globals.node } },
  { files: ['**/*.mjs'], languageOptions: { sourceType: 'module', globals: globals.node }, rules },
  {
    files: ['**/*.css'],
    plugins: { css },
    language: 'css/css',
    languageOptions: { tolerant: true },
    rules: {
      'css/no-duplicate-imports': 'error',
      'css/no-duplicate-keyframe-selectors': 'error',
      'css/no-empty-blocks': 'error',
      'css/no-invalid-at-rules': 'error',
      'css/no-invalid-properties': ['warn', { allowUnknownVariables: true }],
      'css/font-family-fallbacks': 'warn',
    },
  },
];
