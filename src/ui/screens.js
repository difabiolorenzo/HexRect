// Écrans hors partie : titre, nouvelle partie, informations, règles, réglages.
import { LEVELS } from '../ai/levels.js';
import { SIZES, DEFAULTS } from './settings.js';
import { MIN_PLAYERS, MAX_PLAYERS, VERSION } from '../engine/index.js';
import { esc } from '../render/map.js';

const opt = (value, label, current) => `<option value="${value}"${value === current ? ' selected' : ''}>${label}</option>`;

// Rosace de la carte, tracée une fois derrière l'emblème.
const ROSACE =
  `<svg class="trace" viewBox="-310 -310 620 620" aria-hidden="true" focusable="false">` +
  `<circle r="300" pathLength="1"/><polygon points="0,-300 260,150 -260,150" pathLength="1"/><polygon points="0,300 -260,-150 260,-150" pathLength="1"/>` +
  `<rect x="-212" y="-212" width="424" height="424" pathLength="1"/></svg>`;

/** Leçons : en tête du menu tant qu'aucune n'a été ouverte, puis parmi les autres choix. */
const lessonButton = (cls) => `<button type="button" class="${cls}" data-action="lesson" data-lesson="1">Apprendre à jouer</button>`;

export const titleScreen = ({ canResume, settings = DEFAULTS }) =>
  `<section class="ecran ecran-titre" aria-labelledby="t"><div class="embleme">${ROSACE}<img src="src/assets/icon.svg" alt="" width="160" height="160" /></div><h1 id="t" tabindex="-1" class="title-xl">HexRect</h1>` +
  `<p class="sous-titre">Vingt-deux vagues, une île, un seul vainqueur.</p>` +
  (settings.lessonSeen ? '' : `<p class="aide">Première partie ? Commencez par les leçons.</p>`) +
  `<div class="menu">${settings.lessonSeen ? '' : lessonButton('finir')}<button type="button" class="${settings.lessonSeen ? 'finir' : 'secondaire'}" data-action="screen" data-screen="partie">Nouvelle partie</button>` +
  `<button type="button" class="secondaire" data-action="resume"${canResume ? '' : ' disabled'}>Reprendre</button>` +
  (settings.lessonSeen ? lessonButton('secondaire') : '') +
  `<button type="button" class="secondaire" data-action="screen" data-screen="settings">Réglages</button></div></section>` +
  `<button type="button" class="secondaire bouton-info" data-action="screen" data-screen="info" aria-label="Informations et règles"><span aria-hidden="true">i</span></button>`;

// Schéma de la coupure : un bloc de cinq cases tenu par sa case de liaison (losange).
const hex = (k) => `<polygon points="20,2 38,13 38,35 20,46 2,35 2,13" transform="translate(${k * 38} 0)" style="fill:var(--house-2);stroke:var(--surface);stroke-width:2"/>`;
const CUT_DIAGRAM =
  `<figure class="schema"><svg viewBox="0 0 192 48" role="img" aria-label="Bloc de cinq cases en ligne ; la case du milieu porte un losange doré : c’est la liaison.">` +
  `${[0, 1, 2, 3, 4].map(hex).join('')}<path d="M96 14l9 10-9 10-9-10z" style="fill:var(--gold);stroke:var(--surface);stroke-width:2"/></svg>` +
  `<figcaption>Prenez la case au losange : le bloc est coupé en deux.</figcaption></figure>`;

// Raccourcis : dans les règles et dans les informations.
const KEYBOARD = `<h2>Clavier</h2><p>Tab entre dans la carte ; les flèches passent d’une case à l’autre ; Entrée ou Espace touche la case. 1, 2, 3 : les trois ordres (Recrue, Ferme, Tour, ou Assaut, Village, Fort). F : finir la vague. Z : annuler la dernière action du tour. Échap : désarmer l’ordre ou lâcher l’unité.</p>`;

