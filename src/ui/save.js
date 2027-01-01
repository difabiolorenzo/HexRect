// Sauvegarde d'une partie : format JSON versionné, validation stricte, stockage (localStorage) et fichiers.
import { VERSION, STATE_VERSION, LAST_WAVE, MODES, RULES, MIN_PLAYERS, MAX_PLAYERS } from '../engine/index.js';
import { LEVELS } from '../ai/levels.js';

export const SAVE_KEY = 'hexrect.save';
export const FORMAT = 'hexrect-save';
export const SAVE_VERSION = 2; // 2 : règles de la partie (`state.rules`) ; les parties en version 1 sont refusées

/** Instantané d'une partie à reprendre (tour du joueur 1, partie non terminée). */
export function makeSave(game, settings, now = new Date()) {
  return {
    format: FORMAT,
    version: SAVE_VERSION,
    engine: VERSION,
    savedAt: now.toISOString(),
    seed: game.state.seed,
    level: game.level ?? settings.level,
    state: game.state,
    journal: game.log.slice(0, 30),
  };
}

const isInt = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

/** Renvoie un message d'erreur en français, ou null si la sauvegarde est exploitable. */
export function validateSave(save) {
  if (!save || typeof save !== 'object') return 'Fichier illisible.';
  if (save.format !== FORMAT) return "Ce fichier n'est pas une partie HexRect.";
  if (save.version === 1) return "Cette partie vient d'une ancienne version de HexRect et ne peut plus être reprise.";
  if (save.version !== SAVE_VERSION) return `Version de sauvegarde inconnue (${save.version}).`;
  if (save.level !== undefined && !Object.hasOwn(LEVELS, save.level)) return 'Niveau inconnu.';
  if (save.journal !== undefined && !(Array.isArray(save.journal) && save.journal.every((l) => l && typeof l === 'object'))) return 'Journal invalide.';
  const s = save.state;
  if (!s || typeof s !== 'object') return 'La partie est absente du fichier.';
  if (s.version !== STATE_VERSION) return `Version de partie inconnue (${s.version}).`;
  const n = Array.isArray(s.players) ? s.players.length : 0;
  if (!isInt(n, MIN_PLAYERS, MAX_PLAYERS) || s.players.some((p, k) => p !== k + 1) || s.eliminated?.length !== n + 1) return 'Liste des ordres invalide.';
  if (!RULES.includes(s.rules)) return 'Règles de partie inconnues.';
  if (s.mode !== undefined && !MODES.includes(s.mode)) return 'Mode de départ inconnu.';
  if (!isInt(s.nc, 5, 40) || !isInt(s.nl, 5, 40)) return 'Taille de carte invalide.';
  if (!Array.isArray(s.cells) || s.cells.length !== s.nc * s.nl) return 'Le nombre de cases ne correspond pas à la carte.';
  const buildings = s.rules === 'conseil' ? ['village', 'fort'] : ['capitale', 'ferme', 'tour'];
  for (const c of s.cells) {
    if (!c || typeof c.hole !== 'boolean' || !isInt(c.owner, 0, n) || !isInt(c.cash, 0, 60) || !isInt(c.wear, 0, 3)) return 'Une case est invalide.';
    if (c.building !== null && !buildings.includes(c.building)) return 'Un bâtiment est invalide.';
    if (c.unit !== null && !(c.unit && isInt(c.unit.rank, 1, 4) && typeof c.unit.attacked === 'boolean')) return 'Une unité est invalide.';
  }
  for (const k of ['eliminated', 'insolvent', 'farmSeq', 'purse']) if (!Array.isArray(s[k]) || s[k].length !== n + 1) return `Champ « ${k} » invalide.`;
  if (s.purse.some((n) => !isInt(n, 0, 1e6)) || !isInt(s.assaults, 0, 1e6)) return 'Bourse invalide.';
  if (!isInt(s.wave, 1, LAST_WAVE) || !isInt(s.cascade, 0, 3)) return 'Vague invalide.';
  if (!isInt(s.rng, 1, 2147483646)) return 'État aléatoire invalide.';
  if (s.over) return 'Cette partie est terminée.';
  if (s.current !== 1) return "La partie doit reprendre au tour de l'ordre 1 (vous).";
  if (s.eliminated[1]) return 'Votre ordre est déjà éliminé.';
  return null;
}

export function saveToStorage(save, storage = globalThis.localStorage) {
  try {
    storage.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false; // stockage plein ou indisponible : la partie continue sans sauvegarde
  }
}

/** Sauvegarde valide du stockage, sinon null. */
export function loadFromStorage(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(SAVE_KEY);
    if (!raw) return null;
    const save = JSON.parse(raw);
    return validateSave(save) ? null : save;
  } catch {
    return null;
  }
}

export const clearSave = (storage = globalThis.localStorage) => {
  try {
    storage?.removeItem(SAVE_KEY);
  } catch {
    /* rien à effacer */
  }
};

export const exportText = (save) => JSON.stringify(save, null, 2);
export const exportName = (save) => `hexrect-graine${save.seed}-vague${save.state.wave}.json`;

/** Lit le texte d'un fichier importé : `{ ok: true, save }` ou `{ ok: false, error }`. */
export function parseImport(text) {
  let save;
  try {
    save = JSON.parse(text);
  } catch {
    return { ok: false, error: "Ce fichier n'est pas du JSON valide." };
  }
  const error = validateSave(save);
  return error ? { ok: false, error } : { ok: true, save };
}
