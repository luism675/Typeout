export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';
export type SupportedLanguage = 'ES' | 'EN';

interface WordDictionary {
  EASY: string[];
  MEDIUM: string[];
  HARD: string[];
}

export const DICTIONARY: Record<SupportedLanguage, WordDictionary> = {
  ES: {
    // Low finger-travel, Home Row centric, repetitive rhythmic patterns
    EASY: [
      'casa', 'sala', 'facha', 'banana', 'gala', 'fada', 'masa',
      'falda', 'salsa', 'balsa', 'hada', 'lama', 'mapa', 'bala'
    ],
    // Multi-row transitions, standard typing flow
    MEDIUM: [
      'camino', 'faciles', 'pistola', 'forajido', 'desierto',
      'cantina', 'caballo', 'viento', 'frontera', 'peligro', 'general'
    ],
    // High finger-travel, pentavocalic (all vowels) & peripheral consonants
    HARD: [
      'murcielago', 'secuoya', 'eucalipto', 'orquidea', 'parapente',
      'bifurcacion', 'yuxtaposicion', 'jerarquico', 'desoxirribo'
    ],
  },
  EN: {
    // Home row dominant (A-S-D-F-G-H-J-K-L)
    EASY: [
      'salad', 'flash', 'fall', 'glad', 'half', 'dash',
      'alfalfa', 'flask', 'galah', 'slag', 'halls'
    ],
    // Common western terms, cross-row movements
    MEDIUM: [
      'danger', 'desert', 'saddle', 'bullet', 'sheriff',
      'trigger', 'barrel', 'shadow', 'canyon', 'outlaw'
    ],
    // Complex hand alternation, low-frequency keys (Q, Z, X, J, K)
    HARD: [
      'quickdraw', 'jeopardize', 'blacksmith', 'tumbleweed',
      'gravedigger', 'crossroads', 'backbreaker', 'apocalypse'
    ],
  },
};

export function getRandomWord(
  difficulty: DifficultyLevel,
  language: SupportedLanguage = 'ES'
): string {
  const bank = DICTIONARY[language][difficulty];
  const index = Math.floor(Math.random() * bank.length);
  return bank[index].toUpperCase();
}

export function getDifficultyForRound(round: number): DifficultyLevel {
  if (round <= 2) return 'EASY';
  if (round <= 4) return 'MEDIUM';
  return 'HARD';
}

export function getWordForRound(round: number, language: SupportedLanguage = 'ES'): string {
  const difficulty = getDifficultyForRound(round);
  return getRandomWord(difficulty, language);
}
