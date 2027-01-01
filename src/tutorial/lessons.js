// Leçons courtes sur de petites cartes fixes. Données et suivi pur (aucun DOM) ; le contrôleur
// (src/ui/game.js) envoie des signaux et affiche la consigne de l'étape en cours.
// Consignes courtes : elles doivent tenir sur un téléphone tenu en largeur (320 px de haut).
// Contexte des cases marquées (`hint`) : { state, selected, armed }.
// Signal : { type: 'select', cell } | { type: 'action', action, ok, events, state (avant l'action) } | { type: 'finish' }.
import { emptyState } from '../engine/index.js';

/** Cases de vos unités, dans l'ordre de la carte ; `unitCell` : la première. */
const unitCells = (state) => state.cells.flatMap((c, i) => (c.owner === 1 && c.unit ? [i] : []));
const unitCell = (state) => unitCells(state)[0] ?? null;
const happened = (s, type) => s.type === 'action' && s.ok && s.events.some((e) => e.type === type);
const took = (s, victim) => s.type === 'action' && s.ok && s.events.some((e) => e.type === 'prise' && (victim === undefined || e.victim === victim));

/**
 * Leçon 1, carte 6 × 5 (indice = ligne × 6 + colonne).
 * Vous : capitale 13, cases 7 et 14, un Apprenti en 7. Ennemi : 15, tour 16, capitale 22 (défense 2 × 0,9 = 1,8).
 * Case libre à prendre : 8 (elle touche votre bloc, défense 0).
 */
function lesson1Start() {
  const s = emptyState(6, 5, 1, 2);
  s.mode = 'classique';
  for (const i of [0, 5, 11, 24, 29]) s.cells[i].hole = true;
  for (const i of [7, 13, 14]) s.cells[i].owner = 1;
  for (const i of [15, 16, 22]) s.cells[i].owner = 2;
  Object.assign(s.cells[13], { building: 'capitale', cash: 10 });
  Object.assign(s.cells[22], { building: 'capitale', cash: 0 });
  s.cells[16].building = 'tour';
  s.cells[7].unit = { rank: 1, attacked: false };
  return s;
}

/**
 * Leçon 2, même île que la leçon 1. Vous : capitale 13, cases 7, 8 et 14, un Apprenti en 7, caisse 20.
 * Ennemi : 15, tour 16, capitale 22. Recrue en 14, fusion des deux Apprentis, puis prise de 15 (2 > 1,8).
 */
function lesson2Start() {
  const s = lesson1Start();
  s.cells[8].owner = 1;
  s.cells[13].cash = 20;
  return s;
}

/** L'autre unité que celle choisie (fusion). */
const otherUnit = ({ state, selected }) => unitCells(state).find((i) => i !== selected) ?? null;

