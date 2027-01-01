// Réglages du joueur, conservés dans le navigateur (localStorage) quand il est disponible.
import { LEVELS } from '../ai/levels.js';
import { MODES, RULES, MIN_PLAYERS, MAX_PLAYERS } from '../engine/index.js';

export const DEFAULTS = { level: 'normal', seed: '', size: 'auto', reducedMotion: false, tutorial: true, volume: 50, music: false, rules: 'blocs', mode: 'classique', players: 4, lessonSeen: false };
export const SIZES = { petite: [9, 8], moyenne: [11, 10], grande: [13, 12] };
/** Carte « automatique » : assez petite pour des îles de 48 px au moins (design system : 7 × 9 sur téléphone, 12 × 13 sur ordinateur). */
export const AUTO_SIZES = { portrait: [7, 9], paysage: [9, 7], pliable: [9, 10], tablette: [11, 12], ordinateur: [12, 13] };

export const sizeFor = (settings, format) => (settings.size === 'auto' ? AUTO_SIZES[format] : SIZES[settings.size]) ?? SIZES.moyenne;
const KEY = 'hexrect.settings';

export function loadSettings(storage = globalThis.localStorage) {
  try {
    const s = { ...DEFAULTS, ...JSON.parse(storage?.getItem(KEY) ?? '{}') };
    if (!Object.hasOwn(LEVELS, s.level)) s.level = DEFAULTS.level;
    if (!RULES.includes(s.rules)) s.rules = DEFAULTS.rules;
    if (!MODES.includes(s.mode)) s.mode = DEFAULTS.mode;
    if (!Number.isInteger(s.players) || s.players < MIN_PLAYERS || s.players > MAX_PLAYERS) s.players = DEFAULTS.players;
    s.lessonSeen = s.lessonSeen === true; // leçons déjà ouvertes : l'écran titre ne les met plus en avant
    return s;
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* stockage indisponible : les réglages valent pour la session */
  }
}

/** Graine saisie (entier ≥ 1) ou graine tirée au hasard. */
export function seedFrom(settings, random = Math.random) {
  const n = Math.floor(Number(settings.seed));
  return Number.isFinite(n) && n > 0 ? n : 1 + Math.floor(random() * 2147483646);
}
