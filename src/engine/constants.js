// Valeurs de départ (prototype et dossier de conception) ; à rééquilibrer en test.
export const CASH_CAP = 60; // plafond de caisse par bloc
export const RECRUIT_COST = 10;
export const START_CASH = 10;
export const UNIT_UPKEEP = [0, 2, 6, 14, 30]; // indexé par le rang (1 à 4)
export const TOWER_UPKEEP = 1;
export const MAX_RANK = 4;
export const FARM_INCOME = 4; // en plus du +1 de la case
export const FARM_BASE_COST = 12;
export const FARM_COST_STEP = 4;
export const TOWER_BASE_COST = 15;
export const TOWER_COST_STEP = 5;
export const TOWER_CELLS_PER = 4;
export const TOWER_DEFENSE = 2;
export const CAPITAL_DEFENSE = 1;
export const UNIT_NAMES = ['', 'Apprenti', 'Adepte', 'Maître', 'Grand Maître'];
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 6;
/** Départs : « classique » (une base par ordre, îles libres) ou « repartition » (toutes les cases distribuées, comme dans Slay). */
export const MODES = ['classique', 'repartition'];
/** Jeux de règles : « blocs » (unités, caisse par bloc) ou « conseil » (une bourse, assauts et bâtiments achetés). */
export const RULES = ['blocs', 'conseil'];
export const LAST_WAVE = 22;
export const CASCADE_TURNS = 3;
export const CASCADE_UPKEEP = 150;

// Règles « Conseil ».
export const ASSAULT_COST = 1;
export const ASSAULT_STEP = 4; // +1 pièce tous les 4 assauts du même tour
export const VILLAGE_COST = 2;
export const VILLAGE_INCOME = 2; // en plus du +1 de la case ; à +1, tout miser sur l'attaque gagnait toujours
export const FORT_COST = 3;
export const FORT_RESIST = 2;
export const OWNED_RESIST = 2;
export const FREE_RESIST = 1;
export const FIRST_INCOME = 40; // part (en %) du premier revenu versée à l'ordre 1

// Multiplicateurs en pourcentage entiers : aucun arrondi flottant. `key` : thème de couleurs (data-phase).
export const PHASES = [
  { from: 1, to: 7, key: 'nigredo', name: 'Phase 1', upkeep: 120, defense: 90 },
  { from: 8, to: 14, key: 'albedo', name: 'Phase 2', upkeep: 100, defense: 120 },
  { from: 15, to: 21, key: 'rubedo', name: 'Phase 3', upkeep: 90, defense: 100 },
  { from: 22, to: 22, key: 'cloture', name: 'Finale', upkeep: 150, defense: 80 },
];
