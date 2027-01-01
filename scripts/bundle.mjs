// Assemble les modules ES en un seul script classique : le jeu s'ouvre alors par double-clic sur index.html
// (les navigateurs refusent les modules ES chargés depuis file://). Sans dépendance.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const id = (file) => relative(root, file).replaceAll('\\', '/');

function transform(file, src) {
  const names = [];
  const deps = [];
  const req = (spec) => {
    const target = resolve(dirname(file), spec);
    deps.push(target);
    return `__req(${JSON.stringify(id(target))})`;
  };
  let out = src;
  // import { a, b as c } from './x.js';
  out = out.replace(/import\s*\{([^}]*)\}\s*from\s*'([^']+)';?/g, (_, list, spec) =>
    `const {${list.replace(/(\w+)\s+as\s+(\w+)/g, '$1: $2')}} = ${req(spec)};`);
  // export * from './x.js';
  out = out.replace(/export\s*\*\s*from\s*'([^']+)';?/g, (_, spec) => `Object.assign(__exp, ${req(spec)});`);
  // export { a, b } from './x.js';
  out = out.replace(/export\s*\{([^}]*)\}\s*from\s*'([^']+)';?/g, (_, list, spec) =>
    `{ const __m = ${req(spec)}; ${list.split(',').map((s) => s.trim()).filter(Boolean).map((n) => `__exp.${n} = __m.${n};`).join(' ')} }`);
  // export { a, b };
  out = out.replace(/export\s*\{([^}]*)\};?/g, (_, list) => {
    list.split(',').map((s) => s.trim()).filter(Boolean).forEach((n) => names.push(n));
    return '';
  });
  // export const|let|function|class name
  out = out.replace(/^export\s+(const|let|function|class)\s+(\w+)/gm, (_, kind, name) => {
    names.push(name);
    return `${kind} ${name}`;
  });
  if (/^\s*(import|export)\s/m.test(out)) throw new Error(`Syntaxe import/export non gérée dans ${id(file)}`);
  out += `\n${names.map((n) => `__exp.${n} = ${n};`).join('\n')}`;
  return { code: out, deps };
}

export function bundle(entry = join(root, 'src/main.js')) {
  const mods = new Map();
  const visit = (file) => {
    if (mods.has(id(file))) return;
    const { code, deps } = transform(file, readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
    mods.set(id(file), '');
    deps.forEach(visit);
    mods.delete(id(file)); // réinsère après ses dépendances : ordre d'exécution
    mods.set(id(file), code);
  };
  visit(entry);
  const body = [...mods].map(([name, code]) => `__def(${JSON.stringify(name)}, function (__exp, __req) {\n${code}\n});`).join('\n\n');
  return `// Fichier généré par scripts/bundle.mjs : ne pas modifier à la main.
(function () {
'use strict';
const __defs = {};
const __cache = {};
const __def = (name, fn) => { __defs[name] = fn; };
const __req = (name) => {
  if (!__cache[name]) {
    __cache[name] = {};
    __defs[name](__cache[name], __req);
  }
  return __cache[name];
};

${body}

__req(${JSON.stringify(id(entry))});
})();
`;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(join(root, 'dist/hexrect.js'), bundle());
  console.log('dist/hexrect.js généré.');
}