export const rulesScreen = ({ standalone = false } = {}) =>
  `<section class="ecran ecran-texte" aria-labelledby="r"><h1 id="r" tabindex="-1" class="title-panel">Règles</h1>` +
  `<p>Deux jeux de règles, au choix avant la partie : Blocs, décrit d’abord, et Conseil, plus rapide, décrit ensuite. Départs et équipes sont communs.</p>` +
  `<h2>But</h2><p>Garder une capitale et le plus de cases à la fin de la vague 22, ou rester le dernier ordre en vie.</p>` +
  `<h2>Départ et équipes</h2><p>De 2 à 6 équipes : vous et 1 à 5 ordres adverses, chacun pour soi.</p><p>Bases : chaque ordre a une capitale, 4 cases et un Apprenti ; le reste de l’île est libre.</p><p>Répartition : toutes les cases sont partagées au hasard, à parts égales. Personne n’a d’unité, et chaque groupe de 2 cases ou plus a sa capitale et sa caisse. Pour compenser l’avantage de jouer tôt, les premiers ordres commencent avec quelques caisses vides.</p>` +
  `<h2>Blocs et caisse</h2><p>Vos cases connectées forment un bloc, avec une capitale et une caisse (60 pièces au plus).</p><p>Chaque case rapporte 1 pièce, chaque ferme 4 de plus. Les unités et les tours coûtent un entretien à chaque vague.</p><p>Si la caisse ne suffit pas, c’est la faillite : la caisse tombe à 0 et l’unité la plus forte disparaît.</p>` +
  `<h2>Unités et combat</h2><p>Apprenti, Adepte, Maître, Grand Maître : rangs 1 à 4. Une unité se déplace librement dans son bloc et attaque une fois par vague une case qui touche le bloc.</p><p>Il faut une force strictement supérieure à la défense : le plus fort entre l’unité, la capitale (1) ou la tour (2) sur la case et ses voisines, multiplié par le coefficient de la vague.</p><p>Deux unités fusionnent jusqu’au rang 4.</p>` +
  `<h2>Coupure</h2><p>Prendre une case de liaison (losange doré) coupe un bloc ennemi : le morceau sans capitale en reçoit une neuve, à caisse vide. Un bloc d’une seule case n’a pas de capitale et ses unités désertent.</p>` +
  CUT_DIAGRAM +
  `<h2>Phases</h2><p>Phase 1 (vagues 1 à 7) : entretien +20 %, défense −10 %. Phase 2 (8 à 14) : entretien normal, défense +20 %. Phase 3 (15 à 21) : entretien −10 %, défense normale. Finale (22) : entretien +50 %, défense −20 % ; la cascade purge les blocs en déficit pendant 3 tours, puis le classement tranche : les ordres en faillite passent derrière les autres, puis le plus de cases l’emporte.</p>` +
  `<h2>Règles « Conseil »</h2><p>Ni unité, ni bloc, ni entretien : une seule bourse, et tout s’achète. Le but est d’être le dernier ordre en vie, ou d’avoir le plus de cases à la fin de la vague 22.</p>` +
  `<p>Revenu : 1 pièce par case et par vague, 3 avec un village. À la première vague, les premiers à jouer touchent moins.</p>` +
  `<p>Assaut : touchez une case voisine pour lui retirer 1 point de résistance. Une case libre en a 1, une case occupée 2, une case fortifiée 4. À zéro, elle est à vous. Les points perdus ne reviennent pas, et le hasard n’intervient jamais.</p>` +
  `<p>Un assaut coûte 1 pièce, puis 1 de plus tous les 4 assauts du même tour. Un village coûte 2 pièces et reste debout quand la case est prise. Un fort coûte 3 pièces et disparaît avec la prise.</p>` +
  KEYBOARD +
  (standalone
    ? `<a class="secondaire lien" href="index.html">Jouer à HexRect</a>`
    : `<button type="button" class="secondaire" data-action="screen" data-screen="info">Retour</button>`) +
  `</section>`;

