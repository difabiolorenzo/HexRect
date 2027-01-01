// Niveaux de difficulté. `caution` : part maximale (en %) de l'entretien dans le revenu d'un bloc après une recrue,
// en phase 1 puis ensuite. `farmRatio` : au-delà de ce ratio entretien / revenu (en %), l'IA construit une ferme.
export const LEVELS = {
  facile: { caution: [35, 45], linkWeight: 0, maxRecruits: 1, farmRatio: 40 },
  normal: { caution: [45, 60], linkWeight: 1, maxRecruits: 2, farmRatio: 30 },
  difficile: { caution: [50, 65], linkWeight: 1.5, maxRecruits: 3, farmRatio: 25 },
};
export const DEFAULT_LEVEL = 'normal';
