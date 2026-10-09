import { create } from 'zustand';
import { getRandomWord, SupportedLanguage } from '@/features/duel/utils/dictionary';

export interface HordeEnemy {
  id: string;
  word: string;
  x: number; // percentage position across stage (100% is right edge, 15% is player position)
  lane: number; // 0 (back), 1 (mid), 2 (front)
  speed: number; // percentage moved per second
}

interface HordeState {
  isPlaying: boolean;
  isGameOver: boolean;
  score: number;
  playerHp: number;
  language: SupportedLanguage;
  enemies: HordeEnemy[];
  isShooting: boolean;
  lastEliminatedId: string | null;

  // Actions
  startGame: () => void;
  resetGame: () => void;
  setLanguage: (lang: SupportedLanguage) => void;
  spawnEnemy: () => void;
  updatePositions: (deltaSec: number) => void;
  submitWord: (typedWord: string) => boolean;
}

const INITIAL_HP = 3;
const PLAYER_THRESHOLD_X = 16; // When enemy reaches this position, player takes damage

export const useHordeStore = create<HordeState>((set, get) => ({
  isPlaying: false,
  isGameOver: false,
  score: 0,
  playerHp: INITIAL_HP,
  language: 'ES',
  enemies: [],
  isShooting: false,
  lastEliminatedId: null,

  setLanguage: (language) => {
    set({ language });
  },

  startGame: () => {
    set({
      isPlaying: true,
      isGameOver: false,
      score: 0,
      playerHp: INITIAL_HP,
      enemies: [],
      isShooting: false,
      lastEliminatedId: null,
    });
  },

  resetGame: () => {
    set({
      isPlaying: false,
      isGameOver: false,
      score: 0,
      playerHp: INITIAL_HP,
      enemies: [],
      isShooting: false,
      lastEliminatedId: null,
    });
  },

  spawnEnemy: () => {
    const { isPlaying, isGameOver, language, enemies } = get();
    if (!isPlaying || isGameOver) return;

    // Max 5 enemies on screen simultaneously to keep typing readable
    if (enemies.length >= 5) return;

    // Pick difficulty based on score
    const currentScore = get().score;
    const difficulty = currentScore < 500 ? 'EASY' : currentScore < 1500 ? 'MEDIUM' : 'HARD';
    const newWord = getRandomWord(difficulty, language);

    // Prevent duplicate active words
    const existingWords = new Set(enemies.map((e) => e.word));
    if (existingWords.has(newWord)) return;

    // Pick lane with lowest crowding near spawn
    const lanes = [0, 1, 2];
    const availableLanes = lanes.filter(
      (lane) => !enemies.some((e) => e.lane === lane && e.x > 65)
    );
    const chosenLane =
      availableLanes.length > 0
        ? availableLanes[Math.floor(Math.random() * availableLanes.length)]
        : lanes[Math.floor(Math.random() * lanes.length)];

    const newEnemy: HordeEnemy = {
      id: `${Date.now()}-${Math.random()}`,
      word: newWord,
      x: 95, // Start at right edge
      lane: chosenLane,
      speed: 3.5 + Math.random() * 2 + (currentScore / 1000) * 0.8, // Speed increases with score
    };

    set({ enemies: [...enemies, newEnemy] });
  },

  updatePositions: (deltaSec: number) => {
    const { isPlaying, isGameOver, enemies, playerHp } = get();
    if (!isPlaying || isGameOver) return;

    let nextHp = playerHp;
    const remainingEnemies: HordeEnemy[] = [];

    for (const enemy of enemies) {
      const nextX = enemy.x - enemy.speed * deltaSec;

      if (nextX <= PLAYER_THRESHOLD_X) {
        // Enemy breached defenses!
        nextHp -= 1;
      } else {
        remainingEnemies.push({ ...enemy, x: nextX });
      }
    }

    if (nextHp <= 0) {
      set({
        playerHp: 0,
        isGameOver: true,
        isPlaying: false,
        enemies: remainingEnemies,
      });
    } else {
      set({
        playerHp: nextHp,
        enemies: remainingEnemies,
      });
    }
  },

  submitWord: (typedWord: string) => {
    const { isPlaying, isGameOver, enemies, score } = get();
    if (!isPlaying || isGameOver) return false;

    const normalized = typedWord.trim().toUpperCase();
    if (!normalized) return false;

    // Find matching enemy (prioritize the closest one to the player)
    const matchingIndex = enemies
      .map((e, index) => ({ enemy: e, index }))
      .filter(({ enemy }) => enemy.word === normalized)
      .sort((a, b) => a.enemy.x - b.enemy.x)[0]?.index;

    if (matchingIndex !== undefined) {
      const eliminated = enemies[matchingIndex];
      const nextEnemies = enemies.filter((_, idx) => idx !== matchingIndex);

      set({
        enemies: nextEnemies,
        score: score + 100 + eliminated.word.length * 10,
        isShooting: true,
        lastEliminatedId: eliminated.id,
      });

      // Brief shooting pose timeout
      setTimeout(() => {
        set({ isShooting: false });
      }, 300);

      return true;
    }

    return false;
  },
}));
