import { create } from 'zustand';
import { useWordPackStore } from '@/features/duel/stores/useWordPackStore';
import { useLanguageStore } from '@/features/settings/useLanguageStore';
import { breakStand, chargeStand, STAND_LETTERS, TIME_STOP_SECONDS } from '@/features/stand/stand';
import { useStatsStore } from '@/features/stats/useStatsStore';
import { getRandomWord } from '@/features/duel/utils/dictionary';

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
  enemies: HordeEnemy[];
  isShooting: boolean;
  lastEliminatedId: string | null;
  /** Clean letters stored in the player's Stand. */
  standCharge: number;
  /** Seconds of stopped time left. When they run out, every outlaw on screen falls. */
  timeStop: number;

  // Actions
  startGame: () => void;
  resetGame: () => void;
  spawnEnemy: () => void;
  updatePositions: (deltaSec: number) => void;
  /** Keeps count of the keys: `before` is what was already typed when `after` came. */
  typeLetter: (before: string, after: string) => void;
  submitWord: (typedWord: string) => boolean;
  /** Spends a full Stand; false without one, or with nobody to use it on. */
  stopTime: () => boolean;
}

const INITIAL_HP = 3;
const pointsFor = (enemy: HordeEnemy) => 100 + enemy.word.length * 10;
const PLAYER_THRESHOLD_X = 16; // When enemy reaches this position, player takes damage

export const useHordeStore = create<HordeState>((set, get) => ({
  isPlaying: false,
  isGameOver: false,
  score: 0,
  playerHp: INITIAL_HP,
  enemies: [],
  isShooting: false,
  lastEliminatedId: null,
  standCharge: 0,
  timeStop: 0,

  startGame: () => {
    set({
      isPlaying: true,
      isGameOver: false,
      score: 0,
      playerHp: INITIAL_HP,
      enemies: [],
      isShooting: false,
      lastEliminatedId: null,
      standCharge: 0,
      timeStop: 0,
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
      standCharge: 0,
      timeStop: 0,
    });
  },

  spawnEnemy: () => {
    const { isPlaying, isGameOver, enemies } = get();
    if (!isPlaying || isGameOver) return;

    // Max 5 enemies on screen simultaneously to keep typing readable
    if (enemies.length >= 5) return;

    // Pick difficulty based on score
    const currentScore = get().score;
    const difficulty = currentScore < 500 ? 'EASY' : currentScore < 1500 ? 'MEDIUM' : 'HARD';
    const newWord = getRandomWord(difficulty, useLanguageStore.getState().language, useWordPackStore.getState().programming);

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
    const { isPlaying, isGameOver, enemies, playerHp, score, timeStop } = get();
    if (!isPlaying || isGameOver) return;

    if (timeStop > 0) {
      const left = Math.max(0, timeStop - deltaSec);
      if (left > 0) set({ timeStop: left });
      else set({ timeStop: 0, enemies: [], score: enemies.reduce((sum, enemy) => sum + pointsFor(enemy), score) });
      return;
    }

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
      useStatsStore.getState().recordHorde(score);
    } else {
      set({
        playerHp: nextHp,
        enemies: remainingEnemies,
      });
    }
  },

  typeLetter: (before, after) => {
    if (after.length !== before.length + 1 || !after.startsWith(before)) return;
    const { recordLetter } = useStatsStore.getState();
    const aimedAt = get().enemies.filter((enemy) => enemy.word.startsWith(before) && enemy.word.length > before.length);
    if (aimedAt.some((enemy) => enemy.word.startsWith(after))) {
      recordLetter(after[after.length - 1], true);
    } else if (before && aimedAt.length > 0) {
      // before the first letter there is no telling which outlaw it was meant for
      const nearest = aimedAt.reduce((a, b) => (b.x < a.x ? b : a));
      recordLetter(nearest.word[before.length], false);
    }
  },

  submitWord: (typedWord: string) => {
    const { isPlaying, isGameOver, enemies, score, standCharge } = get();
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
        score: score + pointsFor(eliminated),
        isShooting: true,
        lastEliminatedId: eliminated.id,
        standCharge: chargeStand(standCharge, eliminated.word.length, STAND_LETTERS.HORDE),
      });

      // Brief shooting pose timeout
      setTimeout(() => {
        set({ isShooting: false });
      }, 300);

      return true;
    }

    set({ standCharge: breakStand(standCharge, STAND_LETTERS.HORDE) });
    return false;
  },

  stopTime: () => {
    const { isPlaying, enemies, standCharge, timeStop } = get();
    if (!isPlaying || enemies.length === 0 || timeStop > 0 || standCharge < STAND_LETTERS.HORDE) return false;
    set({ standCharge: 0, timeStop: TIME_STOP_SECONDS });
    return true;
  },
}));