/** Écran « Nouvelle partie » : tous les choix qui valent pour la partie à créer, puis le lancement. */
export const newGameScreen = (s) =>
  `<section class="ecran ecran-partie" aria-labelledby="p"><h1 id="p" tabindex="-1" class="title-panel">Nouvelle partie</h1>` +
  `<form class="reglages" data-form="partie">` +
  `<label>Règles<select name="rules">${opt('blocs', 'Blocs : unités, caisses et entretien', s.rules)}${opt('conseil', 'Conseil : une bourse, assauts et bâtiments', s.rules)}</select></label>` +
  `<label>Départ<select name="mode">${opt('classique', 'Bases : un camp chacun, îles libres', s.mode)}${opt('repartition', 'Répartition : toute la carte partagée', s.mode)}</select></label>` +
  `<label>Équipes<select name="players">${Array.from({ length: MAX_PLAYERS - MIN_PLAYERS + 1 }, (_, k) => k + MIN_PLAYERS).map((n) => opt(n, `${n} équipes (vous contre ${n - 1} IA)`, s.players)).join('')}</select></label>` +
  `<label>Difficulté des ordres adverses<select name="level">${Object.keys(LEVELS).map((k) => opt(k, k[0].toUpperCase() + k.slice(1), s.level)).join('')}</select></label>` +
  `<label>Graine de la carte (vide = au hasard)<input name="seed" inputmode="numeric" pattern="[0-9]*" value="${String(s.seed).replace(/"/g, '')}" /><small class="aide">Même graine = même carte. Pour rejouer ou partager une partie.</small></label>` +
  `<label>Taille de la carte<select name="size">${opt('auto', 'Automatique (selon l’écran)', s.size)}${Object.entries(SIZES).map(([k, [c, l]]) => opt(k, `${k[0].toUpperCase() + k.slice(1)} (${c} × ${l})`, s.size)).join('')}</select></label>` +
  `</form><div class="actions"><button type="button" class="secondaire" data-action="screen" data-screen="title">Retour</button>` +
  `<button type="button" class="finir" data-action="new-game">Lancer la partie</button></div></section>`;

/** Bouton « i » du menu : règles, clavier et version. */
export const infoScreen = () =>
  `<section class="ecran ecran-texte" aria-labelledby="i"><h1 id="i" tabindex="-1" class="title-panel">Informations</h1>` +
  `<div class="menu"><button type="button" class="secondaire" data-action="screen" data-screen="rules">Règles du jeu</button></div>` +
  KEYBOARD +
  `<p class="aide">HexRect, version ${VERSION}</p>` +
  `<div class="actions"><button type="button" class="secondaire" data-action="screen" data-screen="title">Retour</button></div></section>`;

/** Réglages valables partout, puis l'import. `message` : fichier refusé. */
export const settingsScreen = (s, message = '') =>
  `<section class="ecran ecran-texte" aria-labelledby="s"><h1 id="s" tabindex="-1" class="title-panel">Réglages</h1>` +
  `<p class="aide">Enregistrés automatiquement.</p>` +
  `<form class="reglages" data-form="settings">` +
  `<label><span>Volume des sons : <output>${s.volume}</output> %</span><input type="range" name="volume" min="0" max="100" step="5" value="${s.volume}" aria-label="Volume des sons" /></label>` +
  `<label class="case"><input type="checkbox" name="music"${s.music ? ' checked' : ''} /> Musique discrète</label>` +
  `<label class="case"><input type="checkbox" name="reducedMotion"${s.reducedMotion ? ' checked' : ''} /> Mouvement réduit</label>` +
  `<label class="case"><input type="checkbox" name="tutorial"${s.tutorial ? ' checked' : ''} /> Conseils des premières vagues</label>` +
  `</form><h2>Sauvegarde</h2><div class="menu"><button type="button" class="secondaire" data-action="import">Importer une partie</button>` +
  `<input type="file" class="sr" accept=".json,application/json" data-import tabindex="-1" aria-label="Fichier de partie à importer" />` +
  `<p class="erreur" role="alert">${esc(message)}</p></div>` +
  `<div class="actions"><button type="button" class="secondaire" data-action="screen" data-screen="title">Retour</button></div></section>`;
