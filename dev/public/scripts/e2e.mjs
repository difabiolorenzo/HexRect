// Joue dev/public/tests/e2e.html dans un Chrome sans fenêtre et rend son verdict. Usage : npm run e2e
// Chrome est cherché aux emplacements habituels ; sinon, donner son chemin dans la variable CHROME.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PORT = 8099;
const LIMIT_MS = 120000;
const chrome = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => p && existsSync(p));
if (!chrome) {
  console.error('Chrome introuvable. Donner son chemin dans CHROME, ou lancer npm start et ouvrir http://localhost:8080/dev/public/tests/e2e.html.');
  process.exit(1);
}

const profile = mkdtempSync(join(tmpdir(), 'hexrect-e2e-'));
const server = spawn(process.execPath, [fileURLToPath(new URL('../../../scripts/serve.mjs', import.meta.url)), String(PORT)], { stdio: ['ignore', 'pipe', 'inherit'] });
let browser = null;
let output = '';
let ended = false;

function end(code, message) {
  if (ended) return;
  ended = true;
  clearTimeout(limit);
  console.log(message);
  server.kill();
  // Sous Windows, kill() laisserait vivre les processus fils de Chrome.
  if (browser && process.platform === 'win32') spawnSync('taskkill', ['/pid', String(browser.pid), '/t', '/f']);
  else browser?.kill();
  const clean = () => {
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      /* profil temporaire encore verrouillé : sans conséquence */
    }
    process.exit(code);
  };
  if (browser && browser.exitCode === null && browser.signalCode === null) browser.once('exit', clean);
  else clean();
}
const limit = setTimeout(() => end(1, `Aucun verdict après ${LIMIT_MS / 1000} s.\n${output}`), LIMIT_MS);

server.once('exit', () => end(1, `Le serveur s'est arrêté (port ${PORT} déjà pris ?).`));
server.stdout.once('data', () => {
  // La page écrit son verdict dans la console, que Chrome recopie sur sa sortie d'erreur.
  browser = spawn(chrome, [
    '--headless=new', '--enable-logging=stderr', '--no-first-run', `--user-data-dir=${profile}`,
    ...(process.env.CI ? ['--no-sandbox'] : []), `http://localhost:${PORT}/dev/public/tests/e2e.html`,
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  browser.once('error', (err) => end(1, err.message));
  browser.once('exit', () => end(1, `Chrome s'est arrêté sans verdict.\n${output}`));
  browser.stderr.setEncoding('utf8').on('data', (text) => {
    output += text;
    const verdict = output.match(/E2E: (PASS|FAIL)[^]*?E2E-FIN/);
    if (verdict) end(verdict[1] === 'PASS' ? 0 : 1, verdict[0].replace('E2E-FIN', '').trim());
  });
});