export const LESSONS = [
  {
    id: 1,
    title: 'Bouger et prendre',
    start: lesson1Start,
    retenir: 'Une unité se déplace librement dans son bloc et attaque une fois par vague. La prise exige une force strictement supérieure à la défense.',
    steps: [
      {
        id: 'choisir',
        text: 'Touchez votre Apprenti (case marquée). Sa pastille dorée : il peut encore attaquer.',
        hint: ({ state }) => unitCell(state),
        done: (s) => s.type === 'select',
      },
      {
        id: 'deplacer',
        text: 'Touchez la case marquée : il s’y déplace librement, dans son bloc.',
        hint: ({ selected, state }) => (selected == null ? unitCell(state) : 14),
        done: (s) => happened(s, 'deplacement'),
      },
      {
        id: 'refus',
        text: 'Choisissez-le, puis tentez la case ennemie marquée.',
        hint: ({ selected, state }) => (selected == null ? unitCell(state) : 15),
        done: (s) => s.type === 'action' && !s.ok && s.action?.type === 'move' && s.state.cells[s.action.to]?.owner > 1,
      },
      {
        id: 'prendre',
        text: 'Refusé : la tour défend à 1,8, plus que sa force 1. Prenez la case libre marquée.',
        hint: ({ selected, state }) => (selected == null ? unitCell(state) : 8),
        done: (s) => took(s, 0),
      },
      {
        id: 'finir',
        text: 'Case prise, pastille éteinte : il a attaqué. Touchez « Finir la vague ».',
        hint: () => null,
        done: (s) => s.type === 'finish',
      },
    ],
  },
  {
    id: 2,
    title: 'Recruter et fusionner',
    start: lesson2Start,
    retenir: 'Une recrue coûte 10 pièces. Deux unités fusionnent en additionnant leurs rangs (4 au plus) ; recruter sur une unité monte aussi son rang. Mais l’entretien grimpe vite : 2, 6, 14, puis 30 par vague.',
    steps: [
      {
        id: 'recruter',
        text: 'Touchez « Recrue », puis la case marquée (10 pièces).',
        hint: ({ armed }) => (armed === 'recruit' ? 14 : null),
        done: (s) => happened(s, 'recrue'),
      },
      {
        id: 'fusionner',
        text: 'Touchez un Apprenti, puis l’autre : ils fusionnent en Adepte, rang 2.',
        hint: (ctx) => (ctx.selected == null ? unitCell(ctx.state) : otherUnit(ctx)),
        // Recruter sur l'Apprenti (renfort) mène au même Adepte.
        done: (s) => happened(s, 'fusion') || (happened(s, 'recrue') && s.state.cells[s.action.cell]?.unit),
      },
      {
        id: 'prendre',
        text: 'Avec l’Adepte (force 2), prenez la case marquée : défense 1,8.',
        hint: ({ selected, state }) => (selected == null ? unitCell(state) : 15),
        done: (s) => took(s, 2),
      },
      {
        id: 'finir',
        text: 'Un Adepte coûte 6 par vague, 3 fois un Apprenti. Touchez « Finir la vague ».',
        hint: () => null,
        done: (s) => s.type === 'finish',
      },
    ],
  },
];

export const lessonById = (id) => LESSONS.find((l) => l.id === id) ?? null;
/** Leçon suivante, ou null après la dernière. */
export const nextLesson = (id) => LESSONS[LESSONS.findIndex((l) => l.id === id) + 1] ?? null;

/** Suivi d'une leçon : étapes réussies, dans n'importe quel ordre. */
export const startLesson = (id) => ({ id, done: [] });

/** Étape en cours (la première non réussie), ou null si la leçon est finie. */
export function currentStep(progress) {
  const lesson = lessonById(progress.id);
  const k = lesson.steps.findIndex((st) => !progress.done.includes(st.id));
  return k < 0 ? null : { ...lesson.steps[k], index: k, count: lesson.steps.length };
}

export const isComplete = (progress) => currentStep(progress) === null;

/**
 * Enregistre un signal : toute étape non réussie qu'il valide est cochée (une recrue posée sur l'Apprenti
 * vaut recrue et fusion). « Finir la vague » ne clôt la leçon que si c'est l'étape en cours.
 * Renvoie un nouveau suivi et `changed`.
 */
export function advance(progress, signal) {
  const lesson = lessonById(progress.id);
  const step = currentStep(progress);
  if (!step) return { progress, changed: false };
  const open = lesson.steps.filter((st) => !progress.done.includes(st.id));
  const hits = signal.type === 'finish'
    ? (step.id === 'finir' ? [step] : [])
    : open.filter((st) => st.id !== 'finir' && st.done(signal));
  if (!hits.length) return { progress, changed: false };
  return { progress: { ...progress, done: [...progress.done, ...hits.map((st) => st.id)] }, changed: true };
}

/** Consigne affichée : « Étape 2 sur 5. … ». */
export function instruction(progress) {
  const step = currentStep(progress);
  return step ? `Étape ${step.index + 1} sur ${step.count}. ${step.text}` : '';
}

/** Case à mettre en évidence sur la carte, ou null. */
export function hintCell(progress, ctx) {
  const step = currentStep(progress);
  const cell = step?.hint(ctx);
  return cell == null || cell < 0 ? null : cell;
}
